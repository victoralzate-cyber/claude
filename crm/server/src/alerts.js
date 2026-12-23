// Alarms for the team, so nothing slips: calls and tasks with a time, reminders before appointments,
// appointments nobody closed out, leads nobody contacted, client messages nobody answered,
// and a morning summary (push + email). The same list feeds the 🔔 bell in the CRM.
import { db, getSettings } from './db.js';
import { config } from './config.js';
import { notifyUser, loanCompliance, APPT_KINDS } from './pro.js';
import { sendNotice } from './notify.js';
import { inOfficeHours } from './flows.js';
import { STAGES } from './domain.js';
import { tvreAlerts } from './tvre.js';
import { statesFor, expiringLicenses, licenseLabel } from './licenses.js';
import { beat, beatError, heartbeats } from './heartbeat.js';
import fs from 'node:fs';
import { channelsAvailable } from './notify.js';
import { config as cfg } from './config.js';

const sqlAt = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const toMs = (utc) => new Date(String(utc).replace(' ', 'T') + 'Z').getTime();
const tzOf = (s = getSettings()) => s.reminder_tz || 'America/New_York';
const parts = (ms, tz) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
export const localToday = (tz = tzOf()) => { const p = parts(Date.now(), tz); return `${p.year}-${p.month}-${p.day}`; };
const localHour = (tz = tzOf()) => Number(parts(Date.now(), tz).hour) % 24;
const fmtDay = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('es', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const addDays = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/** "2026-12-14" + "15:30" in the office time zone → epoch ms. */
export function localToMs(date, time, tz = tzOf()) {
  const [y, m, d] = date.split('-').map(Number); const [hh, mm] = String(time || '09:00').split(':').map(Number);
  let guess = Date.UTC(y, m - 1, d, hh, mm);
  for (let i = 0; i < 2; i++) { const p = parts(guess, tz); const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute); guess += Date.UTC(y, m - 1, d, hh, mm) - shown; }
  return guess;
}
const hhmm = (ms, tz = tzOf()) => new Intl.DateTimeFormat('es-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
const fmtTime = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };

export const ALERT_DEFAULTS = { alert_appt_minutes: '60,10', alert_task_lead: '10', alert_lead_minutes: '5,30,120', alert_reply_hours: '2', alert_digest_hour: '8', alert_digest_email: '1', alert_afternoon: '1', alert_deal_stale_days: '14', alert_loan_stale_days: '10', alert_preapproval_days: '75', alert_off: '', licensed_states: 'GA,FL,NC,TN' };
// Every kind of alert belongs to a group the team can switch off (setting alert_off, comma list).
export const ALERT_GROUPS = [
  { key: 'appt', label: '📅 Citas', help: 'Antes de cada cita y después para marcar cómo te fue' },
  { key: 'task', label: '📞 Llamadas y tareas', help: 'Tareas con hora, atrasadas y el aviso de la tarde' },
  { key: 'lead', label: '🔥 Leads sin contactar', help: 'Lead nuevo que nadie ha llamado' },
  { key: 'reply', label: '💬 Mensajes sin responder', help: 'Cliente que escribió y nadie le contestó' },
  { key: 'compliance', label: '⚖️ Fechas legales y documentos vencidos', help: 'LE, CD, lock, avalúo, contingencia y vigencia de documentos' },
  { key: 'closing', label: '🏁 Cierres', help: 'Cierres en los próximos 3 días y fechas de cierre ya pasadas' },
  { key: 'preapproval', label: '📄 Pre-aprobaciones por vencer', help: 'Pre-aprobados que se acercan a los 90 días' },
  { key: 'loan_stale', label: '🐢 Préstamos estancados', help: 'Préstamos que no avanzan de etapa' },
  { key: 'docs', label: '📥 Documentos y condiciones', help: 'Documentos que subió el cliente sin revisar y condiciones pendientes cerca del cierre' },
  { key: 'signature', label: '✍️ Firmas pendientes', help: 'Documentos enviados a firmar hace más de 3 días' },
  { key: 'deal', label: '🗂 Oportunidades quietas', help: 'Deals de otros pipelines que no se mueven' },
  { key: 'tvre', label: '🏠 Real Estate (TVRE)', help: 'Due diligence, acuerdos por vencer y cierres de la parte inmobiliaria' },
  { key: 'social', label: '📱 Redes sociales', help: 'Comentarios sin responder en Facebook/Instagram y publicaciones que no salieron' },
  { key: 'license', label: '🗺️ Licencias', help: 'Préstamos en un estado donde el Loan Officer no tiene licencia y licencias por vencer (60, 30 y 7 días)' },
  { key: 'health', label: '🩺 Salud del sistema', help: 'Solo administradores: email/SMS sin configurar, respaldo atrasado, mensajes que fallaron' },
  { key: 'digest', label: '☀️ Resumen de la mañana', help: 'Push y correo con todo lo del día' },
];
const GROUP_OF = (kind) => kind.startsWith('social') ? 'social' : kind.startsWith('appt') ? 'appt' : kind.startsWith('task') || kind === 'afternoon' ? 'task' : kind.startsWith('lead') ? 'lead' : kind.startsWith('license') ? 'license'
  : kind === 'unanswered' ? 'reply' : kind === 'digest' ? 'digest' : kind === 'closing_overdue' ? 'closing' : kind === 'docs_review' || kind === 'conditions' ? 'docs' : kind.startsWith('health') ? 'health' : kind;
const alertOff = (kind) => String(getSettings().alert_off || '').split(',').includes(GROUP_OF(kind));
export const alertSettings = () => { const s = getSettings(); return Object.fromEntries(Object.keys(ALERT_DEFAULTS).map((k) => [k, s[k] ?? ALERT_DEFAULTS[k]])); };
const nums = (v) => String(v || '').split(',').map(Number).filter((n) => n > 0).sort((a, b) => b - a);

const staff = () => db.prepare("SELECT id, name, email, role FROM users WHERE active = 1 AND role IN ('admin','lo','processor','assistant')").all();
const admins = () => db.prepare("SELECT id FROM users WHERE active = 1 AND role = 'admin'").all().map((u) => u.id);
const fallbackUser = () => db.prepare("SELECT id FROM users WHERE active = 1 AND role IN ('lo','admin') ORDER BY role = 'lo' DESC, id LIMIT 1").get()?.id ?? null;

/** Sends a push once per (user, kind, ref). */
async function once(userId, kind, ref, msg) {
  if (!userId || alertOff(kind)) return false;
  if (!db.prepare('INSERT OR IGNORE INTO alert_log (user_id, kind, ref) VALUES (?,?,?)').run(userId, kind, String(ref)).changes) return false;
  await notifyUser(userId, msg).catch(() => 0);
  return true;
}

// ---------------------------------------------------------------- the live list (bell + summary)
const UNCONTACTED = `l.stage = 'lead' AND l.status = 'active' AND l.created_at > datetime('now','-7 days')
  AND NOT EXISTS (SELECT 1 FROM activities a WHERE a.loan_id = l.id AND a.user_id IS NOT NULL AND a.type IN ('call','whatsapp','sms','email','meeting','portal','messenger','instagram'))
  AND NOT EXISTS (SELECT 1 FROM tasks t WHERE t.loan_id = l.id AND t.done_at IS NOT NULL AND t.title LIKE 'Contactar%')`;
// The latest message from a client that nobody on the team (or the AI assistant) has answered yet.
// Automatic replies and sequences do not count as an answer; a logged call or WhatsApp from the app does.
const UNANSWERED = `SELECT m.loan_id, m.id, m.channel, m.created_at, m.sender, l.lo_id, b.first_name, b.last_name FROM messages m
  LEFT JOIN loans l ON l.id = m.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id
  WHERE m.direction = 'in' AND m.channel NOT IN ('email') AND m.created_at > datetime('now','-3 days')
    AND m.id = (SELECT MAX(x.id) FROM messages x WHERE x.direction = 'in' AND ((m.loan_id IS NOT NULL AND x.loan_id = m.loan_id) OR (m.loan_id IS NULL AND x.loan_id IS NULL AND x.sender = m.sender)))
    AND NOT EXISTS (SELECT 1 FROM messages o WHERE o.direction = 'out' AND o.id > m.id AND (o.user_id IS NOT NULL OR o.sender = 'ai')
      AND ((m.loan_id IS NOT NULL AND o.loan_id = m.loan_id) OR (m.loan_id IS NULL AND o.loan_id IS NULL AND (o.recipient = m.sender OR o.recipient = substr(m.sender, instr(m.sender, ':') + 1)))))
    AND (m.loan_id IS NULL OR NOT EXISTS (SELECT 1 FROM activities a WHERE a.loan_id = m.loan_id AND a.user_id IS NOT NULL AND a.type IN ('call','whatsapp','meeting') AND a.created_at >= m.created_at))`;

/** Everything that needs attention for one person, most urgent first. */
export function alertsFor(userId) {
  const s = getSettings(); const tz = tzOf(s); const today = localToday(tz); const now = Date.now();
  const user = db.prepare('SELECT id, role FROM users WHERE id = ?').get(userId);
  const isAdmin = user?.role === 'admin';
  const out = [];
  const off = new Set(String(getSettings().alert_off || '').split(',').filter(Boolean));
  const push = (level, kind, title, body, url, at = null) => { if (!off.has(GROUP_OF(kind))) out.push({ level, kind, title, body, url, at }); };

  // appointments: next 3 hours, and past ones nobody marked
  for (const a of db.prepare(`SELECT a.*, b.first_name, b.last_name FROM appointments a LEFT JOIN loans l ON l.id = a.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id
      WHERE a.status = 'scheduled' AND (a.user_id = ? OR (a.user_id IS NULL AND l.lo_id = ?)) AND a.starts_at BETWEEN ? AND ? ORDER BY a.starts_at`).all(userId, userId, sqlAt(now - 24 * 3600e3), sqlAt(now + 3 * 3600e3))) {
    const st = toMs(a.starts_at), end = st + a.duration_min * 60e3, who = a.first_name ? ` · ${a.first_name} ${a.last_name || ''}`.trimEnd() : '';
    if (end + 30 * 60e3 < now) push('warn', 'appt_unclosed', `¿Cómo te fue? ${a.title}${who}`, 'Márcala como hecha o “no llegó” para no perder el seguimiento', '/agenda', a.starts_at);
    else if (st > now) push(st - now <= 60 * 60e3 ? 'danger' : 'info', 'appt_soon', `${APPT_KINDS[a.kind] || 'Cita'} a las ${hhmm(st, tz)}: ${a.title}${who}`, a.location || '', '/agenda', a.starts_at);
    else push('danger', 'appt_now', `Ahora: ${a.title}${who}`, a.location || '', '/agenda', a.starts_at);
  }
  // tasks / calls
  const tasks = db.prepare(`SELECT t.*, b.first_name, b.last_name, d.title AS deal_title, d.pipeline_id FROM tasks t LEFT JOIN loans l ON l.id = t.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id
      LEFT JOIN deals d ON d.id = t.deal_id WHERE t.done_at IS NULL AND t.assigned_to = ? AND t.due_date IS NOT NULL AND t.due_date <= ? ORDER BY t.due_date, t.due_time`).all(userId, today);
  for (const t of tasks) {
    const who = t.first_name ? ` · ${t.first_name} ${t.last_name || ''}`.trimEnd() : t.deal_title ? ` · ${t.deal_title}` : '';
    const url = t.loan_id ? `/loans/${t.loan_id}` : t.deal_id ? `/pipeline?p=${t.pipeline_id}&deal=${t.deal_id}` : '/tasks';
    const icon = t.kind === 'call' ? '📞 ' : '';
    if (t.due_date < today) push('danger', 'task_overdue', `${icon}Atrasada: ${t.title}${who}`, `Vencía el ${new Date(t.due_date + 'T12:00:00Z').toLocaleDateString('es', { day: 'numeric', month: 'short', timeZone: 'UTC' })}`, url, t.due_date);
    else if (t.due_time) {
      const at = localToMs(t.due_date, t.due_time, tz);
      push(at < now ? 'danger' : at - now <= 60 * 60e3 ? 'warn' : 'info', at < now ? 'task_late_today' : 'task_today', `${icon}${at < now ? 'Pasó la hora' : 'Hoy ' + fmtTime(t.due_time)}: ${t.title}${who}`, at < now ? `Era a las ${fmtTime(t.due_time)}` : '', url, t.due_date + ' ' + t.due_time);
    } else push('info', 'task_today', `${icon}Hoy: ${t.title}${who}`, '', url, t.due_date);
  }
  // leads nobody contacted
  for (const l of db.prepare(`SELECT l.id, l.number, l.created_at, b.first_name, b.last_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE ${UNCONTACTED} AND (l.lo_id = ? OR (? AND l.lo_id IS NULL)) ORDER BY l.created_at`).all(userId, isAdmin ? 1 : 0)) {
    const mins = Math.round((now - toMs(l.created_at)) / 60e3);
    push(mins >= 30 ? 'danger' : 'warn', 'lead_uncontacted', `Lead sin contactar: ${l.first_name} ${l.last_name}`.trimEnd(), `Llegó hace ${mins < 60 ? mins + ' min' : mins < 1440 ? Math.round(mins / 60) + ' h' : Math.round(mins / 1440) + ' días'} · llámalo ya`, `/loans/${l.id}`, l.created_at);
  }
  // follow-up SLA by lead score: hot (65+) 2 hours, warm (40–64) 5 days, cold (<40) 60 days since the last contact
  const SLA = [[65, 2 / 24, 'danger', '🔥 caliente: 2 horas'], [40, 5, 'warn', 'tibio: 5 días'], [0, 60, 'info', 'frío: 60 días']];
  for (const l of db.prepare(`SELECT l.id, l.lead_score, l.created_at, b.first_name, b.last_name,
      (SELECT MAX(a.created_at) FROM activities a WHERE a.loan_id = l.id AND a.user_id IS NOT NULL AND a.type IN ('call','whatsapp','sms','email','meeting','messenger','instagram')) AS last_touch
      FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.status = 'active' AND l.stage IN ('lead','prequal') AND l.lead_score IS NOT NULL
      AND (l.lo_id = ? OR (? AND l.lo_id IS NULL))`).all(userId, isAdmin ? 1 : 0)) {
    if (!l.last_touch) continue; // never contacted: the "lead sin contactar" alarm covers it
    const [, limit, level, label] = SLA.find(([min]) => l.lead_score >= min);
    const since = (now - toMs(l.last_touch)) / 864e5;
    if (since > limit) push(level, 'lead_sla', `Seguimiento vencido (${label}): ${l.first_name} ${l.last_name || ''}`.trimEnd(), `Puntaje ${l.lead_score}/100 · último contacto hace ${since < 1 ? Math.round(since * 24) + ' h' : Math.round(since) + ' días'}`, `/loans/${l.id}`, l.last_touch);
  }
  // client messages nobody answered
  const replyH = Number(alertSettings().alert_reply_hours) || 2;
  for (const m of db.prepare(UNANSWERED).all()) {
    if ((m.loan_id && m.lo_id !== userId && !(isAdmin && !m.lo_id)) || (!m.loan_id && !isAdmin && userId !== fallbackUser())) continue;
    const h = (now - toMs(m.created_at)) / 3600e3;
    if (h < Math.min(replyH, 0.5)) continue;
    push(h >= replyH ? 'danger' : 'warn', 'unanswered', `Sin responder: ${m.first_name ? `${m.first_name} ${m.last_name || ''}`.trimEnd() : m.sender}`, `Escribió por ${m.channel} hace ${h < 1 ? Math.round(h * 60) + ' min' : Math.round(h) + ' h'}`, m.loan_id ? `/inbox?loan=${m.loan_id}` : '/inbox', m.created_at);
  }
  // compliance + key dates of their loans
  const mine = db.prepare("SELECT id, number, closing_date, lock_expires FROM loans WHERE status IN ('active','on_hold') AND (lo_id = ? OR processor_id = ?)").all(userId, userId);
  for (const l of mine) {
    const name = db.prepare('SELECT b.first_name, b.last_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(l.id);
    const who = `${name.first_name} ${name.last_name || ''}`.trimEnd();
    try {
      const c = loanCompliance(l.id);
      for (const it of c.items) {
        if (it.state === 'late') push('danger', 'compliance', `Vencido: ${it.label} · ${who}`, it.help || '', `/loans/${l.id}`, it.due);
        else if (it.state === 'soon' && it.left <= 2) push('warn', 'compliance', `${it.left <= 0 ? 'Hoy' : `En ${it.left} día(s)`}: ${it.label} · ${who}`, it.help || '', `/loans/${l.id}`, it.due);
      }
      for (const d of c.docs) if (d.state === 'late') push('warn', 'compliance', `Documento vencido: ${d.name} · ${who}`, `Pide uno actualizado (vigencia ${d.days} días)`, `/loans/${l.id}`, d.expires);
    } catch { /* a loan without dates */ }
    if (l.closing_date && l.closing_date < today) push('danger', 'closing_overdue', `Fecha de cierre pasada: ${who}`, `Era el ${fmtDay(l.closing_date)}. Actualiza la fecha o marca el préstamo como cerrado`, `/loans/${l.id}`, l.closing_date);
    if (l.closing_date && l.closing_date >= today && l.closing_date <= addDays(today, 3)) push('info', 'closing', `Cierre ${l.closing_date === today ? 'HOY' : 'el ' + fmtDay(l.closing_date)}: ${who}`, 'Confirma CD, hora, lugar y fondos', `/loans/${l.id}`, l.closing_date);
  }
  // mortgage loans: pre-approvals about to expire, loans that stopped moving, documents to review, signatures, conditions
  const myLoans = `l.status = 'active' AND (l.lo_id = ? OR l.processor_id = ? OR (? AND l.lo_id IS NULL))`;
  const who2 = (r) => `${r.first_name} ${r.last_name || ''}`.trimEnd();
  const preDays = Number(alertSettings().alert_preapproval_days) || 75;
  for (const r of db.prepare(`SELECT l.id, l.stage_changed_at, b.first_name, b.last_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE ${myLoans} AND l.stage = 'preapproved' AND l.stage_changed_at < datetime('now', ?)`).all(userId, userId, isAdmin ? 1 : 0, `-${preDays} days`)) {
    const d = Math.round((now - toMs(r.stage_changed_at)) / 864e5);
    push(d >= 90 ? 'danger' : 'warn', 'preapproval', `${d >= 90 ? 'Pre-aprobación vencida' : 'Pre-aprobación por vencer'}: ${who2(r)}`, `${d} días pre-aprobado. Pide documentos actualizados y renueva la carta`, `/loans/${r.id}`, r.stage_changed_at);
  }
  const loanStale = Number(alertSettings().alert_loan_stale_days) || 10;
  for (const r of db.prepare(`SELECT l.id, l.stage, l.stage_changed_at, b.first_name, b.last_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE ${myLoans} AND l.stage NOT IN ('lead','preapproved','closed') AND l.stage_changed_at < datetime('now', ?) ORDER BY l.stage_changed_at LIMIT 15`).all(userId, userId, isAdmin ? 1 : 0, `-${loanStale} days`)) {
    push('info', 'loan_stale', `Sin avanzar: ${who2(r)}`, `${Math.round((now - toMs(r.stage_changed_at)) / 864e5)} días en “${STAGES.find((x) => x.key === r.stage)?.name || r.stage}”. ¿Qué falta?`, `/loans/${r.id}`, r.stage_changed_at);
  }
  for (const r of db.prepare(`SELECT l.id, COUNT(*) n, MIN(i.updated_at) since, b.first_name, b.last_name FROM items i JOIN loans l ON l.id = i.loan_id JOIN borrowers b ON b.id = l.borrower_id WHERE ${myLoans} AND i.status = 'received' AND i.updated_at < datetime('now','-1 day') GROUP BY l.id`).all(userId, userId, isAdmin ? 1 : 0)) {
    push('warn', 'docs_review', `Documentos por revisar: ${who2(r)}`, `${r.n} documento(s) recibido(s) sin revisar`, `/loans/${r.id}`, r.since);
  }
  for (const r of db.prepare(`SELECT l.id, l.closing_date, COUNT(*) n, b.first_name, b.last_name FROM items i JOIN loans l ON l.id = i.loan_id JOIN borrowers b ON b.id = l.borrower_id WHERE ${myLoans} AND i.kind = 'condition' AND i.status IN ('needed','received','review') AND l.closing_date IS NOT NULL AND l.closing_date >= ? AND l.closing_date <= ? GROUP BY l.id`).all(userId, userId, isAdmin ? 1 : 0, today, addDays(today, 7))) {
    push('warn', 'conditions', `Condiciones abiertas con cierre el ${fmtDay(r.closing_date)}: ${who2(r)}`, `${r.n} condición(es) sin resolver`, `/loans/${r.id}`, r.closing_date);
  }
  for (const r of db.prepare(`SELECT l.id, s.title, s.created_at, b.first_name, b.last_name FROM signatures s JOIN loans l ON l.id = s.loan_id JOIN borrowers b ON b.id = l.borrower_id WHERE ${myLoans} AND s.status = 'pending' AND s.created_at < datetime('now','-3 days')`).all(userId, userId, isAdmin ? 1 : 0)) {
    push('info', 'signature', `Firma pendiente: ${who2(r)}`, `“${r.title}” enviado hace ${Math.round((now - toMs(r.created_at)) / 864e5)} días`, `/loans/${r.id}`, r.created_at);
  }
  // pipelines: opportunities stuck
  const staleDays = Number(alertSettings().alert_deal_stale_days) || 14;
  for (const d of db.prepare(`SELECT d.id, d.title, d.pipeline_id, d.stage_changed_at, s.name AS stage FROM deals d LEFT JOIN pipeline_stages s ON s.id = d.stage_id
      WHERE d.status = 'open' AND d.owner_id = ? AND d.stage_changed_at < datetime('now', ?) ORDER BY d.stage_changed_at LIMIT 10`).all(userId, `-${staleDays} days`)) {
    push('info', 'deal_stale', `Sin avanzar: ${d.title}`, `${Math.round((now - toMs(d.stage_changed_at)) / 864e5)} días en “${d.stage}”`, `/pipeline?p=${d.pipeline_id}&deal=${d.id}`, d.stage_changed_at);
  }
  // real estate (TVRE)
  try { for (const x of tvreAlerts(userId, isAdmin)) push(x.level, x.kind, x.title, x.body, x.url, x.at); } catch (e) { console.error('tvre alerts', e); }
  // licensed states: the Loan Officer's own state licenses (Ajustes → Licencias), or the company list if they have none
  {
    const cache = {};
    for (const r of db.prepare(`SELECT l.id, l.lo_id, l.property_state, l.created_at, b.first_name, b.last_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE ${myLoans} AND l.property_state IS NOT NULL AND trim(l.property_state) != ''`).all(userId, userId, isAdmin ? 1 : 0)) {
      const st = String(r.property_state).trim().toUpperCase();
      const lic = (cache[r.lo_id] ??= statesFor(r.lo_id));
      if (lic.states.length && !lic.states.includes(st)) push('danger', 'license', `Estado sin licencia (${st}): ${who2(r)}`, `${lic.expired.includes(st) ? 'La licencia de ' + st + ' está vencida. ' : ''}Licencias vigentes: ${lic.states.join(', ') || 'ninguna'}. Refiérelo o confirma con compliance antes de avanzar`, `/loans/${r.id}`, r.created_at);
    }
  }
  // licenses about to expire (own; admins see everyone's)
  for (const x of expiringLicenses(60, isAdmin ? null : userId)) {
    push(x.days < 0 ? 'danger' : x.days <= 30 ? 'warn' : 'info', 'license', `${x.days < 0 ? 'Vencida' : 'Vence en ' + x.days + ' días'}: ${licenseLabel(x)}${x.user_id !== userId ? ' · ' + x.user_name : ''}`, `Fecha: ${x.expires}. Renueva en NMLS (nmlsconsumeraccess / NMLS Resource Center) a tiempo`, '/settings/licenses', x.expires);
  }
  // social media (Loan Officers and admins)
  if (['admin', 'lo'].includes(user?.role)) {
    const c = db.prepare("SELECT COUNT(*) n, MIN(commented_at) since FROM social_comments WHERE status = 'new' AND commented_at > datetime('now','-14 days')").get();
    if (c.n) push(c.n >= 5 ? 'warn' : 'info', 'social_comments', `${c.n} comentario${c.n > 1 ? 's' : ''} sin responder en redes`, 'Facebook / Instagram: responder rápido sube el alcance y convierte', '/redes?tab=comentarios', c.since);
    for (const p of db.prepare("SELECT id, title, error, updated_at FROM social_posts WHERE status IN ('failed','partial') AND updated_at > datetime('now','-7 days') LIMIT 5").all()) {
      push('danger', 'social_failed', `No salió la publicación: ${p.title || 'sin título'}`, String(p.error || '').slice(0, 160), `/redes?post=${p.id}`, p.updated_at);
    }
  }
  // system health (admins)
  if (isAdmin) for (const h of healthItems()) push(h.level, h.kind, h.title, h.body, h.url);
  const rank = { danger: 0, warn: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level] || String(a.at || '').localeCompare(String(b.at || '')));
}

export const licensedStates = () => String(getSettings().licensed_states ?? ALERT_DEFAULTS.licensed_states).toUpperCase().split(/[\s,]+/).filter((x) => /^[A-Z]{2}$/.test(x));

/** Integrations health: what is not configured or failing. Shown to admins and sent once a month. */
export function healthItems() {
  const out = [];
  const ch = channelsAvailable();
  if (!ch.email) out.push({ level: 'warn', kind: 'health_email', title: 'Email sin configurar', body: 'Las secuencias y avisos por correo no salen. Configura SMTP en Entorno de Easypanel', url: '/settings' });
  if (!ch.sms && !ch.whatsapp) out.push({ level: 'info', kind: 'health_sms', title: 'SMS / WhatsApp sin configurar', body: 'Solo funcionan email y push. Configura Twilio o Meta en Entorno', url: '/settings' });
  let last = null; try { last = JSON.parse(getSettings().backup_last || 'null'); } catch { /* none */ }
  if (!last || Date.now() - new Date(last.at).getTime() > 2 * 864e5) out.push({ level: 'danger', kind: 'health_backup', title: 'Respaldo atrasado', body: last ? `Último respaldo: ${String(last.at).slice(0, 10)}` : 'Aún no hay respaldos', url: '/settings' });
  else if (String(last.remote || '').startsWith('error')) out.push({ level: 'warn', kind: 'health_backup', title: 'El respaldo externo (S3) falló', body: String(last.remote).slice(0, 140), url: '/settings' });
  const failed = db.prepare("SELECT COUNT(*) n FROM messages WHERE status = 'not_sent' AND created_at > datetime('now','-1 day')").get().n;
  if (failed >= 3) out.push({ level: 'warn', kind: 'health_messages', title: `${failed} mensajes no se enviaron en 24 h`, body: 'Revisa credenciales o saldo del proveedor', url: '/inbox' });
  try { const st = fs.statfsSync(cfg.dataDir); const free = st.bavail * st.bsize; if (free < 1024 ** 3) out.push({ level: 'danger', kind: 'health_disk', title: 'Disco casi lleno', body: `Quedan ${(free / 1024 ** 3).toFixed(2)} GB. Si se llena, el CRM deja de guardar`, url: '/settings/status' }); } catch { /* no statfs */ }
  { const hb = heartbeats().alerts; if (hb?.error && Date.now() - new Date(hb.error.at).getTime() < 15 * 60e3) out.push({ level: 'warn', kind: 'health_jobs', title: 'Error en procesos automáticos', body: hb.error.message, url: '/settings/status' }); }
  if (!cfg.ai?.enabled) out.push({ level: 'info', kind: 'health_ai', title: 'IA sin configurar', body: 'Agrega ANTHROPIC_API_KEY en Entorno para el asistente y la lectura de documentos', url: '/settings' });
  return out;
}

// ---------------------------------------------------------------- the minute-by-minute engine
export async function runAlerts() {
  const s = getSettings(); const tz = tzOf(s); const a = alertSettings(); const now = Date.now(); let sent = 0;
  const ownerOf = (row) => row.user_id || row.lo_id || fallbackUser();

  // 1) before each appointment (e.g. 60 and 10 minutes)
  const leads = nums(a.alert_appt_minutes);
  if (leads.length) {
    for (const ap of db.prepare(`SELECT a.*, l.lo_id, b.first_name, b.last_name, b.phone FROM appointments a LEFT JOIN loans l ON l.id = a.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id
        WHERE a.status = 'scheduled' AND a.starts_at > ? AND a.starts_at <= ?`).all(sqlAt(now), sqlAt(now + leads[0] * 60e3 + 60e3))) {
      const left = (toMs(ap.starts_at) - now) / 60e3;
      const m = [...leads].reverse().find((x) => left <= x + 0.5);
      if (m == null) continue;
      const who = ap.first_name ? ` · ${ap.first_name} ${ap.last_name || ''}`.trimEnd() : '';
      if (await once(ownerOf(ap), `appt${m}`, ap.id, { title: `📅 En ${Math.max(1, Math.round(left))} min: ${ap.title}${who}`, body: [APPT_KINDS[ap.kind], ap.location, ap.phone].filter(Boolean).join(' · '), url: '/agenda' })) sent++;
    }
  }
  // 2) appointments that ended 30 min ago and nobody marked
  for (const ap of db.prepare(`SELECT a.*, l.lo_id, b.first_name FROM appointments a LEFT JOIN loans l ON l.id = a.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id
      WHERE a.status = 'scheduled' AND a.starts_at > ? AND a.starts_at < ?`).all(sqlAt(now - 24 * 3600e3), sqlAt(now))) {
    if (toMs(ap.starts_at) + (ap.duration_min + 30) * 60e3 > now) continue;
    if (await once(ownerOf(ap), 'appt_after', ap.id, { title: `¿Cómo te fue? ${ap.title}${ap.first_name ? ' · ' + ap.first_name : ''}`, body: 'Márcala como hecha o “no llegó” (crea la tarea de reagendar)', url: '/agenda' })) sent++;
  }
  // 3) calls / tasks with a time: a few minutes before, and 1 hour late
  const lead = Number(a.alert_task_lead) || 10;
  const today = localToday(tz);
  for (const t of db.prepare(`SELECT t.*, b.first_name, b.last_name, b.phone, d.title AS deal_title, d.pipeline_id FROM tasks t LEFT JOIN loans l ON l.id = t.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id
      LEFT JOIN deals d ON d.id = t.deal_id WHERE t.done_at IS NULL AND t.due_time IS NOT NULL AND t.due_date BETWEEN ? AND ?`).all(addDays(today, -1), today)) {
    const at = localToMs(t.due_date, t.due_time, tz);
    const who = t.first_name ? ` · ${t.first_name} ${t.last_name || ''}`.trimEnd() : t.deal_title ? ` · ${t.deal_title}` : '';
    const url = t.loan_id ? `/loans/${t.loan_id}` : t.deal_id ? `/pipeline?p=${t.pipeline_id}&deal=${t.deal_id}` : '/tasks';
    const user = t.assigned_to || fallbackUser();
    if (now >= at - lead * 60e3 && now < at + 3 * 3600e3 && await once(user, 'task_soon', `${t.id}@${t.due_date}${t.due_time}`, { title: `${t.kind === 'call' ? '📞' : '⏰'} ${fmtTime(t.due_time)}: ${t.title}${who}`, body: t.phone && t.kind === 'call' ? `Tel. ${t.phone}` : t.notes || '', url })) sent++;
    if (now >= at + 60 * 60e3 && now < at + 12 * 3600e3 && await once(user, 'task_late', `${t.id}@${t.due_date}${t.due_time}`, { title: `⚠️ Pendiente desde las ${fmtTime(t.due_time)}: ${t.title}${who}`, body: 'Márcala hecha o cámbiale la hora', url })) sent++;
  }
  const office = inOfficeHours(s);
  // 4) leads nobody contacted (5 / 30 / 120 min): only in office hours, and the last step also goes to the admins
  const steps = nums(a.alert_lead_minutes).reverse();
  if (steps.length && office) {
    for (const l of db.prepare(`SELECT l.id, l.lo_id, l.created_at, b.first_name, b.last_name, b.phone FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE ${UNCONTACTED}`).all()) {
      const mins = (now - toMs(l.created_at)) / 60e3;
      const step = [...steps].reverse().find((x) => mins >= x);
      if (step == null || mins > 3 * 1440) continue;
      const msg = { title: `🔥 Lead sin contactar (${Math.round(mins) < 60 ? Math.round(mins) + ' min' : Math.round(mins / 60) + ' h'}): ${l.first_name} ${l.last_name || ''}`.trimEnd(), body: l.phone ? `Llámalo ya: ${l.phone}` : 'Contáctalo ya', url: `/loans/${l.id}` };
      if (await once(l.lo_id || fallbackUser(), `lead${step}`, l.id, msg)) sent++;
      if (step === steps[steps.length - 1]) for (const ad of admins()) if (ad !== l.lo_id && await once(ad, `lead${step}`, l.id, msg)) sent++;
    }
  }
  // 5) client messages nobody answered (office hours)
  const replyH = Number(a.alert_reply_hours) || 0;
  if (replyH && office) {
    for (const m of db.prepare(UNANSWERED).all()) {
      if ((now - toMs(m.created_at)) / 3600e3 < replyH) continue;
      const msg = { title: `💬 Sin responder hace ${Math.round((now - toMs(m.created_at)) / 3600e3)} h: ${m.first_name ? `${m.first_name} ${m.last_name || ''}`.trimEnd() : m.sender}`, body: `Mensaje por ${m.channel}`, url: m.loan_id ? `/inbox?loan=${m.loan_id}` : '/inbox' };
      const to = m.loan_id ? [m.lo_id || fallbackUser()] : admins().length ? admins() : [fallbackUser()];
      for (const u of to) if (await once(u, 'unanswered', m.id, msg)) sent++;
    }
  }
  // license expirations: one push to the Loan Officer and the admins at 60, 30, 7 and 0 days
  for (const x of expiringLicenses(60)) {
    const step = [0, 7, 30, 60].find((d) => x.days <= d);
    if (step == null) continue;
    const msg = { title: `🪪 ${x.days < 0 ? 'Licencia vencida' : 'Licencia por vencer'}: ${licenseLabel(x)}`, body: `${x.user_name} · ${x.days < 0 ? 'venció el' : 'vence el'} ${x.expires}`, url: '/settings/licenses' };
    for (const uid of new Set([x.user_id, ...db.prepare("SELECT id FROM users WHERE role = 'admin' AND active = 1").all().map((u) => u.id)]))
      if (await once(uid, 'license_exp', `${x.id}-${step}`, msg)) sent++;
  }
  // 6) morning summary (push + email) and 7) afternoon check
  const hour = localHour(tz);
  // monthly integrations check (and right away if a backup is late)
  if (hour >= 9 && hour < 12) {
    const items = healthItems();
    for (const ad of admins()) {
      if (await once(ad, 'health_month', today.slice(0, 7), { title: items.length ? `🩺 Revisión mensual: ${items.length} punto(s) por atender` : '🩺 Revisión mensual: todo en orden', body: items.map((i) => i.title).join(' · ') || 'Email, mensajes y respaldos funcionando', url: '/' })) sent++;
      const late = items.find((i) => i.kind === 'health_backup' && i.level === 'danger');
      if (late && await once(ad, 'health_backup', today, { title: '🩺 Respaldo atrasado', body: late.body, url: '/settings' })) sent++;
    }
  }
  if (hour >= (Number(a.alert_digest_hour) || 8) && hour < 12) for (const u of staff()) sent += await morningSummary(u, today, a);
  if (a.alert_afternoon !== '0' && hour >= 14 && hour < 18) {
    for (const u of staff()) {
      const n = db.prepare('SELECT COUNT(*) n FROM tasks WHERE done_at IS NULL AND assigned_to = ? AND due_date IS NOT NULL AND due_date <= ?').get(u.id, today).n;
      if (n && await once(u.id, 'afternoon', today, { title: `⏰ Te quedan ${n} tarea(s) para hoy o atrasadas`, body: 'Ciérralas o muévelas antes de terminar el día', url: '/tasks' })) sent++;
    }
  }
  return sent;
}

async function morningSummary(u, today, a) {
  if (alertOff('digest')) return 0;
  if (db.prepare("SELECT 1 FROM alert_log WHERE user_id = ? AND kind = 'digest' AND ref = ?").get(u.id, today)) return 0;
  const items = alertsFor(u.id);
  db.prepare("INSERT OR IGNORE INTO alert_log (user_id, kind, ref) VALUES (?, 'digest', ?)").run(u.id, today);
  const appts = db.prepare(`SELECT a.*, b.first_name, b.last_name FROM appointments a LEFT JOIN loans l ON l.id = a.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id
    WHERE a.status = 'scheduled' AND (a.user_id = ? OR (a.user_id IS NULL AND l.lo_id = ?)) AND a.starts_at BETWEEN ? AND ? ORDER BY a.starts_at`).all(u.id, u.id, sqlAt(localToMs(today, '00:00')), sqlAt(localToMs(today, '23:59')));
  const count = (k) => items.filter((i) => k.includes(i.kind)).length;
  const overdue = count(['task_overdue']), todayTasks = count(['task_today', 'task_late_today']), leads = count(['lead_uncontacted']), unans = count(['unanswered']), comp = count(['compliance']);
  if (!items.length && !appts.length) return 0;
  const line = [appts.length && `${appts.length} cita(s)`, todayTasks && `${todayTasks} tarea(s)/llamada(s) hoy`, overdue && `${overdue} atrasada(s)`, leads && `${leads} lead(s) sin contactar`, unans && `${unans} mensaje(s) sin responder`, comp && `${comp} fecha(s) de cumplimiento`].filter(Boolean).join(' · ');
  await notifyUser(u.id, { title: '☀️ Tu día', body: line || 'Revisa tus pendientes', url: '/' }).catch(() => 0);
  if (a.alert_digest_email !== '0' && u.email) {
    const tz = tzOf();
    const sec = (title, rows) => (rows.length ? `\n${title}\n${rows.map((r) => '• ' + r).join('\n')}\n` : '');
    const body = `Buenos días ${u.name.split(' ')[0]}, esto es lo que tienes hoy:\n`
      + sec('📅 CITAS', appts.map((x) => `${hhmm(toMs(x.starts_at), tz)} — ${x.title}${x.first_name ? ` (${x.first_name} ${x.last_name || ''})` : ''}${x.location ? ' · ' + x.location : ''}`))
      + sec('🔥 URGENTE', items.filter((i) => i.level === 'danger' && !i.kind.startsWith('appt')).map((i) => `${i.title}${i.body ? ' — ' + i.body : ''}`))
      + sec('📋 PARA HOY', items.filter((i) => i.level !== 'danger' && !i.kind.startsWith('appt')).map((i) => `${i.title}${i.body ? ' — ' + i.body : ''}`))
      + `\nAbrir el CRM: ${config.publicUrl}/`;
    await sendNotice('email', u.email, `☀️ Tu día: ${line || 'pendientes'}`, body);
  }
  return 1;
}

export function startAlertScheduler() {
  const tick = () => { beat('alerts'); return runAlerts().catch((e) => { beatError('alerts', e); console.error('alerts', e); }); };
  setTimeout(tick, 25e3).unref();
  setInterval(tick, 60e3).unref();
  // keep the log small
  setInterval(() => db.prepare("DELETE FROM alert_log WHERE at < datetime('now','-30 days')").run(), 24 * 3600e3).unref();
}
