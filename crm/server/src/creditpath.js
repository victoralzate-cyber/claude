// Credit path ("Ruta de crédito"): a 3–12 month plan for leads who do not qualify yet. Steps the client sees in their
// portal, a check-in every 30 days (task for the LO + an optional encouragement message), and when the score reaches
// the goal the loan goes back to the active Pipeline as "ready to pre-approve".
import { db, getSettings } from './db.js';
import { logActivity, moveStage } from './loans.js';
import { loanContext, sendMessage, channelsAvailable } from './notify.js';
import { notifyUser } from './pro.js';
import { config } from './config.js';

/** Minimum score most lenders ask per program (goal suggestion; the LO can change it). */
export const GOAL_BY_PROGRAM = { fha: 580, va: 620, usda: 640, conventional: 620, jumbo: 700, dscr: 660, bankstatement: 620, itin: 640, heloc: 680, refi: 620 };
export const DEFAULT_STEPS = [
  'Pagar todas tus cuentas a tiempo: cero atrasos desde hoy',
  'Bajar el uso de tus tarjetas a menos del 30% del límite (ideal 10%) antes de la fecha de corte',
  'No abrir crédito nuevo ni cerrar tus tarjetas más antiguas',
  'Revisar tus 3 reportes gratis en annualcreditreport.com y disputar errores',
  'Si tienes poco historial: tarjeta asegurada o ser usuario autorizado de alguien con buen crédito',
  'Ahorrar para tu pago inicial y costos de cierre',
];
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const clean = (steps) => (Array.isArray(steps) ? steps : []).map((x) => ({ text: String(x?.text ?? x ?? '').trim().slice(0, 200), done: !!x?.done })).filter((x) => x.text).slice(0, 15);

export const planOf = (loanId) => {
  const p = db.prepare('SELECT * FROM credit_plans WHERE loan_id = ?').get(loanId);
  if (!p) return null;
  return { ...p, steps: JSON.parse(p.steps || '[]'), checks: db.prepare('SELECT id, score, note, by_name, at FROM credit_checks WHERE plan_id = ? ORDER BY id DESC').all(p.id) };
};

export function startPlan(loanId, d, user) {
  const loan = db.prepare('SELECT id, program, credit_score, lo_id FROM loans WHERE id = ?').get(loanId);
  if (!loan) throw Object.assign(new Error('Préstamo no encontrado'), { code: 404 });
  const goal = Number(d.goal_score) || GOAL_BY_PROGRAM[loan.program] || 620;
  if (goal < 500 || goal > 850) throw Object.assign(new Error('La meta debe estar entre 500 y 850.'), { code: 400 });
  const start = Number(d.start_score) || loan.credit_score || null;
  const months = Math.min(12, Math.max(3, Number(d.months) || 6));
  const steps = clean(d.steps?.length ? d.steps : DEFAULT_STEPS.map((text) => ({ text })));
  const savings = Number(d.savings_goal) > 0 ? Number(d.savings_goal) : null;
  db.prepare(`INSERT INTO credit_plans (loan_id, start_score, goal_score, current_score, months, savings_goal, steps, status, next_check, notify_client, created_by)
    VALUES (?,?,?,?,?,?,?,'active',?,?,?) ON CONFLICT(loan_id) DO UPDATE SET start_score = excluded.start_score, goal_score = excluded.goal_score, current_score = excluded.current_score,
    months = excluded.months, savings_goal = excluded.savings_goal, steps = excluded.steps, status = 'active', next_check = excluded.next_check, notify_client = excluded.notify_client, updated_at = datetime('now')`)
    .run(loanId, start, goal, start, months, savings, JSON.stringify(steps), day(30), d.notify_client === false ? 0 : 1, user?.id ?? null);
  // The lead leaves the active Pipeline while working on the plan (it does not count as lost).
  db.prepare("UPDATE loans SET status = 'on_hold', updated_at = datetime('now') WHERE id = ? AND status IN ('active','lost')").run(loanId);
  logActivity(loanId, 'note', `📈 Ruta de crédito iniciada: de ${start ?? '¿?'} a ${goal} en ${months} meses · ${steps.length} pasos · chequeo cada 30 días`, { userId: user?.id });
  db.prepare("UPDATE tasks SET done_at = datetime('now') WHERE loan_id = ? AND done_at IS NULL AND automated = 1 AND title LIKE 'Contactar al lead%'").run(loanId);
  return planOf(loanId);
}

export function updatePlan(loanId, d, user) {
  const p = planOf(loanId);
  if (!p) throw Object.assign(new Error('No hay ruta de crédito'), { code: 404 });
  const steps = d.steps ? clean(d.steps) : p.steps;
  const goal = d.goal_score != null ? Number(d.goal_score) : p.goal_score;
  if (!(goal >= 500 && goal <= 850)) throw Object.assign(new Error('La meta debe estar entre 500 y 850.'), { code: 400 });
  db.prepare("UPDATE credit_plans SET steps = ?, goal_score = ?, savings_goal = ?, notify_client = ?, updated_at = datetime('now') WHERE id = ?")
    .run(JSON.stringify(steps), goal, d.savings_goal !== undefined ? (Number(d.savings_goal) > 0 ? Number(d.savings_goal) : null) : p.savings_goal, d.notify_client !== undefined ? (d.notify_client ? 1 : 0) : p.notify_client, p.id);
  const newly = steps.filter((s, i) => s.done && !p.steps[i]?.done && p.steps[i]?.text === s.text);
  if (newly.length) logActivity(loanId, 'note', `✅ Ruta de crédito: ${newly.map((s) => s.text).join(' · ')}`, { userId: user?.id });
  return planOf(loanId);
}

/** New score (from a soft pull, a report the client sent, or a call). Reaching the goal reactivates the loan. */
export function checkIn(loanId, d, user) {
  const p = planOf(loanId);
  if (!p) throw Object.assign(new Error('No hay ruta de crédito'), { code: 404 });
  const score = d.score === '' || d.score == null ? null : Number(d.score);
  if (score != null && !(score >= 300 && score <= 850)) throw Object.assign(new Error('El puntaje debe estar entre 300 y 850.'), { code: 400 });
  const note = String(d.note || '').trim().slice(0, 500) || null;
  db.prepare('INSERT INTO credit_checks (plan_id, score, note, by_name) VALUES (?,?,?,?)').run(p.id, score, note, user?.name || null);
  const reached = score != null && score >= p.goal_score;
  db.prepare("UPDATE credit_plans SET current_score = COALESCE(?, current_score), last_check = date('now'), next_check = ?, status = ?, updated_at = datetime('now') WHERE id = ?")
    .run(score, reached ? null : day(30), reached ? 'ready' : 'active', p.id);
  if (score != null) db.prepare('UPDATE loans SET credit_score = ? WHERE id = ?').run(score, loanId);
  logActivity(loanId, 'note', `📈 Chequeo de crédito: ${score ?? 'sin puntaje nuevo'}${p.current_score && score ? ` (${score - p.current_score >= 0 ? '+' : ''}${score - p.current_score})` : ''} · meta ${p.goal_score}${note ? `\n${note}` : ''}`, { userId: user?.id });
  if (reached) reachGoal(loanId, p, score, user);
  return planOf(loanId);
}

function reachGoal(loanId, p, score, user) {
  const loan = db.prepare('SELECT stage, lo_id FROM loans WHERE id = ?').get(loanId);
  db.prepare("UPDATE loans SET status = 'active', priority = 'high', updated_at = datetime('now') WHERE id = ?").run(loanId);
  if (['lead', 'contacted'].includes(loan.stage)) { try { moveStage(loanId, 'prequal', user?.id ?? null); } catch { /* custom stages */ } }
  const ctx = loanContext(loanId);
  db.prepare("INSERT INTO tasks (loan_id, title, due_date, priority, assigned_to, automated) VALUES (?,?,date('now'),'high',?,1)")
    .run(loanId, `🎉 ${ctx?.borrower?.first_name} llegó a su meta de crédito (${score}). Llamar y pre-aprobar hoy`, loan.lo_id);
  logActivity(loanId, 'note', `🎉 Meta de crédito alcanzada (${score} ≥ ${p.goal_score}): vuelve al Pipeline listo para pre-aprobar`, { actor: 'Ruta de crédito' });
  notifyUser(loan.lo_id, { title: `🎉 ${ctx?.borrower?.first_name} llegó a su meta de crédito`, body: `Puntaje ${score}: listo para pre-aprobar`, url: `/loans/${loanId}` }).catch(() => {});
}

export function stopPlan(loanId, user) {
  const p = planOf(loanId);
  if (!p) return false;
  db.prepare("UPDATE credit_plans SET status = 'stopped', next_check = NULL, updated_at = datetime('now') WHERE id = ?").run(p.id);
  logActivity(loanId, 'note', 'Ruta de crédito detenida', { userId: user?.id });
  return true;
}

export function creditOverview() {
  return db.prepare(`SELECT p.id, p.loan_id, p.start_score, p.goal_score, p.current_score, p.months, p.status, p.next_check, p.last_check, p.steps, p.created_at,
      l.number, l.program, l.lo_id, b.first_name, b.last_name FROM credit_plans p JOIN loans l ON l.id = p.loan_id JOIN borrowers b ON b.id = l.borrower_id
    ORDER BY p.status = 'ready' DESC, p.status = 'active' DESC, p.next_check`).all()
    .map((p) => { const st = JSON.parse(p.steps || '[]'); return { ...p, steps: undefined, steps_done: st.filter((s) => s.done).length, steps_total: st.length }; });
}

const NUDGE = {
  es: (n, p, left) => `Hola ${n} 👋 ¿Cómo vas con tu ruta de crédito? Tu meta es ${p.goal_score}${p.current_score ? ` y la última vez estabas en ${p.current_score}` : ''}.\n\n${left.length ? `Te quedan estos pasos:\n${left.map((s) => `• ${s.text}`).join('\n')}\n\n` : ''}Respóndeme con tu puntaje más reciente (o mándame una foto del reporte por tu portal) y te digo cuánto te falta para comprar tu casa 🏡`,
  en: (n, p, left) => `Hi ${n} 👋 How is your credit plan going? Your goal is ${p.goal_score}${p.current_score ? ` and last time you were at ${p.current_score}` : ''}.\n\n${left.length ? `Steps left:\n${left.map((s) => `• ${s.text}`).join('\n')}\n\n` : ''}Reply with your latest score (or upload your report in your portal) and I will tell you how close you are to buying your home 🏡`,
};

/** Daily: check-ins that are due get a task for the LO and, if allowed, a friendly email (or SMS with consent). */
export async function runCreditChecks() {
  const due = db.prepare("SELECT p.*, l.lo_id FROM credit_plans p JOIN loans l ON l.id = p.loan_id WHERE p.status = 'active' AND p.next_check IS NOT NULL AND p.next_check <= date('now')").all();
  const avail = channelsAvailable();
  let n = 0;
  for (const p of due) {
    db.prepare('UPDATE credit_plans SET next_check = ? WHERE id = ?').run(day(30), p.id);
    const ctx = loanContext(p.loan_id);
    if (!ctx) continue;
    const b = ctx.borrower;
    db.prepare("INSERT INTO tasks (loan_id, title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,date('now'),'normal',?,1)")
      .run(p.loan_id, `📈 Chequeo mensual de crédito de ${b.first_name}: pedir puntaje actual (meta ${p.goal_score})`, 'Regístralo en el préstamo → Ruta de crédito → Registrar chequeo.', p.lo_id);
    if (p.notify_client && !b.opt_out) {
      const lang = b.language === 'en' ? 'en' : 'es';
      const left = JSON.parse(p.steps || '[]').filter((s) => !s.done).slice(0, 4);
      const body = `${NUDGE[lang](b.first_name, p, left)}\n\n— ${ctx.lo?.name || getSettings().company_name}${ctx.lo?.phone ? `, ${ctx.lo.phone}` : ''}`;
      const portal = `${config.publicUrl}/p/${ctx.loan.portal_token}`;
      if (avail.email && b.email) await sendMessage({ loanId: p.loan_id, channel: 'email', to: b.email, subject: lang === 'en' ? 'Your credit plan 📈' : 'Tu ruta de crédito 📈', body: `${body}\n\n${lang === 'en' ? 'Your portal' : 'Tu portal'}: ${portal}` });
      else if (avail.sms && b.phone && b.sms_consent) await sendMessage({ loanId: p.loan_id, channel: 'sms', to: b.phone, body: `${body}\nResponde STOP para no recibir mensajes.` });
    }
    n++;
  }
  return n;
}

/** What the client sees in their portal. */
export function portalPlan(loanId) {
  const p = planOf(loanId);
  if (!p || p.status === 'stopped') return null;
  return { goal: p.goal_score, start: p.start_score, current: p.current_score, months: p.months, savings_goal: p.savings_goal, status: p.status, next_check: p.next_check, steps: p.steps, created_at: p.created_at };
}
