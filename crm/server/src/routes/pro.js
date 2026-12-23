// API for compliance dates, lead assignment, duplicates, push notifications, agenda, commissions,
// NPS survey, conditions board and marketing cost per source.
import { busyBetween } from '../calsync.js';
import { db, audit, getSettings } from '../db.js';
import { requireUser } from '../auth.js';
import { checkRef } from '../crypto.js';
import { PROGRAMS, STAGES, LEAD_SOURCES } from '../domain.js';
import { logActivity } from '../loans.js';
import { ensureRefCode, referralUrl } from '../growth.js';
import {
  loanCompliance, duplicateGroups, findMatches, mergeBorrowers, vapid, notifyUser, APPT_KINDS, icsFeed, calendarUrl, OWNERS, runCompliance, runNps, runConditionReminders,
} from '../pro.js';

const STAFF = requireUser();
const MANAGERS = requireUser(['admin', 'lo']);
const clip = (v, n = 120) => String(v ?? '').trim().slice(0, n);
const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
const setSetting = (k, v) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, v);
const PRO_KEYS = ['assign_mode', 'assign_user', 'assign_rules', 'nps_enabled', 'nps_delay_days', 'partner_condition_reminders'];
const toUtc = (v) => { const d = new Date(String(v || '')); return isNaN(d) ? null : d.toISOString().slice(0, 19).replace('T', ' '); };

export default async function proRoutes(app) {
  // ---------- settings for this module ----------
  app.get('/api/pro/settings', { preHandler: STAFF }, async () => {
    const s = getSettings();
    return {
      settings: Object.fromEntries(PRO_KEYS.map((k) => [k, s[k] ?? ''])),
      users: db.prepare("SELECT id, name, role, takes_leads FROM users WHERE active = 1 AND role IN ('lo','admin','processor','assistant') ORDER BY name").all(),
      programs: Object.entries(PROGRAMS).map(([key, p]) => ({ key, name: p.name })),
    };
  });
  app.put('/api/pro/settings', { preHandler: MANAGERS }, async (req, reply) => {
    const d = req.body || {};
    if (d.assign_mode !== undefined && !['first', 'single', 'round'].includes(d.assign_mode)) return reply.code(400).send({ error: 'Modo no válido' });
    if (d.assign_rules !== undefined) {
      const rules = (Array.isArray(d.assign_rules) ? d.assign_rules : []).slice(0, 20).map((r) => ({ program: PROGRAMS[r.program] ? r.program : null, language: ['es', 'en'].includes(r.language) ? r.language : null, user_id: Number(r.user_id) || null }))
        .filter((r) => r.user_id && (r.program || r.language));
      d.assign_rules = JSON.stringify(rules);
    }
    if (d.nps_delay_days !== undefined) d.nps_delay_days = String(Math.min(60, Math.max(1, Math.round(Number(d.nps_delay_days) || 7))));
    for (const k of PRO_KEYS) if (d[k] !== undefined) setSetting(k, clip(d[k], 4000));
    if (Array.isArray(d.takes_leads)) for (const u of d.takes_leads) db.prepare('UPDATE users SET takes_leads = ? WHERE id = ?').run(u.on ? 1 : 0, Number(u.id));
    audit(req, 'update', 'settings', null, { keys: Object.keys(d) });
    return { ok: true };
  });

  // ---------- compliance (TRID dates + document freshness) ----------
  app.get('/api/loans/:id/compliance', { preHandler: STAFF }, async (req, reply) => loanCompliance(Number(req.params.id)) || reply.code(404).send({ error: 'No encontrado' }));
  app.get('/api/compliance', { preHandler: STAFF }, async () => {
    const rows = [];
    for (const l of db.prepare("SELECT l.id, l.number, b.first_name, b.last_name, l.stage FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.status IN ('active','on_hold')").all()) {
      const c = loanCompliance(l.id);
      for (const x of c.items) if (!x.done && x.state !== 'pending' && x.key !== 'earliest_close') rows.push({ loan: l, label: x.label, due: x.due, left: x.left, state: x.state, help: x.help });
      for (const d of c.docs) if (d.state !== 'ok') rows.push({ loan: l, label: `${d.name} ${d.state === 'late' ? 'venció' : 'vence antes del cierre'}`, due: d.expires, left: d.left, state: d.state === 'late' ? 'late' : 'soon', help: `Vigencia de ${d.days} días` });
    }
    return { rows: rows.sort((a, b) => a.due.localeCompare(b.due)) };
  });
  app.post('/api/compliance/run', { preHandler: MANAGERS }, async () => ({ alerts: runCompliance(), nps: await runNps(), partners: await runConditionReminders() }));

  // ---------- duplicates ----------
  app.get('/api/duplicates', { preHandler: STAFF }, async () => ({ groups: duplicateGroups() }));
  app.get('/api/borrowers-matches', { preHandler: STAFF }, async (req) => ({ matches: findMatches({ email: req.query.email, phone: req.query.phone, excludeId: num(req.query.exclude) }) }));
  app.post('/api/duplicates/merge', { preHandler: MANAGERS }, async (req, reply) => {
    const { keep, remove, close_loans = [] } = req.body || {};
    try { mergeBorrowers(Number(keep), Number(remove), (Array.isArray(close_loans) ? close_loans : []).map(Number), req.user.id); }
    catch (e) { return reply.code(400).send({ error: e.message }); }
    audit(req, 'merge', 'borrower', Number(keep), { removed: Number(remove) });
    return { ok: true };
  });
  app.post('/api/duplicates/ignore', { preHandler: MANAGERS }, async (req) => {
    const key = String(req.body?.key || '').replace(/[^\d-]/g, '');
    const cur = new Set(String(getSettings().dup_ignored || '').split(',').filter(Boolean));
    if (key) cur.add(key);
    setSetting('dup_ignored', [...cur].slice(-500).join(','));
    return { ok: true };
  });

  // ---------- push notifications ----------
  app.get('/api/push/key', { preHandler: STAFF }, async (req) => ({ key: vapid().publicKey, devices: db.prepare('SELECT COUNT(*) n FROM push_subs WHERE user_id = ?').get(req.user.id).n }));
  app.post('/api/push/subscribe', { preHandler: STAFF, bodyLimit: 8 * 1024 }, async (req, reply) => {
    const { endpoint, keys } = req.body || {};
    if (!/^https:\/\//.test(endpoint || '') || !keys?.p256dh || !keys?.auth) return reply.code(400).send({ error: 'Suscripción inválida' });
    db.prepare(`INSERT INTO push_subs (user_id, endpoint, p256dh, auth, ua) VALUES (?,?,?,?,?)
      ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`).run(req.user.id, String(endpoint).slice(0, 1000), clip(keys.p256dh, 200), clip(keys.auth, 100), clip(req.headers['user-agent'], 200));
    return { ok: true };
  });
  app.post('/api/push/unsubscribe', { preHandler: STAFF }, async (req) => { db.prepare('DELETE FROM push_subs WHERE endpoint = ? AND user_id = ?').run(String(req.body?.endpoint || ''), req.user.id); return { ok: true }; });
  app.post('/api/push/test', { preHandler: STAFF }, async (req, reply) => {
    const n = await notifyUser(req.user.id, { title: '✅ Notificaciones activas', body: 'Así te avisaremos de leads nuevos, mensajes y fechas importantes.', url: '/' });
    return n ? { ok: true, devices: n } : reply.code(400).send({ error: 'No hay dispositivos activos. Activa las notificaciones en este equipo primero.' });
  });

  // ---------- agenda ----------
  const apptRow = (a) => ({ ...a, kind_label: APPT_KINDS[a.kind] || a.kind });
  app.get('/api/appointments', { preHandler: STAFF }, async (req) => {
    const from = toUtc(req.query.from) || toUtc(new Date(Date.now() - 31 * 864e5)), to = toUtc(req.query.to) || toUtc(new Date(Date.now() + 62 * 864e5));
    const mine = req.query.mine === '1';
    const appts = db.prepare(`SELECT a.*, u.name AS user_name, b.first_name, b.last_name, b.phone, l.number, p.name AS partner_name FROM appointments a
      LEFT JOIN users u ON u.id = a.user_id LEFT JOIN loans l ON l.id = a.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id LEFT JOIN partners p ON p.id = a.partner_id
      WHERE a.starts_at BETWEEN ? AND ? ${mine ? 'AND a.user_id = ?' : ''} ORDER BY a.starts_at`).all(from, to, ...(mine ? [req.user.id] : [])).map(apptRow);
    const d1 = from.slice(0, 10), d2 = to.slice(0, 10);
    const dates = [];
    for (const l of db.prepare(`SELECT l.id, l.number, l.closing_date, l.appraisal_due, l.lock_expires, l.contingency_date, b.first_name, b.last_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id
      WHERE l.status IN ('active','on_hold') ${mine ? 'AND (l.lo_id = ? OR l.processor_id = ?)' : ''}`).all(...(mine ? [req.user.id, req.user.id] : []))) {
      for (const [k, label] of [['closing_date', 'Cierre'], ['appraisal_due', 'Avalúo'], ['lock_expires', 'Vence lock'], ['contingency_date', 'Vence contingencia']]) {
        if (l[k] && l[k] >= d1 && l[k] <= d2) dates.push({ date: l[k], kind: k, label, loan_id: l.id, number: l.number, name: `${l.first_name} ${l.last_name || ''}`.trim() });
      }
    }
    return { appointments: appts, dates, kinds: APPT_KINDS, busy: busyBetween(from, to, req.user.id, mine) };
  });
  const apptFields = (d) => ({
    title: clip(d.title, 140), kind: APPT_KINDS[d.kind] ? d.kind : 'call', starts_at: toUtc(d.starts_at), duration_min: Math.min(600, Math.max(5, Math.round(Number(d.duration_min) || 30))),
    location: clip(d.location, 200) || null, notes: String(d.notes ?? '').slice(0, 4000) || null, loan_id: num(d.loan_id), partner_id: num(d.partner_id), user_id: num(d.user_id), remind_client: d.remind_client === false || d.remind_client === 0 ? 0 : 1,
  });
  app.post('/api/appointments', { preHandler: STAFF }, async (req, reply) => {
    const f = apptFields(req.body || {});
    if (!f.title || !f.starts_at) return reply.code(400).send({ error: 'Escribe el título y la fecha.' });
    const id = db.prepare('INSERT INTO appointments (title, kind, starts_at, duration_min, location, notes, loan_id, partner_id, user_id, remind_client, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .run(f.title, f.kind, f.starts_at, f.duration_min, f.location, f.notes, f.loan_id, f.partner_id, f.user_id ?? req.user.id, f.remind_client, req.user.id).lastInsertRowid;
    if (f.loan_id) logActivity(f.loan_id, 'meeting', `📅 Cita agendada: ${f.title} (${APPT_KINDS[f.kind]})`, { userId: req.user.id, meta: { appointment: Number(id), at: f.starts_at } });
    return { ok: true, id };
  });
  app.patch('/api/appointments/:id', { preHandler: STAFF }, async (req, reply) => {
    const a = db.prepare('SELECT * FROM appointments WHERE id = ?').get(req.params.id);
    if (!a) return reply.code(404).send({ error: 'No encontrada' });
    const d = req.body || {};
    if (d.status && ['scheduled', 'done', 'cancelled', 'no_show'].includes(d.status) && Object.keys(d).length === 1) {
      db.prepare('UPDATE appointments SET status = ? WHERE id = ?').run(d.status, a.id);
      if (a.loan_id && d.status !== 'scheduled') logActivity(a.loan_id, 'meeting', `📅 ${a.title}: ${{ done: 'realizada', cancelled: 'cancelada', no_show: 'el cliente no llegó' }[d.status]}`, { userId: req.user.id });
      if (d.status === 'no_show' && a.loan_id) db.prepare("INSERT INTO tasks (loan_id, title, due_date, priority, assigned_to, automated) VALUES (?,?,date('now'),'high',?,1)").run(a.loan_id, `Reagendar: ${a.title} (no llegó)`, a.user_id);
      return { ok: true };
    }
    const f = apptFields({ ...a, ...d });
    if (!f.title || !f.starts_at) return reply.code(400).send({ error: 'Escribe el título y la fecha.' });
    db.prepare('UPDATE appointments SET title = ?, kind = ?, starts_at = ?, duration_min = ?, location = ?, notes = ?, loan_id = ?, partner_id = ?, user_id = ?, remind_client = ?, reminded_at = CASE WHEN starts_at = ? THEN reminded_at ELSE NULL END WHERE id = ?')
      .run(f.title, f.kind, f.starts_at, f.duration_min, f.location, f.notes, f.loan_id, f.partner_id, f.user_id ?? a.user_id, f.remind_client, f.starts_at, a.id);
    return { ok: true };
  });
  app.delete('/api/appointments/:id', { preHandler: STAFF }, async (req) => { db.prepare('DELETE FROM appointments WHERE id = ?').run(req.params.id); return { ok: true }; });
  app.get('/api/calendar/link', { preHandler: STAFF }, async (req) => ({ url: calendarUrl(req.user.id) }));
  app.post('/api/calendar/link/reset', { preHandler: STAFF }, async (req) => { db.prepare('UPDATE users SET calendar_token = NULL WHERE id = ?').run(req.user.id); return { url: calendarUrl(req.user.id) }; });
  app.get('/api/public/calendar/:file', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req, reply) => {
    const t = String(req.params.file).replace(/\.ics$/, '');
    const u = /^[\w-]{20,40}$/.test(t) ? db.prepare('SELECT id FROM users WHERE calendar_token = ? AND active = 1').get(t) : null;
    if (!u) return reply.code(404).send('Not found');
    return reply.header('Cache-Control', 'no-store').type('text/calendar; charset=utf-8').send(icsFeed(u.id));
  });

  // ---------- commissions ----------
  app.get('/api/commissions', { preHandler: MANAGERS }, async (req) => {
    const year = /^\d{4}$/.test(req.query.year || '') ? req.query.year : new Date().getFullYear().toString();
    const scope = req.user.role === 'admin' ? '' : 'AND l.lo_id = ?';
    const loans = db.prepare(`SELECT l.id, l.number, l.amount, l.comp_bps, l.comp_actual, l.comp_paid_date, l.funded_date, l.closing_date, l.program, l.status, b.first_name, b.last_name, u.name AS lo_name
      FROM loans l JOIN borrowers b ON b.id = l.borrower_id LEFT JOIN users u ON u.id = l.lo_id
      WHERE ((l.status = 'closed' AND strftime('%Y', l.funded_date) = ?) OR (l.status IN ('active','on_hold') AND l.stage IN ('ctc','closing','conditional') AND l.closing_date IS NOT NULL)) ${scope}
      ORDER BY l.status = 'closed', COALESCE(l.funded_date, l.closing_date) DESC`).all(year, ...(scope ? [req.user.id] : []));
    const splits = db.prepare(`SELECT * FROM commission_splits WHERE loan_id IN (${loans.map(() => '?').join(',') || 'NULL'}) ORDER BY id`).all(...loans.map((l) => l.id));
    const rows = loans.map((l) => {
      const est = l.amount && l.comp_bps ? Math.round((l.amount * l.comp_bps) / 1e4) : null;
      const sp = splits.filter((s) => s.loan_id === l.id);
      const gross = l.comp_actual ?? est ?? 0;
      const paidOut = sp.reduce((a, s) => a + s.amount, 0);
      return { ...l, estimated: est, splits: sp, split_total: paidOut, net: gross - paidOut, state: l.status !== 'closed' ? 'pipeline' : l.comp_paid_date ? 'paid' : 'pending' };
    });
    const closed = rows.filter((r) => r.status === 'closed');
    const sum = (a, f) => a.reduce((x, r) => x + (f(r) || 0), 0);
    const months = Array.from({ length: 12 }, (_, i) => { const m = String(i + 1).padStart(2, '0'); const rs = closed.filter((r) => r.funded_date?.slice(5, 7) === m); return { month: m, gross: sum(rs, (r) => r.comp_actual ?? r.estimated), net: sum(rs, (r) => r.net) }; });
    return {
      year, rows, months,
      totals: { gross: sum(closed, (r) => r.comp_actual ?? r.estimated), received: sum(closed.filter((r) => r.comp_paid_date), (r) => r.comp_actual ?? r.estimated), pending: sum(closed.filter((r) => !r.comp_paid_date), (r) => r.comp_actual ?? r.estimated), splits: sum(closed, (r) => r.split_total), net: sum(closed, (r) => r.net), pipeline: sum(rows.filter((r) => r.state === 'pipeline'), (r) => r.estimated) },
    };
  });
  app.post('/api/loans/:id/splits', { preHandler: MANAGERS }, async (req, reply) => {
    const d = req.body || {};
    const amount = num(d.amount);
    if (!clip(d.payee) || amount == null) return reply.code(400).send({ error: 'Escribe a quién y cuánto.' });
    const id = db.prepare('INSERT INTO commission_splits (loan_id, payee, user_id, amount, paid_date, notes) VALUES (?,?,?,?,?,?)').run(req.params.id, clip(d.payee, 100), num(d.user_id), amount, isDate(d.paid_date) ? d.paid_date : null, clip(d.notes, 300) || null).lastInsertRowid;
    audit(req, 'create', 'commission_split', Number(id));
    return { ok: true, id };
  });
  app.patch('/api/splits/:id', { preHandler: MANAGERS }, async (req, reply) => {
    const s = db.prepare('SELECT * FROM commission_splits WHERE id = ?').get(req.params.id);
    if (!s) return reply.code(404).send({ error: 'No encontrado' });
    const d = { ...s, ...req.body };
    db.prepare('UPDATE commission_splits SET payee = ?, amount = ?, paid_date = ?, notes = ? WHERE id = ?').run(clip(d.payee, 100), num(d.amount) ?? s.amount, isDate(d.paid_date) ? d.paid_date : null, clip(d.notes, 300) || null, s.id);
    return { ok: true };
  });
  app.delete('/api/splits/:id', { preHandler: MANAGERS }, async (req) => { db.prepare('DELETE FROM commission_splits WHERE id = ?').run(req.params.id); return { ok: true }; });

  // ---------- NPS ----------
  const npsLoan = (ref) => { const id = checkRef('nps', ref); return id ? db.prepare('SELECT l.id, l.lo_id, b.id AS bid, b.first_name, b.language FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(id) : null; };
  app.get('/api/public/nps/:ref', async (req, reply) => {
    const l = npsLoan(req.params.ref);
    if (!l) return reply.code(404).send({ error: 'Enlace inválido' });
    const n = db.prepare('SELECT score FROM nps WHERE loan_id = ?').get(l.id);
    const s = getSettings();
    return { first_name: l.first_name, lang: l.language, company: s.company_name, answered: n?.score != null };
  });
  app.post('/api/public/nps/:ref', { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } }, bodyLimit: 4096 }, async (req, reply) => {
    const l = npsLoan(req.params.ref);
    if (!l) return reply.code(404).send({ error: 'Enlace inválido' });
    const score = Math.round(Number(req.body?.score));
    if (!(score >= 0 && score <= 10)) return reply.code(400).send({ error: 'Elige un número del 0 al 10.' });
    const comment = clip(req.body?.comment, 2000) || null;
    db.prepare(`INSERT INTO nps (loan_id, score, comment, answered_at) VALUES (?,?,?,datetime('now'))
      ON CONFLICT(loan_id) DO UPDATE SET score = excluded.score, comment = excluded.comment, answered_at = excluded.answered_at`).run(l.id, score, comment);
    logActivity(l.id, 'note', `⭐ Encuesta de satisfacción: ${score}/10${comment ? `\n“${comment}”` : ''}`, { actor: 'Encuesta' });
    if (score <= 6) {
      db.prepare("INSERT INTO tasks (loan_id, title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,date('now'),'high',?,1)").run(l.id, `😟 ${l.first_name} calificó ${score}/10: llamarlo hoy para resolver`, comment, l.lo_id);
      notifyUser(l.lo_id, { title: `😟 ${l.first_name} calificó ${score}/10`, body: 'Llámalo hoy para resolver', url: `/loans/${l.id}` }).catch(() => {});
    }
    const s = getSettings();
    const promoter = score >= 9;
    return { ok: true, promoter, review_url: promoter ? s.review_url || null : null, referral_url: promoter ? referralUrl(ensureRefCode(l.bid)) : null };
  });
  app.get('/api/nps', { preHandler: STAFF }, async () => {
    const rows = db.prepare(`SELECT n.*, b.first_name, b.last_name, l.number FROM nps n JOIN loans l ON l.id = n.loan_id JOIN borrowers b ON b.id = l.borrower_id ORDER BY COALESCE(n.answered_at, n.sent_at) DESC LIMIT 200`).all();
    const ans = rows.filter((r) => r.score != null);
    const pro = ans.filter((r) => r.score >= 9).length, det = ans.filter((r) => r.score <= 6).length;
    return { rows, sent: rows.length, answered: ans.length, nps: ans.length ? Math.round(((pro - det) / ans.length) * 100) : null, promoters: pro, detractors: det, passives: ans.length - pro - det };
  });

  // ---------- conditions board ----------
  app.get('/api/conditions', { preHandler: STAFF }, async () => {
    const rows = db.prepare(`SELECT i.id, i.name, i.kind, i.status, i.owner, i.due_date, i.partner_reminded_at, i.updated_at, l.id AS loan_id, l.number, l.stage, l.closing_date,
        b.first_name, b.last_name, rp.name AS realtor_name, tp.name AS title_name
      FROM items i JOIN loans l ON l.id = i.loan_id JOIN borrowers b ON b.id = l.borrower_id LEFT JOIN partners rp ON rp.id = l.realtor_id LEFT JOIN partners tp ON tp.id = l.title_partner_id
      WHERE l.status IN ('active','on_hold') AND i.status IN ('needed','rejected','review') AND (i.kind = 'condition' OR i.owner <> 'borrower')
      ORDER BY i.due_date IS NULL, i.due_date, l.closing_date`).all();
    return { rows, owners: OWNERS };
  });

  // ---------- marketing cost per source ----------
  app.get('/api/marketing', { preHandler: MANAGERS }, async (req) => {
    const from = isDate(req.query.from) ? req.query.from : `${new Date().getFullYear()}-01-01`;
    const to = isDate(req.query.to) ? req.query.to : new Date().toISOString().slice(0, 10);
    const defBps = Number(getSettings().default_comp_bps) || 0;
    const loans = db.prepare(`SELECT l.source, l.stage, l.status, l.amount, l.comp_bps, l.comp_actual FROM loans l WHERE date(l.created_at) BETWEEN ? AND ?`).all(from, to);
    const costs = db.prepare('SELECT * FROM marketing_costs WHERE month BETWEEN ? AND ? ORDER BY month DESC, source').all(from.slice(0, 7), to.slice(0, 7));
    const by = new Map();
    const row = (s) => { if (!by.has(s)) by.set(s, { source: s, leads: 0, apps: 0, closed: 0, volume: 0, revenue: 0, cost: 0 }); return by.get(s); };
    const appIdx = STAGES.findIndex((s) => s.key === 'application');
    for (const l of loans) {
      const r = row(l.source || 'Sin origen');
      r.leads++;
      if (STAGES.findIndex((s) => s.key === l.stage) >= appIdx) r.apps++;
      if (l.status === 'closed') { r.closed++; r.volume += l.amount || 0; r.revenue += l.comp_actual ?? ((l.amount || 0) * (l.comp_bps || defBps)) / 1e4; }
    }
    for (const c of costs) row(c.source).cost += c.amount;
    const rows = [...by.values()].map((r) => ({ ...r, cpl: r.cost && r.leads ? r.cost / r.leads : null, cpc: r.cost && r.closed ? r.cost / r.closed : null, roi: r.cost ? (r.revenue - r.cost) / r.cost : null }))
      .sort((a, b) => b.leads - a.leads);
    return { from, to, rows, costs, sources: LEAD_SOURCES };
  });
  app.post('/api/marketing/costs', { preHandler: MANAGERS }, async (req, reply) => {
    const d = req.body || {};
    if (!/^\d{4}-\d{2}$/.test(d.month || '') || !clip(d.source) || num(d.amount) == null || num(d.amount) < 0) return reply.code(400).send({ error: 'Elige el mes, la fuente y el monto.' });
    db.prepare('INSERT INTO marketing_costs (month, source, amount, notes) VALUES (?,?,?,?) ON CONFLICT(month, source) DO UPDATE SET amount = excluded.amount, notes = excluded.notes').run(d.month, clip(d.source, 80), num(d.amount), clip(d.notes, 200) || null);
    audit(req, 'update', 'marketing_cost', null, { month: d.month, source: d.source });
    return { ok: true };
  });
  app.delete('/api/marketing/costs/:id', { preHandler: MANAGERS }, async (req) => { db.prepare('DELETE FROM marketing_costs WHERE id = ?').run(req.params.id); return { ok: true }; });
}
