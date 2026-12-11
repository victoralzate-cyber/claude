import { useState } from 'react';
import { BellRing, CheckCircle2, CalendarDays, ArrowLeft, TrendingDown } from 'lucide-react';
import { api } from '../lib/api';
import { PublicShell, ContactFields, contactError, emptyContact, inputCls, useLang, useVisit, utmFromSession } from './PublicShell';

export default function RateAlert() {
  const [lang, setLang] = useLang();
  const es = lang === 'es';
  useVisit('alerta-tasa');
  const [v, setV] = useState(emptyContact);
  const [x, setX] = useState({ current_rate: '', target_rate: '', balance: '', state: 'FL' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const from = new URLSearchParams(location.search).get('from') || undefined;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = contactError(lang, v); if (problem) { setErr(problem); return; }
    if (!x.current_rate) { setErr(es ? 'Escribe tu tasa actual (aprox.).' : 'Enter your current rate (approx.).'); return; }
    setBusy(true); setErr('');
    try {
      const r = await api.post('/api/public/rate-alert', { ...utmFromSession(), ...v, ...x, balance: x.balance.replace(/[^\d.]/g, ''), lang, from });
      if (r.ref) try { sessionStorage.setItem('tvl-ref', JSON.stringify({ ref: r.ref, name: v.name, email: v.email, phone: v.phone })); } catch { /* ignore */ }
      if (from) api.post('/api/public/web-event', { page: from, type: 'alert' }).catch(() => {});
      setDone(true);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  const benefits = es
    ? ['Vigilamos las tasas por ti, sin costo.', 'Te avisamos cuando bajen lo suficiente para que ahorres de verdad.', 'Calculamos tu ahorro mensual con tu saldo real.', 'Sin consultas de crédito ni compromiso.']
    : ['We watch rates for you, at no cost.', 'We let you know when they drop enough to really save.', 'We estimate your monthly savings with your real balance.', 'No credit pull, no obligation.'];
  return (
    <PublicShell lang={lang} setLang={setLang} badge={<><BellRing className="size-4" />{es ? 'Alerta de tasa' : 'Rate alert'}</>}
      title={es ? '¿Pagas una tasa alta? Te avisamos cuando te convenga refinanciar' : 'Paying a high rate? We tell you when refinancing pays off'}
      sub={es ? 'Déjanos tu tasa actual y la que te gustaría tener. Nosotros vigilamos el mercado.' : 'Tell us your current rate and the one you want. We watch the market.'}
      aside={<div className="rounded-2xl bg-white p-6 shadow-lg ring-1 ring-stone-200">
        <p className="mb-3 flex items-center gap-2 text-sm font-bold tracking-wide text-gold-700 uppercase"><TrendingDown className="size-4" />{es ? 'Cómo funciona' : 'How it works'}</p>
        <ul className="space-y-2.5">{benefits.map((b) => <li key={b} className="flex gap-2 text-[15px] text-stone-700"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-gold-600" />{b}</li>)}</ul>
      </div>}>
      {done ? (
        <div className="py-8 text-center">
          <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-gold-100 text-gold-700"><BellRing className="size-7" /></div>
          <h2 className="text-2xl font-extrabold">{es ? '¡Tu alerta está activa!' : 'Your alert is on!'}</h2>
          <p className="mx-auto mt-2 max-w-md text-stone-600">{es ? 'Te avisaremos cuando la tasa llegue a tu objetivo. ¿Quieres revisar tus números ya?' : 'We will let you know when rates reach your target. Want to review your numbers now?'}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a href="/agendar?from=alerta-tasa" className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-gold px-6 font-bold text-ink-950"><CalendarDays className="size-4" />{es ? 'Agendar revisión gratis' : 'Book a free review'}</a>
            <a href="/web" className="inline-flex h-12 items-center gap-2 rounded-xl bg-ink-950 px-6 font-semibold text-white"><ArrowLeft className="size-4" />{es ? 'Volver a la página' : 'Back to the website'}</a>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <h2 className="mb-5 text-xl font-extrabold">{es ? 'Activa tu alerta gratis' : 'Turn on your free alert'}</h2>
          <ContactFields lang={lang} v={v} set={setV} err={err} busy={busy} cta={es ? 'Activar mi alerta' : 'Turn on my alert'} icon={<BellRing className="size-4" />}>
            <label><span className="mb-1.5 block text-sm font-semibold">{es ? 'Tu tasa actual (%)' : 'Your current rate (%)'}</span><input className={inputCls} inputMode="decimal" placeholder="7.25" value={x.current_rate} onChange={(e) => setX({ ...x, current_rate: e.target.value.replace(/[^\d.]/g, '') })} /></label>
            <label><span className="mb-1.5 block text-sm font-semibold">{es ? 'Tasa que te gustaría (%)' : 'Target rate (%)'}</span><input className={inputCls} inputMode="decimal" placeholder="6.25" value={x.target_rate} onChange={(e) => setX({ ...x, target_rate: e.target.value.replace(/[^\d.]/g, '') })} /></label>
            <label><span className="mb-1.5 block text-sm font-semibold">{es ? 'Saldo aproximado del préstamo' : 'Approximate loan balance'}</span><input className={inputCls} inputMode="numeric" placeholder="$300,000" value={x.balance} onChange={(e) => setX({ ...x, balance: e.target.value })} /></label>
            <label><span className="mb-1.5 block text-sm font-semibold">{es ? 'Estado' : 'State'}</span><input className={inputCls} maxLength={2} value={x.state} onChange={(e) => setX({ ...x, state: e.target.value.toUpperCase() })} /></label>
          </ContactFields>
        </form>
      )}
    </PublicShell>
  );
}
