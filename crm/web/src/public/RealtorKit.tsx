// Realtor kit: Open House sign-in page (/oh/:code), its printable poster (/r/:token/oh/:code),
// offer letters (/carta/:token) and the two sections of the Realtor portal that manage them.
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { CalendarDays, Home, Phone, Printer, FileText, Copy, Eye, Loader2, CheckCircle2, Clock, XCircle, Users } from 'lucide-react';
import { api } from '../lib/api';
import { money, fdate, formatPhone, relTime } from '../lib/format';
import { Logo } from '../components/Brand';
import { PageLoader } from '../components/ui';
import { LetterDoc, LetterPrintStyle } from '../components/LetterDoc';
import { ContactFields, contactError, emptyContact, useLang, useVisit, utmFromSession } from './PublicShell';
import { useBrand, brandLine } from '../lib/brand';

const DOWNS = [3.5, 5, 10, 20];
function pay(price: number, downPct: number, rate: number, taxes = 0, insurance = 0, hoa = 0) {
  const loan = price * (1 - downPct / 100), r = rate / 1200, n = 360;
  const pi = loan * r / (1 - (1 + r) ** -n);
  return { loan, pi, total: pi + taxes / 12 + insurance / 12 + hoa };
}
const usd = (n: number) => money(Math.round(n));

// ---------------- Public Open House page ----------------
export default function OpenHousePage() {
  const { code } = useParams();
  const [lang, setLang] = useLang();
  const es = lang === 'es';
  useVisit('open-house');
  const { data: o, isLoading, error } = useQuery({ queryKey: ['oh', code], queryFn: () => api.get<any>(`/api/public/oh/${code}`), retry: false, staleTime: Infinity });
  const [v, setV] = useState(emptyContact);
  const [x, setX] = useState({ inicial: '', preaprobado: '', agente: '', plazo: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  if (isLoading) return <PageLoader />;
  if (error || !o) return <div className="flex min-h-full items-center justify-center p-8 text-center text-stone-600">{es ? 'Esta casa ya no tiene open house activo.' : 'This home no longer has an active open house.'}</div>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = contactError(lang, v); if (problem) { setErr(problem); return; }
    setBusy(true); setErr('');
    try {
      await api.post(`/api/public/oh/${code}/lead`, { ...utmFromSession(), nombre: v.name, telefono: v.phone, email: v.email, website: v.website, consentimiento_tcpa: v.consent ? 'si' : 'no', idioma: lang, ...x });
      setDone(true);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  const ex = o.rate && pay(o.price, 10, o.rate.rate, o.taxes, o.insurance, o.hoa);
  const disclosure = o.rate && (es
    ? `Ejemplo con inicial de 10%: precio ${usd(o.price)}, préstamo de ${usd(o.price * 0.9)} a 30 años con tasa fija de ${o.rate.rate}% (APR ${o.rate.apr}%): 360 pagos mensuales de capital e interés de ${usd(ex.pi)}. ${o.taxes || o.insurance || o.hoa ? 'El pago total estimado incluye impuestos, seguro y HOA según los valores indicados por el agente.' : 'No incluye impuestos ni seguros; el pago real será mayor.'} No incluye seguro hipotecario (PMI/MIP), que aplica con menos de 20% de inicial y aumenta el pago. Los préstamos FHA (3.5%) tienen su propia tasa y MIP. Tasas y APR de ejemplo, sujetas a cambio sin aviso y a aprobación de crédito; no es una oferta ni un compromiso de préstamo.`
    : `Example with 10% down: price ${usd(o.price)}, loan of ${usd(o.price * 0.9)} for 30 years at a fixed ${o.rate.rate}% rate (${o.rate.apr}% APR): 360 monthly principal and interest payments of ${usd(ex.pi)}. ${o.taxes || o.insurance || o.hoa ? 'The estimated total includes taxes, insurance and HOA as provided by the agent.' : 'Taxes and insurance not included; the actual payment will be higher.'} Mortgage insurance (PMI/MIP), required with less than 20% down, is not included and increases the payment. FHA loans (3.5%) have their own rate and MIP. Example rate and APR, subject to change without notice and to credit approval; not an offer or loan commitment.`);
  const sel = 'h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-[16px]';
  return (
    <div className="min-h-full bg-canvas">
      <header className="border-b-[3px] border-gold-500 bg-brand-navy text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 pt-5"><Logo size="sm" sub={null} />
          <div className="flex rounded-lg bg-ink-800 p-0.5 text-xs">{(['es', 'en'] as const).map((k) => <button key={k} onClick={() => setLang(k)} aria-pressed={lang === k} className={clsx('rounded-md px-2.5 py-1 font-semibold uppercase', lang === k ? 'bg-gold-400 text-ink-950' : 'text-stone-400')}>{k}</button>)}</div></div>
        <div className="mx-auto max-w-3xl px-5 pt-6 pb-20">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-gold-300 uppercase"><Home className="size-4" />Open House</span>
          <h1 className="mt-3 text-[28px] leading-tight font-extrabold text-balance sm:text-[36px]">{es ? '¡Bienvenido! Regístrate y conoce tu pago' : 'Welcome! Sign in and see your payment'}</h1>
          <p className="mt-2 text-lg text-stone-300">{o.address}{o.city ? `, ${o.city}` : ''}{o.state ? ` ${o.state}` : ''}</p>
          <p className="mt-1 text-2xl font-extrabold text-gold-300">{usd(o.price)}</p>
          {o.event_date && <p className="mt-1 flex items-center gap-1.5 text-sm text-stone-300"><CalendarDays className="size-4" />{fdate(o.event_date, { weekday: 'long', day: 'numeric', month: 'long' } as any)}{o.event_time ? ` · ${o.event_time}` : ''}</p>}
        </div>
      </header>
      <main className="mx-auto -mt-12 max-w-3xl space-y-5 px-5 pb-12">
        <section className="rounded-2xl bg-white p-6 shadow-lg ring-1 ring-stone-200">
          {done ? <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto size-12 text-emerald-600" />
            <h2 className="mt-3 text-2xl font-extrabold">{es ? '¡Gracias por visitar!' : 'Thanks for visiting!'}</h2>
            <p className="mx-auto mt-2 max-w-md text-stone-600">{es ? 'Te enviaremos los números de esta casa. ¿Quieres saber cuánto puedes comprar de verdad?' : 'We will send you the numbers for this home. Want to know how much you can really buy?'}</p>
            <a href="/apply?from=open-house" className="mt-5 inline-flex h-12 items-center gap-2 rounded-xl bg-brand-gold px-6 font-bold text-ink-950">{es ? 'Pre-calificarme gratis' : 'Get pre-qualified free'}</a>
          </div> : <form onSubmit={submit} noValidate>
            <h2 className="mb-4 text-xl font-extrabold">{es ? 'Registro de visita' : 'Visitor sign-in'}</h2>
            <ContactFields lang={lang} v={v} set={setV} err={err} busy={busy} cta={es ? 'Registrarme' : 'Sign in'} icon={<CheckCircle2 className="size-4" />}>
              <label><span className="mb-1.5 block text-sm font-semibold">{es ? '¿Ya tienes pre-aprobación?' : 'Already pre-approved?'}</span>
                <select className={sel} value={x.preaprobado} onChange={(e) => setX({ ...x, preaprobado: e.target.value })}><option value="">—</option><option value="si">{es ? 'Sí' : 'Yes'}</option><option value="no">{es ? 'No todavía' : 'Not yet'}</option></select></label>
              <label><span className="mb-1.5 block text-sm font-semibold">{es ? '¿Trabajas con un agente?' : 'Working with an agent?'}</span>
                <select className={sel} value={x.agente} onChange={(e) => setX({ ...x, agente: e.target.value })}><option value="">—</option><option value="No">{es ? 'No' : 'No'}</option><option value="Sí">{es ? 'Sí' : 'Yes'}</option></select></label>
              <label><span className="mb-1.5 block text-sm font-semibold">{es ? 'Inicial que te interesa' : 'Down payment of interest'}</span>
                <select className={sel} value={x.inicial} onChange={(e) => setX({ ...x, inicial: e.target.value })}><option value="">—</option>{DOWNS.map((d) => <option key={d} value={d}>{d}%</option>)}</select></label>
              <label><span className="mb-1.5 block text-sm font-semibold">{es ? '¿Cuándo piensas comprar?' : 'When do you plan to buy?'}</span>
                <select className={sel} value={x.plazo} onChange={(e) => setX({ ...x, plazo: e.target.value })}><option value="">—</option>
                  {(es ? ['Ya', '1-3 meses', '3-6 meses', '6+ meses', 'Solo mirando'] : ['Now', '1-3 months', '3-6 months', '6+ months', 'Just looking']).map((p) => <option key={p}>{p}</option>)}</select></label>
            </ContactFields>
          </form>}
        </section>

        {o.rate && <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-stone-200">
          <h2 className="text-lg font-bold">{es ? '¿Cuánto pagarías al mes?' : 'What would you pay per month?'}</h2>
          <p className="text-sm text-stone-500">{es ? 'Ejemplos a 30 años, tasa fija' : '30-year fixed examples'} · {o.rate.rate}% (APR {o.rate.apr}%)</p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {DOWNS.map((d) => { const p = pay(o.price, d, o.rate.rate, o.taxes, o.insurance, o.hoa); return (
              <div key={d} className="rounded-xl bg-stone-50 p-3 text-center ring-1 ring-stone-200"><div className="text-xs font-semibold text-stone-500">{es ? 'Inicial' : 'Down'} {d}%</div>
                <div className="text-xs text-stone-500 tabular">{usd(o.price * d / 100)}</div><div className="mt-1 text-xl font-extrabold tabular">{usd(p.total)}</div><div className="text-[11px] text-stone-500">{es ? 'al mes*' : 'per month*'}</div></div>); })}
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-stone-500">* {disclosure}</p>
        </section>}

        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200"><div className="text-xs font-bold text-stone-500 uppercase">{es ? 'Agente de la propiedad' : 'Listing agent'}</div>
            <div className="mt-1 font-bold">{o.realtor.name}</div>{o.realtor.company && <div className="text-sm text-stone-500">{o.realtor.company}</div>}{o.realtor.license && <div className="text-xs text-stone-500">Lic. {o.realtor.license}</div>}
            {o.realtor.phone && <a href={`tel:${o.realtor.phone}`} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-gold-700"><Phone className="size-4" />{formatPhone(o.realtor.phone)}</a>}</div>
          {o.lo && <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200"><div className="text-xs font-bold text-stone-500 uppercase">{es ? 'Financiamiento' : 'Financing'}</div>
            <div className="mt-1 font-bold">{o.lo.name}</div><div className="text-sm text-stone-500">{o.lo.title || 'Loan Officer'}{o.lo.nmls ? ` · NMLS ${o.lo.nmls}` : ''}</div>
            {(o.lo.phone || o.company.phone) && <a href={`tel:${o.lo.phone || o.company.phone}`} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-gold-700"><Phone className="size-4" />{formatPhone(o.lo.phone || o.company.phone)}</a>}</div>}
        </section>
        <footer className="text-center text-[11px] leading-relaxed text-stone-500">{o.company.name}{o.company.nmls ? ` · NMLS #${o.company.nmls}` : ''} · Equal Housing Opportunity</footer>
      </main>
    </div>
  );
}

// ---------------- Printable poster for the Realtor ----------------
export function OpenHousePoster() {
  const brand = useBrand();
  const { token, code } = useParams();
  const { data, isLoading } = useQuery({ queryKey: ['partner-oh', token], queryFn: () => api.get<any>(`/api/partner/${token}/open-houses`) });
  if (isLoading) return <PageLoader />;
  const o = data?.open_houses?.find((x: any) => x.code === code);
  if (!o) return <div className="p-10 text-center text-stone-600">No encontrado.</div>;
  return (
    <div className="min-h-full bg-stone-100 py-6 print:bg-white print:py-0">
      <style>{'@media print { @page { size: letter; margin: 0; } }'}</style>
      <div className="mx-auto mb-4 flex max-w-[816px] justify-end gap-2 px-4 print:hidden">
        <a href={`/r/${token}`} className="mr-auto self-center text-sm font-semibold text-gold-700">← Volver al portal</a>
        <button onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white"><Printer className="size-4" />Imprimir cartel</button>
      </div>
      <article className="mx-auto flex min-h-[1056px] max-w-[816px] flex-col items-center bg-white text-center text-ink-950 shadow-xl print:min-h-screen print:shadow-none">
        <div className="w-full border-b-[6px] border-gold-500 bg-brand-navy px-10 py-8 text-white" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
          <div className="text-sm font-bold tracking-[0.3em] text-gold-300 uppercase">Open House</div>
          <h1 className="mt-2 text-[44px] leading-tight font-extrabold">¡Bienvenido! · Welcome!</h1>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center px-10 py-8">
          <p className="text-2xl font-bold">{o.address}{o.city ? `, ${o.city}` : ''}</p>
          <p className="mt-1 text-3xl font-extrabold text-gold-700">{usd(o.price)}</p>
          <img src={o.qr} alt="QR" className="mt-8 size-[340px]" />
          <p className="mt-6 text-[26px] font-extrabold">Escanea para registrarte y ver tu pago mensual</p>
          <p className="text-xl text-stone-600">Scan to sign in and see your monthly payment</p>
          <p className="mt-4 text-sm text-stone-500">{o.url.replace(/^https?:\/\//, '')}</p>
        </div>
        <div className="w-full border-t border-stone-200 px-10 py-5 text-sm text-stone-600">
          <div className="font-semibold text-ink-950">{data.partner.name}{data.partner.company ? ` · ${data.partner.company}` : ''}{data.partner.phone ? ` · ${formatPhone(data.partner.phone)}` : ''}</div>
          <div className="mt-1 text-xs">Financiamiento: {brandLine(brand)}</div>
        </div>
      </article>
    </div>
  );
}

// ---------------- Public offer letter ----------------
export function OfferLetterPage() {
  const { token } = useParams();
  const { data, isLoading, error } = useQuery({ queryKey: ['carta', token], queryFn: () => api.get<any>(`/api/public/carta/${token}`), retry: false });
  if (isLoading) return <PageLoader />;
  if (error || !data) return <div className="flex min-h-full items-center justify-center p-8 text-center text-stone-600">Carta no encontrada o ya no disponible. / Letter not found.</div>;
  const es = data.lang === 'es';
  return (
    <div className="min-h-full bg-stone-100 py-6 print:bg-white print:py-0">
      <LetterPrintStyle />
      <div className="no-print mx-auto mb-4 flex max-w-[816px] items-center justify-between gap-2 px-4">
        <span className="text-sm text-stone-600">{es ? 'Carta de pre-aprobación para oferta' : 'Pre-approval letter for offer'}</span>
        <button onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white"><Printer className="size-4" />{es ? 'Imprimir / PDF' : 'Print / PDF'}</button>
      </div>
      <div className="overflow-x-auto"><LetterDoc f={data} company={data.company} lo={data.lo} /></div>
    </div>
  );
}

// ---------------- Realtor portal sections ----------------
const card = 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200';
const field = 'h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-[15px] outline-none focus:border-gold-500';

export function PortalOpenHouses({ token }: { token: string }) {
  const { data, refetch } = useQuery({ queryKey: ['partner-oh', token], queryFn: () => api.get<any>(`/api/partner/${token}/open-houses`) });
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ address: '', city: '', state: '', price: '', taxes: '', insurance: '', hoa: '', event_date: '', event_time: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState('');
  const num = (s: string) => Number(s.replace(/[^\d.]/g, '')) || 0;
  async function create(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api.post(`/api/partner/${token}/open-houses`, { ...f, price: num(f.price), taxes: num(f.taxes), insurance: num(f.insurance), hoa: num(f.hoa) }); setOpen(false); setF({ address: '', city: '', state: '', price: '', taxes: '', insurance: '', hoa: '', event_date: '', event_time: '' }); refetch(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  async function toggle(code: string, active: boolean) { await api.put(`/api/partner/${token}/open-houses/${code}`, { active }); refetch(); }
  const list = data?.open_houses || [];
  return (
    <section className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="flex items-center gap-2 font-bold text-ink-950"><Home className="size-5 text-gold-600" />Kit Open House</h2>
          <p className="text-sm text-stone-500">Un QR para la entrada: los visitantes se registran en su celular, ven su pago estimado y quedan como tus clientes.</p></div>
        <button onClick={() => setOpen(!open)} className="h-10 rounded-lg bg-brand-gold px-4 text-sm font-bold text-ink-950">{open ? 'Cerrar' : '+ Nuevo Open House'}</button>
      </div>
      {open && <form onSubmit={create} className="mt-4 grid gap-3 rounded-xl bg-stone-50 p-4 sm:grid-cols-6">
        <label className="sm:col-span-4"><span className="mb-1 block text-xs font-semibold">Dirección</span><input className={field} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} required /></label>
        <label className="sm:col-span-2"><span className="mb-1 block text-xs font-semibold">Precio</span><input className={field} inputMode="numeric" placeholder="$350,000" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} required /></label>
        <label className="sm:col-span-3"><span className="mb-1 block text-xs font-semibold">Ciudad</span><input className={field} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></label>
        <label className="sm:col-span-1"><span className="mb-1 block text-xs font-semibold">Estado</span><input className={field} maxLength={2} value={f.state} onChange={(e) => setF({ ...f, state: e.target.value.toUpperCase() })} /></label>
        <label className="sm:col-span-2"><span className="mb-1 block text-xs font-semibold">Fecha</span><input type="date" className={field} value={f.event_date} onChange={(e) => setF({ ...f, event_date: e.target.value })} /></label>
        <label className="sm:col-span-2"><span className="mb-1 block text-xs font-semibold">Impuestos al año</span><input className={field} inputMode="numeric" value={f.taxes} onChange={(e) => setF({ ...f, taxes: e.target.value })} /></label>
        <label className="sm:col-span-2"><span className="mb-1 block text-xs font-semibold">Seguro al año</span><input className={field} inputMode="numeric" value={f.insurance} onChange={(e) => setF({ ...f, insurance: e.target.value })} /></label>
        <label className="sm:col-span-1"><span className="mb-1 block text-xs font-semibold">HOA/mes</span><input className={field} inputMode="numeric" value={f.hoa} onChange={(e) => setF({ ...f, hoa: e.target.value })} /></label>
        <label className="sm:col-span-1"><span className="mb-1 block text-xs font-semibold">Horario</span><input className={field} placeholder="1-4 pm" value={f.event_time} onChange={(e) => setF({ ...f, event_time: e.target.value })} /></label>
        {err && <p className="text-sm font-medium text-red-600 sm:col-span-6">{err}</p>}
        <div className="sm:col-span-6"><button disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink-950 px-5 text-sm font-semibold text-white disabled:opacity-60">{busy && <Loader2 className="size-4 animate-spin" />}Crear QR</button>
          {data && !data.rate_ready && <span className="ml-3 text-xs text-stone-500">El pago mensual aparecerá cuando tu Loan Officer configure la tasa de ejemplo.</span>}</div>
      </form>}
      {list.length > 0 && <ul className="mt-4 space-y-3">{list.map((o: any) => (
        <li key={o.code} className={clsx('flex flex-wrap gap-4 rounded-xl border p-3', o.active ? 'border-stone-200' : 'border-dashed border-stone-200 opacity-60')}>
          <img src={o.qr} alt="QR" className="size-24 shrink-0 rounded-lg ring-1 ring-stone-200" />
          <div className="min-w-0 flex-1 basis-56">
            <div className="font-bold">{o.address}{o.city ? `, ${o.city}` : ''} · {usd(o.price)}</div>
            <div className="text-xs text-stone-500">{o.event_date ? fdate(o.event_date) : 'Sin fecha'}{o.event_time ? ` · ${o.event_time}` : ''} · <Eye className="inline size-3.5" /> {o.visits} visitas · <Users className="inline size-3.5" /> {o.visitors.length} registrados</div>
            {o.visitors.length > 0 && <div className="mt-1 text-xs text-stone-600">{o.visitors.slice(0, 8).map((v: any) => v.name).join(' · ')}</div>}
            <div className="mt-2 flex flex-wrap gap-2 text-sm">
              <a href={`/r/${token}/oh/${o.code}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink-950 px-3 font-semibold text-white"><Printer className="size-4" />Cartel</a>
              <button onClick={() => { navigator.clipboard?.writeText(o.url); setCopied(o.code); setTimeout(() => setCopied(''), 1500); }} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-stone-100 px-3 font-medium"><Copy className="size-4" />{copied === o.code ? '¡Copiado!' : 'Copiar link'}</button>
              <button onClick={() => toggle(o.code, !o.active)} className="inline-flex h-9 items-center rounded-lg px-3 font-medium text-stone-600 hover:bg-stone-100">{o.active ? 'Desactivar' : 'Activar'}</button>
            </div>
          </div>
        </li>))}</ul>}
    </section>
  );
}

const LETTER_STATUS: Record<string, [string, string, any]> = {
  requested: ['En revisión', 'bg-amber-50 text-amber-800', Clock], approved: ['Lista', 'bg-emerald-50 text-emerald-700', CheckCircle2], declined: ['No emitida', 'bg-red-50 text-red-700', XCircle],
};
export function PortalLetters({ token }: { token: string }) {
  const { data, refetch } = useQuery({ queryKey: ['partner-letters', token], queryFn: () => api.get<any>(`/api/partner/${token}/letters`), refetchInterval: 60e3 });
  const [f, setF] = useState({ number: '', address: '', price: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!data || (!data.loans.length && !data.letters.length)) return null;
  async function send(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    try {
      const r = await api.post(`/api/partner/${token}/letters`, { ...f, price: Number(f.price.replace(/[^\d.]/g, '')) || 0 });
      setMsg({ ok: true, text: r.over ? 'Solicitud enviada. Ojo: la oferta supera la pre-aprobación actual; tu Loan Officer la revisará contigo.' : 'Solicitud enviada. Te avisamos por correo cuando esté lista.' });
      setF({ number: '', address: '', price: '', notes: '' }); refetch();
    } catch (e: any) { setMsg({ ok: false, text: e.message }); } finally { setBusy(false); }
  }
  return (
    <section className={card}>
      <h2 className="flex items-center gap-2 font-bold text-ink-950"><FileText className="size-5 text-gold-600" />Carta de pre-aprobación para una oferta</h2>
      <p className="text-sm text-stone-500">Pide la carta con la dirección y el precio exactos de la oferta. Tu Loan Officer la revisa y te llega lista para enviar.</p>
      {data.loans.length > 0 && <form onSubmit={send} className="mt-4 grid gap-3 sm:grid-cols-6">
        <label className="sm:col-span-2"><span className="mb-1 block text-xs font-semibold">Cliente</span>
          <select className={field} value={f.number} onChange={(e) => setF({ ...f, number: e.target.value })} required><option value="">Elige…</option>
            {data.loans.map((l: any) => <option key={l.number} value={l.number}>{l.client}{l.max_price ? ` · hasta ${money(l.max_price, true)}` : ''}</option>)}</select></label>
        <label className="sm:col-span-3"><span className="mb-1 block text-xs font-semibold">Dirección de la oferta</span><input className={field} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} required /></label>
        <label className="sm:col-span-1"><span className="mb-1 block text-xs font-semibold">Precio</span><input className={field} inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} required /></label>
        <label className="sm:col-span-5"><span className="mb-1 block text-xs font-semibold">Nota (opcional)</span><input className={field} placeholder="Ej.: la necesito hoy antes de las 5 pm" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
        <div className="flex items-end sm:col-span-1"><button disabled={busy} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-gold px-4 text-sm font-bold text-ink-950 disabled:opacity-60">{busy && <Loader2 className="size-4 animate-spin" />}Pedir</button></div>
        {msg && <p className={clsx('rounded-lg px-3 py-2 text-sm sm:col-span-6', msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700')}>{msg.text}</p>}
      </form>}
      {data.letters.length > 0 && <ul className="mt-4 divide-y divide-stone-100 text-sm">{data.letters.map((l: any, i: number) => { const [label, cls, I] = LETTER_STATUS[l.status] || LETTER_STATUS.requested; return (
        <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
          <span className="min-w-0"><b>{l.client}</b> · {l.address} · {money(l.price)}<span className="block text-xs text-stone-500">Pedida {relTime(l.requested_at)}{l.status === 'declined' && l.reason ? ` · ${l.reason}` : ''}</span></span>
          <span className="flex items-center gap-2"><span className={clsx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', cls)}><I className="size-3.5" />{label}</span>
            {l.url && <a href={l.url} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg bg-ink-950 px-3 text-xs font-semibold text-white">Abrir carta</a>}</span>
        </li>); })}</ul>}
    </section>
  );
}
