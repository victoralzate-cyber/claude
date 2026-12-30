// Homes: public catalog and property funnels (/web/homes) + their editor in the website panel (Panel de la web → Homes).
import fs from 'node:fs';
import QRCode from 'qrcode';
import { config } from '../config.js';
import path from 'node:path';
import { db, audit, getSettings } from '../db.js';
import { requirePanel } from '../panelauth.js';
import { brand } from '../brand.js';
import { sniffImage, saveImage, removeImage, imageOverride, invalidateSite, SITE_DIR, sitePopup } from '../site.js';
import { riskyText } from '../compliance.js';
import { createPublicLead, bookingRef } from './public.js';
import {
  STEPS, HOME_STATUS, HOME_TYPES, STRATEGIES, EMPTY_HOME, normHome, homeById, homeBySlug, allHomes, freeSlug, slugify,
  homesPage, HOMES_PAGE_DEFAULT, HOME_EXAMPLES, homesSections, HOMES_SECTIONS_DEFAULT, FACT_GROUPS, CONDITIONS, withExampleFacts, setHomesOrigin, countStep, homeStats, renderCatalog, renderHome, renderStep, ALERT_HOME,
} from '../homes.js';

const EDITORS = requirePanel();
const by = (req) => req.panelUser?.name || req.user?.name || 'Panel';
const setSetting = (k, v) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, v);
const PLAZO = { ya: 'Lo antes posible', '1-3': '1 a 3 meses', '3-6': '3 a 6 meses', explorando: 'Solo explorando' };
const GOAL = { vivir: 'Para vivir en ella', renta: 'Para rentarla', flip: 'Para remodelar y vender' };
const extOf = (mime) => (mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg');
const photoInUse = (name, exceptId) => db.prepare("SELECT 1 FROM homes WHERE id != ? AND data LIKE ?").get(exceptId, `%"${name}"%`);
const regReturn = (text) => {
  const risk = riskyText(text);
  return risk ? `El texto ${risk}. En publicidad de hipotecas, una tasa, un pago mensual o un monto de inicial obliga a mostrar el APR y los términos completos (Reg Z). Quita la cifra o revísalo con compliance.` : null;
};

/** The site's public address: PUBLIC_URL when set to a real domain, else the address the visitor used. */
export const originOf = (req) => (config.publicUrl && !/localhost|127\.0\.0\.1/.test(config.publicUrl) ? config.publicUrl
  : `${String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0]}://${req.headers['x-forwarded-host'] || req.headers.host}`);

export function homesWebRoutes(app, send) {
  app.addHook('onRequest', async (req) => { if (req.url.startsWith('/web/homes')) setHomesOrigin(originOf(req)); });
  const off = () => !brand().modules.web || !homesPage().on;
  app.get('/web/homes', async (req, reply) => (off() ? reply.redirect('/web') : send(renderCatalog(), reply)));
  app.get('/web/homes/:slug', async (req, reply) => {
    const h = homeBySlug(req.params.slug);
    if (off() || !h || !h.active) return reply.redirect('/web/homes');
    return send(renderHome(h), reply);
  });
  app.get('/web/homes/:slug/:step', async (req, reply) => {
    const { slug, step } = req.params;
    if (!['precalifica', 'plan', 'cita'].includes(step)) return reply.redirect(`/web/homes/${encodeURIComponent(slug)}`);
    const h = slug === 'avisame' ? (homesPage().alert_box ? ALERT_HOME : null) : homeBySlug(slug);
    if (off() || !h || !h.active) return reply.redirect('/web/homes');
    return send(renderStep(h, step), reply);
  });
}

/**
 * Example properties with real photos ("Precio a consultar", no address). With publish, they go live and the
 * catalog is switched on, so the menu shows "Homes" at once; the team then edits or deletes them.
 */
export function loadHomeExamples(who, { publish = false } = {}) {
  const dir = path.join(SITE_DIR, 'assets/homes-demo');
  let made = 0;
  for (const e of HOME_EXAMPLES) {
    const id = db.prepare('INSERT INTO homes (slug, status, active, sort, data, created_by_name) VALUES (?,?,?,?,?,?)')
      .run(freeSlug(e.data.title.es), 'available', 0, made, JSON.stringify(normHome(e.data)), who).lastInsertRowid;
    const photos = [];
    e.photos.forEach((f, i) => {
      const file = path.join(dir, f + '.jpg'); if (!fs.existsSync(file)) return;
      const name = `home-${id}-${Date.now().toString(36)}${i}.jpg`;
      saveImage(name, fs.readFileSync(file), 'image/jpeg', who); photos.push(name);
    });
    const full = normHome({ ...e.data, photos });
    db.prepare('UPDATE homes SET data = ?, active = ? WHERE id = ?').run(JSON.stringify(withExampleFacts(full) || full), publish && photos.length ? 1 : 0, id);
    made++;
  }
  const page = homesPage();
  let hero = page.hero;
  if (!hero && fs.existsSync(path.join(dir, 'colonial-despues.jpg'))) {
    const name = `homes-hero-${Date.now().toString(36)}.jpg`;
    saveImage(name, fs.readFileSync(path.join(dir, 'colonial-despues.jpg')), 'image/jpeg', who);
    hero = `/web/assets/img/${name}`;
  }
  setSetting('homes_page', JSON.stringify({ ...page, hero, on: publish ? true : page.on }));
  invalidateSite();
  return made;
}

/** First start with Homes: publish the examples once, only when there are no properties yet (HOMES_DEMO=0 skips it). */
export function seedHomesOnce() {
  if (process.env.HOMES_DEMO === '0' || getSettings().homes_demo_seeded) return;
  setSetting('homes_demo_seeded', new Date().toISOString());
  try {
    if (db.prepare('SELECT COUNT(*) n FROM homes WHERE active = 1').get().n) return; // the team already publishes its own
    const titles = new Set(HOME_EXAMPLES.map((e) => e.data.title.es));
    const rows = db.prepare('SELECT id, data FROM homes').all();
    if (!rows.length) { loadHomeExamples('Ejemplo', { publish: true }); return; }
    // examples loaded earlier from the panel (hidden): publish them
    const ex = rows.filter((r) => { const d = JSON.parse(r.data || '{}'); return titles.has(d.title?.es) && d.photos?.length; });
    if (!ex.length) return;
    const up = db.prepare('UPDATE homes SET active = 1 WHERE id = ?'); ex.forEach((r) => up.run(r.id));
    setSetting('homes_page', JSON.stringify({ ...homesPage(), on: true }));
    invalidateSite();
  } catch (e) { console.error('homes examples:', e.message); }
}

/** Once: examples published before facts existed get the illustrative facts (only empty fields are filled). */
export function fillExampleFactsOnce() {
  if (getSettings().homes_examples_facts) return;
  setSetting('homes_examples_facts', new Date().toISOString());
  try {
    const up = db.prepare("UPDATE homes SET data = ?, updated_at = datetime('now') WHERE id = ?");
    for (const r of db.prepare('SELECT id, data FROM homes').all()) { const d = withExampleFacts(JSON.parse(r.data || '{}')); if (d) up.run(JSON.stringify(d), r.id); }
    invalidateSite();
  } catch (e) { console.error('homes example facts:', e.message); }
}

export default async function homesRoutes(app) {
  seedHomesOnce();
  fillExampleFactsOnce();
  // ---------- public: step visits and the pre-qualification form ----------
  app.post('/api/public/homes/:slug/visit', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } }, bodyLimit: 512 }, async (req) => {
    const h = homeBySlug(req.params.slug);
    if (h?.active) countStep(h.id, String(req.body?.step || ''));
    return { ok: true };
  });
  app.post('/api/public/homes/:slug/lead', { config: { rateLimit: { max: 6, timeWindow: '10 minutes' } }, bodyLimit: 8 * 1024 }, async (req, reply) => {
    const d = req.body || {};
    if (d.website) return { ok: true };
    const alert = req.params.slug === 'avisame';
    const h = alert ? ALERT_HOME : homeBySlug(req.params.slug);
    if (!homesPage().on || !h || !h.active) return reply.code(404).send({ error: 'Esta propiedad ya no está disponible.' });
    const goal = GOAL[d.objetivo] ? d.objetivo : 'vivir';
    const invest = goal !== 'vivir';
    const self = /independiente|1099/i.test(String(d.ingreso || ''));
    const program = goal === 'renta' ? 'dscr' : goal === 'flip' ? 'fixflip' : self ? (/1099/.test(d.ingreso) ? 'p1099' : 'bankstatement') : d.primera ? 'fha' : 'conventional';
    const full = String(d.nombre || '').trim().replace(/\s+/g, ' ').slice(0, 120);
    const [first, ...rest] = full.split(' ');
    const x = h.data;
    const where = [x.street, x.city, x.state, x.zip].filter(Boolean).join(', ');
    const money = (n) => (n == null ? '' : '$' + Math.round(n).toLocaleString('en-US'));
    const utm = Object.fromEntries(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].filter((k) => d[k]).map((k) => [k, String(d[k]).slice(0, 80)]));
    const r = createPublicLead({
      first_name: first, last_name: rest.join(' '), email: d.email, phone: d.telefono, consent: d.consent === true || d.consent === 'si',
      language: d.idioma === 'en' ? 'en' : 'es', funnel: `home-${h.slug}`, page: `/web/homes/${h.slug}`, consent_text: d.consent_text,
      goal_text: alert ? `Homes · quiere aviso de propiedades (${GOAL[goal].toLowerCase()})` : `Homes · ${GOAL[goal]}: ${x.title.es}${x.price ? ` (${money(x.price)})` : ''}`,
      program, occupancy: invest ? 'investment' : 'primary', purpose: 'purchase', price: alert ? undefined : x.price ?? undefined, state: x.state || undefined,
      timeline: PLAZO[d.plazo] || undefined, employment: String(d.ingreso || '').slice(0, 40) || undefined, first_time: d.primera ? 'Sí' : undefined, ...utm,
      message: [!alert && `Propiedad: ${x.title.es}${where ? ` · ${where}` : ''} · /web/homes/${h.slug}`, `¿Pre-aprobado?: ${d.preaprobado === 'si' ? 'Sí, con otro lender' : 'Todavía no'}`].filter(Boolean).join('\n'),
    }, req.ip, { ua: req.headers['user-agent'] });
    if (r.code) return reply.code(r.code).send({ error: r.error });
    if (h.id) countStep(h.id, 'lead');
    return { ok: true, ref: r.id ? bookingRef(r.id) : undefined, objetivo: goal };
  });

  // ---------- panel ----------
  const list = () => allHomes().map((h) => ({ ...h, stats: homeStats(h.id) }));
  app.get('/api/site/homes', { preHandler: EDITORS }, async () => ({
    page: homesPage(), homes: list(), steps: STEPS, statuses: HOME_STATUS, types: HOME_TYPES, strategies: STRATEGIES, empty: EMPTY_HOME,
    facts: FACT_GROUPS, conditions: Object.fromEntries(Object.entries(CONDITIONS).map(([k, v]) => [k, v[0]])), section_defaults: HOMES_SECTIONS_DEFAULT,
    popup: (() => { const p = sitePopup(); return { on: !!p.on, home_id: p.home_id || null }; })(),
  }));

  app.put('/api/site/homes-page', { preHandler: EDITORS }, async (req) => {
    const b = req.body || {}; const cur = homesPage();
    const t = (v, max) => ({ es: String(v?.es || '').trim().slice(0, max), en: String(v?.en || '').trim().slice(0, max) });
    const p = {
      on: !!b.on, hero: cur.hero, show_sold: b.show_sold !== false, alert_box: b.alert_box !== false,
      badge: t(b.badge, 40), title: t(b.title, 100), text: t(b.text, 300),
      sections: homesSections(b.sections || cur.sections),
    };
    if (!p.title.es) p.title = HOMES_PAGE_DEFAULT.title;
    setSetting('homes_page', JSON.stringify(p));
    invalidateSite(); // the "Homes" menu item appears or goes away on every page
    audit(req, 'update', 'homes_page', null, { on: p.on });
    return { ok: true, page: p, warning: regReturn([p.badge.es, p.title.es, p.text.es, p.title.en, p.text.en].join(' ')) };
  });
  app.post('/api/site/homes-page/image', { preHandler: EDITORS }, async (req, reply) => {
    const file = await req.file();
    if (!file) return reply.code(400).send({ error: 'Selecciona una imagen' });
    const buf = await file.toBuffer();
    if (buf.length > 5 * 1024 * 1024) return reply.code(400).send({ error: 'La imagen pesa más de 5 MB. Comprímela antes de subirla.' });
    const mime = sniffImage(buf);
    if (!mime) return reply.code(400).send({ error: 'Formato no válido: usa PNG, JPG o WebP.' });
    const p = homesPage();
    if (p.hero) removeImage(p.hero.split('/').pop());
    const name = `homes-hero-${Date.now().toString(36)}.${extOf(mime)}`;
    saveImage(name, buf, mime, by(req));
    p.hero = `/web/assets/img/${name}`;
    setSetting('homes_page', JSON.stringify(p));
    return { ok: true, hero: p.hero };
  });
  app.delete('/api/site/homes-page/image', { preHandler: EDITORS }, async () => {
    const p = homesPage();
    if (p.hero) removeImage(p.hero.split('/').pop());
    p.hero = '';
    setSetting('homes_page', JSON.stringify(p));
    return { ok: true };
  });

  app.post('/api/site/homes', { preHandler: EDITORS }, async (req) => {
    const title = String(req.body?.title || 'Nueva propiedad').trim().slice(0, 90) || 'Nueva propiedad';
    const data = normHome({ ...EMPTY_HOME, title: { es: title, en: '' } });
    const sort = (db.prepare('SELECT MIN(sort) s FROM homes').get()?.s ?? 1) - 1;
    const id = db.prepare('INSERT INTO homes (slug, status, active, sort, data, created_by_name) VALUES (?,?,0,?,?,?)').run(freeSlug(title), 'available', sort, JSON.stringify(data), by(req)).lastInsertRowid;
    audit(req, 'create', 'home', id);
    return { ok: true, home: homeById(id) };
  });

  app.put('/api/site/homes/:id', { preHandler: EDITORS }, async (req, reply) => {
    const h = homeById(req.params.id);
    if (!h) return reply.code(404).send({ error: 'Propiedad no encontrada' });
    const b = req.body || {};
    const data = normHome({ ...h.data, ...(b.data || {}) });
    data.photos = data.photos.filter((p) => h.data.photos.includes(p)); // order only: uploads go through their own route
    const active = b.active == null ? h.active : !!b.active;
    if (active && !data.title.es) return reply.code(400).send({ error: 'Escribe el título de la propiedad antes de activarla.' });
    if (active && !data.photos.length) return reply.code(400).send({ error: 'Sube al menos una foto antes de activar la propiedad.' });
    // A new or duplicated property takes its web address from its title until it is published for the first time.
    const autoSlug = !h.active && !homeStats(h.id).landing && data.title.es && data.title.es !== h.data.title.es
      && (/^nueva-propiedad(-\d+)?$/.test(h.slug) || /-copia(-\d+)?$/.test(h.slug) || h.slug === slugify(h.data.title.es));
    const slug = b.slug != null && slugify(b.slug) !== h.slug ? freeSlug(b.slug, h.id) : autoSlug ? freeSlug(data.title.es, h.id) : h.slug;
    if (slug === 'avisame') return reply.code(400).send({ error: 'Esa dirección está reservada. Usa otra.' });
    const status = HOME_STATUS[b.status] ? b.status : h.status;
    db.prepare("UPDATE homes SET slug = ?, status = ?, active = ?, data = ?, updated_at = datetime('now') WHERE id = ?").run(slug, status, active ? 1 : 0, JSON.stringify(data), h.id);
    audit(req, 'update', 'home', h.id, { active, status });
    const words = [data.title.es, data.subtitle.es, data.description.es, data.features.es, data.badge.es, data.form_text.es, data.plan_text.es, data.cita_text.es, data.title.en, data.description.en].join(' ');
    return { ok: true, home: { ...homeById(h.id), stats: homeStats(h.id) }, warning: regReturn(words) };
  });

  // Example properties with real photos (hidden until reviewed: no price or address is invented).
  app.post('/api/site/homes/examples', { preHandler: EDITORS }, async (req) => {
    const made = loadHomeExamples(by(req), { publish: true });
    audit(req, 'create', 'home_examples', null, { n: made });
    return { ok: true, created: made };
  });

  // QR that opens the property (for flyers, open house signs and printed ads)
  app.get('/api/site/homes/:id/qr', { preHandler: EDITORS }, async (req, reply) => {
    const h = homeById(req.params.id); if (!h) return reply.code(404).send({ error: 'No existe' });
    const src = String(req.query.src || 'qr').replace(/[^\w-]/g, '').slice(0, 30) || 'qr';
    const url = `${originOf(req)}/web/homes/${h.slug}?utm_source=${src}&utm_medium=qr&utm_campaign=home-${h.slug}`;
    const png = await QRCode.toBuffer(url, { width: 900, margin: 2, color: { dark: '#03002E', light: '#ffffff' } });
    reply.header('Content-Type', 'image/png').header('Content-Disposition', `attachment; filename="qr-${h.slug}.png"`);
    return png;
  });

  // Turn the website pop-up into an ad for this property: its cover photo (a copy), title, facts and a button to its funnel.
  app.post('/api/site/homes/:id/popup', { preHandler: EDITORS }, async (req, reply) => {
    const h = homeById(req.params.id); if (!h) return reply.code(404).send({ error: 'No existe' });
    if (!h.active) return reply.code(400).send({ error: 'Primero publica la propiedad (interruptor de su tarjeta): el pop-up llevaría a una página apagada.' });
    if (!homesPage().on) return reply.code(400).send({ error: 'Enciende Homes en la web (Portada de Homes) para que el pop-up pueda llevar a la propiedad.' });
    const d = h.data; const b = req.body || {};
    const cur = sitePopup();
    if (cur.image) removeImage(cur.image.split('?')[0].split('/').pop());
    let image = '';
    const cover = d.photos[0] && imageOverride(d.photos[0]);
    if (cover) { const name = `popup-${Date.now().toString(36)}.${extOf(cover.mime)}`; saveImage(name, fs.readFileSync(cover.file), cover.mime, by(req)); image = `/web/assets/img/${name}`; }
    const money = (n) => (n ? '$' + Math.round(n).toLocaleString('en-US') : '');
    const facts = [d.beds != null && `${d.beds} hab`, d.baths != null && `${d.baths}${d.half_baths ? ` + ${d.half_baths} ½` : ''} baños`, d.sqft && `${Number(d.sqft).toLocaleString('en-US')} pies²`].filter(Boolean).join(' · ');
    const factsEn = [d.beds != null && `${d.beds} bd`, d.baths != null && `${d.baths}${d.half_baths ? ` + ${d.half_baths} ½` : ''} ba`, d.sqft && `${Number(d.sqft).toLocaleString('en-US')} sq ft`].filter(Boolean).join(' · ');
    const place = [d.city, d.state].filter(Boolean).join(', ');
    const clip = (v, n) => String(v ?? '').replace(/[<>]/g, '').trim().slice(0, n);
    const p = {
      ...cur, on: true, kind: 'link', style: cur.style || 'light', trigger: 'delay', delay: Math.min(60, Math.max(0, Number(b.delay ?? 6) || 0)), frequency: 'days', days: 3,
      pages: [], start: '', end: '', goal: d.strategies.includes('flip') || d.strategies.includes('renta') ? 'inversion' : 'compra',
      badge: { es: clip(b.badge ?? '🏡 Nueva propiedad', 40), en: '🏡 New listing', pt: '🏡 Novo imóvel' },
      title: { es: clip(b.title ?? d.title.es, 90), en: clip(d.title.en || d.title.es, 90), pt: '' },
      text: { es: clip(b.text ?? [money(d.price), facts, place].filter(Boolean).join(' · ') + (d.subtitle.es ? `. ${d.subtitle.es}` : ''), 400), en: clip([money(d.price), factsEn, place].filter(Boolean).join(' · ') + (d.subtitle.en ? `. ${d.subtitle.en}` : ''), 400), pt: '' },
      button: { es: clip(b.button ?? 'Ver la propiedad', 40), en: 'See the property', pt: 'Ver o imóvel' },
      link: `/web/homes/${h.slug}?utm_source=popup&utm_campaign=home-${h.slug}`, image, version: (Number(cur.version) || 1) + 1, home_id: h.id, home_price: money(d.price),
    };
    if (!p.title.es) return reply.code(400).send({ error: 'La propiedad necesita un título.' });
    setSetting('site_popup', JSON.stringify(p));
    invalidateSite();
    audit(req, 'update', 'site_popup', null, { home: h.id });
    // the sale price we wrote is not a credit term; the team's own words are still checked
    const risk = riskyText([p.title.es, p.text.es].join(' ').split(money(d.price) || '\u0000').join(' '));
    return { ok: true, popup: p, warning: risk ? `El texto ${risk}. Revísalo (Reg Z) en Panel → Pop-up.` : null };
  });

  app.put('/api/site/homes-order', { preHandler: EDITORS }, async (req) => {
    const ids = (Array.isArray(req.body?.ids) ? req.body.ids : []).map(Number).filter(Boolean);
    const up = db.prepare('UPDATE homes SET sort = ? WHERE id = ?');
    db.transaction(() => ids.forEach((id, i) => up.run(i, id)))();
    return { ok: true };
  });

  app.post('/api/site/homes/:id/duplicate', { preHandler: EDITORS }, async (req, reply) => {
    const h = homeById(req.params.id);
    if (!h) return reply.code(404).send({ error: 'Propiedad no encontrada' });
    const data = { ...h.data, title: { ...h.data.title, es: `${h.data.title.es} (copia)`.slice(0, 90) }, photos: [] };
    const id = db.prepare('INSERT INTO homes (slug, status, active, sort, data, created_by_name) VALUES (?,?,0,?,?,?)').run(freeSlug(`${h.slug}-copia`), 'available', h.sort, JSON.stringify(data), by(req)).lastInsertRowid;
    // The copy gets its own photo files: changing or deleting them never touches the original.
    const photos = [];
    h.data.photos.forEach((p, i) => {
      const o = imageOverride(p); if (!o) return;
      const name = `home-${id}-${Date.now().toString(36)}${i}.${p.split('.').pop()}`;
      saveImage(name, fs.readFileSync(o.file), o.mime, by(req)); photos.push(name);
    });
    db.prepare('UPDATE homes SET data = ? WHERE id = ?').run(JSON.stringify({ ...data, photos }), id);
    audit(req, 'duplicate', 'home', id, { from: h.id });
    return { ok: true, home: homeById(id) };
  });

  app.delete('/api/site/homes/:id', { preHandler: EDITORS }, async (req, reply) => {
    const h = homeById(req.params.id);
    if (!h) return reply.code(404).send({ error: 'Propiedad no encontrada' });
    db.prepare('DELETE FROM homes WHERE id = ?').run(h.id);
    db.prepare('DELETE FROM home_stats WHERE home_id = ?').run(h.id);
    for (const p of h.data.photos) if (!photoInUse(p, h.id)) removeImage(p);
    audit(req, 'delete', 'home', h.id, { title: h.data.title.es });
    return { ok: true };
  });

  app.post('/api/site/homes/:id/photos', { preHandler: EDITORS }, async (req, reply) => {
    const h = homeById(req.params.id);
    if (!h) return reply.code(404).send({ error: 'Propiedad no encontrada' });
    const added = []; const errors = [];
    for await (const file of req.files()) {
      if (h.data.photos.length + added.length >= 40) { errors.push('Máximo 40 fotos por propiedad.'); break; }
      const buf = await file.toBuffer();
      if (buf.length > 5 * 1024 * 1024) { errors.push(`${file.filename}: pesa más de 5 MB.`); continue; }
      const mime = sniffImage(buf);
      if (!mime) { errors.push(`${file.filename}: usa PNG, JPG o WebP.`); continue; }
      const name = `home-${h.id}-${Date.now().toString(36)}${added.length}.${extOf(mime)}`;
      saveImage(name, buf, mime, by(req)); added.push(name);
    }
    const data = { ...h.data, photos: [...h.data.photos, ...added] };
    db.prepare("UPDATE homes SET data = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(data), h.id);
    if (added.length) audit(req, 'upload', 'home_photos', h.id, { n: added.length });
    if (!added.length && errors.length) return reply.code(400).send({ error: errors.join(' ') });
    return { ok: true, photos: data.photos, errors };
  });
  app.delete('/api/site/homes/:id/photos/:name', { preHandler: EDITORS }, async (req, reply) => {
    const h = homeById(req.params.id);
    if (!h || !h.data.photos.includes(req.params.name)) return reply.code(404).send({ error: 'Foto no encontrada' });
    const photos = h.data.photos.filter((p) => p !== req.params.name);
    if (h.active && !photos.length) return reply.code(400).send({ error: 'Una propiedad activa necesita al menos una foto. Sube otra antes de borrar esta.' });
    db.prepare("UPDATE homes SET data = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify({ ...h.data, photos }), h.id);
    if (!photoInUse(req.params.name, h.id)) removeImage(req.params.name);
    return { ok: true, photos };
  });
}
