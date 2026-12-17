// White label: every brand text (company, advisor, NMLS, partner lender, colors, modules) comes from Ajustes → Marca.
// The original install keeps Tony's values (preset by the migration); a fresh install starts neutral and opens the setup wizard.
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { getSettings } from './db.js';

/** The values the original code, website and images were written with. The website replaces them at serve time. */
export const ORIGINAL = {
  company: 'Tony Valdes Loans', advisor: 'Tony Valdes', short: 'Tony', advisorNmls: '1593970', partner: 'Loan Factory', partnerNmls: '320841',
  direct: 'TVL Direct', realestate: 'Tony Valdes Real Estate', prefix: 'TVL', domain: 'tonyvaldesloans.com',
};
export const THEMES = ['gold', 'blue', 'green', 'red', 'purple', 'teal'];
export const MODULES = [
  { key: 'mod_realestate', label: 'Bienes raíces (pipeline de compradores y vendedores)' },
  { key: 'mod_social', label: 'Redes sociales (calendario y comentarios de Facebook / Instagram)' },
  { key: 'mod_web', label: 'Página web pública y su panel' },
  { key: 'mod_investor', label: 'Herramientas de inversionista (analizador de deals)' },
];

export function brand(s = getSettings()) {
  const company = (s.company_name || '').trim() || 'Mi Empresa';
  const advisor = (s.brand_advisor || '').trim() || company;
  const short = (s.brand_advisor_short || '').trim() || advisor.split(/\s+/)[0];
  const advisorNmls = (s.brand_advisor_nmls || '').trim();
  const partner = (s.brand_partner || '').trim();
  const partnerNmls = (s.brand_partner_nmls || '').trim();
  const direct = (s.brand_direct || '').trim() || `${company} Direct`;
  const realestate = (s.brand_realestate || '').trim() || `${advisor} Real Estate`;
  const prefix = ((s.brand_prefix || '').trim() || 'LN').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'LN';
  const nmlsAdv = advisorNmls ? ` (NMLS #${advisorNmls})` : '';
  const nmlsPartner = partnerNmls ? ` (NMLS #${partnerNmls})` : '';
  const mod = (k) => s[k] !== '0';
  return {
    company, advisor, short, advisorNmls, partner, partnerNmls, direct, realestate, prefix,
    tagline: s.company_tagline || '', phone: s.company_phone || '', email: s.company_email || '', website: s.company_website || '', address: s.company_address || '',
    theme: THEMES.includes(s.brand_theme) ? s.brand_theme : 'gold',
    setupDone: s.brand_setup_done !== '0',
    modules: { realestate: mod('mod_realestate'), social: mod('mod_social'), web: mod('mod_web'), investor: mod('mod_investor') },
    /** "el equipo del Loan Officer X (NMLS #…), que trabaja con Y (NMLS #…)" */
    team: `el equipo del Loan Officer ${advisor}${nmlsAdv}${partner ? `, que trabaja con ${partner}${nmlsPartner}` : ''}`,
    /** "X, Loan Officer de Empresa (con Y)" */
    signature: `${advisor}, Loan Officer de ${company}${partner ? ` (con ${partner})` : ''}`,
    routeA: `Ruta A · ${partner || 'Agency'}`, routeB: `Ruta B · ${direct}`,
    agencyLabel: `Conventional${partner ? ` (${partner})` : ''}`,
    nonqmOption: `${prefix} (Non-QM)`, agencyOption: partner || 'Agency (Conventional)',
  };
}

/** Public subset (website, public pages, login). */
export function publicBrand() {
  const b = brand();
  return {
    company: b.company, advisor: b.advisor, short: b.short, advisorNmls: b.advisorNmls, partner: b.partner, partnerNmls: b.partnerNmls,
    tagline: b.tagline, phone: b.phone, email: b.email, website: b.website, address: b.address, theme: b.theme, modules: b.modules, v: assetVersion(b),
  };
}

// ---------- logo / icon overrides (data volume, never in the code) ----------
export const BRAND_DIR = path.join(config.dataDir, 'brand');
/** Which uploaded image answers each /brand/ file: the wide logo, or the square mark (also used for every icon size). */
export const BRAND_FILES = { 'logo.png': 'logo', 'mark.png': 'mark', 'favicon-64.png': 'mark', 'icon-192.png': 'mark', 'icon-512.png': 'mark', 'apple-touch-icon.png': 'mark' };
export const isOriginalBrand = () => brand().company === ORIGINAL.company;
export function brandAsset(file) {
  const kind = BRAND_FILES[file]; if (!kind) return null;
  for (const k of kind === 'logo' ? ['logo', 'mark'] : ['mark', 'logo']) {
    const f = path.join(BRAND_DIR, k);
    if (fs.existsSync(f)) { const buf = fs.readFileSync(f); return { buf, mime: sniffMime(buf) || 'image/png' }; }
  }
  if (isOriginalBrand()) return null; // the original images shipped with the code
  return { buf: Buffer.from(placeholderSvg(kind)), mime: 'image/svg+xml' };
}
const COLORS = { gold: '#c9981f', blue: '#3b82f6', green: '#10b981', red: '#f43f5e', purple: '#8b5cf6', teal: '#14b8a6' };
function placeholderSvg(kind) {
  const b = brand(); const c = COLORS[b.theme] || COLORS.gold;
  const ini = b.company.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase().replace(/[^A-Z0-9ÁÉÍÓÚÑ]/g, '') || 'CRM';
  const x = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  if (kind === 'mark') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="${c}"/><text x="256" y="256" dy=".35em" text-anchor="middle" font-family="Montserrat,Arial,sans-serif" font-weight="800" font-size="${ini.length > 2 ? 150 : 220}" fill="#fff">${x(ini)}</text></svg>`;
  const name = b.company.slice(0, 32); const w = Math.max(400, 175 + Math.round(name.length * 30));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 160"><rect x="0" y="16" width="128" height="128" rx="30" fill="${c}"/><text x="64" y="80" dy=".35em" text-anchor="middle" font-family="Montserrat,Arial,sans-serif" font-weight="800" font-size="56" fill="#fff">${x(ini)}</text><text x="152" y="80" dy=".35em" font-family="Montserrat,Arial,sans-serif" font-weight="800" font-size="46" fill="${c}">${x(name)}</text></svg>`;
}
export function sniffMime(buf) {
  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 12 && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}
export const hasUpload = (kind) => fs.existsSync(path.join(BRAND_DIR, kind));
export function saveUpload(kind, buf) { fs.mkdirSync(BRAND_DIR, { recursive: true }); fs.writeFileSync(path.join(BRAND_DIR, kind), buf); }
export function removeUpload(kind) { try { fs.unlinkSync(path.join(BRAND_DIR, kind)); } catch { /* none */ } }

/** Changes whenever the logo, icon, name or color change (cache-busting for /brand/*). */
function assetVersion(b) {
  let m = 0; for (const k of ['logo', 'mark']) { try { m = Math.max(m, fs.statSync(path.join(BRAND_DIR, k)).mtimeMs); } catch { /* none */ } }
  let h = 0; for (const ch of `${b.company}|${b.theme}|${m}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h.toString(36);
}
