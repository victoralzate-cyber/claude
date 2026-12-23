// Licenses per Loan Officer (NMLS + state licenses with expiration). When an LO has no state licenses on file,
// the company list (Ajustes → Empresa → licensed_states) applies, as before.
import { db, getSettings } from './db.js';

// Today in the office time zone (Ajustes → reminder_tz), so "vence en N días" matches what people see
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: getSettings().reminder_tz || 'America/New_York' }).format(new Date());
const STATE = /^[A-Z]{2}$/;
const companyStates = () => String(getSettings().licensed_states ?? 'GA,FL,NC,TN').toUpperCase().split(/[\s,]+/).filter((x) => STATE.test(x));

export const listLicenses = (userId = null) => db.prepare(`SELECT ul.*, u.name AS user_name, u.nmls AS user_nmls FROM user_licenses ul JOIN users u ON u.id = ul.user_id
  WHERE (? IS NULL OR ul.user_id = ?) ORDER BY u.name, ul.kind DESC, ul.state`).all(userId, userId);

export function saveLicense(b, id = null) {
  const kind = b.kind === 'nmls' ? 'nmls' : 'state';
  const state = kind === 'state' ? String(b.state || '').trim().toUpperCase() : null;
  if (kind === 'state' && !STATE.test(state)) throw new Error('Escribe el estado con 2 letras (ej. FL)');
  const expires = /^\d{4}-\d{2}-\d{2}$/.test(b.expires || '') ? b.expires : null;
  const vals = [kind, state, String(b.number || '').trim().slice(0, 40) || null, expires, String(b.notes || '').slice(0, 200) || null];
  if (id) return db.prepare('UPDATE user_licenses SET kind = ?, state = ?, number = ?, expires = ?, notes = ? WHERE id = ?').run(...vals, id);
  const userId = Number(b.user_id);
  if (!db.prepare('SELECT 1 FROM users WHERE id = ?').get(userId)) throw new Error('Usuario no válido');
  return db.prepare('INSERT INTO user_licenses (kind, state, number, expires, notes, user_id) VALUES (?,?,?,?,?,?)').run(...vals, userId);
}
export const deleteLicense = (id) => db.prepare('DELETE FROM user_licenses WHERE id = ?').run(Number(id));

/** States where this Loan Officer may originate today: their own active state licenses, or the company list if they have none on file. */
export function statesFor(userId) {
  const rows = userId ? db.prepare("SELECT state, expires FROM user_licenses WHERE user_id = ? AND kind = 'state'").all(userId) : [];
  if (!rows.length) return { states: companyStates(), source: 'company', expired: [] };
  const t = today();
  return { states: rows.filter((r) => !r.expires || r.expires >= t).map((r) => r.state), source: 'lo', expired: rows.filter((r) => r.expires && r.expires < t).map((r) => r.state) };
}

/** Is the loan's property in a state its Loan Officer is licensed for? */
export function loanLicenseCheck(loanId) {
  const l = db.prepare('SELECT l.lo_id, l.property_state, u.name AS lo_name FROM loans l LEFT JOIN users u ON u.id = l.lo_id WHERE l.id = ?').get(loanId);
  if (!l) return null;
  const st = String(l.property_state || '').trim().toUpperCase();
  const { states, source, expired } = statesFor(l.lo_id);
  if (!st || !states.length) return { ok: true, state: st || null, states, source };
  return { ok: states.includes(st), state: st, states, source, expired: expired.includes(st), lo_name: l.lo_name };
}

/** Licenses that expire within `days` (or already expired), for alerts and the licenses page. */
export function expiringLicenses(days = 60, userId = null) {
  const lim = new Date(Date.parse(today() + 'T12:00:00Z') + days * 864e5).toISOString().slice(0, 10);
  return db.prepare(`SELECT ul.*, u.name AS user_name FROM user_licenses ul JOIN users u ON u.id = ul.user_id
    WHERE u.active = 1 AND ul.expires IS NOT NULL AND ul.expires <= ? AND (? IS NULL OR ul.user_id = ?) ORDER BY ul.expires`).all(lim, userId, userId)
    .map((r) => ({ ...r, days: Math.round((new Date(r.expires + 'T12:00:00Z') - new Date(today() + 'T12:00:00Z')) / 864e5) }));
}
export const licenseLabel = (r) => (r.kind === 'nmls' ? `NMLS${r.number ? ' #' + r.number : ''}` : `Licencia ${r.state}${r.number ? ' #' + r.number : ''}`);
