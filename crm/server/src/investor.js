// Investor property analyzer (/analizador): long-term rental (DSCR), short-term rental (Airbnb) and fix & flip.
// The same math runs in the browser (web/src/lib/investor.ts) for instant results; the server recomputes it for the
// branded report so nobody can save a report with numbers that do not add up. Educational tool, not an offer of credit.
const n = (v, d = 0, min = 0, max = 1e9) => { const x = Number(v); return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : d; };
const pmt = (rate, months, principal) => { const r = rate / 1200; return r ? (principal * r) / (1 - (1 + r) ** -months) : principal / months; };
const round = (x, d = 0) => { const f = 10 ** d; return Math.round(x * f) / f; };

export function cleanInput(kind, i = {}, defaults = {}) {
  if (kind === 'flip') {
    return {
      price: n(i.price, 0, 0, 5e7), rehab: n(i.rehab, 0, 0, 2e7), arv: n(i.arv, 0, 0, 1e8), months: n(i.months, 6, 1, 36), rate: n(i.rate, defaults.flipRate ?? 11, 0, 25),
      points: n(i.points, 2, 0, 10), ltc: n(i.ltc, 90, 0, 100), rehab_fin: n(i.rehab_fin, 100, 0, 100), max_arv: n(i.max_arv, 75, 0, 100),
      closing_pct: n(i.closing_pct, 2, 0, 10), holding: n(i.holding, 800, 0, 1e6), selling_pct: n(i.selling_pct, 8, 0, 20),
    };
  }
  const str = kind === 'str';
  return {
    price: n(i.price, 0, 0, 5e7), down_pct: n(i.down_pct, str ? 25 : 25, 0, 100), rate: n(i.rate, defaults.rate ?? 7.5, 0, 25), term: n(i.term, 30, 5, 40),
    rent: n(i.rent, 0, 0, 1e6), nightly: n(i.nightly, 0, 0, 1e5), occupancy: n(i.occupancy, 65, 0, 100),
    taxes: n(i.taxes, 0, 0, 1e7), insurance: n(i.insurance, 0, 0, 1e7), hoa: n(i.hoa, 0, 0, 1e5),
    vacancy: n(i.vacancy, str ? 0 : 5, 0, 100), mgmt: n(i.mgmt, str ? 20 : 8, 0, 100), maint: n(i.maint, 5, 0, 100), other: n(i.other, str ? 300 : 0, 0, 1e6), closing_pct: n(i.closing_pct, 3, 0, 15),
  };
}

export function analyze(kind, x) {
  if (kind === 'flip') {
    const loan = Math.min(x.price * x.ltc / 100 + x.rehab * x.rehab_fin / 100, x.arv * x.max_arv / 100);
    const interest = loan * (x.rate / 1200) * x.months;
    const points = loan * x.points / 100, closing = x.price * x.closing_pct / 100, holding = x.holding * x.months, selling = x.arv * x.selling_pct / 100;
    const total = x.price + x.rehab + closing + points + interest + holding + selling;
    const profit = x.arv - total;
    const cash = Math.max(0, x.price + x.rehab + closing + points - loan) + interest + holding;
    const roi = cash > 0 ? profit / cash * 100 : 0;
    const maxOffer = x.arv * 0.7 - x.rehab;
    const verdict = !x.arv || !x.price ? 'incomplete' : profit <= 0 ? 'bad' : x.price <= maxOffer && profit >= x.arv * 0.1 ? 'great' : profit >= x.arv * 0.06 ? 'ok' : 'tight';
    return { loan: round(loan), interest: round(interest), points: round(points), closing: round(closing), holding: round(holding), selling: round(selling), total: round(total), profit: round(profit), cash: round(cash), roi: round(roi, 1), max_offer: round(maxOffer), annualized: round(roi * 12 / x.months, 1), verdict };
  }
  const str = kind === 'str';
  const gross = str ? x.nightly * 30.4 * x.occupancy / 100 : x.rent;
  const loan = x.price * (1 - x.down_pct / 100);
  const pi = pmt(x.rate, x.term * 12, loan);
  const tim = x.taxes / 12 + x.insurance / 12 + x.hoa;
  const pitia = pi + tim;
  const egi = gross * (1 - x.vacancy / 100);
  const opex = tim + egi * (x.mgmt + x.maint) / 100 + x.other;
  const noi = egi - opex;
  const cashflow = noi - pi;
  const dscr = pitia > 0 ? gross / pitia : 0;
  const cash = x.price * x.down_pct / 100 + x.price * x.closing_pct / 100;
  const coc = cash > 0 ? cashflow * 12 / cash * 100 : 0;
  const cap = x.price > 0 ? noi * 12 / x.price * 100 : 0;
  const breakEvenRent = (pi + tim + x.other) / Math.max(0.01, (1 - x.vacancy / 100) * (1 - (x.mgmt + x.maint) / 100));
  const verdict = !x.price || !gross ? 'incomplete' : dscr >= 1.25 ? 'great' : dscr >= 1 ? 'ok' : dscr >= 0.75 ? 'tight' : 'bad';
  return { gross: round(gross), loan: round(loan), pi: round(pi), pitia: round(pitia), egi: round(egi), opex: round(opex), noi: round(noi), cashflow: round(cashflow), dscr: round(dscr, 2), cash: round(cash), coc: round(coc, 1), cap: round(cap, 2), break_even_rent: round(breakEvenRent), verdict };
}

export const KINDS = { dscr: 'Renta a largo plazo (DSCR)', str: 'Renta corta / Airbnb (STR)', flip: 'Fix & Flip' };
export const PROGRAM_OF = { dscr: 'dscr', str: 'str', flip: 'fixflip' };
