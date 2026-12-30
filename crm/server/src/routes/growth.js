import QRCode from 'qrcode';
import { recordConsent } from '../compliance.js';
import { db, audit, getSettings } from '../db.js';
import { requireUser } from '../auth.js';
import { config } from '../config.js';
import { checkRef, signRef } from '../crypto.js';
import { logActivity } from '../loans.js';
import { enroll, stopEnrollments, isOff, setOff } from '../funnels.js';
import { invalidateSite } from '../site.js';
import { recordUnsubscribe } from '../campaigns.js';
import { createPublicLead, bookingRef } from './public.js';
import { checklistKeys, docText, DOC_PACKAGES } from '../doclib.js';
import {
  GUIDES, GUIDE_CATEGORIES, GUIDE_DISCLAIMER, guideBySlug, refiOpportunities, rateWatchers, addRateWatch, ensureRefCode, referralUrl, referrerByCode, topReferrers,
  publishedReviews, upcomingCelebrations, runGrowthDaily,
} from '../growth.js';

const STAFF = requireUser();
const MANAGERS = requireUser(['admin', 'lo']);
const ADMIN = requireUser(['admin']);
const clip = (v, n = 120) => String(v ?? '').trim().slice(0, n);
const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
const GROWTH_KEYS = ['flyer_apr', 'notify_realtor_leads', 'newsletter_reminder', 'market_rate_30y', 'refi_threshold', 'refi_alerts_auto', 'referral_reward', 'celebrations_enabled', 'celebration_channels', 'site_reviews', 'review_url'];
const company = () => { const s = getSettings(); return { name: s.company_name, phone: s.company_phone, nmls: s.company_nmls, website: s.company_website, disclaimer: s.disclaimer }; };
const splitName = (n) => { const [first, ...rest] = clip(n, 120).replace(/\s+/g, ' ').split(' '); return { first_name: first, last_name: rest.join(' ') }; };

export default async function growthRoutes(app) {
  // ============ public ============
  app.get('/api/public/guides', async () => ({ company: company(), categories: GUIDE_CATEGORIES, guides: GUIDES.filter((g) => !isOff('guides_off', g.slug)).map((g) => ({ slug: g.slug, icon: g.icon, cat: g.cat, es: { title: g.es.title, subtitle: g.es.subtitle }, en: { title: g.en.title, subtitle: g.en.subtitle } })) }));
  app.get('/api/public/guides/:slug', async (req, reply) => {
    const g = guideBySlug(req.params.slug);
    if (!g || isOff('guides_off', g.slug)) return reply.code(404).send({ error: 'Guía no encontrada' });
    // Before the form: title and section headings only (the content is the reward).
    const teaser = (l) => ({ title: g[l].title, subtitle: g[l].subtitle, headings: g[l].sections.map((x) => x.h) });
    return { slug: g.slug, icon: g.icon, es: teaser('es'), en: teaser('en'), company: company() };
  });
  app.post('/api/public/guides/:slug', { config: { rateLimit: { max: 6, timeWindow: '10 minutes' } }, bodyLimit: 16 * 1024 }, async (req, reply) => {
    const g = guideBySlug(req.params.slug);
    if (!g || isOff('guides_off', g.slug)) return reply.code(404).send({ error: 'Guía no encontrada' });
    const d = req.body || {};
    const r = createPublicLead({
      ...splitName(d.name), email: d.email, phone: d.phone, consent: d.consent, language: d.lang === 'en' ? 'en' : 'es', website: d.website,
      funnel: `guia-${g.slug}`, goal_text: `Descargó la guía: ${g.es.title}`, program: g.program, purpose: g.purpose, occupancy: g.occupancy, employment: g.employment, first_time: g.first_time,
      utm_source: d.utm_source, utm_medium: d.utm_medium, utm_campaign: d.utm_campaign, page: d.from,
    }, req.ip);
    if (r.code) return reply.code(r.code).send({ error: r.error });
    if (r.id && !r.existing && g.sequence) { stopEnrollments(r.id, `descargó la guía ${g.slug}`, (x) => x.key === 'nuevo_lead' && g.sequence !== 'nuevo_lead'); enroll(r.id, g.sequence); }
    return { ok: true, guide: { slug: g.slug, icon: g.icon, es: g.es, en: g.en }, disclaimer: GUIDE_DISCLAIMER, ref: r.id ? bookingRef(r.id) : undefined };
  });

  app.post('/api/public/rate-alert', { config: { rateLimit: { max: 5, timeWindow: '10 minutes' } }, bodyLimit: 16 * 1024 }, async (req, reply) => {
    const d = req.body || {};
    const rate = num(d.current_rate), target = num(d.target_rate), balance = num(d.balance);
    if (rate != null && (rate < 1 || rate > 20)) return reply.code(400).send({ error: 'Escribe tu tasa actual, por ejemplo 7.25' });
    if (target != null && (target < 1 || target > 20)) return reply.code(400).send({ error: 'La tasa deseada no es válida' });
    const r = createPublicLead({
      ...splitName(d.name), email: d.email, phone: d.phone, consent: d.consent, language: d.lang === 'en' ? 'en' : 'es', website: d.website,
      funnel: 'alerta-tasa', purpose: 'refi', program: 'refi', amount: balance, state: clip(d.state, 2).toUpperCase() || undefined,
      goal_text: `Alerta de tasa: paga ${rate ?? '—'}%, quiere ${target ?? '—'}%${balance ? `, saldo aprox. $${balance.toLocaleString('en-US')}` : ''}`,
      utm_source: d.utm_source, utm_medium: d.utm_medium, utm_campaign: d.utm_campaign, page: d.from,
    }, req.ip);
    if (r.code) return reply.code(r.code).send({ error: r.error });
    if (r.id) addRateWatch(r.id, { name: clip(d.name), email: clip(d.email), phone: clip(d.phone, 20), current_rate: rate, balance, target_rate: target });
    return { ok: true, ref: r.id ? bookingRef(r.id) : undefined };
  });

  // ---------- client tools (/herramientas): one entry point for the 8 calculators and pages ----------
  // What each tool sets on the new lead. The numbers come from the client's own inputs; the summary is shown to the LO.
  const TOOLS = {
    documentos: { label: 'Checklist de documentos', purpose: 'purchase' },
    'rentar-o-comprar': { label: '¿Rentar o comprar?', purpose: 'purchase', first_time: 'Sí' },
    'ayudas-inicial': { label: 'Ayudas para el pago inicial', purpose: 'purchase', first_time: 'Sí', program: 'fha' },
    equity: { label: 'Equity de tu casa', purpose: 'refi', program: 'refi' },
    credito: { label: 'Calculadora de crédito', purpose: 'purchase' },
    'costos-cierre': { label: 'Costos de cierre', purpose: 'purchase' },
    'self-employed': { label: 'Self-employed (bank statements)', purpose: 'purchase', program: 'bankstatement', employment: 'Self-employed' },
    tarjeta: { label: 'Tarjeta digital', purpose: 'purchase' },
  };
  const TOOL_PROGRAMS = ['conventional', 'fha', 'va', 'usda', 'refi', 'heloc', 'bankstatement', 'p1099', 'itin', 'dscr'];
  app.get('/api/public/tools', async () => ({ company: company(), rate: (() => { const m = Number(getSettings().market_rate_30y); return m > 0 ? m : 6.75; })() }));
  app.post('/api/public/tool/:key', { config: { rateLimit: { max: 6, timeWindow: '10 minutes' } }, bodyLimit: 16 * 1024 }, async (req, reply) => {
    const t = TOOLS[req.params.key];
    if (!t) return reply.code(404).send({ error: 'Página no encontrada' });
    const d = req.body || {};
    const program = TOOL_PROGRAMS.includes(d.program) ? d.program : t.program;
    const r = createPublicLead({
      ...splitName(d.name), email: d.email, phone: d.phone, consent: d.consent, consent_text: d.consent_text, language: d.lang === 'en' ? 'en' : 'es', website: d.website,
      funnel: `herramienta-${req.params.key}`, purpose: d.purpose === 'refi' ? 'refi' : t.purpose, program, employment: t.employment || clip(d.employment, 40) || undefined,
      first_time: t.first_time || clip(d.first_time, 10) || undefined, state: clip(d.state, 2).toUpperCase() || undefined,
      price: num(d.price), down_payment: num(d.down_payment), amount: num(d.amount), monthly_income: num(d.monthly_income), credit_score: num(d.credit_score),
      goal_text: `${t.label}: ${clip(d.summary, 600) || 'pidió que lo contacten'}`, message: clip(d.message, 600) || undefined,
      utm_source: d.utm_source, utm_medium: d.utm_medium, utm_campaign: d.utm_campaign, page: clip(d.from, 120) || `/${req.params.key}`,
    }, req.ip, { ua: clip(req.headers['user-agent'], 200) });
    if (r.code) return reply.code(r.code).send({ error: r.error });
    return { ok: true, ref: r.id ? bookingRef(r.id) : undefined };
  });
  // Document checklist from the same library the loan file uses (no lead needed to see it).
  const CHECK_TYPES = { w2: 'conventional', fha: 'fha', va: 'va', self: 'bankstatement', p1099: 'p1099', itin: 'itin', investor: 'dscr', refi: 'refi' };
  const CHECK_EXTRAS = ['gift', 'renter', 'deposits', 'newjob', 'retired', 'rental', 'selling', 'divorce', 'llc'];
  app.get('/api/public/checklist', async (req) => {
    const type = CHECK_TYPES[req.query.type] ? req.query.type : 'w2';
    const extras = String(req.query.extras || '').split(',').filter((x) => CHECK_EXTRAS.includes(x));
    const keys = [...checklistKeys(CHECK_TYPES[type], type === 'refi' ? 'refi' : 'purchase')];
    for (const x of extras) for (const k of DOC_PACKAGES.find((p) => p.key === x)?.docs || []) if (!keys.includes(k)) keys.push(k);
    const list = (lang) => keys.map((k) => docText(k, lang)).filter(Boolean);
    return { type, extras, es: list('es'), en: list('en'), packages: DOC_PACKAGES.filter((p) => CHECK_EXTRAS.includes(p.key)).map((p) => ({ key: p.key, name: p.name })) };
  });

  app.get('/api/public/ref/:code', async (req, reply) => {
    const b = referrerByCode(req.params.code);
    return b ? { referrer: b.first_name, company: company() } : reply.code(404).send({ error: 'Enlace no válido' });
  });
  // The referred friend fills this in themselves, so the consent is theirs.
  app.post('/api/public/ref/:code', { config: { rateLimit: { max: 5, timeWindow: '10 minutes' } }, bodyLimit: 16 * 1024 }, async (req, reply) => {
    const b = referrerByCode(req.params.code);
    if (!b) return reply.code(404).send({ error: 'Enlace no válido' });
    const d = req.body || {};
    const goals = { comprar: { program: 'fha', goal: 'Comprar casa' }, refinanciar: { program: 'refi', purpose: 'refi', goal: 'Refinanciar' }, invertir: { program: 'dscr', occupancy: 'investment', goal: 'Invertir' } };
    const g = goals[d.goal] || goals.comprar;
    const r = createPublicLead({ ...splitName(d.name), email: d.email, phone: d.phone, consent: d.consent, language: d.lang === 'en' ? 'en' : 'es', website: d.website,
      funnel: 'referido', ref: req.params.code, program: g.program, purpose: g.purpose, occupancy: g.occupancy, goal_text: `${g.goal} · referido por ${b.first_name}` }, req.ip);
    if (r.code) return reply.code(r.code).send({ error: r.error });
    return { ok: true, ref: r.id ? bookingRef(r.id) : undefined };
  });

  // A client recommends someone from their portal. The friend has NOT consented, so no automated
  // message is ever sent to them: the LO gets a task to reach out personally.
  app.post('/api/portal/:token/referral', { config: { rateLimit: { max: 5, timeWindow: '10 minutes' } }, bodyLimit: 8 * 1024 }, async (req, reply) => {
    const t = req.params.token;
    const l = /^[\w-]{20,40}$/.test(t) ? db.prepare('SELECT l.id, l.lo_id, b.first_name, b.last_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.portal_token = ?').get(t) : null;
    if (!l) return reply.code(404).send({ error: 'Enlace inválido' });
    const d = req.body || {};
    const name = clip(d.name, 100), phone = clip(d.phone, 25).replace(/[^\d+()\- ]/g, ''), email = clip(d.email);
    if (!name || (!phone && !email)) return reply.code(400).send({ error: 'Escribe el nombre y el teléfono o email de tu referido.' });
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return reply.code(400).send({ error: 'Email inválido.' });
    const notes = [`Referido por ${l.first_name} ${l.last_name}`.trim(), phone && `Tel: ${phone}`, email && `Email: ${email}`, d.note && `Nota: ${clip(d.note, 500)}`,
      '⚠️ Sin consentimiento propio: no agregar a mensajes automáticos hasta que la persona acepte ser contactada.'].filter(Boolean).join('\n');
    db.prepare("INSERT INTO tasks (loan_id, title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,date('now'),'high',?,1)")
      .run(l.id, `🎁 ${l.first_name} te refirió a ${name}: llamar personalmente`, notes, l.lo_id);
    logActivity(l.id, 'portal', `🎁 Refirió a ${name} desde su portal`, { actor: 'Portal del cliente' });
    return { ok: true };
  });

  app.get('/api/public/reviews', async () => {
    const s = getSettings();
    return { reviews: s.site_reviews === '0' ? [] : publishedReviews(), review_url: s.review_url || '' };
  });

  // CAN-SPAM unsubscribe. GET shows a confirmation button (link scanners must not unsubscribe people);
  // POST does it (also the one-click List-Unsubscribe-Post from Gmail / Outlook).
  const unsubTarget = (q) => {
    const kind = q.k === 'p' ? 'p' : 'b';
    const id = checkRef('unsub-' + kind, q.t);
    return id ? { kind, id } : null;
  };
  const page = (title, text, form = '') => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{margin:0;font-family:Montserrat,Segoe UI,Arial,sans-serif;background:#f5f5f9;color:#03002e;display:grid;place-items:center;min-height:100vh}main{background:#fff;max-width:440px;margin:16px;padding:32px;border-radius:14px;box-shadow:0 8px 30px #03002e14;text-align:center}h1{font-size:20px}p{color:#55546b;line-height:1.55}button{background:#03002e;color:#fff;border:0;border-radius:9px;padding:12px 22px;font-weight:700;font-size:15px;cursor:pointer}</style></head>
<body><main><img src="/brand/logo.png" alt="" width="140" style="background:#03002e;padding:12px 18px;border-radius:10px"><h1>${title}</h1><p>${text}</p>${form}</main></body></html>`;
  app.get('/api/public/unsubscribe', async (req, reply) => {
    const t = unsubTarget(req.query || {});
    if (!t) return reply.code(400).type('text/html').send(page('Enlace no válido', 'Este enlace no es válido o está incompleto.'));
    return reply.type('text/html').send(page('Cancelar suscripción', `¿Quieres dejar de recibir correos informativos de ${getSettings().company_name}? Seguirás recibiendo los mensajes sobre un préstamo en proceso.`,
      `<form method="post"><input type="hidden" name="k" value="${t.kind}"><input type="hidden" name="t" value="${String(req.query.t).replace(/[^\w.-]/g, '')}"><input type="hidden" name="r" value="${String(req.query.r || '').replace(/[^\w-]/g, '').slice(0, 40)}"><button type="submit">Sí, cancelar mi suscripción</button></form>`));
  });
  app.post('/api/public/unsubscribe', { config: { rateLimit: { max: 20, timeWindow: '10 minutes' } }, bodyLimit: 4096 }, async (req, reply) => {
    const t = unsubTarget({ ...(req.query || {}), ...(req.body || {}) });
    if (!t) return reply.code(400).type('text/html').send(page('Enlace no válido', 'Este enlace no es válido o está incompleto.'));
    db.prepare(`UPDATE ${t.kind === 'p' ? 'partners' : 'borrowers'} SET opt_out = 1 WHERE id = ?`).run(t.id);
    if (t.kind !== 'p') recordConsent({ borrowerId: t.id, granted: false, kind: 'email', text: 'Se dio de baja de los correos (enlace de baja).', ip: req.ip, ua: req.headers['user-agent'], actor: 'Cliente' });
    const r = String(req.body?.r || req.query?.r || '');
    if (r) recordUnsubscribe(r, t.kind, t.id);
    if (t.kind === 'b') {
      for (const { id } of db.prepare('SELECT id FROM loans WHERE borrower_id = ?').all(t.id)) {
        stopEnrollments(id, 'canceló la suscripción');
        logActivity(id, 'note', 'Canceló la suscripción a correos (opt-out)', { actor: 'Newsletter' });
      }
    }
    audit({ ip: req.ip, actor: 'unsubscribe' }, 'opt_out', t.kind === 'p' ? 'partner' : 'borrower', t.id);
    return reply.type('text/html').send(page('Listo ✅', 'Ya no recibirás más correos informativos. Si fue un error, escríbenos y te volvemos a agregar.'));
  });

  // ============ CRM ============
  app.get('/api/growth', { preHandler: STAFF }, async () => {
    const s = getSettings();
    const guideLeads = Object.fromEntries(db.prepare("SELECT funnel, COUNT(*) n, SUM(status = 'closed') closed FROM loans WHERE funnel LIKE 'guia-%' GROUP BY funnel").all().map((r) => [r.funnel.slice(5), r]));
    const ownLeads = (f) => db.prepare("SELECT COUNT(*) n, SUM(created_at >= datetime('now','-30 days')) n30, SUM(status = 'closed') closed FROM loans WHERE funnel = ?").get(f);
    return {
      settings: Object.fromEntries(GROWTH_KEYS.map((k) => [k, s[k] ?? ''])),
      refi: refiOpportunities(),
      watchers: rateWatchers(),
      alertLeads: ownLeads('alerta-tasa'),
      referrals: { top: topReferrers(), leads: ownLeads('referido'), total: db.prepare('SELECT COUNT(*) n FROM borrowers WHERE referred_by_borrower_id IS NOT NULL').get().n },
      guideCategories: GUIDE_CATEGORIES, guides: GUIDES.map((g) => ({ slug: g.slug, icon: g.icon, cat: g.cat, active: !isOff('guides_off', g.slug), title: g.es.title, subtitle: g.es.subtitle, url: `${config.publicUrl}/guia/${g.slug}`, leads: guideLeads[g.slug]?.n || 0, closed: guideLeads[g.slug]?.closed || 0 })),
      reviews: db.prepare('SELECT * FROM reviews ORDER BY sort, id DESC').all(),
      celebrations: upcomingCelebrations(30),
      links: { alert: `${config.publicUrl}/alerta-tasa`, guides: `${config.publicUrl}/guia` },
    };
  });
  app.put('/api/guides/:slug/active', { preHandler: MANAGERS }, async (req, reply) => {
    if (!guideBySlug(req.params.slug)) return reply.code(404).send({ error: 'No existe' });
    setOff('guides_off', req.params.slug, !!req.body?.active);
    audit(req, 'update', 'guide', null, { slug: req.params.slug, active: !!req.body?.active });
    return { ok: true };
  });
  app.put('/api/growth/settings', { preHandler: MANAGERS }, async (req, reply) => {
    const d = req.body || {};
    for (const k of ['market_rate_30y', 'refi_threshold', 'flyer_apr']) if (d[k] != null && d[k] !== '' && !(Number(d[k]) > 0 && Number(d[k]) < 20)) return reply.code(400).send({ error: 'Escribe la tasa como número, por ejemplo 6.5' });
    if (d.review_url && !/^https:\/\//.test(d.review_url)) return reply.code(400).send({ error: 'El link de reseñas debe empezar con https://' });
    const up = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    for (const k of GROWTH_KEYS) if (d[k] !== undefined) up.run(k, clip(d[k], 400));
    if (d.site_reviews !== undefined || d.review_url !== undefined) invalidateSite();
    audit(req, 'update', 'growth_settings', null, Object.keys(d));
    return { ok: true };
  });
  app.post('/api/growth/run', { preHandler: MANAGERS }, async () => runGrowthDaily({ force: true }));
  app.delete('/api/rate-watch/:id', { preHandler: STAFF }, async (req) => { db.prepare('UPDATE rate_watch SET active = 0 WHERE id = ?').run(req.params.id); return { ok: true }; });

  app.get('/api/borrowers/:id/referral', { preHandler: STAFF }, async (req, reply) => {
    const code = ensureRefCode(Number(req.params.id));
    if (!code) return reply.code(404).send({ error: 'No encontrado' });
    const referred = db.prepare(`SELECT b.id, b.first_name, b.last_name, (SELECT l.id FROM loans l WHERE l.borrower_id = b.id ORDER BY l.id DESC LIMIT 1) AS loan_id,
      (SELECT l.status FROM loans l WHERE l.borrower_id = b.id ORDER BY l.id DESC LIMIT 1) AS status FROM borrowers b WHERE b.referred_by_borrower_id = ?`).all(req.params.id);
    return { code, url: referralUrl(code), referred };
  });

  // reviews (shown on the website)
  const reviewFields = (d) => ({ name: clip(d.name, 80), city: clip(d.city, 60) || null, rating: Math.min(5, Math.max(1, Number(d.rating) || 5)), body: clip(d.body, 1200), lang: d.lang === 'en' ? 'en' : 'es', source: clip(d.source, 40) || 'Google', published: d.published === false || d.published === 0 ? 0 : 1, sort: Number(d.sort) || 0 });
  app.post('/api/reviews', { preHandler: MANAGERS }, async (req, reply) => {
    const f = reviewFields(req.body || {});
    if (!f.name || f.body.length < 10) return reply.code(400).send({ error: 'Escribe el nombre y la reseña.' });
    const id = db.prepare('INSERT INTO reviews (name, city, rating, body, lang, source, published, sort) VALUES (@name, @city, @rating, @body, @lang, @source, @published, @sort)').run(f).lastInsertRowid;
    invalidateSite(); audit(req, 'create', 'review', id);
    return { ok: true, id };
  });
  app.put('/api/reviews/:id', { preHandler: MANAGERS }, async (req, reply) => {
    const f = reviewFields(req.body || {});
    if (!f.name || f.body.length < 10) return reply.code(400).send({ error: 'Escribe el nombre y la reseña.' });
    db.prepare('UPDATE reviews SET name = @name, city = @city, rating = @rating, body = @body, lang = @lang, source = @source, published = @published, sort = @sort WHERE id = @id').run({ ...f, id: Number(req.params.id) });
    invalidateSite();
    return { ok: true };
  });
  app.delete('/api/reviews/:id', { preHandler: MANAGERS }, async (req) => { db.prepare('DELETE FROM reviews WHERE id = ?').run(req.params.id); invalidateSite(); audit(req, 'delete', 'review', req.params.id); return { ok: true }; });

  // Rate/APR the flyers use for the payment example. Set by the LO; a Realtor can never change them.
  const flyerRate = () => { const s = getSettings(); const rate = Number(s.market_rate_30y), apr = Number(s.flyer_apr); return rate > 0 && apr >= rate ? { rate, apr } : null; };
  const flyerFor = async (p, to, lo) => {
    const dest = ['apply', 'calculadora'].includes(to) ? to : 'apply';
    const url = `${config.publicUrl}/${dest}?rp=${signRef('rp', p.id)}&from=flyer`;
    const qr = await QRCode.toDataURL(url, { margin: 1, width: 520, color: { dark: '#03002e', light: '#ffffff' } });
    return { partner: { id: p.id, name: p.name, company: p.company, phone: p.phone, email: p.email, license: p.license }, url, qr, lo, company: company(), rate: flyerRate(), notify: getSettings().notify_realtor_leads !== '0' };
  };
  // The Realtor builds their own flyer from their portal link (no login): same attribution, LO's rate/APR only.
  app.get('/api/partner/:token/flyer', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req, reply) => {
    const t = req.params.token;
    const p = /^[\w-]{20,40}$/.test(t) ? db.prepare('SELECT id, name, company, phone, email, license, type FROM partners WHERE portal_token = ?').get(t) : null;
    if (!p) return reply.code(404).send({ error: 'Enlace inválido' });
    const lo = db.prepare("SELECT name, phone, email, nmls, title FROM users WHERE active = 1 AND role IN ('lo','admin') ORDER BY role = 'lo' DESC, id LIMIT 1").get();
    return flyerFor(p, req.query.to, lo);
  });
  app.post('/api/partner/:token/flyer', { config: { rateLimit: { max: 20, timeWindow: '10 minutes' } }, bodyLimit: 2048 }, async (req, reply) => {
    const t = req.params.token;
    const p = /^[\w-]{20,40}$/.test(t) ? db.prepare('SELECT id, name FROM partners WHERE portal_token = ?').get(t) : null;
    if (!p) return reply.code(404).send({ error: 'Enlace inválido' });
    db.prepare("INSERT INTO site_events (page, type, day, n) VALUES ('flyer-realtor', 'flyer', date('now'), 1) ON CONFLICT(page, type, day) DO UPDATE SET n = n + 1").run();
    audit({ ip: req.ip, actor: 'partner-portal' }, 'flyer_print', 'partner', p.id, { address: clip(req.body?.address, 160) });
    return { ok: true };
  });

  // co-branded flyer for a Realtor: the QR/link carries a signed reference so leads are attributed to them.
  app.get('/api/partners/:id/flyer', { preHandler: STAFF }, async (req, reply) => {
    const p = db.prepare('SELECT id, name, company, phone, email, license FROM partners WHERE id = ?').get(req.params.id);
    if (!p) return reply.code(404).send({ error: 'No encontrado' });
    const lo = db.prepare('SELECT name, phone, email, nmls, title FROM users WHERE id = ?').get(req.user.id);
    return { ...(await flyerFor(p, req.query.to, lo)), portal: !!db.prepare('SELECT portal_token FROM partners WHERE id = ?').get(p.id)?.portal_token };
  });
}
