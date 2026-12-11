import { db, audit, getSettings } from '../db.js';
import { requireUser } from '../auth.js';
import { readFile, token } from '../crypto.js';
import { logActivity } from '../loans.js';
import { renderTemplate, loanContext } from '../notify.js';
import { aiStatus, chatTurn, analyzeDocument, suggestReply, AiError, AI_DOC_MIME } from '../ai.js';
import { createPublicLead, bookingRef } from './public.js';

const STAFF = requireUser();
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
  app.get('/api/ai/status', { preHandler: STAFF }, async () => aiStatus());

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
    if (s.turns >= 30) return reply.code(429).send({ error: 'Llegaste al límite de este chat. Agenda una llamada con Tony y seguimos.' });
    const history = JSON.parse(s.messages);
    history.push({ role: 'user', content: text });
    let out;
    try { out = await chatTurn(history); } catch (e) { return fail(reply, e); }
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
    const f = db.prepare('SELECT * FROM files WHERE id = ?').get(req.params.id);
    if (!f) return reply.code(404).send({ error: 'Archivo no encontrado' });
    if (!AI_DOC_MIME.test(f.mime || '')) return reply.code(400).send({ error: 'Solo se pueden analizar PDF o fotos (JPG, PNG, WEBP).' });
    const loan = db.prepare('SELECT l.number, l.program, b.first_name, b.last_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(f.loan_id);
    const item = f.item_id ? db.prepare('SELECT name FROM items WHERE id = ?').get(f.item_id) : null;
    let out;
    try {
      out = await analyzeDocument({ buffer: readFile(f.storage_key), mime: f.mime, name: f.name, loanHint: `Cliente del préstamo: ${loan.first_name} ${loan.last_name}.${item ? ` Se subió para: ${item.name}.` : ''}` });
    } catch (e) { return fail(reply, e); }
    db.prepare("UPDATE files SET ai_json = ?, ai_at = datetime('now') WHERE id = ?").run(JSON.stringify(out), f.id);
    const money = (n) => (n ? '$' + Math.round(n).toLocaleString('en-US') : null);
    logActivity(f.loan_id, 'note', [`🤖 Análisis con IA de "${f.name}" (${out.doc_type_label}, confianza ${out.confidence})`, out.summary,
      out.gross_monthly_income ? `Ingreso bruto mensual estimado: ${money(out.gross_monthly_income)} — ${out.monthly_income_method}` : null,
      out.red_flags.length ? `Revisar: ${out.red_flags.join('; ')}` : null].filter(Boolean).join('\n'), { userId: req.user.id });
    audit(req, 'ai_analyze', 'file', f.id);
    return { ok: true, analysis: out };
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
