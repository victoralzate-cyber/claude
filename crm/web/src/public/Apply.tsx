import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { Home, TrendingUp, RefreshCw, Hammer, Building2, Check, ArrowLeft, ArrowRight, ShieldCheck, Loader2, PartyPopper, CalendarDays } from 'lucide-react';
import { api } from '../lib/api';
import { Logo } from '../components/Brand';

const GOALS = [
  { key: 'buy', icon: Home, es: 'Comprar mi casa', en: 'Buy my home', program: 'conventional', purpose: 'purchase', occupancy: 'primary' },
  { key: 'invest', icon: TrendingUp, es: 'Comprar para rentar', en: 'Buy a rental', program: 'dscr', purpose: 'purchase', occupancy: 'investment' },
  { key: 'flip', icon: Hammer, es: 'Fix & Flip', en: 'Fix & Flip', program: 'fixflip', purpose: 'purchase', occupancy: 'investment' },
  { key: 'refi', icon: RefreshCw, es: 'Refinanciar / Cash-out', en: 'Refinance / Cash-out', program: 'refi', purpose: 'refi', occupancy: 'primary' },
  { key: 'build', icon: Building2, es: 'Construir / Multifamily', en: 'Build / Multifamily', program: 'construction', purpose: 'purchase', occupancy: 'investment' },
];
const CREDIT = ['760+', '700–759', '660–699', '620–659', '580–619', 'Menos de 580 / Below 580', 'No sé / Not sure'];
const INCOME = [['W-2 (empleado)', 'W-2 employee'], ['Self-employed / negocio propio', 'Self-employed'], ['1099 / contratista', '1099 contractor'], ['Ingresos de renta', 'Rental income'], ['ITIN', 'ITIN']];
const TIMELINE = [['Lo antes posible', 'ASAP'], ['1–3 meses', '1–3 months'], ['3–6 meses', '3–6 months'], ['Solo explorando', 'Just exploring']];
const STATES = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC PR'.split(' ');

export type QuizPreset = { goal?: string; program?: string; employment?: string; funnel?: string };

/** The pre-qualification questionnaire, shared by /apply and every funnel landing page. */
export function LeadQuiz({ lang, company, preset = {}, className }: { lang: 'es' | 'en'; company?: any; preset?: QuizPreset; className?: string }) {
  const params = new URLSearchParams(location.search);
  // Visitors coming from the website keep the campaign (UTM) it stored and the page they came from.
  const stored = (() => { try { return JSON.parse(sessionStorage.getItem('tvl-utm') || '{}'); } catch { return {}; } })();
  const utm = Object.fromEntries(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].map((k) => [k, params.get(k) || stored[k] || undefined]));
  const from = /^web-[a-z-]{2,30}$/.test(params.get('from') || '') ? params.get('from')! : undefined;
  // Realtor flyer / co-branded link: signed reference so the lead is attributed to that Realtor.
  const rp = (() => { const v = params.get('rp') || sessionStorage.getItem('tvl-rp') || ''; if (/^\d+\.[\w-]{16}$/.test(v)) { sessionStorage.setItem('tvl-rp', v); return v; } return undefined; })();
  const first = preset.goal ? 1 : 0;
  const [step, setStep] = useState(first);
  const [f, setF] = useState<any>({ source: params.get('source') || undefined, consent: false, goal: preset.goal || params.get('goal') || undefined, employment: preset.employment, price: Number(params.get('price')) || undefined, down_payment: Number(params.get('down')) || undefined, monthly_income: Number(params.get('income')) || undefined });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const es = lang === 'es';
  const goal = GOALS.find((g) => g.key === f.goal);
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));

  const steps = [
    { title: es ? '¿Qué quieres lograr?' : 'What is your goal?', valid: !!f.goal },
    { title: es ? 'Cuéntanos de la propiedad' : 'About the property', valid: true },
    { title: es ? 'Tu perfil' : 'Your profile', valid: !!f.credit_range && !!f.employment },
    { title: es ? '¿Cómo te contactamos?' : 'How do we reach you?', valid: !!f.first_name && (!!f.phone || !!f.email) && f.consent },
  ];
  const derived = f.goal === 'buy' && f.employment?.startsWith('Self') ? 'bankstatement' : f.goal === 'buy' && f.employment?.startsWith('1099') ? 'p1099' : f.goal === 'buy' && f.employment === 'ITIN' ? 'itin' : goal?.program;
  const program = preset.program && !(preset.program === 'fha' && derived && derived !== 'conventional') ? preset.program : derived;
  async function submit() {
    setErr(''); setBusy(true);
    try {
      const r = await api.post('/api/public/lead', { ...f, ...utm, rp, funnel: preset.funnel || from || 'apply', page: from ? `Llegó desde la página web (${from.slice(4)})` : undefined, program, purpose: goal?.purpose, occupancy: goal?.occupancy, language: lang });
      if (r.ref) try { sessionStorage.setItem('tvl-ref', JSON.stringify({ ref: r.ref, name: [f.first_name, f.last_name].filter(Boolean).join(' '), email: f.email || '', phone: f.phone || '' })); } catch { /* private mode */ }
      setDone(r.portal || '');
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  const opt = (active: boolean) => clsx('flex min-h-12 w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-[15px] font-medium transition', active ? 'border-gold-500 bg-gold-50' : 'border-stone-200 bg-white hover:border-stone-300');
  const inp = 'h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-[16px] outline-none focus:border-gold-500 focus:ring-3 focus:ring-gold-200/60';
  return (
        <div className={clsx("rounded-2xl bg-white p-6 shadow-lg ring-1 ring-stone-200 sm:p-8", className)}>
          {done !== null ? (
            <div className="py-6 text-center">
              <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-gold-100 text-gold-700"><PartyPopper className="size-7" /></div>
              <h2 className="text-2xl font-extrabold">{es ? `¡Listo, ${f.first_name}!` : `All set, ${f.first_name}!`}</h2>
              <p className="mx-auto mt-2 max-w-md text-stone-600">{es ? 'Recibimos tu información. Te contactaremos muy pronto para revisar tus opciones. Mientras tanto, puedes ver tu portal seguro y la lista de documentos.' : 'We received your information and will contact you shortly. Meanwhile, you can open your secure portal and document checklist.'}</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <a href={`/agendar?from=${from || preset.funnel || 'apply'}`} className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-gold px-6 font-semibold text-ink-950 hover:brightness-105">{es ? 'Agendar mi cita' : 'Book my appointment'}<CalendarDays className="size-4" /></a>
                {done && <a href={done} className="inline-flex h-12 items-center gap-2 rounded-xl bg-ink-950 px-6 font-semibold text-white hover:bg-ink-800">{es ? 'Ir a mi portal' : 'Go to my portal'}<ArrowRight className="size-4" /></a>}
              </div>
            </div>
          ) : (
            <>
              <div className="mb-6 flex gap-1.5">{steps.slice(first).map((_, i) => <span key={i} className={clsx('h-1.5 flex-1 rounded-full', i + first <= step ? 'bg-gold-400' : 'bg-stone-200')} />)}</div>
              <h2 className="mb-5 text-xl font-extrabold">{steps[step].title}</h2>
              {step === 0 && <div className="grid gap-2.5 sm:grid-cols-2">{GOALS.map((g) => <button key={g.key} className={opt(f.goal === g.key)} onClick={() => { set('goal', g.key); setStep(1); }}><g.icon className="size-5 text-gold-600" />{es ? g.es : g.en}</button>)}</div>}
              {step === 1 && (
                <div className="space-y-4">
                  <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">{f.goal === 'refi' ? (es ? 'Valor aproximado de la propiedad' : 'Estimated property value') : (es ? 'Precio aproximado' : 'Approximate price')}</span><input className={inp} inputMode="numeric" placeholder="$350,000" value={f.price ? Number(f.price).toLocaleString('en-US') : ''} onChange={(e) => set('price', e.target.value.replace(/\D/g, ''))} /></label>
                  {f.goal !== 'refi' && <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">{es ? '¿Cuánto tienes para el down payment?' : 'How much for the down payment?'}</span><input className={inp} inputMode="numeric" placeholder="$15,000" value={f.down_payment ? Number(f.down_payment).toLocaleString('en-US') : ''} onChange={(e) => set('down_payment', e.target.value.replace(/\D/g, ''))} /></label>}
                  <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">{es ? 'Estado' : 'State'}</span><select className={inp} value={f.state ?? ''} onChange={(e) => set('state', e.target.value)}><option value="">—</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select></label>
                  {f.goal === 'buy' && <div><span className="mb-1.5 block text-sm font-medium text-stone-700">{es ? '¿Es tu primera casa?' : 'First-time buyer?'}</span><div className="grid grid-cols-2 gap-2">{[es ? 'Sí' : 'Yes', 'No'].map((v) => <button key={v} className={opt(f.first_time === v)} onClick={() => set('first_time', v)}>{v}</button>)}</div></div>}
                  {f.goal !== 'refi' && <div><span className="mb-1.5 block text-sm font-medium text-stone-700">{es ? '¿Cuándo quieres comprar?' : 'When do you want to buy?'}</span><div className="grid grid-cols-2 gap-2">{TIMELINE.map(([a, b]) => <button key={a} className={opt(f.timeline === a)} onClick={() => set('timeline', a)}>{es ? a : b}</button>)}</div></div>}
                  {f.goal !== 'refi' && <div><span className="mb-1.5 block text-sm font-medium text-stone-700">{es ? '¿Ya tienes Realtor?' : 'Do you have a Realtor?'}</span><div className="grid grid-cols-2 gap-2">{[es ? 'Sí' : 'Yes', es ? 'No, necesito uno' : 'No, I need one'].map((v) => <button key={v} className={opt(f.has_realtor === v)} onClick={() => set('has_realtor', v)}>{v}</button>)}</div></div>}
                </div>
              )}
              {step === 2 && (
                <div className="space-y-5">
                  <div><span className="mb-1.5 block text-sm font-medium text-stone-700">{es ? 'Crédito aproximado' : 'Estimated credit score'}</span><div className="grid grid-cols-2 gap-2">{CREDIT.map((c) => <button key={c} className={opt(f.credit_range === c)} onClick={() => setF({ ...f, credit_range: c, credit_score: parseInt(c) || null })}>{c}</button>)}</div></div>
                  <div><span className="mb-1.5 block text-sm font-medium text-stone-700">{es ? 'Tipo de ingreso' : 'Income type'}</span><div className="grid gap-2 sm:grid-cols-2">{INCOME.map(([a, b]) => <button key={a} className={opt(f.employment === a)} onClick={() => set('employment', a)}>{es ? a : b}</button>)}</div></div>
                  <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">{es ? 'Ingreso mensual aproximado (opcional)' : 'Approx. monthly income (optional)'}</span><input className={inp} inputMode="numeric" placeholder="$6,500" value={f.monthly_income ? Number(f.monthly_income).toLocaleString('en-US') : ''} onChange={(e) => set('monthly_income', e.target.value.replace(/\D/g, ''))} /></label>
                  {['invest', 'flip', 'build'].includes(f.goal) && <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">{es ? 'Nombre de tu LLC (si tienes)' : 'Your LLC name (if any)'}</span><input className={inp} value={f.entity_name ?? ''} onChange={(e) => set('entity_name', e.target.value)} /></label>}
                </div>
              )}
              {step === 3 && (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">{es ? 'Nombre' : 'First name'} *</span><input className={inp} autoComplete="given-name" value={f.first_name ?? ''} onChange={(e) => set('first_name', e.target.value)} /></label>
                    <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">{es ? 'Apellido' : 'Last name'}</span><input className={inp} autoComplete="family-name" value={f.last_name ?? ''} onChange={(e) => set('last_name', e.target.value)} /></label>
                  </div>
                  <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">{es ? 'Teléfono / WhatsApp' : 'Phone / WhatsApp'} *</span><input className={inp} type="tel" autoComplete="tel" value={f.phone ?? ''} onChange={(e) => set('phone', e.target.value)} /></label>
                  <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">Email</span><input className={inp} type="email" autoComplete="email" value={f.email ?? ''} onChange={(e) => set('email', e.target.value)} /></label>
                  <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">{es ? '¿Algo más que debamos saber?' : 'Anything else?'}</span><textarea className={clsx(inp, 'h-24 py-3')} value={f.message ?? ''} onChange={(e) => set('message', e.target.value)} /></label>
                  <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" value={f.website ?? ''} onChange={(e) => set('website', e.target.value)} aria-hidden />
                  <label className="flex items-start gap-3 text-sm text-stone-600"><input type="checkbox" className="mt-1 size-4 accent-gold-500" checked={f.consent} onChange={(e) => set('consent', e.target.checked)} />
                    <span>{es ? `Acepto que ${company?.name ?? 'el Loan Officer'} me contacte por llamada, WhatsApp, SMS o email (incluidos mensajes automatizados) sobre mi solicitud y opciones de financiamiento. No es condición de compra. Pueden aplicar tarifas de mensajes. Responde STOP para cancelar en cualquier momento.` : `I agree to be contacted by ${company?.name ?? 'the Loan Officer'} by call, WhatsApp, SMS or email (including automated messages) about my request and financing options. Consent is not a condition of purchase. Message rates may apply. Reply STOP to opt out anytime.`}</span></label>
                  {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
                </div>
              )}
              <div className="mt-8 flex items-center justify-between gap-3">
                {step > first ? <button onClick={() => setStep(step - 1)} className="flex h-12 items-center gap-2 rounded-xl px-4 font-medium text-stone-600 hover:bg-stone-100"><ArrowLeft className="size-4" />{es ? 'Atrás' : 'Back'}</button> : <span />}
                {step > 0 && (step < steps.length - 1
                  ? <button disabled={!steps[step].valid} onClick={() => setStep(step + 1)} className="flex h-12 items-center gap-2 rounded-xl bg-ink-950 px-6 font-semibold text-white hover:bg-ink-800 disabled:opacity-40">{es ? 'Continuar' : 'Continue'}<ArrowRight className="size-4" /></button>
                  : <button disabled={!steps[step].valid || busy} onClick={submit} className="flex h-12 items-center gap-2 rounded-xl bg-gold-400 px-6 font-bold text-ink-950 hover:bg-gold-300 disabled:opacity-40">{busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}{es ? 'Enviar' : 'Submit'}</button>)}
              </div>
            </>
          )}
        </div>
  );
}

export default function Apply() {
  const params = new URLSearchParams(location.search);
  const embed = params.get('embed') === '1';
  const { data: info } = useQuery({ queryKey: ['public-info'], queryFn: () => api.get('/api/public/info') });
  const [lang, setLang] = useState<'es' | 'en'>(params.get('lang') === 'en' ? 'en' : 'es');
  const es = lang === 'es';
  const company = info?.company;
  useEffect(() => { if (!sessionStorage.getItem('v-apply')) { sessionStorage.setItem('v-apply', '1'); api.post('/api/public/funnel/apply/visit', {}).catch(() => {}); } }, []);
  return (
    <div className={clsx('min-h-full', embed ? 'bg-white' : 'bg-canvas')}>
      {!embed && (
        <header className="relative overflow-hidden border-b-[3px] border-gold-500 bg-brand-navy text-white">
          <div className="relative mx-auto flex max-w-2xl items-center justify-center px-5 pt-7 pb-4"><Logo size="md" sub={null} />
            <div className="absolute top-5 right-5 flex rounded-lg bg-ink-800 p-0.5 text-xs">{(['es', 'en'] as const).map((k) => <button key={k} onClick={() => setLang(k)} className={clsx('rounded-md px-2.5 py-1 font-semibold uppercase', lang === k ? 'bg-gold-400 text-ink-950' : 'text-stone-400')}>{k}</button>)}</div>
          </div>
          <div className="mx-auto max-w-2xl px-5 pt-3 pb-20 text-center">
            <h1 className="text-[32px] leading-tight font-extrabold text-balance">{es ? 'Descubre para cuánto calificas' : 'Find out how much you qualify for'}</h1>
            <p className="mt-2 text-stone-400">{es ? '2 minutos · Sin afectar tu crédito · Sin compromiso' : '2 minutes · No credit impact · No obligation'}</p>
          </div>
        </header>
      )}
      <main className={clsx('relative z-10 mx-auto max-w-2xl px-5 pb-12', !embed && '-mt-12')}>
        <LeadQuiz lang={lang} company={company} />
        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-stone-500"><ShieldCheck className="size-4 text-gold-600" />{es ? 'Tu información está protegida y cifrada.' : 'Your information is protected and encrypted.'}</p>
        {company && <p className="mx-auto mt-3 max-w-lg text-center text-xs text-stone-400">{company.name}{company.nmls ? ` · NMLS #${company.nmls}` : ''}. {company.disclaimer}</p>}
      </main>
    </div>
  );
}
