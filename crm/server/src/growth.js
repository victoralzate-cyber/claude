// Growth tools: refinance monitor and rate alerts, client referrals, lead-magnet guides, reviews,
// birthday / home-anniversary messages and email campaigns (newsletter).
import { db, getSettings } from './db.js';
import { config } from './config.js';
import { token, signRef } from './crypto.js';
import { loanContext, renderTemplate, sendMessage, channelsAvailable, sendBulkEmail } from './notify.js';
import { logActivity } from './loans.js';

const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
export const localNow = (tz) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24 };
};
const firstLo = () => db.prepare("SELECT id FROM users WHERE active = 1 AND role IN ('lo','admin') ORDER BY role = 'lo' DESC, id LIMIT 1").get()?.id ?? null;
const task = (loanId, title, assigned, priority = 'normal', notes = null) =>
  db.prepare("INSERT INTO tasks (loan_id, title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,date('now'),?,?,1)").run(loanId ?? null, title, notes, priority, assigned ?? firstLo());

// ---------- refinance math ----------
export const payment = (rate, months, principal) => {
  const r = rate / 1200;
  return r ? (principal * r) / (1 - (1 + r) ** -months) : principal / months;
};
function balanceAfter(rate, months, principal, paid) {
  const r = rate / 1200;
  if (!r) return principal * (1 - paid / months);
  return (principal * ((1 + r) ** months - (1 + r) ** paid)) / ((1 + r) ** months - 1);
}
const monthsSince = (d) => {
  if (!d) return 0;
  const a = new Date(d + 'T12:00:00Z'), b = new Date();
  return Math.max(0, (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth());
};

/** Closed loans whose rate is at least `refi_threshold` above today's market rate (set by the LO in Crecimiento). */
export function refiOpportunities() {
  const s = getSettings();
  const market = num(s.market_rate_30y), threshold = num(s.refi_threshold) ?? 0.75;
  if (!market) return { market: null, threshold, rows: [] };
  const loans = db.prepare(`SELECT l.id, l.number, l.rate, l.amount, l.term_months, l.funded_date, l.closing_date, l.program, l.lo_id,
      b.id AS borrower_id, b.first_name, b.last_name, b.phone, b.email, b.opt_out, f.flagged_at
    FROM loans l JOIN borrowers b ON b.id = l.borrower_id LEFT JOIN refi_flags f ON f.loan_id = l.id
    WHERE l.status = 'closed' AND l.rate IS NOT NULL AND l.amount > 0 AND l.rate - ? >= ?`).all(market, threshold);
  const rows = loans.map((l) => {
    const term = l.term_months || 360, paid = Math.min(term - 1, monthsSince(l.funded_date || l.closing_date));
    const bal = balanceAfter(l.rate, term, l.amount, paid), left = term - paid;
    const savings = payment(l.rate, left, bal) - payment(market, left, bal);
    return { ...l, balance: Math.round(bal), months_left: left, savings: Math.round(savings), diff: +(l.rate - market).toFixed(3) };
  }).sort((a, b) => b.savings - a.savings);
  return { market, threshold, rows };
}

// ---------- rate alerts (/alerta-tasa) ----------
export function addRateWatch(loanId, d) {
  db.prepare('INSERT INTO rate_watch (loan_id, name, email, phone, current_rate, balance, target_rate) VALUES (?,?,?,?,?,?,?)')
    .run(loanId, d.name || null, d.email || null, d.phone || null, num(d.current_rate), num(d.balance), num(d.target_rate));
}
export function rateWatchers() {
  const market = num(getSettings().market_rate_30y);
  return db.prepare(`SELECT w.*, l.number, l.stage, l.status FROM rate_watch w LEFT JOIN loans l ON l.id = w.loan_id WHERE w.active = 1 ORDER BY w.id DESC LIMIT 300`).all()
    .map((w) => ({ ...w, ready: !!market && ((w.target_rate && market <= w.target_rate) || (w.current_rate && w.current_rate - market >= (num(getSettings().refi_threshold) ?? 0.75))) }));
}

const ALERT_TEXT = {
  es: 'Hola {nombre} 👋 Buenas noticias: la tasa de referencia a 30 años está en {mercado}% y tú pagas {actual}%. Con tu saldo podrías ahorrar unos ${ahorro} al mes. ¿Lo revisamos sin compromiso? Respóndeme aquí o llama al {lo_telefono}.\n\nTasa de referencia, no es una oferta: sujeta a aprobación de crédito y costos de cierre.\n— {lo_nombre}, {empresa}',
  en: 'Hi {nombre} 👋 Good news: the 30-year reference rate is at {mercado}% and you pay {actual}%. With your balance you could save about ${ahorro} a month. Want to review it, no strings attached? Reply here or call {lo_telefono}.\n\nReference rate, not an offer: subject to credit approval and closing costs.\n— {lo_nombre}, {empresa}',
};

// ---------- referrals ----------
export function ensureRefCode(borrowerId) {
  const b = db.prepare('SELECT ref_code, first_name FROM borrowers WHERE id = ?').get(borrowerId);
  if (!b) return null;
  if (b.ref_code) return b.ref_code;
  const base = String(b.first_name || 'amigo').normalize('NFD').replace(/[^\w]/g, '').toLowerCase().slice(0, 12) || 'amigo';
  for (let i = 0; i < 20; i++) {
    const code = `${base}-${token(4).replace(/[^a-z0-9]/gi, '').slice(0, 5).toLowerCase()}`;
    try { db.prepare('UPDATE borrowers SET ref_code = ? WHERE id = ? AND ref_code IS NULL').run(code, borrowerId); return code; } catch { /* collision: retry */ }
  }
  return null;
}
export const referralUrl = (code) => (code ? `${config.publicUrl}/ref/${code}` : null);
export const referrerByCode = (code) => (/^[\w-]{3,40}$/.test(code || '') ? db.prepare('SELECT id, first_name FROM borrowers WHERE ref_code = ?').get(code) : null);

/** Called after a referred friend becomes a lead: credit the referrer and remind the LO to thank them. */
export function creditReferral(newLoanId, referrerId) {
  const ref = db.prepare('SELECT id, first_name, last_name FROM borrowers WHERE id = ?').get(referrerId);
  if (!ref) return;
  const l = db.prepare('SELECT l.borrower_id, l.lo_id, b.first_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(newLoanId);
  db.prepare('UPDATE borrowers SET referred_by_borrower_id = ? WHERE id = ? AND id <> ?').run(referrerId, l.borrower_id, referrerId);
  const refLoan = db.prepare('SELECT id FROM loans WHERE borrower_id = ? ORDER BY id DESC LIMIT 1').get(referrerId);
  if (refLoan) logActivity(refLoan.id, 'note', `🎁 Refirió a ${l.first_name} (nuevo lead)`, { actor: 'Programa de referidos' });
  logActivity(newLoanId, 'note', `Referido por ${ref.first_name} ${ref.last_name}`.trim(), { actor: 'Programa de referidos' });
  const reward = getSettings().referral_reward;
  task(refLoan?.id ?? newLoanId, `🎁 Agradecer a ${ref.first_name} por referir a ${l.first_name}${reward ? ` (${reward})` : ''}`, l.lo_id);
}

export function topReferrers() {
  return db.prepare(`SELECT r.id, r.first_name, r.last_name, r.ref_code, COUNT(b.id) AS referred,
      SUM(EXISTS (SELECT 1 FROM loans l WHERE l.borrower_id = b.id AND l.status = 'closed')) AS closed
    FROM borrowers b JOIN borrowers r ON r.id = b.referred_by_borrower_id GROUP BY r.id ORDER BY referred DESC, closed DESC LIMIT 20`).all();
}

// ---------- lead-magnet guides ----------
export const GUIDES = [
  {
    slug: 'primera-casa', icon: '🏡', program: 'fha', first_time: 'Sí', sequence: 'nutricion',
    es: {
      title: 'Guía del comprador primerizo', subtitle: 'De cero a las llaves de tu casa: pasos, números y errores que debes evitar.',
      sections: [
        { h: '1. Cuánto necesitas de inicial', items: ['FHA: desde 3.5% de inicial con puntaje de 580 o más.', 'Convencional: desde 3% para primerizos que califican.', 'VA y USDA: 0% de inicial si calificas (veteranos / zonas elegibles).', 'Programas de ayuda para el pago inicial (DPA) pueden cubrir parte de la inicial o los costos de cierre.'] },
        { h: '2. Los costos que casi nadie te explica', items: ['Costos de cierre: normalmente entre 2% y 5% del precio.', 'Reservas: algunos programas piden 1 o 2 pagos mensuales en la cuenta.', 'Inspección y avalúo: se pagan durante el proceso.', 'El vendedor puede contribuir a tus costos si se negocia en el contrato.'] },
        { h: '3. Cómo se calcula lo que puedes comprar', items: ['El lender mira tu deuda total vs. ingreso (DTI). Muchos programas aceptan hasta 43%–50%.', 'Tu pago incluye capital, interés, impuestos, seguro (y PMI/MIP si aplica).', 'Usa la calculadora para ver tu pago estimado antes de buscar casa.'] },
        { h: '4. Documentos que vas a necesitar', items: ['ID con foto vigente.', 'Talonarios de pago de los últimos 30 días y W-2 de 2 años (o declaraciones si eres independiente).', 'Estados de cuenta bancarios de 2 meses.', 'Explicación de depósitos grandes que no sean tu salario.'] },
        { h: '5. Errores que pueden tumbar tu aprobación', items: ['Abrir tarjetas o financiar un carro durante el proceso.', 'Cambiar de trabajo sin avisar a tu Loan Officer.', 'Mover dinero en efectivo sin poder documentarlo.', 'Atrasarte en cualquier pago mientras compras.'] },
      ],
      cta: 'Pre-califica en 2 minutos y recibe tu plan personalizado.',
    },
    en: {
      title: 'First-time homebuyer guide', subtitle: 'From zero to your keys: steps, numbers and mistakes to avoid.',
      sections: [
        { h: '1. How much you need for down payment', items: ['FHA: from 3.5% down with a 580+ score.', 'Conventional: from 3% for qualifying first-time buyers.', 'VA and USDA: 0% down if you qualify (veterans / eligible areas).', 'Down payment assistance (DPA) can cover part of the down payment or closing costs.'] },
        { h: '2. Costs nobody explains', items: ['Closing costs: usually 2%–5% of the price.', 'Reserves: some programs require 1–2 monthly payments in the bank.', 'Inspection and appraisal are paid during the process.', 'The seller can contribute to your costs if negotiated in the contract.'] },
        { h: '3. How buying power is calculated', items: ['Lenders look at total debt vs. income (DTI). Many programs allow 43%–50%.', 'Your payment includes principal, interest, taxes, insurance (and PMI/MIP if it applies).', 'Use the calculator to see your estimated payment before you shop.'] },
        { h: '4. Documents you will need', items: ['Valid photo ID.', 'Last 30 days of pay stubs and 2 years of W-2s (or tax returns if self-employed).', '2 months of bank statements.', 'Letters explaining large non-payroll deposits.'] },
        { h: '5. Mistakes that can kill your approval', items: ['Opening cards or financing a car during the process.', 'Changing jobs without telling your Loan Officer.', 'Moving cash you cannot document.', 'Missing any payment while you buy.'] },
      ],
      cta: 'Pre-qualify in 2 minutes and get your personalized plan.',
    },
  },
  {
    slug: 'credito', icon: '📈', program: 'fha', sequence: 'credito',
    es: {
      title: 'Plan de 90 días para subir tu crédito', subtitle: 'Lo que realmente mueve tu puntaje para calificar a una casa.',
      sections: [
        { h: '1. Qué pesa en tu puntaje', items: ['Historial de pagos (el factor más importante).', 'Uso de tus tarjetas: mantén cada tarjeta por debajo de 30% (ideal menos de 10%).', 'Antigüedad de tus cuentas: no cierres tus tarjetas más viejas.', 'Consultas nuevas y tipos de crédito pesan menos.'] },
        { h: '2. Semana 1–2', items: ['Descarga tus 3 reportes gratis en annualcreditreport.com.', 'Disputa errores (cuentas que no son tuyas, pagos marcados tarde por error).', 'Pon todos tus pagos en automático.'] },
        { h: '3. Mes 1–2', items: ['Baja los balances de tus tarjetas antes de la fecha de cierre del estado de cuenta.', 'Pide un aumento de límite sin consulta dura si tu banco lo permite.', 'Si no tienes crédito, abre una tarjeta asegurada y úsala poco.'] },
        { h: '4. Mes 3', items: ['Revisa tu avance con tu Loan Officer (sin afectar tu puntaje con consultas innecesarias).', 'No abras cuentas nuevas antes de aplicar.', 'Junta tus documentos para pre-aprobarte.'] },
      ],
      cta: 'Te ayudamos a revisar tu caso y armar tu plan sin costo.',
    },
    en: {
      title: '90-day credit plan', subtitle: 'What really moves your score to qualify for a home.',
      sections: [
        { h: '1. What drives your score', items: ['Payment history (the biggest factor).', 'Card utilization: keep each card under 30% (ideally under 10%).', 'Account age: do not close your oldest cards.', 'New inquiries and credit mix weigh less.'] },
        { h: '2. Weeks 1–2', items: ['Get your 3 free reports at annualcreditreport.com.', 'Dispute errors (accounts that are not yours, late payments reported by mistake).', 'Put every payment on autopay.'] },
        { h: '3. Months 1–2', items: ['Pay card balances down before the statement closing date.', 'Ask for a credit-limit increase without a hard pull if your bank allows it.', 'No credit yet? Open a secured card and use it lightly.'] },
        { h: '4. Month 3', items: ['Review your progress with your Loan Officer (no unnecessary hard pulls).', 'Do not open new accounts before applying.', 'Gather your documents to get pre-approved.'] },
      ],
      cta: 'We will review your case and build your plan at no cost.',
    },
  },
  {
    slug: 'inversionista-dscr', icon: '🏢', program: 'dscr', occupancy: 'investment', sequence: 'nutricion',
    es: {
      title: 'Guía DSCR para invertir en rentas', subtitle: 'Califica con la renta de la propiedad, no con tus taxes.',
      sections: [
        { h: '1. Qué es el DSCR', items: ['DSCR = renta mensual ÷ pago total de la propiedad (capital, interés, impuestos, seguro y HOA).', 'Muchos lenders buscan 1.0 o más; algunos aceptan menos con más inicial.', 'No se usan tus talonarios ni tus declaraciones de impuestos.'] },
        { h: '2. Números típicos', items: ['Inicial: normalmente desde 20%–25%.', 'Puntaje: muchos programas empiezan alrededor de 660–680.', 'Reservas: varios meses de pago en tus cuentas.', 'Puedes comprar a nombre de tu LLC.'] },
        { h: '3. Renta larga vs. renta corta', items: ['Renta larga: se usa el contrato o el estimado de renta del avalúo.', 'Renta corta (Airbnb): algunos programas usan el historial o un estimado de mercado.', 'Revisa siempre las reglas de la ciudad y del HOA para rentas cortas.'] },
        { h: '4. Cómo analizar un deal en 5 minutos', items: ['Renta estimada − (pago + gastos + vacancia) = flujo mensual.', 'Cash-on-cash = flujo anual ÷ efectivo invertido.', 'Usa la calculadora DSCR antes de ofertar.'] },
      ],
      cta: 'Envíanos el deal y te decimos si califica con DSCR.',
    },
    en: {
      title: 'DSCR guide for rental investors', subtitle: 'Qualify with the property’s rent, not your tax returns.',
      sections: [
        { h: '1. What DSCR is', items: ['DSCR = monthly rent ÷ total property payment (principal, interest, taxes, insurance and HOA).', 'Many lenders look for 1.0 or higher; some accept less with more down.', 'No pay stubs or tax returns are used.'] },
        { h: '2. Typical numbers', items: ['Down payment: usually from 20%–25%.', 'Score: many programs start around 660–680.', 'Reserves: several months of payments in your accounts.', 'You can buy in your LLC’s name.'] },
        { h: '3. Long-term vs. short-term rental', items: ['Long-term: the lease or the appraiser’s rent estimate is used.', 'Short-term (Airbnb): some programs use history or a market estimate.', 'Always check city and HOA rules for short-term rentals.'] },
        { h: '4. Analyze a deal in 5 minutes', items: ['Estimated rent − (payment + expenses + vacancy) = monthly cash flow.', 'Cash-on-cash = annual cash flow ÷ cash invested.', 'Use the DSCR calculator before making an offer.'] },
      ],
      cta: 'Send us the deal and we will tell you if it qualifies with DSCR.',
    },
  },
  {
    slug: 'self-employed', icon: '💼', program: 'bankstatement', employment: 'Self-employed / negocio propio', sequence: 'nutricion',
    es: {
      title: 'Compra casa siendo self-employed o 1099', subtitle: 'Opciones cuando tus taxes no muestran todo lo que ganas.',
      sections: [
        { h: '1. Tus opciones', items: ['Préstamo tradicional: usa tus declaraciones de impuestos (normalmente 2 años).', 'Bank statement: usa 12 o 24 meses de depósitos de tus estados de cuenta.', '1099: algunos programas usan tus formularios 1099 en lugar de tus taxes.', 'P&L preparado por un CPA en ciertos programas.'] },
        { h: '2. Qué te van a pedir', items: ['Estados de cuenta personales o de negocio (12–24 meses).', 'Licencia de negocio o carta de tu CPA confirmando que tienes el negocio.', 'ID y comprobante de la inicial y reservas.'] },
        { h: '3. Cómo prepararte', items: ['Separa las cuentas personales de las del negocio.', 'Evita depósitos en efectivo sin documentar.', 'Mantén al menos 2 años en el mismo tipo de negocio si es posible.'] },
      ],
      cta: 'Te decimos qué programa te conviene según cómo declaras.',
    },
    en: {
      title: 'Buying a home as self-employed or 1099', subtitle: 'Options when your tax returns do not show everything you earn.',
      sections: [
        { h: '1. Your options', items: ['Traditional loan: uses your tax returns (usually 2 years).', 'Bank statement: uses 12 or 24 months of deposits.', '1099: some programs use your 1099 forms instead of tax returns.', 'CPA-prepared P&L on certain programs.'] },
        { h: '2. What you will be asked for', items: ['Personal or business bank statements (12–24 months).', 'Business license or a CPA letter confirming the business.', 'ID and proof of down payment and reserves.'] },
        { h: '3. How to prepare', items: ['Separate personal and business accounts.', 'Avoid undocumented cash deposits.', 'Keep at least 2 years in the same line of business if possible.'] },
      ],
      cta: 'We will tell you which program fits how you file.',
    },
  },
];
export const guideBySlug = (s) => GUIDES.find((g) => g.slug === s);
export const GUIDE_DISCLAIMER = {
  es: 'Información educativa general. Los programas, requisitos y tasas cambian y están sujetos a aprobación de crédito. Esto no es un compromiso de préstamo.',
  en: 'General educational information. Programs, requirements and rates change and are subject to credit approval. This is not a commitment to lend.',
};

// ---------- reviews ----------
export const publishedReviews = () => db.prepare('SELECT id, name, city, rating, body, lang, source FROM reviews WHERE published = 1 ORDER BY sort, id DESC LIMIT 12').all();

// ---------- birthdays & home anniversaries ----------
const BIRTHDAY = {
  es: ['¡Feliz cumpleaños, {nombre}! 🎉', '¡Feliz cumpleaños, {nombre}! 🎉 Todo el equipo de {empresa} te desea un año lleno de salud, familia y metas cumplidas. Gracias por confiar en nosotros.\n\n— {lo_nombre}'],
  en: ['Happy birthday, {nombre}! 🎉', 'Happy birthday, {nombre}! 🎉 Everyone at {empresa} wishes you a year full of health, family and goals reached. Thank you for trusting us.\n\n— {lo_nombre}'],
};
const ANNIVERSARY = {
  es: ['¡Feliz aniversario de tu casa! 🏡', '¡Hola {nombre}! 🏡 Hoy se cumplen {anos} desde que recibiste las llaves de tu casa. ¡Felicidades! Si quieres saber cuánto equity tienes, revisar si te conviene refinanciar o comprar tu próxima propiedad, respóndeme y lo revisamos sin costo.\n\n— {lo_nombre}, {lo_telefono}'],
  en: ['Happy home anniversary! 🏡', 'Hi {nombre}! 🏡 Today marks {anos} since you got the keys to your home. Congratulations! If you want to know your equity, check whether refinancing makes sense or plan your next property, just reply and we will review it at no cost.\n\n— {lo_nombre}, {lo_telefono}'],
};
const years = (n, lang) => (lang === 'en' ? `${n} year${n === 1 ? '' : 's'}` : `${n} año${n === 1 ? '' : 's'}`);

/** Who gets a birthday or home-anniversary message on `date` (YYYY-MM-DD). */
export function celebrationsOn(date) {
  const md = date.slice(5), y = Number(date.slice(0, 4));
  const birthdays = db.prepare(`SELECT b.id, b.first_name, b.last_name, b.language, b.email, b.phone, b.opt_out,
      (SELECT id FROM loans WHERE borrower_id = b.id ORDER BY status = 'closed' DESC, id DESC LIMIT 1) AS loan_id
    FROM borrowers b WHERE b.birthday IS NOT NULL AND substr(b.birthday, 6, 5) = ?`).all(md).filter((b) => b.loan_id);
  const anniversaries = db.prepare(`SELECT l.id AS loan_id, l.funded_date, b.id, b.first_name, b.last_name, b.language, b.email, b.phone, b.opt_out
    FROM loans l JOIN borrowers b ON b.id = l.borrower_id
    WHERE l.status = 'closed' AND l.purpose = 'purchase' AND l.funded_date IS NOT NULL AND substr(l.funded_date, 6, 5) = ? AND CAST(substr(l.funded_date, 1, 4) AS INTEGER) < ?`).all(md, y)
    .map((a) => ({ ...a, years: y - Number(a.funded_date.slice(0, 4)) }));
  return { birthdays, anniversaries };
}
export function upcomingCelebrations(days = 30) {
  const out = [];
  const { date } = localNow(getSettings().reminder_tz);
  for (let i = 0; i < days; i++) {
    const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const c = celebrationsOn(iso);
    for (const b of c.birthdays) out.push({ date: iso, kind: 'birthday', name: `${b.first_name} ${b.last_name}`.trim(), borrower_id: b.id, loan_id: b.loan_id, opt_out: !!b.opt_out });
    for (const a of c.anniversaries) out.push({ date: iso, kind: 'anniversary', name: `${a.first_name} ${a.last_name}`.trim(), borrower_id: a.id, loan_id: a.loan_id, years: a.years, opt_out: !!a.opt_out });
  }
  return out;
}

async function celebrate(kind, row, year, s) {
  if (db.prepare('SELECT 1 FROM celebrations WHERE kind = ? AND ref_id = ? AND year = ?').get(kind, kind === 'birthday' ? row.id : row.loan_id, year)) return null;
  const refId = kind === 'birthday' ? row.id : row.loan_id;
  if (row.opt_out) { db.prepare('INSERT INTO celebrations (kind, ref_id, year, status) VALUES (?,?,?,?)').run(kind, refId, year, 'opt_out'); return null; }
  const lang = row.language === 'en' ? 'en' : 'es';
  const [subject, text] = (kind === 'birthday' ? BIRTHDAY : ANNIVERSARY)[lang];
  const ctx = loanContext(row.loan_id);
  const body = renderTemplate(text, ctx).replace('{anos}', years(row.years || 1, lang));
  const avail = channelsAvailable();
  const channels = (s.celebration_channels || 'email').split(',').map((x) => x.trim()).filter((c) => avail[c]);
  let status = 'sin canal';
  for (const ch of channels) {
    const to = ch === 'email' ? row.email : row.phone;
    if (!to) continue;
    const r = await sendMessage({ loanId: row.loan_id, channel: ch, to, subject: renderTemplate(subject, ctx), body });
    status = r.status;
    if (r.status === 'sent') break; // one channel is enough for a greeting
  }
  db.prepare('INSERT INTO celebrations (kind, ref_id, year, status) VALUES (?,?,?,?)').run(kind, refId, year, status);
  if (status !== 'sent') task(row.loan_id, `${kind === 'birthday' ? '🎂 Cumpleaños' : '🏡 Aniversario de casa'} de ${row.first_name}: felicitar por teléfono o WhatsApp`, ctx?.loan?.lo_id);
  return { kind, name: row.first_name, status };
}

// ---------- daily pass ----------
export async function runGrowthDaily({ force = false } = {}) {
  const s = getSettings();
  const { date, hour } = localNow(s.reminder_tz);
  if (!force && (hour < 10 || s.growth_last_run === date)) return { skipped: 'not_time' };
  db.prepare("INSERT INTO settings (key, value) VALUES ('growth_last_run', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(date);
  const out = { refi: 0, alerts: 0, celebrations: [] };

  // 1) Refinance opportunities among closed clients: one task per loan every 120 days.
  const opp = refiOpportunities();
  for (const r of opp.rows) {
    if (r.flagged_at && (Date.now() - new Date(r.flagged_at + 'Z').getTime()) / 864e5 < 120) continue;
    db.prepare("INSERT INTO refi_flags (loan_id, flagged_at, market_rate, savings) VALUES (?, datetime('now'), ?, ?) ON CONFLICT(loan_id) DO UPDATE SET flagged_at = excluded.flagged_at, market_rate = excluded.market_rate, savings = excluded.savings").run(r.id, opp.market, r.savings);
    task(r.id, `💰 Oportunidad de refi: ${r.first_name} paga ${r.rate}% (mercado ${opp.market}%) · ahorro aprox. $${r.savings}/mes`, r.lo_id, 'high');
    logActivity(r.id, 'note', `Monitor de refinanciamiento: tasa ${r.rate}% vs. mercado ${opp.market}% · saldo aprox. $${r.balance.toLocaleString('en-US')} · ahorro estimado $${r.savings}/mes`, { actor: 'Monitor de tasas' });
    out.refi++;
  }
  // 2) People who asked for a rate alert: at most one alert every 30 days.
  if (opp.market) {
    for (const w of rateWatchers().filter((x) => x.ready && x.loan_id && x.status !== 'lost')) {
      if (w.last_alert_at && (Date.now() - new Date(w.last_alert_at + 'Z').getTime()) / 864e5 < 30) continue;
      db.prepare("UPDATE rate_watch SET last_alert_at = datetime('now') WHERE id = ?").run(w.id);
      const ctx = loanContext(w.loan_id);
      const bal = w.balance || ctx?.loan?.amount || 0;
      const savings = w.current_rate && bal ? Math.max(0, Math.round(payment(w.current_rate, 360, bal) - payment(opp.market, 360, bal))) : null;
      task(w.loan_id, `📉 Alerta de tasa cumplida para ${w.name || ctx?.borrower?.first_name}: mercado ${opp.market}%${w.current_rate ? ` vs. ${w.current_rate}%` : ''}. Llamar`, ctx?.loan?.lo_id, 'high');
      if (s.refi_alerts_auto === '1' && ctx && !ctx.borrower.opt_out) {
        const lang = ctx.borrower.language === 'en' ? 'en' : 'es';
        const body = renderTemplate(ALERT_TEXT[lang], ctx).replace('{mercado}', opp.market).replace('{actual}', w.current_rate ?? '—').replace('{ahorro}', savings ?? '—');
        const ch = ctx.borrower.email && channelsAvailable().email ? 'email' : ctx.borrower.phone ? 'sms' : null;
        if (ch) await sendMessage({ loanId: w.loan_id, channel: ch, to: ch === 'email' ? ctx.borrower.email : ctx.borrower.phone, subject: lang === 'en' ? 'Your rate alert 📉' : 'Tu alerta de tasa 📉', body });
      }
      out.alerts++;
    }
  }
  // 3) Monthly reminder to send the market report newsletter (first run of each month).
  if (s.newsletter_reminder !== '0' && s.newsletter_reminded !== date.slice(0, 7)) {
    db.prepare("INSERT INTO settings (key, value) VALUES ('newsletter_reminded', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(date.slice(0, 7));
    const lo = db.prepare("SELECT id FROM users WHERE active = 1 AND role IN ('lo','admin') ORDER BY role = 'lo' DESC, id LIMIT 1").get();
    const month = new Intl.DateTimeFormat('es', { month: 'long', timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z'));
    db.prepare("INSERT INTO tasks (title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,date('now','+2 days'),'normal',?,1)")
      .run(`📰 Enviar el Reporte del mercado de ${month}`, 'Crecimiento → Newsletter → Nueva campaña → "Reporte del mercado". Actualiza primero la tasa de mercado.', lo?.id ?? null);
    out.newsletter_reminder = true;
  }
  // 4) Birthdays and home anniversaries.
  if (s.celebrations_enabled === '1') {
    const y = Number(date.slice(0, 4));
    const c = celebrationsOn(date);
    for (const b of c.birthdays) { const r = await celebrate('birthday', b, y, s); if (r) out.celebrations.push(r); }
    for (const a of c.anniversaries) { const r = await celebrate('anniversary', a, y, s); if (r) out.celebrations.push(r); }
  }
  return out;
}

// ---------- email campaigns (newsletter) ----------
export const SEGMENTS = {
  clientes: { label: 'Clientes que ya cerraron', sql: "SELECT DISTINCT b.id, b.first_name, b.email FROM borrowers b JOIN loans l ON l.borrower_id = b.id WHERE l.status = 'closed'" },
  activos: { label: 'Clientes en proceso', sql: "SELECT DISTINCT b.id, b.first_name, b.email FROM borrowers b JOIN loans l ON l.borrower_id = b.id WHERE l.status IN ('active','on_hold') AND l.stage NOT IN ('lead','contacted')" },
  leads: { label: 'Leads y prospectos', sql: "SELECT DISTINCT b.id, b.first_name, b.email FROM borrowers b JOIN loans l ON l.borrower_id = b.id WHERE l.status IN ('active','on_hold','lost') AND l.stage IN ('lead','contacted','prequal')" },
  todos: { label: 'Todos los contactos', sql: 'SELECT b.id, b.first_name, b.email FROM borrowers b' },
  compradores: { label: 'Compradores (vivienda propia)', sql: "SELECT DISTINCT b.id, b.first_name, b.email FROM borrowers b JOIN loans l ON l.borrower_id = b.id WHERE l.purpose = 'purchase' AND l.occupancy <> 'investment' AND l.program NOT IN ('dscr','str','fixflip','construction','multifamily','commercial') AND l.status IN ('active','on_hold','lost')" },
  inversionistas: { label: 'Inversionistas', sql: "SELECT DISTINCT b.id, b.first_name, b.email FROM borrowers b JOIN loans l ON l.borrower_id = b.id WHERE l.occupancy = 'investment' OR l.program IN ('dscr','str','fixflip','construction','multifamily','commercial')" },
  realtors: { label: 'Realtors y aliados', partner: true, sql: "SELECT p.id, p.name AS first_name, p.email FROM partners p WHERE p.type = 'realtor'" },
};
export function segmentRecipients(key) {
  const seg = SEGMENTS[key];
  if (!seg) return [];
  const t = seg.partner ? 'p' : 'b';
  const rows = db.prepare(`SELECT * FROM (${seg.sql}) x WHERE x.email IS NOT NULL AND x.email LIKE '%@%.%' AND NOT EXISTS (SELECT 1 FROM ${seg.partner ? 'partners' : 'borrowers'} o WHERE o.id = x.id AND o.opt_out = 1)`).all();
  const seen = new Set();
  return rows.filter((r) => { const e = r.email.toLowerCase(); if (seen.has(e)) return false; seen.add(e); return true; }).map((r) => ({ ...r, kind: t }));
}
export const unsubscribeUrl = (kind, id) => `${config.publicUrl}/api/public/unsubscribe?k=${kind}&t=${signRef('unsub-' + kind, id)}`;

export function campaignFooter(lang = 'es') {
  const s = getSettings();
  return lang === 'en'
    ? `You receive this email because you are a client or partner of ${s.company_name}.\n${s.company_address}`
    : `Recibes este correo porque eres cliente o aliado de ${s.company_name}.\n${s.company_address}`;
}
function campaignBody(c, r) {
  const s = getSettings();
  const text = c.body.replace(/\{nombre\}/g, r.first_name || '').replace(/\{empresa\}/g, s.company_name)
    .replace(/\{aplicar\}/g, `${config.publicUrl}/apply?from=newsletter`).replace(/\{calculadora\}/g, `${config.publicUrl}/calculadora`);
  return `${text}\n\n—\n${campaignFooter()}\nPara no recibir más correos: ${unsubscribeUrl(r.kind, r.id)}`;
}

let sending = false;
export async function sendCampaign(id) {
  const c = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(id);
  if (!c || !['draft', 'sending'].includes(c.status)) return { error: 'La campaña ya fue enviada' };
  if (!getSettings().company_address?.trim()) return { error: 'Falta la dirección física de la empresa (Configuración → Empresa). La ley CAN-SPAM la exige en cada correo.' };
  if (!channelsAvailable().email) return { error: 'El correo (SMTP) no está configurado en Easypanel → Entorno.' };
  if (c.status === 'draft') {
    const list = segmentRecipients(c.segment);
    if (!list.length) return { error: 'Este segmento no tiene contactos con email.' };
    db.transaction(() => {
      const ins = db.prepare('INSERT INTO campaign_recipients (campaign_id, kind, ref_id, email) VALUES (?,?,?,?)');
      for (const r of list) ins.run(id, r.kind, r.id, r.email);
      db.prepare("UPDATE campaigns SET status = 'sending', total = ?, sent_at = datetime('now') WHERE id = ?").run(list.length, id);
    })();
  }
  if (!sending) drain().catch((e) => console.error('campaigns', e));
  return { ok: true };
}
async function drain() {
  sending = true;
  try {
    for (;;) {
      const r = db.prepare("SELECT cr.*, c.subject, c.body FROM campaign_recipients cr JOIN campaigns c ON c.id = cr.campaign_id WHERE cr.status = 'pending' AND c.status = 'sending' ORDER BY cr.id LIMIT 1").get();
      if (!r) break;
      const who = r.kind === 'p' ? db.prepare('SELECT id, name AS first_name, opt_out FROM partners WHERE id = ?').get(r.ref_id) : db.prepare('SELECT id, first_name, opt_out FROM borrowers WHERE id = ?').get(r.ref_id);
      if (!who || who.opt_out) { db.prepare("UPDATE campaign_recipients SET status = 'skipped' WHERE id = ?").run(r.id); continue; }
      const unsub = unsubscribeUrl(r.kind, r.ref_id);
      const res = await sendBulkEmail({ to: r.email, subject: r.subject, body: campaignBody(r, { ...who, kind: r.kind }), unsubscribe: unsub });
      db.prepare("UPDATE campaign_recipients SET status = ?, error = ?, sent_at = datetime('now') WHERE id = ?").run(res.ok ? 'sent' : 'failed', res.error || null, r.id);
      db.prepare(`UPDATE campaigns SET ${res.ok ? 'sent = sent + 1' : 'failed = failed + 1'} WHERE id = ?`).run(r.campaign_id);
      await new Promise((ok) => setTimeout(ok, 1200)); // stay well under Gmail / Workspace sending limits
    }
    db.prepare("UPDATE campaigns SET status = 'sent' WHERE status = 'sending' AND NOT EXISTS (SELECT 1 FROM campaign_recipients r WHERE r.campaign_id = campaigns.id AND r.status = 'pending')").run();
  } finally { sending = false; }
}
export async function testCampaign(c, email) {
  const res = await sendBulkEmail({ to: email, subject: `[Prueba] ${c.subject}`, body: campaignBody(c, { id: 0, kind: 'b', first_name: 'Nombre' }), unsubscribe: null });
  return res;
}

export function startGrowthScheduler() {
  const tick = () => runGrowthDaily().catch((e) => console.error('growth', e));
  setTimeout(tick, 60e3).unref();
  setInterval(tick, 20 * 60e3).unref();
  // Resume a campaign interrupted by a restart.
  setTimeout(() => { if (db.prepare("SELECT 1 FROM campaigns WHERE status = 'sending'").get()) drain().catch(() => {}); }, 15e3).unref();
}
