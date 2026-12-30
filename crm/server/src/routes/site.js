// Website admin panel API (/api/site/*): only users of the website panel (/web/panel, its own login, see panelauth.js).
import { db, audit, getSettings } from '../db.js';
import { requirePanel } from '../panelauth.js';
import { bookingProvider } from './public.js';
import { aiStatus } from '../ai.js';
import { riskyText } from '../compliance.js';
import { config } from '../config.js';
import { sitePages, pageTexts, LANGS, CONTACT_FIELDS, sanitizeHtml, plainText, invalidateSite, siteImages, sniffImage, saveImage, removeImage, pageSections, pageLinks, siteLayout, siteAnnounce, sitePopup, publicPopup, POPUP_GOALS, validHref, allLandings, labelOf, imageOverride, baseImage } from '../site.js';
import fs from 'node:fs';
import { webinarsOverview, saveWebinar, webinarConfig, getWebinar, WEBINAR_TZ } from '../webinars.js';

const EDITORS = requirePanel();
const by = (req) => req.panelUser.name || req.panelUser.username;

export default async function siteRoutes(app) {
  app.get('/api/site', { preHandler: EDITORS }, async (req) => {
    const since = (d) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
    const visits = db.prepare('SELECT COALESCE(SUM(visits),0) n FROM funnel_stats WHERE funnel = ? AND day >= ?');
    const leads = db.prepare("SELECT COUNT(*) n FROM loans WHERE funnel = ? AND created_at >= datetime('now', ?)");
    const edits = db.prepare('SELECT COUNT(*) n, MAX(updated_at) last FROM site_content WHERE page = ?');
    const clicks = {};
    for (const r of db.prepare('SELECT page, type, SUM(n) n FROM site_events WHERE day >= ? GROUP BY page, type').all(since(30))) (clicks[r.page] ||= {})[r.type] = r.n;
    const pages = sitePages().map((p) => {
      const f = 'web-' + p; const e = edits.get(p);
      const v30 = visits.get(f, since(30)).n; const l30 = leads.get(f, '-30 days').n;
      return { page: p, label: labelOf(p), url: p === 'inicio' ? '/web' : `/web/${p}`, visits7: visits.get(f, since(7)).n, visits30: v30, leads30: l30, conv30: v30 ? Math.round((l30 / v30) * 1000) / 10 : 0, edits: e.n, last_edit: e.last, texts: (pageTexts(p) || []).length, clicks: clicks[f] || {} };
    });
    const daily = db.prepare("SELECT day, SUM(visits) visits FROM funnel_stats WHERE funnel LIKE 'web-%' AND day >= ? GROUP BY day ORDER BY day").all(since(30));
    const dailyLeads = db.prepare("SELECT substr(created_at,1,10) day, COUNT(*) n FROM loans WHERE funnel LIKE 'web-%' AND created_at >= datetime('now','-30 days') GROUP BY day").all();
    const s = getSettings();
    const changes = db.prepare(`SELECT c.page, c.key, c.lang, c.updated_at, COALESCE(c.updated_by_name, u.name) AS by_name FROM site_content c LEFT JOIN users u ON u.id = c.updated_by
      UNION ALL SELECT 'imagen', i.name, '', i.updated_at, COALESCE(i.updated_by_name, u.name) FROM site_images i LEFT JOIN users u ON u.id = i.updated_by ORDER BY 4 DESC LIMIT 12`).all();
    return {
      pages, daily, dailyLeads, changes,
      contact: CONTACT_FIELDS.map((f) => ({ ...f, value: s[f.key] || '' })),
      tools: s.site_tools !== '0', analytics: { pixel: s.site_pixel_id || '', ga4: s.site_ga4_id || '' }, chat: { enabled: s.ai_chat_enabled !== '0', ai: aiStatus().enabled },
      domain: { webHost: config.webHost || '', publicUrl: config.publicUrl }, booking: { provider: bookingProvider(s.site_booking_url || ''), leads30: leads.get('web-agendar', '-30 days').n, visits30: visits.get('web-agendar', since(30)).n },
      totalsClicks: Object.values(clicks).reduce((a, o) => { for (const [k, v] of Object.entries(o)) a[k] = (a[k] || 0) + v; return a; }, {}),
    };
  });

  app.get('/api/site/pages/:page', { preHandler: EDITORS }, async (req, reply) => {
    const items = pageTexts(req.params.page);
    if (!items) return reply.code(404).send({ error: 'Página no encontrada' });
    return { page: req.params.page, label: labelOf(req.params.page), items };
  });

  app.put('/api/site/pages/:page/texts', { preHandler: EDITORS }, async (req, reply) => {
    const { page } = req.params;
    const items = pageTexts(page);
    if (!items) return reply.code(404).send({ error: 'Página no encontrada' });
    const changes = Array.isArray(req.body?.changes) ? req.body.changes.slice(0, 300) : [];
    const byKey = new Map(items.map((i) => [i.key, i]));
    const up = db.prepare("INSERT INTO site_content (page, key, lang, value, updated_by, updated_by_name, updated_at) VALUES (?,?,?,?,NULL,?,datetime('now')) ON CONFLICT(page, key, lang) DO UPDATE SET value = excluded.value, updated_by = NULL, updated_by_name = excluded.updated_by_name, updated_at = excluded.updated_at");
    const del = db.prepare('DELETE FROM site_content WHERE page = ? AND key = ? AND lang = ?');
    const ops = [];
    for (const c of changes) {
      const it = byKey.get(c?.key); if (!it || !LANGS.includes(c.lang)) continue;
      if (c.value == null) { ops.push([c.key, c.lang, null]); continue; }
      const v = it.kind === 'html' ? sanitizeHtml(c.value) : it.kind === 'legal' ? sanitizeHtml(c.value, { blocks: true }) : plainText(c.value);
      if (!v.replace(/<[^>]*>/g, '').trim()) return reply.code(400).send({ error: 'Un texto no puede quedar vacío. Usa “Restaurar original” si quieres volver al texto inicial.' });
      ops.push([c.key, c.lang, v === it.original[c.lang] ? null : v]);
    }
    db.transaction(() => { for (const [k, l, v] of ops) (v == null ? del.run(page, k, l) : up.run(page, k, l, v, by(req))); })();
    const n = ops.length;
    invalidateSite();
    audit(req, 'update', 'site', null, { page, n });
    return { ok: true, saved: n };
  });

  app.put('/api/site/contact', { preHandler: EDITORS }, async (req, reply) => {
    const b = req.body || {}; const up = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    for (const f of CONTACT_FIELDS) {
      if (!(f.key in b)) continue;
      const v = String(b[f.key] ?? '').trim();
      if (v && f.type === 'phone' && v.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '').length !== 10) return reply.code(400).send({ error: `${f.label}: escribe un número de 10 dígitos.` });
      if (v && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return reply.code(400).send({ error: `${f.label}: correo no válido.` });
      if (v && f.type === 'url' && !/^https:\/\/[^\s"'<>]+$/.test(v)) return reply.code(400).send({ error: `${f.label}: el enlace debe empezar con https://` });
    }
    if (b.site_pixel_id && !/^\d{10,20}$/.test(String(b.site_pixel_id).trim())) return reply.code(400).send({ error: 'Meta Pixel: el ID son solo números (10 a 20 dígitos).' });
    if (b.site_ga4_id && !/^G-[A-Z0-9]{4,15}$/.test(String(b.site_ga4_id).trim().toUpperCase())) return reply.code(400).send({ error: 'Google Analytics 4: el ID empieza con G- (por ejemplo G-ABC123XYZ).' });
    db.transaction(() => {
      for (const f of CONTACT_FIELDS) if (f.key in b) up.run(f.key, String(b[f.key] ?? '').trim());
      if ('site_tools' in b) up.run('site_tools', b.site_tools ? '1' : '0');
      if ('ai_chat_enabled' in b) up.run('ai_chat_enabled', b.ai_chat_enabled ? '1' : '0');
      if ('site_pixel_id' in b) up.run('site_pixel_id', String(b.site_pixel_id || '').trim());
      if ('site_ga4_id' in b) up.run('site_ga4_id', String(b.site_ga4_id || '').trim().toUpperCase());
    })();
    invalidateSite();
    audit(req, 'update', 'site_contact', null, { fields: CONTACT_FIELDS.filter((f) => f.key in b).map((f) => f.key) });
    return { ok: true };
  });

  // Website script settings (chat and analytics IDs are public by nature: they are embedded in every page).
  app.get('/api/public/site-config', async (req, reply) => {
    const s = getSettings();
    reply.header('Cache-Control', 'no-cache');
    return { chat: aiStatus().enabled && s.ai_chat_enabled !== '0', pixel: s.site_pixel_id || '', ga4: s.site_ga4_id || '', popup: publicPopup() };
  });

  app.get('/api/site/images', { preHandler: EDITORS }, async () => siteImages());

  // ---------- pop-up ----------
  const popupStats = () => {
    const row = (type) => db.prepare("SELECT COALESCE(SUM(n), 0) n FROM site_events WHERE type = ? AND day >= date('now', '-30 days')").get(type).n;
    const views = row('popup_view'), clicks = row('popup_click'), leads = row('popup_lead');
    return { views, clicks, leads, closes: row('popup_close'), rate: views ? Math.round(((clicks + leads) / views) * 1000) / 10 : 0 };
  };
  app.get('/api/site/popup', { preHandler: EDITORS }, async () => ({ popup: sitePopup(), goals: POPUP_GOALS, stats: popupStats(), pages: sitePages(), company: getSettings().company_name || '' }));
  app.put('/api/site/popup', { preHandler: EDITORS, bodyLimit: 64 * 1024 }, async (req, reply) => {
    const b = req.body || {}; const cur = sitePopup();
    const clip = (v, n) => String(v ?? '').replace(/<[^>]*>/g, '').replace(/[<>]/g, '').trim().slice(0, n);
    const tri = (o, n) => ({ es: clip(o?.es, n), en: clip(o?.en, n), pt: clip(o?.pt, n) });
    const pages = Array.isArray(b.pages) ? b.pages.filter((x) => sitePages().includes(x)).slice(0, 60) : [];
    const link = String(b.link || '').trim();
    const date = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? String(d) : '');
    const p = {
      on: !!b.on, kind: b.kind === 'lead' ? 'lead' : 'link', style: ['light', 'dark', 'gold'].includes(b.style) ? b.style : 'light',
      trigger: ['delay', 'scroll', 'exit'].includes(b.trigger) ? b.trigger : 'delay', delay: Math.min(120, Math.max(0, Number(b.delay) || 0)), scroll: Math.min(90, Math.max(10, Number(b.scroll) || 50)),
      frequency: ['session', 'days', 'always'].includes(b.frequency) ? b.frequency : 'days', days: Math.min(90, Math.max(1, Number(b.days) || 7)),
      pages, start: date(b.start), end: date(b.end),
      badge: tri(b.badge, 40), title: tri(b.title, 90), text: tri(b.text, 400), button: tri(b.button, 40),
      link, goal: POPUP_GOALS[b.goal] ? b.goal : 'general', image: cur.image,
      // still the ad of a property while it links to it (its price is then not a credit term)
      ...(cur.home_id && link === cur.link ? { home_id: cur.home_id, home_price: cur.home_price } : {}),
      // a new version shows again to visitors who closed the previous one
      version: (Number(cur.version) || 1) + (b.reset_views ? 1 : 0),
    };
    if (p.on && !p.title.es) return reply.code(400).send({ error: 'Escribe el título del pop-up en español.' });
    if (p.kind === 'link' && p.on && (!link || !validHref(link))) return reply.code(400).send({ error: 'Escribe a dónde lleva el botón: https://…, /pagina o #seccion.' });
    if (p.start && p.end && p.end < p.start) return reply.code(400).send({ error: 'La fecha de fin es antes de la de inicio.' });
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run('site_popup', JSON.stringify(p));
    audit(req, 'update', 'site_popup', null, { on: p.on, kind: p.kind });
    let words = [p.badge.es, p.title.es, p.text.es, p.button.es, p.title.en, p.text.en].join(' ');
    if (p.home_price) words = words.split(p.home_price).join(' ');
    const risk = riskyText(words);
    return { ok: true, popup: p, warning: risk ? `El texto ${risk}. En publicidad de hipotecas, una tasa, un pago o un enganche obliga a mostrar el APR y los términos completos (Reg Z). Revísalo con compliance o quita la cifra.` : null };
  });
  app.post('/api/site/popup/image', { preHandler: EDITORS }, async (req, reply) => {
    const file = await req.file();
    if (!file) return reply.code(400).send({ error: 'Selecciona una imagen' });
    const buf = await file.toBuffer();
    if (buf.length > 3 * 1024 * 1024) return reply.code(400).send({ error: 'La imagen pesa más de 3 MB. Comprímela antes de subirla.' });
    const mime = sniffImage(buf);
    if (!mime) return reply.code(400).send({ error: 'Formato no válido: usa PNG, JPG o WebP.' });
    const p = sitePopup();
    if (p.image) removeImage(p.image.split('?')[0].split('/').pop());
    const name = `popup-${Date.now().toString(36)}.${mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'}`;
    saveImage(name, buf, mime, by(req));
    p.image = `/web/assets/img/${name}`;
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run('site_popup', JSON.stringify(p));
    audit(req, 'upload', 'site_popup_image', null, { size: buf.length });
    return { ok: true, image: p.image };
  });
  app.delete('/api/site/popup/image', { preHandler: EDITORS }, async () => {
    const p = sitePopup();
    if (p.image) removeImage(p.image.split('/').pop());
    p.image = '';
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run('site_popup', JSON.stringify(p));
    return { ok: true };
  });

  app.post('/api/site/images/:name', { preHandler: EDITORS }, async (req, reply) => {
    const { name } = req.params;
    if (!siteImages().some((i) => i.name === name)) return reply.code(404).send({ error: 'Imagen no encontrada' });
    const file = await req.file();
    if (!file) return reply.code(400).send({ error: 'Selecciona una imagen' });
    const buf = await file.toBuffer();
    if (buf.length > 3 * 1024 * 1024) return reply.code(400).send({ error: 'La imagen pesa más de 3 MB. Comprímela antes de subirla.' });
    const mime = sniffImage(buf);
    if (!mime) return reply.code(400).send({ error: 'Formato no válido: usa PNG, JPG o WebP.' });
    saveImage(name, buf, mime, by(req));
    audit(req, 'upload', 'site_image', null, { name, size: buf.length });
    return { ok: true };
  });

  app.delete('/api/site/images/:name', { preHandler: EDITORS }, async (req) => {
    removeImage(req.params.name);
    audit(req, 'restore', 'site_image', null, { name: req.params.name });
    return { ok: true };
  });

  // ---------- sections, buttons and links ----------
  app.get('/api/site/pages/:page/layout', { preHandler: EDITORS }, async (req, reply) => {
    const sections = pageSections(req.params.page);
    if (!sections) return reply.code(404).send({ error: 'Página no encontrada' });
    return { sections, links: pageLinks(req.params.page) };
  });
  app.put('/api/site/pages/:page/layout', { preHandler: EDITORS }, async (req, reply) => {
    const { page } = req.params;
    const sections = pageSections(page); const links = pageLinks(page);
    if (!sections) return reply.code(404).send({ error: 'Página no encontrada' });
    const b = req.body || {}; const keys = new Set(sections.map((s) => s.key));
    const all = siteLayout(); const cur = all[page] || {};
    if (Array.isArray(b.order)) cur.order = b.order.filter((k) => keys.has(k));
    if (Array.isArray(b.hidden)) {
      cur.hidden = b.hidden.filter((k) => keys.has(k));
      if (cur.hidden.length >= keys.size) return reply.code(400).send({ error: 'La página debe tener al menos una sección visible.' });
    }
    if (b.links && typeof b.links === 'object') {
      const known = new Set(links.map((l) => l.href)); const out = { ...(cur.links || {}) };
      for (const [from, to] of Object.entries(b.links)) {
        if (!known.has(from)) continue;
        const v = String(to ?? '').trim();
        if (!v || v === from) { delete out[from]; continue; }
        if (!validHref(v)) return reply.code(400).send({ error: `Enlace no válido: “${v.slice(0, 60)}”. Usa https://…, /pagina o #seccion.` });
        out[from] = v;
      }
      cur.links = out;
    }
    all[page] = cur;
    db.prepare("INSERT INTO settings (key, value) VALUES ('site_layout', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(all));
    invalidateSite();
    audit(req, 'update', 'site_layout', null, { page, fields: Object.keys(b) });
    return { ok: true, sections: pageSections(page), links: pageLinks(page) };
  });

  // ---------- landing funnels and webinars ----------
  app.get('/api/site/landings', { preHandler: EDITORS }, async () => {
    const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    const visits = db.prepare('SELECT COALESCE(SUM(visits),0) n FROM funnel_stats WHERE funnel = ? AND day >= ?');
    const leads = db.prepare("SELECT COUNT(*) n FROM loans WHERE funnel = ? AND created_at >= datetime('now', '-30 days')");
    const off = String(getSettings().landings_off || '').split(',');
    return {
      landings: allLandings().map((l) => ({
        ...l, on: !off.includes(l.key),
        pages: l.pages.map((p) => ({ page: p, label: labelOf(p).split(' · ').pop(), url: `/web/${p}`, visits30: visits.get('web-' + p, since).n, leads30: leads.get('web-' + p).n })),
      })),
      webinars: webinarsOverview(), tz: WEBINAR_TZ,
    };
  });
  app.put('/api/site/landings/:key', { preHandler: EDITORS }, async (req, reply) => {
    const l = allLandings().find((x) => x.key === req.params.key);
    if (!l) return reply.code(404).send({ error: 'No existe' });
    const off = new Set(String(getSettings().landings_off || '').split(',').filter(Boolean));
    if (req.body?.on) off.delete(l.key); else off.add(l.key);
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run('landings_off', [...off].join(','));
    audit(req, 'update', 'site_landing', null, { landing: l.key, on: !!req.body?.on, by: by(req) });
    return { ok: true };
  });
  // "Duplicar embudo": a copy with its own address, texts, images, leads and (webinars) its own event. It starts switched off.
  const setSetting = (k, v) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, v);
  const offList = () => new Set(String(getSettings().landings_off || '').split(',').filter(Boolean));
  app.post('/api/site/landings/:key/duplicate', { preHandler: EDITORS }, async (req, reply) => {
    const src = allLandings().find((x) => x.key === req.params.key);
    if (!src) return reply.code(404).send({ error: 'No existe' });
    const name = String(req.body?.name || '').replace(/[<>]/g, '').trim().slice(0, 60);
    const key = String(req.body?.slug || '').trim().toLowerCase();
    if (name.length < 3) return reply.code(400).send({ error: 'Escribe un nombre para la copia.' });
    if (!/^[a-z](?:[a-z-]{0,18}[a-z])$/.test(key) || key.includes('--')) return reply.code(400).send({ error: 'La dirección debe tener de 2 a 20 letras minúsculas sin acentos, y guiones en medio (ej.: test-itin).' });
    const base = src.clone ? src.base : src.key;
    const roles = allLandings().find((l) => l.key === base).roles;
    const pages = roles.map((r) => key + r); const taken = new Set([...sitePages(), 'panel', 'admin', 'assets', 'agendar']);
    if (pages.some((p) => taken.has(p)) || getWebinar(key) || db.prepare('SELECT 1 FROM site_clones WHERE key = ?').get(key)) return reply.code(400).send({ error: 'Esa dirección ya está en uso. Elige otra.' });
    db.transaction(() => {
      db.prepare('INSERT INTO site_clones (key, name, base, source, created_by_name) VALUES (?,?,?,?,?)').run(key, name, base, src.key, by(req));
      const copy = db.prepare('INSERT INTO site_content (page, key, lang, value, updated_by_name, updated_at) SELECT ?, key, lang, value, ?, datetime(\'now\') FROM site_content WHERE page = ?');
      src.pages.forEach((p, i) => copy.run(pages[i], by(req), p));
      const lay = siteLayout(); let changed = false;
      src.pages.forEach((p, i) => { if (lay[p]) { lay[pages[i]] = JSON.parse(JSON.stringify(lay[p])); changed = true; } });
      if (changed) setSetting('site_layout', JSON.stringify(lay));
      const off = offList(); off.add(key); setSetting('landings_off', [...off].join(','));
      if (src.webinar) { const c = webinarConfig(src.webinar); setSetting('webinar_' + key, JSON.stringify({ ...c, zoom: '', replay: '' })); }
    })();
    invalidateSite();
    // Images the original had replaced: the copy starts with the same ones (and can change them on its own).
    for (const img of siteImages().filter((i) => i.replaced && i.pages.some((p) => src.pages.includes(p)))) {
      const o = imageOverride(img.name); if (o) saveImage(`c-${key}--${baseImage(img.name)}`, fs.readFileSync(o.file), o.mime, by(req));
    }
    audit(req, 'create', 'site_landing', null, { key, name, from: src.key, by: by(req) });
    return { ok: true, key, pages };
  });
  app.delete('/api/site/landings/:key', { preHandler: EDITORS }, async (req, reply) => {
    const l = allLandings().find((x) => x.key === req.params.key && x.clone);
    if (!l) return reply.code(404).send({ error: 'Solo se pueden eliminar las copias.' });
    db.transaction(() => {
      db.prepare('DELETE FROM site_clones WHERE key = ?').run(l.key);
      for (const p of l.pages) db.prepare('DELETE FROM site_content WHERE page = ?').run(p);
      const lay = siteLayout(); for (const p of l.pages) delete lay[p]; setSetting('site_layout', JSON.stringify(lay));
      const off = offList(); off.delete(l.key); setSetting('landings_off', [...off].join(','));
      db.prepare('DELETE FROM settings WHERE key = ?').run('webinar_' + l.key);
    })();
    for (const r of db.prepare("SELECT name FROM site_images WHERE name LIKE ?").all(`c-${l.key}--%`)) removeImage(r.name);
    invalidateSite();
    audit(req, 'delete', 'site_landing', null, { key: l.key, name: l.name, by: by(req) });
    return { ok: true };
  });

  app.put('/api/site/webinars/:key', { preHandler: EDITORS }, async (req, reply) => {
    const r = saveWebinar(req.params.key, req.body || {});
    if (r.error) return reply.code(400).send({ error: r.error });
    invalidateSite();
    audit(req, 'update', 'site_webinar', null, { webinar: req.params.key, start: r.config.start, by: by(req) });
    return { ok: true };
  });

  // ---------- announcement bar, custom CSS, reviews ----------
  app.get('/api/site/extras', { preHandler: EDITORS }, async () => {
    const s = getSettings();
    return {
      announce: siteAnnounce(), css: s.site_custom_css || '',
      reviews: db.prepare('SELECT * FROM reviews ORDER BY sort, id DESC').all(), site_reviews: s.site_reviews !== '0', review_url: s.review_url || '',
    };
  });
  app.put('/api/site/extras', { preHandler: EDITORS, bodyLimit: 128 * 1024 }, async (req, reply) => {
    const b = req.body || {}; const up = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    const clip = (v, n) => String(v ?? '').replace(/<[^>]*>/g, '').replace(/[<>]/g, '').trim().slice(0, n);
    const sets = [];
    if (b.announce) {
      const a = b.announce; const link = String(a.link || '').trim();
      if (link && !validHref(link)) return reply.code(400).send({ error: 'El enlace del anuncio debe empezar con https://, / o #.' });
      if (a.on && !clip(a.es, 200)) return reply.code(400).send({ error: 'Escribe el texto del anuncio en español.' });
      sets.push(['site_announce', JSON.stringify({ on: !!a.on, es: clip(a.es, 200), en: clip(a.en, 200), pt: clip(a.pt, 200), link, style: a.style === 'dark' ? 'dark' : 'gold' })]);
    }
    if ('css' in b) {
      const css = String(b.css ?? '');
      if (css.length > 50000) return reply.code(400).send({ error: 'El CSS es demasiado largo (máximo 50 000 caracteres).' });
      if (/<\/?(style|script)|@import|javascript:|expression\s*\(/i.test(css)) return reply.code(400).send({ error: 'El CSS no puede llevar <style>, <script>, @import ni javascript:.' });
      sets.push(['site_custom_css', css.trim()]);
    }
    if ('site_reviews' in b) sets.push(['site_reviews', b.site_reviews ? '1' : '0']);
    if ('review_url' in b) {
      const u = String(b.review_url || '').trim();
      if (u && !/^https:\/\/[^\s"'<>]+$/.test(u)) return reply.code(400).send({ error: 'El enlace de Google debe empezar con https://' });
      sets.push(['review_url', u]);
    }
    db.transaction(() => { for (const [k, v] of sets) up.run(k, v); })();
    invalidateSite();
    audit(req, 'update', 'site_extras', null, { fields: sets.map((x) => x[0]) });
    return { ok: true };
  });

  const rclip = (v, n) => String(v ?? '').trim().slice(0, n);
  const reviewFields = (d) => ({ name: rclip(d.name, 80), city: rclip(d.city, 60) || null, rating: Math.min(5, Math.max(1, Number(d.rating) || 5)), body: rclip(d.body, 1200), lang: d.lang === 'en' ? 'en' : 'es', source: rclip(d.source, 40) || 'Google', published: d.published === false || d.published === 0 ? 0 : 1, sort: Number(d.sort) || 0 });
  app.post('/api/site/reviews', { preHandler: EDITORS }, async (req, reply) => {
    const f = reviewFields(req.body || {});
    if (!f.name || f.body.length < 10) return reply.code(400).send({ error: 'Escribe el nombre y la reseña.' });
    const id = db.prepare('INSERT INTO reviews (name, city, rating, body, lang, source, published, sort) VALUES (@name, @city, @rating, @body, @lang, @source, @published, @sort)').run(f).lastInsertRowid;
    invalidateSite(); audit(req, 'create', 'review', id);
    return { ok: true, id };
  });
  app.put('/api/site/reviews/:id', { preHandler: EDITORS }, async (req, reply) => {
    const f = reviewFields(req.body || {});
    if (!f.name || f.body.length < 10) return reply.code(400).send({ error: 'Escribe el nombre y la reseña.' });
    db.prepare('UPDATE reviews SET name = @name, city = @city, rating = @rating, body = @body, lang = @lang, source = @source, published = @published, sort = @sort WHERE id = @id').run({ ...f, id: Number(req.params.id) });
    invalidateSite(); audit(req, 'update', 'review', Number(req.params.id));
    return { ok: true };
  });
  app.delete('/api/site/reviews/:id', { preHandler: EDITORS }, async (req) => {
    db.prepare('DELETE FROM reviews WHERE id = ?').run(req.params.id); invalidateSite(); audit(req, 'delete', 'review', req.params.id);
    return { ok: true };
  });
}
