import { checklistKeys, docText } from './doclib.js';
import { db, nextLoanNumber } from './db.js';
import { token } from './crypto.js';
import { PROGRAMS, STAGES } from './domain.js';
import { loanContext, renderTemplate, sendMessage } from './notify.js';

const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + Number(n || 0)); return d.toISOString().slice(0, 10); };

export function logActivity(loanId, type, body, { userId = null, actor = null, meta = null, borrowerId = null } = {}) {
  db.prepare('INSERT INTO activities (loan_id, borrower_id, type, body, meta, user_id, actor) VALUES (?,?,?,?,?,?,?)')
    .run(loanId, borrowerId, type, body, meta ? JSON.stringify(meta) : null, userId, actor);
  if (loanId) db.prepare("UPDATE loans SET last_activity_at = datetime('now') WHERE id = ?").run(loanId);
}

export function seedChecklist(loanId, program, purpose) {
  const loan = db.prepare('SELECT l.purpose, b.language FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(loanId);
  const lang = loan?.language === 'en' ? 'en' : 'es';
  const have = new Set(db.prepare('SELECT name FROM items WHERE loan_id = ?').all(loanId).map((r) => r.name));
  const ins = db.prepare('INSERT INTO items (loan_id, kind, name, description, sort) VALUES (?,?,?,?,?)');
  checklistKeys(program, purpose || loan?.purpose).forEach((k, i) => {
    const d = docText(k, lang);
    if (d && !have.has(d.name)) ins.run(loanId, 'doc', d.name, d.description, i);
  });
}

export function createLoan(data, userId) {
  const number = nextLoanNumber();
  const cols = ['borrower_id', 'co_borrower_id', 'realtor_id', 'title_partner_id', 'lo_id', 'processor_id', 'program', 'purpose', 'occupancy',
    'amount', 'purchase_price', 'down_payment', 'credit_score', 'monthly_income', 'monthly_rent', 'arv', 'rehab_budget',
    'property_address', 'property_city', 'property_state', 'property_zip', 'property_type', 'source', 'closing_date', 'priority'];
  const row = { number, portal_token: token(18) };
  for (const c of cols) if (data[c] !== undefined && data[c] !== '') row[c] = data[c];
  const keys = Object.keys(row);
  const info = db.prepare(`INSERT INTO loans (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...keys.map((k) => row[k]));
  const id = Number(info.lastInsertRowid);
  seedChecklist(id, row.program, row.purpose);
  db.prepare('INSERT INTO stage_history (loan_id, from_stage, to_stage, user_id) VALUES (?,?,?,?)').run(id, null, 'lead', userId);
  logActivity(id, 'system', `Préstamo ${number} creado`, { userId });
  runAutomations(id, 'lead', userId);
  fire('onStage', id, 'lead', userId, { isNew: true });
  if (data.stage && data.stage !== 'lead') moveStage(id, data.stage, userId);
  return id;
}

export function moveStage(loanId, stage, userId) {
  if (!STAGES.some((s) => s.key === stage)) throw new Error('Etapa inválida');
  const loan = db.prepare('SELECT stage, status FROM loans WHERE id = ?').get(loanId);
  if (!loan || loan.stage === stage) return false;
  const extra = stage === 'closed' ? ", status = 'closed', funded_date = COALESCE(funded_date, date('now'))" : ", status = 'active'";
  db.prepare(`UPDATE loans SET stage = ?, stage_changed_at = datetime('now'), updated_at = datetime('now')${extra} WHERE id = ?`).run(stage, loanId);
  db.prepare('INSERT INTO stage_history (loan_id, from_stage, to_stage, user_id) VALUES (?,?,?,?)').run(loanId, loan.stage, stage, userId);
  const name = (k) => STAGES.find((s) => s.key === k)?.name || k;
  logActivity(loanId, 'stage', `${name(loan.stage)} → ${name(stage)}`, { userId });
  runAutomations(loanId, stage, userId);
  fire('onStage', loanId, stage, userId);
  return true;
}

/** Listeners for lead lifecycle events (the funnels module registers here; avoids a circular import). */
export const loanHooks = { onStage: [], onStatus: [] };
const fire = (name, ...args) => { let any = false; for (const fn of loanHooks[name]) { try { any = fn(...args) || any; } catch (e) { console.error(name, e); } } return any; };
export const fireStatus = (loanId, status, reason, userId) => fire('onStatus', loanId, status, reason, userId);

/** While true, automations create tasks but never send messages (used when loading example data). */
export const automationGuard = { muted: false };

export function runAutomations(loanId, stage, userId) {
  const rules = db.prepare('SELECT * FROM automations WHERE stage = ? AND active = 1').all(stage);
  const loan = db.prepare('SELECT lo_id, processor_id FROM loans WHERE id = ?').get(loanId);
  for (const r of rules) {
    if (r.action === 'task') {
      const assignee = /processor|condiciones/i.test(r.title || '') && loan.processor_id ? loan.processor_id : loan.lo_id;
      db.prepare('INSERT INTO tasks (loan_id, title, due_date, assigned_to, created_by, automated) VALUES (?,?,?,?,?,1)')
        .run(loanId, r.title, addDays(r.days), assignee ?? userId ?? null, userId ?? null);
    } else if (r.action === 'message' && !automationGuard.muted) {
      queueTemplateMessage(loanId, r.template, r.recipient || 'borrower');
    }
  }
}

/** Automated messages go by email when the recipient has one. Failures are logged, never hidden. */
function queueTemplateMessage(loanId, key, recipient) {
  const tpl = db.prepare('SELECT * FROM templates WHERE key = ?').get(key);
  const ctx = loanContext(loanId);
  if (!tpl || !ctx) return;
  const targets = [];
  if (['borrower', 'both'].includes(recipient) && ctx.borrower.email) targets.push(ctx.borrower.email);
  if (['realtor', 'both'].includes(recipient) && ctx.realtor?.email) targets.push(ctx.realtor.email);
  for (const to of targets) {
    sendMessage({ loanId, channel: 'email', to, subject: renderTemplate(tpl.subject || '', ctx), body: renderTemplate(tpl.body, ctx) })
      .catch(() => {});
  }
}

/** Derived metrics used across pipeline, loan file and reports. */
export function loanMetrics(l) {
  const value = l.appraised_value || l.purchase_price;
  const ltv = l.amount && value ? (l.amount / value) * 100 : null;
  let payment = null;
  if (l.amount && l.rate) {
    const r = l.rate / 100 / 12, n = l.term_months || 360;
    payment = (l.amount * r) / (1 - Math.pow(1 + r, -n));
  }
  const dscr = payment && l.monthly_rent ? l.monthly_rent / (payment * 1.25) : null; // PITIA approx (P&I + 25% for T/I/HOA)
  const dti = payment && l.monthly_income ? ((payment * 1.25 + (l.monthly_debts || 0)) / l.monthly_income) * 100 : null;
  const daysInStage = Math.floor((Date.now() - new Date(l.stage_changed_at + 'Z').getTime()) / 864e5);
  const lockDays = l.lock_expires ? Math.ceil((new Date(l.lock_expires + 'T23:59:59').getTime() - Date.now()) / 864e5) : null;
  return { ltv, payment, dscr, dti, daysInStage, lockDays, revenue: l.amount && l.comp_bps ? (l.amount * l.comp_bps) / 10000 : null };
}
