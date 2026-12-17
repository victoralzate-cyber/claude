// Ajustes → Marca (white label): company, advisor, partner lender, colors, logo, modules and the first-run setup wizard.
import { db, audit, getSettings } from '../db.js';
import { requireUser } from '../auth.js';
import { brand, publicBrand, THEMES, MODULES, hasUpload, saveUpload, removeUpload, sniffMime, isOriginalBrand } from '../brand.js';
import { invalidateSite, siteImages } from '../site.js';

const ADMIN = requireUser(['admin']);
const STAFF = requireUser();
const TEXT = {
  company_name: 80, company_tagline: 140, company_phone: 30, company_email: 120, company_website: 120, company_address: 200, company_nmls: 20,
  brand_advisor: 80, brand_advisor_short: 30, brand_advisor_nmls: 20, brand_partner: 80, brand_partner_nmls: 20, brand_direct: 60, brand_realestate: 80, brand_prefix: 6,
  social_hashtags: 300,
};
const clean = (v, n) => String(v ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

export function brandState() {
  const s = getSettings(); const imgs = siteImages();
  return {
    values: Object.fromEntries([...Object.keys(TEXT), 'brand_theme', ...MODULES.map((m) => m.key)].map((k) => [k, s[k] ?? ''])),
    brand: brand(s), themes: THEMES, modules: MODULES, original: isOriginalBrand(),
    uploads: { logo: hasUpload('logo'), mark: hasUpload('mark') },
    siteImages: { total: imgs.length, replaced: imgs.filter((i) => i.replaced).length },
    users: db.prepare("SELECT COUNT(*) n FROM users WHERE role <> 'web'").get().n,
  };
}

export default async function brandRoutes(app) {
  app.get('/api/public/brand', async (req, reply) => { reply.header('Cache-Control', 'no-cache'); return publicBrand(); });
  app.get('/api/brand', { preHandler: STAFF }, async () => brandState());

  app.put('/api/brand', { preHandler: ADMIN }, async (req, reply) => {
    const b = req.body || {}; const out = {};
    for (const [k, n] of Object.entries(TEXT)) if (k in b) out[k] = clean(b[k], n);
    if ('brand_prefix' in out) out.brand_prefix = out.brand_prefix.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if ('company_name' in out && !out.company_name) return reply.code(400).send({ error: 'El nombre de la empresa es obligatorio.' });
    for (const k of ['company_nmls', 'brand_advisor_nmls', 'brand_partner_nmls']) if (out[k] && !/^\d{3,12}$/.test(out[k])) return reply.code(400).send({ error: 'El NMLS lleva solo números.' });
    if (b.brand_theme) { if (!THEMES.includes(b.brand_theme)) return reply.code(400).send({ error: 'Color no válido' }); out.brand_theme = b.brand_theme; }
    for (const m of MODULES) if (m.key in b) out[m.key] = b[m.key] === '0' || b[m.key] === false || b[m.key] === 0 ? '0' : '1';
    if (b.finish) {
      const s = { ...getSettings(), ...out };
      if (!clean(s.company_name, 80) || !clean(s.brand_advisor, 80)) return reply.code(400).send({ error: 'Completa el nombre de la empresa y del Loan Officer.' });
      out.brand_setup_done = '1';
    }
    const ins = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    db.transaction(() => { for (const [k, v] of Object.entries(out)) ins.run(k, v); })();
    invalidateSite();
    audit(req, b.finish ? 'brand_setup' : 'update', 'brand', null, { keys: Object.keys(out) });
    return brandState();
  });

  app.post('/api/brand/:kind', { preHandler: ADMIN }, async (req, reply) => {
    const { kind } = req.params; if (!['logo', 'mark'].includes(kind)) return reply.code(404).send({ error: 'No existe' });
    const file = await req.file(); if (!file) return reply.code(400).send({ error: 'Selecciona una imagen' });
    const buf = await file.toBuffer();
    if (buf.length > 2 * 1024 * 1024) return reply.code(400).send({ error: 'La imagen pesa más de 2 MB.' });
    if (!sniffMime(buf)) return reply.code(400).send({ error: 'Formato no válido: usa PNG (mejor con fondo transparente), JPG o WebP.' });
    saveUpload(kind, buf); invalidateSite();
    audit(req, 'upload', 'brand', null, { kind, size: buf.length });
    return brandState();
  });
  app.delete('/api/brand/:kind', { preHandler: ADMIN }, async (req, reply) => {
    const { kind } = req.params; if (!['logo', 'mark'].includes(kind)) return reply.code(404).send({ error: 'No existe' });
    removeUpload(kind); invalidateSite(); audit(req, 'restore', 'brand', null, { kind });
    return brandState();
  });
}
