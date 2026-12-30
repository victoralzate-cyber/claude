import { riskyText } from '../compliance.js';
import { db, audit, getSettings } from '../db.js';
import { requireUser } from '../auth.js';
import { token } from '../crypto.js';
import { logActivity } from '../loans.js';
import { renderTemplate, loanContext } from '../notify.js';
import { aiStatus, chatTurn, suggestReply, reviewLoan, AiError } from '../ai.js';
import { analyzeFile, aiReply, setAiPause, aiThread, inboxAiActive, docData, applyDocData } from '../aiagent.js';
import { createPublicLead, bookingRef } from './public.js';
import { brand } from '../brand.js';

const STAFF = requireUser();
const MANAGERS = requireUser(['admin', 'lo']);
const FILE_TEAM = requireUser(['admin', 'lo', 'processor']);
const AI_CHANNELS = ['whatsapp', 'sms', 'messenger', 'instagram'];
const fail = (reply, e) => {
  if (e instanceof AiError) return reply.code(e.code).send({ error: e.message });
  throw e;
};
const GOAL_MAP = {
  comprar: { program: 'conventional', label: 'Comprar casa' }, primera_casa: { program: 'fha', first_time: 'Sí', label: 'Primera casa' },
  refinanciar: { program: 'refi', purpose: 'refi', label: 'Refinanciar' }, invertir_dscr: { program: 'dscr', occupancy: 'investment', label: 'Invertir (DSCR)' },
  fix_flip: { program: 'fixflip', occupancy: 'investment', label: 'Fix & Flip' }, construccion: { program: 'construction', occupancy: 'investment', label: 'Construcción / Multifamily' },
  credito: { program: 'fha', label: 'Mejorar crédito' }, self_employed: { program: 'bankstatement', employment: 'Self-employed / negocio propio', label: 'Self-employed / 1099' },
  realtor: { program: 'conventional', label: 'Realtor' }, otro: { program: 'conventional', label: 'Otro' },
};
const transcriptOf = (msgs) => msgs.map((m) => `${m.role === 'user' ? '👤' : '🤖'} ${m.content}`).join('\n');

export default async function aiRoutes(app) {
  app.get('/api/ai/status', { preHandler: STAFF }, async () => {
    const s = getSettings();
    return { ...aiStatus(), inbox: { mode: s.ai_inbox_mode, channels: String(s.ai_inbox_channels || '').split(',').filter(Boolean), start: Number(s.ai_inbox_start), end: Number(s.ai_inbox_end), tz: s.reminder_tz, active_now: AI_CHANNELS.filter((c) => inboxAiActive(c)) }, auto_analyze: s.ai_auto_analyze === '1' };
  });
  app.put('/api/ai/settings', { preHandler: MANAGERS }, async (req, reply) => {
    const b = req.body || {};
    const up = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    if (b.mode !== undefined) { if (!['off', 'after_hours', 'always'].includes(b.mode)) return reply.code(400).send({ error: 'Modo inválido' }); up.run('ai_inbox_mode', b.mode); }
    if (Array.isArray(b.channels)) up.run('ai_inbox_channels', b.channels.filter((c) => AI_CHANNELS.includes(c)).join(','));
    for (const k of ['start', 'end']) if (b[k] !== undefined) {
      const n = Number(b[k]); if (!Number.isInteger(n) || n < 0 || n > 24) return reply.code(400).send({ error: 'Horario inválido' });
      up.run('ai_inbox_' + k, String(n));
    }
    if (b.auto_analyze !== undefined) up.run('ai_auto_analyze', b.auto_analyze ? '1' : '0');
    audit(req, 'ai_settings', 'settings', null, b);
    return { ok: true };
  });

  // ---------- website chat ----------
  app.get('/api/public/chat/status', async () => ({ enabled: aiStatus().enabled && getSettings().ai_chat_enabled !== '0' }));
  app.post('/api/public/chat', { config: { rateLimit: { max: 25, timeWindow: '10 minutes' } }, bodyLimit: 8 * 1024 }, async (req, reply) => {
    if (!aiStatus().enabled || getSettings().ai_chat_enabled === '0') return reply.code(503).send({ error: 'El chat no está disponible. Escríbenos por WhatsApp.' });
    const text = String(req.body?.message || '').trim().slice(0, 800);
    if (!text) return reply.code(400).send({ error: 'Escribe tu mensaje' });
    const page = /^web-[a-z-]{2,30}$/.test(req.body?.page || '') ? req.body.page : 'web-inicio';
    let s = /^[\w-]{20,40}$/.test(req.body?.sid || '') ? db.prepare('SELECT * FROM chat_sessions WHERE id = ?').get(req.body.sid) : null;
    if (!s) {
      s = { id: token(18), page, lang: req.body?.lang === 'en' ? 'en' : 'es', messages: '[]', contact: null, loan_id: null, turns: 0 };
      db.prepare('INSERT INTO chat_sessions (id, page, lang, ip) VALUES (?,?,?,?)').run(s.id, page, s.lang, req.ip);
      db.prepare("INSERT INTO site_events (page, type, day, n) VALUES (?, 'chat', date('now'), 1) ON CONFLICT(page, type, day) DO UPDATE SET n = n + 1").run(page);
    }
    if (s.turns >= 30) return reply.code(429).send({ error: `Llegaste al límite de este chat. Agenda una llamada con ${brand().short} y seguimos.` });
    const history = JSON.parse(s.messages);
    history.push({ role: 'user', content: text });
    let out;
    try { out = await chatTurn(history); } catch (e) { return fail(reply, e); }
    // Reg Z: figures in a chat answer are advertising trigger terms; the visitor gets a safe answer instead.
    if (riskyText(out.reply)) out.reply = out.language === 'en'
      ? `Great question. Rates, payments and down payments depend on each profile and change every day, so I can't quote numbers here. ${brand().short} can review your case and give you exact figures. Would you like to schedule a quick call?`
      : `Buena pregunta. Las tasas, pagos y enganches dependen de cada perfil y cambian todos los días, así que no puedo darte cifras por aquí. ${brand().short} puede revisar tu caso y darte números exactos. ¿Quieres agendar una llamada rápida?`;
    history.push({ role: 'assistant', content: out.reply });
    const prev = s.contact ? JSON.parse(s.contact) : {};
    const contact = { ...prev };
    for (const k of ['name', 'phone', 'email']) if (out[k]?.trim()) contact[k] = out[k].trim().slice(0, 120);
    contact.goal = out.goal; contact.lang = out.language;
    db.prepare("UPDATE chat_sessions SET messages = ?, contact = ?, lang = ?, turns = turns + 1, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(history), JSON.stringify(contact), out.language, s.id);
    if (s.loan_id) logActivity(s.loan_id, 'portal', `💬 Chat web\n👤 ${text}\n🤖 ${out.reply}`, { actor: 'Asistente IA' });
    const reachable = contact.name && (String(contact.phone || '').replace(/\D/g, '').length >= 10 || /@/.test(contact.email || ''));
    return { sid: s.id, reply: out.reply, suggest: out.suggest, lang: out.language, needs_consent: !!reachable && !s.loan_id, contact: reachable && !s.loan_id ? { name: contact.name, phone: contact.phone || '', email: contact.email || '' } : undefined };
  });
  // The visitor ticks the consent box shown by the widget: only then does the chat become a CRM lead.
  app.post('/api/public/chat/consent', { config: { rateLimit: { max: 5, timeWindow: '10 minutes' } }, bodyLimit: 2048 }, async (req, reply) => {
    const s = /^[\w-]{20,40}$/.test(req.body?.sid || '') ? db.prepare('SELECT * FROM chat_sessions WHERE id = ?').get(req.body.sid) : null;
    if (!s || !s.contact) return reply.code(400).send({ error: 'Conversación no encontrada' });
    if (s.loan_id) return { ok: true };
    if (req.body?.consent !== true) return reply.code(400).send({ error: 'Debes aceptar ser contactado.' });
    const c = JSON.parse(s.contact);
    const g = GOAL_MAP[c.goal] || GOAL_MAP.otro;
    const [first, ...rest] = String(c.name || '').split(/\s+/);
    const msgs = JSON.parse(s.messages);
    const r = createPublicLead({ first_name: first, last_name: rest.join(' '), phone: c.phone, email: c.email, consent: true, language: c.lang === 'en' ? 'en' : 'es',
      funnel: 'chat-web', program: g.program, purpose: g.purpose, occupancy: g.occupancy, employment: g.employment, first_time: g.first_time,
      goal_text: `${g.label} (chat web)`, page: `Chat en la página ${s.page.slice(4)}`, message: `Conversación con el asistente IA:\n${transcriptOf(msgs)}`.slice(0, 1000) }, req.ip);
    if (r.code) return reply.code(r.code).send({ error: r.error });
    if (r.id) {
      db.prepare('UPDATE chat_sessions SET loan_id = ? WHERE id = ?').run(r.id, s.id);
      logActivity(r.id, 'portal', `💬 Conversación completa del chat web:\n${transcriptOf(msgs)}`.slice(0, 8000), { actor: 'Asistente IA' });
    }
    return { ok: true, ref: r.id ? bookingRef(r.id) : undefined };
  });

  // ---------- document reading ----------
  app.post('/api/files/:id/analyze', { preHandler: STAFF, config: { rateLimit: { max: 20, timeWindow: '10 minutes' } } }, async (req, reply) => {
    let out;
    try { out = await analyzeFile(Number(req.params.id), { userId: req.user.id }); } catch (e) { return fail(reply, e); }
    audit(req, 'ai_analyze', 'file', Number(req.params.id));
    return { ok: true, analysis: out };
  });
  // ---------- whole-file review ----------
  app.get('/api/loans/:id/ai-review', { preHandler: FILE_TEAM }, async (req) => {
    const l = db.prepare('SELECT ai_review, ai_review_at, monthly_income, monthly_debts FROM loans WHERE id = ?').get(req.params.id);
    const analyzed = db.prepare('SELECT COUNT(*) n FROM files WHERE loan_id = ? AND ai_json IS NOT NULL').get(req.params.id).n;
    return { review: l?.ai_review ? JSON.parse(l.ai_review) : null, at: l?.ai_review_at || null, monthly_income: l?.monthly_income ?? null, monthly_debts: l?.monthly_debts ?? null, analyzed };
  });
  app.post('/api/loans/:id/ai-review', { preHandler: FILE_TEAM, config: { rateLimit: { max: 10, timeWindow: '10 minutes' } } }, async (req, reply) => {
    const id = Number(req.params.id);
    let out;
    try { out = await reviewLoan(id); } catch (e) { return fail(reply, e); }
    db.prepare("UPDATE loans SET ai_review = ?, ai_review_at = datetime('now') WHERE id = ?").run(JSON.stringify(out), id);
    const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
    logActivity(id, 'note', [`🤖 Revisión del expediente con IA`, out.summary, out.monthly_income_total ? `Ingreso calificable estimado: ${money(out.monthly_income_total)}/mes` : null,
      out.missing.length ? `Falta: ${out.missing.join('; ')}` : null, out.issues.length ? `Revisar: ${out.issues.join('; ')}` : null].filter(Boolean).join('\n'), { userId: req.user.id });
    audit(req, 'ai_review', 'loan', id);
    return { review: out };
  });
  app.get('/api/loans/:id/doc-data', { preHandler: FILE_TEAM }, async (req) => docData(Number(req.params.id)));
  app.post('/api/loans/:id/doc-data/apply', { preHandler: FILE_TEAM }, async (req, reply) => {
    const fields = (Array.isArray(req.body?.fields) ? req.body.fields : []).filter((k) => ['monthly_income', 'liquid_assets'].includes(k));
    if (!fields.length) return reply.code(400).send({ error: 'Elige qué datos aplicar' });
    const n = applyDocData(Number(req.params.id), fields, req.user.id);
    audit(req, 'apply_doc_data', 'loan', Number(req.params.id), { fields });
    return { ok: true, applied: n };
  });
  app.post('/api/loans/:id/apply-income', { preHandler: FILE_TEAM }, async (req, reply) => {
    const id = Number(req.params.id);
    const n = Number(req.body?.monthly_income);
    if (!Number.isFinite(n) || n <= 0 || n > 10_000_000) return reply.code(400).send({ error: 'Ingreso inválido' });
    const l = db.prepare('SELECT monthly_income FROM loans WHERE id = ?').get(id);
    if (!l) return reply.code(404).send({ error: 'Préstamo no encontrado' });
    db.prepare("UPDATE loans SET monthly_income = ?, updated_at = datetime('now') WHERE id = ?").run(Math.round(n * 100) / 100, id);
    logActivity(id, 'note', `Ingreso mensual actualizado con la revisión de IA: $${Math.round(l.monthly_income || 0).toLocaleString('en-US')} → $${Math.round(n).toLocaleString('en-US')}`, { userId: req.user.id });
    audit(req, 'apply_income', 'loan', id, { from: l.monthly_income, to: n });
    return { ok: true };
  });
  app.post('/api/loans/:id/ai-tasks', { preHandler: FILE_TEAM }, async (req, reply) => {
    const id = Number(req.params.id);
    const titles = (Array.isArray(req.body?.titles) ? req.body.titles : []).map((t) => String(t).trim().slice(0, 200)).filter(Boolean).slice(0, 20);
    if (!titles.length) return reply.code(400).send({ error: 'Elige al menos una tarea' });
    const l = db.prepare('SELECT lo_id, processor_id FROM loans WHERE id = ?').get(id);
    if (!l) return reply.code(404).send({ error: 'Préstamo no encontrado' });
    const ins = db.prepare("INSERT INTO tasks (loan_id, title, due_date, assigned_to, created_by) VALUES (?,?,date('now','+1 day'),?,?)");
    db.transaction(() => titles.forEach((t) => ins.run(id, t, l.processor_id || l.lo_id || null, req.user.id)))();
    return { ok: true, created: titles.length };
  });

  // ---------- inbox assistant per conversation ----------
  app.get('/api/loans/:id/ai-inbox', { preHandler: STAFF }, async (req) => {
    const t = aiThread(Number(req.params.id));
    const paused = !!(t?.paused_until && new Date(t.paused_until.replace(' ', 'T') + 'Z') > new Date());
    return { mode: getSettings().ai_inbox_mode, paused, paused_until: paused ? t.paused_until : null, total: t?.total || 0, last_at: t?.last_at || null };
  });
  app.post('/api/loans/:id/ai-inbox', { preHandler: STAFF }, async (req, reply) => {
    const id = Number(req.params.id);
    if (!db.prepare('SELECT 1 FROM loans WHERE id = ?').get(id)) return reply.code(404).send({ error: 'Préstamo no encontrado' });
    const h = req.body?.pause_hours;
    if (h === 0 || h === null) setAiPause(id, 0);
    else if ([1, 24, 72, 720, 87600].includes(Number(h))) setAiPause(id, Number(h));
    else return reply.code(400).send({ error: 'Opción inválida' });
    logActivity(id, 'note', h ? `Asistente IA pausado en esta conversación${Number(h) >= 87600 ? '' : ` por ${h} h`}` : 'Asistente IA reactivado en esta conversación', { userId: req.user.id });
    return { ok: true };
  });

  // ---------- reply drafts (never sent automatically) ----------
  app.post('/api/loans/:id/suggest-reply', { preHandler: STAFF, config: { rateLimit: { max: 30, timeWindow: '10 minutes' } }, bodyLimit: 8 * 1024 }, async (req, reply) => {
    const channel = ['sms', 'whatsapp', 'email', 'portal', 'messenger', 'instagram'].includes(req.body?.channel) ? req.body.channel : 'sms';
    try {
      const out = await suggestReply(Number(req.params.id), channel, req.body?.intent);
      return { draft: renderTemplate(out.draft, loanContext(Number(req.params.id))), notes: out.notes };
    } catch (e) { return fail(reply, e); }
  });
}
