import bcrypt from 'bcryptjs';
import { db, audit, getSettings } from './db.js';
import { config } from './config.js';
import { token, sha256, verifyTotp, decryptText } from './crypto.js';

const COOKIE = 'tvl_sid';
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

export const hashPassword = (p) => bcrypt.hashSync(p, 12);
export const passwordProblem = (p) =>
  !p || p.length < 10 ? 'La contraseña debe tener al menos 10 caracteres.'
  : !/[A-Za-z]/.test(p) || !/\d/.test(p) ? 'La contraseña debe incluir letras y números.' : null;

/** FTC Safeguards Rule: admins and LOs must use two-step verification (Ajustes → Seguridad can turn the rule off). */
export const mfaSetupRequired = (u) => !!u && !u.totp_enabled && ['admin', 'lo'].includes(u.role) && getSettings().mfa_required !== '0';

export function publicUser(u) {
  if (!u) return null;
  const { password_hash, totp_secret, failed_logins, locked_until, ...rest } = u;
  return { ...rest, totp_enabled: !!u.totp_enabled, active: !!u.active, mfa_setup_required: mfaSetupRequired(u) };
}

function createSession(reply, req, userId, mfaPending) {
  const raw = token(32);
  const expires = new Date(Date.now() + (mfaPending ? 10 * 60e3 : config.sessionDays * 864e5));
  db.prepare('INSERT INTO sessions (id, user_id, mfa_pending, ip, user_agent, expires_at) VALUES (?,?,?,?,?,?)')
    .run(sha256(raw), userId, mfaPending ? 1 : 0, req.ip, String(req.headers['user-agent'] || '').slice(0, 200), expires.toISOString());
  reply.setCookie(COOKIE, raw, { path: '/', httpOnly: true, sameSite: 'lax', secure: config.production, expires });
}

/** Minutes without activity before a staff session closes (Ajustes → Seguridad). 0 = never. */
export const idleMinutes = () => { const n = Number(getSettings().idle_logout_minutes ?? 60); return Number.isFinite(n) && n > 0 ? Math.min(n, 1440) : 0; };

function readSession(req) {
  const raw = req.cookies?.[COOKIE];
  if (!raw) return null;
  const s = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sha256(raw));
  if (!s || s.expires_at < new Date().toISOString()) return null;
  const idle = idleMinutes();
  const now = Date.now(), seen = new Date((s.last_seen || s.created_at).replace(' ', 'T') + (String(s.last_seen || s.created_at).endsWith('Z') ? '' : 'Z')).getTime();
  if (!s.mfa_pending && idle && now - seen > idle * 60e3) { db.prepare('DELETE FROM sessions WHERE id = ?').run(s.id); return null; }
  // Background polling (alerts, counters) does not count as activity
  const passive = req.headers['x-passive'] === '1';
  if (!passive && now - seen > 30e3) db.prepare('UPDATE sessions SET last_seen = ? WHERE id = ?').run(new Date(now).toISOString(), s.id);
  return s;
}

/** Browser + OS of a user agent, so an update of the same browser is not a "new device". */
export function deviceOf(ua = '') {
  const os = /iphone|ipad/i.test(ua) ? 'iPhone/iPad' : /android/i.test(ua) ? 'Android' : /mac os/i.test(ua) ? 'Mac' : /windows/i.test(ua) ? 'Windows' : /linux/i.test(ua) ? 'Linux' : 'Otro';
  const br = /edg\//i.test(ua) ? 'Edge' : /opr\//i.test(ua) ? 'Opera' : /chrome|crios/i.test(ua) ? 'Chrome' : /firefox|fxios/i.test(ua) ? 'Firefox' : /safari/i.test(ua) ? 'Safari' : 'Navegador';
  return `${br} en ${os}`;
}

/** Records the device; on a device never seen before for this user, warns them by push and email. */
async function checkDevice(req, u) {
  const label = deviceOf(String(req.headers['user-agent'] || ''));
  const fp = sha256(label);
  const known = db.prepare('SELECT id FROM user_devices WHERE user_id = ? AND fingerprint = ?').get(u.id, fp);
  const first = !db.prepare('SELECT 1 FROM user_devices WHERE user_id = ?').get(u.id);
  if (known) { db.prepare("UPDATE user_devices SET last_seen = datetime('now'), ip = ? WHERE id = ?").run(req.ip, known.id); return; }
  db.prepare('INSERT INTO user_devices (user_id, fingerprint, label, ip) VALUES (?,?,?,?)').run(u.id, fp, label, req.ip);
  if (first || getSettings().new_device_alert === '0') return;
  audit({ ip: req.ip, user: u }, 'new_device', 'user', u.id, { device: label });
  const when = new Date().toLocaleString('es-US', { timeZone: getSettings().reminder_tz || 'America/New_York' });
  const body = `Se inició sesión en tu cuenta desde un dispositivo nuevo: ${label} (IP ${req.ip}) el ${when}.\n\nSi fuiste tú, no tienes que hacer nada. Si no fuiste tú, entra a Mi cuenta → Sesiones activas, cierra las demás sesiones y cambia tu contraseña.`;
  try {
    const { notifyUser } = await import('./pro.js');
    await notifyUser(u.id, { title: 'Inicio de sesión desde un dispositivo nuevo', body: `${label} · IP ${req.ip}`, url: '/settings' });
    const { sendNotice } = await import('./notify.js');
    if (u.email) await sendNotice('email', u.email, 'Aviso de seguridad: nuevo inicio de sesión', body);
  } catch { /* notice is best effort */ }
}

export function registerAuth(app) {
  // Attach user to every request
  app.addHook('onRequest', async (req) => {
    const s = readSession(req);
    if (!s) return;
    const u = db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').get(s.user_id);
    if (!u) return;
    if (s.mfa_pending) { req.pendingUser = u; req.sessionId = s.id; return; }
    req.user = u; req.sessionId = s.id;
  });

  app.post('/api/auth/login', { config: { rateLimit: { max: 10, timeWindow: '5 minutes' } } }, async (req, reply) => {
    const { email, password } = req.body || {};
    const u = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || '').trim());
    if (u?.locked_until && u.locked_until > new Date().toISOString()) {
      bcrypt.compareSync(String(password || ''), DUMMY_HASH);
      return reply.code(401).send({ error: `Email o contraseña incorrectos. Después de ${MAX_FAILED} intentos la cuenta se bloquea ${LOCK_MINUTES} minutos.` });
    }
    if (!u) bcrypt.compareSync(String(password || ''), DUMMY_HASH); // same response time whether or not the email exists
    if (!u || !u.active || !bcrypt.compareSync(String(password || ''), u.password_hash)) {
      if (u) {
        const n = u.failed_logins + 1;
        db.prepare('UPDATE users SET failed_logins = ?, locked_until = ? WHERE id = ?')
          .run(n >= MAX_FAILED ? 0 : n, n >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60e3).toISOString() : null, u.id);
      }
      audit({ ip: req.ip, actor: String(email || '') }, 'login_failed', 'user', u?.id);
      return reply.code(401).send({ error: `Email o contraseña incorrectos. Después de ${MAX_FAILED} intentos la cuenta se bloquea ${LOCK_MINUTES} minutos.` });
    }
    db.prepare('UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = ?').run(u.id);
    if (u.totp_enabled) { createSession(reply, req, u.id, true); return { mfa: true }; }
    createSession(reply, req, u.id, false);
    db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(u.id);
    audit({ ip: req.ip, user: u }, 'login', 'user', u.id);
    checkDevice(req, u).catch(() => {});
    return { user: publicUser(u) };
  });

  app.post('/api/auth/mfa', { config: { rateLimit: { max: 10, timeWindow: '5 minutes' } } }, async (req, reply) => {
    const u = req.pendingUser;
    if (!u) return reply.code(401).send({ error: 'La sesión expiró. Vuelve a iniciar sesión.' });
    if (!verifyTotp(decryptText(u.totp_secret), req.body?.code)) {
      audit({ ip: req.ip, user: u }, 'mfa_failed', 'user', u.id);
      return reply.code(401).send({ error: 'Código incorrecto.' });
    }
    db.prepare('DELETE FROM sessions WHERE id = ?').run(req.sessionId);
    createSession(reply, req, u.id, false);
    db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(u.id);
    audit({ ip: req.ip, user: u }, 'login', 'user', u.id, { mfa: true });
    checkDevice(req, u).catch(() => {});
    return { user: publicUser(u) };
  });

  app.post('/api/auth/logout', async (req, reply) => {
    if (req.sessionId) db.prepare('DELETE FROM sessions WHERE id = ?').run(req.sessionId);
    reply.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  });

  app.get('/api/auth/me', async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: 'No autenticado' });
    return { user: publicUser(req.user), idle_minutes: idleMinutes() };
  });

  // Housekeeping: drop expired sessions hourly
  setInterval(() => db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(new Date().toISOString()), 3600e3).unref();
}

/** Guard for staff-only API routes. Also enforces a custom header on writes (CSRF defence). */
export function requireUser(roles) {
  return async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: 'No autenticado' });
    if (req.method !== 'GET' && req.headers['x-tvl'] !== '1') return reply.code(403).send({ error: 'Solicitud no permitida' });
    // Site editors only reach the website panel, their own account and /api/meta.
    if (req.user.role === 'web' && !(roles && roles.includes('web'))) {
      const url = req.routeOptions?.url || '';
      if (!(url === '/api/meta' || url === '/api/me' || url.startsWith('/api/me/'))) return reply.code(403).send({ error: 'Tu usuario solo tiene acceso al panel del sitio web.' });
    }
    // Until an admin / LO turns on 2FA they only reach their own account (to set it up).
    if (mfaSetupRequired(req.user)) {
      const url = req.routeOptions?.url || '';
      if (!(url === '/api/meta' || url === '/api/me' || url.startsWith('/api/me/'))) return reply.code(403).send({ error: 'Activa la verificación en 2 pasos para continuar.', code: 'mfa_setup' });
    }
    if (roles && !roles.includes(req.user.role)) return reply.code(403).send({ error: 'No tienes permiso para esta acción.' });
  };
}
