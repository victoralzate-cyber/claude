import { db, getSettings } from './db.js';
import { loanContext, renderTemplate, sendMessage, channelsAvailable } from './notify.js';

const DOC_STAGES = ['application', 'preapproved', 'contract', 'processing', 'underwriting', 'conditional'];
const localNow = (tz) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24 };
};
const addDays = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

const DOCS_TEXT = 'Hola {nombre} 👋 Te recuerdo que para avanzar con tu préstamo todavía necesitamos:\n\n{documentos_pendientes}\n\nPuedes subirlos de forma segura aquí: {portal}\n\n— {lo_nombre}, {empresa}';
const CLOSING_TEXT = '¡Hola {nombre}! 🏡 Tu cierre está programado para el {fecha_cierre}. Recuerda traer tu ID con foto y confirmar con el title la cantidad exacta y la forma de pago (wire o cheque de caja). NUNCA envíes dinero por instrucciones recibidas solo por email sin confirmarlas por teléfono. Tu portal: {portal}\n\n— {lo_nombre}';

/** Sends one reminder over every enabled channel the borrower can receive. */
async function remind(loanId, kind, subject, text, channels) {
  const ctx = loanContext(loanId);
  if (!ctx) return [];
  const body = renderTemplate(text, ctx);
  const avail = channelsAvailable();
  const out = [];
  for (const ch of channels) {
    if (!avail[ch]) continue;
    const to = ch === 'email' ? ctx.borrower.email : ctx.borrower.phone;
    if (!to) continue;
    const r = await sendMessage({ loanId, channel: ch, to, subject: renderTemplate(subject, ctx), body });
    db.prepare('INSERT INTO reminder_log (loan_id, kind, channel, status) VALUES (?,?,?,?)').run(loanId, kind, ch, r.status);
    out.push({ loanId, kind, channel: ch, status: r.status });
  }
  return out;
}

/** Runs the reminder pass. `force` ignores the configured hour and once-a-day guard (used by "Ejecutar ahora"). */
export async function runReminders({ force = false, dryRun = false } = {}) {
  const s = getSettings();
  if (!force && s.reminders_enabled !== '1') return { skipped: 'disabled', sent: [] };
  const { date, hour } = localNow(s.reminder_tz || 'America/New_York');
  if (!force && (hour < Number(s.reminder_hour || 10) || s.reminders_last_run === date)) return { skipped: 'not_time', sent: [] };
  if (!force) db.prepare("INSERT INTO settings (key, value) VALUES ('reminders_last_run', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(date);

  const channels = (s.reminder_channels || 'email').split(',').map((x) => x.trim()).filter(Boolean);
  const docsEvery = Math.max(1, Number(s.reminder_docs_days || 3));
  const closingIn = Number(s.reminder_closing_days || 3);
  const plan = [];

  // 1) Pending documents, at most every N days per loan
  const loans = db.prepare(`SELECT l.id FROM loans l WHERE l.status = 'active' AND l.stage IN (${DOC_STAGES.map(() => '?').join(',')})
    AND EXISTS (SELECT 1 FROM items i WHERE i.loan_id = l.id AND i.borrower_visible = 1 AND i.status IN ('needed','rejected'))`).all(...DOC_STAGES);
  for (const { id } of loans) {
    const last = db.prepare("SELECT MAX(sent_at) t FROM reminder_log WHERE loan_id = ? AND kind = 'docs'").get(id).t;
    if (last && (Date.now() - new Date(last + 'Z').getTime()) / 864e5 < docsEvery - 0.1) continue;
    plan.push({ id, kind: 'docs', subject: 'Recordatorio: documentos pendientes', text: DOCS_TEXT });
  }
  // 2) Closing in exactly N days (once)
  if (closingIn > 0) {
    const target = addDays(date, closingIn);
    for (const { id } of db.prepare("SELECT id FROM loans WHERE status = 'active' AND closing_date = ?").all(target)) {
      if (db.prepare("SELECT 1 FROM reminder_log WHERE loan_id = ? AND kind = 'closing'").get(id)) continue;
      plan.push({ id, kind: 'closing', subject: 'Tu cierre se acerca 🏡', text: CLOSING_TEXT });
    }
  }
  if (dryRun) {
    const avail = channelsAvailable();
    return { plan: plan.map((p) => {
      const c = loanContext(p.id);
      const b = c?.borrower || {};
      const via = channels.filter((ch) => avail[ch] && (ch === 'email' ? b.email : b.phone));
      return { loanId: p.id, kind: p.kind, name: `${b.first_name || ''} ${b.last_name || ''}`.trim(), channels: via.length ? via : ['sin canal disponible'] };
    }), sent: [] };
  }
  const sent = [];
  for (const p of plan) sent.push(...(await remind(p.id, p.kind, p.subject, p.text, channels)));
  return { sent, planned: plan.length };
}

export function startReminderScheduler() {
  const tick = () => runReminders().catch((e) => console.error('reminders', e));
  setTimeout(tick, 30e3).unref();
  setInterval(tick, 15 * 60e3).unref();
}
