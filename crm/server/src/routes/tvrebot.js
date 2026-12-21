// Ajustes → Asistente TVRE: texts with review status, settings, simulator; and the assistant's controls in Conversaciones.
import { db, audit, getSettings } from '../db.js';
import { requireUser } from '../auth.js';
import { brand } from '../brand.js';
import {
  TEXTS, REQUIRED, textList, approvals, textHash, allApproved, botSettings, botActive, advance, newState, renderText, opData, QUESTIONS,
  startBot, botForLoan, setBotStatus,
} from '../tvrebot.js';

const ADMIN = requireUser(['admin']);
const STAFF = requireUser();
const put = (k, v) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, String(v));
const parse = (v, d) => { try { return JSON.parse(v || '') ?? d; } catch { return d; } };
const CHANNELS = ['whatsapp', 'sms', 'messenger', 'instagram'];

function state() {
  const s = getSettings();
  const cfg = botSettings(s);
  const list = textList(s);
  const count = (st) => list.filter((t) => REQUIRED.includes(t.id) && t.status === st).length;
  return {
    texts: list, required: REQUIRED,
    counts: { approved: count('approved'), change: count('change'), review: count('review'), total: REQUIRED.length },
    settings: { on: cfg.on, channels: cfg.channels, keywords: String(s.tvre_bot_keywords ?? '').trim() || cfg.keywords.join(', '), wait_h: cfg.waitH, reminders: cfg.maxReminders, ask_lang: cfg.askLang, tpl_es: cfg.tplEs, tpl_en: cfg.tplEn },
    all_approved: allApproved(s), active: botActive(s), module: brand(s).modules.realestate, company: brand(s).realestate,
    stats: db.prepare("SELECT status, COUNT(*) n FROM tvre_bot WHERE created_at >= datetime('now', '-30 days') GROUP BY status").all(),
  };
}

export default async function tvreBotRoutes(app) {
  app.get('/api/tvre-bot', { preHandler: STAFF }, async () => state());

  // edit the wording of one text (any edit sends it back to review)
  app.put('/api/tvre-bot/texts/:id', { preHandler: ADMIN }, async (req, reply) => {
    const id = Number(req.params.id);
    const t = TEXTS.find((x) => x.id === id);
    if (!t) return reply.code(404).send({ error: 'No existe ese texto' });
    const es = String(req.body?.es ?? '').trim().slice(0, 1000), en = String(req.body?.en ?? '').trim().slice(0, 1000);
    if (!es || !en) return reply.code(400).send({ error: 'Escribe el texto en español y en inglés' });
    const s = getSettings();
    const ov = parse(s.tvre_bot_texts, {});
    if (es === t.es && en === t.en) delete ov[id]; else ov[id] = { es, en };
    put('tvre_bot_texts', JSON.stringify(ov));
    if (REQUIRED.includes(id) && !allApproved()) put('tvre_bot_on', '0'); // an edited text needs approval again before anything is sent
    audit(req, 'update', 'tvre_bot_text', id);
    return state();
  });

  // review status of one text: approved | change | review, with an optional comment
  app.put('/api/tvre-bot/texts/:id/status', { preHandler: ADMIN }, async (req, reply) => {
    const id = Number(req.params.id);
    if (!TEXTS.some((x) => x.id === id)) return reply.code(404).send({ error: 'No existe ese texto' });
    const status = String(req.body?.status || '');
    if (!['approved', 'change', 'review'].includes(status)) return reply.code(400).send({ error: 'Estado inválido' });
    const t = textList().find((x) => x.id === id);
    const ap = approvals();
    if (status === 'review' && !req.body?.note) delete ap[id];
    else ap[id] = { status, note: String(req.body?.note ?? ap[id]?.note ?? '').slice(0, 500), hash: textHash(t.es, t.en), by: req.user.name, at: new Date().toISOString() };
    put('tvre_bot_approved', JSON.stringify(ap));
    if (status !== 'approved' && getSettings().tvre_bot_on === '1' && REQUIRED.includes(id)) put('tvre_bot_on', '0');
    audit(req, 'review', 'tvre_bot_text', id, { status });
    return state();
  });

  app.put('/api/tvre-bot/settings', { preHandler: ADMIN }, async (req, reply) => {
    const b = req.body || {};
    if (b.on === true) {
      if (!allApproved()) return reply.code(400).send({ error: 'Primero aprueben todos los textos que envía el asistente' });
      if (!brand().modules.realestate) return reply.code(400).send({ error: 'Activa el módulo de bienes raíces en Ajustes → Marca' });
    }
    if (b.on !== undefined) put('tvre_bot_on', b.on ? '1' : '0');
    if (Array.isArray(b.channels)) put('tvre_bot_channels', b.channels.filter((c) => CHANNELS.includes(c)).join(','));
    if (b.keywords !== undefined) put('tvre_bot_keywords', String(b.keywords).split(',').map((k) => k.trim()).filter(Boolean).slice(0, 40).join(', ').slice(0, 1000));
    if (b.wait_h !== undefined) put('tvre_bot_wait_h', Math.min(72, Math.max(1, Number(b.wait_h) || 4)));
    if (b.reminders !== undefined) put('tvre_bot_reminders', Math.min(5, Math.max(0, Number(b.reminders) || 0)));
    if (b.ask_lang !== undefined) put('tvre_bot_ask_lang', b.ask_lang ? '1' : '0');
    for (const k of ['tpl_es', 'tpl_en']) if (b[k] !== undefined) {
      const v = String(b[k]).trim();
      if (v && !/^[a-z0-9_]+(\|[a-zA-Z_]{2,6})?$/.test(v)) return reply.code(400).send({ error: 'Plantilla: escribe el nombre como está en Meta, por ejemplo tvre_pendiente|es' });
      put(`tvre_bot_${k}`, v);
    }
    audit(req, 'update', 'tvre_bot_settings');
    return state();
  });

  // simulator: runs the conversation without sending or saving anything
  app.post('/api/tvre-bot/simulate', { preHandler: STAFF }, async (req) => {
    const b = req.body || {};
    const ctx = { needName: b.needName !== false, needContact: !!b.needContact, askLang: botSettings().askLang, sms: b.channel === 'sms' };
    const st = b.state && typeof b.state === 'object' ? b.state : newState(b.lang === 'en' ? 'en' : 'es');
    const r = advance(st, b.text == null ? null : String(b.text).slice(0, 500), ctx);
    return {
      state: r.state,
      replies: r.out.map((id) => ({ id, text: renderText(id, r.state.lang) })),
      events: r.events.map((e) => ({ ...e, ...(e.type === 'answer' ? { question: QUESTIONS[e.q].text } : {}) })),
      data: r.state.ops.map((op) => opData(op)),
    };
  });

  // Conversaciones: assistant status for one conversation, start it, pause or hand over
  app.get('/api/loans/:id/tvre-bot', { preHandler: STAFF }, async (req) => ({ bot: botForLoan(Number(req.params.id)), active: botActive(), module: brand().modules.realestate }));
  app.post('/api/loans/:id/tvre-bot', { preHandler: STAFF }, async (req, reply) => {
    const loanId = Number(req.params.id);
    const action = String(req.body?.action || '');
    if (action === 'stop') { setBotStatus(loanId, 'human'); audit(req, 'tvre_bot_stop', 'loan', loanId); return { bot: botForLoan(loanId) }; }
    if (action !== 'start') return reply.code(400).send({ error: 'Acción inválida' });
    if (!botActive()) return reply.code(400).send({ error: 'El asistente TVRE está apagado (Ajustes → Asistente TVRE)' });
    const l = db.prepare('SELECT b.phone, b.opt_out FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(loanId);
    if (!l) return reply.code(404).send({ error: 'No existe' });
    if (l.opt_out) return reply.code(400).send({ error: 'El cliente pidió no recibir mensajes' });
    const channel = CHANNELS.includes(req.body?.channel) ? req.body.channel : 'whatsapp';
    // the conversation's own address on that channel (the last message they sent us there)
    const last = db.prepare("SELECT sender FROM messages WHERE loan_id = ? AND channel = ? AND direction = 'in' ORDER BY id DESC LIMIT 1").get(loanId, channel)?.sender;
    const sender = last || (['whatsapp', 'sms'].includes(channel) ? l.phone : null);
    if (!sender) return reply.code(400).send({ error: 'Este cliente no tiene conversación en ese canal' });
    const sess = await startBot({ loanId, channel, sender, byUser: req.user.id });
    const sent = db.prepare("SELECT status, error FROM messages WHERE loan_id = ? AND sender = 'tvre-bot' ORDER BY id DESC LIMIT 1").get(loanId);
    audit(req, 'tvre_bot_start', 'loan', loanId, { channel });
    return { bot: botForLoan(loanId), sent, session: !!sess };
  });
}
