import bcrypt from 'bcryptjs';
import { db, audit } from './db.js';
import { config } from './config.js';
import { token, sha256, verifyTotp, decryptText } from './crypto.js';

const COOKIE = 'tvl_sid';
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export const hashPassword = (p) => bcrypt.hashSync(p, 12);
export const passwordProblem = (p) =>
  !p || p.length < 10 ? 'La contraseña debe tener al menos 10 caracteres.'
  : !/[A-Za-z]/.test(p) || !/\d/.test(p) ? 'La contraseña debe incluir letras y números.' : null;

export function publicUser(u) {
  if (!u) return null;
  const { password_hash, totp_secret, failed_logins, locked_until, ...rest } = u;
  return { ...rest, totp_enabled: !!u.totp_enabled, active: !!u.active };
}

function createSession(reply, req, userId, mfaPending) {
  const raw = token(32);
  const expires = new Date(Date.now() + (mfaPending ? 10 * 60e3 : config.sessionDays * 864e5));
  db.prepare('INSERT INTO sessions (id, user_id, mfa_pending, ip, user_agent, expires_at) VALUES (?,?,?,?,?,?)')
    .run(sha256(raw), userId, mfaPending ? 1 : 0, req.ip, String(req.headers['user-agent'] || '').slice(0, 200), expires.toISOString());
  reply.setCookie(COOKIE, raw, { path: '/', httpOnly: true, sameSite: 'lax', secure: config.production, expires });
}

function readSession(req) {
  const raw = req.cookies?.[COOKIE];
  if (!raw) return null;
  const s = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sha256(raw));
  if (!s || s.expires_at < new Date().toISOString()) return null;
  return s;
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
    if (u?.locked_until && u.locked_until > new Date().toISOString())
      return reply.code(423).send({ error: `Cuenta bloqueada temporalmente por intentos fallidos. Intenta en ${LOCK_MINUTES} minutos.` });
    if (!u || !u.active || !bcrypt.compareSync(String(password || ''), u.password_hash)) {
      if (u) {
        const n = u.failed_logins + 1;
        db.prepare('UPDATE users SET failed_logins = ?, locked_until = ? WHERE id = ?')
          .run(n >= MAX_FAILED ? 0 : n, n >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60e3).toISOString() : null, u.id);
      }
      audit({ ip: req.ip, actor: String(email || '') }, 'login_failed', 'user', u?.id);
      return reply.code(401).send({ error: 'Email o contraseña incorrectos.' });
    }
    db.prepare('UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = ?').run(u.id);
    if (u.totp_enabled) { createSession(reply, req, u.id, true); return { mfa: true }; }
    createSession(reply, req, u.id, false);
    db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(u.id);
    audit({ ip: req.ip, user: u }, 'login', 'user', u.id);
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
    return { user: publicUser(u) };
  });

  app.post('/api/auth/logout', async (req, reply) => {
    if (req.sessionId) db.prepare('DELETE FROM sessions WHERE id = ?').run(req.sessionId);
    reply.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  });

  app.get('/api/auth/me', async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: 'No autenticado' });
    return { user: publicUser(req.user) };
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
    if (roles && !roles.includes(req.user.role)) return reply.code(403).send({ error: 'No tienes permiso para esta acción.' });
  };
}
