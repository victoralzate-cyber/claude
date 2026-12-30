import crypto from 'node:crypto';
import { db, audit, getSettings } from '../db.js';
import { STAGES, MILESTONES, PROGRAMS, LEAD_SOURCES } from '../domain.js';
import { storeFile, encryptText, sha256 } from '../crypto.js';
import { createLoan, logActivity } from '../loans.js';
import { sendNotice } from '../notify.js';
import { config } from '../config.js';
import { recordInbound, validTwilioSignature, matchSender } from '../inbox.js';
import { queueAiReply, autoAnalyze } from '../aiagent.js';
import { newLead } from '../meta.js';
import { assignLead, announceLead } from '../pro.js';
import { funnelBySlug, publicFunnel, trackVisit, scoreLead, scoreLabel, enroll, stopEnrollments, isOff } from '../funnels.js';
import { token, checkRef } from '../crypto.js';
import { registerWebinar, joinWebinar, webinarOfPage, getWebinar } from '../webinars.js';
import { landingOff, basePage } from '../site.js';
import { referrerByCode, creditReferral, ensureRefCode, referralUrl } from '../growth.js';
import { portalPlan } from '../creditpath.js';
import { brand } from '../brand.js';
import { recordConsent, consentText } from '../compliance.js';

const ALLOWED_MIME = /^(application\/pdf|image\/(jpeg|png|heic|heif|webp)|application\/(msword|vnd\.openxmlformats-officedocument\.[\w.]+|vnd\.ms-excel)|text\/csv)$/;
const companyInfo = () => {
  const s = getSettings();
  return { name: s.company_name, tagline: s.company_tagline, phone: s.company_phone, email: s.company_email, nmls: s.company_nmls, website: s.company_website, disclaimer: s.disclaimer };
};

export default async function publicRoutes(app) {
  app.get('/api/public/info', async () => ({ company: companyInfo(), programs: Object.fromEntries(Object.entries(PROGRAMS).map(([k, v]) => [k, { name: v.name, group: v.group }])) }));

  // ---------- borrower portal ----------
  const loanByToken = (t) => (/^[\w-]{20,40}$/.test(t) ? db.prepare('SELECT * FROM loans WHERE portal_token = ?').get(t) : null);

  app.get('/api/portal/:token', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req, reply) => {
    const l = loanByToken(req.params.token);
    if (!l) return reply.code(404).send({ error: 'Enlace inválido o expirado' });
    // a visit counts once per 30 minutes (lead heat: "abrió su portal")
    db.prepare("UPDATE loans SET portal_views = portal_views + 1, portal_seen_at = datetime('now') WHERE id = ? AND (portal_seen_at IS NULL OR portal_seen_at < datetime('now','-30 minutes'))").run(l.id);
    const b = db.prepare('SELECT first_name, language FROM borrowers WHERE id = ?').get(l.borrower_id);
    const lo = l.lo_id ? db.prepare('SELECT name, email, phone, nmls, title FROM users WHERE id = ?').get(l.lo_id) : null;
    const realtor = l.realtor_id ? db.prepare('SELECT name, company, phone FROM partners WHERE id = ?').get(l.realtor_id) : null;
    const stage = STAGES.find((s) => s.key === l.stage);
    return {
      company: companyInfo(),
      borrower: b, lo, realtor, realtor_share: l.realtor_id ? (l.realtor_share == null ? null : !!l.realtor_share) : undefined,
      referral: referralUrl(ensureRefCode(l.borrower_id)), referral_reward: getSettings().referral_reward || '',
      loan: {
        number: l.number, program: PROGRAMS[l.program]?.name, purpose: l.purpose, status: l.status,
        stage: stage?.name, stage_en: stage?.en, milestone: stage?.portal ?? 0,
        amount: l.amount, property_address: l.property_address, closing_date: l.closing_date,
      },
      milestones: MILESTONES,
      credit_plan: portalPlan(l.id),
      items: db.prepare("SELECT id, name, description, status, due_date, kind FROM items WHERE loan_id = ? AND borrower_visible = 1 AND status != 'waived' ORDER BY sort, id").all(l.id),
      files: db.prepare("SELECT id, item_id, name, created_at FROM files WHERE loan_id = ? AND uploaded_by = 'borrower' ORDER BY id DESC").all(l.id),
      signatures: db.prepare("SELECT id, title, body, status, signer_name, signed_at FROM signatures WHERE loan_id = ? AND status != 'void' ORDER BY status = 'signed', id").all(l.id),
      messages: db.prepare("SELECT m.id, m.body, m.direction, m.created_at, u.name AS author FROM messages m LEFT JOIN users u ON u.id = m.user_id WHERE m.loan_id = ? AND m.channel = 'portal' ORDER BY m.id DESC LIMIT 200").all(l.id).reverse(),
    };
  });

  // The client decides whether their Realtor may follow the loan's progress (GLBA privacy).
  app.post('/api/portal/:token/share-realtor', { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } }, bodyLimit: 1024 }, async (req, reply) => {
    const l = loanByToken(req.params.token);
    if (!l || !l.realtor_id) return reply.code(404).send({ error: 'Enlace inválido o expirado' });
    const allow = req.body?.allow === true;
    db.prepare('UPDATE loans SET realtor_share = ? WHERE id = ?').run(allow ? 1 : 0, l.id);
    const p = db.prepare('SELECT name FROM partners WHERE id = ?').get(l.realtor_id);
    recordConsent({ borrowerId: l.borrower_id, loanId: l.id, kind: 'realtor_share', granted: allow, text: allow ? `Autorizo que mi Realtor (${p?.name || ''}) vea el avance de mi préstamo, sin datos financieros personales.` : `No autorizo compartir el avance de mi préstamo con mi Realtor (${p?.name || ''}).`, page: 'portal', ip: req.ip, ua: req.headers['user-agent'], actor: 'Cliente (portal)' });
    logActivity(l.id, 'portal', allow ? `🤝 El cliente autorizó compartir el avance con su Realtor (${p?.name || ''}).` : `🔒 El cliente NO autorizó compartir el avance con su Realtor (${p?.name || ''}).`, { actor: 'Portal del cliente' });
    return { ok: true, realtor_share: allow };
  });

  app.post('/api/portal/:token/messages', { config: { rateLimit: { max: 20, timeWindow: '10 minutes' } }, bodyLimit: 16 * 1024 }, async (req, reply) => {
    const l = loanByToken(req.params.token);
    if (!l) return reply.code(404).send({ error: 'Enlace inválido o expirado' });
    const body = String(req.body?.body || '').trim();
    if (!body) return reply.code(400).send({ error: 'Escribe un mensaje' });
    if (body.length > 2000) return reply.code(400).send({ error: 'El mensaje es demasiado largo (máx. 2000 caracteres)' });
    const b = db.prepare('SELECT first_name, last_name FROM borrowers WHERE id = ?').get(l.borrower_id);
    const id = recordInbound({ channel: 'portal', sender: `${b.first_name} ${b.last_name}`.trim(), body, loanId: l.id });
    if (getSettings().inbox_notify_lo !== '0' && l.lo_id) {
      const lo = db.prepare('SELECT email FROM users WHERE id = ?').get(l.lo_id);
      sendNotice('email', lo?.email, `Nuevo mensaje de ${b.first_name} (${l.number})`, `${b.first_name} ${b.last_name} te escribió desde el portal:\n\n${body}\n\nResponder: ${config.publicUrl}/inbox?loan=${l.id}`);
    }
    return { ok: true, id };
  });

  // Twilio inbound SMS / WhatsApp. Configure in Twilio: "A message comes in" → POST {PUBLIC_URL}/api/webhooks/twilio
  app.post('/api/webhooks/twilio', { config: { rateLimit: { max: 120, timeWindow: '1 minute' } }, bodyLimit: 64 * 1024 }, async (req, reply) => {
    const params = req.body && typeof req.body === 'object' ? req.body : {};
    const url = `${config.publicUrl}${req.url}`;
    if (!validTwilioSignature(url, params, req.headers['x-twilio-signature'])) return reply.code(403).send({ error: 'Firma inválida' });
    const from = String(params.From || '');
    const whatsapp = from.startsWith('whatsapp:');
    let body = String(params.Body || '');
    const media = Number(params.NumMedia || 0);
    if (media > 0) body += `${body ? '\n\n' : ''}📎 El cliente envió ${media} archivo(s) por ${whatsapp ? 'WhatsApp' : 'MMS'}. Pídele que lo suba a su portal para guardarlo cifrado.`;
    const sender = from.replace(/^whatsapp:/, '');
    const id = recordInbound({ channel: whatsapp ? 'whatsapp' : 'sms', sender, body, extId: params.MessageSid ? 'tw:' + params.MessageSid : null });
    if (id && whatsapp && getSettings().social_autolead !== '0' && !db.prepare('SELECT loan_id FROM messages WHERE id = ?').get(id).loan_id) {
      const name = String(params.ProfileName || 'WhatsApp').slice(0, 80);
      const [first, ...rest] = name.split(' ');
      const loanId = newLead({ first, last: rest.join(' '), phone: sender, source: 'WhatsApp', actor: 'WhatsApp', note: 'Nuevo lead que escribió por WhatsApp' }).loanId;
      db.prepare('UPDATE messages SET loan_id = ? WHERE loan_id IS NULL AND sender = ?').run(loanId, sender);
    }
    if (id) { const m = db.prepare('SELECT loan_id FROM messages WHERE id = ?').get(id); queueAiReply(m?.loan_id, whatsapp ? 'whatsapp' : 'sms', sender); }
    if (id && getSettings().inbox_notify_lo !== '0') {
      const m = db.prepare('SELECT m.loan_id, l.number, l.lo_id, b.first_name FROM messages m LEFT JOIN loans l ON l.id = m.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id WHERE m.id = ?').get(id);
      const lo = m?.lo_id ? db.prepare('SELECT email FROM users WHERE id = ?').get(m.lo_id) : null;
      if (lo?.email) sendNotice('email', lo.email, `Nuevo ${whatsapp ? 'WhatsApp' : 'SMS'} de ${m.first_name} (${m.number})`, `${body}\n\nResponder: ${config.publicUrl}/inbox?loan=${m.loan_id}`);
    }
    reply.type('text/xml').send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
  });

  app.post('/api/portal/:token/sign/:id', { config: { rateLimit: { max: 20, timeWindow: '10 minutes' } }, bodyLimit: 600 * 1024 }, async (req, reply) => {
    const l = loanByToken(req.params.token);
    if (!l) return reply.code(404).send({ error: 'Enlace inválido o expirado' });
    const sg = db.prepare('SELECT * FROM signatures WHERE id = ? AND loan_id = ?').get(req.params.id, l.id);
    if (!sg) return reply.code(404).send({ error: 'Documento no encontrado' });
    if (sg.status !== 'pending') return reply.code(400).send({ error: 'Este documento ya no está pendiente de firma' });
    const { name, signature, consent } = req.body || {};
    if (!consent) return reply.code(400).send({ error: 'Debes aceptar firmar electrónicamente' });
    if (!name || String(name).trim().length < 3) return reply.code(400).send({ error: 'Escribe tu nombre completo' });
    if (typeof signature !== 'string' || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(signature) || signature.length > 500 * 1024 || signature.length < 1500)
      return reply.code(400).send({ error: 'Dibuja tu firma en el recuadro' });
    if (sha256(sg.title + '\n' + sg.body) !== sg.doc_hash) return reply.code(409).send({ error: 'El documento fue modificado. Pide uno nuevo.' });
    db.prepare("UPDATE signatures SET status = 'signed', signer_name = ?, signature = ?, signed_at = datetime('now'), ip = ?, user_agent = ? WHERE id = ?")
      .run(String(name).trim().slice(0, 120), encryptText(signature), req.ip, String(req.headers['user-agent'] || '').slice(0, 300), sg.id);
    logActivity(l.id, 'portal', `Firmó electrónicamente: ${sg.title}`, { actor: 'Portal del cliente' });
    audit({ ip: req.ip, actor: 'borrower-portal' }, 'sign', 'signature', sg.id, { loan: l.id });
    return { ok: true };
  });

  app.post('/api/portal/:token/upload', { config: { rateLimit: { max: 30, timeWindow: '10 minutes' } } }, async (req, reply) => {
    const l = loanByToken(req.params.token);
    if (!l) return reply.code(404).send({ error: 'Enlace inválido' });
    if (l.status === 'closed') return reply.code(400).send({ error: 'Este préstamo ya está cerrado.' });
    const b = db.prepare('SELECT first_name, last_name FROM borrowers WHERE id = ?').get(l.borrower_id);
    let itemId = null; const saved = [];
    for await (const part of req.parts()) {
      if (part.type === 'field' && part.fieldname === 'item_id') {
        const it = db.prepare('SELECT id FROM items WHERE id = ? AND loan_id = ? AND borrower_visible = 1').get(Number(part.value), l.id);
        itemId = it?.id ?? null;
      }
      if (part.type === 'file') {
        if (!ALLOWED_MIME.test(part.mimetype)) { await part.toBuffer(); return reply.code(400).send({ error: 'Tipo de archivo no permitido. Usa PDF, foto o documento.' }); }
        const buf = await part.toBuffer();
        const key = storeFile(buf);
        saved.push(db.prepare('INSERT INTO files (loan_id, item_id, name, mime, size, storage_key, uploaded_by, uploader_name) VALUES (?,?,?,?,?,?,?,?)')
          .run(l.id, itemId, part.filename.slice(0, 200), part.mimetype, buf.length, key, 'borrower', `${b.first_name} ${b.last_name}`.trim()).lastInsertRowid);
        if (itemId) db.prepare("UPDATE items SET status = 'received', updated_at = datetime('now') WHERE id = ? AND status IN ('needed','rejected')").run(itemId);
        logActivity(l.id, 'portal', `El cliente subió: ${part.filename}`, { actor: 'Portal del cliente' });
      }
    }
    autoAnalyze(saved);
    if (saved.length) {
      db.prepare('INSERT INTO tasks (loan_id, title, due_date, assigned_to, automated) VALUES (?,?,date(\'now\'),?,1)')
        .run(l.id, `Revisar ${saved.length} documento(s) subido(s) por el cliente`, l.processor_id || l.lo_id);
      audit({ ip: req.ip, actor: 'borrower-portal' }, 'portal_upload', 'loan', l.id, { files: saved });
    }
    return { ok: true, count: saved.length };
  });

  // ---------- partner (Realtor) portal: status only, no sensitive data ----------
  app.get('/api/partner/:token', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req, reply) => {
    const t = req.params.token;
    const p = /^[\w-]{20,40}$/.test(t) ? db.prepare('SELECT id, name, company, type FROM partners WHERE portal_token = ?').get(t) : null;
    if (!p) return reply.code(404).send({ error: 'Enlace inválido' });
    const loans = db.prepare(`SELECT l.id, l.number, l.stage, l.status, l.program, l.property_address, l.closing_date, l.contract_date, l.updated_at,
        l.appraisal_due, l.contingency_date, l.amount, l.purchase_price,
        b.first_name, substr(b.last_name,1,1) AS last_initial, u.name AS lo_name, u.phone AS lo_phone
      FROM loans l JOIN borrowers b ON b.id = l.borrower_id LEFT JOIN users u ON u.id = l.lo_id
      WHERE ((l.realtor_id = ? AND l.realtor_share = 1) OR l.title_partner_id = ?) AND (l.status IN ('active','on_hold') OR (l.status = 'closed' AND l.funded_date >= date('now','-120 days')))
      ORDER BY l.status, l.closing_date`).all(p.id, p.id);
    // Totals and the full history of deals closed together (first name and initial only, no financial details of the client).
    const hist = db.prepare(`SELECT l.funded_date, l.purchase_price, l.amount, l.program, b.first_name, substr(b.last_name,1,1) AS li FROM loans l JOIN borrowers b ON b.id = l.borrower_id
      WHERE ((l.realtor_id = ? AND l.realtor_share = 1) OR l.title_partner_id = ?) AND l.status = 'closed' ORDER BY l.funded_date DESC LIMIT 100`).all(p.id, p.id);
    const y = new Date().getFullYear().toString();
    const ytd = hist.filter((h) => h.funded_date?.startsWith(y));
    const referred = db.prepare("SELECT COUNT(*) n FROM loans WHERE realtor_id = ? AND created_at >= date('now','start of year')").get(p.id).n;
    const pending = db.prepare(`SELECT i.name, i.due_date, b.first_name, substr(b.last_name,1,1) AS li FROM items i JOIN loans l ON l.id = i.loan_id JOIN borrowers b ON b.id = l.borrower_id
      WHERE i.status IN ('needed','rejected') AND ((i.owner = 'realtor' AND l.realtor_id = ? AND l.realtor_share = 1) OR (i.owner = 'title' AND l.title_partner_id = ?)) AND l.status IN ('active','on_hold')`).all(p.id, p.id);
    // Clients who have not yet authorized sharing their loan with this Realtor are only counted, never shown.
    const awaiting = db.prepare("SELECT COUNT(*) n FROM loans WHERE realtor_id = ? AND COALESCE(realtor_share, 0) = 0 AND status IN ('active','on_hold')").get(p.id).n;
    return {
      awaiting_auth: awaiting,
      stats: { active: loans.filter((l) => l.status !== 'closed').length, closed_ytd: ytd.length, volume_ytd: ytd.reduce((a, h) => a + (h.purchase_price || h.amount || 0), 0), referred_ytd: referred, closed_all: hist.length },
      history: hist.map((h) => ({ client: `${h.first_name} ${h.li ? h.li + '.' : ''}`.trim(), funded_date: h.funded_date, price: h.purchase_price || null, program: PROGRAMS[h.program]?.name })),
      pending: pending.map((x) => ({ client: `${x.first_name} ${x.li ? x.li + '.' : ''}`.trim(), name: x.name, due_date: x.due_date })),
      company: companyInfo(), partner: p, milestones: MILESTONES,
      loans: loans.map((l) => {
        const s = STAGES.find((x) => x.key === l.stage);
        return { number: l.number, client: `${l.first_name} ${l.last_initial ? l.last_initial + '.' : ''}`.trim(), stage: s?.name, milestone: s?.portal ?? 0,
          status: l.status, program: PROGRAMS[l.program]?.name, property_address: l.property_address, closing_date: l.closing_date, appraisal_due: l.appraisal_due, contingency_date: l.contingency_date, updated_at: l.updated_at, lo_name: l.lo_name, lo_phone: l.lo_phone };
      }),
    };
  });

  // ---------- funnel landing pages ----------
  app.get('/api/public/funnel/:slug', async (req, reply) => {
    const f = publicFunnel(req.params.slug);
    return f ? { ...f, company: companyInfo() } : reply.code(404).send({ error: 'No encontrado' });
  });
  app.post('/api/public/funnel/:slug/visit', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (req) => { trackVisit(req.params.slug); return { ok: true }; });

  app.post('/api/public/partner', { config: { rateLimit: { max: 5, timeWindow: '10 minutes' } }, bodyLimit: 16 * 1024 }, async (req, reply) => {
    const d = req.body || {};
    if (d.website) return { ok: true };
    if (isOff('funnels_off', 'realtors')) return reply.code(404).send({ error: 'Esta página no está disponible.' });
    const clip = (v, n = 120) => String(v || '').trim().slice(0, n);
    const name = clip(d.name, 100), email = clip(d.email), phone = clip(d.phone, 25).replace(/[^\d+()\- ]/g, '');
    if (!name || (!email && !phone)) return reply.code(400).send({ error: 'Nombre y email o teléfono son obligatorios.' });
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return reply.code(400).send({ error: 'Email inválido.' });
    if (!d.consent) return reply.code(400).send({ error: 'Debes aceptar ser contactado.' });
    const notes = ['Embudo Realtors', d.market && `Mercado: ${clip(d.market)}`, d.volume && `Cierres al año: ${clip(d.volume, 30)}`, d.language && `Idioma de sus clientes: ${clip(d.language, 40)}`, d.message && `Mensaje: ${clip(d.message, 800)}`].filter(Boolean).join(' · ');
    const lo = db.prepare("SELECT id FROM users WHERE active = 1 AND role IN ('lo','admin') ORDER BY role = 'lo' DESC, id LIMIT 1").get();
    db.transaction(() => {
      db.prepare("INSERT INTO partners (type, name, company, email, phone, license, notes, portal_token) VALUES ('realtor',?,?,?,?,?,?,?)")
        .run(name, clip(d.company) || null, email || null, phone || null, clip(d.license, 40) || null, notes, token(18));
      const t = db.prepare('INSERT INTO tasks (title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,?,?,1)');
      const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
      t.run(`🤝 Llamar a ${name} (Realtor nuevo del embudo) hoy`, notes, day(0), 'high', lo?.id ?? null);
      t.run(`Enviar a ${name} el kit de aliado: link de pre-aprobación, portal y programas`, null, day(1), 'normal', lo?.id ?? null);
      t.run(`Invitar a ${name} a café / almuerzo y proponer taller para compradores`, null, day(7), 'normal', lo?.id ?? null);
    })();
    audit({ ip: req.ip, actor: 'partner-form' }, 'partner_signup', 'partner', null);
    const s = getSettings();
    if (s.company_email) sendNotice('email', s.company_email, `Nuevo Realtor interesado: ${name}`, `${name}${d.company ? ' (' + clip(d.company) + ')' : ''} quiere trabajar contigo.\n${phone ? 'Tel: ' + phone + '\n' : ''}${email ? 'Email: ' + email + '\n' : ''}${notes}`);
    return { ok: true };
  });

  // ---------- website forms (/web) ----------
  // The site's own form fields (nombre, telefono, objetivo…) mapped to a CRM lead, or to a partner for Realtors.
  const WEB_GOALS = [
    [/realtor/i, { partner: true }],
    [/fix/i, { program: 'fixflip', occupancy: 'investment' }],
    [/dscr|renta corta|renta larga/i, { program: 'dscr', occupancy: 'investment' }],
    [/multifamily/i, { program: 'multifamily', occupancy: 'investment' }],
    [/construcci/i, { program: 'construction', occupancy: 'investment' }],
    [/heloc|equity/i, { program: 'refi', purpose: 'refi', occupancy: 'investment' }],
    [/extranjero/i, { program: 'foreign_national', occupancy: 'investment' }], [/aún no sé|aun no se/i, { program: 'dscr', occupancy: 'investment' }],
    [/refinanc/i, { program: 'refi', purpose: 'refi' }],
    [/self-employed|1099/i, { program: 'bankstatement', employment: 'Self-employed / negocio propio' }],
    [/cr[eé]dito/i, { program: 'fha', sequence: 'credito' }],
    [/dúplex|duplex|dpa|ayuda/i, { program: 'fha' }],
    [/primera casa|comprar/i, { program: 'fha', first_time: 'Sí' }],
  ];
  const WEB_KNOWN = new Set(['nombre', 'first_name', 'last_name', 'telefono', 'email', 'objetivo', 'plazo', 'idioma', 'consentimiento_tcpa', 'consentimiento_fecha', 'consent', 'consent_text', 'origen', 'pagina', 'brokerage', 'estado', 'website', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content']);
  const PLAZO = { 'Próximos 30 días': 'Lo antes posible', '1-3 meses': '1–3 meses', '0-3 meses': '1–3 meses', '3-6 meses': '3–6 meses', '6-12 meses': 'Solo explorando', 'Más de 1 año': 'Solo explorando' };
  // Landing funnels: first-time buyers (test and webinar) and investors / business owners (diagnosis, landing, masterclass).
  const INVEST_PAGE = /^web-(inversion-|masterclass)/;
  const landingGoal = (page, goal, perfil) => {
    if (/^web-(test-compradores|webinar-compradores)/.test(page)) return { program: 'fha', first_time: 'Sí' };
    if (!INVEST_PAGE.test(page)) return null;
    if (/comercial|local u oficina/i.test(goal)) return { program: 'commercial', occupancy: 'investment' };
    if (/^Empresario:/i.test(goal) && /ganancias/i.test(goal)) return { program: 'dscr', occupancy: 'investment' };
    if (/^Empresario:/i.test(goal) || (/^Webinar/i.test(goal) && /empresario/i.test(perfil))) return { program: 'bankstatement', employment: 'Self-employed / negocio propio' };
    if (/rentar|explorando|^Webinar/i.test(goal)) return { program: 'dscr', occupancy: 'investment' };
    return null;
  };
  app.post('/api/public/web-lead', { config: { rateLimit: { max: 6, timeWindow: '10 minutes' } }, bodyLimit: 16 * 1024 }, async (req, reply) => {
    const d = req.body || {};
    if (d.website) return { ok: true };
    const page = /^web-[a-z-]{2,30}$/.test(d.origen || '') ? d.origen : 'web-inicio';
    if (landingOff(page.slice(4))) return reply.code(404).send({ error: 'Esta página no está disponible.' });
    const goal = String(d.objetivo || '').slice(0, 120);
    const base = 'web-' + basePage(page.slice(4)); // copies of a landing map like the original
    const invest = INVEST_PAGE.test(base);
    const map = landingGoal(base, goal, String(d.perfil || '')) || (WEB_GOALS.find(([re]) => re.test(goal)) || [null, invest ? { program: 'dscr', occupancy: 'investment' } : { program: 'conventional' }])[1];
    const full = String(d.nombre || '').trim().replace(/\s+/g, ' ').slice(0, 120);
    const [first, ...rest] = full.split(' ');
    const consent = d.consentimiento_tcpa === 'si' || d.consent === true;
    const utm = Object.fromEntries(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].filter((k) => d[k]).map((k) => [k, String(d[k]).slice(0, 80)]));
    if (map.partner || page === 'web-realtors') {
      const email = String(d.email || '').trim().slice(0, 120), phone = String(d.telefono || '').replace(/[^\d+]/g, '').slice(0, 20);
      if (!full || (!email && !phone)) return reply.code(400).send({ error: 'Nombre y teléfono o email son obligatorios.' });
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return reply.code(400).send({ error: 'Email inválido.' });
      if (!consent) return reply.code(400).send({ error: 'Debes aceptar ser contactado.' });
      const lo = db.prepare("SELECT id FROM users WHERE active = 1 AND role IN ('lo','admin') ORDER BY role = 'lo' DESC, id LIMIT 1").get();
      const digits = (x) => String(x || '').replace(/\D/g, '').slice(-10);
      let p = (email && db.prepare('SELECT id, name FROM partners WHERE lower(email) = lower(?)').get(email))
        || (phone && db.prepare('SELECT id, name, phone FROM partners WHERE phone IS NOT NULL').all().find((x) => digits(x.phone) === digits(phone)));
      const notes = ['Embudo Realtors · página web', goal && `Objetivo: ${goal}`, d.estado && `Estado: ${String(d.estado).slice(0, 40)}`, utm.utm_source && `Origen: ${utm.utm_source}`].filter(Boolean).join(' · ');
      db.transaction(() => {
        if (!p) {
          const id = db.prepare("INSERT INTO partners (type, name, company, email, phone, notes, portal_token) VALUES ('realtor',?,?,?,?,?,?)")
            .run(full, String(d.brokerage || '').slice(0, 120) || null, email || null, phone || null, notes, token(18)).lastInsertRowid;
          p = { id, name: full, isNew: true };
        }
        const t = db.prepare('INSERT INTO tasks (title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,?,?,1)');
        const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
        const clientCase = /cliente|deal|preaprobaci/i.test(goal);
        t.run(clientCase ? `🤝 ${full} (Realtor) trae un cliente: ${goal.replace(/^Realtor:\s*/i, '')}. Llamar hoy` : `🤝 Llamar a ${full} (Realtor de la página web) hoy`, notes, day(0), 'high', lo?.id ?? null);
        if (p.isNew) {
          t.run(`Enviar a ${full} el kit de aliado: link de pre-aprobación, portal y programas`, null, day(1), 'normal', lo?.id ?? null);
          t.run(`Invitar a ${full} a café / almuerzo y proponer taller para compradores`, null, day(7), 'normal', lo?.id ?? null);
        }
      })();
      audit({ ip: req.ip, actor: 'web-form' }, 'partner_signup', 'partner', p.id);
      return { ok: true, partner: true };
    }
    const r = createPublicLead({
      first_name: first, last_name: rest.join(' '), email: d.email, phone: d.telefono, consent,
      language: d.idioma === 'en' ? 'en' : 'es', funnel: page, goal_text: goal, page: d.pagina,
      program: map.program, purpose: map.purpose || 'purchase', occupancy: map.occupancy || 'primary',
      employment: map.employment || (d.tipo_ingreso ? String(d.tipo_ingreso).slice(0, 60) : undefined), first_time: map.first_time, timeline: PLAZO[d.plazo] || d.plazo || undefined, ...utm,
      credit_range: (String(d.credito || '').match(/\d{3}/) || [])[0] || (d.credito ? String(d.credito).slice(0, 40) : undefined), consent_text: d.consent_text,
      message: Object.entries(d).filter(([k, v]) => !WEB_KNOWN.has(k) && v != null && v !== '' && typeof v !== 'object').slice(0, 14)
        .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${String(v).slice(0, 120)}`).join('\n') || undefined,
    }, req.ip, { ua: req.headers['user-agent'] });
    if (r.code) return reply.code(r.code).send({ error: r.error });
    if (map.sequence && r.id && !r.existing) { stopEnrollments(r.id, 'pidió ayuda con su crédito', (x) => x.key === 'nuevo_lead'); enroll(r.id, map.sequence); }
    const webinar = webinarOfPage(page.slice(4));
    const wt = webinar && r.id && getWebinar(webinar).pages.registro === page.slice(4)
      ? registerWebinar(webinar, r.id, { firstName: first, consent, lang: d.idioma, question: d.pregunta }) : null;
    return { ok: true, ref: r.id ? bookingRef(r.id) : undefined, ...(wt ? { wt } : {}) };
  });

  // ---------- webinars: the "sala" gets the Zoom link with the registrant's personal link ----------
  app.post('/api/public/webinar/join', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } }, bodyLimit: 1024 }, async (req) => joinWebinar(String(req.body?.webinar || ''), String(req.body?.t || '')));

  // ---------- website: clicks on call / WhatsApp / booking / tools ----------
  const EVENT_TYPES = new Set(['call', 'whatsapp', 'email', 'booking', 'apply', 'calculator', 'program', 'guide', 'alert', 'review', 'chat', 'popup_view', 'popup_click', 'popup_close', 'popup_lead']);
  app.post('/api/public/web-event', { config: { rateLimit: { max: 40, timeWindow: '1 minute' } }, bodyLimit: 1024 }, async (req) => {
    const page = String(req.body?.page || ''); const type = String(req.body?.type || '');
    if (/^web-[a-z-]{2,30}$/.test(page) && EVENT_TYPES.has(type)) {
      db.prepare("INSERT INTO site_events (page, type, day, n) VALUES (?, ?, date('now'), 1) ON CONFLICT(page, type, day) DO UPDATE SET n = n + 1").run(page, type);
    }
    return { ok: true };
  });

  // ---------- appointments (Calendly or Google Calendar) ----------
  app.get('/api/public/booking', async () => {
    const s = getSettings(); const url = (s.site_booking_url || '').trim();
    return { provider: bookingProvider(url), url, phone: s.site_phone || s.company_phone || '', whatsapp: s.site_whatsapp || s.site_phone || s.company_phone || '' };
  });
  app.post('/api/public/booked', { config: { rateLimit: { max: 5, timeWindow: '10 minutes' } }, bodyLimit: 4096 }, async (req, reply) => {
    const id = checkBookingRef(req.body?.ref);
    if (!id) return reply.code(400).send({ error: 'Referencia inválida' });
    const loan = db.prepare("SELECT l.id, l.lo_id, b.first_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?").get(id);
    if (!loan) return reply.code(404).send({ error: 'No encontrado' });
    if (db.prepare("SELECT 1 FROM activities WHERE loan_id = ? AND body LIKE '📅 Agendó%' AND created_at >= datetime('now','-1 hour')").get(id)) return { ok: true };
    const provider = req.body?.provider === 'google' ? 'Google Calendar' : 'Calendly';
    const confirmed = req.body?.provider !== 'google';
    logActivity(id, 'portal', `📅 Agendó una cita por ${provider}${confirmed ? '' : ' (lo indicó el cliente)'}. Revisa la fecha y hora en tu ${provider}.`, { actor: 'Agenda web' });
    db.prepare("INSERT INTO tasks (loan_id, title, due_date, priority, assigned_to, automated) VALUES (?,?,date('now'),'high',?,1)")
      .run(id, `📅 ${loan.first_name} agendó cita (${provider}): confirmar y preparar la llamada`, loan.lo_id ?? null);
    stopEnrollments(id, 'agendó una cita', (x) => x.key === 'nuevo_lead');
    return { ok: true };
  });

  // ---------- public lead / pre-qualification form ----------
  app.post('/api/public/lead', { config: { rateLimit: { max: 5, timeWindow: '10 minutes' } } }, async (req, reply) => {
    const r = createPublicLead(req.body || {}, req.ip, { ua: req.headers['user-agent'] });
    return r.code ? reply.code(r.code).send({ error: r.error }) : { ok: true, portal: r.portal, existing: r.existing, ref: r.id ? bookingRef(r.id) : undefined };
  });
}

/** Creates a lead from any public form (funnels, /apply, the website). Returns {code, error} when invalid. */
// Opaque reference the booking page uses to tie an appointment to the lead it just created.
export const bookingRef = (id) => (id ? `${id}.${crypto.createHmac('sha256', config.key).update('book:' + id).digest('base64url').slice(0, 22)}` : undefined);
function checkBookingRef(ref) {
  const m = /^(\d{1,9})\.([\w-]{22})$/.exec(String(ref || ''));
  if (!m) return null;
  const want = bookingRef(Number(m[1])).split('.')[1];
  return crypto.timingSafeEqual(Buffer.from(want), Buffer.from(m[2])) ? Number(m[1]) : null;
}
export const bookingProvider = (url) => (/^https:\/\/([\w-]+\.)?calendly\.com\//i.test(url) ? 'calendly' : /^https:\/\/(calendar\.google\.com|calendar\.app\.google)\//i.test(url) ? 'google' : url ? 'link' : '');

// Lead sources owned by the CRM itself (besides the /f/ funnels): the website, guides, rate alerts, referrals, chat.
const OWN_FUNNEL = /^(apply|alerta-tasa|referido|chat-web|newsletter|analizador|open-house|(web|guia|herramienta)-[a-z-]{2,30}|home-[a-z0-9-]{2,60})$/;
const OWN_FUNNEL_LABEL = (f) => (/^home-/.test(f || '') ? `Homes (${f.slice(5)})` : /^herramienta-/.test(f || '') ? `la página "${f.slice(12)}"` : /^guia-/.test(f || '') ? `la guía "${f.slice(5)}"` : { 'alerta-tasa': 'la alerta de tasa', analizador: 'el analizador de inversión', 'open-house': 'un Open House', referido: 'un link de referido', 'chat-web': 'el chat de la web', newsletter: 'el newsletter' }[f]);

const consentFrom = (d) => (typeof d.consent_text === 'string' && d.consent_text.trim().length > 20 ? d.consent_text.trim() : `${consentText()} (texto estándar del formulario)`);

/** `trusted` carries values set by our own code (never by the form): realtorId for open houses, ua (browser). */
export function createPublicLead(d, ip, trusted = {}) {
  if (d.website) return { ok: true }; // honeypot: bots fill hidden field
  const first = String(d.first_name || '').trim().slice(0, 80), last = String(d.last_name || '').trim().slice(0, 80);
  const email = String(d.email || '').trim().slice(0, 120), phone = String(d.phone || '').replace(/[^\d+]/g, '').slice(0, 20);
  if (!first || (!email && !phone)) return { code: 400, error: 'Nombre y email o teléfono son obligatorios.' };
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { code: 400, error: 'Email inválido.' };
  if (!d.consent) return { code: 400, error: 'Debes aceptar ser contactado.' };
  const again = matchSender({ phone, email });
  const recent = again?.loanId && db.prepare("SELECT id, portal_token FROM loans WHERE id = ? AND status = 'active' AND created_at >= datetime('now', '-30 days')").get(again.loanId);
  if (recent) {
    logActivity(recent.id, 'portal', `El cliente volvió a escribir desde ${d.funnel ? `"${d.funnel}"` : 'la web'}${d.goal_text ? `\nObjetivo: ${String(d.goal_text).slice(0, 200)}` : ''}${d.message ? `\n${String(d.message).slice(0, 1000)}` : ''}`, { actor: 'Formulario web' });
    const lo = db.prepare('SELECT lo_id FROM loans WHERE id = ?').get(recent.id);
    db.prepare("INSERT INTO tasks (loan_id, title, due_date, priority, assigned_to, automated) VALUES (?,?,date('now'),'high',?,1)").run(recent.id, `🔁 ${first} volvió a llenar el formulario: llamar hoy`, lo?.lo_id ?? null);
    const bid = db.prepare('SELECT borrower_id FROM loans WHERE id = ?').get(recent.id)?.borrower_id;
    recordConsent({ borrowerId: bid, loanId: recent.id, text: consentFrom(d), page: d.page || d.funnel, ip, ua: trusted.ua, actor: 'Formulario web' });
    // Never hand out an existing client's portal link to whoever typed their phone or email.
    return { ok: true, existing: true, id: recent.id };
  }
  const program = PROGRAMS[d.program] ? d.program : 'conventional';
  const funnel = funnelBySlug(d.funnel) && !funnelBySlug(d.funnel).partner ? funnelBySlug(d.funnel) : null;
  const utm = Object.fromEntries(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].filter((k) => d[k]).map((k) => [k, String(d[k]).slice(0, 80)]));
  const score = scoreLead({ ...d, phone, email });
  const referrer = d.ref ? referrerByCode(String(d.ref)) : null;
  const realtorId = trusted.realtorId || (d.rp ? checkRef('rp', d.rp) : null);
  const realtor = realtorId ? db.prepare('SELECT id, name FROM partners WHERE id = ?').get(realtorId) : null;
  const source = referrer ? 'Referido de cliente' : realtor ? 'Realtor' : LEAD_SOURCES.includes(d.source) ? d.source : 'Web / Formulario';
  const lo = { id: assignLead({ program, language: d.language === 'en' ? 'en' : 'es' }) };
  const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
  const id = db.transaction(() => {
    const bid = db.prepare('INSERT INTO borrowers (first_name, last_name, email, phone, language, source, entity_name, state, owner_id, sms_consent) VALUES (?,?,?,?,?,?,?,?,?,1)')
      .run(first, last, email || null, phone || null, d.language === 'en' ? 'en' : 'es', source, d.entity_name || null, d.state || null, lo?.id ?? null).lastInsertRowid;
    const loanId = createLoan({
      borrower_id: bid, program, purpose: d.purpose === 'refi' ? 'refi' : 'purchase', occupancy: ['primary', 'investment', 'second'].includes(d.occupancy) ? d.occupancy : 'primary',
      purchase_price: num(d.price), down_payment: num(d.down_payment), amount: num(d.price) && num(d.down_payment) != null ? num(d.price) - num(d.down_payment) : num(d.amount),
      credit_score: num(d.credit_score), monthly_income: num(d.monthly_income), property_state: d.state || null, source, lo_id: lo?.id ?? null,
      priority: scoreLabel(score) === 'hot' ? 'high' : 'normal', realtor_id: realtor?.id,
    }, null);
    db.prepare('UPDATE loans SET funnel = ?, lead_score = ?, utm = ? WHERE id = ?').run(funnel?.slug || (OWN_FUNNEL.test(d.funnel || '') ? d.funnel : null), score, Object.keys(utm).length ? JSON.stringify(utm) : null, loanId);
    if (scoreLabel(score) === 'hot') db.prepare("UPDATE tasks SET title = ?, priority = 'high' WHERE loan_id = ? AND automated = 1 AND title LIKE 'Contactar al lead%'").run(`🔥 Lead caliente (${score}/100): llamar en menos de 5 minutos`, loanId);
    if (referrer) creditReferral(loanId, referrer.id);
    if (realtor) db.prepare('UPDATE borrowers SET referred_by_partner_id = ? WHERE id = ?').run(realtor.id, bid);
    if (funnel?.sequence) { stopEnrollments(loanId, `embudo ${funnel.name}`, (x) => x.key === 'nuevo_lead'); enroll(loanId, funnel.sequence); }
    const answers = [
      d.timeline && `Plazo para comprar: ${d.timeline}`, d.first_time && `Comprador primerizo: ${d.first_time}`,
      d.employment && `Tipo de ingreso: ${d.employment}`, d.credit_range && `Crédito aprox.: ${d.credit_range}`,
      d.goal_text && `Objetivo: ${d.goal_text}`, d.page && `Página: ${String(d.page).slice(0, 200)}`,
      d.has_realtor && `¿Tiene Realtor?: ${d.has_realtor}`, d.message && `Mensaje: ${String(d.message).slice(0, 1000)}`,
    ].filter(Boolean).join('\n');
    const label = { hot: '🔥 Caliente', warm: 'Tibio', cold: 'Frío' }[scoreLabel(score)];
    logActivity(loanId, 'portal', `Nuevo lead desde ${funnel ? `el embudo "${funnel.name}"` : /^web-/.test(d.funnel || '') ? `la página web (${d.funnel.slice(4)})` : OWN_FUNNEL_LABEL(d.funnel) || 'el formulario web'}${realtor ? ` · Flyer / link de ${realtor.name}` : ''} · Puntaje ${score}/100 (${label})${utm.utm_source ? ` · Origen: ${utm.utm_source}${utm.utm_campaign ? ' / ' + utm.utm_campaign : ''}` : ''}\n${answers}`, { actor: funnel ? 'Embudo' : 'Formulario web' });
    return loanId;
  })();
  audit({ ip, actor: 'lead-form' }, 'lead_created', 'loan', id);
  const bid = db.prepare('SELECT borrower_id FROM loans WHERE id = ?').get(id)?.borrower_id;
  recordConsent({ borrowerId: bid, loanId: id, text: consentFrom(d), page: d.page || d.funnel, ip, ua: trusted.ua, actor: 'Formulario web' });
  if (d.realtor_share === true || d.realtor_share === 'si') {
    db.prepare('UPDATE loans SET realtor_share = 1 WHERE id = ?').run(id);
    recordConsent({ borrowerId: bid, loanId: id, kind: 'realtor_share', text: 'Autorizo compartir el avance de mi préstamo con mi Realtor.', page: d.page || d.funnel, ip, ua: trusted.ua, actor: 'Formulario web' });
  }
  announceLead(id);
  // Tell the Realtor a lead came from their flyer/link: first name and initial only (the same they see in their portal).
  if (realtor && getSettings().notify_realtor_leads !== '0') {
    const p = db.prepare('SELECT name, email, portal_token FROM partners WHERE id = ?').get(realtor.id);
    const oh = d.funnel === 'open-house';
    if (p?.email) sendNotice('email', p.email, `Nuevo cliente desde tu ${oh ? 'Open House' : 'flyer'}: ${first} ${last ? last[0] + '.' : ''}`.trim(),
      `Hola ${p.name.split(' ')[0]},\n\n${first} ${last ? last[0] + '.' : ''} acaba de ${oh ? `registrarse en tu Open House (${String(d.goal_text || '').replace(/^Open House: /, '')})` : 'pre-calificarse con tu flyer o tu link'}. ${brand().short} ya lo está contactando y lo verás en tu portal de aliados${p.portal_token ? `:\n${config.publicUrl}/r/${p.portal_token}` : '.'}\n\n¡Gracias por la confianza!\n${getSettings().company_name}`);
  }
  const l = db.prepare('SELECT portal_token FROM loans WHERE id = ?').get(id);
  return { ok: true, portal: `/p/${l.portal_token}`, id };
}
