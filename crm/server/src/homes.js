// Homes: the website's property catalog (/web/homes). Each property has its own 4-step funnel:
// landing → pre-qualification (lead into the CRM) → plan (programs that fit) → appointment.
// Everything is edited in the website panel (Panel de la web → Homes).
import fs from 'node:fs';
import path from 'node:path';
import { db, getSettings } from './db.js';
import { brand } from './brand.js';
import { finishHtml, SITE_DIR } from './site.js';

export const STEPS = [
  { key: 'landing', name: 'Landing de la propiedad', path: '' },
  { key: 'precalifica', name: 'Precalificación', path: '/precalifica' },
  { key: 'plan', name: 'Plan / opciones', path: '/plan' },
  { key: 'cita', name: 'Agendar cita', path: '/cita' },
];
export const HOME_STATUS = { available: 'Disponible', pending: 'Bajo contrato', sold: 'Vendida' };
export const HOME_TYPES = { casa: 'Casa', townhouse: 'Townhouse', condo: 'Condo / apartamento', multifamily: 'Multifamily', terreno: 'Terreno' };
export const STRATEGIES = { vivir: 'Para vivir', renta: 'Para rentar', flip: 'Fix & Flip' };

const json = (v, d) => { try { return v ? JSON.parse(v) : d; } catch { return d; } };
const pair = (v) => ({ es: String(v?.es || ''), en: String(v?.en || '') });

// ---------- data ----------
export const EMPTY_HOME = {
  title: { es: '', en: '' }, subtitle: { es: '', en: '' }, description: { es: '', en: '' }, features: { es: '', en: '' }, badge: { es: '', en: '' },
  price: null, type: 'casa', beds: null, baths: null, sqft: null, lot: null, year: null, units: null,
  street: '', city: '', state: 'FL', zip: '', show_address: false, strategies: ['vivir'],
  arv: null, rehab: null, rent: null, photos: [], video: '', listed_by: '',
  form_title: { es: '', en: '' }, form_text: { es: '', en: '' }, plan_text: { es: '', en: '' }, cita_text: { es: '', en: '' },
};
export function normHome(d = {}) {
  const n = (v, max = 1e9) => (v === '' || v == null || isNaN(Number(v)) ? null : Math.max(0, Math.min(max, Number(v))));
  const t = (v, max) => String(v || '').trim().slice(0, max);
  const p = (v, max) => ({ es: t(v?.es, max), en: t(v?.en, max) });
  return {
    title: p(d.title, 90), subtitle: p(d.subtitle, 140), description: p(d.description, 4000), features: p(d.features, 1500), badge: p(d.badge, 30),
    price: n(d.price), type: HOME_TYPES[d.type] ? d.type : 'casa', beds: n(d.beds, 99), baths: n(d.baths, 99), sqft: n(d.sqft, 1e6), lot: n(d.lot, 1e8),
    year: n(d.year, 2100), units: n(d.units, 999), street: t(d.street, 120), city: t(d.city, 60), state: t(d.state, 2).toUpperCase(), zip: t(d.zip, 10).replace(/[^\d-]/g, ''),
    show_address: !!d.show_address, strategies: (Array.isArray(d.strategies) ? d.strategies : []).filter((x) => STRATEGIES[x]).slice(0, 3),
    arv: n(d.arv), rehab: n(d.rehab), rent: n(d.rent), photos: (Array.isArray(d.photos) ? d.photos : []).filter((x) => /^home-[\w.-]+$/.test(x)).slice(0, 40),
    video: /^https:\/\/[^\s"'<>]+$/.test(String(d.video || '').trim()) ? String(d.video).trim().slice(0, 300) : '', listed_by: t(d.listed_by, 120),
    form_title: p(d.form_title, 90), form_text: p(d.form_text, 400), plan_text: p(d.plan_text, 600), cita_text: p(d.cita_text, 400),
  };
}
const row = (r) => (r ? { id: r.id, slug: r.slug, status: r.status, active: !!r.active, sort: r.sort, created_at: r.created_at, updated_at: r.updated_at, created_by: r.created_by_name, data: { ...EMPTY_HOME, ...json(r.data, {}) } } : null);
export const homeById = (id) => row(db.prepare('SELECT * FROM homes WHERE id = ?').get(id));
export const homeBySlug = (slug) => row(db.prepare('SELECT * FROM homes WHERE slug = ?').get(String(slug)));
export const allHomes = () => db.prepare('SELECT * FROM homes ORDER BY sort, id DESC').all().map(row);

export const slugify = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'propiedad';
export function freeSlug(base, exceptId = 0) {
  let s = slugify(base); let i = 2;
  while (db.prepare('SELECT 1 FROM homes WHERE slug = ? AND id != ?').get(s, exceptId)) s = `${slugify(base).slice(0, 55)}-${i++}`;
  return s;
}

// ---------- catalog page settings ----------
export const HOMES_PAGE_DEFAULT = {
  on: false, hero: '', show_sold: true, alert_box: true,
  badge: { es: 'Propiedades en venta', en: 'Homes for sale' },
  title: { es: 'Encuentra la propiedad que te va a hacer crecer', en: 'Find the property that helps you grow' },
  text: { es: 'Casas para vivir, propiedades para rentar y oportunidades para remodelar. Elige una y te decimos cómo financiarla.', en: 'Homes to live in, rentals and fix & flip opportunities. Pick one and we will show you how to finance it.' },
};
export function homesPage() {
  const s = json(getSettings().homes_page, {});
  return { ...HOMES_PAGE_DEFAULT, ...s, badge: pair(s.badge || HOMES_PAGE_DEFAULT.badge), title: pair(s.title || HOMES_PAGE_DEFAULT.title), text: pair(s.text || HOMES_PAGE_DEFAULT.text) };
}

// ---------- stats ----------
export function countStep(homeId, step) {
  if (!STEPS.some((s) => s.key === step) && step !== 'lead') return;
  db.prepare("INSERT INTO home_stats (home_id, step, day, n) VALUES (?, ?, date('now'), 1) ON CONFLICT(home_id, step, day) DO UPDATE SET n = n + 1").run(homeId, step);
}
export function homeStats(homeId) {
  const out = Object.fromEntries([...STEPS.map((s) => s.key), 'lead'].map((k) => [k, 0]));
  for (const r of db.prepare('SELECT step, SUM(n) n FROM home_stats WHERE home_id = ? GROUP BY step').all(homeId)) out[r.step] = r.n;
  return out;
}

// ---------- public pages ----------
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Both languages in the page; the visitor's language switch shows one of them. */
const L = (es, en) => (en && en !== es ? `<span class="l-es">${es}</span><span class="l-en">${en}</span>` : es);
const LP = (p) => L(esc(p.es), esc(p.en));
const money = (n) => (n == null ? '' : '$' + Math.round(n).toLocaleString('en-US'));
const img = (name) => `/web/assets/img/${name}`;
const typeLabel = { casa: ['Casa', 'House'], townhouse: ['Townhouse', 'Townhouse'], condo: ['Condo', 'Condo'], multifamily: ['Multifamily', 'Multifamily'], terreno: ['Terreno', 'Land'] };
const stratLabel = { vivir: ['Para vivir', 'To live in'], renta: ['Para rentar', 'Rental'], flip: ['Fix & Flip', 'Fix & Flip'] };
const statusLabel = { available: ['Disponible', 'Available'], pending: ['Bajo contrato', 'Under contract'], sold: ['Vendida', 'Sold'] };
const place = (d) => [d.show_address && d.street, d.city, [d.state, d.show_address && d.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
const facts = (d) => [
  d.type === 'multifamily' && d.units ? L(`${d.units} unidades`, `${d.units} units`) : '',
  d.beds != null ? L(`${d.beds} hab`, `${d.beds} bd`) : '', d.baths != null ? L(`${d.baths} baños`, `${d.baths} ba`) : '',
  d.sqft ? L(`${d.sqft.toLocaleString('en-US')} pies²`, `${d.sqft.toLocaleString('en-US')} sqft`) : '',
].filter(Boolean);

let css = null;
const pageCss = () => (css ??= fs.readFileSync(path.join(SITE_DIR, 'assets/css/homes.css'), 'utf8'));

function shell({ title, desc, image, body, slug = '', step = 'catalog' }) {
  const b = brand(); const s = getSettings();
  const phone = (s.site_phone || s.company_phone || '').replace(/\D/g, '');
  const wa = (s.site_whatsapp || s.site_phone || s.company_phone || '').replace(/\D/g, '');
  const nmls = [b.advisorNmls && `${esc(b.advisor)} NMLS #${esc(b.advisorNmls)}`, b.partner && `${esc(b.partner)}${b.partnerNmls ? ` NMLS #${esc(b.partnerNmls)}` : ''}`].filter(Boolean).join(' · ');
  return finishHtml(`<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(image || '/brand/logo.png')}">
<link rel="icon" href="/brand/mark.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&display=swap">
<style>${pageCss()}</style><link rel="stylesheet" href="/web/assets/css/tvl-crm.css">
</head><body data-page="web-homes" data-home="${esc(slug)}" data-step="${step}">
<header class="hx-top"><div class="hx-wrap">
<a class="hx-logo" href="/web"><img src="/web/assets/img/ee0af94c8437.png" alt="${esc(b.company)}"></a>
<nav class="hx-nav" id="hxNav"><a href="/web">${L('Inicio', 'Home')}</a><a href="/web/primeros-compradores">${L('Comprar casa', 'Buy a home')}</a><a href="/web/inversionistas">${L('Invertir', 'Invest')}</a><a href="/web/homes" class="on">Homes</a><a href="/web/realtors">Realtors</a></nav>
<div class="hx-lang" role="group" aria-label="Idioma"><button data-lang="es">ES</button><button data-lang="en">EN</button></div>
<button class="hx-burger" aria-label="Menú" aria-controls="hxNav" aria-expanded="false"><span></span><span></span><span></span></button>
</div></header>
<main>${body}</main>
<footer class="hx-foot"><div class="hx-wrap">
<div class="hx-foot-row"><img src="/web/assets/img/ee0af94c8437.png" alt="" class="hx-foot-logo"><div class="hx-foot-links">${phone ? `<a href="tel:+1${phone.slice(-10)}" data-ev="call">📞 ${L('Llamar', 'Call')}</a>` : ''}${wa ? `<a href="https://wa.me/1${wa.slice(-10)}" target="_blank" rel="noopener" data-ev="whatsapp">💬 WhatsApp</a>` : ''}<a href="/agendar?from=web-homes" data-ev="booking">📅 ${L('Agendar cita', 'Book a call')}</a></div></div>
<p class="hx-legal">${L('La información de las propiedades viene de fuentes que consideramos confiables, puede cambiar sin aviso y no está garantizada: verifícala de forma independiente. El ARV, la remodelación y la renta son estimados. Esto no es una oferta de crédito ni un compromiso de préstamo; todo préstamo está sujeto a aprobación de crédito y de la propiedad. Igualdad de oportunidades de vivienda.', 'Property information comes from sources believed reliable, may change without notice and is not guaranteed: verify it independently. ARV, rehab and rent figures are estimates. This is not an offer of credit or a loan commitment; all loans are subject to credit and property approval. Equal Housing Opportunity.')}</p>
<p class="hx-legal">${esc(b.company)}${nmls ? ' · ' + nmls : ''} · <a href="/web/privacidad">${L('Privacidad', 'Privacy')}</a> · <a href="/web/terminos">${L('Términos', 'Terms')}</a></p>
</div></footer>
<script src="/web/assets/js/tvl-crm.js" defer></script><script src="/web/assets/js/homes.js" defer></script>
</body></html>`);
}

function card(h) {
  const d = h.data; const cover = d.photos[0];
  const sold = h.status !== 'available';
  return `<a class="hx-card${sold ? ' is-off' : ''}" href="/web/homes/${h.slug}" data-type="${d.type}" data-strat="${d.strategies.join(' ')}" data-price="${d.price ?? ''}" data-beds="${d.beds ?? ''}" data-status="${h.status}" data-text="${esc([d.title.es, d.title.en, d.city, d.state, d.zip].join(' ').toLowerCase())}" data-new="${h.id}">
<div class="hx-card-img">${cover ? `<img src="${img(cover)}" alt="${esc(d.title.es)}" loading="lazy">` : '<div class="hx-noimg">🏠</div>'}
<span class="hx-tag hx-tag-${h.status}">${L(...statusLabel[h.status])}</span>${d.badge.es && !sold ? `<span class="hx-badge">${LP(d.badge)}</span>` : ''}${d.photos.length > 1 ? `<span class="hx-count">📷 ${d.photos.length}</span>` : ''}</div>
<div class="hx-card-body"><p class="hx-price">${money(d.price) || L('Precio a consultar', 'Price on request')}</p>
<h3>${LP(d.title)}</h3><p class="hx-place">📍 ${esc(place(d) || '—')}</p>
<p class="hx-facts">${facts(d).join('<i>·</i>')}</p>
<div class="hx-chips">${d.strategies.map((x) => `<span>${L(...stratLabel[x])}</span>`).join('')}</div>
${d.listed_by ? `<p class="hx-courtesy">${L('Cortesía de', 'Courtesy of')} ${esc(d.listed_by)}</p>` : ''}</div></a>`;
}

export function renderCatalog() {
  const P = homesPage(); const b = brand();
  const homes = allHomes().filter((h) => h.active && (P.show_sold || h.status === 'available'));
  const cities = [...new Set(homes.map((h) => h.data.city).filter(Boolean))].sort();
  const body = `<section class="hx-hero"${P.hero ? ` style="--hx-hero:url('${esc(P.hero)}')"` : ''}><div class="hx-wrap">
<p class="hx-kicker">${LP(P.badge)}</p><h1>${LP(P.title)}</h1><p class="hx-lead">${LP(P.text)}</p>
<div class="hx-search"><input id="hxQ" type="search" placeholder="Ciudad, zona o código postal" data-ph-en="City, area or ZIP code" aria-label="Buscar">
<select id="hxStrat" aria-label="Estrategia"><option value="">Todas las estrategias</option>${Object.entries(stratLabel).map(([k, v]) => `<option value="${k}" data-en="${v[1]}">${v[0]}</option>`).join('')}</select>
<button id="hxGo" class="hx-btn">${L('Buscar', 'Search')}</button></div>
<div class="hx-stats"><span><b>${homes.filter((h) => h.status === 'available').length}</b> ${L('disponibles', 'available')}</span><span><b>${cities.length}</b> ${L('ciudades', 'cities')}</span><span>✓ ${L('Te ayudamos con el préstamo', 'We help with the loan')}</span></div>
</div></section>
<section class="hx-wrap hx-list">
<div class="hx-filters">
<select id="hxType" aria-label="Tipo"><option value="">${'Tipo de propiedad'}</option>${Object.entries(typeLabel).map(([k, v]) => `<option value="${k}" data-en="${v[1]}">${v[0]}</option>`).join('')}</select>
<select id="hxMax" aria-label="Precio máximo"><option value="">Precio máximo</option>${[200, 300, 400, 500, 750, 1000, 2000].map((k) => `<option value="${k * 1000}">${money(k * 1000)}</option>`).join('')}</select>
<select id="hxBeds" aria-label="Habitaciones"><option value="">Habitaciones</option>${[1, 2, 3, 4, 5].map((k) => `<option value="${k}">${k}+</option>`).join('')}</select>
<select id="hxSort" aria-label="Ordenar"><option value="new">Más recientes</option><option value="asc">Precio: menor a mayor</option><option value="desc">Precio: mayor a menor</option></select>
<span id="hxN" class="hx-n"></span></div>
<div class="hx-grid" id="hxGrid">${homes.map(card).join('') || ''}</div>
<div class="hx-empty" id="hxEmpty"${homes.length ? ' hidden' : ''}><p>🏡</p><h3>${L('Pronto tendremos nuevas propiedades', 'New properties coming soon')}</h3><p>${L('Déjanos tus datos y te avisamos primero.', 'Leave your info and we will let you know first.')}</p></div>
</section>
${P.alert_box ? `<section class="hx-alert"><div class="hx-wrap hx-alert-in"><div><h2>${L('¿No ves la que buscas?', 'Not seeing the right one?')}</h2><p>${L(`Cuéntanos qué buscas y te avisamos cuando llegue una propiedad así. Además te decimos cuánto puedes comprar, sin afectar tu crédito.`, 'Tell us what you are looking for and we will let you know when one comes in. We also tell you how much you can buy, with no credit impact.')}</p></div>
<a class="hx-btn hx-btn-gold" href="/web/homes/avisame/precalifica">${L('Avísame de propiedades', 'Alert me')}</a></div></section>` : ''}`;
  return shell({ title: `Homes · ${b.company}`, desc: P.text.es, image: P.hero || (homes[0]?.data.photos[0] && img(homes[0].data.photos[0])), body });
}

const stepsBar = (slug, at) => `<ol class="hx-steps">${[['Propiedad', 'Property'], ['Precalifícate', 'Pre-qualify'], ['Tu plan', 'Your plan'], ['Cita', 'Appointment']].map((t, i) => `<li class="${i < at ? 'done' : i === at ? 'on' : ''}"><i>${i < at ? '✓' : i + 1}</i>${L(...t)}</li>`).join('')}</ol>`;

export function renderHome(h) {
  const d = h.data; const sold = h.status !== 'available';
  const photos = d.photos.length ? d.photos : [];
  const list = (txt) => txt.split('\n').map((x) => x.trim()).filter(Boolean);
  const feats = list(d.features.es); const featsEn = list(d.features.en);
  const para = (t) => t.split(/\n{2,}/).map((x) => `<p>${esc(x).replace(/\n/g, '<br>')}</p>`).join('');
  const inv = [d.arv && [L('ARV estimado', 'Estimated ARV'), money(d.arv)], d.rehab && [L('Remodelación estimada', 'Estimated rehab'), money(d.rehab)], d.rent && [L('Renta estimada', 'Estimated rent'), money(d.rent) + L('/mes', '/mo')]].filter(Boolean);
  const cta = sold ? L('Quiero una parecida', 'I want one like this') : L('Quiero esta propiedad', 'I want this property');
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place(d))}`;
  const body = `<div class="hx-wrap hx-detail">${stepsBar(h.slug, 0)}
<a class="hx-back" href="/web/homes">← ${L('Ver todas las propiedades', 'See all properties')}</a>
<section class="hx-gallery n${Math.min(5, Math.max(1, photos.length))}">${photos.length ? photos.slice(0, 5).map((p, i) => `<button class="hx-ph${i === 0 ? ' big' : ''}" data-i="${i}" aria-label="Ver foto ${i + 1}"><img src="${img(p)}" alt="" ${i ? 'loading="lazy"' : ''}>${i === 4 && photos.length > 5 ? `<span>+${photos.length - 5}</span>` : ''}</button>`).join('') : '<div class="hx-noimg big">🏠</div>'}</section>
<div class="hx-cols"><div>
<div class="hx-head"><span class="hx-tag hx-tag-${h.status}">${L(...statusLabel[h.status])}</span>${d.badge.es && !sold ? `<span class="hx-badge">${LP(d.badge)}</span>` : ''}
<h1>${LP(d.title)}</h1>${d.subtitle.es ? `<p class="hx-sub">${LP(d.subtitle)}</p>` : ''}
<p class="hx-place">📍 ${esc(place(d))}${place(d) ? ` · <a href="${maps}" target="_blank" rel="noopener">${L('Ver en el mapa', 'View on map')}</a>` : ''}</p></div>
<ul class="hx-facts-big">${[d.price != null && [L('Precio', 'Price'), money(d.price)], d.beds != null && [L('Habitaciones', 'Bedrooms'), d.beds], d.baths != null && [L('Baños', 'Bathrooms'), d.baths], d.sqft && [L('Pies²', 'Sq ft'), d.sqft.toLocaleString('en-US')], d.units && [L('Unidades', 'Units'), d.units], d.year && [L('Año', 'Year built'), d.year], d.lot && [L('Lote (pies²)', 'Lot (sq ft)'), d.lot.toLocaleString('en-US')], [L('Tipo', 'Type'), L(...typeLabel[d.type])]].filter(Boolean).map(([k, v]) => `<li><small>${k}</small><b>${v}</b></li>`).join('')}</ul>
${d.description.es ? `<section class="hx-box"><h2>${L('Sobre la propiedad', 'About this property')}</h2>${L(para(d.description.es), d.description.en && para(d.description.en))}</section>` : ''}
${feats.length ? `<section class="hx-box"><h2>${L('Lo que más gusta', 'Highlights')}</h2><ul class="hx-feats">${L(feats.map((f) => `<li>${esc(f)}</li>`).join(''), featsEn.length ? featsEn.map((f) => `<li>${esc(f)}</li>`).join('') : '')}</ul></section>` : ''}
${inv.length ? `<section class="hx-box"><h2>${L('Números para inversionistas', 'Investor numbers')}</h2><ul class="hx-inv">${inv.map(([k, v]) => `<li><small>${k}</small><b>${v}</b></li>`).join('')}</ul><p class="hx-note">${L('Estimados, no garantizados. Haz tu propio análisis.', 'Estimates, not guaranteed. Do your own analysis.')} <a href="/analizador?from=web-homes">${L('Analizar esta inversión', 'Analyze this deal')} →</a></p></section>` : ''}
${d.video ? `<p><a class="hx-btn hx-btn-line" href="${esc(d.video)}" target="_blank" rel="noopener">▶ ${L('Ver video de la propiedad', 'Watch the property video')}</a></p>` : ''}
${d.listed_by ? `<p class="hx-courtesy">${L('Cortesía de', 'Courtesy of')} ${esc(d.listed_by)}</p>` : ''}
</div><aside class="hx-side"><div class="hx-side-box">
<p class="hx-price big">${money(d.price) || L('Precio a consultar', 'Price on request')}</p>
<p>${sold ? L('Esta propiedad ya no está disponible, pero te ayudamos a encontrar una parecida.', 'This property is no longer available, but we can help you find a similar one.') : L('¿Te imaginas aquí? Descubre en 2 minutos cómo podrías comprarla, sin afectar tu crédito.', 'Can you picture yourself here? Find out in 2 minutes how you could buy it, with no credit impact.')}</p>
<a class="hx-btn hx-btn-gold wide" href="/web/homes/${h.slug}/precalifica" data-ev="apply">${cta}</a>
<a class="hx-btn hx-btn-line wide" href="/agendar?from=web-homes" data-ev="booking">${L('Hablar con un asesor', 'Talk to an advisor')}</a>
<ul class="hx-trust"><li>✓ ${L('Sin afectar tu crédito', 'No credit impact')}</li><li>✓ ${L('Programas para W-2, independientes e inversionistas', 'Programs for W-2, self-employed and investors')}</li><li>✓ ${L('Te atendemos en español', 'We speak your language')}</li></ul>
</div></aside></div>
<div class="hx-sticky"><b>${money(d.price)}</b><a class="hx-btn hx-btn-gold" href="/web/homes/${h.slug}/precalifica">${cta}</a></div>
</div>
<div class="hx-lb" id="hxLb" hidden><button class="hx-lb-x" aria-label="Cerrar">×</button><button class="hx-lb-p" aria-label="Anterior">‹</button><img alt=""><button class="hx-lb-n" aria-label="Siguiente">›</button></div>
<script type="application/json" id="hxPhotos">${JSON.stringify(photos.map(img))}</script>`;
  return shell({ title: `${d.title.es || 'Propiedad'} · ${money(d.price)}`, desc: d.subtitle.es || d.description.es.slice(0, 160), image: photos[0] && img(photos[0]), body, slug: h.slug, step: 'landing' });
}

/** Virtual "home" for the catalog's "alert me" form: same steps, no property. */
export const ALERT_HOME = { id: 0, slug: 'avisame', status: 'available', active: true, data: { ...EMPTY_HOME, title: { es: 'Aviso de nuevas propiedades', en: 'New property alert' }, strategies: ['vivir', 'renta', 'flip'] } };

const mini = (h) => {
  const d = h.data;
  return h.id ? `<a class="hx-mini" href="/web/homes/${h.slug}">${d.photos[0] ? `<img src="${img(d.photos[0])}" alt="">` : '<span class="hx-noimg">🏠</span>'}<div><b>${LP(d.title)}</b><small>${money(d.price)}${place(d) ? ' · ' + esc(place(d)) : ''}</small></div></a>` : '';
};

export function renderStep(h, step) {
  const d = h.data; const company = brand().company;
  const ct = (p, es, en) => (p.es ? LP(p) : L(es, en));
  let body;
  if (step === 'precalifica') {
    const opt = (name, v, es, en, extra = '') => `<label class="hx-opt"><input type="radio" name="${name}" value="${v}" ${extra}><span>${L(es, en)}</span></label>`;
    const strat = d.strategies.length ? d.strategies : ['vivir', 'renta', 'flip'];
    body = `<div class="hx-wrap hx-narrow">${stepsBar(h.slug, 1)}${mini(h)}
<h1>${ct(d.form_title, h.id ? '¿Cómo te gustaría comprarla?' : '¿Qué tipo de propiedad buscas?', h.id ? 'How would you like to buy it?' : 'What kind of property are you looking for?')}</h1>
<p class="hx-lead">${ct(d.form_text, 'Responde 5 preguntas rápidas. No pedimos tu Seguro Social ni revisamos tu crédito en este paso.', 'Answer 5 quick questions. We do not ask for your SSN or pull your credit at this step.')}</p>
<form class="hx-form" id="hxForm" novalidate>
<fieldset><legend>1. ${L('¿Para qué la quieres?', 'What is it for?')}</legend><div class="hx-opts">${strat.map((k, i) => opt('objetivo', k, ...{ vivir: ['Para vivir en ella', 'To live in'], renta: ['Para rentarla', 'To rent it out'], flip: ['Para remodelar y vender', 'To fix and sell'] }[k], i === 0 ? 'checked' : '')).join('')}</div></fieldset>
<fieldset><legend>2. ${L('¿Cuándo te gustaría comprar?', 'When would you like to buy?')}</legend><div class="hx-opts">${opt('plazo', 'ya', 'Lo antes posible', 'As soon as possible', 'checked')}${opt('plazo', '1-3', 'En 1 a 3 meses', 'In 1–3 months')}${opt('plazo', '3-6', 'En 3 a 6 meses', 'In 3–6 months')}${opt('plazo', 'explorando', 'Solo estoy explorando', 'Just exploring')}</div></fieldset>
<fieldset><legend>3. ${L('¿Cómo recibes tus ingresos?', 'How do you get paid?')}</legend><div class="hx-opts">${opt('ingreso', 'W-2', 'Empleado (W-2)', 'Employee (W-2)', 'checked')}${opt('ingreso', 'Independiente', 'Negocio propio', 'Self-employed')}${opt('ingreso', '1099', 'Contratista (1099)', 'Contractor (1099)')}${opt('ingreso', 'Inversionista / LLC', 'Inversionista / LLC', 'Investor / LLC')}</div></fieldset>
<fieldset><legend>4. ${L('¿Ya tienes una pre-aprobación?', 'Are you already pre-approved?')}</legend><div class="hx-opts">${opt('preaprobado', 'no', 'Todavía no', 'Not yet', 'checked')}${opt('preaprobado', 'si', 'Sí, con otro lender', 'Yes, with another lender')}</div>
<label class="hx-check hx-first"><input type="checkbox" name="primera"> ${L('Sería mi primera casa', 'It would be my first home')}</label></fieldset>
<fieldset><legend>5. ${L('¿A dónde te enviamos tu plan?', 'Where should we send your plan?')}</legend>
<input name="nombre" autocomplete="name" placeholder="Nombre completo" data-ph-en="Full name" required maxlength="120">
<input name="telefono" type="tel" autocomplete="tel" placeholder="Teléfono" data-ph-en="Phone" required maxlength="20">
<input name="email" type="email" autocomplete="email" placeholder="Email (opcional)" data-ph-en="Email (optional)" maxlength="120">
<input name="website" class="hx-hp" tabindex="-1" autocomplete="off" aria-hidden="true">
<label class="hx-check"><input type="checkbox" name="consent" required> <span class="hx-consent">${esc(`Acepto que ${company} y sus representantes me contacten por llamada, mensaje de texto (SMS), WhatsApp y email, incluso con sistemas automáticos, al teléfono y correo que proporcioné. Mi consentimiento no es condición de compra. Pueden aplicar tarifas de mensajes y datos. Puedo responder STOP para dejar de recibir mensajes.`)}</span></label></fieldset>
<p class="hx-err" id="hxErr" role="alert" hidden></p>
<button class="hx-btn hx-btn-gold wide" type="submit">${L('Ver mi plan', 'See my plan')} →</button>
<p class="hx-safe">🔒 ${L('Tu información está protegida y nunca se vende.', 'Your information is protected and never sold.')}</p>
</form></div>`;
  } else if (step === 'plan') {
    const cards = {
      vivir: [['Convencional', 'Conventional', 'Para quien tiene buen historial de crédito e ingresos estables.', 'For buyers with solid credit and steady income.'], ['FHA', 'FHA', 'Pensado para primeros compradores, con requisitos de crédito más flexibles.', 'Designed for first-time buyers, with more flexible credit requirements.'], ['Ayuda para la inicial', 'Down payment assistance', 'Programas locales y estatales que pueden ayudarte con la inicial y el cierre.', 'Local and state programs that may help with your down payment and closing costs.'], ['Negocio propio (Bank Statement)', 'Self-employed (Bank Statement)', 'Calificas con tus estados de cuenta, sin depender de tus taxes.', 'Qualify with your bank statements instead of your tax returns.']],
      renta: [['DSCR', 'DSCR', 'Calificas con la renta de la propiedad, no con tus ingresos personales.', 'Qualify with the property rent, not your personal income.'], ['Short Term Rental', 'Short Term Rental', 'Para Airbnb y rentas cortas, usando el ingreso proyectado.', 'For Airbnb and short-term rentals, using projected income.'], ['Compra a nombre de tu LLC', 'Buy in your LLC', 'Protege tu patrimonio comprando a nombre de tu empresa.', 'Protect your assets by buying in your company name.']],
      flip: [['Fix & Flip', 'Fix & Flip', 'Financia la compra y la remodelación en un solo préstamo de corto plazo.', 'Finance the purchase and rehab in one short-term loan.'], ['Bridge', 'Bridge', 'Capital rápido para cerrar mientras vendes o refinancias.', 'Fast capital to close while you sell or refinance.'], ['DSCR después de remodelar', 'DSCR after rehab', 'Si decides quedártela, refinancias a largo plazo con la renta (BRRRR).', 'If you keep it, refinance long term based on the rent (BRRRR).']],
    };
    body = `<div class="hx-wrap hx-narrow">${stepsBar(h.slug, 2)}${mini(h)}
<h1 id="hxPlanT">${L('Tu plan para comprar', 'Your plan to buy')}</h1>
<p class="hx-lead">${ct(d.plan_text, '¡Gracias! Ya recibimos tus datos. Estas son las opciones que normalmente funcionan para tu caso. En la llamada revisamos cuál te conviene más.', 'Thanks! We got your info. These are the options that usually fit your case. On the call we will review which one suits you best.')}</p>
${Object.entries(cards).map(([k, list]) => `<div class="hx-plan" data-for="${k}" hidden>${list.map(([es, en, des, den]) => `<div class="hx-plan-c"><h3>${L(es, en)}</h3><p>${L(des, den)}</p></div>`).join('')}</div>`).join('')}
<section class="hx-box"><h2>${L('Lo que sigue', 'What happens next')}</h2><ol class="hx-next"><li>${L('Agendas una llamada corta con nosotros.', 'Book a short call with us.')}</li><li>${L('Revisamos tus ingresos y documentos.', 'We review your income and documents.')}</li><li>${L('Recibes tu carta de pre-aprobación para hacer tu oferta.', 'You get your pre-approval letter to make your offer.')}</li></ol></section>
<a class="hx-btn hx-btn-gold wide" href="/web/homes/${h.slug}/cita">${L('Agendar mi cita', 'Book my appointment')} →</a>
<p class="hx-note">${L('Los programas están sujetos a aprobación de crédito, de la propiedad y a los requisitos de cada lender.', 'Programs are subject to credit and property approval and each lender\'s requirements.')}</p></div>`;
  } else {
    const s = getSettings();
    const phone = (s.site_phone || s.company_phone || '').replace(/\D/g, '');
    const wa = (s.site_whatsapp || s.site_phone || s.company_phone || '').replace(/\D/g, '');
    body = `<div class="hx-wrap hx-narrow">${stepsBar(h.slug, 3)}${mini(h)}
<div class="hx-done">✓</div>
<h1>${L('Último paso: agenda tu cita', 'Last step: book your appointment')}</h1>
<p class="hx-lead">${ct(d.cita_text, 'Escoge el día y la hora que mejor te funcionen. En 15 minutos revisamos tu caso, resolvemos tus dudas y te decimos cómo avanzar con esta propiedad.', 'Pick the day and time that works for you. In 15 minutes we review your case, answer your questions and tell you how to move forward with this property.')}</p>
<a class="hx-btn hx-btn-gold wide" href="/agendar?from=web-homes" data-ev="booking">📅 ${L('Escoger día y hora', 'Pick a day and time')}</a>
<div class="hx-or"><span>${L('o si prefieres hablar ya', 'or talk to us now')}</span></div>
<div class="hx-two">${phone ? `<a class="hx-btn hx-btn-line" href="tel:+1${phone.slice(-10)}" data-ev="call">📞 ${L('Llamar', 'Call')}</a>` : ''}${wa ? `<a class="hx-btn hx-btn-line" href="https://wa.me/1${wa.slice(-10)}?text=${encodeURIComponent(`Hola, me interesa ${d.title.es || 'una propiedad'}`)}" target="_blank" rel="noopener" data-ev="whatsapp">💬 WhatsApp</a>` : ''}</div>
<a class="hx-back center" href="/web/homes">← ${L('Seguir viendo propiedades', 'Keep browsing properties')}</a></div>`;
  }
  return shell({ title: `${d.title.es || 'Homes'} · ${company}`, desc: d.subtitle.es || d.title.es, image: d.photos[0] && img(d.photos[0]), body, slug: h.slug, step });
}

// ---------- example properties (Panel → Homes → "Cargar ejemplos") ----------
// Real photos, generic texts. No price, address or numbers: the team fills them in before publishing.
const ex = (es, en) => ({ es, en });
export const HOME_EXAMPLES = [
  { photos: ['colonial-despues', 'colonial-cocina', 'colonial-sala', 'colonial-entretenimiento', 'colonial-antes'], data: {
    title: ex('Casa de 2 pisos totalmente remodelada', 'Fully renovated two-story home'), subtitle: ex('Ladrillo pintado, techo nuevo y acabados modernos', 'Painted brick, new roof and modern finishes'),
    badge: ex('Remodelada', 'Renovated'), type: 'casa', strategies: ['vivir', 'renta'],
    description: ex('Casa de dos pisos con fachada de ladrillo pintado en negro, techo y canales nuevos. Por dentro: cocina con gabinetes blancos y grifería dorada, sala con techos altos y arcos, pisos nuevos y un salón con chimenea eléctrica y muebles empotrados.\n\nLa última foto muestra cómo estaba antes de la remodelación.', 'Two-story home with painted black brick, new roof and gutters. Inside: kitchen with white cabinets and gold fixtures, high ceilings and arches, new floors and a living room with an electric fireplace and built-ins.\n\nThe last photo shows the house before the renovation.'),
    features: ex('Cocina remodelada\nTecho y canales nuevos\nPisos nuevos\nTechos altos con arcos\nSalón con chimenea eléctrica', 'Renovated kitchen\nNew roof and gutters\nNew floors\nHigh ceilings with arches\nLiving room with electric fireplace') } },
  { photos: ['ranch-frente', 'ranch-porche', 'ranch-lateral', 'ranch-calle', 'ranch-jardin', 'ranch-calle-2', 'ranch-taller'], data: {
    title: ex('Casa de una planta estilo moderno con carport', 'Modern single-story home with carport'), subtitle: ex('Ladrillo blanco, porche de madera y taller en el patio', 'White brick, wood porch and backyard workshop'),
    badge: ex('Nuevo', 'New'), type: 'casa', strategies: ['vivir', 'renta'],
    description: ex('Casa de una planta con ladrillo pintado en blanco, aleros negros, contraventanas de madera y porche nuevo. Carport amplio para dos autos, jardín grande y un taller o depósito de madera en el patio.', 'Single-story home with painted white brick, black eaves, wood shutters and a new porch. Large two-car carport, big yard and a wood workshop/storage building in the backyard.'),
    features: ex('Carport para 2 autos\nPorche de madera nuevo\nTaller / depósito en el patio\nJardín amplio\nVentanas nuevas', 'Two-car carport\nNew wood porch\nBackyard workshop / storage\nLarge yard\nNew windows') } },
  { photos: ['moderna-frente', 'moderna-esquina', 'moderna-cocina', 'moderna-cocina-diseno'], data: {
    title: ex('Nueva construcción de diseño moderno', 'Modern new construction'), subtitle: ex('Líneas modernas, balcón y cocina con isla', 'Modern lines, balcony and kitchen with island'),
    badge: ex('Nueva construcción', 'New build'), type: 'casa', strategies: ['vivir'],
    description: ex('Casa nueva de dos pisos con fachada moderna, balcón al frente y garaje. Cocina con isla de cuarzo, gabinetes blancos e iluminación bajo los gabinetes. La última imagen es una referencia del diseño de cocina.', 'New two-story home with a modern facade, front balcony and garage. Kitchen with quartz island, white cabinets and under-cabinet lighting. The last image is a kitchen design reference.'),
    features: ex('Construcción nueva\nCocina con isla de cuarzo\nBalcón al frente\nGaraje', 'New construction\nQuartz island kitchen\nFront balcony\nGarage') } },
  { photos: ['flip-frente', 'flip-interior'], data: {
    title: ex('Oportunidad para remodelar (Fix & Flip)', 'Fix & flip opportunity'), subtitle: ex('Buena estructura, necesita actualización', 'Solid structure, needs updating'),
    badge: ex('Oportunidad', 'Opportunity'), type: 'casa', strategies: ['flip', 'renta'],
    description: ex('Casa de dos pisos con buena estructura y pisos de madera, ideal para inversionistas que buscan remodelar y vender o rentar. Financiamos la compra y la remodelación.', 'Two-story home with good bones and hardwood floors, ideal for investors looking to renovate and sell or rent. We can finance the purchase and the rehab.'),
    features: ex('Pisos de madera\nLote amplio con árboles\nIdeal para Fix & Flip o BRRRR', 'Hardwood floors\nLarge wooded lot\nGreat for fix & flip or BRRRR') } },
];
