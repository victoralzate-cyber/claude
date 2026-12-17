// Lenders catalog: who takes which scenario, with notes and restrictions (business data only, no personal contacts).
import { db, getSettings } from './db.js';
import { LENDER_CATEGORIES } from './domain.js';
import { brand } from './brand.js';

const SEED = [
  { name: 'Champions Funding', category: 'nonqm', programs: 'DSCR 1–4 unidades, DSCR 5–8 unidades', foreign_national: 0,
    notes: '1–4 unidades: DSCR hasta No-Ratio (<0.75), $125k–$3M. 5–8 unidades: DSCR ≥ 1.00, $400k–$2M. Acepta Non-Permanent Resident con crédito en EE. UU.',
    restrictions: 'NO Foreign National.' },
  { name: 'Visio Lending', category: 'nonqm', programs: 'Rental360 DSCR (renta largo plazo y corto plazo)', foreign_national: 0,
    notes: 'Renta largo plazo: DSCR mínimo 0.80. Renta corto plazo (STR): DSCR mínimo 1.00.',
    restrictions: 'Solo ciudadanos y residentes permanentes. No presta en AK, MN, NE, NV, ND, OR, SD, UT, VT.' },
  { name: 'LendZ Financial', category: 'nonqm', programs: 'DSCR, Bank Statement, P&L, 1099, WVOE, Asset Utilization, Full Doc, Foreign National, Non-Permanent Resident', foreign_national: 1,
    notes: 'Underwriting manual + ATR. Foreign National: solo inversión con DSCR, cuenta en EE. UU./ACH/reservas/affidavit. NPR: H1B, L1, O1, TN, DACA/EAD. STR con AirDNA + 20% de gastos.',
    restrictions: 'FN sin gift ni POA. Prohibido Philadelphia; no elegible Baltimore, Puerto Rico, Guam, USVI. Polk, Lee y Charlotte (FL): −5% LTV.' },
  { name: 'Logan Finance', category: 'nonqm', programs: 'Open Road DSCR, Legacy DSCR, Foreign National', foreign_national: 1,
    notes: 'Solo inversión/DSCR. Open Road: ciudadanos/residentes, DSCR ≥ 1.00 o 0.75–0.99. Legacy DSCR: NPR con visa + SSN (tiers Elite/Standard/Low Ratio). Foreign National: sin score, activos extranjeros, 2da vivienda + inversión, primer comprador permitido, 12 meses de reservas.',
    restrictions: 'Open Road: sin primer comprador, sin rural; STR máx. $1.5M / 70% LTV / 700 FICO.' },
  { name: '{partner}', category: 'agency', programs: 'Convencional, FHA, VA, USDA, Jumbo', foreign_national: 0,
    notes: 'Ruta A: vivienda principal. Préstamos tradicionales a través de {partner}.', restrictions: '' },
];

export function seedLenders() {
  if (getSettings().lenders_seeded || db.prepare('SELECT 1 FROM lenders').get()) return;
  db.transaction(() => {
    const partner = brand().partner;
    SEED.filter((l) => partner || l.name !== '{partner}').map((l) => ({ ...l, name: l.name.replace('{partner}', partner), notes: l.notes.replace('{partner}', partner) })).forEach((l, i) => db.prepare('INSERT INTO lenders (name, category, programs, notes, restrictions, foreign_national, position) VALUES (?,?,?,?,?,?,?)')
      .run(l.name, l.category, l.programs, l.notes, l.restrictions, l.foreign_national, i));
    db.prepare("INSERT INTO settings (key, value) VALUES ('lenders_seeded', '1') ON CONFLICT(key) DO UPDATE SET value = '1'").run();
  })();
}

const ORDER = Object.keys(LENDER_CATEGORIES);
export const listLenders = (all = false) => db.prepare(`SELECT l.*, (SELECT COUNT(*) FROM loans x WHERE lower(x.lender) = lower(l.name) AND x.status IN ('active','on_hold')) AS active_loans
  FROM lenders l ${all ? '' : 'WHERE active = 1'}`).all().sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category) || a.position - b.position || a.name.localeCompare(b.name));
