import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { Check, ShieldCheck, Clock, Languages, BadgeCheck, ChevronDown, Loader2, PartyPopper, Home, Briefcase, IdCard, Shield, TrendingUp, Hammer, RefreshCw, Gauge, Handshake } from 'lucide-react';
import { api } from '../lib/api';
import { Logo } from '../components/Brand';
import { LeadQuiz } from './Apply';

export const FUNNEL_ICONS: Record<string, any> = { home: Home, briefcase: Briefcase, idcard: IdCard, shield: Shield, trending: TrendingUp, hammer: Hammer, refresh: RefreshCw, gauge: Gauge, handshake: Handshake };

type Copy = { title: string; sub: string; cta?: string; bullets: string[]; faq: [string, string][] };
type FunnelData = { slug: string; icon: string; goal?: string; program?: string; employment?: string; partner: boolean; image?: string; es: Copy; en: Copy; company: any };

export default function Funnel() {
  const { slug = '' } = useParams();
  const params = new URLSearchParams(location.search);
  const [lang, setLang] = useState<'es' | 'en'>(params.get('lang') === 'en' ? 'en' : 'es');
  const { data, isError } = useQuery({ queryKey: ['funnel', slug], queryFn: () => api.get<FunnelData>(`/api/public/funnel/${slug}`), retry: false });
  useEffect(() => {
    const k = `v-${slug}`;
    if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); api.post(`/api/public/funnel/${slug}/visit`, {}).catch(() => {}); }
  }, [slug]);
  useEffect(() => { if (data) document.title = `${data[lang].title} · ${data.company?.name ?? ''}`; }, [data, lang]);
  if (isError) return <div className="flex min-h-full items-center justify-center p-10 text-stone-500">Página no encontrada · <a className="ml-1 text-gold-700 underline" href="/apply">Ir al formulario</a></div>;
  if (!data) return <div className="flex min-h-full items-center justify-center"><Loader2 className="size-7 animate-spin text-stone-400" /></div>;
  const c = data[lang], es = lang === 'es', company = data.company;
  const Icon = FUNNEL_ICONS[data.icon] || Home;
  const trust = [
    { icon: Clock, t: es ? 'Respuesta en minutos' : 'Answer in minutes' },
    { icon: Languages, t: es ? 'Atención en español e inglés' : 'Spanish & English' },
    { icon: BadgeCheck, t: es ? 'Acceso a múltiples lenders' : 'Access to multiple lenders' },
    { icon: ShieldCheck, t: es ? 'Información cifrada' : 'Encrypted information' },
  ];
  return (
    <div className="min-h-full bg-canvas">
      <header className="relative border-b-[3px] border-gold-500 bg-brand-navy text-white">
        {data.image && <><img src={data.image} alt="" className="absolute inset-0 size-full object-cover" /><div className="absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(3,0,46,.94) 0%, rgba(3,0,46,.86) 50%, rgba(3,0,46,.55) 100%)' }} /></>}
        <div className="relative mx-auto flex max-w-6xl items-center justify-between px-5 pt-6">
          <Logo size="sm" sub={null} />
          <div className="flex rounded-lg bg-ink-800 p-0.5 text-xs">{(['es', 'en'] as const).map((k) => <button key={k} onClick={() => setLang(k)} className={clsx('rounded-md px-2.5 py-1 font-semibold uppercase', lang === k ? 'bg-gold-400 text-ink-950' : 'text-stone-400')}>{k}</button>)}</div>
        </div>
        <div className="relative mx-auto grid max-w-6xl gap-10 px-5 pt-10 pb-16 lg:grid-cols-[1fr_480px] lg:pb-24">
          <div className="lg:pt-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-gold-300 uppercase"><Icon className="size-4" />{company?.name}</span>
            <h1 className="mt-4 text-[34px] leading-[1.1] font-extrabold text-balance sm:text-[44px]">{c.title}</h1>
            <p className="mt-4 max-w-xl text-lg text-stone-300">{c.sub}</p>
            <ul className="mt-7 space-y-3">{c.bullets.map((b) => <li key={b} className="flex items-start gap-3 text-[16px]"><span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-gold-400 text-ink-950"><Check className="size-4" strokeWidth={3} /></span>{b}</li>)}</ul>
            <div className="mt-9 hidden grid-cols-2 gap-3 sm:grid">{trust.map((x) => <div key={x.t} className="flex items-center gap-2.5 text-sm text-stone-300"><x.icon className="size-5 text-gold-400" />{x.t}</div>)}</div>
          </div>
          <div id="form" className="lg:-mb-40">
            {data.partner
              ? <PartnerForm lang={lang} company={company} />
              : <LeadQuiz lang={lang} company={company} preset={{ goal: data.goal, program: data.program, employment: data.employment, funnel: data.slug }} className="text-ink-950" />}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 pt-12 pb-14 lg:pt-16">
        <div className="max-w-2xl lg:max-w-[calc(100%-520px)]">
          <h2 className="text-2xl font-extrabold">{es ? 'Preguntas frecuentes' : 'Frequently asked questions'}</h2>
          <div className="mt-5 divide-y divide-stone-200 rounded-2xl bg-white ring-1 ring-stone-200">{c.faq.map(([q, a]) => <Faq key={q} q={q} a={a} />)}</div>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:hidden">{trust.map((x) => <div key={x.t} className="flex items-center gap-2 text-sm text-stone-600"><x.icon className="size-5 text-gold-600" />{x.t}</div>)}</div>
          <a href="#form" className="mt-8 inline-flex h-12 items-center rounded-xl bg-gold-400 px-6 font-bold text-ink-950 hover:bg-gold-300 lg:hidden">{c.cta || (data.partner ? (es ? 'Quiero ser aliado' : 'Become a partner') : (es ? 'Ver para cuánto califico' : 'See what I qualify for'))}</a>
        </div>
        {company && <p className="mt-14 max-w-3xl text-xs text-stone-400">{company.name}{company.nmls ? ` · NMLS #${company.nmls}` : ''}{company.phone ? ` · ${company.phone}` : ''}. {company.disclaimer} {es ? 'Programas, tasas y requisitos sujetos a cambio y a aprobación del lender.' : 'Programs, rates and requirements subject to change and lender approval.'}</p>}
      </main>
    </div>
  );
}

function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold">{q}<ChevronDown className={clsx('size-5 shrink-0 text-stone-400 transition', open && 'rotate-180')} /></button>
      {open && <p className="px-5 pb-4 text-stone-600">{a}</p>}
    </div>
  );
}

function PartnerForm({ lang, company }: { lang: 'es' | 'en'; company: any }) {
  const es = lang === 'es';
  const [f, setF] = useState<any>({ consent: false });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const inp = 'h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-[16px] text-ink-950 outline-none focus:border-gold-500 focus:ring-3 focus:ring-gold-200/60';
  const lbl = 'mb-1.5 block text-sm font-medium text-stone-700';
  async function submit() {
    setErr(''); setBusy(true);
    try { await api.post('/api/public/partner', f); setDone(true); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="rounded-2xl bg-white p-6 text-ink-950 shadow-lg ring-1 ring-stone-200 sm:p-8">
      {done ? (
        <div className="py-6 text-center">
          <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-gold-100 text-gold-700"><PartyPopper className="size-7" /></div>
          <h2 className="text-2xl font-extrabold">{es ? '¡Gracias! Hablamos muy pronto' : 'Thanks! We’ll talk soon'}</h2>
          <p className="mt-2 text-stone-600">{es ? 'Te llamaremos hoy para conocernos y enviarte tu kit de aliado.' : 'We’ll call you today to meet and send your partner kit.'}</p>
        </div>
      ) : (
        <div className="space-y-4">
          <h2 className="text-xl font-extrabold">{es ? 'Trabajemos juntos' : 'Let’s work together'}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label><span className={lbl}>{es ? 'Nombre completo' : 'Full name'} *</span><input className={inp} value={f.name ?? ''} onChange={set('name')} autoComplete="name" /></label>
            <label><span className={lbl}>Brokerage</span><input className={inp} value={f.company ?? ''} onChange={set('company')} /></label>
            <label><span className={lbl}>{es ? 'Teléfono' : 'Phone'} *</span><input className={inp} type="tel" value={f.phone ?? ''} onChange={set('phone')} autoComplete="tel" /></label>
            <label><span className={lbl}>Email</span><input className={inp} type="email" value={f.email ?? ''} onChange={set('email')} autoComplete="email" /></label>
            <label><span className={lbl}>{es ? 'Ciudad / mercado' : 'City / market'}</span><input className={inp} value={f.market ?? ''} onChange={set('market')} /></label>
            <label><span className={lbl}>{es ? 'Cierres al año' : 'Closings per year'}</span><select className={inp} value={f.volume ?? ''} onChange={set('volume')}><option value="">—</option>{['1–5', '6–12', '13–24', '25+'].map((v) => <option key={v}>{v}</option>)}</select></label>
          </div>
          <label className="block"><span className={lbl}>{es ? '¿Cómo te podemos ayudar?' : 'How can we help?'}</span><textarea className={clsx(inp, 'h-20 py-3')} value={f.message ?? ''} onChange={set('message')} /></label>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" value={f.website ?? ''} onChange={set('website')} aria-hidden />
          <label className="flex items-start gap-3 text-sm text-stone-600"><input type="checkbox" className="mt-1 size-4 accent-gold-500" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} />
            <span>{es ? `Acepto que ${company?.name ?? 'el Loan Officer'} me contacte por llamada, SMS, WhatsApp o email.` : `I agree to be contacted by ${company?.name ?? 'the Loan Officer'} by call, SMS, WhatsApp or email.`}</span></label>
          {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
          <button disabled={busy || !f.name || !(f.phone || f.email) || !f.consent} onClick={submit} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gold-400 px-6 font-bold text-ink-950 hover:bg-gold-300 disabled:opacity-40">{busy && <Loader2 className="size-4 animate-spin" />}{es ? 'Quiero ser aliado' : 'Become a partner'}</button>
        </div>
      )}
    </div>
  );
}
