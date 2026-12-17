import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Gift, Home, RefreshCw, TrendingUp, CalendarDays, CheckCircle2 } from 'lucide-react';
import clsx from 'clsx';
import { api } from '../lib/api';
import { PublicShell, ContactFields, contactError, emptyContact, useLang, useVisit } from './PublicShell';
import { useBrand, brandLine } from '../lib/brand';

const GOALS = [
  { v: 'comprar', icon: Home, es: 'Comprar casa', en: 'Buy a home' },
  { v: 'refinanciar', icon: RefreshCw, es: 'Refinanciar', en: 'Refinance' },
  { v: 'invertir', icon: TrendingUp, es: 'Invertir', en: 'Invest' },
];

export default function Referral() {
  const brand = useBrand();
  const { code = '' } = useParams();
  const [lang, setLang] = useLang();
  const es = lang === 'es';
  useVisit('referido');
  const { data, error } = useQuery({ queryKey: ['ref', code], queryFn: () => api.get<{ referrer: string }>(`/api/public/ref/${code}`), retry: false });
  const [v, setV] = useState(emptyContact);
  const [goal, setGoal] = useState('comprar');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = contactError(lang, v); if (problem) { setErr(problem); return; }
    setBusy(true); setErr('');
    try {
      const r = await api.post(`/api/public/ref/${code}`, { ...v, goal, lang });
      if (r.ref) try { sessionStorage.setItem('tvl-ref', JSON.stringify({ ref: r.ref, name: v.name, email: v.email, phone: v.phone })); } catch { /* ignore */ }
      setDone(true);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  const who = data?.referrer || (es ? 'Un amigo' : 'A friend');
  return (
    <PublicShell lang={lang} setLang={setLang} badge={<><Gift className="size-4" />{es ? 'Invitación especial' : 'Special invitation'}</>}
      title={error ? (es ? 'Hola 👋' : 'Hi 👋') : es ? `${who} te recomendó con ${brand.company}` : `${who} recommended ${brand.company} to you`}
      sub={es ? 'Asesoría gratis y sin compromiso para comprar, refinanciar o invertir en bienes raíces.' : 'Free, no-obligation guidance to buy, refinance or invest in real estate.'}>
      {done ? (
        <div className="py-8 text-center">
          <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-gold-100 text-gold-700"><CheckCircle2 className="size-7" /></div>
          <h2 className="text-2xl font-extrabold">{es ? '¡Gracias! Te contactamos muy pronto' : 'Thank you! We will reach out shortly'}</h2>
          <p className="mx-auto mt-2 max-w-md text-stone-600">{es ? 'Si prefieres, escoge ya el día y la hora de tu llamada.' : 'If you prefer, pick the day and time for your call now.'}</p>
          <a href="/agendar?from=referido" className="mt-6 inline-flex h-12 items-center gap-2 rounded-xl bg-brand-gold px-6 font-bold text-ink-950"><CalendarDays className="size-4" />{es ? 'Agendar mi llamada' : 'Book my call'}</a>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <h2 className="mb-4 text-xl font-extrabold">{es ? '¿Qué te gustaría lograr?' : 'What would you like to do?'}</h2>
          <div className="mb-6 grid grid-cols-3 gap-3">
            {GOALS.map((g) => (
              <button type="button" key={g.v} onClick={() => setGoal(g.v)} aria-pressed={goal === g.v}
                className={clsx('flex flex-col items-center gap-2 rounded-xl border-2 p-4 text-sm font-bold transition', goal === g.v ? 'border-gold-500 bg-gold-50' : 'border-stone-200 hover:border-stone-300')}>
                <g.icon className="size-6 text-gold-700" />{g[lang]}
              </button>
            ))}
          </div>
          <ContactFields lang={lang} v={v} set={setV} err={err} busy={busy} cta={es ? 'Quiero mi asesoría gratis' : 'I want my free consultation'} icon={<Gift className="size-4" />} />
        </form>
      )}
    </PublicShell>
  );
}
