// /analizador — investor property analyzer (DSCR rental, Airbnb, Fix & Flip) with instant results,
// and /analizador/r/:token — the branded, printable report saved after the visitor leaves their contact.
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { BarChart3, Building2, Hammer, Palmtree, Printer, CalendarDays, FileText, Phone } from 'lucide-react';
import { api } from '../lib/api';
import { money } from '../lib/format';
import { analyze, DEFAULTS, type Kind, type Verdict } from '../lib/investor';
import { PublicShell, ContactFields, contactError, emptyContact, inputCls, useLang, useVisit, utmFromSession, type Lang } from './PublicShell';
import { Logo } from '../components/Brand';
import { PageLoader } from '../components/ui';
import { useBrand, brandLine } from '../lib/brand';

const KIND_UI: Record<Kind, { es: string; en: string; icon: any }> = {
  dscr: { es: 'Renta larga (DSCR)', en: 'Long-term rental (DSCR)', icon: Building2 },
  str: { es: 'Airbnb / renta corta', en: 'Airbnb / short-term', icon: Palmtree },
  flip: { es: 'Fix & Flip', en: 'Fix & Flip', icon: Hammer },
};
type F = { k: string; es: string; en: string; money?: boolean; pct?: boolean; adv?: boolean };
const FIELDS: Record<Kind, F[]> = {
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
};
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

function Results({ kind, r, lang }: { kind: Kind; r: ReturnType<typeof analyze>; lang: Lang }) {
  const es = lang === 'es';
  const v = VERDICT[r.verdict];
  const rows: [string, string, boolean?][] = kind === 'flip'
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
      {kind !== 'flip' && r.verdict !== 'incomplete' && <p className="mt-3 text-xs leading-relaxed text-stone-500">{es ? 'DSCR = renta ÷ pago total (PITIA). Muchos lenders DSCR piden 1.0 o más; con 1.25+ consigues mejores términos.' : 'DSCR = rent ÷ total payment (PITIA). Many DSCR lenders want 1.0+; 1.25+ gets better terms.'}</p>}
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
  const { data: defs } = useQuery({ queryKey: ['inv-defaults'], queryFn: () => api.get<{ rate: number; flipRate: number }>('/api/public/investor/defaults') });
  const [kind, setKind] = useState<Kind>(() => { const k = new URLSearchParams(location.search).get('tipo'); return k === 'str' || k === 'flip' ? k : 'dscr'; });
  const [vals, setVals] = useState<Record<Kind, Record<string, string>>>({ dscr: {}, str: {}, flip: {} });
  const [adv, setAdv] = useState(false);
  const [v, setV] = useState(emptyContact);
  const [extra, setExtra] = useState({ address: '', state: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const input = useMemo(() => {
    const base = { ...DEFAULTS[kind] };
    if (defs) base.rate = kind === 'flip' ? defs.flipRate : defs.rate;
    for (const [k, s] of Object.entries(vals[kind])) { const x = Number(String(s).replace(/[^\d.]/g, '')); if (s !== '' && Number.isFinite(x)) base[k] = x; }
    return base;
  }, [kind, vals, defs]);
  const r = useMemo(() => analyze(kind, input), [kind, input]);
  useEffect(() => { setErr(''); }, [kind]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = contactError(lang, v); if (problem) { setErr(problem); return; }
    if (r.verdict === 'incomplete') { setErr(es ? 'Completa el precio y la renta (o el ARV) primero.' : 'Fill in the price and rent (or ARV) first.'); return; }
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
      title={es ? '¿Ese inmueble es buen negocio? Sácale los números en 1 minuto' : 'Is that property a good deal? Run the numbers in 1 minute'}
      sub={es ? 'Renta a largo plazo (DSCR), Airbnb o Fix & Flip. Resultado al instante y reporte gratis con tu nombre.' : 'Long-term rental (DSCR), Airbnb or Fix & Flip. Instant results and a free report with your name.'}
      aside={<div className="space-y-4 lg:sticky lg:top-4 lg:self-start"><div className="rounded-2xl bg-white p-6 shadow-lg ring-1 ring-stone-200"><Results kind={kind} r={r} lang={lang} /></div>
        <p className="px-1 text-[11px] leading-relaxed text-stone-500">{DISCLAIMER[lang]}</p></div>}>
      <div className="mb-6 grid grid-cols-3 gap-2" role="tablist">
        {(Object.keys(KIND_UI) as Kind[]).map((k) => { const I = KIND_UI[k].icon; return (
          <button key={k} role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={clsx('flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center text-[13px] font-semibold sm:flex-row sm:justify-center sm:text-sm', kind === k ? 'border-gold-400 bg-gold-50 text-ink-950 ring-2 ring-gold-200' : 'border-stone-200 text-stone-600 hover:border-stone-300')}>
            <I className="size-5" />{KIND_UI[k][lang]}</button>); })}
      </div>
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
        <p className="mb-5 text-sm text-stone-600">{es ? 'Te damos un reporte para imprimir o compartir, y un especialista en préstamos para inversionistas revisa tu caso.' : 'Get a printable report to share, and an investor-loan specialist reviews your case.'}</p>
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
            <div className="text-right"><div className="text-xs font-semibold tracking-wide text-gold-300 uppercase">{es ? 'Reporte de inversión' : 'Investment report'}</div><div className="text-sm text-stone-300">{KIND_UI[kind][lang]}</div></div>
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
            <p className="mt-1 text-stone-600">{kind === 'flip'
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
