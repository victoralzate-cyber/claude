// Two-way calendar sync with Google Calendar and Outlook / Microsoft 365.
// CRM → calendar: each user's appointments are created, moved and cancelled in their connected calendar.
// Calendar → CRM: the busy times of the next 60 days show in Agenda as "Ocupado" (only start, end and, for the owner, the title).
import crypto from 'node:crypto';
import { db } from './db.js';
import { config } from './config.js';
import { encryptText, decryptText, token } from './crypto.js';
import { beat, beatError } from './heartbeat.js';

const P = {
  google: {
    label: 'Google Calendar',
    on: () => !!config.google,
    auth: (state) => `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: config.google.id, redirect_uri: redirect('google'), response_type: 'code',
      scope: 'openid email https://www.googleapis.com/auth/calendar.events', access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state })}`,
    token: 'https://oauth2.googleapis.com/token',
    creds: () => ({ client_id: config.google.id, client_secret: config.google.secret }),
    email: async (tok) => (await j('https://openidconnect.googleapis.com/v1/userinfo', tok)).email,
    list: async (tok, from, to) => {
      const r = await j(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${new URLSearchParams({ timeMin: from, timeMax: to, singleEvents: 'true', orderBy: 'startTime', maxResults: '250' })}`, tok);
      return (r.items || []).filter((e) => e.status !== 'cancelled' && e.transparency !== 'transparent').map((e) => ({
        id: e.id, title: e.summary || '', start: e.start?.dateTime || (e.start?.date && e.start.date + 'T00:00:00Z'), end: e.end?.dateTime || (e.end?.date && e.end.date + 'T00:00:00Z') }));
    },
    create: async (tok, ev) => (await j('https://www.googleapis.com/calendar/v3/calendars/primary/events', tok, 'POST', gBody(ev))).id,
    update: (tok, id, ev) => j(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(id)}`, tok, 'PATCH', gBody(ev)),
    remove: (tok, id) => j(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(id)}`, tok, 'DELETE'),
  },
  microsoft: {
    label: 'Outlook / Microsoft 365',
    on: () => !!config.microsoft,
    auth: (state) => `https://login.microsoftonline.com/${config.microsoft.tenant}/oauth2/v2.0/authorize?${new URLSearchParams({ client_id: config.microsoft.id, redirect_uri: redirect('microsoft'),
      response_type: 'code', response_mode: 'query', scope: 'offline_access openid email User.Read Calendars.ReadWrite', prompt: 'select_account', state })}`,
    token: () => `https://login.microsoftonline.com/${config.microsoft.tenant}/oauth2/v2.0/token`,
    creds: () => ({ client_id: config.microsoft.id, client_secret: config.microsoft.secret, scope: 'offline_access openid email User.Read Calendars.ReadWrite' }),
    email: async (tok) => { const me = await j('https://graph.microsoft.com/v1.0/me', tok); return me.mail || me.userPrincipalName; },
    list: async (tok, from, to) => {
      const r = await j(`https://graph.microsoft.com/v1.0/me/calendarView?${new URLSearchParams({ startDateTime: from, endDateTime: to, $top: '250', $select: 'id,subject,start,end,showAs,isCancelled' })}`, tok, 'GET', null, { Prefer: 'outlook.timezone="UTC"' });
      return (r.value || []).filter((e) => !e.isCancelled && e.showAs !== 'free').map((e) => ({ id: e.id, title: e.subject || '', start: e.start.dateTime + 'Z', end: e.end.dateTime + 'Z' }));
    },
    create: async (tok, ev) => (await j('https://graph.microsoft.com/v1.0/me/events', tok, 'POST', mBody(ev))).id,
    update: (tok, id, ev) => j(`https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(id)}`, tok, 'PATCH', mBody(ev)),
    remove: (tok, id) => j(`https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(id)}`, tok, 'DELETE'),
  },
};
export const PROVIDERS = Object.keys(P);
const redirect = (p) => `${config.publicUrl}/api/calendar/callback/${p}`;
const iso = (sqlUtc) => new Date(String(sqlUtc).replace(' ', 'T') + 'Z').toISOString();
const sql = (isoStr) => new Date(isoStr).toISOString().slice(0, 19).replace('T', ' ');
const gBody = (ev) => ({ summary: ev.title, description: ev.description, location: ev.location || undefined, start: { dateTime: ev.start }, end: { dateTime: ev.end } });
const mBody = (ev) => ({ subject: ev.title, body: { contentType: 'text', content: ev.description }, location: ev.location ? { displayName: ev.location } : undefined,
  start: { dateTime: ev.start.slice(0, 19), timeZone: 'UTC' }, end: { dateTime: ev.end.slice(0, 19), timeZone: 'UTC' } });

class CalError extends Error { constructor(m, status) { super(m); this.status = status; } }
async function j(url, tok, method = 'GET', body = null, headers = {}) {
  const res = await fetch(url, { method, headers: { Authorization: `Bearer ${tok}`, ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 204 || (method === 'DELETE' && (res.ok || res.status === 404 || res.status === 410))) return {};
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new CalError(`${res.status}: ${data.error?.message || data.error_description || JSON.stringify(data.error || data).slice(0, 160)}`, res.status);
  return data;
}

// ---------------------------------------------------------------- OAuth
const sign = (s) => crypto.createHmac('sha256', config.key).update(s).digest('base64url').slice(0, 32);
export const providerStatus = () => Object.fromEntries(PROVIDERS.map((p) => [p, { label: P[p].label, configured: P[p].on(), redirect: redirect(p) }]));
export function authUrl(provider, userId) {
  const p = P[provider];
  if (!p?.on()) throw new CalError(`${p?.label || 'Calendario'} no está configurado en Entorno.`, 400);
  const raw = `${userId}.${Date.now()}.${token(8)}`;
  return p.auth(`${raw}.${sign(raw)}`);
}
export async function finishAuth(provider, userId, { code, state }) {
  const p = P[provider];
  const parts = String(state || '').split('.');
  const raw = parts.slice(0, 3).join('.');
  if (!p?.on() || parts.length !== 4 || sign(raw) !== parts[3] || Number(parts[0]) !== userId || Date.now() - Number(parts[1]) > 15 * 60e3) throw new CalError('El enlace de conexión expiró o no es válido. Inténtalo de nuevo.', 400);
  const t = await tokenCall(provider, { grant_type: 'authorization_code', code, redirect_uri: redirect(provider) });
  if (!t.refresh_token) throw new CalError('No recibimos permiso permanente. Quita el acceso de la app en tu cuenta y vuelve a conectar.', 400);
  const email = await p.email(t.access_token).catch(() => null);
  db.prepare(`INSERT INTO calendar_links (user_id, provider, email, refresh_token, access_token, expires_at, error) VALUES (?,?,?,?,?,?,NULL)
    ON CONFLICT(user_id, provider) DO UPDATE SET email = excluded.email, refresh_token = excluded.refresh_token, access_token = excluded.access_token, expires_at = excluded.expires_at, error = NULL`)
    .run(userId, provider, email, encryptText(t.refresh_token), encryptText(t.access_token), new Date(Date.now() + (t.expires_in || 3000) * 1e3).toISOString());
  const link = db.prepare('SELECT * FROM calendar_links WHERE user_id = ? AND provider = ?').get(userId, provider);
  syncLink(link).catch(() => {});
  return link;
}
async function tokenCall(provider, params) {
  const p = P[provider];
  const url = typeof p.token === 'function' ? p.token() : p.token;
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ ...p.creds(), ...params }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new CalError(`No se pudo conectar: ${data.error_description || data.error || res.status}`, 400);
  return data;
}
async function accessToken(link) {
  if (link.access_token && link.expires_at && new Date(link.expires_at).getTime() - Date.now() > 120e3) return decryptText(link.access_token);
  const t = await tokenCall(link.provider, { grant_type: 'refresh_token', refresh_token: decryptText(link.refresh_token) });
  db.prepare('UPDATE calendar_links SET access_token = ?, expires_at = ?, refresh_token = COALESCE(?, refresh_token) WHERE id = ?')
    .run(encryptText(t.access_token), new Date(Date.now() + (t.expires_in || 3000) * 1e3).toISOString(), t.refresh_token ? encryptText(t.refresh_token) : null, link.id);
  return t.access_token;
}
export const disconnect = (userId, provider) => db.prepare('DELETE FROM calendar_links WHERE user_id = ? AND provider = ?').run(userId, provider);
export const linksOf = (userId) => db.prepare('SELECT id, provider, email, last_sync_at, error, created_at FROM calendar_links WHERE user_id = ?').all(userId);

// ---------------------------------------------------------------- sync
/** Pushes the user's CRM appointments and pulls their busy times. */
export async function syncLink(link) {
  const p = P[link.provider];
  if (!p?.on()) return;
  try {
    const tok = await accessToken(link);
    // 1) CRM → calendar
    const appts = db.prepare(`SELECT a.*, b.first_name FROM appointments a LEFT JOIN loans l ON l.id = a.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id
      WHERE a.user_id = ? AND a.starts_at >= datetime('now','-1 day') AND a.starts_at <= datetime('now','+120 days')`).all(link.user_id);
    const mapped = new Map(db.prepare('SELECT * FROM calendar_events WHERE link_id = ? AND appointment_id IS NOT NULL').all(link.id).map((m) => [m.appointment_id, m]));
    for (const a of appts) {
      const m = mapped.get(a.id);
      const start = iso(a.starts_at), end = new Date(new Date(start).getTime() + a.duration_min * 60e3).toISOString();
      const ev = { title: a.title + (a.first_name ? ` · ${a.first_name}` : ''), location: a.location, start, end, description: `${a.notes || ''}${a.loan_id ? `\n\n${config.publicUrl}/loans/${a.loan_id}` : ''}\n(Creado desde el CRM)` };
      const sig = `${a.title}|${a.starts_at}|${a.duration_min}|${a.location || ''}|${a.first_name || ''}`;
      if (a.status === 'cancelled') {
        if (m) { await p.remove(tok, m.ext_id); db.prepare('DELETE FROM calendar_events WHERE id = ?').run(m.id); }
        continue;
      }
      if (!m) {
        const extId = await p.create(tok, ev);
        db.prepare('INSERT OR REPLACE INTO calendar_events (link_id, appointment_id, ext_id, title, starts_at, ends_at, busy) VALUES (?,?,?,?,?,?,0)').run(link.id, a.id, extId, sig, a.starts_at, sql(end));
      } else if (m.title !== sig) {
        await p.update(tok, m.ext_id, ev);
        db.prepare("UPDATE calendar_events SET title = ?, starts_at = ?, ends_at = ?, updated_at = datetime('now') WHERE id = ?").run(sig, a.starts_at, sql(end), m.id);
      }
    }
    // appointments deleted in the CRM
    for (const m of mapped.values()) if (!db.prepare('SELECT 1 FROM appointments WHERE id = ?').get(m.appointment_id)) { await p.remove(tok, m.ext_id).catch(() => {}); db.prepare('DELETE FROM calendar_events WHERE id = ?').run(m.id); }
    // 2) calendar → CRM busy times (skipping the events we created)
    const ours = new Set(db.prepare('SELECT ext_id FROM calendar_events WHERE link_id = ? AND appointment_id IS NOT NULL').all(link.id).map((r) => r.ext_id));
    const from = new Date(Date.now() - 864e5).toISOString(), to = new Date(Date.now() + 60 * 864e5).toISOString();
    const evs = (await p.list(tok, from, to)).filter((e) => !ours.has(e.id) && e.start && e.end);
    const up = db.prepare(`INSERT INTO calendar_events (link_id, appointment_id, ext_id, title, starts_at, ends_at, busy, updated_at) VALUES (?,NULL,?,?,?,?,1,datetime('now'))
      ON CONFLICT(link_id, ext_id) DO UPDATE SET title = excluded.title, starts_at = excluded.starts_at, ends_at = excluded.ends_at, updated_at = excluded.updated_at`);
    db.transaction(() => {
      for (const e of evs) up.run(link.id, e.id, String(e.title).slice(0, 140), sql(e.start), sql(e.end));
      const keep = new Set(evs.map((e) => e.id));
      for (const r of db.prepare('SELECT id, ext_id FROM calendar_events WHERE link_id = ? AND appointment_id IS NULL').all(link.id)) if (!keep.has(r.ext_id)) db.prepare('DELETE FROM calendar_events WHERE id = ?').run(r.id);
    })();
    db.prepare("UPDATE calendar_links SET last_sync_at = datetime('now'), error = NULL WHERE id = ?").run(link.id);
  } catch (e) {
    db.prepare('UPDATE calendar_links SET error = ? WHERE id = ?').run(String(e.message).slice(0, 300), link.id);
    throw e;
  }
}
export async function syncUser(userId) {
  const out = [];
  for (const l of db.prepare('SELECT * FROM calendar_links WHERE user_id = ?').all(userId)) out.push(await syncLink(l).then(() => ({ provider: l.provider, ok: true }), (e) => ({ provider: l.provider, ok: false, error: e.message })));
  return out;
}
/** Busy blocks from connected calendars, for Agenda. The title is only shown to its owner. */
export function busyBetween(fromSql, toSql, userId, onlyMine) {
  return db.prepare(`SELECT e.id, e.title, e.starts_at, e.ends_at, l.user_id, l.provider, u.name AS user_name FROM calendar_events e JOIN calendar_links l ON l.id = e.link_id JOIN users u ON u.id = l.user_id
    WHERE e.appointment_id IS NULL AND e.ends_at >= ? AND e.starts_at <= ? ${onlyMine ? 'AND l.user_id = ?' : ''} ORDER BY e.starts_at`).all(fromSql, toSql, ...(onlyMine ? [userId] : []))
    .map((b) => ({ ...b, title: b.user_id === userId ? b.title : 'Ocupado' }));
}
export function startCalendarScheduler() {
  const tick = async () => {
    beat('calendar');
    for (const l of db.prepare('SELECT * FROM calendar_links').all()) await syncLink(l).catch((e) => beatError('calendar', e));
  };
  setTimeout(tick, 60e3).unref();
  setInterval(tick, 10 * 60e3).unref();
}
