// /analizador — investor property analyzer (DSCR rental, Airbnb, Fix & Flip) with instant results,
// and /analizador/r/:token — the branded, printable report saved after the visitor leaves their contact.
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { BarChart3, Building2, Hammer, Palmtree, Printer, CalendarDays, FileText, Phone, Home, Users, PaintRoller, Info } from 'lucide-react';
import { api } from '../lib/api';
import { money } from '../lib/format';
import { analyze, DEFAULTS, OWNER_KINDS, type Kind, type Verdict } from '../lib/investor';
import { PublicShell, ContactFields, contactError, emptyContact, inputCls, useLang, useVisit, utmFromSession, type Lang } from './PublicShell';
import { Logo } from '../components/Brand';
import { PageLoader } from '../components/ui';
import { useBrand, brandLine } from '../lib/brand';

const KIND_UI: Record<Kind, { es: string; en: string; icon: any }> = {
  dscr: { es: 'Renta larga (DSCR)', en: 'Long-term rental (DSCR)', icon: Building2 },
  str: { es: 'Airbnb / renta corta', en: 'Airbnb / short-term', icon: Palmtree },
  flip: { es: 'Fix & Flip', en: 'Fix & Flip', icon: Hammer },
  home: { es: 'Casa para vivir', en: 'Home to live in', icon: Home },
  hack: { es: 'Vive y renta (2-4 unidades)', en: 'House hack (2-4 units)', icon: Users },
  livein: { es: 'Remodela donde vives', en: 'Live-in flip', icon: PaintRoller },
};
const INVEST_KINDS: Kind[] = ['dscr', 'str', 'flip'];
// What each owner-occupied scenario is, in plain words, with the program rules it relies on
const KIND_NOTE: Partial<Record<Kind, { es: string; en: string }>> = {
  home: { es: 'Primer comprador con préstamo tradicional. Convencional: desde 3% de inicial para primeros compradores; con menos de 20% pagas seguro hipotecario (PMI), que se puede quitar después. FHA: desde 3.5% de inicial con crédito de 580 o más (pon 1.75% de prima inicial y 0.55% anual).', en: 'First-time buyer with a traditional loan. Conventional: from 3% down for first-time buyers; under 20% down you pay mortgage insurance (PMI), which can be removed later. FHA: from 3.5% down with a 580+ score (set 1.75% upfront and 0.55% annual premium).' },
  hack: { es: 'Compras de 2 a 4 unidades, vives en una y rentas las demás: las rentas te ayudan a pagar la hipoteca. Con FHA, desde 3.5% de inicial, y debes vivir ahí como tu casa principal al menos 1 año. Para calificar, los lenders suelen contar el 75% de la renta. En 3-4 unidades FHA pide que el 75% de todas las rentas cubra el pago (prueba de autosuficiencia).', en: 'Buy 2 to 4 units, live in one and rent the rest: the rents help pay the mortgage. With FHA, from 3.5% down, and you must live there as your primary home for at least 1 year. To qualify, lenders usually count 75% of the rent. On 3-4 units FHA requires 75% of all rents to cover the payment (self-sufficiency test).' },
  livein: { es: 'Compras una casa que necesita trabajo, la remodelas con el mismo préstamo (FHA 203k o Fannie Mae HomeStyle) y vives ahí. Al venderla después de vivir 2 de los últimos 5 años, la ganancia puede estar libre de impuestos hasta $250,000 (soltero) o $500,000 (casados), según la regla del IRS. Consulta a tu asesor fiscal.', en: 'Buy a home that needs work, renovate it with the same loan (FHA 203k or Fannie Mae HomeStyle) and live there. If you sell after living there 2 of the last 5 years, the gain may be tax-free up to $250,000 (single) or $500,000 (married) under the IRS rule. Ask your tax advisor.' },
};
type F = { k: string; es: string; en: string; money?: boolean; pct?: boolean; adv?: boolean };
const FIELDS = {
  dscr: [
    { k: 'price', es: 'Precio de compra', en: 'Purchase price', money: true }, { k: 'rent', es: 'Renta mensual', en: 'Monthly rent', money: true },
    { k: 'down_pct', es: 'Inicial (%)', en: 'Down payment (%)', pct: true }, { k: 'rate', es: 'Tasa estimada (%)', en: 'Estimated rate (%)', pct: true },
    { k: 'taxes', es: 'Impuestos al año', en: 'Taxes per year', money: true }, { k: 'insurance', es: 'Seguro al año', en: 'Insurance per year', money: true },
    { k: 'hoa', es: 'HOA al mes', en: 'HOA per month', money: true, adv: true }, { k: 'vacancy', es: 'Vacancia (%)', en: 'Vacancy (%)', pct: true, adv: true },
    { k: 'mgmt', es: 'Administración (%)', en: 'Management (%)', pct: true, adv: true }, { k: 'maint', es: 'Mantenimiento (%)', en: 'Maintenance (%)', pct: true, adv: true },
    { k: 'other', es: 'Otros gastos al mes', en: 'Other monthly costs', money: true, adv: true }, { k: 'closing_pct', es: 'Costos de cierre (%)', en: 'Closing costs (%)', pct: true, adv: true },
  ],
  str: [
    { k: 'price', es: 'Precio de compra', en: 'Purchase price', money: true }, { k: 'nightly', es: 'Tarifa por noche', en: 'Nightly rate', money: true },
    { k: 'occupancy', es: 'Ocupación (%)', en: 'Occupancy (%)', pct: true }, { k: 'down_pct', es: 'Inicial (%)', en: 'Down payment (%)', pct: true },
    { k: 'rate', es: 'Tasa estimada (%)', en: 'Estimated rate (%)', pct: true }, { k: 'taxes', es: 'Impuestos al año', en: 'Taxes per year', money: true },
    { k: 'insurance', es: 'Seguro al año', en: 'Insurance per year', money: true }, { k: 'hoa', es: 'HOA al mes', en: 'HOA per month', money: true, adv: true },
    { k: 'mgmt', es: 'Administración / plataforma (%)', en: 'Management / platform (%)', pct: true, adv: true }, { k: 'maint', es: 'Mantenimiento (%)', en: 'Maintenance (%)', pct: true, adv: true },
    { k: 'other', es: 'Servicios, limpieza y otros al mes', en: 'Utilities, cleaning, other / month', money: true, adv: true }, { k: 'closing_pct', es: 'Costos de cierre (%)', en: 'Closing costs (%)', pct: true, adv: true },
  ],
  flip: [
    { k: 'price', es: 'Precio de compra', en: 'Purchase price', money: true }, { k: 'rehab', es: 'Presupuesto de remodelación', en: 'Rehab budget', money: true },
    { k: 'arv', es: 'Valor después de remodelar (ARV)', en: 'After-repair value (ARV)', money: true }, { k: 'months', es: 'Meses del proyecto', en: 'Project months' },
    { k: 'rate', es: 'Tasa estimada (%)', en: 'Estimated rate (%)', pct: true }, { k: 'points', es: 'Puntos del préstamo (%)', en: 'Loan points (%)', pct: true },
    { k: 'ltc', es: 'Financiamiento de compra (%)', en: 'Purchase financing (%)', pct: true, adv: true }, { k: 'rehab_fin', es: 'Financiamiento del rehab (%)', en: 'Rehab financing (%)', pct: true, adv: true },
    { k: 'max_arv', es: 'Máximo del ARV (%)', en: 'Max of ARV (%)', pct: true, adv: true }, { k: 'holding', es: 'Gastos de tenencia al mes', en: 'Holding costs / month', money: true, adv: true },
    { k: 'closing_pct', es: 'Cierre de compra (%)', en: 'Purchase closing (%)', pct: true, adv: true }, { k: 'selling_pct', es: 'Costos de venta (%)', en: 'Selling costs (%)', pct: true, adv: true },
  ],
} as Record<Kind, F[]>;
const OWN_LOAN: F[] = [
  { k: 'down_pct', es: 'Inicial (%)', en: 'Down payment (%)', pct: true }, { k: 'rate', es: 'Tasa estimada (%)', en: 'Estimated rate (%)', pct: true },
  { k: 'taxes', es: 'Impuestos al año', en: 'Taxes per year', money: true }, { k: 'insurance', es: 'Seguro al año', en: 'Insurance per year', money: true },
  { k: 'hoa', es: 'HOA al mes', en: 'HOA per month', money: true, adv: true }, { k: 'mi', es: 'Seguro hipotecario anual (%)', en: 'Annual mortgage insurance (%)', pct: true, adv: true },
  { k: 'mip_up', es: 'Prima inicial FHA (%) · 0 si es convencional', en: 'FHA upfront premium (%) · 0 if conventional', pct: true, adv: true }, { k: 'term', es: 'Plazo (años)', en: 'Term (years)', adv: true },
  { k: 'closing_pct', es: 'Costos de cierre (%)', en: 'Closing costs (%)', pct: true, adv: true },
];
FIELDS.home = [
  { k: 'price', es: 'Precio de la casa', en: 'Home price', money: true }, { k: 'income', es: 'Tu ingreso mensual (antes de impuestos)', en: 'Your monthly income (before taxes)', money: true },
  { k: 'debts', es: 'Tus deudas al mes (carro, tarjetas, préstamos)', en: 'Your monthly debts (car, cards, loans)', money: true }, ...OWN_LOAN,
];
FIELDS.hack = [
  { k: 'price', es: 'Precio de compra', en: 'Purchase price', money: true }, { k: 'units', es: 'Unidades (2 a 4)', en: 'Units (2 to 4)' },
  { k: 'rent_units', es: 'Renta de las unidades que NO vas a vivir (al mes)', en: 'Rent of the units you will NOT live in (monthly)', money: true },
  { k: 'current_rent', es: 'Lo que pagas hoy de renta', en: 'What you pay in rent today', money: true },
  { k: 'rent_mine', es: 'Renta de tu unidad si te mudas después', en: 'Rent of your unit if you move out later', money: true }, ...OWN_LOAN,
  { k: 'vacancy', es: 'Vacancia (%)', en: 'Vacancy (%)', pct: true, adv: true }, { k: 'maint', es: 'Mantenimiento (%)', en: 'Maintenance (%)', pct: true, adv: true },
  { k: 'mgmt', es: 'Administración (%)', en: 'Management (%)', pct: true, adv: true }, { k: 'other', es: 'Otros gastos al mes (agua, áreas comunes)', en: 'Other monthly costs (water, common areas)', money: true, adv: true },
];
FIELDS.livein = [
  { k: 'price', es: 'Precio de compra', en: 'Purchase price', money: true }, { k: 'rehab', es: 'Presupuesto de remodelación', en: 'Rehab budget', money: true },
  { k: 'arv', es: 'Valor después de remodelar (ARV)', en: 'After-repair value (ARV)', money: true }, { k: 'years', es: 'Años que vas a vivir ahí', en: 'Years you will live there' },
  { k: 'current_rent', es: 'Lo que pagas hoy de renta', en: 'What you pay in rent today', money: true }, ...OWN_LOAN,
  { k: 'contingency', es: 'Colchón para imprevistos de obra (%)', en: 'Rehab contingency (%)', pct: true, adv: true }, { k: 'appreciation', es: 'Plusvalía al año (%)', en: 'Appreciation per year (%)', pct: true, adv: true },
  { k: 'selling_pct', es: 'Costos de venta (%)', en: 'Selling costs (%)', pct: true, adv: true },
];
const VERDICT: Record<Verdict, { es: string; en: string; cls: string }> = {
  great: { es: 'Muy buen negocio', en: 'Strong deal', cls: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  ok: { es: 'Funciona', en: 'Works', cls: 'bg-gold-50 text-gold-800 ring-gold-200' },
  tight: { es: 'Muy justo: revisa los números', en: 'Tight: review the numbers', cls: 'bg-amber-50 text-amber-800 ring-amber-200' },
  bad: { es: 'No cuadra así', en: "Doesn't work as is", cls: 'bg-red-50 text-red-700 ring-red-200' },
  incomplete: { es: 'Completa los datos', en: 'Fill in the numbers', cls: 'bg-stone-100 text-stone-600 ring-stone-200' },
};
const DISCLAIMER = {
  es: 'Herramienta educativa con números estimados. No es una oferta de crédito ni un compromiso de préstamo. Tasas, términos y aprobación dependen del perfil, la propiedad y el lender. Consulta a tu asesor fiscal.',
  en: 'Educational tool with estimated numbers. Not an offer of credit or a loan commitment. Rates, terms and approval depend on the borrower, the property and the lender. Consult your tax advisor.',
};

const HOME_VERDICT: Partial<Record<Verdict, { es: string; en: string }>> = {
  great: { es: 'Cómodo para tu presupuesto', en: 'Comfortable for your budget' }, ok: { es: 'Se puede: dentro de lo que piden los lenders', en: 'Doable: within lender limits' },
  tight: { es: 'Justo: revisemos opciones', en: 'Tight: let’s review options' }, bad: { es: 'Muy alto para tu ingreso hoy', en: 'Too high for your income today' },
};
const HACK_VERDICT: Partial<Record<Verdict, { es: string; en: string }>> = { great: { es: 'Las rentas pagan casi todo', en: 'The rents pay almost everything' } };
function Results({ kind, r, lang }: { kind: Kind; r: ReturnType<typeof analyze>; lang: Lang }) {
  const es = lang === 'es';
  const v0 = VERDICT[r.verdict];
  const alt = kind === 'home' ? HOME_VERDICT[r.verdict] : kind === 'hack' ? HACK_VERDICT[r.verdict] : undefined;
  const v = alt ? { ...v0, ...alt } : v0;
  const T = (a: string, b: string) => (es ? a : b);
  const rows: [string, string, boolean?][] = kind === 'home'
    ? [[T('Pago total al mes', 'Total monthly payment'), money(r.piti), true], [T('Capital e interés', 'Principal & interest'), money(r.pi)], [T('Seguro hipotecario', 'Mortgage insurance'), money(r.mi)],
      [T('Impuestos, seguro y HOA', 'Taxes, insurance and HOA'), money(r.tim)], [T('Inicial', 'Down payment'), money(r.down)], [T('Efectivo para cerrar (aprox.)', 'Cash to close (approx.)'), money(r.cash)],
      [T('Deuda / ingreso (vivienda)', 'Debt-to-income (housing)'), `${r.front}%`], [T('Deuda / ingreso (total)', 'Debt-to-income (total)'), `${r.back}%`], [T('Precio máximo estimado', 'Estimated max price'), money(r.max_price)]]
    : kind === 'hack'
    ? [[T('Te cuesta vivir ahí al mes', 'Your monthly cost to live there'), money(r.net), true], [T('Ahorro vs. tu renta de hoy', 'Savings vs. your rent today'), money(r.savings)],
      [T('Pago total (con seguro hipotecario)', 'Total payment (with mortgage insurance)'), money(r.piti)], [T('Rentas que entran (netas de vacancia)', 'Rent coming in (after vacancy)'), money(r.income)],
      [T('Flujo si te mudas y rentas todo', 'Cash flow if you move out and rent it all'), money(r.cf_out)], [T('Renta que cuenta para calificar (75%)', 'Rent counted to qualify (75%)'), money(r.qual_rent)],
      ...(r.self_suff >= 0 ? [[T('Prueba FHA de autosuficiencia (3-4 unidades)', 'FHA self-sufficiency test (3-4 units)'), r.self_suff ? T('✓ Pasa', '✓ Passes') : T('✗ No pasa', '✗ Fails')] as [string, string]] : []),
      [T('Efectivo para cerrar (aprox.)', 'Cash to close (approx.)'), money(r.cash)]]
    : kind === 'livein'
    ? [[T('Ganancia estimada al vender', 'Estimated gain when you sell'), money(r.profit), true], [T('Valor que creas al remodelar', 'Value you create by renovating'), money(r.forced)],
      [T('Efectivo para cerrar (aprox.)', 'Cash to close (approx.)'), money(r.cash)], [T('Pago total al mes mientras vives', 'Monthly payment while you live there'), money(r.piti)],
      [T('Valor estimado al vender', 'Estimated value when you sell'), money(r.value)], [T('Lo que debes al vender', 'Loan balance when you sell'), money(r.balance)],
      [T('Patrimonio neto al vender', 'Net equity when you sell'), money(r.equity)], [T('Renta que te ahorras viviendo ahí', 'Rent you save living there'), money(r.rent_saved)],
      [T('Retorno anual sobre tu efectivo', 'Yearly return on your cash'), `${r.yearly}%`]]
    : kind === 'flip'
    ? [[es ? 'Ganancia estimada' : 'Estimated profit', money(r.profit), true], [es ? 'Efectivo que necesitas' : 'Cash needed', money(r.cash)], ['ROI', `${r.roi}%`], [es ? 'ROI anualizado' : 'Annualized ROI', `${r.annualized}%`],
      [es ? 'Préstamo estimado' : 'Estimated loan', money(r.loan)], [es ? 'Intereses' : 'Interest', money(r.interest)], [es ? 'Puntos' : 'Points', money(r.points)], [es ? 'Costo total' : 'Total cost', money(r.total)],
      [es ? 'Oferta máxima (regla del 70%)' : 'Max offer (70% rule)', money(r.max_offer)]]
    : [[es ? 'Flujo de caja al mes' : 'Monthly cash flow', money(r.cashflow), true], ['DSCR', String(r.dscr)], ['Cash-on-cash', `${r.coc}%`], ['Cap rate', `${r.cap}%`],
      [es ? 'Ingreso bruto al mes' : 'Gross monthly income', money(r.gross)], [es ? 'Pago P&I' : 'P&I payment', money(r.pi)], ['PITIA', money(r.pitia)], [es ? 'Efectivo para cerrar' : 'Cash to close', money(r.cash)],
      [es ? 'Renta de equilibrio' : 'Break-even rent', money(r.break_even_rent)]];
  return (
    <div>
      <div className={clsx('rounded-xl px-4 py-3 text-center ring-1', v.cls)}><div className="text-xs font-semibold tracking-wide uppercase opacity-70">{es ? 'Veredicto' : 'Verdict'}</div><div className="text-lg font-extrabold">{v[lang]}</div></div>
      {r.verdict !== 'incomplete' && <dl className="mt-4 divide-y divide-stone-100">
        {rows.map(([k, val, big]) => <div key={k} className="flex items-baseline justify-between gap-3 py-2"><dt className="text-sm text-stone-500">{k}</dt><dd className={clsx('font-bold tabular', big ? 'text-xl text-ink-950' : 'text-[15px]')}>{val}</dd></div>)}
      </dl>}
      {kind === 'livein' && r.verdict !== 'incomplete' && <p className="mt-3 text-xs leading-relaxed text-stone-500">{r.tax_free ? T('Viviendo 2 años o más, esta ganancia podría quedar libre de impuestos (regla del IRS de casa principal). Confírmalo con tu asesor fiscal.', 'Living there 2+ years, this gain could be tax-free (IRS primary-home rule). Confirm with your tax advisor.') : T('Con menos de 2 años viviendo ahí, la ganancia normalmente paga impuestos.', 'With under 2 years living there, the gain is normally taxed.')}</p>}
      {kind === 'home' && r.verdict !== 'incomplete' && <p className="mt-3 text-xs leading-relaxed text-stone-500">{T('Deuda / ingreso = pagos al mes ÷ ingreso bruto. Muchos lenders aceptan hasta 43-45% en total, y algunos programas más con buen perfil.', 'Debt-to-income = monthly payments ÷ gross income. Many lenders accept up to 43-45% total, some programs more with a strong profile.')}</p>}
      {(kind === 'dscr' || kind === 'str') && r.verdict !== 'incomplete' && <p className="mt-3 text-xs leading-relaxed text-stone-500">{es ? 'DSCR = renta ÷ pago total (PITIA). Muchos lenders DSCR piden 1.0 o más; con 1.25+ consigues mejores términos.' : 'DSCR = rent ÷ total payment (PITIA). Many DSCR lenders want 1.0+; 1.25+ gets better terms.'}</p>}
    </div>
  );
}

export default function Analyzer() {
  const brand = useBrand();
  if (brand.company && !brand.modules.investor) return <div className="grid min-h-screen place-items-center p-6 text-center text-stone-600">Esta herramienta no está disponible.</div>;
  return <AnalyzerPage />;
}
function AnalyzerPage() {
  const [lang, setLang] = useLang();
  const es = lang === 'es';
  useVisit('analizador');
  const { data: defs } = useQuery({ queryKey: ['inv-defaults'], queryFn: () => api.get<{ rate: number; flipRate: number; homeRate?: number }>('/api/public/investor/defaults') });
  const [kind, setKind] = useState<Kind>(() => { const k = new URLSearchParams(location.search).get('tipo') as Kind; return k && KIND_UI[k] ? k : 'dscr'; });
  const [vals, setVals] = useState<Record<Kind, Record<string, string>>>(() => {
    const q = new URLSearchParams(location.search); const pre: Record<string, string> = {};
    for (const k of new Set(Object.values(FIELDS).flat().map((f) => f.k))) { const v = q.get(k); if (v && /^\d+(\.\d+)?$/.test(v)) pre[k] = v; }
    return { dscr: { ...pre }, str: { ...pre }, flip: { ...pre }, home: { ...pre }, hack: { ...pre }, livein: { ...pre } };
  });
  const [adv, setAdv] = useState(false);
  const [v, setV] = useState(emptyContact);
  const [extra, setExtra] = useState({ address: '', state: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const input = useMemo(() => {
    const base = { ...DEFAULTS[kind] };
    if (defs) base.rate = kind === 'flip' ? defs.flipRate : OWNER_KINDS.includes(kind) ? (defs.homeRate ?? base.rate) : defs.rate;
    for (const [k, s] of Object.entries(vals[kind])) { const x = Number(String(s).replace(/[^\d.]/g, '')); if (s !== '' && Number.isFinite(x)) base[k] = x; }
    return base;
  }, [kind, vals, defs]);
  const r = useMemo(() => analyze(kind, input), [kind, input]);
  useEffect(() => { setErr(''); }, [kind]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = contactError(lang, v); if (problem) { setErr(problem); return; }
    if (r.verdict === 'incomplete') { setErr(kind === 'home' ? (es ? 'Completa el precio y tu ingreso mensual primero.' : 'Fill in the price and your monthly income first.') : kind === 'hack' ? (es ? 'Completa el precio y la renta de las otras unidades primero.' : 'Fill in the price and the rent of the other units first.') : (es ? 'Completa el precio y la renta (o el ARV) primero.' : 'Fill in the price and rent (or ARV) first.')); return; }
    setBusy(true); setErr('');
    try {
      const res = await api.post('/api/public/investor', { ...utmFromSession(), kind, input, nombre: v.name, telefono: v.phone, email: v.email, website: v.website,
        consentimiento_tcpa: v.consent ? 'si' : 'no', address: extra.address, estado: extra.state, idioma: lang });
      if (res.token) location.href = `/analizador/r/${res.token}${lang === 'en' ? '?lang=en' : ''}`;
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  const fields = FIELDS[kind].filter((f) => adv || !f.adv);
  const shown = (f: F) => vals[kind][f.k] ?? (input[f.k] ? String(input[f.k]) : '');
  return (
    <PublicShell lang={lang} setLang={setLang} badge={<><BarChart3 className="size-4" />{es ? 'Analizador de inversión' : 'Investment analyzer'}</>}
      title={es ? '¿Esa propiedad te conviene? Sácale los números en 1 minuto' : 'Is that property right for you? Run the numbers in 1 minute'}
      sub={es ? 'Para invertir (renta larga, Airbnb, Fix & Flip) o para vivir ahí (casa propia, vive y renta, remodela donde vives). Resultado al instante y reporte gratis con tu nombre.' : 'To invest (long-term rental, Airbnb, Fix & Flip) or to live in (your own home, house hack, live-in flip). Instant results and a free report with your name.'}
      aside={<div className="space-y-4 lg:sticky lg:top-4 lg:self-start"><div className="rounded-2xl bg-white p-6 shadow-lg ring-1 ring-stone-200"><Results kind={kind} r={r} lang={lang} /></div>
        <p className="px-1 text-[11px] leading-relaxed text-stone-500">{DISCLAIMER[lang]}</p></div>}>
      <div className="mb-6 space-y-3" role="tablist">
        {([[es ? 'Para invertir' : 'To invest', INVEST_KINDS], [es ? 'Para vivir ahí (primer comprador)' : 'To live in (first-time buyer)', OWNER_KINDS]] as [string, Kind[]][]).map(([label, ks]) => (
          <div key={label}>
            <p className="mb-1.5 text-xs font-bold tracking-wide text-stone-500 uppercase">{label}</p>
            <div className="grid grid-cols-3 gap-2">
              {ks.map((k) => { const I = KIND_UI[k].icon; return (
                <button key={k} role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={clsx('flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center text-[13px] leading-tight font-semibold sm:flex-row sm:justify-center sm:text-sm', kind === k ? 'border-gold-400 bg-gold-50 text-ink-950 ring-2 ring-gold-200' : 'border-stone-200 text-stone-600 hover:border-stone-300')}>
                  <I className="size-5 shrink-0" />{KIND_UI[k][lang]}</button>); })}
            </div>
          </div>
        ))}
      </div>
      {KIND_NOTE[kind] && <div className="mb-5 flex gap-2.5 rounded-xl bg-sky-50 px-4 py-3 text-[13px] leading-relaxed text-sky-950"><Info className="mt-0.5 size-4 shrink-0" />{KIND_NOTE[kind]![lang]}</div>}
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <label key={kind + f.k}><span className="mb-1.5 block text-sm font-semibold">{f[lang]}</span>
            <div className="relative">{f.money && <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-stone-400">$</span>}
              <input className={clsx(inputCls, f.money && 'pl-8')} inputMode="decimal" value={shown(f)} placeholder="0"
                onChange={(e) => setVals({ ...vals, [kind]: { ...vals[kind], [f.k]: e.target.value } })} /></div></label>
        ))}
      </div>
      <button type="button" onClick={() => setAdv(!adv)} className="mt-3 text-sm font-semibold text-gold-700 hover:underline">{adv ? (es ? 'Ocultar supuestos avanzados' : 'Hide advanced assumptions') : (es ? 'Ver supuestos avanzados' : 'Show advanced assumptions')}</button>

      <form onSubmit={submit} noValidate className="mt-8 border-t border-stone-100 pt-6">
        <h2 className="mb-1 text-xl font-extrabold">{es ? 'Recibe tu reporte gratis' : 'Get your free report'}</h2>
        <p className="mb-5 text-sm text-stone-600">{OWNER_KINDS.includes(kind) ? (es ? 'Te damos un reporte para imprimir o compartir, y un especialista en préstamos revisa contigo cómo comprar.' : 'Get a printable report to share, and a loan specialist reviews with you how to buy.') : (es ? 'Te damos un reporte para imprimir o compartir, y un especialista en préstamos para inversionistas revisa tu caso.' : 'Get a printable report to share, and an investor-loan specialist reviews your case.')}</p>
        <ContactFields lang={lang} v={v} set={setV} err={err} busy={busy} cta={es ? 'Ver mi reporte' : 'See my report'} icon={<FileText className="size-4" />}>
          <label><span className="mb-1.5 block text-sm font-semibold">{es ? 'Dirección (opcional)' : 'Address (optional)'}</span><input className={inputCls} value={extra.address} onChange={(e) => setExtra({ ...extra, address: e.target.value })} /></label>
          <label><span className="mb-1.5 block text-sm font-semibold">{es ? 'Estado' : 'State'}</span><input className={inputCls} maxLength={2} value={extra.state} onChange={(e) => setExtra({ ...extra, state: e.target.value.toUpperCase() })} /></label>
        </ContactFields>
      </form>
    </PublicShell>
  );
}

export function AnalyzerReport() {
  const brand = useBrand();
  const { token } = useParams();
  const [lang, setLang] = useLang();
  const es = lang === 'es';
  const { data, isLoading, error } = useQuery({ queryKey: ['inv-report', token], queryFn: () => api.get<any>(`/api/public/investor/${token}`) });
  if (isLoading) return <PageLoader />;
  if (error || !data) return <div className="p-10 text-center text-stone-600">{es ? 'Reporte no encontrado.' : 'Report not found.'} <a className="font-semibold text-gold-700" href="/analizador">{es ? 'Crear uno nuevo' : 'Create a new one'}</a></div>;
  const kind = data.kind as Kind;
  const inputRows = FIELDS[kind].filter((f) => data.input[f.k] !== undefined);
  return (
    <div className="min-h-full bg-canvas print:bg-white">
      <div className="mx-auto max-w-3xl px-4 py-6 print:p-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <a href="/analizador" className="text-sm font-semibold text-gold-700 hover:underline">← {es ? 'Analizar otra propiedad' : 'Analyze another property'}</a>
          <div className="flex gap-2">
            <div className="flex rounded-lg bg-white p-0.5 text-xs ring-1 ring-stone-200">{(['es', 'en'] as const).map((k) => <button key={k} onClick={() => setLang(k)} className={clsx('rounded-md px-2.5 py-1 font-semibold uppercase', lang === k ? 'bg-ink-950 text-white' : 'text-stone-500')}>{k}</button>)}</div>
            <button onClick={() => window.print()} className="inline-flex h-9 items-center gap-2 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white"><Printer className="size-4" />{es ? 'Imprimir / PDF' : 'Print / PDF'}</button>
          </div>
        </div>
        <article className="overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-stone-200 print:rounded-none print:shadow-none print:ring-0">
          <header className="flex items-center justify-between gap-4 border-b-[3px] border-gold-500 bg-brand-navy px-6 py-5 text-white print:[-webkit-print-color-adjust:exact]">
            <Logo size="sm" sub={null} />
            <div className="text-right"><div className="text-xs font-semibold tracking-wide text-gold-300 uppercase">{OWNER_KINDS.includes(kind) ? (es ? 'Reporte de compra' : 'Home purchase report') : (es ? 'Reporte de inversión' : 'Investment report')}</div><div className="text-sm text-stone-300">{KIND_UI[kind][lang]}</div></div>
          </header>
          <div className="grid gap-6 p-6 sm:grid-cols-2">
            <div>
              <h1 className="text-xl font-extrabold">{data.address || (es ? 'Tu propiedad' : 'Your property')}</h1>
              <p className="text-sm text-stone-500">{data.name ? `${es ? 'Preparado para' : 'Prepared for'} ${data.name} · ` : ''}{new Date(data.created_at.replace(' ', 'T') + 'Z').toLocaleDateString(es ? 'es-US' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
              <h2 className="mt-5 mb-2 text-sm font-bold tracking-wide text-stone-500 uppercase">{es ? 'Supuestos' : 'Assumptions'}</h2>
              <dl className="divide-y divide-stone-100 text-sm">{inputRows.map((f) => <div key={f.k} className="flex justify-between gap-3 py-1.5"><dt className="text-stone-500">{f[lang]}</dt><dd className="font-semibold tabular">{f.money ? money(data.input[f.k]) : f.pct ? `${data.input[f.k]}%` : data.input[f.k]}</dd></div>)}</dl>
            </div>
            <div><Results kind={kind} r={data.result} lang={lang} /></div>
          </div>
          <div className="mx-6 mb-6 rounded-xl bg-stone-50 p-4 text-sm">
            <p className="font-semibold">{es ? '¿Siguiente paso?' : 'Next step?'}</p>
            <p className="mt-1 text-stone-600">{kind === 'home'
              ? (es ? 'Con una pre-aprobación sabrás tu precio real y podrás hacer ofertas con confianza. Revisemos tu crédito, ingresos y los programas para primeros compradores.' : 'A pre-approval tells you your real price so you can make offers with confidence. Let’s review your credit, income and first-time buyer programs.')
              : kind === 'hack'
              ? (es ? 'Con FHA o convencional puedes comprar de 2 a 4 unidades con poca inicial si vives en una. Revisemos cuánto de la renta cuenta para calificar.' : 'With FHA or conventional you can buy 2 to 4 units with a low down payment if you live in one. Let’s review how much of the rent counts to qualify.')
              : kind === 'livein'
              ? (es ? 'Con FHA 203k o HomeStyle financias la compra y la remodelación en un solo préstamo. Revisemos tu proyecto, el contratista y el avalúo.' : 'With FHA 203k or HomeStyle you finance the purchase and the renovation in one loan. Let’s review your project, contractor and appraisal.')
              : kind === 'flip'
              ? (es ? 'Con un préstamo Fix & Flip puedes financiar la compra y la remodelación. Revisemos tu proyecto y tu experiencia.' : 'A Fix & Flip loan can fund the purchase and the rehab. Let’s review your project and experience.')
              : (es ? 'Los préstamos DSCR califican con la renta de la propiedad, sin declarar impuestos personales. Revisemos tu escenario.' : 'DSCR loans qualify on the property’s rent, without personal tax returns. Let’s review your scenario.')}</p>
            {data.lo && <p className="mt-2 font-medium">{data.lo.name}{data.lo.nmls ? ` · NMLS ${data.lo.nmls}` : ''}</p>}
            <div className="mt-3 flex flex-wrap gap-2 print:hidden">
              <a href="/agendar?from=analizador" className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-gold px-4 text-sm font-bold text-ink-950"><CalendarDays className="size-4" />{es ? 'Agendar llamada' : 'Book a call'}</a>
              {(data.lo?.phone || data.company?.phone) && <a href={`tel:${data.lo?.phone || data.company.phone}`} className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold ring-1 ring-stone-200"><Phone className="size-4" />{es ? 'Llamar' : 'Call'}</a>}
            </div>
          </div>
          <footer className="border-t border-stone-100 px-6 py-4 text-[11px] leading-relaxed text-stone-500">
            <p>{DISCLAIMER[lang]}</p>
            <p className="mt-1 font-semibold">{data.company?.name || brand.company}{data.company?.nmls ? ` · NMLS #${data.company.nmls}` : ''} · Equal Housing Opportunity</p>
          </footer>
        </article>
      </div>
    </div>
  );
}

/** The same six scenarios inside the CRM (Calculadoras), for the advisor during a call: no lead form, with a
 *  summary to paste and a link that opens the client version already filled in. */
export function AdvisorAnalyzer() {
  const lang: Lang = 'es';
  const { data: defs } = useQuery({ queryKey: ['inv-defaults'], queryFn: () => api.get<{ rate: number; flipRate: number; homeRate?: number }>('/api/public/investor/defaults') });
  const [kind, setKind] = useState<Kind>(() => (localStorage.getItem('tvl.calc.an.kind') as Kind) || 'home');
  const [vals, setVals] = useState<Record<Kind, Record<string, string>>>(() => { try { return { dscr: {}, str: {}, flip: {}, home: {}, hack: {}, livein: {}, ...JSON.parse(localStorage.getItem('tvl.calc.an') || '{}') }; } catch { return { dscr: {}, str: {}, flip: {}, home: {}, hack: {}, livein: {} }; } });
  const [adv, setAdv] = useState(false);
  const [copied, setCopied] = useState('');
  useEffect(() => { try { localStorage.setItem('tvl.calc.an', JSON.stringify(vals)); localStorage.setItem('tvl.calc.an.kind', kind); } catch { /* ignore */ } }, [vals, kind]);
  const input = useMemo(() => {
    const base = { ...DEFAULTS[kind] };
    if (defs) base.rate = kind === 'flip' ? defs.flipRate : OWNER_KINDS.includes(kind) ? (defs.homeRate ?? base.rate) : defs.rate;
    for (const [k, v] of Object.entries(vals[kind])) { const x = Number(String(v).replace(/[^\d.-]/g, '')); if (v !== '' && Number.isFinite(x)) base[k] = x; }
    return base;
  }, [kind, vals, defs]);
  const r = useMemo(() => analyze(kind, input), [kind, input]);
  const fields = FIELDS[kind].filter((f) => adv || !f.adv);
  const shown = (f: F) => vals[kind][f.k] ?? (input[f.k] ? String(input[f.k]) : '');
  const typed = Object.entries(vals[kind]).filter(([, v]) => v !== '' && /^-?\d+(\.\d+)?$/.test(String(v).replace(/[^\d.-]/g, '')));
  const link = `${location.origin}/analizador?tipo=${kind}${typed.map(([k, v]) => `&${k}=${String(v).replace(/[^\d.]/g, '')}`).join('')}`;
  function summary() {
    const v = VERDICT[r.verdict].es;
    const lines = FIELDS[kind].filter((f) => input[f.k] !== undefined && (input[f.k] || !f.adv)).slice(0, 8).map((f) => `${f.es}: ${f.money ? money(input[f.k]) : f.pct ? `${input[f.k]}%` : input[f.k]}`);
    const out = (document.querySelector('#an-results dl') as HTMLElement | null)?.innerText.split('\n').filter(Boolean) || [];
    const res: string[] = []; for (let i = 0; i + 1 < out.length; i += 2) res.push(`${out[i]}: ${out[i + 1]}`);
    return `${KIND_UI[kind].es} — ${v}\n\nDatos:\n${lines.join('\n')}\n\nResultado estimado:\n${res.join('\n')}\n\n${DISCLAIMER.es}`;
  }
  const copy = (txt: string, what: string) => { navigator.clipboard?.writeText(txt).then(() => { setCopied(what); setTimeout(() => setCopied(''), 1800); }); };
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
      <div className="rounded-2xl bg-white p-5 ring-1 ring-stone-200">
        <div className="mb-5 space-y-3" role="tablist">
          {([['Para invertir', INVEST_KINDS], ['Para vivir ahí (primer comprador)', OWNER_KINDS]] as [string, Kind[]][]).map(([label, ks]) => (
            <div key={label}>
              <p className="mb-1.5 text-xs font-bold tracking-wide text-stone-500 uppercase">{label}</p>
              <div className="grid grid-cols-3 gap-2">{ks.map((k) => { const I = KIND_UI[k].icon; return (
                <button key={k} role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={clsx('flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-center text-[13px] leading-tight font-semibold sm:flex-row sm:justify-center', kind === k ? 'border-gold-400 bg-gold-50 text-ink-950 ring-2 ring-gold-200' : 'border-stone-200 text-stone-600 hover:border-stone-300')}>
                  <I className="size-5 shrink-0" />{KIND_UI[k].es}</button>); })}</div>
            </div>
          ))}
        </div>
        {KIND_NOTE[kind] && <div className="mb-5 flex gap-2.5 rounded-xl bg-sky-50 px-4 py-3 text-[13px] leading-relaxed text-sky-950"><Info className="mt-0.5 size-4 shrink-0" />{KIND_NOTE[kind]!.es}</div>}
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((f) => (
            <label key={kind + f.k}><span className="mb-1.5 block text-sm font-semibold">{f.es}</span>
              <div className="relative">{f.money && <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-stone-400">$</span>}
                <input className={clsx(inputCls, f.money && 'pl-8')} inputMode="decimal" value={shown(f)} placeholder="0" onChange={(e) => setVals({ ...vals, [kind]: { ...vals[kind], [f.k]: e.target.value } })} /></div></label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-4">
          <button type="button" onClick={() => setAdv(!adv)} className="text-sm font-semibold text-gold-700 hover:underline">{adv ? 'Ocultar supuestos avanzados' : 'Ver supuestos avanzados'}</button>
          <button type="button" onClick={() => setVals({ ...vals, [kind]: {} })} className="text-sm font-semibold text-stone-500 hover:underline">Limpiar</button>
        </div>
      </div>
      <div className="space-y-3 lg:sticky lg:top-24 lg:self-start">
        <div id="an-results" className="rounded-2xl bg-white p-6 shadow-lg ring-1 ring-stone-200"><Results kind={kind} r={r} lang={lang} /></div>
        <div className="grid gap-2">
          <button onClick={() => copy(summary(), 'sum')} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white"><FileText className="size-4" />{copied === 'sum' ? 'Copiado ✓' : 'Copiar resumen para el cliente'}</button>
          <button onClick={() => copy(link, 'link')} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold ring-1 ring-stone-200"><BarChart3 className="size-4" />{copied === 'link' ? 'Link copiado ✓' : 'Copiar link con estos números'}</button>
          <a href={link} target="_blank" rel="noreferrer" className="text-center text-sm font-semibold text-gold-700 hover:underline">Abrir la versión del cliente</a>
        </div>
        <p className="px-1 text-[11px] leading-relaxed text-stone-500">{DISCLAIMER.es} El link abre la calculadora pública con estos datos: el cliente puede pedir su reporte y entra como lead.</p>
      </div>
    </div>
  );
}
