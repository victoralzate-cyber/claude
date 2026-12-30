// Investor property analyzer (/analizador): long-term rental (DSCR), short-term rental (Airbnb) and fix & flip.
// The same math runs in the browser (web/src/lib/investor.ts) for instant results; the server recomputes it for the
// branded report so nobody can save a report with numbers that do not add up. Educational tool, not an offer of credit.
const n = (v, d = 0, min = 0, max = 1e9) => { const x = Number(v); return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : d; };
const pmt = (rate, months, principal) => { const r = rate / 1200; return r ? (principal * r) / (1 - (1 + r) ** -months) : principal / months; };
const round = (x, d = 0) => { const f = 10 ** d; return Math.round(x * f) / f; };

export function cleanInput(kind, i = {}, defaults = {}) {
  if (kind === 'home' || kind === 'hack' || kind === 'livein') {
    const r = defaults.homeRate ?? 6.75, fhaish = kind !== 'home';
    const base = { price: n(i.price, 0, 0, 5e7), down_pct: n(i.down_pct, fhaish ? 3.5 : 5, 0, 100), rate: n(i.rate, r, 0, 25), term: n(i.term, 30, 5, 40),
      mi: n(i.mi, fhaish ? 0.55 : 0.5, 0, 3), mip_up: n(i.mip_up, fhaish ? 1.75 : 0, 0, 5), taxes: n(i.taxes, 0, 0, 1e7), insurance: n(i.insurance, 0, 0, 1e7), hoa: n(i.hoa, 0, 0, 1e5), closing_pct: n(i.closing_pct, 3, 0, 15) };
    if (kind === 'home') return { ...base, income: n(i.income, 0, 0, 1e7), debts: n(i.debts, 0, 0, 1e7) };
    if (kind === 'hack') return { ...base, units: Math.round(n(i.units, 2, 2, 4)), rent_units: n(i.rent_units, 0, 0, 1e6), rent_mine: n(i.rent_mine, 0, 0, 1e6), current_rent: n(i.current_rent, 0, 0, 1e6),
      vacancy: n(i.vacancy, 5, 0, 100), maint: n(i.maint, 5, 0, 100), mgmt: n(i.mgmt, 0, 0, 100), other: n(i.other, 0, 0, 1e6) };
    return { ...base, rehab: n(i.rehab, 0, 0, 2e7), contingency: n(i.contingency, 10, 0, 50), arv: n(i.arv, 0, 0, 1e8), years: n(i.years, 2, 0.5, 30), appreciation: n(i.appreciation, 3, -20, 20),
      current_rent: n(i.current_rent, 0, 0, 1e6), selling_pct: n(i.selling_pct, 7, 0, 20) };
  }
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

// Owner-occupied scenarios: primary home (traditional loan), house hack (2-4 units, live in one) and live-in flip (203k / HomeStyle).
const balanceAfter = (loan, rate, months, paid) => { const r = rate / 1200; if (!r) return Math.max(0, loan - (loan / months) * paid); const p = pmt(rate, months, loan); return Math.max(0, loan * (1 + r) ** paid - (p * ((1 + r) ** paid - 1)) / r); };
function ownerLoan(x, basis) {
  const base = basis * (1 - x.down_pct / 100);
  const loan = base * (1 + x.mip_up / 100);
  const pi = pmt(x.rate, x.term * 12, loan);
  // FHA (upfront premium > 0) charges the annual premium at any down payment; conventional only below 20% down
  const mi = x.mip_up > 0 || x.down_pct < 20 ? (base * x.mi) / 1200 : 0;
  const tim = x.taxes / 12 + x.insurance / 12 + x.hoa;
  return { base, loan, pi, mi, tim, piti: pi + mi + tim };
}
function analyzeOwner(kind, x) {
  if (kind === 'home') {
    const L = ownerLoan(x, x.price);
    const cash = x.price - L.base + (x.price * x.closing_pct) / 100;
    const front = x.income > 0 ? (L.piti / x.income) * 100 : 0;
    const back = x.income > 0 ? ((L.piti + x.debts) / x.income) * 100 : 0;
    // price at a 45% total debt-to-income, with taxes and insurance scaling with the price
    const taxR = x.price > 0 && x.taxes ? x.taxes / x.price : 0.012, insR = x.price > 0 && x.insurance ? x.insurance / x.price : 0.005;
    const per = pmt(x.rate, x.term * 12, (1 - x.down_pct / 100) * (1 + x.mip_up / 100)) + taxR / 12 + insR / 12 + (x.mip_up > 0 || x.down_pct < 20 ? ((1 - x.down_pct / 100) * x.mi) / 1200 : 0);
    const maxPrice = x.income > 0 ? Math.max(0, (x.income * 0.45 - x.debts - x.hoa) / per) : 0;
    const verdict = !x.price || !x.income ? 'incomplete' : back <= 36 ? 'great' : back <= 45 ? 'ok' : back <= 50 ? 'tight' : 'bad';
    return { loan: round(L.loan), pi: round(L.pi), mi: round(L.mi), tim: round(L.tim), piti: round(L.piti), cash: round(cash), down: round(x.price - L.base), front: round(front, 1), back: round(back, 1), max_price: Math.round(maxPrice / 1000) * 1000, verdict };
  }
  if (kind === 'hack') {
    const L = ownerLoan(x, x.price);
    const keep = 1 - x.vacancy / 100, varPct = (x.maint + x.mgmt) / 100;
    const egi = x.rent_units * keep;
    const net = L.piti + egi * varPct + x.other - egi; // what living there costs you each month
    const savings = x.current_rent > 0 ? x.current_rent - net : 0;
    const egiAll = (x.rent_units + x.rent_mine) * keep;
    const cfOut = egiAll - egiAll * varPct - x.other - L.piti; // cash flow once you move out and rent every unit
    const qualRent = x.rent_units * 0.75;
    const selfSuff = x.units >= 3 ? ((x.rent_units + x.rent_mine) * 0.75 >= L.piti ? 1 : 0) : -1; // FHA 3-4 units test; -1 = does not apply
    const cash = x.price - L.base + (x.price * x.closing_pct) / 100;
    let verdict = !x.price || !x.rent_units ? 'incomplete' : net <= 0 || (x.current_rent > 0 && savings >= x.current_rent * 0.5) ? 'great' : (x.current_rent > 0 ? savings >= 0 : cfOut >= 0) ? 'ok' : cfOut >= -300 ? 'tight' : 'bad';
    if (selfSuff === 0 && (verdict === 'great' || verdict === 'ok')) verdict = 'tight';
    return { loan: round(L.loan), pi: round(L.pi), mi: round(L.mi), piti: round(L.piti), income: round(egi), net: round(net), savings: round(savings), cf_out: round(cfOut), qual_rent: round(qualRent), self_suff: selfSuff, cash: round(cash), verdict };
  }
  // live-in flip: buy + renovate with one owner-occupied loan, live there, sell later
  const cost = x.price + x.rehab * (1 + x.contingency / 100);
  const basis = x.arv > 0 ? Math.min(cost, x.arv * 1.1) : cost; // FHA 203k: lesser of cost or 110% of the after-improved value
  const L = ownerLoan(x, basis);
  const cash = cost - L.base + (x.price * x.closing_pct) / 100;
  const months = Math.max(1, Math.round(x.years * 12));
  const value = x.arv * (1 + x.appreciation / 100) ** x.years;
  const balance = balanceAfter(L.loan, x.rate, x.term * 12, months);
  const selling = (value * x.selling_pct) / 100;
  const equity = value - balance - selling;
  const housing = L.piti * months, rentSaved = x.current_rent * months;
  const profit = equity - cash - housing + rentSaved;
  const forced = x.arv - cost;
  const yearly = cash > 0 ? ((profit / cash) * 100) / Math.max(0.5, x.years) : 0;
  const verdict = !x.price || !x.arv ? 'incomplete' : profit <= 0 ? 'bad' : forced >= x.arv * 0.1 ? 'great' : forced > 0 ? 'ok' : 'tight';
  return { cost: round(cost), loan: round(L.loan), piti: round(L.piti), cash: round(cash), forced: round(forced), value: round(value), balance: round(balance), selling: round(selling), equity: round(equity), housing: round(housing), rent_saved: round(rentSaved), profit: round(profit), yearly: round(yearly, 1), tax_free: x.years >= 2 ? 1 : 0, verdict };
}

export function analyze(kind, x) {
  if (kind === 'home' || kind === 'hack' || kind === 'livein') return analyzeOwner(kind, x);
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

export const KINDS = { dscr: 'Renta a largo plazo (DSCR)', str: 'Renta corta / Airbnb (STR)', flip: 'Fix & Flip', home: 'Primer comprador · casa para vivir', hack: 'Primer comprador inversionista · vive y renta (2-4 unidades)', livein: 'Fix & Flip donde vives (203k / HomeStyle)' };
export const OWNER_KINDS = ['home', 'hack', 'livein'];
export const PROGRAM_OF = { dscr: 'dscr', str: 'str', flip: 'fixflip', home: 'conventional', hack: 'fha', livein: 'fha' };
