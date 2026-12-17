import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { CheckCircle2, Gift, Star } from 'lucide-react';
import { api } from '../lib/api';
import { PublicShell, useLang } from './PublicShell';
import { useBrand, brandLine } from '../lib/brand';

export default function Nps() {
  const brand = useBrand();
  const { ref = '' } = useParams();
  const [lang, setLang] = useLang();
  const es = lang === 'es';
  const { data, error } = useQuery({ queryKey: ['nps', ref], retry: false, queryFn: () => api.get<{ first_name: string; lang: string; company: string; answered: boolean }>(`/api/public/nps/${ref}`) });
  useEffect(() => { if (data?.lang === 'en' || data?.lang === 'es') setLang(data.lang as 'es' | 'en'); }, [data?.lang]); // eslint-disable-line
  const [score, setScore] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState<{ promoter: boolean; review_url?: string; referral_url?: string } | null>(null);
  async function submit() {
    if (score === null) { setErr(es ? 'Elige un número del 0 al 10' : 'Pick a number from 0 to 10'); return; }
    setBusy(true); setErr('');
    try { setDone(await api.post(`/api/public/nps/${ref}`, { score, comment })); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  const company = data?.company || brand.company;
  return (
    <PublicShell lang={lang} setLang={setLang} badge={<><Star className="size-4" />{es ? 'Tu opinión' : 'Your feedback'}</>}
      title={error ? (es ? 'Este enlace no es válido' : 'This link is not valid') : es ? `${data?.first_name ? data.first_name + ', ¿' : '¿'}cómo te fue con nosotros?` : `${data?.first_name ? data.first_name + ', how' : 'How'} was your experience?`}
      sub={es ? 'Toma 20 segundos y nos ayuda a mejorar.' : 'It takes 20 seconds and helps us improve.'}>
      {error ? <p className="text-stone-600">{es ? 'Si necesitas ayuda, escríbenos o llámanos.' : 'If you need help, write or call us.'}</p>
        : done ? (
          <div className="py-6 text-center">
            <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-gold-100 text-gold-700"><CheckCircle2 className="size-7" /></div>
            <h2 className="text-2xl font-extrabold">{es ? '¡Gracias por tu respuesta!' : 'Thank you for your answer!'}</h2>
            {done.promoter ? <>
              <p className="mx-auto mt-2 max-w-md text-stone-600">{es ? 'Nos alegra muchísimo. ¿Nos ayudas con 1 minuto más? Tu reseña ayuda a otras familias a confiar en el proceso.' : 'That means a lot. Could you spare one more minute? Your review helps other families trust the process.'}</p>
              <div className="mt-6 flex flex-col items-center gap-3">
                {done.review_url && <a href={done.review_url} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-gold px-6 font-bold text-ink-950"><Star className="size-4" />{es ? 'Dejar mi reseña en Google' : 'Leave a Google review'}</a>}
                {done.referral_url && <div className="w-full max-w-md rounded-xl bg-white p-4 text-left ring-1 ring-stone-200">
                  <div className="flex items-center gap-2 font-bold"><Gift className="size-4 text-gold-700" />{es ? '¿Conoces a alguien que quiera comprar o refinanciar?' : 'Know someone who wants to buy or refinance?'}</div>
                  <p className="mt-1 text-sm text-stone-600">{es ? 'Comparte tu enlace personal:' : 'Share your personal link:'}</p>
                  <input readOnly value={done.referral_url} onFocus={(e) => e.target.select()} className="mt-2 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
                </div>}
              </div>
            </> : <p className="mx-auto mt-2 max-w-md text-stone-600">{es ? `Leímos tu comentario. Alguien de ${company} te va a contactar.` : `We read your feedback. Someone from ${company} will reach out.`}</p>}
          </div>
        ) : !data ? null : (
          <div>
            {data.answered && <p className="mb-4 rounded-lg bg-gold-50 px-3 py-2 text-sm text-gold-900">{es ? 'Ya respondiste esta encuesta. Si quieres, puedes cambiar tu respuesta.' : 'You already answered. You can update your answer if you want.'}</p>}
            <h2 className="mb-3 text-lg font-extrabold">{es ? `Del 0 al 10, ¿qué tan probable es que recomiendes a ${company} a un familiar o amigo?` : `From 0 to 10, how likely are you to recommend ${company} to a friend or family member?`}</h2>
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-11">
              {Array.from({ length: 11 }, (_, n) => (
                <button key={n} type="button" onClick={() => setScore(n)} aria-pressed={score === n}
                  className={clsx('h-12 rounded-xl border-2 text-lg font-bold transition', score === n ? (n >= 9 ? 'border-emerald-600 bg-emerald-600 text-white' : n >= 7 ? 'border-gold-500 bg-gold-400 text-ink-950' : 'border-red-500 bg-red-500 text-white') : 'border-stone-200 bg-white hover:border-stone-400')}>{n}</button>))}
            </div>
            <div className="mt-1 flex justify-between text-xs text-stone-500"><span>{es ? 'Nada probable' : 'Not likely'}</span><span>{es ? 'Muy probable' : 'Very likely'}</span></div>
            <label className="mt-5 block text-sm font-semibold">{es ? '¿Algo que quieras contarnos? (opcional)' : 'Anything you would like to tell us? (optional)'}</label>
            <textarea rows={4} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 outline-none focus:border-gold-500" />
            {err && <p className="mt-2 text-sm font-medium text-red-600">{err}</p>}
            <button onClick={submit} disabled={busy} className="mt-4 h-12 w-full rounded-xl bg-brand-navy font-bold text-white disabled:opacity-60 sm:w-auto sm:px-8">{busy ? '…' : es ? 'Enviar' : 'Send'}</button>
          </div>
        )}
    </PublicShell>
  );
}
