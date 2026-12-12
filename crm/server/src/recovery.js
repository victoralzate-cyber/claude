// Password recovery for the CRM and the website panel: a one-time link by email (valid 1 hour),
// plus an emergency reset from Easypanel → Entorno (ADMIN_EMAIL / ADMIN_PASSWORD) when nobody can get in.
import { db, audit, getSettings } from './db.js';
import { config } from './config.js';
import { token, sha256 } from './crypto.js';
import { hashPassword, passwordProblem } from './auth.js';
import { sendNotice, channelsAvailable } from './notify.js';

const TABLE = { crm: 'users', panel: 'panel_users' };
const SESS = { crm: 'sessions', panel: 'panel_sessions' };
let crmEnvProblem = null;

/** ADMIN_EMAIL + ADMIN_PASSWORD in Entorno create or reset the CRM administrator (once per value; also unlocks it and turns 2FA off). */
export function adminFromEnv() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase(); const pass = process.env.ADMIN_PASSWORD || '';
  crmEnvProblem = null;
  if (!email && !pass) return;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { crmEnvProblem = 'ADMIN_EMAIL no es un correo válido.'; return console.warn('⚠️  ' + crmEnvProblem); }
  const prob = passwordProblem(pass); if (prob) { crmEnvProblem = 'ADMIN_PASSWORD: ' + prob; return console.warn('⚠️  ' + crmEnvProblem); }
  const mark = sha256(email + '\n' + pass);
  if (getSettings().admin_env_mark === mark) return;
  const ex = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (ex) {
    db.prepare("UPDATE users SET password_hash = ?, role = 'admin', active = 1, failed_logins = 0, locked_until = NULL, totp_enabled = 0, totp_secret = NULL WHERE id = ?").run(hashPassword(pass), ex.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(ex.id);
  } else db.prepare("INSERT INTO users (email, name, role, password_hash) VALUES (?, ?, 'admin', ?)").run(email, 'Administrador', hashPassword(pass));
  db.prepare("INSERT INTO settings (key, value) VALUES ('admin_env_mark', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(mark);
  audit({ actor: 'entorno' }, 'reset_admin', 'user', ex?.id ?? null, { email });
  console.log(`CRM: administrador ${email} listo (contraseña de Entorno).`);
}

async function sendLink(kind, u, to) {
  const raw = token(32);
  db.prepare('INSERT INTO password_resets (id, kind, user_id, expires_at) VALUES (?,?,?,?)').run(sha256(raw), kind, u.id, new Date(Date.now() + 3600e3).toISOString());
  const url = `${config.publicUrl}${kind === 'crm' ? '/restablecer' : '/web/panel/restablecer'}?t=${raw}`;
  const where = kind === 'crm' ? 'el CRM' : 'el panel de la página web';
  return sendNotice('email', to, 'Restablece tu contraseña',
    `Hola ${u.name || ''},\n\nRecibimos una solicitud para cambiar tu contraseña de ${where}${kind === 'panel' ? ` (usuario: ${u.username})` : ''}.\n\nAbre este enlace para elegir una nueva (vence en 1 hora y sirve una sola vez):\n${url}\n\nSi no fuiste tú, ignora este correo: tu contraseña no cambia.`);
}

export function registerRecovery(app) {
  adminFromEnv();
  const limit = { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } };
  const same = { ok: true, message: 'Si los datos coinciden con un usuario activo, te enviamos un enlace por correo para crear una contraseña nueva. Revisa también la carpeta de spam.' };

  app.get('/api/auth/recovery', async () => ({ email: channelsAvailable().email, problem: crmEnvProblem }));

  app.post('/api/auth/forgot', limit, async (req) => {
    const email = String(req.body?.email || '').trim();
    const u = email && db.prepare('SELECT * FROM users WHERE email = ? AND active = 1').get(email);
    if (u) { await sendLink('crm', u, u.email); audit({ ip: req.ip, actor: email }, 'password_reset_request', 'user', u.id); }
    return same;
  });
  app.post('/api/panel/forgot', limit, async (req) => {
    const v = String(req.body?.user || '').trim();
    const u = v && db.prepare('SELECT * FROM panel_users WHERE (username = ? OR email = ?) AND active = 1').get(v, v);
    if (u?.email) { await sendLink('panel', u, u.email); audit({ ip: req.ip, actor: 'panel:' + u.username }, 'password_reset_request', 'panel_user', u.id); }
    return same;
  });

  for (const kind of ['crm', 'panel']) {
    app.post(kind === 'crm' ? '/api/auth/reset' : '/api/panel/reset', limit, async (req, reply) => {
      const raw = String(req.body?.token || ''); const pass = req.body?.password;
      const r = raw && db.prepare('SELECT * FROM password_resets WHERE id = ? AND kind = ?').get(sha256(raw), kind);
      if (!r || r.used_at || r.expires_at < new Date().toISOString()) return reply.code(400).send({ error: 'El enlace venció o ya se usó. Pide uno nuevo con “¿Olvidaste tu contraseña?”.' });
      const prob = passwordProblem(pass); if (prob) return reply.code(400).send({ error: prob });
      db.transaction(() => {
        db.prepare(`UPDATE ${TABLE[kind]} SET password_hash = ?, failed_logins = 0, locked_until = NULL WHERE id = ?`).run(hashPassword(pass), r.user_id);
        db.prepare(`DELETE FROM ${SESS[kind]} WHERE user_id = ?`).run(r.user_id);
        db.prepare("UPDATE password_resets SET used_at = datetime('now') WHERE kind = ? AND user_id = ? AND used_at IS NULL").run(kind, r.user_id);
      })();
      audit({ ip: req.ip, actor: kind === 'panel' ? 'panel' : 'reset' }, 'password_reset', TABLE[kind] === 'users' ? 'user' : 'panel_user', r.user_id);
      return { ok: true };
    });
  }
  setInterval(() => db.prepare("DELETE FROM password_resets WHERE expires_at < datetime('now', '-1 day')").run(), 3600e3).unref();
}
