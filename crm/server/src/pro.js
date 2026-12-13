// Operations helpers: TRID / compliance dates and document freshness, lead assignment, duplicate contacts,
// web push notifications, appointments (with client reminders and an .ics feed), post-closing NPS survey
// and reminders to Realtors / title for the conditions they owe.
import webpush from 'web-push';
import { db, getSettings } from './db.js';
import { config } from './config.js';
import { token, signRef } from './crypto.js';
import { loanContext, sendMessage, sendBulkEmail, channelsAvailable } from './notify.js';
import { logActivity } from './loans.js';

const setSetting = (k, v) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, v);
const firstLo = () => db.prepare("SELECT id FROM users WHERE active = 1 AND role IN ('lo','admin') ORDER BY role = 'lo' DESC, id LIMIT 1").get()?.id ?? null;
const localDate = (tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'America/New_York' }).format(new Date());
const localHour = (tz) => Number(new Intl.DateTimeFormat('en-US', { timeZone: tz || 'America/New_York', hour: 'numeric', hour12: false }).format(new Date())) % 24;

// ======================= business days (TRID) =======================
const iso = (d) => d.toISOString().slice(0, 10);
const nthWeekday = (y, m, wd, n) => { const d = new Date(Date.UTC(y, m, 1)); while (d.getUTCDay() !== wd) d.setUTCDate(d.getUTCDate() + 1); d.setUTCDate(d.getUTCDate() + 7 * (n - 1)); return d; };
const lastWeekday = (y, m, wd) => { const d = new Date(Date.UTC(y, m + 1, 0)); while (d.getUTCDay() !== wd) d.setUTCDate(d.getUTCDate() - 1); return d; };
const holidayCache = new Map();
/** Federal holidays (5 U.S.C. 6103) for a year, with the observed day when one falls on a weekend. */
export function federalHolidays(y) {
  if (holidayCache.has(y)) return holidayCache.get(y);
  const fixed = [[0, 1], [5, 19], [6, 4], [10, 11], [11, 25]].map(([m, d]) => new Date(Date.UTC(y, m, d)));
  const list = [...fixed, nthWeekday(y, 0, 1, 3), nthWeekday(y, 1, 1, 3), lastWeekday(y, 4, 1), nthWeekday(y, 8, 1, 1), nthWeekday(y, 9, 1, 2), nthWeekday(y, 10, 4, 4)];
  const out = new Set();
  for (const d of list) {
    out.add(iso(d));
    if (d.getUTCDay() === 6) out.add(iso(new Date(d.getTime() - 864e5)));
    if (d.getUTCDay() === 0) out.add(iso(new Date(d.getTime() + 864e5)));
  }
  holidayCache.set(y, out);
  return out;
}
const isHoliday = (d) => federalHolidays(d.getUTCFullYear()).has(iso(d));
// "general": Monday–Friday (LE delivery). "specific": every day but Sundays (CD waiting period, 7-day LE wait).
const isBizDay = (d, specific) => !isHoliday(d) && d.getUTCDay() !== 0 && (specific || d.getUTCDay() !== 6);
export function addBizDays(date, n, specific = false) {
  const d = new Date(date + 'T12:00:00Z');
  const step = n >= 0 ? 1 : -1;
  let left = Math.abs(n);
  while (left > 0) { d.setUTCDate(d.getUTCDate() + step); if (isBizDay(d, specific)) left--; }
  return iso(d);
}
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5);
const addDays = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };

// Document freshness: how many days a document stays valid, matched by its name.
export const DOC_LIFE = [
  { re: /tal[oó]n|pay ?stub|recibos? de (pago|n[oó]mina)/i, days: 30, label: 'Talones de pago' },
  { re: /estados? de cuenta|bank statement/i, days: 60, label: 'Estados de cuenta' },
  { re: /reporte de cr[eé]dito|credit report/i, days: 120, label: 'Reporte de crédito' },
  { re: /\bvoe\b|verificaci[oó]n de empleo/i, days: 10, label: 'Verificación de empleo' },
];
const NOT_DONE = ['active', 'on_hold'];

/** Compliance view for one loan: TRID milestones, key dates and document freshness. */
export function loanCompliance(loanId) {
  const l = db.prepare('SELECT * FROM loans WHERE id = ?').get(loanId);
  if (!l) return null;
  const today = localDate(getSettings().reminder_tz);
  const out = [];
  const push = (key, label, due, done, help, warnDays = 2) => {
    if (!due) return;
    const left = daysBetween(today, due);
    out.push({ key, label, due, done: !!done, left, help, state: done ? 'ok' : left < 0 ? 'late' : left <= warnDays ? 'soon' : 'pending' });
  };
  if (l.app_date) {
    push('le', 'Enviar Loan Estimate (LE)', addBizDays(l.app_date, 3), l.le_sent_date, '3 días hábiles después de la aplicación (las 6 piezas de información).', 1);
    const leBase = l.le_sent_date || addBizDays(l.app_date, 3);
    push('earliest_close', 'Cierre más temprano permitido', addBizDays(leBase, 7, true), l.closing_date && l.closing_date >= addBizDays(leBase, 7, true), '7 días hábiles después de entregar el LE.', 0);
  }
  if (l.closing_date) {
    push('cd', 'Cliente debe recibir el Closing Disclosure (CD)', addBizDays(l.closing_date, -3, true), l.cd_sent_date && l.cd_sent_date <= addBizDays(l.closing_date, -3, true),
      '3 días hábiles antes del cierre (lunes a sábado). Si lo envías por correo postal, mándalo 3 días antes de esa fecha.', 2);
  }
  if (l.lock_expires) push('lock', 'Vence el rate lock', l.lock_expires, l.status === 'closed' || (l.closing_date && l.closing_date <= l.lock_expires && daysBetween(today, l.lock_expires) > 3), l.closing_date && l.closing_date > l.lock_expires ? '⚠️ El lock vence ANTES del cierre: extiéndelo o mueve la fecha.' : 'Confirma el cierre antes de esta fecha o pide extensión.', 3);
  if (l.appraisal_due) push('appraisal', 'Fecha del avalúo', l.appraisal_due, l.stage && ['conditional', 'ctc', 'closing', 'closed'].includes(l.stage), 'Confirma que el avalúo llegó y cubre el precio.', 2);
  if (l.contingency_date) push('contingency', 'Vence la contingencia de financiamiento', l.contingency_date, ['conditional', 'ctc', 'closing', 'closed'].includes(l.stage), 'Si no hay aprobación, avisa al Realtor para extenderla.', 3);
  // document freshness
  const docs = [];
  const target = l.closing_date && l.closing_date >= today ? l.closing_date : addDays(today, 7);
  for (const it of db.prepare("SELECT i.id, i.name, i.status, i.doc_date, (SELECT MAX(date(f.created_at)) FROM files f WHERE f.item_id = i.id) AS uploaded FROM items i WHERE i.loan_id = ? AND i.status IN ('received','approved')").all(l.id)) {
    const rule = DOC_LIFE.find((r) => r.re.test(it.name));
    const from = it.doc_date || it.uploaded;
    if (!rule || !from) continue;
    const expires = addDays(from, rule.days);
    docs.push({ item_id: it.id, name: it.name, from, from_is_upload: !it.doc_date, expires, days: rule.days, left: daysBetween(today, expires), state: expires < today ? 'late' : expires < target ? 'soon' : 'ok' });
  }
  return { today, items: out, docs, app_date: l.app_date, le_sent_date: l.le_sent_date, cd_sent_date: l.cd_sent_date };
}

/** Daily: tasks + push for anything late or due soon (each alert once). */
export function runCompliance() {
  const once = db.prepare('INSERT OR IGNORE INTO compliance_alerts (loan_id, kind, ref) VALUES (?,?,?)');
  let n = 0;
  for (const l of db.prepare(`SELECT id, number, lo_id, processor_id FROM loans WHERE status IN (${NOT_DONE.map(() => '?').join(',')})`).all(...NOT_DONE)) {
    const c = loanCompliance(l.id);
    const b = db.prepare('SELECT b.first_name, b.last_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(l.id);
    const who = `${b.first_name} ${b.last_name || ''}`.trim();
    for (const x of c.items.filter((i) => !i.done && (i.state === 'late' || i.state === 'soon') && i.key !== 'earliest_close')) {
      if (!once.run(l.id, x.key, `${x.due}:${x.state}`).changes) continue;
      const title = `${x.state === 'late' ? '🚨 Vencido' : '⏰ Vence pronto'}: ${x.label} · ${who} (${x.due})`;
      db.prepare("INSERT INTO tasks (loan_id, title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,?,'high',?,1)").run(l.id, title, x.help, x.due < c.today ? c.today : x.due, (x.key === 'cd' || x.key === 'appraisal') && l.processor_id ? l.processor_id : l.lo_id ?? firstLo());
      notifyUser(l.lo_id, { title: x.state === 'late' ? '🚨 Fecha vencida' : '⏰ Fecha por vencer', body: `${x.label} · ${who}`, url: `/loans/${l.id}` });
      n++;
    }
    for (const d of c.docs.filter((x) => x.state !== 'ok')) {
      if (!once.run(l.id, 'doc', `${d.item_id}:${d.expires}`).changes) continue;
      db.prepare("INSERT INTO tasks (loan_id, title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,date('now'),'high',?,1)")
        .run(l.id, `📄 ${d.name} de ${who} ${d.state === 'late' ? 'ya venció' : 'vence antes del cierre'} (${d.expires}): pedir uno actualizado`, `Vigencia de ${d.days} días desde ${d.from}.`, l.processor_id ?? l.lo_id ?? firstLo());
      n++;
    }
  }
  return n;
}

// ======================= lead assignment =======================
/** Picks who gets a new lead: matching rule first, then the chosen mode (one person or rotating turns). */
export function assignLead({ program = null, language = null } = {}) {
  const s = getSettings();
  const active = new Map(db.prepare("SELECT id, takes_leads FROM users WHERE active = 1 AND role IN ('lo','admin','processor','assistant')").all().map((u) => [u.id, u]));
  let rules = [];
  try { rules = JSON.parse(s.assign_rules || '[]'); } catch { /* ignore */ }
  for (const r of Array.isArray(rules) ? rules : []) {
    if (!active.has(Number(r.user_id))) continue;
    if (r.program && r.program !== program) continue;
    if (r.language && r.language !== language) continue;
    if (!r.program && !r.language) continue;
    return Number(r.user_id);
  }
  if (s.assign_mode === 'single' && active.has(Number(s.assign_user))) return Number(s.assign_user);
  if (s.assign_mode === 'round') {
    const pool = db.prepare("SELECT id FROM users WHERE active = 1 AND takes_leads = 1 AND role IN ('lo','admin') ORDER BY id").all().map((u) => u.id);
    if (pool.length) {
      const last = Number(s.assign_last_user) || 0;
      const next = pool.find((id) => id > last) ?? pool[0];
      setSetting('assign_last_user', String(next));
      return next;
    }
  }
  return firstLo();
}
/** Called after a new lead is created: notifies the person it was assigned to. */
export function announceLead(loanId) {
  const l = db.prepare('SELECT l.lo_id, l.lead_score, b.first_name, b.last_name, l.source FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(loanId);
  if (!l?.lo_id) return;
  notifyUser(l.lo_id, { title: `${l.lead_score >= 70 ? '🔥 ' : ''}Nuevo lead: ${l.first_name} ${l.last_name || ''}`.trim(), body: `${l.source || 'Web'} · llámalo en menos de 5 minutos`, url: `/loans/${loanId}` });
}

// ======================= duplicates =======================
const digits = (x) => String(x || '').replace(/\D/g, '').slice(-10);
export function duplicateGroups() {
  const rows = db.prepare(`SELECT b.id, b.first_name, b.last_name, b.email, b.phone, b.created_at, b.source,
      (SELECT COUNT(*) FROM loans l WHERE l.borrower_id = b.id OR l.co_borrower_id = b.id) AS loans FROM borrowers b`).all();
  const parent = new Map(rows.map((r) => [r.id, r.id]));
  const find = (x) => { while (parent.get(x) !== x) x = parent.get(x); return x; };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(Math.max(ra, rb), Math.min(ra, rb)); };
  const seen = new Map();
  for (const r of rows) {
    const keys = [r.email && `e:${r.email.trim().toLowerCase()}`, digits(r.phone).length === 10 && `p:${digits(r.phone)}`].filter(Boolean);
    for (const k of keys) { if (seen.has(k)) union(seen.get(k), r.id); else seen.set(k, r.id); }
  }
  const groups = new Map();
  for (const r of rows) { const g = find(r.id); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(r); }
  const ignored = new Set(String(getSettings().dup_ignored || '').split(',').filter(Boolean));
  return [...groups.values()].filter((g) => g.length > 1 && !ignored.has(g.map((x) => x.id).sort((a, b) => a - b).join('-')))
    .map((g) => ({ key: g.map((x) => x.id).sort((a, b) => a - b).join('-'), people: g.sort((a, b) => a.id - b.id).map((p) => ({ ...p, loanList: db.prepare('SELECT id, number, stage, status, program, created_at FROM loans WHERE borrower_id = ? OR co_borrower_id = ? ORDER BY id').all(p.id, p.id) })) }));
}
export function findMatches({ email, phone, excludeId = null }) {
  const d = digits(phone);
  return db.prepare('SELECT id, first_name, last_name, email, phone FROM borrowers WHERE id IS NOT ?').all(excludeId)
    .filter((b) => (email && b.email && b.email.trim().toLowerCase() === String(email).trim().toLowerCase()) || (d.length === 10 && digits(b.phone) === d)).slice(0, 5);
}
/** Moves everything from `remove` into `keep`, fills keep's empty fields, deletes `remove`. Optionally closes duplicate loans. */
export function mergeBorrowers(keep, remove, closeLoans = [], userId = null) {
  if (keep === remove) throw new Error('Elige dos contactos distintos');
  const a = db.prepare('SELECT * FROM borrowers WHERE id = ?').get(keep), b = db.prepare('SELECT * FROM borrowers WHERE id = ?').get(remove);
  if (!a || !b) throw new Error('Contacto no encontrado');
  db.transaction(() => {
    const fill = ['last_name', 'email', 'phone', 'entity_name', 'address', 'city', 'state', 'zip', 'birthday', 'source', 'referred_by_partner_id', 'sensitive', 'owner_id', 'ref_code', 'referred_by_borrower_id'];
    for (const f of fill) if ((a[f] == null || a[f] === '') && b[f] != null && b[f] !== '') db.prepare(`UPDATE borrowers SET ${f} = ? WHERE id = ?`).run(b[f], keep);
    const notes = [a.notes, b.notes].filter(Boolean).join('\n—\n');
    const tags = [...new Set([a.tags, b.tags].filter(Boolean).join(',').split(',').map((t) => t.trim()).filter(Boolean))].join(',');
    db.prepare("UPDATE borrowers SET notes = ?, tags = ?, opt_out = MAX(opt_out, ?), updated_at = datetime('now') WHERE id = ?").run(notes || null, tags || null, b.opt_out, keep);
    db.prepare('UPDATE borrowers SET ref_code = NULL WHERE id = ?').run(remove);
    db.prepare('UPDATE loans SET borrower_id = ? WHERE borrower_id = ?').run(keep, remove);
    db.prepare('UPDATE loans SET co_borrower_id = NULL WHERE co_borrower_id = ? AND borrower_id = ?').run(remove, keep);
    db.prepare('UPDATE loans SET co_borrower_id = ? WHERE co_borrower_id = ?').run(keep, remove);
    db.prepare('UPDATE activities SET borrower_id = ? WHERE borrower_id = ?').run(keep, remove);
    db.prepare('UPDATE social_contacts SET borrower_id = ? WHERE borrower_id = ?').run(keep, remove);
    db.prepare('UPDATE borrowers SET referred_by_borrower_id = ? WHERE referred_by_borrower_id = ?').run(keep, remove);
    for (const t of ['campaign_recipients', 'series_sends']) db.prepare(`UPDATE ${t} SET ref_id = ? WHERE kind = 'b' AND ref_id = ?`).run(keep, remove);
    db.prepare("DELETE FROM email_series_enroll WHERE kind = 'b' AND ref_id = ?").run(remove);
    db.prepare('DELETE FROM borrowers WHERE id = ?').run(remove);
    for (const id of closeLoans) {
      const l = db.prepare('SELECT id, status FROM loans WHERE id = ? AND borrower_id = ?').get(id, keep);
      if (!l || l.status === 'closed') continue;
      db.prepare("UPDATE loans SET status = 'lost', lost_reason = 'Duplicado', updated_at = datetime('now') WHERE id = ?").run(id);
      db.prepare("UPDATE enrollments SET status = 'stopped', stop_reason = 'duplicado', ended_at = datetime('now') WHERE loan_id = ? AND status = 'active'").run(id);
      db.prepare("UPDATE tasks SET done_at = datetime('now') WHERE loan_id = ? AND done_at IS NULL AND automated = 1").run(id);
      logActivity(id, 'system', 'Marcado como duplicado al unir contactos', { userId });
    }
    const main = db.prepare('SELECT id FROM loans WHERE borrower_id = ? ORDER BY status = \'active\' DESC, id DESC LIMIT 1').get(keep);
    if (main) logActivity(main.id, 'system', `Se unió el contacto duplicado ${b.first_name} ${b.last_name || ''} (${b.email || b.phone || '—'})`, { userId });
  })();
  return { ok: true };
}

// ======================= web push =======================
export function vapid() {
  const s = getSettings();
  if (s.vapid_public && s.vapid_private) return { publicKey: s.vapid_public, privateKey: s.vapid_private };
  const k = webpush.generateVAPIDKeys();
  setSetting('vapid_public', k.publicKey); setSetting('vapid_private', k.privateKey);
  return k;
}
/** Sends a push to every device the user registered. Never throws. */
export async function notifyUser(userId, { title, body, url = '/' }) {
  if (!userId || process.env.PUSH_DISABLED === '1') return 0;
  const subs = db.prepare('SELECT * FROM push_subs WHERE user_id = ?').all(userId);
  if (!subs.length) return 0;
  const k = vapid();
  const subject = getSettings().company_email ? `mailto:${getSettings().company_email}` : config.publicUrl.startsWith('https') ? config.publicUrl : 'https://example.com';
  let ok = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body, url }), { vapidDetails: { subject, publicKey: k.publicKey, privateKey: k.privateKey }, TTL: 3600 });
      db.prepare("UPDATE push_subs SET last_ok_at = datetime('now') WHERE id = ?").run(s.id); ok++;
    } catch (e) {
      if ([404, 410].includes(e.statusCode)) db.prepare('DELETE FROM push_subs WHERE id = ?').run(s.id);
    }
  }));
  return ok;
}
export const notifyLoanOwner = (loanId, msg) => { const l = loanId && db.prepare('SELECT lo_id FROM loans WHERE id = ?').get(loanId); return l?.lo_id ? notifyUser(l.lo_id, { url: `/loans/${loanId}`, ...msg }).catch(() => 0) : 0; };

// ======================= appointments =======================
export const APPT_KINDS = { call: 'Llamada', meeting: 'Reunión', video: 'Videollamada', closing: 'Cierre', appraisal: 'Avalúo', other: 'Otro' };
const fmtWhen = (utc, tz) => new Intl.DateTimeFormat('es', { timeZone: tz || 'America/New_York', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date(utc.replace(' ', 'T') + 'Z'));
/** Reminds the client ~24 h before (or right away if the appointment is sooner) by email or SMS. */
export async function runAppointmentReminders() {
  const s = getSettings();
  const due = db.prepare(`SELECT a.* FROM appointments a WHERE a.status = 'scheduled' AND a.remind_client = 1 AND a.reminded_at IS NULL AND a.loan_id IS NOT NULL
    AND a.starts_at > datetime('now', '+30 minutes') AND a.starts_at <= datetime('now', '+24 hours')`).all();
  let n = 0;
  for (const a of due) {
    db.prepare("UPDATE appointments SET reminded_at = datetime('now') WHERE id = ?").run(a.id);
    const ctx = loanContext(a.loan_id);
    if (!ctx) continue;
    const lang = ctx.borrower.language === 'en' ? 'en' : 'es';
    const when = fmtWhen(a.starts_at, s.reminder_tz);
    const lo = ctx.lo?.name || 'Tony Valdes';
    const body = lang === 'en'
      ? `Hi ${ctx.borrower.first_name}, this is a reminder of your ${APPT_KINDS[a.kind] ? a.title : 'appointment'} with ${lo} on ${when}${a.location ? ` (${a.location})` : ''}. If you need to change it, just reply to this message.`
      : `Hola ${ctx.borrower.first_name} 👋 Te recuerdo tu cita “${a.title}” con ${lo} el ${when}${a.location ? ` (${a.location})` : ''}. Si necesitas cambiarla, respóndeme este mensaje.`;
    const avail = channelsAvailable();
    const ch = ctx.borrower.phone && avail.sms ? 'sms' : ctx.borrower.email && avail.email ? 'email' : null;
    if (ch) { await sendMessage({ loanId: a.loan_id, channel: ch, to: ch === 'sms' ? ctx.borrower.phone : ctx.borrower.email, subject: lang === 'en' ? 'Appointment reminder' : 'Recordatorio de tu cita', body }); n++; }
  }
  // the LO: a push 15 minutes before
  for (const a of db.prepare("SELECT * FROM appointments WHERE status = 'scheduled' AND starts_at > datetime('now') AND starts_at <= datetime('now', '+15 minutes')").all()) {
    if (!db.prepare("INSERT OR IGNORE INTO compliance_alerts (loan_id, kind, ref) VALUES (?, 'appt', ?)").run(a.loan_id ?? 0, String(a.id)).changes) continue;
    notifyUser(a.user_id, { title: `📅 En 15 min: ${a.title}`, body: a.location || APPT_KINDS[a.kind] || '', url: '/agenda' }).catch(() => {});
  }
  return n;
}
const icsEsc = (t) => String(t || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const icsTime = (utc) => String(utc).slice(0, 19).replace(/[-: T]/g, '') + 'Z';
/** Read-only calendar feed for Google Calendar / iPhone (subscribe by URL). */
export function icsFeed(userId) {
  const rows = db.prepare(`SELECT a.*, b.first_name, b.last_name FROM appointments a LEFT JOIN loans l ON l.id = a.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id
    WHERE a.status <> 'cancelled' AND (a.user_id = ? OR a.user_id IS NULL) AND a.starts_at >= datetime('now', '-60 days') ORDER BY a.starts_at`).all(userId);
  const dates = db.prepare(`SELECT l.id, l.number, l.closing_date, l.appraisal_due, l.lock_expires, l.contingency_date, b.first_name, b.last_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id
    WHERE l.status IN ('active','on_hold') AND (l.lo_id = ? OR l.processor_id = ?)`).all(userId, userId);
  const host = config.publicUrl.replace(/^https?:\/\//, '');
  const stamp = icsTime(new Date().toISOString().replace('T', ' '));
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tony Valdes Loans//CRM//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsEsc(getSettings().company_name || 'CRM')}`];
  for (const a of rows) {
    const end = new Date(new Date(a.starts_at.replace(' ', 'T') + 'Z').getTime() + a.duration_min * 60e3).toISOString().replace('T', ' ');
    lines.push('BEGIN:VEVENT', `UID:appt-${a.id}@${host}`, `DTSTAMP:${stamp}`, `DTSTART:${icsTime(a.starts_at)}`, `DTEND:${icsTime(end)}`,
      `SUMMARY:${icsEsc(a.title + (a.first_name ? ` · ${a.first_name} ${a.last_name || ''}` : ''))}`, a.location ? `LOCATION:${icsEsc(a.location)}` : null,
      `DESCRIPTION:${icsEsc((a.notes || '') + (a.loan_id ? `\n${config.publicUrl}/loans/${a.loan_id}` : ''))}`, 'END:VEVENT');
  }
  const day = (d) => d.replace(/-/g, '');
  for (const l of dates) for (const [k, label] of [['closing_date', 'Cierre'], ['appraisal_due', 'Avalúo'], ['lock_expires', 'Vence lock'], ['contingency_date', 'Vence contingencia']]) {
    if (!l[k]) continue;
    lines.push('BEGIN:VEVENT', `UID:${k}-${l.id}@${host}`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${day(l[k])}`, `DTEND;VALUE=DATE:${day(addDays(l[k], 1))}`,
      `SUMMARY:${icsEsc(`${label}: ${l.first_name} ${l.last_name || ''} (${l.number})`)}`, `DESCRIPTION:${icsEsc(`${config.publicUrl}/loans/${l.id}`)}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.filter(Boolean).map((x) => (x.length > 74 ? x.match(/.{1,74}/g).join('\r\n ') : x)).join('\r\n');
}
export function calendarUrl(userId) {
  let t = db.prepare('SELECT calendar_token FROM users WHERE id = ?').get(userId)?.calendar_token;
  if (!t) { t = token(20); db.prepare('UPDATE users SET calendar_token = ? WHERE id = ?').run(t, userId); }
  return `${config.publicUrl}/api/public/calendar/${t}.ics`;
}

// ======================= NPS survey =======================
export const npsUrl = (loanId) => `${config.publicUrl}/encuesta/${signRef('nps', loanId)}`;
export async function runNps() {
  const s = getSettings();
  if (s.nps_enabled !== '1') return 0;
  const delay = Math.min(60, Math.max(1, Number(s.nps_delay_days) || 7));
  const due = db.prepare(`SELECT l.id FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.status = 'closed' AND l.funded_date IS NOT NULL
    AND l.funded_date <= date('now', ?) AND l.funded_date >= date('now', '-90 days') AND b.opt_out = 0 AND NOT EXISTS (SELECT 1 FROM nps n WHERE n.loan_id = l.id)`).all(`-${delay} days`);
  let n = 0;
  for (const { id } of due) {
    db.prepare("INSERT OR IGNORE INTO nps (loan_id, sent_at) VALUES (?, datetime('now'))").run(id);
    const ctx = loanContext(id);
    if (!ctx) continue;
    const en = ctx.borrower.language === 'en';
    const body = en
      ? `Hi ${ctx.borrower.first_name}! 🏡 Congratulations again on your new home. Could you tell us in 10 seconds how your experience was? ${npsUrl(id)}\n\nThank you!\n${ctx.lo?.name || 'Tony Valdes'}`
      : `¡Hola ${ctx.borrower.first_name}! 🏡 Felicidades otra vez por tu casa. ¿Nos cuentas en 10 segundos cómo fue tu experiencia? ${npsUrl(id)}\n\n¡Gracias!\n${ctx.lo?.name || 'Tony Valdes'}`;
    const avail = channelsAvailable();
    const ch = ctx.borrower.email && avail.email ? 'email' : ctx.borrower.phone && avail.sms ? 'sms' : null;
    if (ch) { await sendMessage({ loanId: id, channel: ch, to: ch === 'email' ? ctx.borrower.email : ctx.borrower.phone, subject: en ? 'How did we do?' : '¿Cómo te atendimos?', body }); n++; }
  }
  return n;
}

// ======================= conditions owed by Realtor / title =======================
export const OWNERS = { borrower: 'Cliente', realtor: 'Realtor', title: 'Title / escrow', lender: 'Lender / underwriter', lo: 'Loan Officer', processor: 'Processor', other: 'Otro' };
export async function runConditionReminders() {
  if (getSettings().partner_condition_reminders !== '1' || !channelsAvailable().email) return 0;
  const rows = db.prepare(`SELECT i.id, i.name, i.due_date, i.owner, l.id AS loan_id, l.number, l.property_address, b.first_name, substr(b.last_name,1,1) AS li,
      p.id AS pid, p.name AS pname, p.email AS pemail
    FROM items i JOIN loans l ON l.id = i.loan_id JOIN borrowers b ON b.id = l.borrower_id
    JOIN partners p ON p.id = CASE i.owner WHEN 'realtor' THEN l.realtor_id WHEN 'title' THEN l.title_partner_id END
    WHERE i.status IN ('needed','rejected') AND i.owner IN ('realtor','title') AND l.status IN ('active','on_hold') AND p.email IS NOT NULL
      AND (i.partner_reminded_at IS NULL OR i.partner_reminded_at <= datetime('now','-2 days'))`).all();
  const byPartnerLoan = new Map();
  for (const r of rows) { const k = `${r.pid}:${r.loan_id}`; if (!byPartnerLoan.has(k)) byPartnerLoan.set(k, []); byPartnerLoan.get(k).push(r); }
  let n = 0;
  for (const list of byPartnerLoan.values()) {
    const r = list[0];
    const items = list.map((x) => `• ${x.name}${x.due_date ? ` (para el ${x.due_date})` : ''}`).join('\n');
    const lo = db.prepare('SELECT u.name, u.phone FROM loans l LEFT JOIN users u ON u.id = l.lo_id WHERE l.id = ?').get(r.loan_id);
    const body = `Hola ${r.pname.split(' ')[0]},\n\nPara avanzar con el préstamo de ${r.first_name} ${r.li ? r.li + '.' : ''}${r.property_address ? ` (${r.property_address})` : ''} necesitamos de tu parte:\n\n${items}\n\nPuedes responder este correo con lo que tengas. ¡Gracias por tu ayuda!\n\n${lo?.name || 'Tony Valdes'}${lo?.phone ? ` · ${lo.phone}` : ''}`;
    const res = await sendBulkEmail({ to: r.pemail, subject: `Pendientes para el cierre de ${r.first_name} ${r.li ? r.li + '.' : ''}`, body, unsubscribe: null });
    if (res.ok) {
      for (const x of list) db.prepare("UPDATE items SET partner_reminded_at = datetime('now') WHERE id = ?").run(x.id);
      logActivity(r.loan_id, 'email', `Recordatorio de condiciones enviado a ${r.pname}:\n${items}`, { actor: 'Condiciones' });
      n++;
    }
  }
  return n;
}

// ======================= scheduler =======================
export function startProScheduler() {
  const often = () => runAppointmentReminders().catch((e) => console.error('appointments', e));
  const daily = async () => {
    const s = getSettings();
    const today = localDate(s.reminder_tz);
    if (s.pro_last_run === today || localHour(s.reminder_tz) < 8) return;
    setSetting('pro_last_run', today);
    try { runCompliance(); } catch (e) { console.error('compliance', e); }
    await runNps().catch((e) => console.error('nps', e));
    await runConditionReminders().catch((e) => console.error('conditions', e));
  };
  setTimeout(() => { often(); daily(); }, 20e3).unref();
  setInterval(often, 5 * 60e3).unref();
  setInterval(daily, 20 * 60e3).unref();
}
