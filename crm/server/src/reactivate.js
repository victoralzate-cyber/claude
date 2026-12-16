// Reactivation of dormant leads: once a week the CRM finds leads with no contact in N days and prepares a personal
// message (Claude when ANTHROPIC_API_KEY is set, otherwise a template). Nothing is sent until a person approves it.
// TCPA: SMS only to people who gave written consent on a form; never to anyone who opted out.
import { db, getSettings } from './db.js';
import { logActivity } from './loans.js';
import { loanContext, sendMessage, channelsAvailable } from './notify.js';
import { aiStatus, draftReactivation } from './ai.js';
import { localNow } from './growth.js';
import { config } from './config.js';
import { PROGRAMS } from './domain.js';

const EARLY = "('lead','contacted','prequal','application')";
const STOP_REASONS = /no (quiere|interesad)|duplicad|spam|fraude|ya compr|otro lender|otro loan|muri|no molestar/i;

export function candidates(limit) {
  const s = getSettings();
  const days = Math.max(30, Number(s.reactivation_days) || 60);
  return db.prepare(`SELECT l.id, l.status, l.lost_reason, l.program, b.first_name, b.email, b.phone, b.sms_consent,
      MAX(COALESCE(l.last_activity_at, l.created_at), COALESCE((SELECT MAX(created_at) FROM messages m WHERE m.loan_id = l.id), '')) AS last_touch
    FROM loans l JOIN borrowers b ON b.id = l.borrower_id
    WHERE l.stage IN ${EARLY} AND l.status IN ('active','on_hold','lost') AND b.opt_out = 0 AND (b.email IS NOT NULL OR b.phone IS NOT NULL)
      AND NOT EXISTS (SELECT 1 FROM credit_plans p WHERE p.loan_id = l.id AND p.status IN ('active','ready'))
      AND NOT EXISTS (SELECT 1 FROM reactivations r WHERE r.loan_id = l.id AND (r.status = 'pending' OR r.created_at > datetime('now','-90 days')))
      AND NOT EXISTS (SELECT 1 FROM enrollments e WHERE e.loan_id = l.id AND e.status = 'active')
    GROUP BY l.id HAVING last_touch < datetime('now', ?)
    ORDER BY l.lead_score DESC, last_touch DESC LIMIT ?`).all(`-${days} days`, limit * 2)
    .filter((c) => !STOP_REASONS.test(c.lost_reason || '')).slice(0, limit);
}

const TEMPLATE = {
  es: (n, prog) => ({
    subject: `${n}, ¿sigues pensando en tu casa?`,
    body: `Hola ${n} 👋 Hace un tiempo hablamos sobre ${prog}. Desde entonces han salido opciones nuevas y muchas personas que no calificaban ya pudieron comprar.\n\n¿Sigue en pie tu plan? Si me cuentas cómo estás hoy, en 10 minutos te digo cuál sería tu mejor camino, sin compromiso.`,
  }),
  en: (n, prog) => ({
    subject: `${n}, still thinking about your home?`,
    body: `Hi ${n} 👋 We talked a while ago about ${prog}. Since then there are new options, and many people who did not qualify before have been able to buy.\n\nIs your plan still on? Tell me where you are today and in 10 minutes I will tell you your best path, no strings attached.`,
  }),
};
const progLabel = (p, lang) => {
  const name = PROGRAMS[p]?.name || 'tu préstamo';
  return lang === 'en' ? `your ${name} loan` : `tu préstamo ${name}`;
};

/** Prepares drafts for up to `limit` dormant leads. AI when available; a template otherwise or if AI fails. */
export async function prepareDrafts({ limit } = {}) {
  const s = getSettings();
  const max = Math.min(50, Math.max(1, limit || Number(s.reactivation_weekly) || 20));
  const list = candidates(max);
  const useAi = aiStatus().enabled;
  let made = 0;
  for (const c of list) {
    const ctx = loanContext(c.id);
    const lang = ctx.borrower.language === 'en' ? 'en' : 'es';
    const channel = ctx.borrower.email ? 'email' : (ctx.borrower.phone && ctx.borrower.sms_consent ? 'sms' : null);
    if (!channel) continue;
    let d = null, ai = 0;
    if (useAi) { try { d = await draftReactivation(c.id, channel); ai = 1; } catch { d = null; } }
    if (!d) d = { ...TEMPLATE[lang](ctx.borrower.first_name, progLabel(c.program, lang)), reason: 'Plantilla (la IA no está activada o no respondió).' };
    db.prepare('INSERT INTO reactivations (loan_id, channel, subject, body, reason, ai) VALUES (?,?,?,?,?,?)').run(c.id, channel, d.subject || null, d.body, d.reason || null, ai);
    made++;
  }
  return { made, candidates: list.length };
}

export function pendingDrafts() {
  return db.prepare(`SELECT r.*, l.number, l.status AS loan_status, l.stage, l.program, l.lost_reason, l.last_activity_at, b.first_name, b.last_name, b.email, b.phone, b.sms_consent, b.language
    FROM reactivations r JOIN loans l ON l.id = r.loan_id JOIN borrowers b ON b.id = l.borrower_id WHERE r.status = 'pending' ORDER BY r.id`).all();
}
export const recentResults = () => db.prepare(`SELECT r.id, r.loan_id, r.status, r.channel, r.result, r.decided_at, b.first_name, b.last_name,
    (SELECT COUNT(*) FROM messages m WHERE m.loan_id = r.loan_id AND m.direction = 'in' AND m.created_at > r.decided_at) AS replies
  FROM reactivations r JOIN loans l ON l.id = r.loan_id JOIN borrowers b ON b.id = l.borrower_id WHERE r.status IN ('sent','manual') ORDER BY r.decided_at DESC LIMIT 30`).all();

/** A person approves (optionally edited) and the CRM sends it; or marks it as sent by hand (WhatsApp), or discards it. */
export async function decide(id, d, user) {
  const r = db.prepare("SELECT * FROM reactivations WHERE id = ? AND status = 'pending'").get(id);
  if (!r) throw Object.assign(new Error('Este borrador ya no está pendiente.'), { code: 404 });
  if (d.action === 'discard') {
    db.prepare("UPDATE reactivations SET status = 'discarded', decided_by = ?, decided_at = datetime('now') WHERE id = ?").run(user.id, id);
    return { ok: true };
  }
  const ctx = loanContext(r.loan_id);
  const b = ctx.borrower;
  if (b.opt_out) throw Object.assign(new Error('Esta persona pidió no recibir mensajes.'), { code: 400 });
  const body = String(d.body ?? r.body).trim().slice(0, 4000);
  const subject = String(d.subject ?? r.subject ?? '').trim().slice(0, 120) || null;
  if (!body) throw Object.assign(new Error('Escribe el mensaje.'), { code: 400 });
  let status = 'manual', result = 'Enviado a mano (WhatsApp u otro)';
  if (d.action === 'send') {
    const channel = d.channel === 'sms' ? 'sms' : 'email';
    if (channel === 'sms' && !b.sms_consent) throw Object.assign(new Error('No hay consentimiento escrito para SMS de esta persona (TCPA). Usa email o escríbele a mano.'), { code: 400 });
    const to = channel === 'sms' ? b.phone : b.email;
    if (!to) throw Object.assign(new Error(channel === 'sms' ? 'No tiene teléfono.' : 'No tiene email.'), { code: 400 });
    if (!channelsAvailable()[channel]) throw Object.assign(new Error(channel === 'sms' ? 'SMS (Twilio) no está configurado.' : 'El correo (SMTP) no está configurado.'), { code: 400 });
    const sign = `— ${ctx.lo?.name || user.name}${ctx.lo?.phone ? `, ${ctx.lo.phone}` : ''}\n${getSettings().company_name}`;
    const text = channel === 'sms' ? `${body}\n${sign.split('\n')[0]}\nResponde STOP para no recibir mensajes.` : `${body}\n\n${sign}\n\n${b.language === 'en' ? 'If you prefer not to hear from us, reply STOP.' : 'Si prefieres no recibir mensajes, responde STOP.'}`;
    const res = await sendMessage({ loanId: r.loan_id, channel, to, subject: channel === 'email' ? subject : null, body: text, userId: user.id });
    if (res.status !== 'sent') throw Object.assign(new Error(`No se pudo enviar: ${res.error || 'error'}`), { code: 502 });
    status = 'sent'; result = `Enviado por ${channel === 'sms' ? 'SMS' : 'email'}`;
  }
  db.prepare('UPDATE reactivations SET status = ?, result = ?, body = ?, subject = ?, decided_by = ?, decided_at = datetime(\'now\') WHERE id = ?').run(status, result, body, subject, user.id, id);
  if (ctx.loan.status === 'lost') db.prepare("UPDATE loans SET status = 'active', lost_reason = NULL WHERE id = ?").run(r.loan_id);
  logActivity(r.loan_id, 'note', `🔁 Reactivación: ${result}${r.ai ? ' (borrador de IA aprobado por una persona)' : ''}`, { userId: user.id });
  db.prepare("INSERT INTO tasks (loan_id, title, due_date, priority, assigned_to, automated) VALUES (?,?,date('now','+3 days'),'normal',?,1)")
    .run(r.loan_id, `🔁 Seguimiento a ${b.first_name}: ¿respondió al mensaje de reactivación? Si no, llamar`, ctx.loan.lo_id || user.id);
  return { ok: true, status };
}

/** Weekly (Mondays, after 10 a.m. local): prepare this week's drafts and tell the team. */
export async function runReactivationWeekly({ force = false } = {}) {
  const s = getSettings();
  if (s.reactivation_enabled === '0' && !force) return { skipped: 'off' };
  const { date, hour } = localNow(s.reminder_tz);
  const dow = new Date(date + 'T12:00:00Z').getUTCDay();
  if (!force && (dow !== 1 || hour < 10 || s.reactivation_last_run === date)) return { skipped: 'not_time' };
  db.prepare("INSERT INTO settings (key, value) VALUES ('reactivation_last_run', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(date);
  const r = await prepareDrafts();
  if (r.made) {
    const lo = db.prepare("SELECT id FROM users WHERE active = 1 AND role IN ('lo','admin') ORDER BY role = 'lo' DESC, id LIMIT 1").get();
    db.prepare("INSERT INTO tasks (title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,date('now'),'high',?,1)")
      .run(`🔁 Revisar y aprobar ${r.made} mensajes para reactivar leads dormidos`, `Crecimiento → Reactivar. ${config.publicUrl}/crecimiento?tab=reactivar`, lo?.id ?? null);
  }
  return r;
}
