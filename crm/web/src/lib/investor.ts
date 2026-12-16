// Same math as server/src/investor.js, for instant results in the browser. The server recomputes for the saved report.
export type Kind = 'dscr' | 'str' | 'flip';
const pmt = (rate: number, months: number, principal: number) => { const r = rate / 1200; return r ? (principal * r) / (1 - (1 + r) ** -months) : principal / months; };
const round = (x: number, d = 0) => { const f = 10 ** d; return Math.round(x * f) / f; };

export const DEFAULTS: Record<Kind, Record<string, number>> = {
  dscr: { price: 0, down_pct: 25, rate: 7.5, term: 30, rent: 0, taxes: 0, insurance: 0, hoa: 0, vacancy: 5, mgmt: 8, maint: 5, other: 0, closing_pct: 3 },
  str: { price: 0, down_pct: 25, rate: 7.5, term: 30, nightly: 0, occupancy: 65, taxes: 0, insurance: 0, hoa: 0, vacancy: 0, mgmt: 20, maint: 5, other: 300, closing_pct: 3 },
  flip: { price: 0, rehab: 0, arv: 0, months: 6, rate: 11, points: 2, ltc: 90, rehab_fin: 100, max_arv: 75, closing_pct: 2, holding: 800, selling_pct: 8 },
};

export type Verdict = 'great' | 'ok' | 'tight' | 'bad' | 'incomplete';
export type Result = { [k: string]: any; verdict: Verdict };
export function analyze(kind: Kind, x: Record<string, number>): Result {
  if (kind === 'flip') {
    const loan = Math.min(x.price * x.ltc / 100 + x.rehab * x.rehab_fin / 100, x.arv * x.max_arv / 100);
    const interest = loan * (x.rate / 1200) * x.months;
    const points = loan * x.points / 100, closing = x.price * x.closing_pct / 100, holding = x.holding * x.months, selling = x.arv * x.selling_pct / 100;
    const total = x.price + x.rehab + closing + points + interest + holding + selling;
    const profit = x.arv - total;
    const cash = Math.max(0, x.price + x.rehab + closing + points - loan) + interest + holding;
    const roi = cash > 0 ? profit / cash * 100 : 0;
    const maxOffer = x.arv * 0.7 - x.rehab;
    const verdict: Verdict = !x.arv || !x.price ? 'incomplete' : profit <= 0 ? 'bad' : x.price <= maxOffer && profit >= x.arv * 0.1 ? 'great' : profit >= x.arv * 0.06 ? 'ok' : 'tight';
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
  const verdict: Verdict = !x.price || !gross ? 'incomplete' : dscr >= 1.25 ? 'great' : dscr >= 1 ? 'ok' : dscr >= 0.75 ? 'tight' : 'bad';
  return { gross: round(gross), loan: round(loan), pi: round(pi), pitia: round(pitia), egi: round(egi), opex: round(opex), noi: round(noi), cashflow: round(cashflow), dscr: round(dscr, 2), cash: round(cash), coc: round(coc, 1), cap: round(cap, 2), break_even_rent: round(breakEvenRent), verdict };
}
