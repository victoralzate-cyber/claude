// Website (/web) content management: the pages in crm/site are the base; text, contact and image
// changes made in the admin panel live in the database and are applied when a page is served.
import fs from 'node:fs';
import path from 'node:path';
import { db, getSettings } from './db.js';
import { config } from './config.js';
import { publicEvent, webinarOfPage } from './webinars.js';
import { brand, ORIGINAL, isOriginalBrand } from './brand.js';

export const SITE_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../site');
const IMG_DIR = path.join(config.dataDir, 'site-img');
export const LANGS = ['es', 'en', 'pt'];
// The original code sent "Agendar" to a GHL calendar; every booking button now opens /agendar,
// which captures the lead in the CRM first and then shows Calendly or Google Calendar.
const GHL_BOOKING = 'https://api.leadconnectorhq.com/widget/bookings/calendario-tony-valdes-loans';
const bookingHref = (page) => `/agendar?from=web-${page}`;
export const PAGE_LABELS = {
  inicio: 'Inicio', inversionistas: 'Inversionistas', realtors: 'Realtors', 'primeros-compradores': 'Primeros compradores',
  terminos: 'Términos', privacidad: 'Privacidad',
  'inversion-empresarios': 'Inversionistas y empresarios · Landing', 'inversion-diagnostico': 'Inversionistas y empresarios · Diagnóstico',
  'inversion-plan': 'Inversionistas y empresarios · Plan', 'inversion-cita': 'Inversionistas y empresarios · Cita confirmada',
  masterclass: 'Masterclass inversionistas · Registro', 'masterclass-confirmado': 'Masterclass inversionistas · Lugar reservado', 'masterclass-sala': 'Masterclass inversionistas · Sala',
  'test-compradores': 'Test primeros compradores · Test', 'test-compradores-resultado': 'Test primeros compradores · Resultado',
  'compradores-guia': 'Test primeros compradores · Guía', 'compradores-cita': 'Test primeros compradores · Cita confirmada',
  'webinar-compradores': 'Webinar primeros compradores · Registro', 'webinar-compradores-confirmado': 'Webinar primeros compradores · Lugar reservado',
  'webinar-compradores-sala': 'Webinar primeros compradores · Sala',
};
// Landing funnels (imported from GHL with tools/importar_landings.py): each one is switched on or off as a whole.
export const LANDINGS = [
  { key: 'inversion', name: 'Inversionistas y empresarios', desc: 'Landing con calculadora DSCR → diagnóstico de 2 minutos → plan recomendado → cita.', pages: ['inversion-empresarios', 'inversion-diagnostico', 'inversion-plan', 'inversion-cita'], roles: ['', '-diagnostico', '-plan', '-cita'] },
  { key: 'masterclass', name: 'Masterclass inversionistas y empresarios', desc: 'Webinar: registro → lugar reservado → sala (en vivo y repetición).', webinar: 'masterclass', pages: ['masterclass', 'masterclass-confirmado', 'masterclass-sala'], roles: ['', '-confirmado', '-sala'] },
  { key: 'test-compradores', name: 'Test primeros compradores', desc: 'Test de preparación (10 puntos) → resultado con plan → guía → cita.', pages: ['test-compradores', 'test-compradores-resultado', 'compradores-guia', 'compradores-cita'], roles: ['', '-resultado', '-guia', '-cita'] },
  { key: 'webinar-compradores', name: 'Webinar primeros compradores', desc: 'Webinar: registro → lugar reservado → sala (en vivo y repetición).', webinar: 'compradores', pages: ['webinar-compradores', 'webinar-compradores-confirmado', 'webinar-compradores-sala'], roles: ['', '-confirmado', '-sala'] },
];
const landingsOff = () => String(getSettings().landings_off || '').split(',').filter(Boolean);

// ---------- landing copies ("Duplicar embudo" in the panel) ----------
// A copy has its own address, texts, sections, buttons, images, leads and (for webinars) its own event.
// Its pages are built from the original files when served, so they get every fix made to the original.
const cloneRows = () => db.prepare('SELECT * FROM site_clones ORDER BY created_at').all();
export function cloneLanding(c) {
  const b = LANDINGS.find((l) => l.key === c.base); if (!b) return null;
  return { key: c.key, name: c.name, desc: `Copia de “${b.name}”.`, base: b.key, clone: true, webinar: b.webinar ? c.key : undefined, baseWebinar: b.webinar,
    pages: b.roles.map((r) => c.key + r), basePages: b.pages, created_at: c.created_at, created_by: c.created_by_name };
}
export const allLandings = () => [...LANDINGS, ...cloneRows().map(cloneLanding).filter(Boolean)];
export const labelOf = (page) => {
  if (PAGE_LABELS[page]) return PAGE_LABELS[page];
  const l = allLandings().find((x) => x.clone && x.pages.includes(page));
  return l ? `${l.name} · ${PAGE_LABELS[l.basePages[l.pages.indexOf(page)]].split(' · ').pop()}` : page;
};
/** The original page a copy was made from (the page itself for originals). */
export const basePage = (page) => { const l = allLandings().find((x) => x.clone && x.pages.includes(page)); return l ? l.basePages[l.pages.indexOf(page)] : page; };
/** Copies use their own image names (c-<copy>--<original>) so replacing one never touches the original. */
export const baseImage = (name) => String(name).replace(/^c-[a-z-]+--/, '');
const reEsc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function cloneText(text, l) {
  const pairs = l.basePages.map((p, i) => [p, l.pages[i]]).sort((a, b) => b[0].length - a[0].length);
  for (const [from, to] of pairs) text = text.replace(new RegExp(`(\\/web\\/|web-|next=|assets\\/js\\/)${reEsc(from)}(?![a-z-])`, 'g'), `$1${to}`);
  if (l.baseWebinar) text = text.replace(new RegExp(`(TVLCRM\\.webinar(?:Token|Join)\\(')${reEsc(l.baseWebinar)}'`, 'g'), `$1${l.key}'`);
  return text.replace(/\/web\/assets\/img\/([\w.-]+)/g, (all, n) => `/web/assets/img/c-${l.key}--${baseImage(n)}`);
}
function withClones(b) {
  const pages = new Map(b.pages); const js = new Map(b.js);
  for (const l of allLandings().filter((x) => x.clone)) {
    l.pages.forEach((p, i) => {
      const src = l.basePages[i];
      if (b.pages.has(src)) pages.set(p, cloneText(b.pages.get(src), l));
      if (b.js.has(src + '.js')) js.set(p + '.js', cloneText(b.js.get(src + '.js'), l));
    });
  }
  return { pages, js };
}
export const landingOf = (page) => allLandings().find((l) => l.pages.includes(page)) || null;
/** A landing switched off in the panel: its pages send visitors to the home page and its forms are closed. */
export const landingOff = (page) => { const l = landingOf(page); return !!l && landingsOff().includes(l.key); };

// Contact data found in the original code; the panel replaces these values everywhere.
export const CONTACT_FIELDS = [
  { key: 'site_phone', label: 'Teléfono para llamadas', type: 'phone', original: '7708656771' },
  { key: 'site_whatsapp', label: 'WhatsApp', type: 'phone', original: '7708653002' },
  { key: 'site_email', label: 'Correo', type: 'email', original: 'info@tonyvaldesloans.com' },
  { key: 'site_booking_url', label: 'Calendario para citas (Calendly o Google Calendar)', type: 'url', original: '' },
  { key: 'site_instagram', label: 'Instagram', type: 'url', original: 'https://www.instagram.com/tonyvaldesloans/' },
  { key: 'site_youtube', label: 'YouTube', type: 'url', original: 'https://www.youtube.com/@TonyValdesLoans' },
  { key: 'site_facebook', label: 'Facebook', type: 'url', original: 'https://www.facebook.com/tonyvaldesloanss/' },
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fmtPhone = (d) => `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;

// ---------- base files ----------
let base = null; let full = null;
function loadBase() {
  if (!full) full = withClones(loadFiles());
  return full;
}
function loadFiles() {
  if (base) return base;
  base = { pages: new Map(), js: new Map() };
  if (!fs.existsSync(SITE_DIR)) return base;
  for (const f of fs.readdirSync(SITE_DIR)) if (f.endsWith('.html')) base.pages.set(f.slice(0, -5), fs.readFileSync(path.join(SITE_DIR, f), 'utf8'));
  const jsDir = path.join(SITE_DIR, 'assets/js');
  for (const f of fs.existsSync(jsDir) ? fs.readdirSync(jsDir) : []) if (f.endsWith('.js')) base.js.set(f, fs.readFileSync(path.join(jsDir, f), 'utf8'));
  return base;
}
const pageOrder = (p) => { const i = Object.keys(PAGE_LABELS).indexOf(p); return i < 0 ? 1000 : i; };
export const sitePages = () => [...loadBase().pages.keys()].sort((a, b) => pageOrder(a) - pageOrder(b));

/** Elements carrying data-i18n, with the exact range of their inner HTML. */
function scanI18n(html, attr = 'data-i18n') {
  const out = [];
  const re = new RegExp(`<([a-zA-Z][\\w-]*)\\b[^>]*?\\s${attr}="([^"]+)"[^>]*>`, 'g');
  let m;
  while ((m = re.exec(html))) {
    const tag = m[1].toLowerCase();
    const start = m.index + m[0].length;
    const tok = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
    tok.lastIndex = start;
    let depth = 1, t, end = -1;
    while ((t = tok.exec(html))) { depth += t[1] ? -1 : 1; if (!depth) { end = t.index; break; } }
    if (end < 0) continue;
    out.push({ key: m[2], tag, start, end });
  }
  return out;
}
/** Legal pages carry the three languages inline (data-l="es|en|pt"); group them into one item per block. */
function scanLegal(html) {
  const groups = []; let cur = null;
  for (const e of scanI18n(html, 'data-l')) {
    if (e.key === 'es' || !cur || cur[e.key]) { cur = {}; groups.push(cur); }
    cur[e.key] = e;
  }
  return groups.map((g, i) => ({ key: 'l' + String(i + 1).padStart(3, '0'), ...g }));
}
function sectionAt(html, pos) {
  const before = html.slice(0, pos);
  let best = { at: -1, name: 'Página' };
  for (const [re, fn] of [[/<section\b[^>]*\bid="([^"]+)"/g, (m) => m[1]], [/<header\b/g, () => 'encabezado'], [/<footer\b/g, () => 'pie de página'], [/<nav\b/g, () => 'menú']]) {
    let m; while ((m = re.exec(before))) if (m.index > best.at) best = { at: m.index, name: fn(m) };
  }
  return best.name;
}
function parseI18N(js) {
  const line = js.split('\n').find((l) => /^\s*var I18N=/.test(l));
  if (!line) return {};
  try { return JSON.parse(line.trim().replace(/^var I18N=/, '').replace(/;\s*$/, '').replace(/([{,])(es|en|pt):/g, '$1"$2":')); } catch { return {}; }
}
const textOf = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** Every editable text of a page in the three languages, original and current. */
export function pageTexts(page) {
  const b = loadBase();
  const html = b.pages.get(page);
  if (html == null) return null;
  const i18n = parseI18N(b.js.get(page + '.js') || '');
  const ov = overrides(page);
  const items = []; const seen = new Set();
  const add = (key, kind, section, es) => {
    if (seen.has(key)) return; seen.add(key);
    const orig = { es, en: i18n.en?.[key] ?? '', pt: i18n.pt?.[key] ?? '' };
    items.push({ key, kind, section, original: orig, value: Object.fromEntries(LANGS.map((l) => [l, ov[l]?.[key] ?? null])), preview: textOf(es).slice(0, 140) });
  };
  const title = (html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  if (i18n.es?._title || title) add('_title', 'seo', 'SEO (Google)', i18n.es?._title || title);
  if (i18n.es?._desc || desc) add('_desc', 'seo', 'SEO (Google)', i18n.es?._desc || desc);
  for (const e of scanI18n(html)) add(e.key, e.tag === 'option' ? 'option' : 'html', sectionAt(html, e.start), html.slice(e.start, e.end).trim());
  for (const [attr, kind] of [['alt', 'alt'], ['aria', 'aria']]) {
    const re = new RegExp(`<[^>]*\\sdata-i18n-${attr}="([^"]+)"[^>]*>`, 'g'); let m;
    while ((m = re.exec(html))) {
      const real = attr === 'alt' ? 'alt' : 'aria-label';
      const v = (m[0].match(new RegExp(`\\s${real}="([^"]*)"`)) || [])[1] || '';
      add(m[1], kind, sectionAt(html, m.index), v);
    }
  }
  for (const g of scanLegal(html)) {
    if (!g.es) continue;
    const orig = Object.fromEntries(LANGS.map((l) => [l, g[l] ? html.slice(g[l].start, g[l].end).trim() : '']));
    items.push({ key: g.key, kind: 'legal', section: sectionAt(html, g.es.start) === 'Página' ? 'Contenido' : sectionAt(html, g.es.start), original: orig, value: Object.fromEntries(LANGS.map((l) => [l, ov[l]?.[g.key] ?? null])), preview: textOf(orig.es).slice(0, 140) });
  }
  for (const k of Object.keys(i18n.es || {})) if (k.startsWith('_err')) add(k, 'error', 'Mensajes del formulario', i18n.es[k]);
  return items;
}

// ---------- overrides ----------
const cache = new Map();
export const invalidateSite = () => { cache.clear(); full = null; };
function overrides(page) {
  const o = { es: {}, en: {}, pt: {} };
  for (const r of db.prepare('SELECT key, lang, value FROM site_content WHERE page = ?').all(page)) if (o[r.lang]) o[r.lang][r.key] = r.value;
  return o;
}

/** Keep only harmless inline markup in edited texts. */
const INLINE = ['span', 'strong', 'b', 'em', 'i', 'u', 'br', 'small', 'sup', 'a'];
const BLOCK = ['p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'div'];
export function sanitizeHtml(v, { blocks = false } = {}) {
  const ALLOWED = new Set(blocks ? [...INLINE, ...BLOCK] : INLINE);
  return String(v ?? '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|iframe|object|embed|svg|math)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (all, tag, attrs) => {
      tag = tag.toLowerCase();
      if (!ALLOWED.has(tag)) return '';
      if (all.startsWith('</')) return `</${tag}>`;
      const keep = [];
      const cls = attrs.match(/\sclass\s*=\s*"([\w\s-]*)"/i); if (cls) keep.push(`class="${cls[1]}"`);
      if (tag === 'a') {
        const href = (attrs.match(/\shref\s*=\s*"([^"]*)"/i) || [])[1];
        if (href && /^(https?:|mailto:|tel:|\/|#)/i.test(href.trim())) keep.push(`href="${esc(href.trim())}"`);
        if (/\starget\s*=\s*"_blank"/i.test(attrs)) keep.push('target="_blank" rel="noopener"');
      }
      return `<${tag}${keep.length ? ' ' + keep.join(' ') : ''}>`;
    }).replace(/<(?![a-zA-Z/])/g, '&lt;').slice(0, blocks ? 60000 : 5000);
}
export const plainText = (v) => String(v ?? '').replace(/<[^>]*>/g, '').replace(/[<>]/g, '').replace(/"/g, '&quot;').replace(/\s+/g, ' ').trim().slice(0, 600);

function contactMap() {
  const s = getSettings(); const pairs = [];
  for (const f of CONTACT_FIELDS) {
    let v = (s[f.key] || '').trim();
    // White label: never leave the original advisor's phone, email or social links on another company's site.
    if (!v && f.original && !isOriginalBrand()) {
      const site = String(s.company_website || '').trim();
      v = f.type === 'phone' ? (String(s.company_phone || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '').length === 10 ? s.company_phone : '0000000000')
        : f.type === 'email' ? (s.company_email || 'correo@tuempresa.com') : (site ? (/^https?:/.test(site) ? site : 'https://' + site) : '#');
    }
    if (!f.original || !v || v === f.original) continue;
    if (f.type === 'phone') {
      const d = v.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); if (d.length !== 10) continue;
      pairs.push([`+1${f.original}`, `+1${d}`], [`wa.me/1${f.original}`, `wa.me/1${d}`], [fmtPhone(f.original), fmtPhone(d)],
        [`${f.original.slice(0, 3)}-${f.original.slice(3, 6)}-${f.original.slice(6)}`, `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`]);
    } else pairs.push([f.original, f.type === 'email' ? v : esc(v)]);
  }
  return pairs;
}
const replaceAll = (s, pairs) => pairs.reduce((acc, [a, b]) => acc.split(a).join(b), s);

// White label: the pages were written with the original brand; when Ajustes → Marca differs, swap it at serve time (one pass, so nothing is replaced twice).
const BRAND_RE = /%20Tony%2C|Tony Valdes Real Estate|Tony Valdes Loans|TONY VALDES LOANS|Tony Valdes|TONY VALDES|\bTony\b|Loan Factory|LOAN FACTORY|1593970|320841|@tonyvaldesloans\b|(?:www\.)?tonyvaldesloans\.com/g;
const safe = (v) => esc(v).replace(/\\/g, '').replace(/'/g, '&#39;');
function brandMap() {
  const b = brand(); const s = getSettings();
  const domain = String(b.website || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '').trim();
  const ig = String(s.site_instagram || '').match(/instagram\.com\/([\w.]+)/)?.[1];
  const partner = b.partner || b.company; const partnerNmls = b.partnerNmls || s.company_nmls || b.advisorNmls || '';
  const m = {
    '%20Tony%2C': `%20${encodeURIComponent(b.short)}%2C`, 'Tony Valdes Real Estate': b.realestate, 'Tony Valdes Loans': b.company, 'TONY VALDES LOANS': b.company.toUpperCase(),
    'Tony Valdes': b.advisor, 'TONY VALDES': b.advisor.toUpperCase(), Tony: b.short, 'Loan Factory': partner, 'LOAN FACTORY': partner.toUpperCase(),
    1593970: b.advisorNmls || '[NMLS]', 320841: partnerNmls || '[NMLS]', '@tonyvaldesloans': ig ? '@' + ig : '@' + b.company.replace(/\s+/g, '').toLowerCase(),
  };
  const out = new Map(Object.entries(m).filter(([k, v]) => v && String(v) !== k).map(([k, v]) => [k, safe(v)]));
  if (domain && domain !== ORIGINAL.domain) { out.set('tonyvaldesloans.com', domain); out.set('www.tonyvaldesloans.com', domain); }
  return out;
}
// White label colors on the website: the gold of the original template takes the brand's accent.
const SITE_THEMES = {
  blue: ['#2563EB', '#60A5FA', '#BFDBFE', '37,99,235'], green: ['#059669', '#34D399', '#A7F3D0', '5,150,105'], red: ['#E11D48', '#FB7185', '#FECDD3', '225,29,72'],
  purple: ['#7C3AED', '#A78BFA', '#DDD6FE', '124,58,237'], teal: ['#0D9488', '#2DD4BF', '#99F6E4', '13,148,136'],
};
function applyTheme(text) {
  const t = SITE_THEMES[brand().theme]; if (!t) return text;
  return text.replace(/#B07908|#D9B23F|#D9B54A|#F4E478|rgba\(176,\s*121,\s*8/gi, (x) => {
    const u = x.toUpperCase();
    if (u.startsWith('RGBA')) return `rgba(${t[3]}`;
    return u === '#B07908' ? t[0] : u === '#F4E478' ? t[2] : t[1];
  });
}
const applyBrand = (text) => { const m = brandMap(); return m.size ? text.replace(BRAND_RE, (x) => (m.has(x) ? m.get(x) : x)) : text; };

function imageVersions() {
  return new Map(db.prepare('SELECT name, updated_at FROM site_images').all().map((r) => [r.name, r.updated_at.replace(/\D/g, '')]));
}
const withImgVersions = (s, v) => (v.size ? s.replace(/\/web\/assets\/img\/([\w.-]+)/g, (all, n) => (v.has(n) ? `${all}?v=${v.get(n)}` : all)) : s);

/** The page HTML with the edits applied (cached until the next edit). */
export function renderPage(page) {
  if (cache.has('p:' + page)) return cache.get('p:' + page);
  let html = loadBase().pages.get(page);
  if (html == null) return null;
  html = applyLayout(html, page);
  const ov = overrides(page);
  const es = ov.es;
  const legal = scanLegal(html).flatMap((g) => LANGS.filter((l) => g[l] && ov[l][g.key] != null).map((l) => ({ ...g[l], value: ov[l][g.key] })));
  if (legal.length) for (const e of legal.sort((a, b) => b.start - a.start)) html = html.slice(0, e.start) + e.value + html.slice(e.end);
  if (Object.keys(es).length) {
    const spans = scanI18n(html).filter((e) => es[e.key] != null).sort((a, b) => b.start - a.start);
    for (const e of spans) html = html.slice(0, e.start) + es[e.key] + html.slice(e.end);
    for (const [attr, real] of [['alt', 'alt'], ['aria', 'aria-label']]) {
      html = html.replace(new RegExp(`<[^>]*\\sdata-i18n-${attr}="([^"]+)"[^>]*>`, 'g'), (tag, k) => (es[k] == null ? tag : tag.replace(new RegExp(`(\\s${real}=")[^"]*(")`), `$1${es[k]}$2`)));
    }
    if (es._title) html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${es._title}</title>`).replace(/(<meta property="og:title" content=")[^"]*/, `$1${es._title}`);
    if (es._desc) html = html.replace(/(<meta name="description" content=")[^"]*/, `$1${es._desc}`).replace(/(<meta property="og:description" content=")[^"]*/, `$1${es._desc}`);
  }
  html = withImgVersions(applyTheme(applyBrand(replaceAll(html, [[GHL_BOOKING, bookingHref(page)], ...contactMap()]))), imageVersions());
  if (getSettings().site_tools !== '0') html = injectTools(html, page);
  html = html.replace('</head>', '<link rel="stylesheet" href="/web/assets/css/tvl-crm.css">\n</head>');
  if (homesOn()) html = withHomesMenu(html);
  cache.set('p:' + page, html);
  return html;
}

// ---------- Homes (property catalog) in the main menu ----------
export const homesOn = () => { try { return JSON.parse(getSettings().homes_page || '{}').on === true; } catch { return false; } };
/** Adds "Homes" to the main menu: after "Invertir" on the home page, after "Inicio" on the others. */
export function withHomesMenu(html) {
  return html.replace(/(<nav[^>]*id="mainNav"[^>]*>\s*<ul>)([\s\S]*?)(<\/ul>)/, (all, open, items, close) => {
    if (items.includes('href="/web/homes"')) return all;
    const li = items.match(/<li>[^\n]*?href="\/web\/inversionistas"[\s\S]*?<\/li>/) || items.match(/<li>[\s\S]*?<\/li>/);
    const add = '<li><a href="/web/homes">Homes</a></li>';
    return li ? open + items.replace(li[0], li[0] + '\n' + add) + close : open + items + add + close;
  });
}
/** Brand, colors, contact data and image versions for pages built by the server (Homes). */
export const finishHtml = (html) => withImgVersions(applyTheme(applyBrand(replaceAll(html, contactMap()))), imageVersions());

/** Page script with English/Portuguese (and Spanish SEO/error) edits merged into its I18N table. */
export function renderScript(file) {
  if (cache.has('j:' + file)) return cache.get('j:' + file);
  let js = loadBase().js.get(file);
  if (js == null) return null;
  const page = file.replace(/\.js$/, '');
  if (labelOf(page) !== page) {
    const o = overrides(page);
    const merge = { es: Object.fromEntries(Object.entries(o.es).filter(([k]) => k.startsWith('_'))), en: o.en, pt: o.pt };
    if (Object.values(merge).some((x) => Object.keys(x).length)) {
      const lines = js.split('\n'); const i = lines.findIndex((l) => /^\s*var I18N=/.test(l));
      if (i >= 0) lines.splice(i + 1, 0, `  (function(o){for(var l in o){I18N[l]=I18N[l]||{};for(var k in o[l])I18N[l][k]=o[l][k]}})(${JSON.stringify(merge).replace(/</g, '\\u003c')});`);
      js = lines.join('\n');
    }
  }
  // Webinar pages: the date, replay and group set in the panel (never the Zoom link).
  const webinar = webinarOfPage(page);
  if (webinar) js = js.replace(/var EV=\{[^\n]*?\};/, `var EV=${JSON.stringify(publicEvent(webinar)).replace(/</g, '\\u003c')};`);
  js = applyBrand(replaceAll(js, [[GHL_BOOKING, bookingHref(page)], ...contactMap()]));
  cache.set('j:' + file, js);
  return js;
}

// ---------- CRM tools inside the website ----------
// Specialised landing pages (/f/:slug) offered on each page, most relevant first.
const PAGE_PROGRAMS = {
  inicio: ['primera-casa', 'self-employed', 'itin', 'veteranos', 'inversionistas', 'refinanciamiento', 'credito'],
  inversionistas: ['inversionistas', 'fix-flip', 'refinanciamiento', 'self-employed', 'itin'],
  'primeros-compradores': ['primera-casa', 'credito', 'itin', 'veteranos', 'self-employed'],
  realtors: ['realtors', 'primera-casa', 'itin', 'self-employed', 'inversionistas'],
};
const PROGRAM_LABELS = {
  'primera-casa': ['Primera casa', 'First home', 'Primeira casa'], 'self-employed': ['Self-employed / 1099', 'Self-employed / 1099', 'Autônomos / 1099'],
  itin: ['Préstamos con ITIN', 'ITIN loans', 'Empréstimos com ITIN'], veteranos: ['Veteranos (VA)', 'Veterans (VA)', 'Veteranos (VA)'],
  inversionistas: ['DSCR / inversión', 'DSCR / investment', 'DSCR / investimento'], 'fix-flip': ['Fix & Flip', 'Fix & Flip', 'Fix & Flip'],
  refinanciamiento: ['Refinanciar', 'Refinance', 'Refinanciar'], credito: ['Mejorar mi crédito', 'Improve my credit', 'Melhorar meu crédito'],
  realtors: ['Programa para Realtors', 'Realtor program', 'Programa para Realtors'],
};
const PAGE_GUIDE = { inicio: 'primera-casa', inversionistas: 'inversionista-dscr', 'primeros-compradores': 'primera-casa', realtors: 'primera-casa' };
const GUIDE_TEASER = {
  'primera-casa': ['Inicial, costos de cierre y documentos: todo en una guía.', 'Down payment, closing costs and documents in one guide.', 'Entrada, custos de fechamento e documentos em um guia.'],
  'inversionista-dscr': ['Califica con la renta de la propiedad, no con tus taxes.', 'Qualify with the property’s rent, not your tax returns.', 'Qualifique com o aluguel do imóvel, não com seus impostos.'],
};
const escHtml = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** Published reviews (Crecimiento → Reseñas) as a section, with a button to leave one on Google. */
function reviewsBlock() {
  const s = getSettings();
  if (s.site_reviews === '0') return '';
  const rows = db.prepare('SELECT name, city, rating, body, source FROM reviews WHERE published = 1 ORDER BY sort, id DESC LIMIT 6').all();
  if (!rows.length) return '';
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  return `<section class="tvlx tvlx-rv" aria-labelledby="tvlx-rvh"><div class="tvlx-in">
<p class="tvlx-k">${T3('Lo que dicen nuestros clientes', 'What our clients say', 'O que nossos clientes dizem')}</p>
<h2 id="tvlx-rvh">${T3('Familias e inversionistas que ya lo lograron', 'Families and investors who made it', 'Famílias e investidores que conseguiram')}</h2>
<div class="tvlx-rvg">${rows.map((r) => `<figure class="tvlx-rvc"><div class="tvlx-st" aria-label="${r.rating} de 5">${stars(r.rating)}</div><blockquote>${escHtml(r.body)}</blockquote><figcaption><strong>${escHtml(r.name)}</strong>${r.city ? ` · ${escHtml(r.city)}` : ''}<span>${escHtml(r.source)}</span></figcaption></figure>`).join('')}</div>
${/^https:\/\//.test(s.review_url || '') ? `<p class="tvlx-p"><a href="${escHtml(s.review_url)}" target="_blank" rel="noopener" data-ev="review">${T3('Ver todas o dejar una reseña en Google', 'See all or leave a Google review', 'Ver todas ou deixar uma avaliação no Google')}</a></p>` : ''}
</div></section>
`;
}
const T3 = (es, en, pt) => `<span data-tl="es">${es}</span><span data-tl="en">${en}</span><span data-tl="pt">${pt}</span>`;
function injectTools(html, page) {
  const progs = PAGE_PROGRAMS[page];
  if (!progs || !html.includes('<footer')) return html;
  const from = `web-${page}`;
  const card = (href, type, icon, t, d, cta) => `<a class="tvlx-card" href="${href}" data-ev="${type}"><span class="tvlx-ic" aria-hidden="true">${icon}</span><strong>${t}</strong><span class="tvlx-d">${d}</span><span class="tvlx-cta">${cta} →</span></a>`;
  const block = `<section class="tvlx" id="herramientas-crm" aria-labelledby="tvlx-h"><div class="tvlx-in">
<p class="tvlx-k">${T3('Herramientas gratis', 'Free tools', 'Ferramentas grátis')}</p>
<h2 id="tvlx-h">${T3('Da el siguiente paso hoy', 'Take the next step today', 'Dê o próximo passo hoje')}</h2>
<div class="tvlx-grid">
${card(`/apply?from=${from}`, 'apply', '✓', T3('Pre-calificación en 2 minutos', 'Pre-qualify in 2 minutes', 'Pré-qualificação em 2 minutos'), T3('Sin afectar tu crédito. Recibes tu portal seguro y la lista de documentos.', 'No impact on your credit. Get your secure portal and document checklist.', 'Sem afetar seu crédito. Receba seu portal seguro e a lista de documentos.'), T3('Empezar', 'Start', 'Começar'))}
${card(`/calculadora?from=${from}`, 'calculator', '$', T3('Calculadora de pagos', 'Payment calculator', 'Calculadora de pagamentos'), T3('Calcula tu pago mensual, inicial y cuánto puedes comprar.', 'Estimate your monthly payment, down payment and buying power.', 'Calcule sua parcela mensal, entrada e quanto pode comprar.'), T3('Calcular', 'Calculate', 'Calcular'))}
${card(bookingHref(page), 'booking', '📅', T3('Agenda tu cita', 'Book your appointment', 'Agende sua consulta'), T3('Escoge el día y la hora que mejor te funcionen.', 'Pick the day and time that work best for you.', 'Escolha o dia e o horário que funcionam melhor.'), T3('Agendar', 'Book', 'Agendar'))}
${card(`/guia/${PAGE_GUIDE[page] || 'primera-casa'}?from=${from}`, 'guide', '📘', T3('Guía gratis', 'Free guide', 'Guia grátis'), T3(...GUIDE_TEASER[PAGE_GUIDE[page] || 'primera-casa']), T3('Descargar', 'Download', 'Baixar'))}
${card(`/alerta-tasa?from=${from}`, 'alert', '📉', T3('Alerta de tasa', 'Rate alert', 'Alerta de taxa'), T3('Te avisamos cuando bajen las tasas y te convenga refinanciar.', 'We let you know when rates drop and refinancing makes sense.', 'Avisamos quando as taxas caírem e valer a pena refinanciar.'), T3('Activar', 'Turn on', 'Ativar'))}
</div>
<p class="tvlx-p">${T3('Programas especializados:', 'Specialized programs:', 'Programas especializados:')} ${progs.map((p) => `<a href="/f/${p}?from=${from}" data-ev="program">${T3(...PROGRAM_LABELS[p])}</a>`).join('')}</p>
</div></section>
`;
  return html.replace('<footer', reviewsBlock() + block + '<footer');
}

// ---------- images ----------
export function siteImages() {
  const b = loadBase(); const use = new Map();
  for (const [page, html] of b.pages) for (const m of html.matchAll(/\/web\/assets\/img\/([\w.-]+)/g)) {
    if (!use.has(m[1])) use.set(m[1], new Set()); use.get(m[1]).add(page);
  }
  const rows = new Map(db.prepare('SELECT i.*, COALESCE(i.updated_by_name, u.name) AS by_name FROM site_images i LEFT JOIN users u ON u.id = i.updated_by').all().map((r) => [r.name, r]));
  return [...use.entries()].map(([name, pages]) => {
    const f = path.join(SITE_DIR, 'assets/img', baseImage(name)); const r = rows.get(name);
    return { name, pages: [...pages], size: fs.existsSync(f) ? fs.statSync(f).size : 0, replaced: !!r, replaced_size: r?.size, updated_at: r?.updated_at, by: r?.by_name, url: `/web/assets/img/${name}${r ? '?v=' + r.updated_at.replace(/\D/g, '') : ''}` };
  });
}
export function imageOverride(name) {
  const r = db.prepare('SELECT * FROM site_images WHERE name = ?').get(name);
  if (!r) return null;
  const f = path.join(IMG_DIR, name);
  return fs.existsSync(f) ? { file: f, mime: r.mime } : null;
}
export function sniffImage(buf) {
  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 12 && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}
export function saveImage(name, buf, mime, byName) {
  fs.mkdirSync(IMG_DIR, { recursive: true });
  fs.writeFileSync(path.join(IMG_DIR, name), buf);
  db.prepare("INSERT INTO site_images (name, mime, size, updated_by, updated_by_name, updated_at) VALUES (?,?,?,NULL,?,datetime('now')) ON CONFLICT(name) DO UPDATE SET mime = excluded.mime, size = excluded.size, updated_by = NULL, updated_by_name = excluded.updated_by_name, updated_at = excluded.updated_at").run(name, mime, buf.length, byName);
  invalidateSite();
}
export function removeImage(name) {
  db.prepare('DELETE FROM site_images WHERE name = ?').run(name);
  try { fs.unlinkSync(path.join(IMG_DIR, name)); } catch { /* already gone */ }
  invalidateSite();
}

// ---------- layout: sections (show/hide/order), button links, announcement bar, custom CSS ----------
const json = (v, d) => { try { return v ? JSON.parse(v) : d; } catch { return d; } };
export const siteLayout = () => json(getSettings().site_layout, {});
// Website pop-up (panel → Pop-up): shown by tvl-crm.js on the chosen pages, with its own timing and frequency.
export const POPUP_GOALS = { general: 'Pop-up', compra: 'Comprar mi primera casa', inversion: 'Inversión DSCR renta larga', refi: 'Refinanciar', credito: 'Mejorar mi crédito', realtor: 'Realtor: quiero trabajar juntos' };
export const sitePopup = () => ({
  on: false, kind: 'link', style: 'light', trigger: 'delay', delay: 8, scroll: 50, frequency: 'days', days: 7, pages: [], start: '', end: '',
  badge: { es: '', en: '', pt: '' }, title: { es: '', en: '', pt: '' }, text: { es: '', en: '', pt: '' }, button: { es: '', en: '', pt: '' },
  link: '', goal: 'general', image: '', version: 1, ...json(getSettings().site_popup, {}),
});
/** What the public page needs (nothing when the pop-up is off). */
export function publicPopup() {
  const p = sitePopup();
  if (!p.on || !p.title.es) return null;
  const { on, ...rest } = p;
  return { ...rest, goal_text: POPUP_GOALS[p.goal] || 'Pop-up', company: getSettings().company_name || '' };
}

export const siteAnnounce = () => ({ on: false, es: '', en: '', pt: '', link: '', style: 'gold', ...json(getSettings().site_announce, {}) });

/** Top-level <section> blocks of a page (they are siblings inside <main>). */
function scanSections(html) {
  const out = []; const re = /<section\b[^>]*>/g; let m; let i = 0;
  while ((m = re.exec(html))) {
    const tok = /<(\/?)section\b[^>]*>/g; tok.lastIndex = m.index + m[0].length;
    let depth = 1, t, end = -1;
    while ((t = tok.exec(html))) { depth += t[1] ? -1 : 1; if (!depth) { end = t.index + t[0].length; break; } }
    if (end < 0) break;
    i++;
    const id = (m[0].match(/\sid="([^"]+)"/) || [])[1];
    const inner = html.slice(m.index, end);
    const h = (inner.match(/<h[12]\b[^>]*>([\s\S]*?)<\/h[12]>/) || [])[1] || (inner.match(/<p class="eyebrow[^"]*"[^>]*>([\s\S]*?)<\/p>/) || [])[1] || '';
    out.push({ key: id || 's' + i, id: id || null, start: m.index, end, label: textOf(h).slice(0, 90) || (id ? id.replace(/-/g, ' ') : `Sección ${i}`) });
    re.lastIndex = end;
  }
  return out;
}
export function pageSections(page) {
  const html = loadBase().pages.get(page); if (html == null) return null;
  const lay = siteLayout()[page] || {}; const hidden = new Set(lay.hidden || []);
  const secs = scanSections(html).map(({ key, id, label }) => ({ key, id, label, hidden: hidden.has(key) }));
  const ord = (lay.order || []).filter((k) => secs.some((s) => s.key === k));
  return [...ord.map((k) => secs.find((s) => s.key === k)), ...secs.filter((s) => !ord.includes(s.key))];
}
const MANAGED_LINK = (h) => h === '#main' || /^(tel:|mailto:|https:\/\/(wa\.me|api\.whatsapp\.com)\/)/i.test(h) || h === GHL_BOOKING || CONTACT_FIELDS.some((f) => f.original && f.original === h) || h.startsWith('/web/assets/');
/** Buttons and links of a page, grouped by destination. */
export function pageLinks(page) {
  const html = loadBase().pages.get(page); if (html == null) return null;
  const map = (siteLayout()[page] || {}).links || {};
  const by = new Map(); const re = /<a\b[^>]*\shref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g; let m;
  while ((m = re.exec(html))) {
    const href = m[1].trim(); if (!href || MANAGED_LINK(href)) continue;
    const label = textOf(m[2]) || (m[0].match(/aria-label="([^"]*)"/) || [])[1] || '(ícono)';
    if (!by.has(href)) by.set(href, { href, value: map[href] || null, labels: [], count: 0, section: sectionAt(html, m.index) });
    const e = by.get(href); e.count++; if (e.labels.length < 4 && !e.labels.includes(label)) e.labels.push(label.slice(0, 60));
  }
  return [...by.values()];
}
export const validHref = (h) => /^(https?:\/\/[^\s"'<>]+|\/[^\s"'<>]*|#[\w-]*|mailto:[^\s"'<>]+|tel:\+?[\d-]+)$/i.test(h);

function applyLayout(html, page) {
  const lay = siteLayout()[page];
  if (lay) {
    const secs = scanSections(html);
    const hidden = new Set(lay.hidden || []); const ord = (lay.order || []).filter((k) => secs.some((s) => s.key === k));
    if (secs.length && (hidden.size || ord.length)) {
      const seq = [...ord.map((k) => secs.find((s) => s.key === k)), ...secs.filter((s) => !ord.includes(s.key))];
      let out = ''; let pos = 0;
      secs.forEach((slot, i) => { const s = seq[i]; out += html.slice(pos, slot.start) + (hidden.has(s.key) ? '' : html.slice(s.start, s.end)); pos = slot.end; });
      html = out + html.slice(pos);
    }
    for (const [from, to] of Object.entries(lay.links || {})) if (validHref(to)) html = html.split(`href="${from}"`).join(`href="${esc(to)}"`);
  }
  const a = siteAnnounce();
  if (a.on && a.es) {
    const tx = T3(escHtml(a.es), escHtml(a.en || a.es), escHtml(a.pt || a.es));
    const inner = a.link && validHref(a.link) ? `<a href="${esc(a.link)}" data-ev="announce">${tx} <b aria-hidden="true">→</b></a>` : tx;
    html = html.replace(/<body\b[^>]*>/, (b) => `${b}\n<div class="tvlx tvlx-ann tvlx-ann-${a.style === 'dark' ? 'dark' : 'gold'}" role="region" aria-label="Aviso">${inner}</div>`);
  }
  const css = String(getSettings().site_custom_css || '').replace(/<\/?style/gi, '').trim();
  if (css) html = html.replace('</head>', `<style id="tvl-custom">${css}</style>\n</head>`);
  return html;
}
