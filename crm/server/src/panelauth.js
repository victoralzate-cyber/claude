// Website panel (/web/panel) authentication: its own users, sessions and cookie, separate from the CRM.
import bcrypt from 'bcryptjs';
import { db, audit, getSettings } from './db.js';
import { config } from './config.js';
import { token, sha256 } from './crypto.js';
import { hashPassword, passwordProblem } from './auth.js';

const COOKIE = 'tvl_panel';
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
const SESSION_HOURS = 12;
const USERNAME = /^[a-zA-Z0-9._-]{3,40}$/;
let envProblem = null;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const pub = (u) => u && { id: u.id, username: u.username, name: u.name, email: u.email || '', owner: !!u.owner, active: !!u.active, last_login_at: u.last_login_at, created_at: u.created_at };

function session(req) {
  const raw = req.cookies?.[COOKIE];
  if (!raw) return null;
  const s = db.prepare('SELECT * FROM panel_sessions WHERE id = ?').get(sha256(raw));
  if (!s || s.expires_at < new Date().toISOString()) return null;
  const u = db.prepare('SELECT * FROM panel_users WHERE id = ? AND active = 1').get(s.user_id);
  return u ? { s, u } : null;
}

/** Guard for website-panel API routes (CSRF header on writes, like the CRM). */
export function requirePanel({ owner = false } = {}) {
  return async (req, reply) => {
    const x = session(req);
    if (!x) return reply.code(401).send({ error: 'Inicia sesión en el panel de la página web.' });
    if (req.method !== 'GET' && req.headers['x-tvl'] !== '1') return reply.code(403).send({ error: 'Solicitud no permitida' });
    if (owner && !x.u.owner) return reply.code(403).send({ error: 'Solo el administrador principal del panel puede hacer esto.' });
    req.panelUser = x.u; req.panelSession = x.s.id; req.actor = 'panel:' + x.u.username;
  };
}

/** First access: PANEL_USER / PANEL_PASSWORD in Easypanel → Entorno create (or reset, when the password there changes) the main panel user. */
function seedFromEnv() {
  const user = (process.env.PANEL_USER || '').trim(); const pass = process.env.PANEL_PASSWORD || '';
  envProblem = null;
  if (!user && !pass) return;
  if (!USERNAME.test(user)) { envProblem = 'PANEL_USER: usa de 3 a 40 letras, números, punto, guion o guion bajo, sin espacios.'; return console.warn('⚠️  ' + envProblem); }
  const prob = passwordProblem(pass); if (prob) { envProblem = 'PANEL_PASSWORD: ' + prob; return console.warn('⚠️  ' + envProblem); }
  const mark = sha256(user + '\n' + pass);
  if (getSettings().panel_env_mark === mark) return; // already applied: changes made in the panel are kept
  const ex = db.prepare('SELECT id FROM panel_users WHERE username = ?').get(user);
  if (ex) db.prepare('UPDATE panel_users SET password_hash = ?, owner = 1, active = 1, failed_logins = 0, locked_until = NULL WHERE id = ?').run(hashPassword(pass), ex.id);
  else db.prepare('INSERT INTO panel_users (username, name, password_hash, owner) VALUES (?,?,?,1)').run(user, 'Administrador', hashPassword(pass));
  db.prepare("INSERT INTO settings (key, value) VALUES ('panel_env_mark', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(mark);
  console.log(`Panel de la web: usuario principal “${user}” listo.`);
}

function startSession(req, reply, u) {
  const raw = token(32); const expires = new Date(Date.now() + SESSION_HOURS * 3600e3);
  db.prepare('INSERT INTO panel_sessions (id, user_id, ip, expires_at) VALUES (?,?,?,?)').run(sha256(raw), u.id, req.ip, expires.toISOString());
  db.prepare("UPDATE panel_users SET failed_logins = 0, locked_until = NULL, last_login_at = datetime('now') WHERE id = ?").run(u.id);
  reply.setCookie(COOKIE, raw, { path: '/', httpOnly: true, sameSite: 'strict', secure: config.production, expires });
}

/** Direct access from the CRM (admins only): a one-use link valid for 60 seconds that opens the panel as its main administrator. */
const ssoTokens = new Map();
export function createPanelLink(crmUser) {
  const owner = db.prepare('SELECT * FROM panel_users WHERE owner = 1 AND active = 1 ORDER BY id LIMIT 1').get();
  if (!owner) return null;
  const now = Date.now();
  for (const [k, v] of ssoTokens) if (v.exp < now) ssoTokens.delete(k);
  const raw = token(32);
  ssoTokens.set(sha256(raw), { panelUserId: owner.id, crm: crmUser.email || String(crmUser.id), exp: now + 60e3 });
  return raw;
}

export function registerPanelAuth(app) {
  seedFromEnv();
  const OWNER = requirePanel({ owner: true }); const ANY = requirePanel();

  app.get('/api/panel/status', async () => ({ configured: !!db.prepare('SELECT 1 FROM panel_users WHERE active = 1 LIMIT 1').get(), problem: envProblem }));

  app.post('/api/panel/login', { config: { rateLimit: { max: 10, timeWindow: '5 minutes' } } }, async (req, reply) => {
    const username = String(req.body?.username || '').trim(); const password = String(req.body?.password || '');
    const u = db.prepare('SELECT * FROM panel_users WHERE username = ?').get(username);
    if (u?.locked_until && u.locked_until > new Date().toISOString()) return reply.code(423).send({ error: `Usuario bloqueado por intentos fallidos. Intenta en ${LOCK_MINUTES} minutos.` });
    if (!u || !u.active || !bcrypt.compareSync(password, u.password_hash)) {
      if (u) { const n = u.failed_logins + 1; db.prepare('UPDATE panel_users SET failed_logins = ?, locked_until = ? WHERE id = ?').run(n >= MAX_FAILED ? 0 : n, n >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60e3).toISOString() : null, u.id); }
      audit({ ip: req.ip, actor: 'panel:' + username.slice(0, 40) }, 'login_failed', 'panel_user', u?.id);
      return reply.code(401).send({ error: 'Usuario o contraseña incorrectos.' });
    }
    startSession(req, reply, u);
    audit({ ip: req.ip, actor: 'panel:' + u.username }, 'login', 'panel_user', u.id);
    return { user: pub(u) };
  });

  app.post('/api/panel/sso', { config: { rateLimit: { max: 10, timeWindow: '5 minutes' } } }, async (req, reply) => {
    const k = sha256(String(req.body?.t || '')); const x = ssoTokens.get(k);
    ssoTokens.delete(k);
    const u = x && x.exp > Date.now() && db.prepare('SELECT * FROM panel_users WHERE id = ? AND active = 1').get(x.panelUserId);
    if (!u) return reply.code(401).send({ error: 'El enlace del CRM venció o ya se usó. Vuelve a pulsar “Panel de la web” en el CRM.' });
    startSession(req, reply, u);
    audit({ ip: req.ip, actor: 'crm:' + x.crm }, 'login_from_crm', 'panel_user', u.id);
    return { user: pub(u) };
  });

  app.post('/api/panel/logout', async (req, reply) => {
    const raw = req.cookies?.[COOKIE];
    if (raw) db.prepare('DELETE FROM panel_sessions WHERE id = ?').run(sha256(raw));
    reply.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  });

  app.get('/api/panel/me', { preHandler: ANY }, async (req) => ({ user: pub(req.panelUser) }));
  app.patch('/api/panel/me', { preHandler: ANY }, async (req, reply) => {
    const name = String(req.body?.name || '').trim().slice(0, 80); const email = String(req.body?.email || '').trim();
    if (!name) return reply.code(400).send({ error: 'Escribe tu nombre.' });
    if (email && !EMAIL.test(email)) return reply.code(400).send({ error: 'Correo no válido.' });
    db.prepare('UPDATE panel_users SET name = ?, email = ? WHERE id = ?').run(name, email || null, req.panelUser.id);
    return { user: pub(db.prepare('SELECT * FROM panel_users WHERE id = ?').get(req.panelUser.id)) };
  });

  app.post('/api/panel/password', { preHandler: ANY, config: { rateLimit: { max: 10, timeWindow: '5 minutes' } } }, async (req, reply) => {
    const { current_password, new_password } = req.body || {};
    if (!bcrypt.compareSync(String(current_password || ''), req.panelUser.password_hash)) return reply.code(400).send({ error: 'La contraseña actual no es correcta.' });
    const prob = passwordProblem(new_password); if (prob) return reply.code(400).send({ error: prob });
    db.prepare('UPDATE panel_users SET password_hash = ? WHERE id = ?').run(hashPassword(new_password), req.panelUser.id);
    db.prepare('DELETE FROM panel_sessions WHERE user_id = ? AND id != ?').run(req.panelUser.id, req.panelSession);
    audit(req, 'change_password', 'panel_user', req.panelUser.id);
    return { ok: true };
  });

  // Panel users (only the main administrator of the panel)
  app.get('/api/panel/users', { preHandler: OWNER }, async () => db.prepare('SELECT * FROM panel_users ORDER BY owner DESC, username').all().map(pub));
  app.post('/api/panel/users', { preHandler: OWNER }, async (req, reply) => {
    const username = String(req.body?.username || '').trim(); const name = String(req.body?.name || '').trim().slice(0, 80);
    if (!USERNAME.test(username)) return reply.code(400).send({ error: 'Usuario: de 3 a 40 letras, números, punto, guion o guion bajo (sin espacios).' });
    if (!name) return reply.code(400).send({ error: 'Escribe el nombre.' });
    const prob = passwordProblem(req.body?.password); if (prob) return reply.code(400).send({ error: prob });
    if (db.prepare('SELECT 1 FROM panel_users WHERE username = ?').get(username)) return reply.code(409).send({ error: 'Ese usuario ya existe.' });
    const email = String(req.body?.email || '').trim();
    if (email && !EMAIL.test(email)) return reply.code(400).send({ error: 'Correo no válido.' });
    const id = db.prepare('INSERT INTO panel_users (username, name, email, password_hash, owner) VALUES (?,?,?,?,?)').run(username, name, email || null, hashPassword(req.body.password), req.body?.owner ? 1 : 0).lastInsertRowid;
    audit(req, 'create', 'panel_user', id, { username });
    return { ok: true, id };
  });
  app.patch('/api/panel/users/:id', { preHandler: OWNER }, async (req, reply) => {
    const id = Number(req.params.id); const u = db.prepare('SELECT * FROM panel_users WHERE id = ?').get(id);
    if (!u) return reply.code(404).send({ error: 'No encontrado' });
    const b = req.body || {};
    if (id === req.panelUser.id && (b.active === false || b.owner === false)) return reply.code(400).send({ error: 'No puedes desactivarte ni quitarte el rol de administrador a ti mismo.' });
    if (b.password) { const prob = passwordProblem(b.password); if (prob) return reply.code(400).send({ error: prob }); }
    if ('email' in b && b.email && !EMAIL.test(String(b.email).trim())) return reply.code(400).send({ error: 'Correo no válido.' });
    db.prepare('UPDATE panel_users SET name = ?, email = ?, owner = ?, active = ?, password_hash = ?, failed_logins = 0, locked_until = NULL WHERE id = ?').run(
      b.name ? String(b.name).trim().slice(0, 80) : u.name, 'email' in b ? String(b.email || '').trim() || null : u.email, 'owner' in b ? (b.owner ? 1 : 0) : u.owner, 'active' in b ? (b.active ? 1 : 0) : u.active, b.password ? hashPassword(b.password) : u.password_hash, id);
    if (b.password || b.active === false) db.prepare('DELETE FROM panel_sessions WHERE user_id = ?').run(id);
    audit(req, 'update', 'panel_user', id, { fields: Object.keys(b).filter((k) => k !== 'password').concat(b.password ? ['password'] : []) });
    return { ok: true };
  });
  app.delete('/api/panel/users/:id', { preHandler: OWNER }, async (req, reply) => {
    const id = Number(req.params.id);
    if (id === req.panelUser.id) return reply.code(400).send({ error: 'No puedes borrar tu propio usuario.' });
    db.prepare('DELETE FROM panel_users WHERE id = ?').run(id);
    audit(req, 'delete', 'panel_user', id);
    return { ok: true };
  });

  setInterval(() => db.prepare('DELETE FROM panel_sessions WHERE expires_at < ?').run(new Date().toISOString()), 3600e3).unref();
}
