// API for: equity report, credit path, AI reactivation, AI call notes, investor analyzer, open houses and offer letters.
import { db, audit, getSettings } from '../db.js';
import { requireUser } from '../auth.js';
import { token } from '../crypto.js';
import { logActivity } from '../loans.js';
import { aiStatus, analyzeCall, AiError } from '../ai.js';
import { equityOverview, equityOf, queueEquityMonth, sendPendingEquity, equityReport, equityInterest, reportUrl } from '../equity.js';
import { localNow } from '../growth.js';
import { planOf, startPlan, updatePlan, checkIn, stopPlan, creditOverview, GOAL_BY_PROGRAM, DEFAULT_STEPS } from '../creditpath.js';
import { prepareDrafts, pendingDrafts, recentResults, decide, candidates } from '../reactivate.js';
import { cleanInput, analyze, KINDS, PROGRAM_OF, OWNER_KINDS } from '../investor.js';
import { partnerByToken, createOpenHouse, openHouse, partnerOpenHouses, publicOpenHouse, letterLoans, partnerLetters, requestLetter, letterRequests, decideLetter, publicLetter } from '../realtor.js';
import { createPublicLead } from './public.js';
import { brand } from '../brand.js';

const STAFF = requireUser();
const MANAGERS = requireUser(['admin', 'lo']);
const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
const clip = (v, n = 120) => String(v ?? '').trim().slice(0, n);
const setSetting = (k, v) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, String(v));
const fail = (reply, e) => {
  if (e instanceof AiError) return reply.code(e.code).send({ error: e.message });
  if (e?.code && Number.isInteger(e.code)) return reply.code(e.code).send({ error: e.message });
  throw e;
};
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const splitName = (n) => { const [first, ...rest] = clip(n, 120).replace(/\s+/g, ' ').split(' '); return { first_name: first, last_name: rest.join(' ') }; };
const usd = (x) => '$' + Math.round(x || 0).toLocaleString('en-US');

export default async function innovRoutes(app) {
  // ======================= 1. Equity report =======================
  app.get('/api/equity', { preHandler: STAFF }, async () => equityOverview());
  app.put('/api/equity/settings', { preHandler: MANAGERS }, async (req, reply) => {
    const b = req.body || {};
    if (b.equity_reports !== undefined) setSetting('equity_reports', b.equity_reports ? '1' : '0');
    if (b.equity_day !== undefined) { const d = Number(b.equity_day); if (!(d >= 1 && d <= 28)) return reply.code(400).send({ error: 'El día debe estar entre 1 y 28.' }); setSetting('equity_day', d); }
    if (b.equity_appreciation !== undefined) { const a = Number(b.equity_appreciation); if (!(a >= -10 && a <= 15)) return reply.code(400).send({ error: 'La apreciación anual debe estar entre -10% y 15%.' }); setSetting('equity_appreciation', a); }
    if (b.equity_max_cltv !== undefined) { const c = Number(b.equity_max_cltv); if (!(c >= 50 && c <= 90)) return reply.code(400).send({ error: 'El CLTV máximo debe estar entre 50% y 90%.' }); setSetting('equity_max_cltv', c); }
    audit(req, 'update', 'settings', null, { equity: Object.keys(b) });
    return equityOverview();
  });
  app.put('/api/loans/:id/home-value', { preHandler: STAFF }, async (req, reply) => {
    const v = num(req.body?.value);
    if (v != null && !(v >= 10000 && v <= 5e7)) return reply.code(400).send({ error: 'Escribe un valor válido.' });
    const r = db.prepare("UPDATE loans SET home_value = ?, home_value_at = CASE WHEN ? IS NULL THEN NULL ELSE date('now') END WHERE id = ?").run(v, v, req.params.id);
    if (!r.changes) return reply.code(404).send({ error: 'No encontrado' });
    logActivity(Number(req.params.id), 'note', v ? `Valor actual de la casa actualizado: ${usd(v)}` : 'Valor de la casa: vuelve al estimado automático', { userId: req.user.id });
    return { ok: true };
  });
  /** Preview the report page for one client (nothing is sent). */
  app.post('/api/equity/preview/:id', { preHandler: STAFF }, async (req, reply) => {
    const l = db.prepare(`SELECT l.*, b.first_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ? AND l.status = 'closed'`).get(req.params.id);
    const c = l && equityOf(l);
    if (!c) return reply.code(400).send({ error: 'Faltan datos: monto del préstamo y precio de compra (o el valor actual).' });
    const old = db.prepare("SELECT token FROM equity_reports WHERE loan_id = ? AND month = 'preview'").get(l.id);
    const tok = old?.token || 'q' + token(18);
    db.prepare("INSERT INTO equity_reports (loan_id, month, token, data, status) VALUES (?,'preview',?,?,'preview') ON CONFLICT(loan_id, month) DO UPDATE SET data = excluded.data").run(l.id, tok, JSON.stringify(c));
    return { url: reportUrl(tok) };
  });
  /** Send this month's report now: to everyone (not sent yet this month) or to the chosen clients. */
  app.post('/api/equity/send', { preHandler: MANAGERS }, async (req, reply) => {
    const s = getSettings();
    if (!s.company_address?.trim()) return reply.code(400).send({ error: 'Falta la dirección física de la empresa (Ajustes → Empresa). La ley CAN-SPAM la exige en cada correo.' });
    const month = localNow(s.reminder_tz).date.slice(0, 7);
    const ids = Array.isArray(req.body?.loan_ids) ? req.body.loan_ids.map(Number).filter(Boolean) : null;
    if (ids) db.prepare(`DELETE FROM equity_reports WHERE month = ? AND status IN ('failed','skipped') AND loan_id IN (${ids.map(() => '?').join(',') || 'NULL'})`).run(month, ...ids);
    const queued = queueEquityMonth(month, { loanIds: ids });
    sendPendingEquity().catch((e) => console.error('equity send', e));
    audit(req, 'equity_send', 'loan', null, { month, queued });
    return { queued };
  });

  // ---- public report page ----
  app.get('/api/public/patrimonio/:token', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (req, reply) => {
    const r = equityReport(req.params.token);
    return r || reply.code(404).send({ error: 'Reporte no encontrado' });
  });
  app.get('/api/public/patrimonio/:token/o.gif', async (req, reply) => {
    const t = String(req.params.token || '');
    if (/^q[\w-]{20,40}$/.test(t)) db.prepare("UPDATE equity_reports SET opened_at = COALESCE(opened_at, datetime('now')) WHERE token = ?").run(t);
    return reply.header('Cache-Control', 'no-store').type('image/gif').send(GIF);
  });
  app.post('/api/public/patrimonio/:token/interest', { config: { rateLimit: { max: 5, timeWindow: '10 minutes' } }, bodyLimit: 1024 }, async (req, reply) => (equityInterest(req.params.token, String(req.body?.want || '')) ? { ok: true } : reply.code(404).send({ error: 'Reporte no encontrado' })));

  // ======================= 2. Credit path =======================
  app.get('/api/credit-plans', { preHandler: STAFF }, async () => ({ plans: creditOverview(), goals: GOAL_BY_PROGRAM, steps: DEFAULT_STEPS }));
  app.get('/api/loans/:id/credit-plan', { preHandler: STAFF }, async (req) => {
    const l = db.prepare('SELECT program, credit_score FROM loans WHERE id = ?').get(req.params.id);
    return { plan: planOf(Number(req.params.id)), suggestion: { goal_score: GOAL_BY_PROGRAM[l?.program] || 620, start_score: l?.credit_score || null, steps: DEFAULT_STEPS } };
  });
  app.post('/api/loans/:id/credit-plan', { preHandler: STAFF }, async (req, reply) => { try { const p = startPlan(Number(req.params.id), req.body || {}, req.user); audit(req, 'credit_plan_start', 'loan', req.params.id); return { plan: p }; } catch (e) { return fail(reply, e); } });
  app.put('/api/loans/:id/credit-plan', { preHandler: STAFF }, async (req, reply) => { try { return { plan: updatePlan(Number(req.params.id), req.body || {}, req.user) }; } catch (e) { return fail(reply, e); } });
  app.post('/api/loans/:id/credit-plan/check', { preHandler: STAFF }, async (req, reply) => { try { return { plan: checkIn(Number(req.params.id), req.body || {}, req.user) }; } catch (e) { return fail(reply, e); } });
  app.delete('/api/loans/:id/credit-plan', { preHandler: STAFF }, async (req) => ({ ok: stopPlan(Number(req.params.id), req.user) }));

  // ======================= 3. Reactivation =======================
  app.get('/api/reactivations', { preHandler: STAFF }, async () => {
    const s = getSettings();
    return { pending: pendingDrafts(), recent: recentResults(), waiting: candidates(50).length, ai: aiStatus().enabled,
      settings: { enabled: s.reactivation_enabled !== '0', days: Number(s.reactivation_days) || 60, weekly: Number(s.reactivation_weekly) || 20 } };
  });
  app.put('/api/reactivations/settings', { preHandler: MANAGERS }, async (req, reply) => {
    const b = req.body || {};
    if (b.enabled !== undefined) setSetting('reactivation_enabled', b.enabled ? '1' : '0');
    if (b.days !== undefined) { const d = Number(b.days); if (!(d >= 30 && d <= 365)) return reply.code(400).send({ error: 'Los días deben estar entre 30 y 365.' }); setSetting('reactivation_days', d); }
    if (b.weekly !== undefined) { const w = Number(b.weekly); if (!(w >= 1 && w <= 50)) return reply.code(400).send({ error: 'Entre 1 y 50 por semana.' }); setSetting('reactivation_weekly', w); }
    return { ok: true };
  });
  app.post('/api/reactivations/scan', { preHandler: MANAGERS, config: { rateLimit: { max: 6, timeWindow: '10 minutes' } } }, async (req) => {
    const r = await prepareDrafts({ limit: num(req.body?.limit) || undefined });
    audit(req, 'reactivation_scan', null, null, r);
    return r;
  });
  app.post('/api/reactivations/:id', { preHandler: STAFF }, async (req, reply) => {
    try { const r = await decide(Number(req.params.id), req.body || {}, req.user); audit(req, 'reactivation_' + (req.body?.action || ''), 'reactivation', req.params.id); return r; } catch (e) { return fail(reply, e); }
  });

  // ======================= 4. Call notes (AI) =======================
  app.post('/api/loans/:id/call-notes/analyze', { preHandler: STAFF, bodyLimit: 256 * 1024, config: { rateLimit: { max: 20, timeWindow: '10 minutes' } } }, async (req, reply) => {
    const text = String(req.body?.text || '').trim();
    if (text.length < 40) return reply.code(400).send({ error: 'Escribe, pega o dicta un poco más de la llamada (mínimo unas líneas).' });
    try { return await analyzeCall(Number(req.params.id), text); } catch (e) { return fail(reply, e); }
  });
  const FIELD_COLS = { credit_score: [300, 850], monthly_income: [0, 1e7], monthly_debts: [0, 1e7], purchase_price: [1000, 5e7], down_payment: [0, 5e7], monthly_rent: [0, 1e6] };
  app.post('/api/loans/:id/call-notes/save', { preHandler: STAFF, bodyLimit: 64 * 1024 }, async (req, reply) => {
    const id = Number(req.params.id);
    const loan = db.prepare('SELECT id, lo_id FROM loans WHERE id = ?').get(id);
    if (!loan) return reply.code(404).send({ error: 'No encontrado' });
    const b = req.body || {};
    const summary = clip(b.summary, 4000);
    if (!summary) return reply.code(400).send({ error: 'Falta el resumen de la llamada.' });
    const f = b.fields || {}, set = [], vals = [], applied = [];
    for (const [k, [lo, hi]] of Object.entries(FIELD_COLS)) { const v = num(f[k]); if (v != null && v >= lo && v <= hi && v !== 0) { set.push(`${k} = ?`); vals.push(v); applied.push(k); } }
    if (typeof f.property_state === 'string' && /^[A-Za-z]{2}$/.test(f.property_state)) { set.push('property_state = ?'); vals.push(f.property_state.toUpperCase()); applied.push('property_state'); }
    if (set.length) db.prepare(`UPDATE loans SET ${set.join(', ')}, updated_at = datetime('now') WHERE id = ?`).run(...vals, id);
    const extra = [b.mood && `Interés: ${clip(b.mood, 40)}`, f.timeline && `Plazo: ${clip(f.timeline, 80)}`, f.employment && `Ingreso: ${clip(f.employment, 80)}`, f.first_time_buyer && `Primerizo: ${clip(f.first_time_buyer, 5)}`,
      Array.isArray(b.documents) && b.documents.length && `Documentos pendientes: ${b.documents.slice(0, 10).map((x) => clip(x, 120)).join('; ')}`,
      Array.isArray(b.red_flags) && b.red_flags.length && `A revisar: ${b.red_flags.slice(0, 8).map((x) => clip(x, 160)).join('; ')}`, b.next_step && `Siguiente paso: ${clip(b.next_step, 200)}`].filter(Boolean).join('\n');
    logActivity(id, 'call', `📞 Notas de llamada${b.ai ? ' (resumen con IA, revisado)' : ''}:\n${summary}${extra ? `\n${extra}` : ''}${applied.length ? `\nDatos actualizados: ${applied.join(', ')}` : ''}`, { userId: req.user.id });
    const ins = db.prepare('INSERT INTO tasks (loan_id, title, due_date, priority, assigned_to, created_by) VALUES (?,?,date(\'now\', ?),\'normal\',?,?)');
    let tasks = 0;
    for (const t of (Array.isArray(b.tasks) ? b.tasks : []).slice(0, 8)) {
      const title = clip(t?.title, 200); if (!title) continue;
      ins.run(id, title, `+${Math.min(60, Math.max(0, Number(t.due_in_days) || 0))} days`, loan.lo_id || req.user.id, req.user.id); tasks++;
    }
    audit(req, 'call_notes', 'loan', id, { applied, tasks });
    return { ok: true, applied, tasks };
  });

  // ======================= 5. Investor analyzer =======================
  const invDefaults = () => { const s = getSettings(); const m = Number(s.market_rate_30y); return { rate: Number(s.investor_rate) || (m > 0 ? Math.round((m + 1.25) * 8) / 8 : 7.5), flipRate: Number(s.investor_flip_rate) || 11, homeRate: m > 0 ? m : 6.75 }; };
  app.get('/api/public/investor/defaults', async () => { const s = getSettings(); return { ...invDefaults(), kinds: KINDS, company: { name: s.company_name, nmls: s.company_nmls, phone: s.company_phone, disclaimer: s.disclaimer } }; });
  app.post('/api/public/investor', { config: { rateLimit: { max: 6, timeWindow: '10 minutes' } }, bodyLimit: 16 * 1024 }, async (req, reply) => {
    if (!brand().modules.investor) return reply.code(404).send({ error: 'No disponible' });
    const d = req.body || {};
    if (d.website) return { ok: true };
    const kind = KINDS[d.kind] ? d.kind : 'dscr';
    const input = cleanInput(kind, d.input || {}, invDefaults());
    const result = analyze(kind, input);
    if (result.verdict === 'incomplete') return reply.code(400).send({ error: kind === 'home' ? 'Completa el precio y tu ingreso mensual para generar tu reporte.' : kind === 'hack' ? 'Completa el precio y la renta de las otras unidades para generar tu reporte.' : 'Completa el precio y la renta (o el ARV) para generar tu reporte.' });
    const owner = OWNER_KINDS.includes(kind);
    const { first_name, last_name } = splitName(d.nombre);
    const summary = kind === 'home' ? `Casa para vivir: precio ${usd(input.price)} · inicial ${input.down_pct}% · pago total ${usd(result.piti)}/mes · DTI ${result.back}% · efectivo ${usd(result.cash)}`
      : kind === 'hack' ? `Vive y renta (${input.units} unidades): precio ${usd(input.price)} · rentas ${usd(input.rent_units)}/mes · te cuesta vivir ${usd(result.net)}/mes · flujo al mudarte ${usd(result.cf_out)}/mes`
      : kind === 'livein' ? `Remodela donde vives: compra ${usd(input.price)} + rehab ${usd(input.rehab)} · ARV ${usd(input.arv)} · ${input.years} años · ganancia estimada ${usd(result.profit)} · efectivo ${usd(result.cash)}`
      : kind === 'flip'
      ? `Fix & Flip: compra ${usd(input.price)} + rehab ${usd(input.rehab)} · ARV ${usd(input.arv)} · ganancia estimada ${usd(result.profit)} · efectivo ${usd(result.cash)} · ROI ${result.roi}%`
      : `${KINDS[kind]}: precio ${usd(input.price)} · renta ${usd(result.gross)}/mes · DSCR ${result.dscr} · flujo ${usd(result.cashflow)}/mes · cash-on-cash ${result.coc}%`;
    const r = createPublicLead({ first_name, last_name, email: d.email, phone: d.telefono, consent: d.consentimiento_tcpa === 'si' || d.consent === true, language: d.idioma === 'en' ? 'en' : 'es',
      funnel: 'analizador', goal_text: `${owner ? 'Analizador de compra' : 'Analizador de inversión'} · ${KINDS[kind]}`, program: owner ? (input.mip_up > 0 ? 'fha' : 'conventional') : PROGRAM_OF[kind], occupancy: owner ? 'primary' : 'investment', purpose: 'purchase', price: input.price, state: clip(d.estado, 2).toUpperCase() || undefined, message: summary }, req.ip);
    if (r.code) return reply.code(r.code).send({ error: r.error });
    const tok = 'i' + token(14);
    db.prepare('INSERT INTO investor_analyses (token, loan_id, kind, data) VALUES (?,?,?,?)').run(tok, r.id || null, kind, JSON.stringify({ input, address: clip(d.address, 160), name: first_name }));
    if (r.id) {
      db.prepare('UPDATE loans SET purchase_price = COALESCE(purchase_price, ?), monthly_rent = COALESCE(monthly_rent, ?), arv = COALESCE(arv, ?), rehab_budget = COALESCE(rehab_budget, ?) WHERE id = ?')
        .run(input.price || null, kind === 'flip' ? null : result.gross || null, kind === 'flip' ? input.arv || null : null, kind === 'flip' ? input.rehab || null : null, r.id);
      logActivity(r.id, 'note', `📊 Reporte del analizador: /analizador/r/${tok}`, { actor: 'Analizador de inversión' });
    }
    return { ok: true, token: tok };
  });
  app.get('/api/public/investor/:token', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (req, reply) => {
    const t = String(req.params.token || '');
    const a = /^i[\w-]{10,30}$/.test(t) ? db.prepare('SELECT * FROM investor_analyses WHERE token = ?').get(t) : null;
    if (!a) return reply.code(404).send({ error: 'Reporte no encontrado' });
    const data = JSON.parse(a.data);
    const lo = a.loan_id ? db.prepare('SELECT u.name, u.phone, u.email, u.nmls FROM loans l JOIN users u ON u.id = l.lo_id WHERE l.id = ?').get(a.loan_id) : null;
    const s = getSettings();
    return { kind: a.kind, kind_label: KINDS[a.kind], input: data.input, address: data.address, name: data.name, result: analyze(a.kind, data.input), created_at: a.created_at, lo, company: { name: s.company_name, nmls: s.company_nmls, phone: s.company_phone, disclaimer: s.disclaimer } };
  });

  // ======================= 6. Open House =======================
  app.get('/api/partner/:token/open-houses', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req, reply) => {
    const p = partnerByToken(req.params.token);
    if (!p) return reply.code(404).send({ error: 'Enlace inválido' });
    const s = getSettings();
    return { open_houses: await partnerOpenHouses(p.id), rate_ready: Number(s.market_rate_30y) > 0 && Number(s.flyer_apr) >= Number(s.market_rate_30y), partner: { name: p.name, company: p.company, phone: p.phone, license: p.license } };
  });
  app.post('/api/partner/:token/open-houses', { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } }, bodyLimit: 4096 }, async (req, reply) => {
    const p = partnerByToken(req.params.token);
    if (!p) return reply.code(404).send({ error: 'Enlace inválido' });
    try { const o = await createOpenHouse(p.id, req.body || {}); audit({ ip: req.ip, actor: 'partner-portal' }, 'open_house_create', 'partner', p.id, { address: o.address }); return o; } catch (e) { return fail(reply, e); }
  });
  app.put('/api/partner/:token/open-houses/:code', { bodyLimit: 1024 }, async (req, reply) => {
    const p = partnerByToken(req.params.token);
    if (!p) return reply.code(404).send({ error: 'Enlace inválido' });
    db.prepare('UPDATE open_houses SET active = ? WHERE code = ? AND partner_id = ?').run(req.body?.active ? 1 : 0, String(req.params.code), p.id);
    return { ok: true };
  });
  app.get('/api/partners/:id/open-houses', { preHandler: STAFF }, async (req) => ({ open_houses: await partnerOpenHouses(Number(req.params.id)) }));
  app.post('/api/partners/:id/open-houses', { preHandler: STAFF, bodyLimit: 4096 }, async (req, reply) => {
    if (!db.prepare('SELECT 1 FROM partners WHERE id = ?').get(req.params.id)) return reply.code(404).send({ error: 'No encontrado' });
    try { return await createOpenHouse(Number(req.params.id), req.body || {}); } catch (e) { return fail(reply, e); }
  });
  app.get('/api/public/oh/:code', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req, reply) => publicOpenHouse(String(req.params.code)) || reply.code(404).send({ error: 'Esta casa ya no tiene open house activo.' }));
  app.post('/api/public/oh/:code/lead', { config: { rateLimit: { max: 6, timeWindow: '10 minutes' } }, bodyLimit: 8192 }, async (req, reply) => {
    const o = /^\w{4,12}$/.test(req.params.code || '') ? db.prepare('SELECT * FROM open_houses WHERE code = ? AND active = 1').get(req.params.code) : null;
    if (!o) return reply.code(404).send({ error: 'Esta casa ya no tiene open house activo.' });
    const d = req.body || {};
    if (d.website) return { ok: true };
    const { first_name, last_name } = splitName(d.nombre);
    const down = [3.5, 5, 10, 20].includes(Number(d.inicial)) ? Number(d.inicial) : null;
    const pre = { si: 'Sí, ya tengo pre-aprobación', no: 'No todavía' }[d.preaprobado] || null;
    const r = createPublicLead({ first_name, last_name, email: d.email, phone: d.telefono, consent: d.consentimiento_tcpa === 'si' || d.consent === true, language: d.idioma === 'en' ? 'en' : 'es',
      funnel: 'open-house', goal_text: `Open House: ${o.address}${o.city ? ', ' + o.city : ''} (${usd(o.price)})`, program: down === 3.5 ? 'fha' : 'conventional', purpose: 'purchase', occupancy: 'primary',
      price: o.price, down_payment: down ? Math.round(o.price * down / 100) : undefined, state: o.state || undefined, timeline: clip(d.plazo, 60) || undefined,
      message: [pre && `¿Pre-aprobado?: ${pre}`, d.agente && `¿Tiene agente?: ${clip(d.agente, 40)}`, down && `Inicial que le interesa: ${down}%`].filter(Boolean).join('\n') || undefined,
    }, req.ip, { realtorId: o.partner_id });
    if (r.code) return reply.code(r.code).send({ error: r.error });
    if (r.id && !r.existing) db.prepare('UPDATE loans SET open_house_id = ?, realtor_id = COALESCE(realtor_id, ?) WHERE id = ?').run(o.id, o.partner_id, r.id);
    return { ok: true };
  });

  // ======================= 7. Offer letters =======================
  app.get('/api/partner/:token/letters', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req, reply) => {
    const p = partnerByToken(req.params.token);
    if (!p) return reply.code(404).send({ error: 'Enlace inválido' });
    return { loans: letterLoans(p.id), letters: partnerLetters(p.id) };
  });
  app.post('/api/partner/:token/letters', { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } }, bodyLimit: 4096 }, async (req, reply) => {
    const p = partnerByToken(req.params.token);
    if (!p) return reply.code(404).send({ error: 'Enlace inválido' });
    try { const r = requestLetter(p, req.body || {}); audit({ ip: req.ip, actor: 'partner-portal' }, 'offer_letter_request', 'partner', p.id); return { ok: true, over: r.over }; } catch (e) { return fail(reply, e); }
  });
  app.get('/api/offer-letters', { preHandler: STAFF }, async () => ({ requests: letterRequests() }));
  app.post('/api/offer-letters/:id', { preHandler: MANAGERS, bodyLimit: 4096 }, async (req, reply) => {
    try { const r = decideLetter(Number(req.params.id), req.body || {}, req.user); audit(req, 'offer_letter_' + (req.body?.action || 'approve'), 'offer_letter', req.params.id); return r; } catch (e) { return fail(reply, e); }
  });
  app.get('/api/public/carta/:token', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (req, reply) => publicLetter(String(req.params.token)) || reply.code(404).send({ error: 'Carta no encontrada' }));
}
