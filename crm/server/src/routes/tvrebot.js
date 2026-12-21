// Ajustes → Asistente TVRE: texts with review status, settings, simulator; and the assistant's controls in Conversaciones.
import { db, audit, getSettings } from '../db.js';
import { requireUser } from '../auth.js';
import { brand } from '../brand.js';
import { config } from '../config.js';
import { metaStatus } from '../meta.js';
import {
  TEXTS, requiredIds, textList, approvals, textHash, allApproved, botSettings, botActive, BIZ, bizOn, bizActive, requiredFor, approvedFor, botName, DEFAULT_NAMES, bizOf, rawTrigger, optionsOf, isTestSender, testPhones, botSettings as cfgOf, advance, newState, renderText, opData, loanData, QUESTIONS,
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
  const req = requiredIds(s);
  const count = (st) => list.filter((t) => req.includes(t.id) && t.status === st).length;
  return {
    texts: list, required: req,
    counts: { approved: count('approved'), change: count('change'), review: count('review'), total: req.length },
    business: Object.fromEntries(BIZ.map((k) => {
      const ids = requiredFor(k, s);
      const n = (st) => list.filter((t) => ids.includes(t.id) && t.status === st).length;
      return [k, { on: bizOn(k, s), active: bizActive(k, s), approved: approvedFor(k, s), name: botName(k, s), default_name: DEFAULT_NAMES[k], required: ids, counts: { approved: n('approved'), total: ids.length } }];
    })),
    settings: { on: cfg.on, channels: cfg.channels, keywords: String(s.tvre_bot_keywords ?? '').trim() || cfg.keywords.join(', '), loan_keywords: String(s.tvre_bot_loan_keywords ?? '').trim() || cfg.loanKeywords.join(', '), wait_h: cfg.waitH, reminders: cfg.maxReminders, ask_lang: cfg.askLang, tpl_es: cfg.tplEs, tpl_en: cfg.tplEn, tpl_loan_es: cfg.tplLoanEs, tpl_loan_en: cfg.tplLoanEn, test_phones: String(s.tvre_bot_test_phones || '') },
    all_approved: allApproved(s), active: botActive(s), module: brand(s).modules.realestate, company: brand(s).realestate, company_tvl: brand(s).company,
    stats: db.prepare("SELECT status, COUNT(*) n FROM tvre_bot WHERE created_at >= datetime('now', '-30 days') GROUP BY status").all(),
  };
}

/** Turns off any business whose texts are no longer all approved. */
function offIfPending() {
  for (const k of BIZ) if (bizOn(k) && !approvedFor(k)) put(`tvre_bot_on_${k}`, '0');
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
    offIfPending(); // an edited text needs approval again before that business sends anything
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
    if (status !== 'approved') offIfPending();
    audit(req, 'review', 'tvre_bot_text', id, { status });
    return state();
  });

  app.put('/api/tvre-bot/settings', { preHandler: ADMIN }, async (req, reply) => {
    const b = req.body || {};
    const s0 = getSettings();
    for (const k of BIZ) put(`tvre_bot_on_${k}`, bizOn(k, s0) ? '1' : '0'); // keeps each switch as it is (older installs had one switch)
    for (const k of BIZ) {
      const v = b[`on_${k}`];
      if (v === undefined) continue;
      if (v === true) {
        if (k === 're' && !brand().modules.realestate) return reply.code(400).send({ error: 'El módulo de bienes raíces está apagado (Ajustes → Marca → Módulos)' });
        put(`tvre_bot_on_${k}`, '1');
        if (!approvedFor(k)) { put(`tvre_bot_on_${k}`, '0'); return reply.code(400).send({ error: `Primero aprueben todos los textos del asistente de ${k === 'loan' ? 'préstamos' : 'bienes raíces'}` }); }
      } else put(`tvre_bot_on_${k}`, '0');
      offIfPending(); // turning one on can add the hand-over text to the other
    }
    for (const k of BIZ) if (b[`name_${k}`] !== undefined) put(`tvre_bot_name_${k}`, String(b[`name_${k}`]).replace(/[{}<>]/g, '').trim().slice(0, 40));
    if (Array.isArray(b.channels)) put('tvre_bot_channels', b.channels.filter((c) => CHANNELS.includes(c)).join(','));
    if (b.loan_keywords !== undefined) put('tvre_bot_loan_keywords', String(b.loan_keywords).split(',').map((k) => k.trim()).filter(Boolean).slice(0, 40).join(', ').slice(0, 1000));
    if (b.keywords !== undefined) put('tvre_bot_keywords', String(b.keywords).split(',').map((k) => k.trim()).filter(Boolean).slice(0, 40).join(', ').slice(0, 1000));
    if (b.wait_h !== undefined) put('tvre_bot_wait_h', Math.min(72, Math.max(1, Number(b.wait_h) || 4)));
    if (b.reminders !== undefined) put('tvre_bot_reminders', Math.min(5, Math.max(0, Number(b.reminders) || 0)));
    if (b.ask_lang !== undefined) put('tvre_bot_ask_lang', b.ask_lang ? '1' : '0');
    if (b.test_phones !== undefined) {
      const list = String(b.test_phones).split(',').map((x) => x.trim()).filter(Boolean).slice(0, 5);
      if (list.some((x) => x.replace(/\D/g, '').length < 10)) return reply.code(400).send({ error: 'Números de prueba: escribe cada número completo con código de área, separados por coma' });
      put('tvre_bot_test_phones', list.join(', '));
    }
    for (const k of ['tpl_es', 'tpl_en', 'tpl_loan_es', 'tpl_loan_en']) if (b[k] !== undefined) {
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
    const S = getSettings();
    const re = brand(S).modules.realestate;
    const channel = CHANNELS.includes(b.channel) ? b.channel : 'whatsapp';
    const ctx = { needName: b.needName !== false, needContact: ['messenger', 'instagram'].includes(channel) && b.needContact !== false, askLang: botSettings(S).askLang, sms: channel === 'sms', re, loan: true };
    let st = b.state && typeof b.state === 'object' ? b.state : null;
    let r, trigger = null, input = b.text == null ? null : String(b.text).slice(0, 500);
    if (!st) {
      // 'auto': the client's first message decides, by the keywords, which business answers (as in real life)
      let entry = b.entry;
      if (entry === 'auto') {
        trigger = rawTrigger(input || '');
        if (!trigger) return { state: null, trigger: null, replies: [], events: [], data: [], options: [] };
        entry = trigger;
      }
      const lang = b.lang === 'en' ? 'en' : 'es';
      st = newState(lang, entry === 'loan' || !re ? 'loan' : null);
      if (st.entry === 'loan') st.ops[0].re = re;
      r = advance(st, null, ctx);
    } else r = advance(st, input, ctx);
    const biz = bizOf(r.state);
    return {
      state: r.state, trigger,
      business: biz, name: botName(biz, S), company: biz === 'loan' ? brand(S).company : brand(S).realestate, live: bizActive(biz, S),
      replies: r.out.map((id) => ({ id, text: renderText(id, r.state.lang, S, biz), status: textList(S).find((t) => t.id === id)?.status })),
      options: r.state.q ? optionsOf(r.state.q, r.state.lang) : [],
      events: r.events.map((e) => ({ ...e, ...(e.type === 'answer' ? { question: QUESTIONS[e.q].text } : {}) })),
      data: r.state.ops.map((op) => {
        if (op.kind !== 'loan') return opData(op);
        const d = loanData(op);
        return { préstamo: 'Lead de financiamiento', programa_sugerido: d.program, propósito: d.purpose, ocupación: d.occupancy, puntaje: `${d.score}/100`, ...Object.fromEntries(d.summary.split('\n').filter(Boolean).map((l) => l.split(': '))) };
      }),
    };
  });

  // Panel de pruebas: step-by-step check of a real test from the team's phones
  app.get('/api/tvre-bot/test-check', { preHandler: ADMIN }, async () => {
    const S = getSettings();
    const meta = metaStatus();
    const tw = config.twilio;
    const phones = testPhones(S);
    const last10 = (x) => String(x || '').replace(/\D/g, '').slice(-10);
    const recent = db.prepare("SELECT id, direction, sender, recipient, body, status, error, created_at FROM messages WHERE channel = 'whatsapp' ORDER BY id DESC LIMIT 2000").all();
    const mine = (m) => phones.includes(last10(m.direction === 'in' ? m.sender : m.recipient));
    const lastIn = recent.find((m) => m.direction === 'in' && mine(m)) || null;
    const lastBot = recent.find((m) => m.direction === 'out' && mine(m) && ['tvre-bot', 'tvl-bot'].includes(m.sender)) || null;
    const lastAnyIn = recent.find((m) => m.direction === 'in') || null;
    const sess = db.prepare('SELECT sender, status, handoff_reason, updated_at FROM tvre_bot ORDER BY id DESC').all().find((r) => phones.includes(last10(r.sender))) || null;
    const optout = db.prepare('SELECT phone FROM borrowers WHERE opt_out = 1 AND phone IS NOT NULL').all().some((b) => phones.includes(last10(b.phone)));
    const short = (m) => m && { at: m.created_at, body: String(m.body || '').slice(0, 120), status: m.status, error: m.error || null };
    return {
      connection: {
        meta_cloud: meta.whatsappCloud, meta_webhook: meta.webhook, twilio: !!tw?.whatsappFrom,
        webhook_meta: `${config.publicUrl}/api/webhooks/meta`, webhook_twilio: `${config.publicUrl}/api/webhooks/twilio`,
      },
      channel_on: cfgOf(S).channels.includes('whatsapp'),
      phones: phones.length,
      last_in: short(lastIn), last_bot: short(lastBot), last_any_in: lastAnyIn ? lastAnyIn.created_at : null,
      session: sess && { status: sess.status, reason: sess.handoff_reason, at: sess.updated_at }, optout,
    };
  });

  // Panel de pruebas: forget the test numbers' conversations (and a STOP sent while testing) so they can test again
  app.post('/api/tvre-bot/test-reset', { preHandler: ADMIN }, async (req) => {
    const S = getSettings();
    let n = 0;
    for (const r of db.prepare('SELECT id, sender FROM tvre_bot').all()) if (isTestSender(r.sender, S)) { db.prepare('DELETE FROM tvre_bot WHERE id = ?').run(r.id); n += 1; }
    for (const b of db.prepare('SELECT id, phone FROM borrowers WHERE opt_out = 1 AND phone IS NOT NULL').all()) if (isTestSender(b.phone, S)) db.prepare('UPDATE borrowers SET opt_out = 0 WHERE id = ?').run(b.id);
    audit(req, 'tvre_bot_test_reset', 'settings', null, { n });
    return { n };
  });

  // Conversaciones: assistant status for one conversation, start it, pause or hand over
  app.get('/api/loans/:id/tvre-bot', { preHandler: STAFF }, async (req) => {
    const phone = db.prepare('SELECT b.phone FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(Number(req.params.id))?.phone;
    const test = isTestSender(phone);
    const module = brand().modules.realestate;
    const business = { loan: bizActive('loan') || test, re: bizActive('re') || (test && module) };
    return { bot: botForLoan(Number(req.params.id)), active: business.loan || business.re, test, module, business, names: { loan: botName('loan'), re: botName('re') } };
  });
  app.post('/api/loans/:id/tvre-bot', { preHandler: STAFF }, async (req, reply) => {
    const loanId = Number(req.params.id);
    const action = String(req.body?.action || '');
    if (action === 'stop') { setBotStatus(loanId, 'human'); audit(req, 'tvre_bot_stop', 'loan', loanId); return { bot: botForLoan(loanId) }; }
    if (action !== 'start') return reply.code(400).send({ error: 'Acción inválida' });
    const biz = req.body?.entry === 'loan' || !brand().modules.realestate ? 'loan' : 're';
    const l = db.prepare('SELECT b.phone, b.opt_out FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(loanId);
    if (!l) return reply.code(404).send({ error: 'No existe' });
    if (!bizActive(biz) && !isTestSender(l.phone)) return reply.code(400).send({ error: `El asistente de ${biz === 'loan' ? 'préstamos' : 'bienes raíces'} está apagado (Ajustes → Asistente WhatsApp)` });
    if (l.opt_out) return reply.code(400).send({ error: 'El cliente pidió no recibir mensajes' });
    const channel = CHANNELS.includes(req.body?.channel) ? req.body.channel : 'whatsapp';
    // the conversation's own address on that channel (the last message they sent us there)
    const last = db.prepare("SELECT sender FROM messages WHERE loan_id = ? AND channel = ? AND direction = 'in' ORDER BY id DESC LIMIT 1").get(loanId, channel)?.sender;
    const sender = last || (['whatsapp', 'sms'].includes(channel) ? l.phone : null);
    if (!sender) return reply.code(400).send({ error: 'Este cliente no tiene conversación en ese canal' });
    const sess = await startBot({ loanId, channel, sender, byUser: req.user.id, entry: req.body?.entry === 'loan' ? 'loan' : null });
    const sent = db.prepare("SELECT status, error FROM messages WHERE loan_id = ? AND sender IN ('tvre-bot', 'tvl-bot') ORDER BY id DESC LIMIT 1").get(loanId);
    audit(req, 'tvre_bot_start', 'loan', loanId, { channel });
    return { bot: botForLoan(loanId), sent, session: !!sess };
  });
}
