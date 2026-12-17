import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { CalendarDays, Check, Loader2, Phone, MessageCircle, ShieldCheck, ExternalLink, PartyPopper, ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';
import { Logo } from '../components/Brand';
import { useBrand, brandLine } from '../lib/brand';

type Lang = 'es' | 'en' | 'pt';
type Booking = { provider: '' | 'calendly' | 'google' | 'link'; url: string; phone: string; whatsapp: string };
type Ref = { ref: string; name: string; email: string; phone: string };

const T = {
  es: { title: 'Agenda tu cita con {short}', sub: 'Asesoría gratis y sin compromiso, por teléfono o videollamada.', step1: 'Primero, tus datos', step2: 'Escoge el día y la hora', name: 'Nombre completo', phone: 'Teléfono', email: 'Correo', goal: '¿En qué te ayudo?', time: 'Mejor horario para llamarte (opcional)', consent: 'Acepto que {empresa} me contacte por llamada, SMS (pueden ser automatizados), WhatsApp o correo sobre mi consulta. No es condición de compra. Pueden aplicar tarifas de mensajes y datos. Responde STOP para cancelar.', next: 'Continuar al calendario', open: 'Abrir el calendario', booked: 'Ya agendé mi cita', doneT: '¡Cita agendada!', doneD: 'Te llegará la confirmación a tu correo. {short} revisará tu caso antes de la llamada.', noCal: '¡Recibimos tu solicitud!', noCalD: 'Te llamamos en las próximas horas para confirmar el día y la hora de tu cita.', prefer: '¿Prefieres hablar ya?', call: 'Llamar', wa: 'WhatsApp', back: 'Volver a la página', safe: 'Tu información está protegida y nunca se vende.', err: 'Revisa tu nombre, teléfono y la casilla de autorización.' },
  en: { title: 'Book your appointment with {short}', sub: 'Free, no-obligation consultation by phone or video call.', step1: 'First, your details', step2: 'Pick a day and time', name: 'Full name', phone: 'Phone', email: 'Email', goal: 'How can I help?', time: 'Best time to call you (optional)', consent: 'I agree that {empresa} may contact me by call, SMS (may be automated), WhatsApp or email about my inquiry. Not a condition of purchase. Message and data rates may apply. Reply STOP to opt out.', next: 'Continue to calendar', open: 'Open the calendar', booked: 'I booked my appointment', doneT: 'Appointment booked!', doneD: 'You will receive the confirmation by email. {short} will review your case before the call.', noCal: 'We received your request!', noCalD: 'We will call you within a few hours to confirm the day and time of your appointment.', prefer: 'Rather talk now?', call: 'Call', wa: 'WhatsApp', back: 'Back to the website', safe: 'Your information is protected and never sold.', err: 'Check your name, phone and the authorization box.' },
  pt: { title: 'Agende sua consulta com {short}', sub: 'Consultoria grátis e sem compromisso, por telefone ou videochamada.', step1: 'Primeiro, seus dados', step2: 'Escolha o dia e o horário', name: 'Nome completo', phone: 'Telefone', email: 'E-mail', goal: 'Como posso ajudar?', time: 'Melhor horário para ligar (opcional)', consent: 'Autorizo a {empresa} a me contatar por ligação, SMS (podem ser automatizados), WhatsApp ou e-mail sobre minha consulta. Não é condição de compra. Podem ser cobradas tarifas de mensagens e dados. Responda STOP para cancelar.', next: 'Continuar para o calendário', open: 'Abrir o calendário', booked: 'Já agendei minha consulta', doneT: 'Consulta agendada!', doneD: 'Você receberá a confirmação por e-mail. {short} revisará seu caso antes da ligação.', noCal: 'Recebemos sua solicitação!', noCalD: 'Vamos ligar nas próximas horas para confirmar o dia e o horário da sua consulta.', prefer: 'Prefere falar agora?', call: 'Ligar', wa: 'WhatsApp', back: 'Voltar ao site', safe: 'Suas informações são protegidas e nunca vendidas.', err: 'Verifique seu nome, telefone e a caixa de autorização.' },
};
// Values match the website form, so the CRM maps each goal to its own program and follow-up.
const GOALS: { v: string; es: string; en: string; pt: string }[] = [
  { v: 'Comprar mi primera casa', es: 'Comprar mi primera casa', en: 'Buy my first home', pt: 'Comprar minha primeira casa' },
  { v: 'Refinanciar', es: 'Refinanciar', en: 'Refinance', pt: 'Refinanciar' },
  { v: 'Invertir: Fix & Flip', es: 'Invertir: Fix & Flip', en: 'Invest: Fix & Flip', pt: 'Investir: Fix & Flip' },
  { v: 'Invertir: renta corta o larga (DSCR)', es: 'Invertir: renta (DSCR)', en: 'Invest: rentals (DSCR)', pt: 'Investir: aluguel (DSCR)' },
  { v: 'Invertir: Multifamily o nueva construcción', es: 'Invertir: Multifamily', en: 'Invest: Multifamily', pt: 'Investir: Multifamily' },
  { v: 'Invertir: Nueva construcción', es: 'Invertir: nueva construcción', en: 'Invest: new construction', pt: 'Investir: construção nova' },
  { v: 'Soy self-employed / 1099', es: 'Soy self-employed / 1099', en: "I'm self-employed / 1099", pt: 'Sou autônomo / 1099' },
  { v: 'Comprar: necesito mejorar mi crédito', es: 'Necesito mejorar mi crédito', en: 'I need to improve my credit', pt: 'Preciso melhorar meu crédito' },
  { v: 'Soy Realtor y quiero ser aliado', es: 'Soy Realtor', en: "I'm a Realtor", pt: 'Sou corretor (Realtor)' },
];
const fmt = (d: string) => (d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : d);

export default function Agendar() {
  const brand = useBrand();
  const params = new URLSearchParams(location.search);
  const rawFrom = params.get('from') || '';
  const from = /^[a-z0-9-]{2,40}$/.test(rawFrom) ? rawFrom : 'web-agendar';
  const webPage = /^web-[a-z-]{2,30}$/.test(from) ? from : 'web-agendar';
  const backHref = from.startsWith('web-') ? (from === 'web-inicio' || from === 'web-agendar' ? '/web' : `/web/${from.slice(4)}`) : from === 'apply' ? '/apply' : `/f/${from}`;
  // From a landing: ?next=<page> shows that funnel's "cita confirmada" page after booking; ?embed=1 is the calendar inside the page.
  const next = /^[a-z-]{2,30}$/.test(params.get('next') || '') ? `/web/${params.get('next')}` : null;
  const embed = params.get('embed') === '1';
  const [lang, setLang] = useState<Lang>(() => { const q = params.get('lang'); if (q === 'es' || q === 'en' || q === 'pt') return q; try { const l = localStorage.getItem('tvl-lang'); return l === 'en' || l === 'pt' ? l : 'es'; } catch { return 'es'; } });
  const t = Object.fromEntries(Object.entries(T[lang]).map(([k, v]) => [k, typeof v === 'string' ? v.replace(/\{empresa\}/g, brand.company).replace(/\{short\}/g, brand.short || (lang === 'en' ? 'us' : lang === 'pt' ? 'nós' : 'nosotros')) : v])) as typeof T[Lang];
  const { data: cfg } = useQuery({ queryKey: ['booking'], queryFn: () => api.get<Booking>('/api/public/booking') });
  const [lead, setLead] = useState<Ref | null>(() => { try { return JSON.parse(sessionStorage.getItem('tvl-ref') || 'null'); } catch { return null; } });
  const [f, setF] = useState({ nombre: '', telefono: '', email: '', objetivo: GOALS[0].v, horario: '', consent: false, website: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => { try { localStorage.setItem('tvl-lang', lang); } catch { /* ignore */ } document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { if (!sessionStorage.getItem('tvl-v-agendar')) { sessionStorage.setItem('tvl-v-agendar', '1'); api.post('/api/public/funnel/web-agendar/visit', {}).catch(() => {}); } }, []);
  // Calendly tells the page when the appointment is booked: log it on the lead in the CRM.
  useEffect(() => {
    const h = (e: MessageEvent) => {
      if (!/^https:\/\/([\w-]+\.)?calendly\.com$/.test(e.origin) || e.data?.event !== 'calendly.event_scheduled') return;
      if (lead?.ref) api.post('/api/public/booked', { ref: lead.ref, provider: 'calendly' }).catch(() => {});
      setDone(true);
    };
    window.addEventListener('message', h);
    return () => window.removeEventListener('message', h);
  }, [lead]);

  useEffect(() => {
    if (!done || !next) return;
    const t = setTimeout(() => { (window.top || window).location.href = `${next}?lang=${lang}`; }, 2500);
    return () => clearTimeout(t);
  }, [done, next, lang]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const digits = f.telefono.replace(/\D/g, '');
    if (!f.nombre.trim() || digits.length < 10 || !f.consent) { setErr(t.err); return; }
    setBusy(true);
    try {
      const utm = (() => { try { return JSON.parse(sessionStorage.getItem('tvl-utm') || '{}'); } catch { return {}; } })();
      const r = await api.post('/api/public/web-lead', { ...utm, nombre: f.nombre, telefono: f.telefono, email: f.email, objetivo: f.objetivo, horario_preferido: f.horario || undefined, idioma: lang, origen: webPage, pagina: location.href, consentimiento_tcpa: 'si', website: f.website, solicitud: 'Quiere agendar una cita' });
      const l = { ref: r.ref || '', name: f.nombre, email: f.email, phone: f.telefono };
      if (r.ref) try { sessionStorage.setItem('tvl-ref', JSON.stringify(l)); } catch { /* ignore */ }
      setLead(l);
      track('booking');
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  const track = (type: string) => { api.post('/api/public/web-event', { page: webPage, type }).catch(() => {}); };
  async function selfReported() {
    if (lead?.ref) await api.post('/api/public/booked', { ref: lead.ref, provider: 'google' }).catch(() => {});
    setDone(true);
  }

  const calUrl = (() => {
    if (!cfg?.url || !lead) return '';
    if (cfg.provider === 'calendly') {
      const u = new URL(cfg.url);
      Object.entries({ embed_domain: location.host, embed_type: 'Inline', hide_gdpr_banner: '1', name: lead.name, email: lead.email, a1: lead.phone }).forEach(([k, v]) => v && u.searchParams.set(k, v));
      return u.toString();
    }
    if (cfg.provider === 'google' && /^https:\/\/calendar\.google\.com\//.test(cfg.url)) { const u = new URL(cfg.url); u.searchParams.set('gv', 'true'); return u.toString(); }
    return '';
  })();
  const phone = cfg?.phone?.replace(/\D/g, '').slice(-10) || (brand.company === 'Tony Valdes Loans' ? '7708656771' : '');
  const wa = cfg?.whatsapp?.replace(/\D/g, '').slice(-10) || (brand.company === 'Tony Valdes Loans' ? '7708653002' : '');
  const inp = 'h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-[16px] outline-none focus:border-gold-500 focus:ring-3 focus:ring-gold-200/60';

  return (
    <div className={clsx('min-h-full', embed ? 'bg-white' : 'bg-canvas')}>
      {!embed && <header className="border-b-[3px] border-gold-500 bg-brand-navy text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 pt-6">
          <a href={backHref} aria-label={t.back}><Logo size="sm" sub={null} /></a>
          <div className="flex rounded-lg bg-ink-800 p-0.5 text-xs">{(['es', 'en', 'pt'] as const).map((k) => <button key={k} onClick={() => setLang(k)} aria-pressed={lang === k} className={clsx('rounded-md px-2.5 py-1 font-semibold uppercase', lang === k ? 'bg-gold-400 text-ink-950' : 'text-stone-400')}>{k}</button>)}</div>
        </div>
        <div className="mx-auto max-w-5xl px-5 pt-8 pb-24">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-gold-300 uppercase"><CalendarDays className="size-4" />{brand.advisorNmls ? `NMLS #${brand.advisorNmls}` : brand.company}</span>
          <h1 className="mt-4 text-[32px] leading-tight font-extrabold text-balance sm:text-[42px]">{t.title}</h1>
          <p className="mt-3 max-w-2xl text-lg text-stone-300">{t.sub}</p>
          <ol className="mt-6 flex flex-wrap gap-3 text-sm font-semibold">
            {[t.step1, t.step2].map((s, i) => { const on = i === 0 ? !lead : !!lead; const ok = i === 0 && !!lead; return (
              <li key={s} className={clsx('flex items-center gap-2 rounded-full px-3 py-1.5', on ? 'bg-gold-400 text-ink-950' : 'bg-white/10 text-stone-300')}>
                <span className={clsx('flex size-5 items-center justify-center rounded-full text-[11px]', on ? 'bg-ink-950 text-gold-300' : 'bg-white/15')}>{ok ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}</span>{s}
              </li>); })}
          </ol>
        </div>
      </header>}
      <main className={embed ? 'px-2 py-3' : 'mx-auto -mt-16 max-w-5xl px-5 pb-14'}>
        <div className={embed ? '' : 'rounded-2xl bg-white p-6 shadow-lg ring-1 ring-stone-200 sm:p-8'}>
          {done || (lead && cfg && !cfg.provider) ? (
            <div className="py-8 text-center">
              <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-gold-100 text-gold-700"><PartyPopper className="size-7" /></div>
              <h2 className="text-2xl font-extrabold">{done ? t.doneT : t.noCal}</h2>
              <p className="mx-auto mt-2 max-w-md text-stone-600">{done ? t.doneD : t.noCalD}</p>
              <a href={done && next ? `${next}?lang=${lang}` : backHref} target={embed ? '_top' : undefined} className="mt-6 inline-flex h-12 items-center gap-2 rounded-xl bg-ink-950 px-6 font-semibold text-white hover:bg-ink-800"><ArrowLeft className="size-4" />{t.back}</a>
            </div>
          ) : !lead ? (
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
              <h2 className="text-xl font-extrabold sm:col-span-2">{t.step1}</h2>
              <label className="sm:col-span-2"><span className="mb-1.5 block text-sm font-semibold">{t.name}</span><input className={inp} autoComplete="name" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} required /></label>
              <label><span className="mb-1.5 block text-sm font-semibold">{t.phone}</span><input className={inp} type="tel" autoComplete="tel" inputMode="tel" value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} required /></label>
              <label><span className="mb-1.5 block text-sm font-semibold">{t.email}</span><input className={inp} type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
              <label><span className="mb-1.5 block text-sm font-semibold">{t.goal}</span><select className={inp} value={f.objetivo} onChange={(e) => setF({ ...f, objetivo: e.target.value })}>{GOALS.map((g) => <option key={g.v} value={g.v}>{g[lang]}</option>)}</select></label>
              <label><span className="mb-1.5 block text-sm font-semibold">{t.time}</span><input className={inp} value={f.horario} onChange={(e) => setF({ ...f, horario: e.target.value })} placeholder={lang === 'es' ? 'Ej.: tardes después de las 5' : lang === 'en' ? 'E.g. evenings after 5' : 'Ex.: à tarde depois das 5'} /></label>
              <input type="text" tabIndex={-1} autoComplete="off" className="hidden" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} aria-hidden />
              <label className="flex items-start gap-3 text-[13px] leading-relaxed text-stone-600 sm:col-span-2"><input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} className="mt-1 size-5 shrink-0 accent-[#03002e]" />{t.consent}</label>
              {err && <p className="text-sm font-medium text-red-600 sm:col-span-2" role="alert">{err}</p>}
              <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                <button disabled={busy} className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-gold px-6 font-bold text-ink-950 hover:brightness-105 disabled:opacity-60">{busy ? <Loader2 className="size-4 animate-spin" /> : <CalendarDays className="size-4" />}{t.next}</button>
                <span className="flex items-center gap-1.5 text-xs text-stone-500"><ShieldCheck className="size-4 text-gold-600" />{t.safe}</span>
              </div>
            </form>
          ) : (
            <div>
              <h2 className="mb-4 text-xl font-extrabold">{t.step2}</h2>
              {calUrl ? <iframe title={t.step2} src={calUrl} className={clsx(embed ? "h-[600px]" : "h-[720px]", "w-full rounded-xl border border-stone-200")} />
                : cfg?.url ? <a href={cfg.url} target="_blank" rel="noopener" className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-gold px-6 font-bold text-ink-950"><ExternalLink className="size-4" />{t.open}</a> : <Loader2 className="size-6 animate-spin text-stone-400" />}
              {cfg?.provider !== 'calendly' && cfg?.url && <div className="mt-4"><button onClick={selfReported} className="inline-flex h-11 items-center gap-2 rounded-xl bg-ink-950 px-5 font-semibold text-white hover:bg-ink-800"><Check className="size-4" />{t.booked}</button></div>}
            </div>
          )}
        </div>
        {!embed && phone.length === 10 && <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
          <span className="font-semibold text-stone-600">{t.prefer}</span>
          <a href={`tel:+1${phone}`} onClick={() => track('call')} className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 font-semibold ring-1 ring-stone-300 hover:ring-stone-400"><Phone className="size-4" />{t.call} {fmt(phone)}</a>
          <a href={`https://wa.me/1${wa}`} onClick={() => track('whatsapp')} target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 font-semibold text-white hover:bg-emerald-700"><MessageCircle className="size-4" />{t.wa} {fmt(wa)}</a>
        </div>}
      </main>
    </div>
  );
}
