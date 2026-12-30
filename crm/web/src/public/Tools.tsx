import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  CalendarDays, CheckCircle2, ClipboardList, Home, HandCoins, Landmark, Gauge, Receipt, Briefcase, Printer, Phone, MessageCircle, Mail, Download, Share2, Info, ArrowRight, Send, Globe, MapPin,
} from 'lucide-react';
import { api } from '../lib/api';
import { money } from '../lib/format';
import { useBrand, brandLine } from '../lib/brand';
import { Logo } from '../components/Brand';
import { PublicShell, ContactFields, contactError, emptyContact, inputCls, useLang, useVisit, utmFromSession, CONSENT, type Lang } from './PublicShell';

/* ---------- shared pieces ---------- */
const pmt = (P: number, ratePct: number, months = 360) => { if (P <= 0) return 0; const r = ratePct / 100 / 12; return r ? (P * r) / (1 - Math.pow(1 + r, -months)) : P / months; };
const balanceAfter = (P: number, ratePct: number, paidMonths: number, months = 360) => { const r = ratePct / 100 / 12; if (!r) return P * (1 - paidMonths / months); const m = pmt(P, ratePct, months); return P * Math.pow(1 + r, paidMonths) - m * ((Math.pow(1 + r, paidMonths) - 1) / r); };
const n = (s: string) => { const x = Number(String(s).replace(/[^\d.]/g, '')); return Number.isFinite(x) ? x : 0; };
const tr = (lang: Lang) => (es: string, en: string) => (lang === 'es' ? es : en);
const useRate = () => useQuery<{ rate: number }>({ queryKey: ['tools-rate'], queryFn: () => api.get('/api/public/tools'), staleTime: 10 * 60e3 }).data?.rate;

function Num({ label, value, set, money: isMoney, suffix, hint }: { label: string; value: string; set: (v: string) => void; money?: boolean; suffix?: string; hint?: string }) {
  return (
    <label className="block"><span className="mb-1.5 block text-sm font-semibold">{label}</span>
      <div className="relative">{isMoney && <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-stone-400">$</span>}
        <input className={clsx(inputCls, isMoney && 'pl-8', suffix && 'pr-10')} inputMode="decimal" value={value} onChange={(e) => set(e.target.value.replace(/[^\d.,]/g, ''))} />
        {suffix && <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-stone-400">{suffix}</span>}</div>
      {hint && <span className="mt-1 block text-xs text-stone-500">{hint}</span>}
    </label>
  );
}
function Choice<T extends string>({ label, value, set, options }: { label: string; value: T; set: (v: T) => void; options: [T, string][] }) {
  return (
    <div><span className="mb-1.5 block text-sm font-semibold">{label}</span>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>{options.map(([k, l]) => (
        <button type="button" key={k} role="radio" aria-checked={value === k} onClick={() => set(k)} className={clsx('rounded-xl border px-3.5 py-2.5 text-sm font-semibold', value === k ? 'border-gold-400 bg-gold-50 text-ink-950 ring-2 ring-gold-200' : 'border-stone-200 text-stone-600 hover:border-stone-300')}>{l}</button>
      ))}</div>
    </div>
  );
}
function Results({ title, big, bigLabel, rows, tone = 'gold', note }: { title: string; big: string; bigLabel: string; rows: [string, string][]; tone?: 'gold' | 'green' | 'amber'; note?: ReactNode }) {
  return (
    <div className="h-fit rounded-2xl bg-ink-950 p-6 text-white shadow-lg lg:sticky lg:top-6">
      <p className="text-xs font-bold tracking-wide text-stone-400 uppercase">{title}</p>
      <p className="mt-3 text-sm text-stone-400">{bigLabel}</p>
      <p className={clsx('font-display text-[38px] leading-none font-extrabold tabular-nums', tone === 'green' ? 'text-emerald-300' : tone === 'amber' ? 'text-amber-300' : 'text-gold-300')}>{big}</p>
      <dl className="mt-5 space-y-2.5 text-sm">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-ink-800 pb-2.5 last:border-0"><dt className="text-stone-400">{k}</dt><dd className="text-right font-semibold tabular-nums">{v}</dd></div>)}</dl>
      {note && <div className="mt-4 rounded-lg bg-ink-800 p-3 text-[13px] leading-relaxed text-stone-300">{note}</div>}
    </div>
  );
}
function Disclaimer({ lang, extra }: { lang: Lang; extra?: string }) {
  const t = tr(lang);
  return <p className="mt-6 text-xs leading-relaxed text-stone-500">{extra ? extra + ' ' : ''}{t('Resultados estimados con fines educativos; no son una oferta de crédito, aprobación ni compromiso de tasa. Los números finales dependen de tu crédito, ingresos, la propiedad y el programa, y se confirman en tu Loan Estimate oficial.', 'Estimates for educational purposes only; not a loan offer, approval or rate commitment. Final numbers depend on your credit, income, the property and the program, and are confirmed on your official Loan Estimate.')}</p>;
}
/** The lead step under each tool: the result travels to the advisor as the lead's summary. */
function LeadBox({ tool, lang, summary, extra, title, cta, bare }: { tool: string; lang: Lang; summary: string; extra?: Record<string, unknown>; title: string; cta: string; bare?: boolean }) {
  const brand = useBrand();
  const t = tr(lang);
  const [v, setV] = useState(emptyContact);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = contactError(lang, v); if (problem) { setErr(problem); return; }
    setBusy(true); setErr('');
    try {
      await api.post(`/api/public/tool/${tool}`, { ...utmFromSession(), ...v, ...extra, summary, lang, from: location.pathname, consent_text: CONSENT[lang].replace('{empresa}', brand.company || '') });
      setDone(true);
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  }
  if (done) return (
    <div className="mt-8 rounded-2xl bg-gold-50 p-6 text-center ring-1 ring-gold-200">
      <CheckCircle2 className="mx-auto size-10 text-gold-600" />
      <p className="mt-2 text-xl font-extrabold">{t('¡Listo! Te contactamos muy pronto.', 'Done! We will contact you very soon.')}</p>
      <p className="mt-1 text-stone-600">{t('Ya tenemos tus números. Si prefieres, escoge tú la hora:', 'We have your numbers. If you prefer, pick a time:')}</p>
      <a href={`/agendar?from=${tool}`} className="mt-4 inline-flex h-12 items-center gap-2 rounded-xl bg-ink-950 px-6 font-semibold text-white"><CalendarDays className="size-4" />{t('Agendar una llamada', 'Book a call')}</a>
    </div>
  );
  return (
    <form onSubmit={submit} noValidate className={bare ? '' : 'mt-8 border-t border-stone-200 pt-6'}>
      <h2 className="mb-1 text-xl font-extrabold">{title}</h2>
      <p className="mb-5 text-sm text-stone-600">{t('Un asesor licenciado revisa tu caso sin costo y sin compromiso. No hacemos consulta de crédito en este paso.', 'A licensed advisor reviews your case at no cost and no obligation. No credit check at this step.')}</p>
      <ContactFields lang={lang} v={v} set={setV} err={err} busy={busy} cta={cta} icon={<Send className="size-4" />} />
    </form>
  );
}
function Page({ slug, icon, badge, title, sub, aside, children }: { slug: string; icon: ReactNode; badge: [string, string]; title: [string, string]; sub: [string, string]; aside?: (lang: Lang) => ReactNode; children: (lang: Lang) => ReactNode }) {
  const [lang, setLang] = useLang();
  useVisit(`herramienta-${slug}`);
  useEffect(() => { document.title = lang === 'es' ? title[0] : title[1]; }, [lang, title]);
  const i = lang === 'es' ? 0 : 1;
  return <PublicShell lang={lang} setLang={setLang} badge={<>{icon}{badge[i]}</>} title={title[i]} sub={sub[i]} aside={aside?.(lang)}>{children(lang)}</PublicShell>;
}

/* ---------- 1. Document checklist ---------- */
type Check = { type: string; es: { name: string; description: string | null }[]; en: { name: string; description: string | null }[]; packages: { key: string; name: string }[] };
const DOC_TYPES: [string, string, string][] = [['w2', 'Empleado (W-2)', 'Employee (W-2)'], ['fha', 'FHA', 'FHA'], ['va', 'Veterano (VA)', 'Veteran (VA)'], ['self', 'Negocio propio', 'Self-employed'], ['p1099', 'Contratista 1099', '1099 contractor'], ['itin', 'ITIN', 'ITIN'], ['investor', 'Inversionista', 'Investor'], ['refi', 'Refinanciar', 'Refinance']];
const EXTRA_EN: Record<string, string> = { gift: 'Down payment gift', renter: 'Pays rent / first-time buyer', deposits: 'Large deposits', newjob: 'New job or employment gap', retired: 'Retired / Social Security', rental: 'Rental income', selling: 'Selling current home', divorce: 'Divorce or separation', llc: 'Buying with an LLC' };
export function DocsChecklist() {
  const [type, setType] = useState(() => new URLSearchParams(location.search).get('tipo') || 'w2');
  const [extras, setExtras] = useState<string[]>([]);
  const [have, setHave] = useState<Record<string, boolean>>(() => { try { return JSON.parse(localStorage.getItem('tvl-docs-have') || '{}'); } catch { return {}; } });
  useEffect(() => { try { localStorage.setItem('tvl-docs-have', JSON.stringify(have)); } catch { /* ignore */ } }, [have]);
  const { data } = useQuery<Check>({ queryKey: ['checklist', type, extras.join(',')], queryFn: () => api.get(`/api/public/checklist?type=${type}&extras=${extras.join(',')}`) });
  return (
    <Page slug="documentos" icon={<ClipboardList className="size-4" />} badge={['Checklist de documentos', 'Document checklist']}
      title={['Los documentos que vas a necesitar para tu préstamo', 'The documents you will need for your loan']}
      sub={['Escoge tu situación y te damos la lista exacta. Tenerlos listos acelera tu aprobación.', 'Pick your situation and get the exact list. Having them ready speeds up your approval.']}>
      {(lang) => {
        const t = tr(lang); const list = data ? data[lang] : [];
        const got = list.filter((d) => have[d.name]).length;
        const typeName = DOC_TYPES.find((x) => x[0] === type)?.[lang === 'es' ? 1 : 2] || type;
        return <>
          <div className="no-print space-y-5">
            <Choice label={t('¿Cuál es tu situación?', 'What is your situation?')} value={type} set={setType} options={DOC_TYPES.map(([k, es, en]) => [k, lang === 'es' ? es : en])} />
            <div><span className="mb-1.5 block text-sm font-semibold">{t('¿Aplica algo de esto? (opcional)', 'Does any of this apply? (optional)')}</span>
              <div className="flex flex-wrap gap-2">{(data?.packages || []).map((p) => (
                <label key={p.key} className={clsx('flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm', extras.includes(p.key) ? 'border-gold-400 bg-gold-50' : 'border-stone-200')}>
                  <input type="checkbox" className="size-4 accent-[#03002e]" checked={extras.includes(p.key)} onChange={(e) => setExtras(e.target.checked ? [...extras, p.key] : extras.filter((x) => x !== p.key))} />{lang === 'es' ? p.name : EXTRA_EN[p.key] || p.name}</label>
              ))}</div></div>
          </div>
          <div className="mt-6 flex items-center justify-between gap-3">
            <p className="font-bold">{t(`Tu lista: ${typeName}`, `Your list: ${typeName}`)} <span className="font-normal text-stone-500">· {t(`tienes ${got} de ${list.length}`, `you have ${got} of ${list.length}`)}</span></p>
            <button type="button" onClick={() => window.print()} className="no-print inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold ring-1 ring-stone-200 hover:bg-stone-50"><Printer className="size-4" />{t('Imprimir', 'Print')}</button>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-gold-500 transition-all" style={{ width: `${list.length ? (got / list.length) * 100 : 0}%` }} /></div>
          <ul className="mt-4 divide-y divide-stone-100">{list.map((d) => (
            <li key={d.name}><label className="flex cursor-pointer gap-3 py-3"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[#03002e]" checked={!!have[d.name]} onChange={(e) => setHave({ ...have, [d.name]: e.target.checked })} />
              <span><span className={clsx('font-semibold', have[d.name] && 'text-stone-400 line-through')}>{d.name}</span>{d.description && <span className="block text-sm text-stone-500">{d.description}</span>}</span></label></li>
          ))}</ul>
          <p className="mt-3 rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-950"><Info className="mr-1.5 inline size-4" />{t('No mandes documentos por WhatsApp ni por correo. Cuando empieces, te damos un portal seguro para subirlos.', 'Do not send documents by WhatsApp or email. When you start, you get a secure portal to upload them.')}</p>
          <div className="no-print"><LeadBox tool="documentos" lang={lang} title={t('¿Quieres que un asesor revise tu lista contigo?', 'Want an advisor to go over your list with you?')} cta={t('Quiero ayuda con mis documentos', 'Help me with my documents')}
            summary={`Situación: ${DOC_TYPES.find((x) => x[0] === type)?.[1]}${extras.length ? `; extras: ${extras.join(', ')}` : ''}; tiene ${got} de ${list.length} documentos`}
            extra={{ program: { w2: 'conventional', fha: 'fha', va: 'va', self: 'bankstatement', p1099: 'p1099', itin: 'itin', investor: 'dscr', refi: 'refi' }[type], purpose: type === 'refi' ? 'refi' : 'purchase' }} /></div>
        </>;
      }}
    </Page>
  );
}

/* ---------- 2. Rent vs buy ---------- */
export function RentOrBuy() {
  const rate = useRate();
  const [f, setF] = useState({ rent: '1800', price: '320000', down: '3.5', rate: '', taxes: '', ins: '2400', hoa: '0', years: '5', rentUp: '4', appr: '3' });
  const s = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const r = useMemo(() => {
    const price = n(f.price), down = n(f.down) / 100, rt = n(f.rate) || rate || 6.75, yrs = Math.min(30, Math.max(1, Math.round(n(f.years)) || 5));
    const loan = price * (1 - down), pi = pmt(loan, rt), tax = (n(f.taxes) || price * 0.012) / 12, ins = n(f.ins) / 12, hoa = n(f.hoa);
    const mi = down < 0.2 ? (loan * 0.0055) / 12 : 0;
    const own = pi + tax + ins + hoa + mi;
    let rentTotal = 0; for (let y = 0; y < yrs; y++) rentTotal += n(f.rent) * 12 * Math.pow(1 + n(f.rentUp) / 100, y);
    const value = price * Math.pow(1 + n(f.appr) / 100, yrs), bal = balanceAfter(loan, rt, yrs * 12);
    const equity = value - bal, closing = price * 0.03, downCash = price * down;
    const ownCost = own * 12 * yrs + downCash + closing - equity;
    return { rt, yrs, own, pi, mi, rentTotal, equity, ownCost, downCash, closing, diff: own - n(f.rent), wins: ownCost < rentTotal };
  }, [f, rate]);
  return (
    <Page slug="rentar-o-comprar" icon={<Home className="size-4" />} badge={['¿Rentar o comprar?', 'Rent or buy?']}
      title={['¿Te conviene más seguir rentando o comprar tu casa?', 'Is it better to keep renting or to buy your home?']}
      sub={['Compara lo que pagas de renta con lo que pagarías por una casa, y cuánto patrimonio acumularías.', 'Compare your rent with what you would pay for a home, and how much wealth you would build.']}
      aside={(lang) => { const t = tr(lang); return <Results title={t(`Resultado en ${r.yrs} años`, `Result in ${r.yrs} years`)} bigLabel={t('Patrimonio (equity) que acumularías', 'Equity you would build')} big={money(Math.max(0, r.equity))} tone={r.wins ? 'green' : 'amber'}
        rows={[[t('Pagarías al mes (aprox.)', 'Monthly payment (approx.)'), money(r.own)], [t('Diferencia con tu renta', 'Difference vs your rent'), `${r.diff >= 0 ? '+' : '−'}${money(Math.abs(r.diff))}`], [t(`Renta total en ${r.yrs} años`, `Total rent in ${r.yrs} years`), money(r.rentTotal)], [t('Costo neto de comprar', 'Net cost of buying'), money(r.ownCost)], [t('Inicial + costos de cierre', 'Down payment + closing costs'), money(r.downCash + r.closing)]]}
        note={r.wins ? t('Comprar te sale más barato que rentar en este plazo, y además la casa es tuya.', 'Buying costs less than renting over this period, and the home is yours.') : t('En este plazo rentar sale más barato. Prueba con más años o con otra casa: el patrimonio crece con el tiempo.', 'Renting costs less over this period. Try more years or another home: equity grows over time.')} />; }}>
      {(lang) => { const t = tr(lang); return <>
        <div className="grid gap-4 sm:grid-cols-2">
          <Num label={t('Tu renta al mes', 'Your monthly rent')} value={f.rent} set={s('rent')} money />
          <Num label={t('Precio de la casa', 'Home price')} value={f.price} set={s('price')} money />
          <Num label={t('Inicial (%)', 'Down payment (%)')} value={f.down} set={s('down')} suffix="%" hint={t('FHA desde 3.5%, convencional desde 3%.', 'FHA from 3.5%, conventional from 3%.')} />
          <Num label={t('Tasa de ejemplo (%)', 'Example rate (%)')} value={f.rate || String(rate ?? '')} set={s('rate')} suffix="%" hint={t('Puedes cambiarla. No es una oferta.', 'You can change it. Not an offer.')} />
          <Num label={t('Impuestos de la casa al año', 'Property taxes per year')} value={f.taxes} set={s('taxes')} money hint={t('Vacío = 1.2% del precio.', 'Empty = 1.2% of price.')} />
          <Num label={t('Seguro de la casa al año', 'Home insurance per year')} value={f.ins} set={s('ins')} money />
          <Num label={t('HOA al mes', 'HOA per month')} value={f.hoa} set={s('hoa')} money />
          <Num label={t('¿En cuántos años comparamos?', 'Compare over how many years?')} value={f.years} set={s('years')} />
          <Num label={t('Aumento de renta al año (%)', 'Yearly rent increase (%)')} value={f.rentUp} set={s('rentUp')} suffix="%" />
          <Num label={t('Valorización de la casa al año (%)', 'Yearly home appreciation (%)')} value={f.appr} set={s('appr')} suffix="%" />
        </div>
        <Disclaimer lang={lang} extra={t('Incluye seguro hipotecario aprox. con menos de 20% de inicial y 3% de costos de cierre; no incluye beneficios de impuestos ni mantenimiento.', 'Includes approx. mortgage insurance under 20% down and 3% closing costs; excludes tax benefits and maintenance.')} />
        <LeadBox tool="rentar-o-comprar" lang={lang} title={t('¿Quieres ver cuánto calificas de verdad?', 'Want to see what you really qualify for?')} cta={t('Quiero mi pre-calificación', 'Get my pre-qualification')}
          summary={`Renta ${money(n(f.rent))}/mes; casa ${money(n(f.price))} con ${f.down}% inicial; pago aprox. ${money(r.own)}; equity en ${r.yrs} años ${money(r.equity)}`} extra={{ price: n(f.price), down_payment: Math.round(n(f.price) * n(f.down) / 100) }} />
      </>; }}
    </Page>
  );
}

/* ---------- 3. Down payment assistance ---------- */
export function DownPaymentHelp() {
  const [f, setF] = useState({ state: 'FL', first: 'yes', vet: 'no', rural: 'unsure', income: '', size: '3', credit: '640', job: 'other', price: '300000' });
  const s = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const credit = n(f.credit), price = n(f.price);
  const items = useMemo(() => {
    const out: { key: string; es: [string, string]; en: [string, string]; down: number | null }[] = [];
    if (f.vet === 'yes') out.push({ key: 'va', es: ['VA: 0% de inicial', 'Para veteranos, militares activos y algunos cónyuges. Sin seguro hipotecario mensual.'], en: ['VA: 0% down', 'For veterans, active military and some spouses. No monthly mortgage insurance.'], down: 0 });
    if (f.rural !== 'no') out.push({ key: 'usda', es: ['USDA: 0% de inicial', 'Para zonas rurales y suburbanas elegibles, con límite de ingreso del hogar. Revisamos si tu zona califica.'], en: ['USDA: 0% down', 'For eligible rural and suburban areas, with a household income limit. We check if your area qualifies.'], down: 0 });
    if (credit >= 580) out.push({ key: 'fha', es: ['FHA: desde 3.5% de inicial', 'Con crédito desde 580. El inicial puede venir de un regalo de familia.'], en: ['FHA: from 3.5% down', 'With credit from 580. The down payment can be a family gift.'], down: 0.035 });
    else if (credit >= 500) out.push({ key: 'fha', es: ['FHA con 10% de inicial', 'Con crédito entre 500 y 579, FHA pide 10%. Subir a 580 baja el inicial a 3.5%.'], en: ['FHA with 10% down', 'With credit between 500 and 579, FHA requires 10%. Reaching 580 lowers it to 3.5%.'], down: 0.1 });
    if (credit >= 620 && f.first === 'yes') out.push({ key: 'conv', es: ['Convencional: desde 3% de inicial', 'Para primeros compradores con crédito desde 620. Hay opciones con seguro hipotecario reducido si tu ingreso está bajo el límite de tu zona.'], en: ['Conventional: from 3% down', 'For first-time buyers with credit from 620. Reduced mortgage insurance options if your income is under your area limit.'], down: 0.03 });
    out.push({ key: 'hfa', es: [`Ayuda de la agencia de vivienda de tu estado (${f.state || '—'})`, 'Muchos estados dan segundas hipotecas o subsidios para el inicial y el cierre, algunas sin pagos mensuales o perdonables. Tienen límites de ingreso y precio.'], en: [`Your state housing agency assistance (${f.state || '—'})`, 'Many states offer second mortgages or grants for down payment and closing, some with no monthly payment or forgivable. They have income and price limits.'], down: null });
    out.push({ key: 'local', es: ['Programas de tu ciudad o condado', 'Algunas ciudades y condados tienen fondos propios para compradores de la zona.'], en: ['City or county programs', 'Some cities and counties have their own funds for local buyers.'], down: null });
    if (f.job !== 'other') out.push({ key: 'job', es: ['Programas por profesión', 'Algunos estados y lenders tienen ayudas para maestros, policías, bomberos, personal de salud y militares.'], en: ['Programs by profession', 'Some states and lenders have help for teachers, police, firefighters, healthcare workers and military.'], down: null });
    return out;
  }, [f, credit]);
  const minDown = items.filter((i) => i.down !== null).reduce((m, i) => Math.min(m, i.down!), 1);
  return (
    <Page slug="ayudas-inicial" icon={<HandCoins className="size-4" />} badge={['Ayudas para el inicial', 'Down payment help']}
      title={['Descubre qué ayudas para el pago inicial podrían aplicarte', 'Find out which down payment help could apply to you']}
      sub={['Responde 8 preguntas. Te mostramos los programas que podrían ayudarte a comprar con menos dinero.', 'Answer 8 questions. We show you programs that could help you buy with less money.']}
      aside={(lang) => { const t = tr(lang); return <Results title={t('Tu resultado', 'Your result')} bigLabel={t('Inicial más bajo posible (aprox.)', 'Lowest possible down payment (approx.)')} big={minDown < 1 ? money(price * minDown) : '—'} tone="green"
        rows={[[t('Programas que podrían aplicar', 'Programs that could apply'), String(items.length)], [t('Inicial mínimo', 'Minimum down'), minDown < 1 ? `${(minDown * 100).toFixed(1).replace('.0', '')}%` : '—'], [t('Precio de la casa', 'Home price'), money(price)]]}
        note={t('Las ayudas del estado y la ciudad pueden cubrir parte de ese inicial y de los costos de cierre.', 'State and city programs can cover part of that down payment and closing costs.')} />; }}>
      {(lang) => { const t = tr(lang); return <>
        <div className="grid gap-5 sm:grid-cols-2">
          <label><span className="mb-1.5 block text-sm font-semibold">{t('Estado donde quieres comprar', 'State where you want to buy')}</span><input className={inputCls} maxLength={2} value={f.state} onChange={(e) => s('state')(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} /></label>
          <Num label={t('Precio aproximado de la casa', 'Approximate home price')} value={f.price} set={s('price')} money />
          <Choice label={t('¿Es tu primera casa? (o no has tenido casa en 3 años)', 'First home? (or no home in the last 3 years)')} value={f.first} set={s('first')} options={[['yes', t('Sí', 'Yes')], ['no', 'No']]} />
          <Choice label={t('¿Eres veterano o militar?', 'Veteran or military?')} value={f.vet} set={s('vet')} options={[['yes', t('Sí', 'Yes')], ['no', 'No']]} />
          <Choice label={t('¿Zona rural o a las afueras?', 'Rural area or outskirts?')} value={f.rural} set={s('rural')} options={[['yes', t('Sí', 'Yes')], ['no', 'No'], ['unsure', t('No sé', 'Not sure')]]} />
          <Choice label={t('Tu crédito aproximado', 'Your approximate credit')} value={f.credit} set={s('credit')} options={[['540', '500-579'], ['600', '580-619'], ['640', '620-679'], ['700', '680+']]} />
          <Num label={t('Ingreso del hogar al año (opcional)', 'Household income per year (optional)')} value={f.income} set={s('income')} money />
          <Num label={t('Personas en tu hogar', 'People in your household')} value={f.size} set={s('size')} />
          <div className="sm:col-span-2"><Choice label={t('¿Trabajas en alguna de estas áreas?', 'Do you work in one of these fields?')} value={f.job} set={s('job')} options={[['teacher', t('Educación', 'Education')], ['safety', t('Policía o bomberos', 'Police or fire')], ['health', t('Salud', 'Healthcare')], ['other', t('Otra', 'Other')]]} /></div>
        </div>
        <h2 className="mt-8 text-lg font-extrabold">{t('Programas que podrían aplicarte', 'Programs that could apply to you')}</h2>
        <ul className="mt-3 space-y-3">{items.map((i) => { const [h, b] = lang === 'es' ? i.es : i.en; return (
          <li key={i.key} className="flex gap-3 rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-gold-600" /><div><p className="font-bold">{h}</p><p className="text-sm text-stone-600">{b}</p>{i.down !== null && price > 0 && <p className="mt-1 text-sm font-semibold text-ink-950">{t('Inicial aprox.:', 'Approx. down:')} {money(price * i.down)}</p>}</div></li>); })}</ul>
        <Disclaimer lang={lang} extra={t('La disponibilidad de ayudas cambia durante el año y tiene límites de ingreso, precio y zona. Un asesor confirma cuáles aplican en tu caso.', 'Assistance availability changes during the year and has income, price and area limits. An advisor confirms which apply to you.')} />
        <LeadBox tool="ayudas-inicial" lang={lang} title={t('Te decimos cuáles ayudas aplican de verdad en tu estado', 'We tell you which programs really apply in your state')} cta={t('Revisar mis ayudas', 'Check my programs')}
          summary={`Estado ${f.state}; primera casa: ${f.first}; veterano: ${f.vet}; rural: ${f.rural}; crédito aprox. ${f.credit}; ingreso hogar ${f.income ? money(n(f.income)) : '—'}; ${f.size} personas; profesión: ${f.job}; precio ${money(price)}`}
          extra={{ state: f.state, price, credit_score: credit, first_time: f.first === 'yes' ? 'Sí' : 'No', program: f.vet === 'yes' ? 'va' : credit >= 620 ? 'conventional' : 'fha', monthly_income: f.income ? Math.round(n(f.income) / 12) : undefined }} />
      </>; }}
    </Page>
  );
}

/* ---------- 4. Home equity ---------- */
export function EquityCalc() {
  const rate = useRate();
  const [f, setF] = useState({ value: '450000', balance: '250000', liens: '0', payment: '', want: '', rate: '' });
  const s = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const r = useMemo(() => {
    const value = n(f.value), owed = n(f.balance) + n(f.liens), equity = value - owed;
    const cashOut = Math.max(0, value * 0.8 - owed), heloc = Math.max(0, value * 0.85 - owed);
    const want = Math.min(n(f.want) || cashOut, cashOut), rt = n(f.rate) || (rate ? rate + 0.25 : 7);
    const newPay = pmt(owed + want, rt);
    return { value, owed, equity, pct: value ? (equity / value) * 100 : 0, cashOut, heloc, want, rt, newPay, pmiFree: value && owed / value <= 0.8 };
  }, [f, rate]);
  return (
    <Page slug="equity" icon={<Landmark className="size-4" />} badge={['Equity de tu casa', 'Your home equity']}
      title={['¿Cuánto vale tu casa y cuánto dinero podrías sacar de ella?', 'What is your home worth and how much cash could you take out?']}
      sub={['Calcula tu patrimonio (equity) y cuánto podrías usar con un cash-out o una línea de crédito (HELOC).', 'Estimate your equity and how much you could use with a cash-out refinance or a home equity line (HELOC).']}
      aside={(lang) => { const t = tr(lang); return <Results title={t('Tu patrimonio', 'Your equity')} bigLabel={t('Equity de tu casa', 'Your home equity')} big={money(Math.max(0, r.equity))} tone="green"
        rows={[[t('Equity (%)', 'Equity (%)'), `${r.pct.toFixed(0)}%`], [t('Cash-out (hasta 80%)', 'Cash-out (up to 80%)'), money(r.cashOut)], [t('HELOC (hasta 85%)', 'HELOC (up to 85%)'), money(r.heloc)], [t('Pago nuevo con cash-out (aprox.)', 'New payment with cash-out (approx.)'), money(r.newPay)], ...(n(f.payment) ? [[t('Tu pago actual (P+I)', 'Your current payment (P&I)'), money(n(f.payment))] as [string, string]] : [])]}
        note={r.pmiFree ? t('Con 20% o más de equity, podrías quitar el seguro hipotecario (PMI) de tu préstamo convencional.', 'With 20% or more equity, you may be able to remove PMI from your conventional loan.') : t('Cuando llegues a 20% de equity podrías quitar el seguro hipotecario (PMI).', 'When you reach 20% equity you may be able to remove PMI.')} />; }}>
      {(lang) => { const t = tr(lang); return <>
        <div className="grid gap-4 sm:grid-cols-2">
          <Num label={t('¿Cuánto vale tu casa hoy? (aprox.)', 'What is your home worth today? (approx.)')} value={f.value} set={s('value')} money />
          <Num label={t('Lo que debes de tu hipoteca', 'Your mortgage balance')} value={f.balance} set={s('balance')} money />
          <Num label={t('Otros préstamos sobre la casa (HELOC, 2da)', 'Other loans on the home (HELOC, 2nd)')} value={f.liens} set={s('liens')} money />
          <Num label={t('Tu pago actual de capital e interés (opcional)', 'Your current principal & interest (optional)')} value={f.payment} set={s('payment')} money />
          <Num label={t('¿Cuánto dinero quisieras sacar?', 'How much cash would you like?')} value={f.want} set={s('want')} money hint={t('Vacío = el máximo.', 'Empty = the maximum.')} />
          <Num label={t('Tasa de ejemplo para el cash-out (%)', 'Example cash-out rate (%)')} value={f.rate} set={s('rate')} suffix="%" hint={t('Puedes cambiarla. No es una oferta.', 'You can change it. Not an offer.')} />
        </div>
        <p className="mt-6 rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-950"><Info className="mr-1.5 inline size-4" />{t('Con el cash-out reemplazas tu hipoteca por una nueva más grande. Con un HELOC mantienes tu hipoteca y abres una línea aparte. Si tu tasa actual es baja, muchas veces conviene el HELOC.', 'A cash-out replaces your mortgage with a bigger one. A HELOC keeps your mortgage and opens a separate line. If your current rate is low, a HELOC is often better.')}</p>
        <Disclaimer lang={lang} extra={t('Porcentajes máximos de ejemplo; varían por programa, crédito y tipo de propiedad. El valor real lo da un avalúo.', 'Example maximum percentages; they vary by program, credit and property type. An appraisal sets the real value.')} />
        <LeadBox tool="equity" lang={lang} title={t('¿Quieres saber qué opción te conviene más?', 'Want to know which option is best for you?')} cta={t('Revisar mi equity', 'Review my equity')}
          summary={`Casa ${money(r.value)}; debe ${money(r.owed)}; equity ${money(r.equity)} (${r.pct.toFixed(0)}%); cash-out máx. ${money(r.cashOut)}; HELOC máx. ${money(r.heloc)}${n(f.want) ? `; quiere ${money(n(f.want))}` : ''}`}
          extra={{ purpose: 'refi', program: r.value && n(f.payment) && r.rt > 0 ? 'refi' : 'heloc', price: r.value, amount: r.owed + r.want }} />
      </>; }}
    </Page>
  );
}

/* ---------- 5. Credit score ---------- */
const TIERS: [number, number][] = [[760, 0], [740, 0.125], [720, 0.25], [700, 0.375], [680, 0.5], [660, 0.75], [640, 1], [620, 1.25], [580, 1.5], [0, 2]];
const tierAdj = (score: number) => TIERS.find(([m]) => score >= m)![1];
export function CreditCalc() {
  const rate = useRate();
  const [f, setF] = useState({ now: '640', goal: '720', amount: '300000', rate: '' });
  const s = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const r = useMemo(() => {
    const base = n(f.rate) || rate || 6.75, now = n(f.now), goal = Math.max(n(f.goal), now), amt = n(f.amount);
    const rNow = base + tierAdj(now), rGoal = base + tierAdj(goal);
    const pNow = pmt(amt, rNow), pGoal = pmt(amt, rGoal), save = pNow - pGoal;
    return { now, goal, rNow, rGoal, pNow, pGoal, save };
  }, [f, rate]);
  const programs = (score: number, lang: Lang) => { const t = tr(lang); return [
    [t('FHA con 3.5% de inicial', 'FHA with 3.5% down'), score >= 580], [t('FHA con 10% de inicial', 'FHA with 10% down'), score >= 500], [t('Convencional desde 3%', 'Conventional from 3%'), score >= 620], ['VA / USDA', score >= 580],
  ] as [string, boolean][]; };
  return (
    <Page slug="credito" icon={<Gauge className="size-4" />} badge={['Calculadora de crédito', 'Credit calculator']}
      title={['¿Cuánto te ahorrarías al mes subiendo tu crédito?', 'How much would you save each month by raising your credit?']}
      sub={['Mira cómo cambia tu pago según tu puntaje, qué programas se te abren y qué hacer para subirlo.', 'See how your payment changes with your score, which programs open up, and how to raise it.']}
      aside={(lang) => { const t = tr(lang); return <Results title={t('Tu ahorro', 'Your savings')} bigLabel={t(`Ahorro al mes subiendo a ${r.goal}`, `Monthly savings reaching ${r.goal}`)} big={money(r.save)} tone="green"
        rows={[[t(`Pago con ${r.now}`, `Payment with ${r.now}`), money(r.pNow)], [t(`Pago con ${r.goal}`, `Payment with ${r.goal}`), money(r.pGoal)], [t('Ahorro en 5 años', 'Savings in 5 years'), money(r.save * 60)], [t('Ahorro en 30 años', 'Savings in 30 years'), money(r.save * 360)]]}
        note={t('Capital e interés solamente. La diferencia de tasa por puntaje es un ejemplo: cada lender usa su propia tabla.', 'Principal and interest only. The rate difference by score is an example: each lender uses its own table.')} />; }}>
      {(lang) => { const t = tr(lang); return <>
        <div className="grid gap-4 sm:grid-cols-2">
          <Num label={t('Tu puntaje de crédito hoy (aprox.)', 'Your credit score today (approx.)')} value={f.now} set={s('now')} />
          <Num label={t('Puntaje al que quieres llegar', 'Target score')} value={f.goal} set={s('goal')} />
          <Num label={t('Monto del préstamo', 'Loan amount')} value={f.amount} set={s('amount')} money />
          <Num label={t('Tasa de ejemplo con crédito excelente (%)', 'Example rate with excellent credit (%)')} value={f.rate} set={s('rate')} suffix="%" hint={t('Puedes cambiarla. No es una oferta.', 'You can change it. Not an offer.')} />
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          <div><h2 className="font-extrabold">{t(`Con ${r.now} puedes aplicar a`, `With ${r.now} you can apply for`)}</h2>
            <ul className="mt-2 space-y-1.5 text-sm">{programs(r.now, lang).map(([p, ok]) => <li key={p} className={clsx('flex items-center gap-2', !ok && 'text-stone-400 line-through')}><CheckCircle2 className={clsx('size-4', ok ? 'text-emerald-600' : 'text-stone-300')} />{p}</li>)}</ul></div>
          <div><h2 className="font-extrabold">{t('Lo que más ayuda a subir tu crédito', 'What helps your credit the most')}</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-stone-700">{[t('Paga todo a tiempo: un solo atraso pesa mucho.', 'Pay everything on time: one late payment weighs a lot.'), t('Usa menos del 30% del límite de tus tarjetas (mejor menos del 10%).', 'Use under 30% of your card limits (under 10% is better).'), t('No abras cuentas nuevas antes de comprar.', 'Do not open new accounts before buying.'), t('No cierres tus tarjetas más viejas.', 'Do not close your oldest cards.'), t('Revisa tu reporte gratis en annualcreditreport.com y disputa errores.', 'Check your free report at annualcreditreport.com and dispute errors.')].map((x) => <li key={x}>{x}</li>)}</ul></div>
        </div>
        <Disclaimer lang={lang} />
        <LeadBox tool="credito" lang={lang} title={t('Te armamos un plan gratis para subir tu crédito', 'We build a free plan to raise your credit')} cta={t('Quiero mi plan de crédito', 'Get my credit plan')}
          summary={`Crédito hoy ${r.now}, meta ${r.goal}; préstamo ${money(n(f.amount))}; ahorro aprox. ${money(r.save)}/mes`} extra={{ credit_score: r.now, amount: n(f.amount), program: r.now >= 620 ? 'conventional' : 'fha' }} />
      </>; }}
    </Page>
  );
}

/* ---------- 6. Closing costs ---------- */
export function ClosingCosts() {
  const rate = useRate();
  const [f, setF] = useState({ price: '350000', down: '3.5', program: 'fha', state: 'FL', rate: '', taxes: '', ins: '2400', credit: '0', lender: '1' });
  const s = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const r = useMemo(() => {
    const price = n(f.price), down = f.program === 'va' || f.program === 'usda' ? 0 : n(f.down) / 100, base = price * (1 - down);
    const fin = f.program === 'fha' ? base * 0.0175 : f.program === 'va' ? base * 0.0215 : f.program === 'usda' ? base * 0.01 : 0;
    const loan = base + fin, rt = n(f.rate) || rate || 6.75, taxes = n(f.taxes) || price * 0.012, ins = n(f.ins);
    const lender = loan * (n(f.lender) / 100) + 675; // origination/underwriting + appraisal & credit report
    const title = price * 0.006 + 1200;
    const gov = (f.state === 'FL' ? loan * 0.0055 : 0) + 250; // FL documentary stamps (0.35%) + intangible tax (0.2%) on the mortgage, plus recording
    const prepaid = ins + (taxes / 12) * 3 + (ins / 12) * 2 + ((loan * rt) / 100 / 365) * 15;
    const closing = lender + title + gov + prepaid, downCash = price * down, credit = n(f.credit);
    const cash = Math.max(0, downCash + closing - credit);
    return { downCash, lender, title, gov, prepaid, closing, cash, fin, loan, low: cash * 0.9, high: cash * 1.12 };
  }, [f, rate]);
  return (
    <Page slug="costos-cierre" icon={<Receipt className="size-4" />} badge={['Costos de cierre', 'Closing costs']}
      title={['¿Cuánto dinero necesitas para cerrar tu casa?', 'How much cash do you need to close on your home?']}
      sub={['Estimado del inicial, los costos de cierre y los prepagos, explicado en palabras sencillas.', 'An estimate of the down payment, closing costs and prepaids, explained in plain words.']}
      aside={(lang) => { const t = tr(lang); return <Results title={t('Efectivo para cerrar', 'Cash to close')} bigLabel={t('Necesitarías aprox.', 'You would need approx.')} big={money(r.cash)}
        rows={[[t('Pago inicial', 'Down payment'), money(r.downCash)], [t('Costos del lender', 'Lender costs'), money(r.lender)], [t('Título y cierre', 'Title and settlement'), money(r.title)], [t('Impuestos y registro', 'Taxes and recording'), money(r.gov)], [t('Prepagos (seguro, impuestos, interés)', 'Prepaids (insurance, taxes, interest)'), money(r.prepaid)], ...(n(f.credit) ? [[t('Crédito del vendedor', 'Seller credit'), `−${money(n(f.credit))}`] as [string, string]] : [])]}
        note={t(`Rango probable: ${money(r.low)} a ${money(r.high)}.`, `Likely range: ${money(r.low)} to ${money(r.high)}.`) + (r.fin ? ' ' + t(`La prima del programa (${money(r.fin)}) normalmente se suma al préstamo.`, `The program fee (${money(r.fin)}) is usually added to the loan.`) : '')} />; }}>
      {(lang) => { const t = tr(lang); return <>
        <div className="grid gap-4 sm:grid-cols-2">
          <Num label={t('Precio de la casa', 'Home price')} value={f.price} set={s('price')} money />
          <div className="sm:col-span-2"><Choice label={t('Programa', 'Program')} value={f.program} set={s('program')} options={[['fha', 'FHA'], ['conventional', t('Convencional', 'Conventional')], ['va', 'VA'], ['usda', 'USDA']]} /></div>
          {f.program !== 'va' && f.program !== 'usda' && <Num label={t('Inicial (%)', 'Down payment (%)')} value={f.down} set={s('down')} suffix="%" />}
          <label><span className="mb-1.5 block text-sm font-semibold">{t('Estado', 'State')}</span><input className={inputCls} maxLength={2} value={f.state} onChange={(e) => s('state')(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} /></label>
          <Num label={t('Tasa de ejemplo (%)', 'Example rate (%)')} value={f.rate} set={s('rate')} suffix="%" hint={t('Puedes cambiarla. No es una oferta.', 'You can change it. Not an offer.')} />
          <Num label={t('Impuestos de la casa al año', 'Property taxes per year')} value={f.taxes} set={s('taxes')} money hint={t('Vacío = 1.2% del precio.', 'Empty = 1.2% of price.')} />
          <Num label={t('Seguro de la casa al año', 'Home insurance per year')} value={f.ins} set={s('ins')} money />
          <Num label={t('Crédito del vendedor para tu cierre', 'Seller credit toward your closing')} value={f.credit} set={s('credit')} money hint={t('Se negocia en la oferta.', 'Negotiated in the offer.')} />
          <Num label={t('Costos del lender (% del préstamo)', 'Lender costs (% of loan)')} value={f.lender} set={s('lender')} suffix="%" />
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">{[
          [t('Costos del lender', 'Lender costs'), t('Originación, procesamiento, avalúo y reporte de crédito.', 'Origination, processing, appraisal and credit report.')],
          [t('Título y cierre', 'Title and settlement'), t('Búsqueda de título, seguro de título y la compañía que hace el cierre.', 'Title search, title insurance and the closing company.')],
          [t('Impuestos y registro', 'Taxes and recording'), f.state === 'FL' ? t('En Florida incluye el impuesto de sellos (0.35%) y el impuesto intangible (0.2%) sobre la hipoteca.', 'In Florida it includes documentary stamp tax (0.35%) and intangible tax (0.2%) on the mortgage.') : t('Varía por estado y condado.', 'Varies by state and county.')],
          [t('Prepagos', 'Prepaids'), t('El primer año de seguro, unos meses de impuestos y seguro para tu cuenta escrow, y el interés de los días del mes del cierre.', 'The first year of insurance, a few months of taxes and insurance for your escrow account, and interest for the days of the closing month.')],
        ].map(([h, b]) => <div key={h} className="rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200"><p className="font-bold">{h}</p><p className="text-sm text-stone-600">{b}</p></div>)}</div>
        <Disclaimer lang={lang} />
        <LeadBox tool="costos-cierre" lang={lang} title={t('¿Quieres tu estimado oficial (Loan Estimate)?', 'Want your official estimate (Loan Estimate)?')} cta={t('Quiero mi estimado', 'Get my estimate')}
          summary={`Casa ${money(n(f.price))} en ${f.state}; ${f.program.toUpperCase()}${f.program === 'fha' || f.program === 'conventional' ? ` ${f.down}%` : ''}; efectivo para cerrar aprox. ${money(r.cash)}`}
          extra={{ price: n(f.price), down_payment: Math.round(r.downCash), program: f.program, state: f.state }} />
      </>; }}
    </Page>
  );
}

/* ---------- 7. Self-employed / bank statements ---------- */
export function SelfEmployed() {
  const rate = useRate();
  const [f, setF] = useState({ deposits: '15000', kind: 'business', factor: '', months: '12', debts: '500', down: '10', rate: '', taxIncome: '' });
  const s = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const r = useMemo(() => {
    const factor = (n(f.factor) || (f.kind === 'business' ? 50 : 100)) / 100, income = n(f.deposits) * factor;
    const rt = n(f.rate) || (rate ? rate + 1.5 : 8.25), down = n(f.down) / 100, debts = n(f.debts);
    const per = (price: number) => pmt(price * (1 - down), rt) + (price * 0.016) / 12;
    const maxPay = Math.max(0, income * 0.45 - debts), unit = per(1);
    const maxPrice = unit > 0 ? Math.floor(maxPay / unit / 1000) * 1000 : 0;
    const taxPay = Math.max(0, n(f.taxIncome) * 0.45 - debts), taxPrice = f.taxIncome && unit > 0 ? Math.floor(taxPay / unit / 1000) * 1000 : null;
    return { income, factor, rt, maxPay, maxPrice, downCash: maxPrice * down, taxPrice };
  }, [f, rate]);
  return (
    <Page slug="self-employed" icon={<Briefcase className="size-4" />} badge={['Self-employed / 1099', 'Self-employed / 1099']}
      title={['¿Tienes negocio propio? Califica con tus estados de cuenta', 'Self-employed? Qualify with your bank statements']}
      sub={['Si tus impuestos no muestran todo lo que ganas, puedes calificar con 12 o 24 meses de depósitos. Calcula para cuánto te alcanza.', 'If your tax returns do not show everything you earn, you can qualify with 12 or 24 months of deposits. See what you could afford.']}
      aside={(lang) => { const t = tr(lang); return <Results title={t('Tu estimado', 'Your estimate')} bigLabel={t('Precio de casa aprox.', 'Approx. home price')} big={money(r.maxPrice)}
        rows={[[t('Ingreso para calificar al mes', 'Qualifying income per month'), money(r.income)], [t('Pago máximo de casa (45%)', 'Max housing payment (45%)'), money(r.maxPay)], [t(`Inicial (${f.down}%)`, `Down payment (${f.down}%)`), money(r.downCash)], ...(r.taxPrice !== null ? [[t('Con tus impuestos solamente', 'With your tax returns only'), money(r.taxPrice)] as [string, string]] : [])]}
        note={r.taxPrice !== null && r.maxPrice > r.taxPrice ? t(`Con estados de cuenta calificarías para unos ${money(r.maxPrice - r.taxPrice)} más.`, `With bank statements you could qualify for about ${money(r.maxPrice - r.taxPrice)} more.`) : t('Las tasas de estos programas suelen ser más altas que las de un préstamo tradicional; por eso la tasa de ejemplo es mayor.', 'Rates on these programs are usually higher than traditional loans; that is why the example rate is higher.')} />; }}>
      {(lang) => { const t = tr(lang); return <>
        <div className="grid gap-4 sm:grid-cols-2">
          <Num label={t('Promedio de depósitos al mes', 'Average monthly deposits')} value={f.deposits} set={s('deposits')} money hint={t('Suma los depósitos de 12 meses y divide entre 12 (sin transferencias entre tus cuentas).', 'Add 12 months of deposits and divide by 12 (no transfers between your own accounts).')} />
          <div className="sm:col-span-1"><Choice label={t('Tipo de cuenta', 'Account type')} value={f.kind} set={s('kind')} options={[['business', t('Del negocio', 'Business')], ['personal', t('Personal', 'Personal')]]} /></div>
          <Num label={t('Porcentaje que cuenta como ingreso (%)', 'Share counted as income (%)')} value={f.factor} set={s('factor')} suffix="%" hint={t('Vacío = 50% en cuenta del negocio, 100% en personal. Con carta de tu CPA puede ser más.', 'Empty = 50% for business accounts, 100% for personal. A CPA letter may allow more.')} />
          <div><Choice label={t('Meses de estados de cuenta', 'Months of statements')} value={f.months} set={s('months')} options={[['12', '12'], ['24', '24']]} /></div>
          <Num label={t('Tus deudas al mes (carro, tarjetas)', 'Your monthly debts (car, cards)')} value={f.debts} set={s('debts')} money />
          <Num label={t('Inicial (%)', 'Down payment (%)')} value={f.down} set={s('down')} suffix="%" hint={t('Estos programas suelen pedir desde 10%.', 'These programs usually require from 10%.')} />
          <Num label={t('Tasa de ejemplo (%)', 'Example rate (%)')} value={f.rate} set={s('rate')} suffix="%" hint={t('Puedes cambiarla. No es una oferta.', 'You can change it. Not an offer.')} />
          <Num label={t('Ingreso neto en tus impuestos, al mes (opcional)', 'Net income on your tax returns, monthly (optional)')} value={f.taxIncome} set={s('taxIncome')} money hint={t('Para comparar las dos formas.', 'To compare both ways.')} />
        </div>
        <Disclaimer lang={lang} extra={t('Incluye un estimado de impuestos y seguro de 1.6% del precio al año.', 'Includes estimated taxes and insurance of 1.6% of price per year.')} />
        <LeadBox tool="self-employed" lang={lang} title={t('Revisamos tus estados de cuenta sin compromiso', 'We review your statements with no obligation')} cta={t('Quiero saber cuánto califico', 'See what I qualify for')}
          summary={`Depósitos ${money(n(f.deposits))}/mes (${f.kind === 'business' ? 'negocio' : 'personal'}, ${f.months} meses); ingreso calificable ${money(r.income)}; precio aprox. ${money(r.maxPrice)}`}
          extra={{ monthly_income: Math.round(r.income), price: r.maxPrice, down_payment: Math.round(r.downCash), program: 'bankstatement' }} />
      </>; }}
    </Page>
  );
}

/* ---------- 8. Digital business card ---------- */
export function BusinessCard() {
  const brand = useBrand();
  const [lang, setLang] = useLang();
  const t = tr(lang);
  useVisit('herramienta-tarjeta');
  const name = brand.advisor || brand.company, phone = (brand.phone || '').replace(/[^\d+]/g, ''), wa = phone.replace(/\D/g, '').replace(/^(\d{10})$/, '1$1');
  useEffect(() => { document.title = name; }, [name]);
  function vcard() {
    const v = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${name}`, `ORG:${brand.company}`, brand.advisorNmls ? `TITLE:Loan Officer · NMLS #${brand.advisorNmls}` : 'TITLE:Loan Officer', phone && `TEL;TYPE=CELL:${phone}`, brand.email && `EMAIL:${brand.email}`, brand.website && `URL:${brand.website}`, `URL:${location.origin}/web`, 'END:VCARD'].filter(Boolean).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([v], { type: 'text/vcard' })); a.download = `${name.replace(/[^\w]+/g, '-')}.vcf`; a.click();
  }
  const share = () => { if (navigator.share) navigator.share({ title: name, url: location.href }).catch(() => {}); else navigator.clipboard?.writeText(location.href); };
  const btn = 'flex h-14 items-center gap-3 rounded-2xl bg-white px-5 font-semibold text-ink-950 shadow-sm ring-1 ring-stone-200 hover:ring-gold-400';
  return (
    <div className="min-h-full bg-canvas">
      <div className="border-b-[3px] border-gold-500 bg-brand-navy px-5 pt-6 pb-24 text-white">
        <div className="mx-auto flex max-w-md items-center justify-between"><Logo size="sm" sub={null} />
          <div className="flex rounded-lg bg-ink-800 p-0.5 text-xs">{(['es', 'en'] as const).map((k) => <button key={k} onClick={() => setLang(k)} aria-pressed={lang === k} className={clsx('rounded-md px-2.5 py-1 font-semibold uppercase', lang === k ? 'bg-gold-400 text-ink-950' : 'text-stone-400')}>{k}</button>)}</div></div>
        <div className="mx-auto mt-10 max-w-md text-center">
          <h1 className="text-3xl font-extrabold">{name}</h1>
          <p className="mt-1 text-gold-300">{t('Asesor hipotecario', 'Mortgage advisor')}{brand.advisorNmls ? ` · NMLS #${brand.advisorNmls}` : ''}</p>
          {brand.tagline && <p className="mt-3 text-stone-300">{brand.tagline}</p>}
        </div>
      </div>
      <main className="mx-auto -mt-16 max-w-md space-y-3 px-5 pb-12">
        {phone && <a className={btn} href={`tel:${phone}`}><Phone className="size-5 text-gold-600" />{t('Llamar', 'Call')}<ArrowRight className="ml-auto size-4 text-stone-400" /></a>}
        {wa && <a className={btn} href={`https://wa.me/${wa}?text=${encodeURIComponent(t('Hola, vi tu tarjeta y quiero información.', 'Hi, I saw your card and would like information.'))}`} target="_blank" rel="noreferrer"><MessageCircle className="size-5 text-emerald-600" />WhatsApp<ArrowRight className="ml-auto size-4 text-stone-400" /></a>}
        <a className={btn} href="/agendar?from=tarjeta"><CalendarDays className="size-5 text-gold-600" />{t('Agendar una cita', 'Book an appointment')}<ArrowRight className="ml-auto size-4 text-stone-400" /></a>
        {brand.email && <a className={btn} href={`mailto:${brand.email}`}><Mail className="size-5 text-gold-600" />{brand.email}<ArrowRight className="ml-auto size-4 text-stone-400" /></a>}
        <a className={btn} href="/web"><Globe className="size-5 text-gold-600" />{t('Visitar la página web', 'Visit the website')}<ArrowRight className="ml-auto size-4 text-stone-400" /></a>
        <a className={btn} href="/herramientas"><Gauge className="size-5 text-gold-600" />{t('Calculadoras gratis', 'Free calculators')}<ArrowRight className="ml-auto size-4 text-stone-400" /></a>
        <div className="grid grid-cols-2 gap-3">
          <button onClick={vcard} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-ink-950 font-semibold text-white"><Download className="size-4" />{t('Guardar contacto', 'Save contact')}</button>
          <button onClick={share} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-brand-gold font-semibold text-ink-950"><Share2 className="size-4" />{t('Compartir', 'Share')}</button>
        </div>
        {brand.address && <p className="flex items-center justify-center gap-1.5 pt-2 text-sm text-stone-500"><MapPin className="size-4" />{brand.address}</p>}
        <div className="rounded-2xl bg-white p-5 ring-1 ring-stone-200"><LeadBox tool="tarjeta" lang={lang} title={t('Déjame tus datos y te llamo', 'Leave your info and I will call you')} cta={t('Quiero que me contacten', 'Contact me')} summary={t('Llegó desde la tarjeta digital', 'Came from the digital card')} bare /></div>
        <p className="pt-4 text-center text-xs text-stone-500">{brandLine(brand)}</p>
      </main>
    </div>
  );
}

/* ---------- index of all tools ---------- */
export const TOOL_LIST: { path: string; icon: typeof Home; es: [string, string]; en: [string, string] }[] = [
  { path: '/rentar-o-comprar', icon: Home, es: ['¿Rentar o comprar?', 'Compara tu renta con el pago de una casa.'], en: ['Rent or buy?', 'Compare your rent with a mortgage payment.'] },
  { path: '/ayudas-inicial', icon: HandCoins, es: ['Ayudas para el inicial', 'Programas para comprar con menos dinero.'], en: ['Down payment help', 'Programs to buy with less money.'] },
  { path: '/costos-cierre', icon: Receipt, es: ['Costos de cierre', 'Cuánto efectivo necesitas para cerrar.'], en: ['Closing costs', 'How much cash you need to close.'] },
  { path: '/credito', icon: Gauge, es: ['Calculadora de crédito', 'Cuánto ahorras subiendo tu puntaje.'], en: ['Credit calculator', 'How much you save by raising your score.'] },
  { path: '/self-employed', icon: Briefcase, es: ['Negocio propio / 1099', 'Califica con tus estados de cuenta.'], en: ['Self-employed / 1099', 'Qualify with your bank statements.'] },
  { path: '/equity', icon: Landmark, es: ['Equity de tu casa', 'Cuánto dinero podrías sacar de tu casa.'], en: ['Your home equity', 'How much cash you could take out.'] },
  { path: '/documentos', icon: ClipboardList, es: ['Checklist de documentos', 'Los papeles exactos para tu préstamo.'], en: ['Document checklist', 'The exact papers for your loan.'] },
  { path: '/calculadora', icon: Receipt, es: ['Pago mensual', 'Estima tu pago con impuestos y seguro.'], en: ['Monthly payment', 'Estimate your payment with taxes and insurance.'] },
  { path: '/analizador', icon: Landmark, es: ['Analizador de propiedades', 'DSCR, Airbnb, Fix & Flip y casa para vivir.'], en: ['Property analyzer', 'DSCR, Airbnb, Fix & Flip and a home to live in.'] },
];
export function ToolsIndex() {
  return (
    <Page slug="herramientas" icon={<Gauge className="size-4" />} badge={['Herramientas gratis', 'Free tools']} title={['Calculadoras y guías para comprar con confianza', 'Calculators and guides to buy with confidence']}
      sub={['Gratis y sin consulta de crédito. Úsalas cuantas veces quieras.', 'Free and with no credit check. Use them as often as you like.']}>
      {(lang) => <div className="grid gap-3 sm:grid-cols-2">{TOOL_LIST.map((x) => { const I = x.icon; const [h, b] = lang === 'es' ? x.es : x.en; return (
        <a key={x.path} href={x.path} className="flex gap-3 rounded-xl p-4 ring-1 ring-stone-200 hover:bg-gold-50/50 hover:ring-gold-400"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-gold-50 text-gold-700"><I className="size-5" /></span><span><span className="block font-bold">{h}</span><span className="text-sm text-stone-600">{b}</span></span></a>); })}</div>}
    </Page>
  );
}
