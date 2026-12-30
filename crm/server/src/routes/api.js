import { originOf } from './homes.js';
import QRCode from 'qrcode';
import { db, audit, getSettings } from '../db.js';
import { requireUser, publicUser, hashPassword, passwordProblem } from '../auth.js';
import { STAGES, MILESTONES, PROGRAMS, LEAD_SOURCES, PARTNER_TYPES, ROLES, LOST_REASONS, SIGNATURE_TEMPLATES, ROUTES, CLIENT_TYPES, ESCALATION, LENDER_CATEGORIES } from '../domain.js';
import { runReminders } from '../reminders.js';
import { createLoan, moveStage, logActivity, loanMetrics, seedChecklist, fireStatus } from '../loans.js';
import { funnelOverview, enroll, stopEnrollments, seqByKey, seedSequences, runSequences, allSequences, funnelBySlug, setOff, allFunnels, normFunnel, saveFunnelPage, freeFunnelSlug, builtinFunnel, isBuiltinFunnel } from '../funnels.js';
import { loanContext, renderTemplate, sendMessage, channelsAvailable, sendNotice } from '../notify.js';
import { imapConfig, pollImap } from '../inbox.js';
import { metaStatus, testMeta, newLead } from '../meta.js';
import { loadDemo, removeDemo, demoLoaded } from '../demo.js';
import { DOC_LIBRARY, DOC_CATEGORIES, DOC_PACKAGES, docText } from '../doclib.js';
import { storeFile, readFile, deleteFile, token, encryptText, decryptText, newTotpSecret, verifyTotp, sha256 } from '../crypto.js';
import { config } from '../config.js';
import bcrypt from 'bcryptjs';
import { sendChat } from '../flows.js';
import { localToday } from '../alerts.js';
import { createPanelLink } from '../panelauth.js';
import { brand } from '../brand.js';
import { invalidateSite, saveImage, removeImage, sniffImage } from '../site.js';
import { recordConsent, riskyText } from '../compliance.js';

const STAFF = requireUser();
const ADMIN = requireUser(['admin']);
const MANAGERS = requireUser(['admin', 'lo']);

const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k] === '' ? null : obj[k]]));
function update(table, id, fields) {
  const keys = Object.keys(fields);
  if (!keys.length) return;
  const ts = ['loans', 'borrowers'].includes(table) ? ", updated_at = datetime('now')" : '';
  db.prepare(`UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(', ')}${ts} WHERE id = ?`).run(...keys.map((k) => fields[k]), id);
}
const notFound = (reply) => reply.code(404).send({ error: 'No encontrado' });

const LOAN_FIELDS = ['co_borrower_id', 'realtor_id', 'title_partner_id', 'lo_id', 'processor_id', 'processor2_id', 'client_type', 'escalation', 'program', 'purpose', 'occupancy', 'priority',
  'amount', 'purchase_price', 'appraised_value', 'down_payment', 'rate', 'term_months', 'lender', 'lender_loan_number', 'credit_score',
  'monthly_income', 'monthly_debts', 'monthly_rent', 'liquid_assets', 'arv', 'rehab_budget', 'comp_bps', 'property_address', 'property_city',
  'property_state', 'property_zip', 'property_type', 'units', 'lock_date', 'lock_expires', 'contract_date', 'appraisal_due',
  'contingency_date', 'closing_date', 'funded_date', 'source', 'app_date', 'le_sent_date', 'cd_sent_date', 'comp_actual', 'comp_paid_date', 'realtor_share'];
const BORROWER_FIELDS = ['first_name', 'last_name', 'email', 'phone', 'language', 'entity_name', 'address', 'city', 'state', 'zip',
  'birthday', 'source', 'referred_by_partner_id', 'notes', 'tags', 'owner_id'];
const PARTNER_FIELDS = ['type', 'name', 'company', 'email', 'phone', 'license', 'notes'];

const LOAN_LIST_SQL = `
  SELECT l.*, b.first_name, b.last_name, b.email AS borrower_email, b.phone AS borrower_phone, b.entity_name,
    p.name AS realtor_name, u.name AS lo_name,
    (SELECT COUNT(*) FROM items i WHERE i.loan_id = l.id AND i.status != 'waived') AS items_total,
    (SELECT COUNT(*) FROM items i WHERE i.loan_id = l.id AND i.status IN ('approved','received')) AS items_done,
    (SELECT COUNT(*) FROM tasks t WHERE t.loan_id = l.id AND t.done_at IS NULL) AS open_tasks
  FROM loans l JOIN borrowers b ON b.id = l.borrower_id
  LEFT JOIN partners p ON p.id = l.realtor_id LEFT JOIN users u ON u.id = l.lo_id`;
// Probability a loan in each stage ends up funding (industry pull-through rule of thumb), used for the weighted pipeline forecast.
const STAGE_PROB = { lead: 0.05, contacted: 0.1, prequal: 0.2, application: 0.35, preapproved: 0.45, contract: 0.6, processing: 0.7, underwriting: 0.8, conditional: 0.88, ctc: 0.97, closed: 1 };
const withMetrics = (l) => ({ ...l, ...loanMetrics(l) });
// Settings every team member may read: never private keys, secrets, tokens or passwords.
const SECRET_SETTING = /(private|secret|password|passwd|_pass$|token|api_key|apikey)/;
const safeSettings = () => Object.fromEntries(Object.entries(getSettings()).filter(([k]) => !SECRET_SETTING.test(k)));

export default async function api(app) {
  // ---------- meta ----------
  // Direct access to the website panel (admins only): one-use link, valid 60 s.
  app.post('/api/web-panel/link', { preHandler: ADMIN, config: { rateLimit: { max: 20, timeWindow: '5 minutes' } } }, async (req, reply) => {
    const t = createPanelLink(req.user);
    if (!t) return reply.code(409).send({ error: 'El panel de la web aún no tiene usuario principal. Créalo con PANEL_USER y PANEL_PASSWORD en Entorno.' });
    audit(req, 'open_web_panel', 'panel_user', null);
    return { url: '/web/panel#sso=' + t };
  });

  app.get('/api/meta', { preHandler: STAFF }, async () => ({
    stages: STAGES, milestones: MILESTONES, programs: PROGRAMS, sources: LEAD_SOURCES, partnerTypes: PARTNER_TYPES,
    roles: ROLES, lostReasons: LOST_REASONS, routes: ROUTES, clientTypes: CLIENT_TYPES, escalation: ESCALATION, lenderCategories: LENDER_CATEGORIES,
    lenders: db.prepare('SELECT id, name, category, foreign_national FROM lenders WHERE active = 1 ORDER BY position, name').all(), settings: safeSettings(), channels: channelsAvailable(), signatureTemplates: SIGNATURE_TEMPLATES,
    docLibrary: DOC_LIBRARY.map(({ key, cat, es, en, tip }) => ({ key, cat, es, en, tip })), docCategories: DOC_CATEGORIES, docPackages: DOC_PACKAGES,
    inbound: { twilio: !!config.twilio, email: !!imapConfig(), webhook: `${config.publicUrl}/api/webhooks/twilio` },
    social: { ...metaStatus(), webhook: `${config.publicUrl}/api/webhooks/meta` },
    users: db.prepare(`SELECT id, name, role, email, phone, nmls, title FROM users WHERE active = 1 AND role <> 'web' ORDER BY name`).all(),
    publicUrl: config.publicUrl, brand: brand(),
  }));

  // ---------- dashboard ----------
  app.get('/api/dashboard', { preHandler: STAFF }, async (req) => {
    const s = getSettings();
    const mine = req.query.scope === 'mine' ? req.user.id : null;
    const scope = mine ? ' AND l.lo_id = ' + Number(mine) : '';
    const active = db.prepare(`${LOAN_LIST_SQL} WHERE l.status = 'active' ${scope}`).all().map(withMetrics);
    const month = new Date().toISOString().slice(0, 7), year = month.slice(0, 4);
    const closed = db.prepare(`SELECT l.amount, l.comp_bps, l.funded_date FROM loans l WHERE l.status = 'closed' ${scope}`).all();
    const closedMonth = closed.filter((l) => (l.funded_date || '').startsWith(month));
    const closedYear = closed.filter((l) => (l.funded_date || '').startsWith(year));
    const sum = (a, f) => a.reduce((x, l) => x + (Number(f(l)) || 0), 0);
    const rev = (l) => (l.amount && l.comp_bps ? (l.amount * l.comp_bps) / 1e4 : 0);
    const today = new Date().toISOString().slice(0, 10);
    const in14 = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
    const staleDays = Number(s.stale_days || 14), lockWarn = Number(s.lock_warning_days || 7);
    const alerts = [];
    for (const l of active) {
      const who = `${l.first_name} ${l.last_name}`.trim();
      if (l.lockDays !== null && l.lockDays <= lockWarn && !['lead', 'contacted'].includes(l.stage))
        alerts.push({ level: l.lockDays <= 2 ? 'high' : 'medium', type: 'lock', loan_id: l.id, who, text: l.lockDays < 0 ? `Rate lock VENCIDO hace ${-l.lockDays} días` : `Rate lock vence en ${l.lockDays} días` });
      if (l.closing_date && l.closing_date >= today && l.closing_date <= in14)
        alerts.push({ level: 'info', type: 'closing', loan_id: l.id, who, text: `Cierre el ${l.closing_date} · ${l.items_total - l.items_done} docs pendientes` });
      if (l.closing_date && l.closing_date < today)
        alerts.push({ level: 'high', type: 'closing', loan_id: l.id, who, text: `Fecha de cierre pasada (${l.closing_date}) — actualizar` });
      if (l.daysInStage >= staleDays && l.stage !== 'lead')
        alerts.push({ level: 'medium', type: 'stale', loan_id: l.id, who, text: `${l.daysInStage} días sin avanzar de etapa` });
      if (l.stage === 'lead' && l.daysInStage >= 1)
        alerts.push({ level: 'high', type: 'lead', loan_id: l.id, who, text: `Lead sin contactar hace ${l.daysInStage} días` });
      if (l.appraisal_due && l.appraisal_due <= in14 && l.appraisal_due >= today && ['contract', 'processing'].includes(l.stage))
        alerts.push({ level: 'info', type: 'appraisal', loan_id: l.id, who, text: `Avalúo esperado el ${l.appraisal_due}` });
    }
    const order = { high: 0, medium: 1, info: 2 };
    alerts.sort((a, b) => order[a.level] - order[b.level]);
    const tasks = db.prepare(`SELECT t.*, b.first_name || ' ' || b.last_name AS borrower, l.number FROM tasks t
      LEFT JOIN loans l ON l.id = t.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id
      WHERE t.done_at IS NULL AND (t.assigned_to = ? OR t.assigned_to IS NULL) AND (t.due_date IS NULL OR t.due_date <= ?)
      ORDER BY t.due_date LIMIT 12`).all(req.user.id, today);
    const byStage = STAGES.filter((st) => st.key !== 'closed').map((st) => {
      const ls = active.filter((l) => l.stage === st.key);
      return { key: st.key, name: st.name, count: ls.length, volume: sum(ls, (l) => l.amount) };
    });
    const months = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
      const k = d.toISOString().slice(0, 7);
      const ls = closed.filter((l) => (l.funded_date || '').startsWith(k));
      months.push({ month: k, label: d.toLocaleDateString('es-US', { month: 'short' }), count: ls.length, volume: sum(ls, (l) => l.amount), revenue: sum(ls, rev) });
    }
    const addDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
    const forecast = [30, 60, 90].map((n) => {
      const ls = active.filter((l) => l.closing_date && l.closing_date >= today && l.closing_date <= addDays(n));
      return { days: n, count: ls.length, volume: sum(ls, (l) => l.amount), revenue: sum(ls, rev) };
    });
    const pipe = active.filter((l) => !['lead', 'contacted'].includes(l.stage));
    const weighted = { volume: sum(active, (l) => (l.amount || 0) * (STAGE_PROB[l.stage] ?? 0)), revenue: sum(active, (l) => rev(l) * (STAGE_PROB[l.stage] ?? 0)) };
    const programMix = Object.values(pipe.reduce((m, l) => {
      const k = PROGRAMS[l.program]?.name || l.program; m[k] ??= { key: k, count: 0, volume: 0 }; m[k].count++; m[k].volume += l.amount || 0; return m;
    }, {})).sort((a, b) => b.volume - a.volume);
    const src90 = db.prepare(`SELECT COALESCE(l.source,'Sin dato') key, COUNT(*) leads, SUM(l.status='closed') closed FROM loans l WHERE l.created_at >= datetime('now','-90 days') ${scope} GROUP BY 1 ORDER BY 2 DESC LIMIT 8`).all();
    const leads30 = db.prepare(`SELECT COUNT(*) n FROM loans l WHERE l.created_at >= datetime('now','-30 days') ${scope}`).get().n;
    const upcoming = active.filter((l) => l.closing_date && l.closing_date >= today).sort((a, b) => a.closing_date.localeCompare(b.closing_date)).slice(0, 6);
    const recent = db.prepare(`SELECT a.*, b.first_name || ' ' || b.last_name AS borrower, u.name AS user_name FROM activities a
      LEFT JOIN loans l ON l.id = a.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id LEFT JOIN users u ON u.id = a.user_id
      ORDER BY a.id DESC LIMIT 10`).all();
    return {
      kpis: {
        activeCount: active.filter((l) => !['lead', 'contacted'].includes(l.stage)).length,
        leadsOpen: active.filter((l) => ['lead', 'contacted'].includes(l.stage)).length,
        pipelineVolume: sum(active.filter((l) => !['lead', 'contacted'].includes(l.stage)), (l) => l.amount),
        closedMonthCount: closedMonth.length, closedMonthVolume: sum(closedMonth, (l) => l.amount),
        closedYearCount: closedYear.length, closedYearVolume: sum(closedYear, (l) => l.amount),
        revenueYear: sum(closedYear, (l) => (l.amount && l.comp_bps ? (l.amount * l.comp_bps) / 1e4 : 0)),
        leads30,
        revenueMonth: sum(closedMonth, rev),
      },
      goals: { volume: Number(s.goal_monthly_volume) || 0, units: Number(s.goal_monthly_units) || 0 },
      forecast, weighted, programMix, src90,
      alerts: alerts.slice(0, 20), tasks, byStage, months, upcoming, recent,
    };
  });

  // ---------- loans ----------
  app.get('/api/loans', { preHandler: STAFF }, async (req) => {
    const { status = 'active', q, program, lo } = req.query;
    const where = [], args = [];
    if (status !== 'all') { where.push('l.status = ?'); args.push(status); }
    if (program) { where.push('l.program = ?'); args.push(program); }
    if (lo) { where.push('l.lo_id = ?'); args.push(Number(lo)); }
    if (q) {
      where.push("(b.first_name || ' ' || b.last_name LIKE ? OR b.email LIKE ? OR b.phone LIKE ? OR l.number LIKE ? OR l.property_address LIKE ? OR b.entity_name LIKE ?)");
      args.push(...Array(6).fill(`%${q}%`));
    }
    return db.prepare(`${LOAN_LIST_SQL} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY l.updated_at DESC LIMIT 1000`).all(...args).map(withMetrics);
  });

  app.post('/api/loans', { preHandler: STAFF }, async (req, reply) => {
    const body = req.body || {};
    let borrowerId = body.borrower_id;
    if (!PROGRAMS[body.program]) return reply.code(400).send({ error: 'Programa inválido' });
    const tx = db.transaction(() => {
      if (!borrowerId) {
        const b = body.borrower || {};
        if (!b.first_name) throw Object.assign(new Error('El nombre del cliente es obligatorio'), { statusCode: 400 });
        const f = pick({ ...b, source: b.source || body.source, owner_id: req.user.id, referred_by_partner_id: body.realtor_id || null }, BORROWER_FIELDS);
        const keys = Object.keys(f);
        borrowerId = db.prepare(`INSERT INTO borrowers (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...keys.map((k) => f[k])).lastInsertRowid;
      }
      return createLoan({ ...pick(body, LOAN_FIELDS), stage: body.stage, borrower_id: borrowerId, lo_id: body.lo_id || req.user.id }, req.user.id);
    });
    try {
      const id = tx();
      audit(req, 'create', 'loan', id);
      return { id };
    } catch (e) { return reply.code(e.statusCode || 500).send({ error: e.message }); }
  });

  app.get('/api/loans/:id', { preHandler: STAFF }, async (req, reply) => {
    const loan = db.prepare(`${LOAN_LIST_SQL} WHERE l.id = ?`).get(req.params.id);
    if (!loan) return notFound(reply);
    audit(req, 'view', 'loan', loan.id);
    const b = (id) => (id ? db.prepare('SELECT id, first_name, last_name, email, phone, language, entity_name, address, city, state, zip, sensitive IS NOT NULL AS has_sensitive FROM borrowers WHERE id = ?').get(id) : null);
    const p = (id) => (id ? db.prepare('SELECT * FROM partners WHERE id = ?').get(id) : null);
    return {
      loan: withMetrics(loan),
      borrower: b(loan.borrower_id), coBorrower: b(loan.co_borrower_id), realtor: p(loan.realtor_id), title: p(loan.title_partner_id),
      items: db.prepare('SELECT * FROM items WHERE loan_id = ? ORDER BY kind, sort, id').all(loan.id),
      files: db.prepare('SELECT id, item_id, name, mime, size, uploaded_by, uploader_name, created_at, ai_json, ai_at FROM files WHERE loan_id = ? ORDER BY id DESC').all(loan.id),
      tasks: db.prepare('SELECT t.*, u.name AS assignee FROM tasks t LEFT JOIN users u ON u.id = t.assigned_to WHERE loan_id = ? ORDER BY done_at IS NOT NULL, due_date').all(loan.id),
      activities: db.prepare('SELECT a.*, u.name AS user_name FROM activities a LEFT JOIN users u ON u.id = a.user_id WHERE loan_id = ? ORDER BY a.id DESC LIMIT 300').all(loan.id),
      history: db.prepare('SELECT * FROM stage_history WHERE loan_id = ? ORDER BY id').all(loan.id),
      otherLoans: db.prepare('SELECT id, number, program, stage, status, amount FROM loans WHERE borrower_id = ? AND id != ?').all(loan.borrower_id, loan.id),
      portalUrl: `${config.publicUrl}/p/${loan.portal_token}`,
      signatures: db.prepare('SELECT id, title, status, signer_name, signed_at, created_at FROM signatures WHERE loan_id = ? ORDER BY id DESC').all(loan.id),
    };
  });

  app.patch('/api/loans/:id', { preHandler: STAFF }, async (req, reply) => {
    const loan = db.prepare('SELECT * FROM loans WHERE id = ?').get(req.params.id);
    if (!loan) return notFound(reply);
    const f = pick(req.body || {}, LOAN_FIELDS);
    if (f.program && !PROGRAMS[f.program]) return reply.code(400).send({ error: 'Programa inválido' });
    if ('client_type' in f && f.client_type && !CLIENT_TYPES[f.client_type]) return reply.code(400).send({ error: 'Tipo de cliente inválido' });
    if ('escalation' in f && f.escalation && !ESCALATION[f.escalation]) return reply.code(400).send({ error: 'Nivel de escalación inválido' });
    if ('realtor_share' in f) f.realtor_share = f.realtor_share == null ? null : f.realtor_share ? 1 : 0;
    // A new Realtor on the file needs a new authorization from the client.
    if ('realtor_id' in f && String(f.realtor_id ?? '') !== String(loan.realtor_id ?? '') && !('realtor_share' in f)) f.realtor_share = null;
    update('loans', loan.id, f);
    if ('realtor_share' in req.body && String(f.realtor_share ?? '') !== String(loan.realtor_share ?? '') && f.realtor_share != null) {
      recordConsent({ borrowerId: loan.borrower_id, loanId: loan.id, kind: 'realtor_share', granted: !!f.realtor_share,
        text: f.realtor_share ? `El cliente autorizó compartir el avance con su Realtor (lo registró ${req.user.name}${req.body.share_note ? ': ' + String(req.body.share_note).slice(0, 200) : ''}).` : `El cliente retiró la autorización para compartir con su Realtor (lo registró ${req.user.name}).`,
        ip: req.ip, ua: req.headers['user-agent'], actor: req.user.name });
      logActivity(loan.id, 'system', f.realtor_share ? '🤝 Autorización del cliente para compartir con el Realtor: Sí' : '🔒 Autorización del cliente para compartir con el Realtor: No', { userId: req.user.id });
    }
    const labels = { client_type: 'Tipo de cliente', escalation: 'Escalación', app_date: 'Fecha de aplicación', le_sent_date: 'LE enviado', cd_sent_date: 'CD enviado', lock_expires: 'Rate lock vence', closing_date: 'Fecha de cierre', rate: 'Tasa', amount: 'Monto', program: 'Programa', lender: 'Lender' };
    const changed = Object.keys(f).filter((k) => String(loan[k] ?? '') !== String(f[k] ?? '') && labels[k]);
    if (changed.length) logActivity(loan.id, 'system', changed.map((k) => `${labels[k]}: ${loan[k] ?? '—'} → ${f[k] ?? '—'}`).join(' · '), { userId: req.user.id });
    if (f.program && f.program !== loan.program && req.body.reseed_checklist) seedChecklist(loan.id, f.program);
    audit(req, 'update', 'loan', loan.id, { fields: Object.keys(f) });
    return { ok: true };
  });

  app.post('/api/loans/:id/stage', { preHandler: STAFF }, async (req, reply) => {
    try { moveStage(Number(req.params.id), req.body?.stage, req.user.id); audit(req, 'stage', 'loan', Number(req.params.id), { stage: req.body?.stage }); return { ok: true }; }
    catch (e) { return reply.code(400).send({ error: e.message }); }
  });

  app.post('/api/loans/:id/status', { preHandler: STAFF }, async (req, reply) => {
    const { status, reason } = req.body || {};
    if (!['active', 'lost', 'on_hold'].includes(status)) return reply.code(400).send({ error: 'Estado inválido' });
    db.prepare("UPDATE loans SET status = ?, lost_reason = ?, updated_at = datetime('now') WHERE id = ?").run(status, status === 'lost' ? reason || null : null, req.params.id);
    const txt = { active: 'Reactivado', lost: `Marcado como perdido${reason ? ': ' + reason : ''}`, on_hold: 'Puesto en pausa' }[status];
    logActivity(Number(req.params.id), 'system', txt, { userId: req.user.id });
    const followed = fireStatus(Number(req.params.id), status, reason, req.user.id);
    if (status === 'lost' && !followed) {
      const d = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
      db.prepare('INSERT INTO tasks (loan_id, title, due_date, assigned_to, created_by, automated) VALUES (?,?,?,?,?,1)').run(req.params.id, 'Seguimiento 90 días a lead perdido', d, req.user.id, req.user.id);
    }
    audit(req, 'status', 'loan', Number(req.params.id), { status });
    return { ok: true };
  });

  app.delete('/api/loans/:id', { preHandler: MANAGERS }, async (req) => {
    for (const f of db.prepare('SELECT storage_key FROM files WHERE loan_id = ?').all(req.params.id)) deleteFile(f.storage_key);
    db.prepare('DELETE FROM loans WHERE id = ?').run(req.params.id);
    audit(req, 'delete', 'loan', Number(req.params.id));
    return { ok: true };
  });

  app.post('/api/loans/:id/portal-token', { preHandler: MANAGERS }, async (req) => {
    db.prepare('UPDATE loans SET portal_token = ? WHERE id = ?').run(token(18), req.params.id);
    audit(req, 'rotate_portal', 'loan', Number(req.params.id));
    return { ok: true };
  });

  // ---------- items (documents & conditions) ----------
  app.post('/api/loans/:id/items', { preHandler: STAFF }, async (req) => {
    const { name, kind = 'doc', description, due_date, borrower_visible = 1, owner = 'borrower' } = req.body || {};
    const sort = db.prepare('SELECT COALESCE(MAX(sort),0)+1 s FROM items WHERE loan_id = ?').get(req.params.id).s;
    const own = ['borrower', 'realtor', 'title', 'lender', 'lo', 'processor', 'other'].includes(owner) ? owner : 'borrower';
    const id = db.prepare('INSERT INTO items (loan_id, kind, name, description, due_date, borrower_visible, sort, owner) VALUES (?,?,?,?,?,?,?,?)')
      .run(req.params.id, kind === 'condition' ? 'condition' : 'doc', String(name || 'Documento'), description || null, due_date || null, own === 'borrower' && borrower_visible ? 1 : 0, sort, own).lastInsertRowid;
    logActivity(Number(req.params.id), 'system', `${kind === 'condition' ? 'Condición' : 'Documento'} agregado: ${name}`, { userId: req.user.id });
    return { id };
  });
  app.patch('/api/items/:id', { preHandler: STAFF }, async (req, reply) => {
    const it = db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
    if (!it) return notFound(reply);
    const f = pick(req.body || {}, ['name', 'description', 'status', 'due_date', 'borrower_visible', 'kind', 'owner', 'doc_date']);
    if (f.owner && !['borrower', 'realtor', 'title', 'lender', 'lo', 'processor', 'other'].includes(f.owner)) return reply.code(400).send({ error: 'Responsable inválido' });
    if (f.doc_date !== undefined && f.doc_date !== null && f.doc_date !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(f.doc_date)) return reply.code(400).send({ error: 'Fecha inválida' });
    if (f.doc_date === '') f.doc_date = null;
    if (f.status && !['needed', 'received', 'review', 'approved', 'rejected', 'waived'].includes(f.status)) return reply.code(400).send({ error: 'Estado inválido' });
    update('items', it.id, { ...f, updated_at: new Date().toISOString() });
    if (f.status && f.status !== it.status) {
      const st = { needed: 'Pendiente', received: 'Recibido', review: 'En revisión', approved: 'Aprobado', rejected: 'Rechazado', waived: 'No aplica' }[f.status];
      logActivity(it.loan_id, 'doc', `"${it.name}" → ${st}${req.body.reason ? ': ' + req.body.reason : ''}`, { userId: req.user.id });
    }
    return { ok: true };
  });
  // Proof of consent (TCPA, email, Realtor sharing) for one loan's client.
  app.get('/api/loans/:id/consents', { preHandler: STAFF }, async (req) => db.prepare(`SELECT c.id, c.kind, c.granted, c.text, c.page, c.ip, c.actor, c.created_at FROM consents c
    WHERE c.borrower_id = (SELECT borrower_id FROM loans WHERE id = ?) ORDER BY c.id DESC LIMIT 100`).all(req.params.id));

  // Data retention (FTC Safeguards Rule): clients with no open loan, past the retention period, can be erased by an admin.
  const retentionCandidates = () => {
    const s = getSettings();
    const leadM = Math.max(25, Number(s.retention_lead_months) || 25), closedY = Math.max(5, Number(s.retention_closed_years) || 5);
    return db.prepare(`SELECT b.id, b.first_name, b.last_name, MAX(COALESCE(l.funded_date, l.updated_at, b.created_at)) AS last_date,
        SUM(l.status = 'closed') AS closed, COUNT(l.id) AS loans
      FROM borrowers b LEFT JOIN loans l ON l.borrower_id = b.id
      GROUP BY b.id
      HAVING SUM(CASE WHEN l.status IN ('active','on_hold') THEN 1 ELSE 0 END) = 0
        AND NOT EXISTS (SELECT 1 FROM loans x WHERE x.co_borrower_id = b.id AND x.status IN ('active','on_hold'))
        AND MAX(COALESCE(b.updated_at, b.created_at)) < datetime('now', ?)
        AND ((SUM(l.status = 'closed') > 0 AND MAX(COALESCE(l.funded_date, l.updated_at)) < date('now', ?))
          OR (COALESCE(SUM(l.status = 'closed'), 0) = 0 AND MAX(COALESCE(l.updated_at, b.created_at)) < datetime('now', ?)))
      ORDER BY last_date LIMIT 500`).all(`-${leadM} months`, `-${closedY} years`, `-${leadM} months`).map((r) => ({ ...r, leadM, closedY }));
  };
  app.get('/api/retention', { preHandler: ADMIN }, async () => {
    const rows = retentionCandidates();
    const s = getSettings();
    return { lead_months: Math.max(25, Number(s.retention_lead_months) || 25), closed_years: Math.max(5, Number(s.retention_closed_years) || 5), count: rows.length, sample: rows.slice(0, 50) };
  });
  app.post('/api/retention/purge', { preHandler: ADMIN, config: { rateLimit: { max: 3, timeWindow: '10 minutes' } } }, async (req, reply) => {
    if (req.body?.confirm !== 'ELIMINAR') return reply.code(400).send({ error: 'Escribe ELIMINAR para confirmar.' });
    const rows = retentionCandidates();
    for (const r of rows) {
      for (const f of db.prepare('SELECT f.storage_key FROM files f JOIN loans l ON l.id = f.loan_id WHERE l.borrower_id = ?').all(r.id)) deleteFile(f.storage_key);
      for (const t of db.prepare('SELECT t.id, t.storage_key FROM files_trash t JOIN loans l ON l.id = t.loan_id WHERE l.borrower_id = ?').all(r.id)) { deleteFile(t.storage_key); db.prepare('DELETE FROM files_trash WHERE id = ?').run(t.id); }
      db.prepare('DELETE FROM borrowers WHERE id = ?').run(r.id);
    }
    audit(req, 'retention_purge', 'borrower', null, { count: rows.length });
    return { ok: true, deleted: rows.length };
  });

  app.delete('/api/items/:id', { preHandler: MANAGERS }, async (req) => {
    const it = db.prepare('SELECT id, loan_id, name FROM items WHERE id = ?').get(req.params.id);
    if (!it) return { ok: true };
    db.prepare('DELETE FROM items WHERE id = ?').run(it.id);
    logActivity(it.loan_id, 'doc', `Condición eliminada: ${it.name}`, { userId: req.user.id }); audit(req, 'delete', 'item', it.id, { name: it.name, loan: it.loan_id });
    return { ok: true };
  });

  // ---------- files (encrypted at rest) ----------
  app.post('/api/loans/:id/files', { preHandler: STAFF }, async (req, reply) => {
    const loanId = Number(req.params.id);
    if (!db.prepare('SELECT 1 FROM loans WHERE id = ?').get(loanId)) return notFound(reply);
    let itemId = null; const saved = [];
    for await (const part of req.parts()) {
      if (part.type === 'field' && part.fieldname === 'item_id') itemId = Number(part.value) || null;
      if (part.type === 'file') {
        const buf = await part.toBuffer();
        const key = storeFile(buf);
        const id = db.prepare('INSERT INTO files (loan_id, item_id, name, mime, size, storage_key, uploaded_by, uploader_name) VALUES (?,?,?,?,?,?,?,?)')
          .run(loanId, itemId, part.filename.slice(0, 200), part.mimetype, buf.length, key, 'staff', req.user.name).lastInsertRowid;
        saved.push(id);
        if (itemId) db.prepare("UPDATE items SET status = CASE WHEN status IN ('needed','rejected') THEN 'received' ELSE status END, updated_at = datetime('now') WHERE id = ?").run(itemId);
        logActivity(loanId, 'upload', `Archivo subido: ${part.filename}`, { userId: req.user.id });
      }
    }
    audit(req, 'upload', 'loan', loanId, { files: saved });
    return { ids: saved };
  });
  app.get('/api/files/:id', { preHandler: STAFF }, async (req, reply) => {
    const f = db.prepare('SELECT * FROM files WHERE id = ?').get(req.params.id);
    if (!f) return notFound(reply);
    audit(req, 'download', 'file', f.id, { loan: f.loan_id });
    reply.header('Content-Type', f.mime || 'application/octet-stream');
    reply.header('Content-Disposition', `${req.query.inline ? 'inline' : 'attachment'}; filename="${encodeURIComponent(f.name)}"`);
    reply.header('Cache-Control', 'private, no-store');
    return reply.send(readFile(f.storage_key));
  });
  // Deleting a document moves it to the trash for 30 days (admins and LOs only); it can be restored from Control → Papelera.
  app.delete('/api/files/:id', { preHandler: MANAGERS }, async (req) => {
    const f = db.prepare('SELECT * FROM files WHERE id = ?').get(req.params.id);
    if (f) {
      db.transaction(() => {
        db.prepare('INSERT INTO files_trash (loan_id, name, storage_key, row, deleted_by) VALUES (?,?,?,?,?)').run(f.loan_id, f.name, f.storage_key, JSON.stringify(f), req.user.name);
        db.prepare('DELETE FROM files WHERE id = ?').run(f.id);
      })();
      logActivity(f.loan_id, 'system', `Archivo enviado a la papelera (30 días): ${f.name}`, { userId: req.user.id }); audit(req, 'delete', 'file', f.id, { name: f.name, loan: f.loan_id });
    }
    return { ok: true };
  });
  app.get('/api/trash', { preHandler: MANAGERS }, async () => db.prepare(`SELECT t.id, t.loan_id, t.name, t.deleted_by, t.deleted_at, l.number, b.first_name, b.last_name
    FROM files_trash t LEFT JOIN loans l ON l.id = t.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id ORDER BY t.id DESC LIMIT 300`).all());
  app.post('/api/trash/:id/restore', { preHandler: MANAGERS }, async (req, reply) => {
    const t = db.prepare('SELECT * FROM files_trash WHERE id = ?').get(req.params.id);
    if (!t) return notFound(reply);
    if (!db.prepare('SELECT 1 FROM loans WHERE id = ?').get(t.loan_id)) return reply.code(409).send({ error: 'El préstamo de este archivo ya no existe.' });
    const r = JSON.parse(t.row);
    const item = r.item_id && db.prepare('SELECT 1 FROM items WHERE id = ? AND loan_id = ?').get(r.item_id, t.loan_id) ? r.item_id : null;
    db.transaction(() => {
      db.prepare('INSERT INTO files (loan_id, item_id, name, mime, size, storage_key, uploaded_by, uploader_name, created_at) VALUES (?,?,?,?,?,?,?,?,?)')
        .run(t.loan_id, item, r.name, r.mime, r.size, r.storage_key, r.uploaded_by, r.uploader_name, r.created_at || new Date().toISOString());
      db.prepare('DELETE FROM files_trash WHERE id = ?').run(t.id);
    })();
    logActivity(t.loan_id, 'system', `Archivo restaurado de la papelera: ${t.name}`, { userId: req.user.id }); audit(req, 'restore', 'file', t.id, { name: t.name });
    return { ok: true };
  });

  // ---------- tasks ----------
  app.get('/api/tasks', { preHandler: STAFF }, async (req) => {
    const { scope = 'mine', status = 'open' } = req.query;
    const where = [status === 'done' ? 't.done_at IS NOT NULL' : 't.done_at IS NULL'];
    const args = [];
    if (scope === 'mine') { where.push('t.assigned_to = ?'); args.push(req.user.id); }
    return db.prepare(`SELECT t.*, u.name AS assignee, l.number, l.stage, b.first_name || ' ' || b.last_name AS borrower, d.title AS deal_title, d.pipeline_id FROM tasks t
      LEFT JOIN users u ON u.id = t.assigned_to LEFT JOIN loans l ON l.id = t.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id LEFT JOIN deals d ON d.id = t.deal_id
      WHERE ${where.join(' AND ')} ORDER BY ${status === 'done' ? 't.done_at DESC' : "COALESCE(t.due_date,'9999')"} LIMIT 500`).all(...args);
  });
  app.post('/api/tasks', { preHandler: STAFF }, async (req) => {
    const { loan_id, title, notes, due_date, priority = 'normal', assigned_to } = req.body || {};
    const due_time = /^([01]\d|2[0-3]):[0-5]\d$/.test(req.body?.due_time || '') ? req.body.due_time : null;
    const kind = req.body?.kind === 'call' ? 'call' : 'todo';
    const id = db.prepare('INSERT INTO tasks (loan_id, title, notes, due_date, due_time, kind, priority, assigned_to, created_by) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(loan_id || null, String(title || 'Tarea'), notes || null, due_date || (due_time ? localToday() : null), due_time, kind, priority, assigned_to || req.user.id, req.user.id).lastInsertRowid;
    return { id };
  });
  app.patch('/api/tasks/:id', { preHandler: STAFF }, async (req) => {
    const f = pick(req.body || {}, ['title', 'notes', 'due_date', 'priority', 'assigned_to']);
    if ('due_time' in (req.body || {})) f.due_time = /^([01]\d|2[0-3]):[0-5]\d$/.test(req.body.due_time || '') ? req.body.due_time : null;
    if ('kind' in (req.body || {})) f.kind = req.body.kind === 'call' ? 'call' : 'todo';
    if ('done' in (req.body || {})) {
      f.done_at = req.body.done ? new Date().toISOString() : null;
      const t = db.prepare('SELECT loan_id, title FROM tasks WHERE id = ?').get(req.params.id);
      if (t?.loan_id && req.body.done) logActivity(t.loan_id, 'task', `Tarea completada: ${t.title}`, { userId: req.user.id });
    }
    update('tasks', Number(req.params.id), f);
    return { ok: true };
  });
  app.delete('/api/tasks/:id', { preHandler: STAFF }, async (req) => { db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id); return { ok: true }; });

  // ---------- activities & messages ----------
  app.post('/api/loans/:id/activities', { preHandler: STAFF }, async (req) => {
    const { type = 'note', body } = req.body || {};
    const t = ['note', 'call', 'meeting', 'whatsapp'].includes(type) ? type : 'note';
    logActivity(Number(req.params.id), t, String(body || ''), { userId: req.user.id });
    return { ok: true };
  });

  app.post('/api/loans/:id/render', { preHandler: STAFF }, async (req) => {
    const ctx = loanContext(Number(req.params.id));
    return { subject: renderTemplate(req.body?.subject || '', ctx), body: renderTemplate(req.body?.body || '', ctx) };
  });

  app.post('/api/loans/:id/messages', { preHandler: STAFF }, async (req, reply) => {
    const loanId = Number(req.params.id);
    const ctx = loanContext(loanId);
    if (!ctx) return notFound(reply);
    const { channel, recipients = [], subject, body } = req.body || {};
    if (!['email', 'sms'].includes(channel)) return reply.code(400).send({ error: 'Canal inválido' });
    const targets = [];
    for (const r of recipients) {
      const person = r === 'borrower' ? ctx.borrower : r === 'realtor' ? ctx.realtor : null;
      const addr = person ? (channel === 'email' ? person.email : person.phone) : r;
      if (addr) targets.push(addr);
    }
    if (!targets.length) return reply.code(400).send({ error: 'No hay destinatarios con ' + (channel === 'email' ? 'email' : 'teléfono') });
    const results = [];
    for (const to of targets) results.push({ to, ...(await sendMessage({ loanId, channel, to, subject: renderTemplate(subject || '', ctx), body: renderTemplate(body || '', ctx), userId: req.user.id })) });
    return { results };
  });


  // ---------- conversations inbox ----------
  const threadRow = `SELECT t.loan_id, t.unread, m.id AS last_id, m.body AS last_body, m.channel AS last_channel, m.direction AS last_direction, m.created_at AS last_at,
      l.number, l.stage, l.status AS loan_status, b.id AS borrower_id, b.first_name, b.last_name, b.entity_name, b.phone, b.email
    FROM (SELECT loan_id, MAX(id) AS last_id, SUM(direction = 'in' AND read_at IS NULL) AS unread FROM messages WHERE loan_id IS NOT NULL GROUP BY loan_id) t
    JOIN messages m ON m.id = t.last_id JOIN loans l ON l.id = t.loan_id JOIN borrowers b ON b.id = l.borrower_id`;
  app.get('/api/inbox', { preHandler: STAFF }, async (req) => {
    const q = req.query.q ? `%${String(req.query.q).toLowerCase()}%` : null;
    const unreadOnly = req.query.filter === 'unread';
    const mine = req.query.filter === 'mine';
    const ch = ['portal', 'whatsapp', 'sms', 'email', 'messenger', 'instagram'].includes(req.query.channel) ? req.query.channel : null;
    let rows = db.prepare(`${threadRow} WHERE 1=1
      ${unreadOnly ? 'AND t.unread > 0' : ''} ${mine ? 'AND l.lo_id = @uid' : ''}
      ${ch ? 'AND EXISTS (SELECT 1 FROM messages z WHERE z.loan_id = t.loan_id AND z.channel = @ch)' : ''}
      ${q ? "AND (lower(b.first_name || ' ' || b.last_name) LIKE @q OR lower(COALESCE(b.entity_name,'')) LIKE @q OR lower(l.number) LIKE @q OR COALESCE(b.phone,'') LIKE @q OR lower(COALESCE(b.email,'')) LIKE @q)" : ''}
      ORDER BY m.id DESC LIMIT 300`).all({ ...(q ? { q } : {}), ...(mine ? { uid: req.user.id } : {}), ...(ch ? { ch } : {}) });
    const unknown = mine ? [] : db.prepare(`SELECT u.*, x.body AS last_body, x.channel, x.created_at AS last_at,
        (SELECT COALESCE(sc.name, sc.username) FROM social_contacts sc WHERE sc.platform || ':' || sc.psid = u.sender) AS display_name FROM (
        SELECT sender, MAX(id) AS last_id, COUNT(*) AS total, SUM(read_at IS NULL) AS unread
        FROM messages WHERE loan_id IS NULL AND direction = 'in' ${q ? 'AND lower(sender) LIKE @q' : ''} ${ch ? 'AND channel = @ch' : ''} GROUP BY sender ${unreadOnly ? 'HAVING unread > 0' : ''}
      ) u JOIN messages x ON x.id = u.last_id ORDER BY u.last_id DESC LIMIT 50`).all({ ...(q ? { q } : {}), ...(ch ? { ch } : {}) });
    // Unread per channel, for the filter chips (Facebook / Instagram / WhatsApp…).
    const unreadBy = Object.fromEntries(db.prepare("SELECT channel, COUNT(*) n FROM messages WHERE direction = 'in' AND read_at IS NULL GROUP BY channel").all().map((r) => [r.channel, r.n]));
    const comments = db.prepare("SELECT COUNT(*) n FROM social_comments WHERE status = 'new' AND commented_at > datetime('now','-14 days')").get().n;
    return { threads: rows, unknown, unreadBy, comments };
  });
  app.get('/api/inbox/count', { preHandler: STAFF }, async () => ({
    unread: db.prepare("SELECT COUNT(*) n FROM messages WHERE direction = 'in' AND read_at IS NULL").get().n,
  }));
  app.get('/api/inbox/unknown', { preHandler: STAFF }, async (req) => {
    const sender = String(req.query.sender || '');
    const [platform, psid] = sender.includes(':') ? sender.split(':') : [null, null];
    const msgs = db.prepare(`SELECT id, channel, subject, body, direction, status, error, created_at FROM messages WHERE loan_id IS NULL AND (sender = ?
      ${psid ? "OR (direction = 'out' AND channel = ? AND recipient = ?)" : ''}) ORDER BY id`).all(...(psid ? [sender, platform, psid] : [sender]));
    db.prepare("UPDATE messages SET read_at = datetime('now') WHERE loan_id IS NULL AND sender = ? AND read_at IS NULL").run(sender);
    const social = psid ? db.prepare('SELECT platform, name, username, last_in_at FROM social_contacts WHERE platform = ? AND psid = ?').get(platform, psid) : null;
    return { sender, messages: msgs, social };
  });
  /** Reply to someone who wrote by Facebook Messenger or Instagram and is not a client yet. */
  app.post('/api/inbox/unknown/reply', { preHandler: STAFF }, async (req, reply) => {
    const sender = String(req.body?.sender || ''); const body = String(req.body?.body || '').trim();
    const [platform, psid] = sender.split(':');
    if (!['messenger', 'instagram'].includes(platform) || !psid) return reply.code(400).send({ error: 'Solo se puede responder aquí a Facebook o Instagram. Para otros canales, vincúlalo a un préstamo.' });
    if (!body) return reply.code(400).send({ error: 'Escribe el mensaje' });
    const r = await sendMessage({ loanId: null, channel: platform, to: psid, body: body.slice(0, 2000), userId: req.user.id });
    if (r.status !== 'sent') return reply.code(502).send({ error: r.error || 'No se pudo enviar' });
    audit(req, 'reply', 'messages', null, { sender });
    return r;
  });
  /** Creates a new lead from a Facebook / Instagram conversation and moves its messages there. */
  app.post('/api/inbox/unknown/lead', { preHandler: STAFF }, async (req, reply) => {
    const sender = String(req.body?.sender || '');
    const [platform, psid] = sender.split(':');
    const sc = psid ? db.prepare('SELECT * FROM social_contacts WHERE platform = ? AND psid = ?').get(platform, psid) : null;
    if (!sc) return reply.code(400).send({ error: 'Solo para conversaciones de Facebook o Instagram.' });
    const [first, ...rest] = String(req.body?.name || sc.name || (platform === 'instagram' ? 'Instagram' : 'Messenger')).trim().split(/\s+/);
    const label = platform === 'instagram' ? 'Instagram' : 'Facebook Messenger';
    const { borrowerId, loanId } = newLead({ first, last: rest.join(' '), source: 'Redes sociales (mensaje directo)', actor: req.user.name || label, note: `Lead creado desde una conversación de ${label}${sc.username ? ` (@${sc.username})` : ''}` });
    db.prepare('UPDATE messages SET loan_id = ? WHERE loan_id IS NULL AND (sender = ? OR (direction = \'out\' AND channel = ? AND recipient = ?))').run(loanId, sender, platform, psid);
    db.prepare('UPDATE social_contacts SET loan_id = ?, borrower_id = ? WHERE id = ?').run(loanId, borrowerId, sc.id);
    audit(req, 'create', 'loan', loanId, { from: sender });
    return { loanId };
  });
  app.post('/api/inbox/assign', { preHandler: STAFF }, async (req, reply) => {
    const { sender, loanId } = req.body || {};
    const loan = db.prepare('SELECT id FROM loans WHERE id = ?').get(loanId);
    if (!sender || !loan) return reply.code(400).send({ error: 'Elige un préstamo' });
    const n = db.prepare('UPDATE messages SET loan_id = ? WHERE loan_id IS NULL AND sender = ?').run(loan.id, sender).changes;
    const [platform, psid] = String(sender).split(':');
    if (psid) db.prepare('UPDATE social_contacts SET loan_id = ?, borrower_id = (SELECT borrower_id FROM loans WHERE id = ?) WHERE platform = ? AND psid = ?').run(loan.id, loan.id, platform, psid);
    logActivity(loan.id, 'note', `Se vincularon ${n} mensaje(s) de ${sender} a este préstamo`, { userId: req.user.id });
    audit(req, 'assign', 'messages', loan.id, { sender, n });
    return { ok: true, moved: n };
  });
  // ---------- funnels & follow-up sequences ----------
  app.get('/api/funnels', { preHandler: STAFF }, async () => funnelOverview());
  // "Links para clientes": the public origin, and a QR for any public page of this CRM (only relative paths)
  app.get('/api/links', { preHandler: STAFF }, async (req) => ({ origin: originOf(req) }));
  app.get('/api/links/qr', { preHandler: STAFF }, async (req, reply) => {
    const path = String(req.query.path || '');
    if (!/^\/[A-Za-z0-9\-_/]*(\?[A-Za-z0-9=&_\-]*)?$/.test(path) || path.startsWith('//') || path.length > 200) return reply.code(400).send({ error: 'Link no válido' });
    const png = await QRCode.toBuffer(originOf(req) + path + (path.includes('?') ? '&' : '?') + 'utm_source=qr', { width: 900, margin: 2, color: { dark: '#0b1530', light: '#ffffff' } });
    const name = path.replace(/^\//, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/-+$/, '') || 'inicio';
    reply.header('Content-Type', 'image/png').header('Content-Disposition', `attachment; filename="qr-${name}.png"`);
    return png;
  });
  app.get('/api/funnels/:slug/qr', { preHandler: STAFF }, async (req, reply) => {
    const url = `${config.publicUrl}/f/${encodeURIComponent(req.params.slug)}${req.query.src ? `?utm_source=${encodeURIComponent(req.query.src)}` : ''}`;
    const png = await QRCode.toBuffer(url, { width: 900, margin: 2, color: { dark: '#0b1530', light: '#ffffff' } });
    reply.header('Content-Type', 'image/png').header('Content-Disposition', `attachment; filename="qr-${req.params.slug}.png"`);
    return png;
  });
  app.put('/api/funnels/:slug/active', { preHandler: MANAGERS }, async (req, reply) => {
    if (!funnelBySlug(req.params.slug)) return reply.code(404).send({ error: 'No existe' });
    setOff('funnels_off', req.params.slug, !!req.body?.active);
    audit(req, 'update', 'funnel', null, { slug: req.params.slug, active: !!req.body?.active });
    return { ok: true };
  });
  // ---------- funnel builder: own funnels, edits of the built-in ones ----------
  const pageWarn = (d) => riskyText([d.es.title, d.es.sub, ...d.es.bullets, ...d.es.faq.flat(), d.en.title, d.en.sub, ...d.en.bullets].join(' '));
  app.post('/api/funnels', { preHandler: MANAGERS }, async (req, reply) => {
    const b = req.body || {};
    const from = b.from ? funnelBySlug(String(b.from)) : null;
    if (b.from && !from) return reply.code(404).send({ error: 'Ese embudo no existe' });
    if (from?.partner) return reply.code(400).send({ error: 'La página de Realtors no se puede duplicar: edítala directamente.' });
    const name = String(b.name || '').trim().slice(0, 80) || (from ? `${from.name} (copia)` : 'Embudo nuevo');
    const blank = { name, icon: 'home', goal: 'buy', program: 'conventional',
      es: { title: 'Escribe aquí el título que engancha a tu cliente', sub: 'Explica en una frase qué consigue y por qué contigo.', cta: '', bullets: ['Primer beneficio', 'Segundo beneficio', 'Tercer beneficio'], faq: [['¿Esto afecta mi crédito?', 'No. La pre-calificación inicial no hace consulta de crédito.']] },
      en: { title: 'Write the headline that hooks your client', sub: 'Explain in one sentence what they get and why with you.', cta: '', bullets: ['First benefit', 'Second benefit', 'Third benefit'], faq: [['Will this affect my credit?', 'No. The initial pre-qualification does not pull credit.']] } };
    const data = normFunnel(from ? { ...from, name, image: '' } : blank);
    const slug = freeFunnelSlug(b.slug || name);
    saveFunnelPage(slug, data, req.user.name);
    setOff('funnels_off', slug, false); // a new funnel starts switched off until the team publishes it
    audit(req, 'create', 'funnel', null, { slug, from: from?.slug || null });
    return { ok: true, slug };
  });
  app.put('/api/funnels/:slug', { preHandler: MANAGERS }, async (req, reply) => {
    const cur = funnelBySlug(req.params.slug);
    if (!cur) return reply.code(404).send({ error: 'No existe' });
    const base = builtinFunnel(req.params.slug) || cur;
    const data = normFunnel({ ...req.body, image: req.body?.image === '' ? '' : cur.image }, base);
    if (!data.es.title) return reply.code(400).send({ error: 'Escribe el título en español.' });
    saveFunnelPage(req.params.slug, data, req.user.name);
    audit(req, 'update', 'funnel', null, { slug: req.params.slug });
    return { ok: true, warning: pageWarn(data) ? 'El texto menciona tasas, pagos o montos: revisa que cumpla Reg Z (si das una tasa, muestra también el APR).' : null };
  });
  app.post('/api/funnels/:slug/restore', { preHandler: MANAGERS }, async (req, reply) => {
    if (!isBuiltinFunnel(req.params.slug)) return reply.code(400).send({ error: 'Solo los embudos originales se pueden restaurar.' });
    const cur = funnelBySlug(req.params.slug);
    if (cur?.image) removeImage(cur.image.split('/').pop());
    db.prepare('DELETE FROM funnel_pages WHERE slug = ?').run(req.params.slug);
    audit(req, 'reset', 'funnel', null, { slug: req.params.slug });
    return { ok: true };
  });
  app.delete('/api/funnels/:slug', { preHandler: MANAGERS }, async (req, reply) => {
    if (isBuiltinFunnel(req.params.slug)) return reply.code(400).send({ error: 'Los embudos originales no se borran: apágalos con el interruptor.' });
    const cur = funnelBySlug(req.params.slug);
    if (!cur) return reply.code(404).send({ error: 'No existe' });
    if (cur.image) removeImage(cur.image.split('/').pop());
    db.prepare('DELETE FROM funnel_pages WHERE slug = ?').run(req.params.slug);
    setOff('funnels_off', req.params.slug, true);
    audit(req, 'delete', 'funnel', null, { slug: req.params.slug });
    return { ok: true };
  });
  app.post('/api/funnels/:slug/image', { preHandler: MANAGERS }, async (req, reply) => {
    const cur = funnelBySlug(req.params.slug);
    if (!cur) return reply.code(404).send({ error: 'No existe' });
    const file = await req.file();
    if (!file) return reply.code(400).send({ error: 'Selecciona una imagen' });
    const buf = await file.toBuffer();
    if (buf.length > 4 * 1024 * 1024) return reply.code(400).send({ error: 'La imagen pesa más de 4 MB. Comprímela antes de subirla.' });
    const mime = sniffImage(buf);
    if (!mime) return reply.code(400).send({ error: 'Formato no válido: usa PNG, JPG o WebP.' });
    if (cur.image) removeImage(cur.image.split('/').pop());
    const name = `funnel-${req.params.slug}-${Date.now().toString(36)}.${mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'}`;
    saveImage(name, buf, mime, req.user.name);
    const base = builtinFunnel(req.params.slug) || cur;
    saveFunnelPage(req.params.slug, normFunnel({ ...cur, image: `/web/assets/img/${name}` }, base), req.user.name);
    audit(req, 'upload', 'funnel_image', null, { slug: req.params.slug, size: buf.length });
    return { ok: true, image: `/web/assets/img/${name}` };
  });
  app.delete('/api/funnels/:slug/image', { preHandler: MANAGERS }, async (req, reply) => {
    const cur = funnelBySlug(req.params.slug);
    if (!cur) return reply.code(404).send({ error: 'No existe' });
    if (cur.image) removeImage(cur.image.split('/').pop());
    saveFunnelPage(req.params.slug, normFunnel({ ...cur, image: '' }, builtinFunnel(req.params.slug) || cur), req.user.name);
    return { ok: true };
  });
  // ---------- the team's own follow-up sequences ----------
  app.post('/api/sequences', { preHandler: MANAGERS }, async (req, reply) => {
    const b = req.body || {};
    const name = String(b.name || '').trim().slice(0, 80);
    if (!name) return reply.code(400).send({ error: 'Ponle un nombre al seguimiento.' });
    let key = 'c_' + (name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30) || 'seguimiento'), i = 2;
    const k0 = key; while (seqByKey(key)) key = `${k0}_${i++}`;
    const next = b.next && seqByKey(b.next) ? b.next : null;
    db.prepare('INSERT INTO sequence_defs (key, name, goal, stop_on_reply, next) VALUES (?,?,?,?,?)').run(key, name, String(b.goal || '').slice(0, 300) || null, b.stop_on_reply === false ? 0 : 1, next);
    db.prepare('INSERT OR IGNORE INTO sequences (key, active) VALUES (?, 1)').run(key);
    const ins = db.prepare('INSERT INTO sequence_steps (seq_key, ord, delay_minutes, channel, subject, body, subject_en, body_en) VALUES (?,?,?,?,?,?,?,?)');
    ins.run(key, 0, 0, 'sms', null, 'Hola {nombre}, soy {lo_nombre} de {empresa} 👋 Recibí tu información y ya estoy revisando tus opciones. ¿Te llamo ahora o prefieres otra hora? Respóndeme aquí.', null, 'Hi {nombre}, this is {lo_nombre} with {empresa} 👋 I got your information and I am already reviewing your options. Should I call you now or later? Just reply here.');
    ins.run(key, 1, 0, 'task', null, '📞 Llamar a {nombre} en menos de 5 minutos', null, null);
    audit(req, 'create', 'sequence', null, { key });
    return { ok: true, key };
  });
  app.put('/api/sequences/:key/info', { preHandler: MANAGERS }, async (req, reply) => {
    const s = seqByKey(req.params.key);
    if (!s?.custom) return reply.code(400).send({ error: 'Solo los seguimientos propios cambian de nombre.' });
    const b = req.body || {};
    const name = String(b.name || '').trim().slice(0, 80) || s.name;
    const next = b.next && b.next !== req.params.key && seqByKey(b.next) ? b.next : null;
    db.prepare('UPDATE sequence_defs SET name = ?, goal = ?, stop_on_reply = ?, next = ? WHERE key = ?').run(name, String(b.goal ?? s.goal).slice(0, 300) || null, b.stop_on_reply === false ? 0 : 1, next, req.params.key);
    return { ok: true };
  });
  app.delete('/api/sequences/:key', { preHandler: MANAGERS }, async (req, reply) => {
    const s = seqByKey(req.params.key);
    if (!s?.custom) return reply.code(400).send({ error: 'Los seguimientos originales no se borran: ponlos en pausa.' });
    const used = allFunnels().filter((f) => f.sequence === req.params.key).map((f) => f.name);
    if (used.length) return reply.code(400).send({ error: `Lo usa el embudo “${used.join('”, “')}”. Cámbialo allí primero.` });
    db.prepare("UPDATE enrollments SET status = 'stopped', ended_at = datetime('now'), next_at = NULL WHERE seq_key = ? AND status = 'active'").run(req.params.key);
    db.prepare('DELETE FROM sequence_steps WHERE seq_key = ?').run(req.params.key);
    db.prepare('DELETE FROM sequences WHERE key = ?').run(req.params.key);
    db.prepare('DELETE FROM sequence_defs WHERE key = ?').run(req.params.key);
    audit(req, 'delete', 'sequence', null, { key: req.params.key });
    return { ok: true };
  });
  app.put('/api/sequences/:key', { preHandler: MANAGERS }, async (req, reply) => {
    if (!seqByKey(req.params.key)) return reply.code(404).send({ error: 'No existe' });
    db.prepare('UPDATE sequences SET active = ? WHERE key = ?').run(req.body?.active ? 1 : 0, req.params.key);
    audit(req, 'update', 'sequence', null, { key: req.params.key, active: !!req.body?.active });
    return { ok: true };
  });
  app.post('/api/sequences/:key/reset', { preHandler: MANAGERS }, async (req, reply) => {
    if (!seqByKey(req.params.key)) return reply.code(404).send({ error: 'No existe' });
    if (seqByKey(req.params.key).custom) return reply.code(400).send({ error: 'Los seguimientos propios no tienen mensajes originales que restaurar.' });
    seedSequences({ reset: req.params.key }); audit(req, 'reset', 'sequence', null, { key: req.params.key });
    return { ok: true };
  });
  const stepFields = (b) => {
    const ch = ['sms', 'email', 'task'].includes(b.channel) ? b.channel : null;
    const delay = Math.round(Number(b.days || 0) * 1440 + Number(b.hours || 0) * 60 + Number(b.minutes || 0));
    if (!ch) throw new Error('Canal inválido');
    if (!String(b.body || '').trim()) throw new Error('El mensaje no puede estar vacío');
    if (!(delay >= 0 && delay <= 3 * 365 * 1440)) throw new Error('Tiempo inválido');
    return [delay, ch, b.subject || null, String(b.body).slice(0, 4000), b.subject_en || null, b.body_en ? String(b.body_en).slice(0, 4000) : null];
  };
  app.post('/api/sequences/:key/steps', { preHandler: MANAGERS }, async (req, reply) => {
    if (!seqByKey(req.params.key)) return reply.code(404).send({ error: 'No existe' });
    try {
      const ord = (db.prepare('SELECT MAX(ord) m FROM sequence_steps WHERE seq_key = ?').get(req.params.key).m ?? -1) + 1;
      db.prepare('INSERT INTO sequence_steps (seq_key, ord, delay_minutes, channel, subject, body, subject_en, body_en) VALUES (?,?,?,?,?,?,?,?)').run(req.params.key, ord, ...stepFields(req.body || {}));
      return { ok: true };
    } catch (e) { return reply.code(400).send({ error: e.message }); }
  });
  app.put('/api/sequence-steps/:id', { preHandler: MANAGERS }, async (req, reply) => {
    try {
      const r = db.prepare('UPDATE sequence_steps SET delay_minutes = ?, channel = ?, subject = ?, body = ?, subject_en = ?, body_en = ? WHERE id = ?').run(...stepFields(req.body || {}), req.params.id);
      return r.changes ? { ok: true } : reply.code(404).send({ error: 'No existe' });
    } catch (e) { return reply.code(400).send({ error: e.message }); }
  });
  app.delete('/api/sequence-steps/:id', { preHandler: MANAGERS }, async (req) => { db.prepare('DELETE FROM sequence_steps WHERE id = ?').run(req.params.id); return { ok: true }; });
  app.post('/api/sequences/run', { preHandler: ADMIN }, async () => runSequences());
  app.get('/api/loans/:id/sequences', { preHandler: STAFF }, async (req) => {
    const rows = db.prepare('SELECT * FROM enrollments WHERE loan_id = ? ORDER BY id DESC LIMIT 20').all(req.params.id);
    const total = Object.fromEntries(db.prepare('SELECT seq_key, COUNT(*) n FROM sequence_steps GROUP BY seq_key').all().map((r) => [r.seq_key, r.n]));
    const b = db.prepare('SELECT b.opt_out FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(req.params.id);
    return { optOut: !!b?.opt_out, items: rows.map((r) => ({ ...r, name: seqByKey(r.seq_key)?.name || r.seq_key, steps: total[r.seq_key] || 0 })),
      available: allSequences().map((s) => ({ key: s.key, name: s.name })) };
  });
  app.post('/api/loans/:id/sequences', { preHandler: STAFF }, async (req, reply) => {
    try {
      const id = enroll(Number(req.params.id), req.body?.key, { userId: req.user.id, force: true });
      if (!id) return reply.code(400).send({ error: 'Ya está activo en esa secuencia' });
      return { ok: true, id };
    } catch (e) { return reply.code(400).send({ error: e.message }); }
  });
  app.delete('/api/loans/:id/sequences/:eid', { preHandler: STAFF }, async (req) => {
    const e = db.prepare("SELECT seq_key FROM enrollments WHERE id = ? AND loan_id = ? AND status = 'active'").get(req.params.eid, req.params.id);
    if (e) stopEnrollments(Number(req.params.id), `detenido por ${req.user.name}`, (d) => d.key === e.seq_key);
    return { ok: true };
  });
  app.post('/api/loans/:id/opt-in', { preHandler: STAFF }, async (req) => {
    db.prepare('UPDATE borrowers SET opt_out = 0 WHERE id = (SELECT borrower_id FROM loans WHERE id = ?)').run(req.params.id);
    logActivity(Number(req.params.id), 'system', 'El cliente volvió a aceptar mensajes', { userId: req.user.id });
    return { ok: true };
  });

  app.get('/api/demo', { preHandler: STAFF }, async () => ({ loaded: demoLoaded() }));
  app.post('/api/demo', { preHandler: requireUser(['admin']) }, async (req, reply) => {
    try { const r = loadDemo(req.user.id); audit(req, 'load', 'demo', null, r); return r; } catch (e) { return reply.code(400).send({ error: e.message }); }
  });
  app.delete('/api/demo', { preHandler: requireUser(['admin']) }, async (req) => { const r = removeDemo(); audit(req, 'remove', 'demo', null, r); return r; });
  app.post('/api/meta/test', { preHandler: MANAGERS }, async () => testMeta());
  app.post('/api/inbox/poll-email', { preHandler: MANAGERS }, async (req, reply) => {
    if (!imapConfig()) return reply.code(400).send({ error: 'La lectura de correo (IMAP) no está configurada' });
    try { return await pollImap(); } catch (e) { return reply.code(502).send({ error: 'No se pudo leer el correo: ' + e.message }); }
  });

  app.get('/api/loans/:id/conversation', { preHandler: STAFF }, async (req, reply) => {
    const loanId = Number(req.params.id);
    const ctx = loanContext(loanId);
    if (!ctx) return notFound(reply);
    const msgs = db.prepare(`SELECT m.id, m.channel, m.subject, m.body, m.status, m.error, m.direction, m.sender, m.recipient, m.created_at, u.name AS author
      FROM messages m LEFT JOIN users u ON u.id = m.user_id WHERE m.loan_id = ? ORDER BY m.id`).all(loanId);
    const manual = db.prepare(`SELECT a.id, a.body, a.created_at, u.name AS author FROM activities a LEFT JOIN users u ON u.id = a.user_id
      WHERE a.loan_id = ? AND a.type = 'whatsapp' AND (a.meta IS NULL OR a.meta NOT LIKE '%"status"%')`).all(loanId)
      .map((a) => ({ id: 'a' + a.id, channel: 'whatsapp_link', body: a.body.replace(/^WhatsApp a [^\n]*:\n/, ''), status: 'opened', direction: 'out', created_at: a.created_at, author: a.author }));
    const unread = db.prepare("UPDATE messages SET read_at = datetime('now') WHERE loan_id = ? AND direction = 'in' AND read_at IS NULL").run(loanId).changes;
    const items = db.prepare("SELECT id, name, status FROM items WHERE loan_id = ? AND borrower_visible = 1 AND status IN ('needed','rejected','requested') ORDER BY sort, id").all(loanId);
    const { loan: l, borrower: b } = ctx;
    return {
      loan: { id: l.id, number: l.number, stage: l.stage, status: l.status, program: l.program, portal_token: l.portal_token },
      borrower: { id: b.id, first_name: b.first_name, last_name: b.last_name, entity_name: b.entity_name, phone: b.phone, email: b.email, language: b.language },
      messages: [...msgs, ...manual].sort((a, z) => a.created_at.localeCompare(z.created_at) || (typeof a.id === 'number' && typeof z.id === 'number' ? a.id - z.id : 0)),
      pendingItems: items, markedRead: unread,
      socials: db.prepare('SELECT platform, name, username, last_in_at FROM social_contacts WHERE loan_id = ?').all(loanId),
    };
  });

  app.post('/api/loans/:id/chat', { preHandler: STAFF }, async (req, reply) => {
    const loanId = Number(req.params.id);
    if (!loanContext(loanId)) return notFound(reply);
    const { channel, subject, body, notify = true, send_at } = req.body || {};
    if (send_at) {
      const at = new Date(send_at);
      if (isNaN(at)) return reply.code(400).send({ error: 'Fecha inválida' });
      if (at.getTime() < Date.now() + 60e3) return reply.code(400).send({ error: 'Elige una hora al menos 1 minuto en el futuro' });
      if (at.getTime() > Date.now() + 365 * 864e5) return reply.code(400).send({ error: 'Máximo un año adelante' });
      if (!['portal', 'whatsapp', 'sms', 'email', 'messenger', 'instagram'].includes(channel)) return reply.code(400).send({ error: 'Ese canal no se puede programar' });
      if (!String(body || '').trim()) return reply.code(400).send({ error: 'Escribe un mensaje' });
      const id = db.prepare('INSERT INTO scheduled_messages (loan_id, channel, subject, body, send_at, user_id) VALUES (?,?,?,?,?,?)')
        .run(loanId, channel, subject || null, String(body).slice(0, 5000), at.toISOString().slice(0, 19).replace('T', ' '), req.user.id).lastInsertRowid;
      logActivity(loanId, 'note', `Mensaje programado (${channel}) para ${at.toISOString()}`, { userId: req.user.id });
      return { scheduled: id };
    }
    try { return await sendChat(loanId, { channel, subject, body, notify }, req.user.id); }
    catch (e) { return reply.code(400).send({ error: e.message }); }
  });
  app.get('/api/loans/:id/scheduled', { preHandler: STAFF }, async (req) =>
    db.prepare(`SELECT s.*, u.name AS author FROM scheduled_messages s LEFT JOIN users u ON u.id = s.user_id
      WHERE s.loan_id = ? AND (s.status IN ('pending','sending') OR (s.status = 'failed' AND s.send_at > datetime('now','-3 days'))) ORDER BY s.send_at`).all(req.params.id));
  app.delete('/api/scheduled/:id', { preHandler: STAFF }, async (req) => {
    db.prepare("UPDATE scheduled_messages SET status = 'cancelled' WHERE id = ? AND status IN ('pending','failed')").run(req.params.id);
    return { ok: true };
  });
  app.get('/api/scheduled', { preHandler: STAFF }, async (req) =>
    db.prepare(`SELECT s.id, s.loan_id, s.channel, s.body, s.send_at, s.status, s.error, b.first_name, b.last_name, l.number FROM scheduled_messages s
      JOIN loans l ON l.id = s.loan_id JOIN borrowers b ON b.id = l.borrower_id
      WHERE s.status IN ('pending','failed') ${req.query.mine ? 'AND s.user_id = ' + Number(req.user.id) : ''} ORDER BY s.send_at LIMIT 200`).all());

  app.post('/api/loans/:id/request-docs', { preHandler: STAFF }, async (req, reply) => {
    const loanId = Number(req.params.id);
    const loan = db.prepare('SELECT l.id, b.language FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(loanId);
    if (!loan) return notFound(reply);
    const lang = loan.language === 'en' ? 'en' : 'es';
    const wanted = [
      ...(req.body?.keys || []).map((k) => docText(String(k), lang)).filter(Boolean),
      ...(req.body?.newDocs || []).map((x) => ({ name: String(x).trim().slice(0, 200), description: null })).filter((x) => x.name),
    ].slice(0, 60);
    const have = new Set(db.prepare('SELECT name FROM items WHERE loan_id = ?').all(loanId).map((r) => r.name));
    let sort = db.prepare('SELECT COALESCE(MAX(sort),0) m FROM items WHERE loan_id = ?').get(loanId).m;
    const ins = db.prepare("INSERT INTO items (loan_id, kind, name, description, status, borrower_visible, sort) VALUES (?, 'doc', ?, ?, 'needed', 1, ?)");
    const created = [];
    for (const d of wanted) {
      if (have.has(d.name)) continue;
      have.add(d.name);
      created.push({ id: ins.run(loanId, d.name, d.description, ++sort).lastInsertRowid, name: d.name });
    }
    if (created.length) logActivity(loanId, 'note', `Documentos solicitados: ${created.map((c) => c.name).join(', ')}`, { userId: req.user.id });
    return { created, names: wanted.map((w) => w.name) };
  });

  // ---------- borrowers ----------
  app.get('/api/borrowers', { preHandler: STAFF }, async (req) => {
    const q = req.query.q ? `%${req.query.q}%` : null;
    return db.prepare(`SELECT b.*, (SELECT COUNT(*) FROM loans WHERE borrower_id = b.id) AS loans_count,
      (SELECT COUNT(*) FROM loans WHERE borrower_id = b.id AND status = 'closed') AS closed_count,
      (SELECT COALESCE(SUM(amount),0) FROM loans WHERE borrower_id = b.id AND status = 'closed') AS closed_volume,
      (SELECT MAX(created_at) FROM loans WHERE borrower_id = b.id) AS last_loan_at
      FROM borrowers b ${q ? "WHERE b.first_name || ' ' || b.last_name LIKE ? OR b.email LIKE ? OR b.phone LIKE ? OR b.entity_name LIKE ?" : ''}
      ORDER BY b.updated_at DESC LIMIT 1000`).all(...(q ? [q, q, q, q] : [])).map(({ sensitive, ...b }) => ({ ...b, has_sensitive: !!sensitive }));
  });
  app.post('/api/borrowers', { preHandler: STAFF }, async (req, reply) => {
    const f = pick({ ...req.body, owner_id: req.user.id }, BORROWER_FIELDS);
    if (!f.first_name) return reply.code(400).send({ error: 'El nombre es obligatorio' });
    const keys = Object.keys(f);
    const id = db.prepare(`INSERT INTO borrowers (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...keys.map((k) => f[k])).lastInsertRowid;
    audit(req, 'create', 'borrower', Number(id));
    return { id };
  });
  app.get('/api/borrowers/:id', { preHandler: STAFF }, async (req, reply) => {
    const b = db.prepare('SELECT * FROM borrowers WHERE id = ?').get(req.params.id);
    if (!b) return notFound(reply);
    const { sensitive, ...rest } = b;
    return {
      borrower: { ...rest, has_sensitive: !!sensitive },
      loans: db.prepare(`${LOAN_LIST_SQL} WHERE l.borrower_id = ? OR l.co_borrower_id = ? ORDER BY l.id DESC`).all(b.id, b.id).map(withMetrics),
    };
  });
  app.patch('/api/borrowers/:id', { preHandler: STAFF }, async (req) => {
    update('borrowers', Number(req.params.id), pick(req.body || {}, BORROWER_FIELDS));
    audit(req, 'update', 'borrower', Number(req.params.id));
    return { ok: true };
  });
  app.delete('/api/borrowers/:id', { preHandler: ADMIN }, async (req) => {
    for (const f of db.prepare('SELECT f.storage_key FROM files f JOIN loans l ON l.id = f.loan_id WHERE l.borrower_id = ?').all(req.params.id)) deleteFile(f.storage_key);
    for (const t of db.prepare('SELECT t.id, t.storage_key FROM files_trash t JOIN loans l ON l.id = t.loan_id WHERE l.borrower_id = ?').all(req.params.id)) { deleteFile(t.storage_key); db.prepare('DELETE FROM files_trash WHERE id = ?').run(t.id); }
    db.prepare('DELETE FROM borrowers WHERE id = ?').run(req.params.id);
    audit(req, 'delete', 'borrower', Number(req.params.id));
    return { ok: true };
  });
  // Sensitive PII (SSN, DOB, ID numbers) is encrypted and every reveal is audited.
  app.get('/api/borrowers/:id/sensitive', { preHandler: requireUser(['admin', 'lo', 'processor']) }, async (req) => {
    const b = db.prepare('SELECT sensitive FROM borrowers WHERE id = ?').get(req.params.id);
    audit(req, 'reveal_pii', 'borrower', Number(req.params.id));
    return b?.sensitive ? JSON.parse(decryptText(b.sensitive)) : {};
  });
  app.put('/api/borrowers/:id/sensitive', { preHandler: requireUser(['admin', 'lo', 'processor']) }, async (req) => {
    const data = pick(req.body || {}, ['ssn', 'dob', 'id_number', 'id_state', 'id_expires', 'itin']);
    db.prepare('UPDATE borrowers SET sensitive = ? WHERE id = ?').run(encryptText(JSON.stringify(data)), req.params.id);
    audit(req, 'update_pii', 'borrower', Number(req.params.id));
    return { ok: true };
  });

  // ---------- partners ----------
  app.get('/api/partners', { preHandler: STAFF }, async () =>
    db.prepare(`SELECT p.*,
      (SELECT COUNT(*) FROM loans WHERE realtor_id = p.id) AS loans_count,
      (SELECT COUNT(*) FROM loans WHERE realtor_id = p.id AND status = 'active') AS active_count,
      (SELECT COUNT(*) FROM loans WHERE realtor_id = p.id AND status = 'closed') AS closed_count,
      (SELECT COALESCE(SUM(amount),0) FROM loans WHERE realtor_id = p.id AND status = 'closed') AS closed_volume
      FROM partners p ORDER BY closed_volume DESC, p.name`).all().map((p) => ({ ...p, portal_url: p.portal_token ? `${config.publicUrl}/r/${p.portal_token}` : null })));
  app.post('/api/partners', { preHandler: STAFF }, async (req, reply) => {
    const f = pick(req.body || {}, PARTNER_FIELDS);
    if (!f.name) return reply.code(400).send({ error: 'El nombre es obligatorio' });
    f.portal_token = token(18);
    const keys = Object.keys(f);
    const id = db.prepare(`INSERT INTO partners (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...keys.map((k) => f[k])).lastInsertRowid;
    return { id };
  });
  app.get('/api/partners/:id', { preHandler: STAFF }, async (req, reply) => {
    const p = db.prepare('SELECT * FROM partners WHERE id = ?').get(req.params.id);
    if (!p) return notFound(reply);
    return { partner: { ...p, portal_url: p.portal_token ? `${config.publicUrl}/r/${p.portal_token}` : null },
      loans: db.prepare(`${LOAN_LIST_SQL} WHERE l.realtor_id = ? OR l.title_partner_id = ? ORDER BY l.id DESC`).all(p.id, p.id).map(withMetrics) };
  });
  app.patch('/api/partners/:id', { preHandler: STAFF }, async (req) => { update('partners', Number(req.params.id), pick(req.body || {}, PARTNER_FIELDS)); return { ok: true }; });
  app.post('/api/partners/:id/portal-token', { preHandler: MANAGERS }, async (req) => { db.prepare('UPDATE partners SET portal_token = ? WHERE id = ?').run(token(18), req.params.id); return { ok: true }; });
  app.delete('/api/partners/:id', { preHandler: MANAGERS }, async (req) => { db.prepare('DELETE FROM partners WHERE id = ?').run(req.params.id); return { ok: true }; });

  // ---------- global search ----------
  app.get('/api/search', { preHandler: STAFF }, async (req) => {
    const q = `%${String(req.query.q || '').trim()}%`;
    if (q.length < 4) return { loans: [], borrowers: [], partners: [] };
    return {
      loans: db.prepare(`SELECT l.id, l.number, l.stage, l.status, l.program, l.amount, l.lender_loan_number, b.first_name || ' ' || b.last_name AS name, l.property_address FROM loans l JOIN borrowers b ON b.id = l.borrower_id
        WHERE b.first_name || ' ' || b.last_name LIKE ? OR l.number LIKE ? OR l.property_address LIKE ? OR b.entity_name LIKE ? OR l.lender_loan_number LIKE ? OR b.phone LIKE ? ORDER BY l.updated_at DESC LIMIT 8`).all(q, q, q, q, q, q),
      borrowers: db.prepare(`SELECT id, first_name || ' ' || last_name AS name, email, phone FROM borrowers WHERE first_name || ' ' || last_name LIKE ? OR email LIKE ? OR phone LIKE ? LIMIT 6`).all(q, q, q),
      partners: db.prepare('SELECT id, name, company, type FROM partners WHERE name LIKE ? OR company LIKE ? LIMIT 6').all(q, q),
    };
  });

  // ---------- e-signatures ----------
  app.post('/api/loans/:id/signatures', { preHandler: STAFF }, async (req, reply) => {
    const ctx = loanContext(Number(req.params.id));
    if (!ctx) return notFound(reply);
    const tpl = SIGNATURE_TEMPLATES.find((t) => t.key === req.body?.template);
    const title = String(req.body?.title || tpl?.title || '').trim().slice(0, 200);
    const body = renderTemplate(String(req.body?.body || tpl?.body || ''), ctx).trim().slice(0, 20000);
    if (!title || !body) return reply.code(400).send({ error: 'Título y texto son obligatorios' });
    const id = db.prepare('INSERT INTO signatures (loan_id, title, body, doc_hash, created_by) VALUES (?,?,?,?,?)').run(ctx.loan.id, title, body, sha256(title + '\n' + body), req.user.id).lastInsertRowid;
    logActivity(ctx.loan.id, 'system', `Firma solicitada: ${title}`, { userId: req.user.id });
    audit(req, 'create', 'signature', Number(id));
    return { id };
  });
  app.get('/api/signatures/:id', { preHandler: STAFF }, async (req, reply) => {
    const sg = db.prepare('SELECT * FROM signatures WHERE id = ?').get(req.params.id);
    if (!sg) return notFound(reply);
    audit(req, 'view', 'signature', sg.id);
    const ctx = loanContext(sg.loan_id);
    return { ...sg, signature: sg.signature ? decryptText(sg.signature) : null, hash_ok: sha256(sg.title + '\n' + sg.body) === sg.doc_hash,
      loan: { id: ctx.loan.id, number: ctx.loan.number }, borrower: { name: `${ctx.borrower.first_name} ${ctx.borrower.last_name}`.trim(), email: ctx.borrower.email } };
  });
  app.post('/api/signatures/:id/void', { preHandler: STAFF }, async (req, reply) => {
    const sg = db.prepare('SELECT * FROM signatures WHERE id = ?').get(req.params.id);
    if (!sg) return notFound(reply);
    if (sg.status !== 'pending') return reply.code(400).send({ error: 'Solo se pueden anular firmas pendientes' });
    db.prepare("UPDATE signatures SET status = 'void' WHERE id = ?").run(sg.id);
    logActivity(sg.loan_id, 'system', `Firma anulada: ${sg.title}`, { userId: req.user.id });
    return { ok: true };
  });

  // ---------- reminders ----------
  app.post('/api/reminders/run', { preHandler: MANAGERS }, async (req) => {
    const r = await runReminders({ force: true, dryRun: !!req.body?.dryRun });
    audit(req, 'run', 'reminders', null, { dryRun: !!req.body?.dryRun, planned: r.plan?.length ?? r.planned });
    return r;
  });

  // ---------- reports ----------
  app.get('/api/reports', { preHandler: STAFF }, async (req) => {
    const from = req.query.from || new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10);
    const to = req.query.to || new Date().toISOString().slice(0, 10);
    const loans = db.prepare(`${LOAN_LIST_SQL} WHERE date(l.created_at) BETWEEN ? AND ?`).all(from, to);
    const closedIn = db.prepare(`${LOAN_LIST_SQL} WHERE l.status = 'closed' AND l.funded_date BETWEEN ? AND ?`).all(from, to);
    const group = (arr, key) => {
      const m = {};
      for (const l of arr) { const k = key(l) || 'Sin dato'; m[k] ??= { key: k, leads: 0, closed: 0, volume: 0, lost: 0 }; m[k].leads++; if (l.status === 'closed') { m[k].closed++; m[k].volume += l.amount || 0; } if (l.status === 'lost') m[k].lost++; }
      return Object.values(m).map((r) => ({ ...r, conversion: r.leads ? Math.round((r.closed / r.leads) * 100) : 0 })).sort((a, b) => b.leads - a.leads);
    };
    // Funnel: how many loans created in range reached each stage
    const reached = db.prepare(`SELECT h.to_stage, COUNT(DISTINCT h.loan_id) n FROM stage_history h JOIN loans l ON l.id = h.loan_id WHERE date(l.created_at) BETWEEN ? AND ? GROUP BY h.to_stage`).all(from, to);
    const idx = Object.fromEntries(STAGES.map((s, i) => [s.key, i]));
    const maxStage = {};
    for (const h of db.prepare('SELECT h.loan_id, h.to_stage FROM stage_history h JOIN loans l ON l.id = h.loan_id WHERE date(l.created_at) BETWEEN ? AND ?').all(from, to))
      maxStage[h.loan_id] = Math.max(maxStage[h.loan_id] ?? 0, idx[h.to_stage] ?? 0);
    const funnel = STAGES.map((s, i) => ({ key: s.key, name: s.name, count: Object.values(maxStage).filter((m) => m >= i).length }));
    void reached;
    // Average days spent in each stage (from history transitions)
    const hist = db.prepare('SELECT loan_id, to_stage, at FROM stage_history ORDER BY loan_id, id').all();
    const dur = {};
    for (let i = 0; i < hist.length - 1; i++) {
      if (hist[i].loan_id !== hist[i + 1].loan_id) continue;
      const d = (new Date(hist[i + 1].at + 'Z') - new Date(hist[i].at + 'Z')) / 864e5;
      (dur[hist[i].to_stage] ??= []).push(d);
    }
    const stageDays = STAGES.filter((s) => s.key !== 'closed').map((s) => ({ key: s.key, name: s.name, days: dur[s.key]?.length ? +(dur[s.key].reduce((a, b) => a + b, 0) / dur[s.key].length).toFixed(1) : null }));
    const cycle = closedIn.filter((l) => l.funded_date).map((l) => (new Date(l.funded_date) - new Date(l.created_at.slice(0, 10))) / 864e5);
    const lost = group(loans.filter((l) => l.status === 'lost'), (l) => l.lost_reason).map((r) => ({ key: r.key, count: r.leads }));
    const rev = (l) => (l.amount && l.comp_bps ? (l.amount * l.comp_bps) / 1e4 : 0);
    const monthly = [];
    for (let d = new Date(from.slice(0, 7) + '-01T12:00:00'); d.toISOString().slice(0, 7) <= to.slice(0, 7); d.setMonth(d.getMonth() + 1)) {
      const k = d.toISOString().slice(0, 7);
      const cl = closedIn.filter((l) => l.funded_date.startsWith(k));
      monthly.push({ month: k, label: d.toLocaleDateString('es-US', { month: 'short', year: '2-digit' }), leads: loans.filter((l) => l.created_at.startsWith(k)).length,
        closed: cl.length, volume: cl.reduce((a, l) => a + (l.amount || 0), 0), revenue: cl.reduce((a, l) => a + rev(l), 0) });
      if (monthly.length > 36) break;
    }
    const PURPOSE = { purchase: 'Compra', refi: 'Refinanciamiento', cashout: 'Cash-out refi', construction: 'Construcción' };
    const mix = (arr, key) => Object.values(arr.reduce((m, l) => { const k = key(l) || 'Sin dato'; m[k] ??= { key: k, count: 0, volume: 0 }; m[k].count++; m[k].volume += l.amount || 0; return m; }, {})).sort((a, b) => b.volume - a.volume);
    const decided = loans.filter((l) => l.status === 'closed' || l.status === 'lost');
    const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
    const apps = Object.values(maxStage).filter((m) => m >= idx.application).length;
    return {
      from, to,
      totals: {
        leads: loans.length, closed: closedIn.length, volume: closedIn.reduce((a, l) => a + (l.amount || 0), 0),
        revenue: closedIn.reduce((a, l) => a + (l.amount && l.comp_bps ? (l.amount * l.comp_bps) / 1e4 : 0), 0),
        avgLoan: closedIn.length ? closedIn.reduce((a, l) => a + (l.amount || 0), 0) / closedIn.length : 0,
        avgCycle: cycle.length ? Math.round(cycle.reduce((a, b) => a + b, 0) / cycle.length) : null,
        lost: loans.filter((l) => l.status === 'lost').length,
        apps, pullThrough: decided.length ? Math.round((decided.filter((l) => l.status === 'closed').length / decided.length) * 100) : null,
        leadToApp: loans.length ? Math.round((apps / loans.length) * 100) : null,
        avgRate: avg(closedIn.filter((l) => l.rate).map((l) => l.rate)), avgCredit: avg(closedIn.filter((l) => l.credit_score).map((l) => l.credit_score)),
      },
      monthly, byPurpose: mix(closedIn, (l) => PURPOSE[l.purpose] || l.purpose), byState: mix(closedIn, (l) => l.property_state).slice(0, 10),
      closedMix: mix(closedIn, (l) => PROGRAMS[l.program]?.name),
      bySource: group(loans, (l) => l.source), byProgram: group(loans, (l) => PROGRAMS[l.program]?.name),
      byRealtor: group(loans.filter((l) => l.realtor_name), (l) => l.realtor_name), byLo: group(loans, (l) => l.lo_name),
      funnel, stageDays, lost,
    };
  });

  app.get('/api/export/loans.csv', { preHandler: MANAGERS }, async (req, reply) => {
    const rows = db.prepare(`${LOAN_LIST_SQL} ORDER BY l.id`).all();
    const cols = ['number', 'first_name', 'last_name', 'borrower_email', 'borrower_phone', 'program', 'purpose', 'stage', 'status', 'amount', 'purchase_price', 'rate', 'lender', 'property_address', 'property_city', 'property_state', 'closing_date', 'funded_date', 'lock_expires', 'source', 'realtor_name', 'lo_name', 'created_at'];
    const esc = (v) => (v == null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
    audit(req, 'export', 'loans', null, { rows: rows.length });
    reply.header('Content-Type', 'text/csv; charset=utf-8').header('Content-Disposition', 'attachment; filename="prestamos.csv"');
    return '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
  });

  // ---------- templates & automations ----------
  const tplOwn = (req, t) => (t.user_id ? t.user_id === req.user.id : ['admin', 'lo'].includes(req.user.role));
  const tplFields = (b) => {
    const f = pick(b || {}, ['name', 'subject', 'body', 'channel', 'shortcut']);
    if ('shortcut' in f) f.shortcut = String(f.shortcut || '').toLowerCase().replace(/^\//, '').replace(/[^a-z0-9ñ_-]/g, '').slice(0, 30) || null;
    return f;
  };
  app.get('/api/templates', { preHandler: STAFF }, async (req) =>
    db.prepare('SELECT * FROM templates WHERE user_id IS NULL OR user_id = ? ORDER BY user_id IS NULL, id').all(req.user.id)
      .map((t) => ({ ...t, mine: t.user_id === req.user.id, can_edit: tplOwn(req, t) })));
  app.post('/api/templates', { preHandler: STAFF }, async (req, reply) => {
    const personal = req.body?.personal || !['admin', 'lo'].includes(req.user.role);
    const f = tplFields(req.body);
    if (!String(f.body || '').trim()) return reply.code(400).send({ error: 'Escribe el mensaje' });
    return { id: db.prepare('INSERT INTO templates (name, subject, body, channel, shortcut, user_id) VALUES (?,?,?,?,?,?)')
      .run(f.name || 'Plantilla', f.subject || null, f.body, f.channel || 'any', f.shortcut ?? null, personal ? req.user.id : null).lastInsertRowid };
  });
  app.patch('/api/templates/:id', { preHandler: STAFF }, async (req, reply) => {
    const t = db.prepare('SELECT * FROM templates WHERE id = ?').get(req.params.id);
    if (!t || !tplOwn(req, t)) return reply.code(403).send({ error: 'No puedes editar esta plantilla' });
    update('templates', t.id, tplFields(req.body)); return { ok: true };
  });
  app.delete('/api/templates/:id', { preHandler: STAFF }, async (req, reply) => {
    const t = db.prepare('SELECT * FROM templates WHERE id = ?').get(req.params.id);
    if (!t || !tplOwn(req, t) || t.key) return reply.code(403).send({ error: 'No puedes borrar esta plantilla' });
    db.prepare('DELETE FROM templates WHERE id = ?').run(t.id); return { ok: true };
  });

  app.get('/api/automations', { preHandler: STAFF }, async () => db.prepare('SELECT * FROM automations ORDER BY id').all());
  app.post('/api/automations', { preHandler: MANAGERS }, async (req) => {
    const { stage, action, title, days, template, recipient } = req.body || {};
    return { id: db.prepare('INSERT INTO automations (stage, action, title, days, template, recipient) VALUES (?,?,?,?,?,?)').run(stage, action, title || null, Number(days) || 0, template || null, recipient || null).lastInsertRowid };
  });
  app.patch('/api/automations/:id', { preHandler: MANAGERS }, async (req) => { update('automations', Number(req.params.id), pick(req.body || {}, ['stage', 'action', 'title', 'days', 'template', 'recipient', 'active'])); return { ok: true }; });
  app.delete('/api/automations/:id', { preHandler: MANAGERS }, async (req) => { db.prepare('DELETE FROM automations WHERE id = ?').run(req.params.id); return { ok: true }; });

  // ---------- settings, users, audit ----------
  app.put('/api/settings', { preHandler: ADMIN }, async (req) => {
    const ins = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    const keys = Object.keys(req.body || {}).filter((k) => /^[a-z][a-z0-9_]{0,59}$/.test(k) && !SECRET_SETTING.test(k));
    for (const k of keys) ins.run(k, String(req.body[k] ?? ''));
    if (Object.keys(req.body || {}).some((k) => /^(company_|brand_|mod_|site_)/.test(k))) invalidateSite();
    audit(req, 'update', 'settings', null, { keys: keys.slice(0, 40) });
    return { ok: true };
  });
  app.get('/api/users', { preHandler: STAFF }, async () => db.prepare('SELECT * FROM users ORDER BY name').all().map(publicUser));
  app.post('/api/users', { preHandler: ADMIN }, async (req, reply) => {
    const { email, name, role = 'lo', password, phone, nmls, title } = req.body || {};
    const prob = passwordProblem(password);
    if (!email || !name) return reply.code(400).send({ error: 'Nombre y email son obligatorios' });
    if (prob) return reply.code(400).send({ error: prob });
    if (!ROLES[role]) return reply.code(400).send({ error: 'Rol inválido' });
    try {
      const id = db.prepare('INSERT INTO users (email, name, role, password_hash, phone, nmls, title) VALUES (?,?,?,?,?,?,?)').run(email.trim(), name, role, hashPassword(password), phone || null, nmls || null, title || null).lastInsertRowid;
      audit(req, 'create', 'user', Number(id), { role });
      return { id };
    } catch { return reply.code(409).send({ error: 'Ya existe un usuario con ese email' }); }
  });
  app.patch('/api/users/:id', { preHandler: ADMIN }, async (req, reply) => {
    const f = pick(req.body || {}, ['name', 'role', 'active', 'phone', 'nmls', 'title']);
    if (req.body?.password) { const p = passwordProblem(req.body.password); if (p) return reply.code(400).send({ error: p }); f.password_hash = hashPassword(req.body.password); }
    if (req.body?.reset_2fa) { f.totp_enabled = 0; f.totp_secret = null; }
    if (Number(req.params.id) === req.user.id && (f.active === 0 || f.active === false || (f.role && f.role !== 'admin'))) return reply.code(400).send({ error: 'No puedes desactivarte ni quitarte el rol de administrador.' });
    if ('active' in f) f.active = f.active ? 1 : 0;
    update('users', Number(req.params.id), f);
    if (f.active === 0 || f.password_hash) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.params.id);
    audit(req, 'update', 'user', Number(req.params.id), { fields: Object.keys(f).filter((k) => k !== 'password_hash') });
    return { ok: true };
  });
  app.get('/api/audit', { preHandler: ADMIN }, async (req) =>
    db.prepare('SELECT a.*, u.name AS user_name FROM audit_log a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT ?').all(Math.min(Number(req.query.limit) || 200, 2000)));

  // ---------- my account & 2FA ----------
  app.patch('/api/me', { preHandler: STAFF }, async (req, reply) => {
    const f = pick(req.body || {}, ['name', 'phone', 'nmls', 'title']);
    if (req.body?.new_password) {
      if (!bcrypt.compareSync(String(req.body.current_password || ''), req.user.password_hash)) return reply.code(400).send({ error: 'La contraseña actual no es correcta' });
      const p = passwordProblem(req.body.new_password); if (p) return reply.code(400).send({ error: p });
      f.password_hash = hashPassword(req.body.new_password);
      db.prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').run(req.user.id, req.sessionId);
      audit(req, 'change_password', 'user', req.user.id);
    }
    update('users', req.user.id, f);
    return { ok: true };
  });
  app.post('/api/me/2fa/setup', { preHandler: STAFF }, async (req) => {
    const secret = newTotpSecret();
    db.prepare('UPDATE users SET totp_secret = ?, totp_enabled = 0 WHERE id = ?').run(encryptText(secret), req.user.id);
    const uri = `otpauth://totp/${encodeURIComponent(brand().company + ' CRM:' + req.user.email)}?secret=${secret}&issuer=${encodeURIComponent(brand().company + ' CRM')}`;
    return { secret, qr: await QRCode.toDataURL(uri, { margin: 1, width: 220 }) };
  });
  app.post('/api/me/2fa/enable', { preHandler: STAFF }, async (req, reply) => {
    const u = db.prepare('SELECT totp_secret FROM users WHERE id = ?').get(req.user.id);
    if (!u.totp_secret || !verifyTotp(decryptText(u.totp_secret), req.body?.code)) return reply.code(400).send({ error: 'Código incorrecto. Revisa la hora de tu teléfono e intenta de nuevo.' });
    db.prepare('UPDATE users SET totp_enabled = 1 WHERE id = ?').run(req.user.id);
    audit(req, 'enable_2fa', 'user', req.user.id);
    return { ok: true };
  });
  app.post('/api/me/2fa/disable', { preHandler: STAFF }, async (req, reply) => {
    if (['admin', 'lo'].includes(req.user.role) && getSettings().mfa_required !== '0') return reply.code(400).send({ error: 'La verificación en 2 pasos es obligatoria para administradores y Loan Officers. Si cambiaste de teléfono, actívala de nuevo después de que un administrador la reinicie.' });
    if (!bcrypt.compareSync(String(req.body?.password || ''), req.user.password_hash)) return reply.code(400).send({ error: 'Contraseña incorrecta' });
    db.prepare('UPDATE users SET totp_enabled = 0, totp_secret = NULL WHERE id = ?').run(req.user.id);
    audit(req, 'disable_2fa', 'user', req.user.id);
    return { ok: true };
  });
  app.get('/api/me/sessions', { preHandler: STAFF }, async (req) =>
    db.prepare('SELECT id, ip, user_agent, created_at, expires_at FROM sessions WHERE user_id = ? AND mfa_pending = 0 ORDER BY created_at DESC').all(req.user.id)
      .map((s) => ({ ...s, current: s.id === req.sessionId, id: s.id.slice(0, 12) })));
  app.post('/api/me/sessions/revoke-others', { preHandler: STAFF }, async (req) => {
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').run(req.user.id, req.sessionId);
    return { ok: true };
  });
}
