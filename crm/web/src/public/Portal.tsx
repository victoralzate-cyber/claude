import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { Send, Check, Upload, Phone, Mail, ShieldCheck, Loader2, FileCheck2, Clock, AlertCircle, Home, MessageCircle, PenLine, X, Gift, Copy } from 'lucide-react';
import { SignaturePad } from '../components/SignaturePad';
import { Linkify } from '../components/Conversation';
import { api } from '../lib/api';
import { money, fdate, formatPhone, waLink } from '../lib/format';
import { Logo } from '../components/Brand';
import { PageLoader } from '../components/ui';

const T = {
  es: { hi: 'Hola', status: 'Estado de tu préstamo', docs: 'Documentos que necesitamos', docsDone: '¡Tenemos todo lo necesario! Te avisaremos si hace falta algo más.', upload: 'Subir', uploading: 'Subiendo…', received: 'Recibido', approved: 'Aprobado', review: 'En revisión', needed: 'Pendiente', rejected: 'Necesitamos otro', secure: 'Tus archivos se envían cifrados y solo tu equipo de préstamo puede verlos.', team: 'Tu equipo', loan: 'Préstamo', amount: 'Monto', closing: 'Cierre estimado', property: 'Propiedad', done: 'archivo(s) enviado(s). ¡Gracias!', tip: 'Puedes tomar una foto con tu teléfono o subir un PDF.', other: 'Enviar otro documento', closed: '¡Felicidades! Tu préstamo está cerrado. 🏡', invalid: 'Este enlace no es válido o expiró. Contacta a tu Loan Officer.', sign: 'Documentos para firmar', signBtn: 'Revisar y firmar', signed: 'Firmado', signTitle: 'Firma electrónica', fullName: 'Tu nombre completo', consent: 'Acepto firmar este documento electrónicamente y que mi firma electrónica tiene la misma validez que mi firma escrita.', submitSign: 'Firmar documento', clear: 'Borrar', hint: 'Firma aquí con tu dedo o el mouse', signedOk: '¡Documento firmado! Gracias.', chat: 'Mensajes con tu equipo', chatPh: 'Escribe tu pregunta o mensaje…', send: 'Enviar', chatEmpty: '¿Tienes una pregunta? Escríbenos aquí y te respondemos pronto.', you: 'Tú' },
  en: { hi: 'Hi', status: 'Your loan status', docs: 'Documents we need', docsDone: 'We have everything we need! We will let you know if anything else comes up.', upload: 'Upload', uploading: 'Uploading…', received: 'Received', approved: 'Approved', review: 'In review', needed: 'Needed', rejected: 'Need a new one', secure: 'Your files are encrypted and only your loan team can see them.', team: 'Your team', loan: 'Loan', amount: 'Amount', closing: 'Estimated closing', property: 'Property', done: 'file(s) sent. Thank you!', tip: 'You can take a photo with your phone or upload a PDF.', other: 'Send another document', closed: 'Congratulations! Your loan has closed. 🏡', invalid: 'This link is invalid or expired. Please contact your Loan Officer.', sign: 'Documents to sign', signBtn: 'Review & sign', signed: 'Signed', signTitle: 'Electronic signature', fullName: 'Your full legal name', consent: 'I agree to sign this document electronically and that my electronic signature is as valid as my handwritten signature.', submitSign: 'Sign document', clear: 'Clear', hint: 'Sign here with your finger or mouse', signedOk: 'Document signed! Thank you.', chat: 'Messages with your team', chatPh: 'Type your question or message…', send: 'Send', chatEmpty: 'Have a question? Write to us here and we will reply soon.', you: 'You' },
};

import { InstallButton, usePortalManifest } from '../lib/install';

export default function Portal() {
  const { token } = useParams();
  usePortalManifest(`/p/${token}`);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['portal', token], queryFn: () => api.get(`/api/portal/${token}`), retry: false, refetchInterval: 30_000 });
  const [lang, setLang] = useState<'es' | 'en' | null>(null);
  const [busy, setBusy] = useState<number | 'other' | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [signing, setSigning] = useState<any>(null);

  if (isLoading) return <PageLoader />;
  const L = lang ?? (data?.borrower?.language === 'en' ? 'en' : 'es');
  const t = T[L];
  if (error || !data) return <div className="flex min-h-full items-center justify-center p-6"><div className="max-w-sm text-center"><AlertCircle className="mx-auto mb-3 size-8 text-stone-400" /><p className="text-stone-600">{t.invalid}</p></div></div>;
  const { loan, items, lo, realtor, company, milestones } = data;
  const pending = items.filter((i: any) => ['needed', 'rejected'].includes(i.status));
  const done = items.length - pending.length;

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const fd = new FormData();
    if (target) fd.append('item_id', String(target));
    [...files].forEach((f) => fd.append('file', f));
    setBusy(target ?? 'other'); setMsg(null);
    try { const r = await api.post(`/api/portal/${token}/upload`, fd); setMsg({ ok: true, text: `${r.count} ${t.done}` }); refetch(); }
    catch (e: any) { setMsg({ ok: false, text: e.message }); } finally { setBusy(null); }
  }
  const statusInfo = (s: string) => ({ needed: [Clock, 'text-stone-500 bg-stone-100'], rejected: [AlertCircle, 'text-red-700 bg-red-50'], received: [FileCheck2, 'text-sky-700 bg-sky-50'], review: [FileCheck2, 'text-violet-700 bg-violet-50'], approved: [Check, 'text-emerald-700 bg-emerald-50'] } as any)[s] ?? [Clock, 'text-stone-500 bg-stone-100'];

  return (
    <div className="min-h-full bg-canvas">
      <input ref={fileRef} type="file" multiple accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.csv" hidden onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
      <header className="relative overflow-hidden border-b-[3px] border-gold-500 bg-brand-navy text-white">
        <div className="relative mx-auto flex max-w-3xl items-center justify-center px-5 pt-7 pb-4">
          <Logo size="md" sub="Portal del cliente" />
          <div className="absolute top-5 right-5 flex rounded-lg bg-ink-800 p-0.5 text-xs">{(['es', 'en'] as const).map((k) => <button key={k} onClick={() => setLang(k)} className={clsx('rounded-md px-2.5 py-1 font-semibold uppercase', L === k ? 'bg-gold-400 text-ink-950' : 'text-stone-400')}>{k}</button>)}</div>
        </div>
        <div className="mx-auto max-w-3xl px-5 pt-4 pb-24 text-center">
          <p className="text-gold-300">{t.hi}, {data.borrower.first_name} 👋</p>
          <h1 className="mt-1 text-[32px] leading-tight font-extrabold">{loan.status === 'closed' ? t.closed : (L === 'en' ? loan.stage_en : loan.stage)}</h1>
          <p className="mt-2 text-sm text-stone-400">{t.loan} {loan.number} · {loan.program}</p>
          <InstallButton className="mx-auto mt-4" label={L === 'en' ? 'Install on my phone' : 'Instalar en mi celular'} dark />
        </div>
      </header>

      <main className="relative z-10 mx-auto -mt-16 max-w-3xl space-y-5 px-5 pb-12">
        <section className="rounded-2xl bg-white p-5 shadow-lg ring-1 ring-stone-200">
          <h2 className="mb-5 text-sm font-bold text-stone-500">{t.status}</h2>
          <ol className="relative">
            {milestones.map((m: any, i: number) => {
              const isDone = i < loan.milestone || loan.status === 'closed', cur = i === loan.milestone && loan.status !== 'closed';
              return (
                <li key={i} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < milestones.length - 1 && <span className={clsx('absolute top-7 left-[13px] h-[calc(100%-20px)] w-0.5', isDone ? 'bg-gold-400' : 'bg-stone-200')} />}
                  <span className={clsx('z-[1] flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold', isDone ? 'bg-gold-400 text-ink-950' : cur ? 'bg-ink-950 text-gold-300 ring-4 ring-gold-100' : 'bg-stone-100 text-stone-400')}>{isDone ? <Check className="size-4" /> : i + 1}</span>
                  <span className={clsx('pt-1 text-[15px]', cur ? 'font-bold text-ink-950' : isDone ? 'text-ink-900' : 'text-stone-400')}>{m[L]}</span>
                </li>
              );
            })}
          </ol>
        </section>

        {data.credit_plan && <CreditPathCard plan={data.credit_plan} lang={L} />}

        {data.signatures?.length > 0 && (
          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
            <h2 className="mb-3 text-lg font-bold">{t.sign}</h2>
            <ul className="space-y-2">
              {data.signatures.map((sg: any) => (
                <li key={sg.id} className={clsx('flex flex-wrap items-center gap-3 rounded-xl border p-3', sg.status === 'pending' ? 'border-gold-300 bg-gold-50/50' : 'border-transparent bg-stone-50')}>
                  <span className={clsx('flex size-9 shrink-0 items-center justify-center rounded-lg', sg.status === 'pending' ? 'bg-brand-gold text-ink-950' : 'bg-emerald-50 text-emerald-700')}>{sg.status === 'pending' ? <PenLine className="size-4" /> : <Check className="size-4" />}</span>
                  <div className="min-w-0 flex-1 basis-40"><div className="text-[15px] leading-snug font-medium">{sg.title}</div>{sg.status === 'signed' && <div className="text-xs text-stone-500">{t.signed} · {fdate(sg.signed_at)}</div>}</div>
                  {sg.status === 'pending' && <button onClick={() => setSigning(sg)} className="flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white hover:bg-ink-800 sm:w-auto"><PenLine className="size-4" />{t.signBtn}</button>}
                </li>
              ))}
            </ul>
          </section>
        )}
        {signing && <SignModal sg={signing} t={t} token={token!} onClose={() => setSigning(null)} onDone={() => { setSigning(null); setMsg({ ok: true, text: t.signedOk }); refetch(); }} />}

        {loan.status !== 'closed' && (
          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
            <div className="mb-1 flex items-baseline justify-between"><h2 className="text-lg font-bold">{t.docs}</h2><span className="text-sm text-stone-500 tabular">{done}/{items.length}</span></div>
            <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-gold-400" style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }} /></div>
            {msg && <p className={clsx('mb-3 rounded-lg px-3 py-2 text-sm', msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700')} role="status">{msg.text}</p>}
            {!pending.length && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{t.docsDone}</p>}
            <ul className="space-y-2">
              {items.map((it: any) => {
                const [Icon, cls] = statusInfo(it.status);
                const needs = ['needed', 'rejected'].includes(it.status);
                return (
                  <li key={it.id} className={clsx('flex items-center gap-3 rounded-xl border p-3', needs ? 'border-stone-200' : 'border-transparent bg-stone-50')}>
                    <span className={clsx('flex size-9 shrink-0 items-center justify-center rounded-lg', cls)}><Icon className="size-4" /></span>
                    <div className="min-w-0 flex-1"><div className={clsx('text-[15px] leading-snug', needs ? 'font-medium' : 'text-stone-500')}>{it.name}</div>{needs && it.description && <div className="mt-0.5 text-xs leading-snug text-stone-500">{it.description}</div>}<div className="text-xs text-stone-500">{(t as any)[it.status] ?? it.status}</div></div>
                    {needs && <button onClick={() => { setTarget(it.id); fileRef.current?.click(); }} disabled={busy !== null}
                      className="flex h-11 shrink-0 items-center gap-2 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white hover:bg-ink-800 disabled:opacity-50">
                      {busy === it.id ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}{busy === it.id ? t.uploading : t.upload}</button>}
                  </li>
                );
              })}
            </ul>
            <button onClick={() => { setTarget(null); fileRef.current?.click(); }} disabled={busy !== null} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-stone-300 text-sm font-medium text-stone-600 hover:border-gold-400 hover:bg-gold-50">
              {busy === 'other' ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}{t.other}
            </button>
            <p className="mt-3 text-xs text-stone-500">{t.tip}</p>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-stone-500"><ShieldCheck className="size-4 text-gold-600" />{t.secure}</p>
          </section>
        )}

        <PortalChat token={token!} t={t} messages={data.messages || []} onSent={refetch} />

        <section className="grid gap-5 sm:grid-cols-2">
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
            <h2 className="mb-3 text-sm font-bold text-stone-500">{t.loan}</h2>
            <dl className="space-y-2 text-sm">
              {loan.amount && <div className="flex justify-between"><dt className="text-stone-500">{t.amount}</dt><dd className="font-semibold tabular">{money(loan.amount)}</dd></div>}
              {loan.closing_date && <div className="flex justify-between"><dt className="text-stone-500">{t.closing}</dt><dd className="font-semibold">{fdate(loan.closing_date, { day: 'numeric', month: 'long' })}</dd></div>}
              {loan.property_address && <div className="flex justify-between gap-3"><dt className="text-stone-500">{t.property}</dt><dd className="flex items-center gap-1 text-right font-semibold"><Home className="size-3.5" />{loan.property_address}</dd></div>}
            </dl>
          </div>
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
            <h2 className="mb-3 text-sm font-bold text-stone-500">{t.team}</h2>
            {lo && <div><div className="font-semibold">{lo.name}</div><div className="text-xs text-stone-500">{lo.title || 'Loan Officer'}{lo.nmls ? ` · NMLS ${lo.nmls}` : ''}</div>
              <div className="mt-3 flex flex-wrap gap-2">
                {(lo.phone || company.phone) && <a href={`tel:${lo.phone || company.phone}`} className="flex h-10 items-center gap-1.5 rounded-lg bg-stone-100 px-3 text-sm font-medium"><Phone className="size-4" />{formatPhone(lo.phone || company.phone)}</a>}
                {waLink(lo.phone || company.phone) && <a href={waLink(lo.phone || company.phone)!} target="_blank" rel="noreferrer" className="flex h-10 items-center gap-1.5 rounded-lg bg-emerald-50 px-3 text-sm font-medium text-emerald-800"><MessageCircle className="size-4" />WhatsApp</a>}
                {(lo.email || company.email) && <a href={`mailto:${lo.email || company.email}`} className="flex h-10 items-center gap-1.5 rounded-lg bg-stone-100 px-3 text-sm font-medium"><Mail className="size-4" />Email</a>}
              </div></div>}
            {realtor && <div className="mt-4 border-t border-stone-100 pt-3 text-sm"><span className="text-stone-500">Realtor:</span> <span className="font-medium">{realtor.name}</span>{realtor.company && <span className="text-stone-500"> · {realtor.company}</span>}</div>}
            {realtor && <RealtorShareCard token={token!} name={realtor.name} initial={data.realtor_share} lang={L} />}
          </div>
        </section>
        {data.referral && <ReferCard token={token!} url={data.referral} reward={data.referral_reward} lang={L} />}
        <footer className="pt-4 text-center text-xs leading-relaxed text-stone-400">
          <p className="font-semibold text-stone-500">{company.name}{company.nmls ? ` · NMLS #${company.nmls}` : ''}</p>
          {company.disclaimer && <p className="mx-auto mt-1 max-w-xl">{company.disclaimer}</p>}
        </footer>
      </main>
    </div>
  );
}

function SignModal({ sg, t, token, onClose, onDone }: { sg: any; t: any; token: string; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState('');
  const [png, setPng] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function submit() {
    setBusy(true); setErr('');
    try { await api.post(`/api/portal/${token}/sign/${sg.id}`, { name, signature: png, consent }); onDone(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/60 p-0 sm:items-center sm:p-4" role="dialog" aria-modal>
      <div className="anim-fade flex max-h-[95vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white sm:rounded-2xl">
        <div className="flex items-center justify-between border-b-[3px] border-gold-500 bg-ink-950 px-5 py-4 text-white">
          <div><div className="text-xs font-semibold tracking-wider text-gold-300 uppercase">{t.signTitle}</div><div className="font-display text-lg font-bold">{sg.title}</div></div>
          <button onClick={onClose} className="rounded-lg p-2 text-indigo-100/70 hover:bg-white/10" aria-label="Cerrar"><X className="size-5" /></button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="max-h-56 overflow-y-auto rounded-xl bg-stone-50 p-4 text-[14px] leading-relaxed whitespace-pre-wrap text-ink-900 ring-1 ring-stone-200">{sg.body}</div>
          <label className="block"><span className="mb-1.5 block text-sm font-medium">{t.fullName}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="h-12 w-full rounded-xl border border-stone-300 px-4 text-[16px] outline-none focus:border-gold-500 focus:ring-3 focus:ring-gold-200/60" /></label>
          <SignaturePad onChange={setPng} clearLabel={t.clear} hint={t.hint} />
          <label className="flex items-start gap-3 text-sm text-stone-700"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-5 accent-gold-600" />{t.consent}</label>
          {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{err}</p>}
        </div>
        <div className="border-t border-stone-200 p-4">
          <button onClick={submit} disabled={!consent || !png || name.trim().length < 3 || busy} className="bg-brand-gold flex h-12 w-full items-center justify-center gap-2 rounded-xl font-semibold text-ink-950 disabled:opacity-40">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <PenLine className="size-4" />}{t.submitSign}</button>
        </div>
      </div>
    </div>
  );
}

function PortalChat({ token, t, messages, onSent }: { token: string; t: Record<string, string>; messages: { id: number; body: string; direction: 'in' | 'out'; created_at: string; author?: string }[]; onSent: () => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [messages.length]);
  async function send() {
    if (!text.trim() || busy) return;
    setBusy(true); setErr('');
    try { await api.post(`/api/portal/${token}/messages`, { body: text }); setText(''); onSent(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  const time = (s: string) => new Date(s.replace(' ', 'T') + 'Z').toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
      <h2 className="flex items-center gap-2 px-5 pt-5 pb-3 text-lg font-bold"><MessageCircle className="size-5 text-gold-600" />{t.chat}</h2>
      <div ref={box} className="max-h-[360px] space-y-2 overflow-y-auto bg-canvas/70 px-4 py-4">
        {!messages.length && <p className="py-4 text-center text-sm text-stone-500">{t.chatEmpty}</p>}
        {messages.map((m) => {
          const mine = m.direction === 'in';
          return (
            <div key={m.id} className={clsx('flex', mine ? 'justify-end' : 'justify-start')}>
              <div className={clsx('max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed shadow-sm', mine ? 'rounded-br-md bg-ink-950 text-white' : 'rounded-bl-md bg-white ring-1 ring-stone-200')}>
                <div className="break-words whitespace-pre-wrap"><Linkify text={m.body} /></div>
                <div className={clsx('mt-1 text-right text-[11px]', mine ? 'text-indigo-100/60' : 'text-stone-400')}>{mine ? t.you : m.author?.split(' ')[0]} · {time(m.created_at)}</div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-end gap-2 border-t border-stone-200 p-3">
        <textarea rows={2} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder={t.chatPh}
          className="min-h-[48px] flex-1 resize-none rounded-xl border border-stone-300 px-3.5 py-2.5 text-[16px] outline-none focus:border-gold-500 focus:ring-3 focus:ring-gold-200/60" />
        <button onClick={send} disabled={!text.trim() || busy} className="flex h-12 items-center gap-2 rounded-xl bg-brand-gold px-4 font-bold text-ink-950 disabled:opacity-50">{busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}<span className="hidden sm:inline">{t.send}</span></button>
      </div>
      {err && <p className="px-4 pb-3 text-sm text-red-600">{err}</p>}
    </section>
  );
}

/** Clients recommend friends: share their personal link, or leave the friend's details for a personal call
 *  (the friend has not consented yet, so nothing automated is sent to them). */
function CreditPathCard({ plan, lang }: { plan: any; lang: 'es' | 'en' }) {
  const es = lang === 'es';
  const start = plan.start ?? 0, cur = plan.current ?? start, goal = plan.goal || 0;
  const pctDone = goal > start ? Math.max(0, Math.min(100, ((cur - start) / (goal - start)) * 100)) : (cur >= goal ? 100 : 0);
  const ready = plan.status === 'ready' || (goal && cur >= goal);
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
      <h2 className="text-lg font-bold">{es ? 'Tu ruta de crédito' : 'Your credit path'}</h2>
      <p className="mt-1 text-sm text-stone-500">{ready ? (es ? '¡Llegaste a la meta! Tu Loan Officer te contactará para el siguiente paso.' : 'You reached the goal! Your Loan Officer will contact you for the next step.')
        : (es ? `Meta: ${goal} puntos en unos ${plan.months} meses. Revisamos tu avance cada 30 días.` : `Goal: ${goal} points in about ${plan.months} months. We review your progress every 30 days.`)}</p>
      <div className="mt-4 flex items-end justify-between text-sm"><span className="text-stone-500">{es ? 'Inicio' : 'Start'} <b className="text-ink-950 tabular">{plan.start ?? '—'}</b></span>
        <span className="text-2xl font-bold tabular text-ink-950">{plan.current ?? '—'}</span><span className="text-stone-500">{es ? 'Meta' : 'Goal'} <b className="text-ink-950 tabular">{goal}</b></span></div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100"><div className={clsx('h-full rounded-full', ready ? 'bg-emerald-500' : 'bg-gold-400')} style={{ width: `${pctDone}%` }} /></div>
      {plan.savings_goal > 0 && <p className="mt-3 text-sm text-stone-600">{es ? 'Meta de ahorro: ' : 'Savings goal: '}<b>{money(plan.savings_goal)}</b></p>}
      <ul className="mt-4 space-y-2">
        {(plan.steps || []).map((st: any, i: number) => (
          <li key={i} className="flex gap-3 text-[15px] leading-snug"><span className={clsx('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold', st.done ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-100 text-stone-500')}>{st.done ? '✓' : i + 1}</span>
            <span className={st.done ? 'text-stone-400 line-through' : ''}>{st.text}</span></li>
        ))}
      </ul>
      {plan.next_check && !ready && <p className="mt-4 text-xs text-stone-500">{es ? 'Próxima revisión: ' : 'Next review: '}{fdate(plan.next_check, { day: 'numeric', month: 'long' })}</p>}
      <p className="mt-2 text-xs text-stone-400">{es ? 'Guía educativa. No es una promesa de aprobación.' : 'Educational guide. Not a promise of approval.'}</p>
    </section>
  );
}

function ReferCard({ token, url, reward, lang }: { token: string; url: string; reward?: string; lang: 'es' | 'en' }) {
  const es = lang === 'es';
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', phone: '', email: '', note: '' });
  const [state, setState] = useState<'idle' | 'busy' | 'ok' | string>('idle');
  const [copied, setCopied] = useState(false);
  const share = es ? `Te recomiendo a mi Loan Officer, me ayudó muchísimo con mi préstamo. Aquí puedes pedir tu asesoría gratis: ${url}` : `I recommend my Loan Officer, they helped me a lot with my loan. Get your free consultation here: ${url}`;
  async function send(e: React.FormEvent) {
    e.preventDefault(); setState('busy');
    try { await api.post(`/api/portal/${token}/referral`, f); setState('ok'); setF({ name: '', phone: '', email: '', note: '' }); }
    catch (err: any) { setState(err.message); }
  }
  const inp = 'h-11 w-full rounded-lg border border-stone-300 px-3 text-[15px] outline-none focus:border-gold-500';
  return (
    <section className="rounded-2xl bg-brand-navy p-5 text-white shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-bold"><Gift className="size-5 text-gold-300" />{es ? '¿Conoces a alguien que quiera comprar o refinanciar?' : 'Know someone who wants to buy or refinance?'}</h2>
      <p className="mt-1 text-sm text-stone-300">{es ? 'Compártele tu link personal. Lo atendemos con el mismo cuidado que a ti.' : 'Share your personal link. We will take care of them like we did with you.'}{reward ? ` ${reward}` : ''}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noreferrer" className="flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-sm font-semibold"><MessageCircle className="size-4" />WhatsApp</a>
        <a href={`sms:?&body=${encodeURIComponent(share)}`} className="flex h-10 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-sm font-semibold">SMS</a>
        <button onClick={() => { navigator.clipboard?.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className="flex h-10 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-sm font-semibold"><Copy className="size-4" />{copied ? (es ? '¡Copiado!' : 'Copied!') : (es ? 'Copiar link' : 'Copy link')}</button>
        <button onClick={() => setOpen(!open)} className="flex h-10 items-center gap-1.5 rounded-lg bg-brand-gold px-3 text-sm font-bold text-ink-950">{es ? 'Que me llamen a mi amigo' : 'Have them call my friend'}</button>
      </div>
      {open && (state === 'ok'
        ? <p className="mt-4 rounded-lg bg-white/10 p-3 text-sm">✅ {es ? '¡Gracias! Lo llamaremos personalmente. Avísale que lo vamos a contactar.' : 'Thank you! We will call them personally. Let them know we will reach out.'}</p>
        : <form onSubmit={send} className="mt-4 grid gap-3 rounded-xl bg-white p-4 text-ink-950 sm:grid-cols-2">
          <input className={inp} placeholder={es ? 'Nombre de tu amigo(a)' : "Friend's name"} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input className={inp} type="tel" placeholder={es ? 'Teléfono' : 'Phone'} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          <input className={inp} type="email" placeholder={es ? 'Correo (opcional)' : 'Email (optional)'} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          <input className={inp} placeholder={es ? '¿Qué necesita? (opcional)' : 'What do they need? (optional)'} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          <p className="text-xs text-stone-500 sm:col-span-2">{es ? 'Confirma que tu amigo(a) está de acuerdo en recibir una llamada. Solo lo contactará tu Loan Officer, sin mensajes automáticos.' : 'Please confirm your friend is OK with a call. Only your Loan Officer will contact them, with no automated messages.'}</p>
          {state !== 'idle' && state !== 'busy' && <p className="text-sm text-red-600 sm:col-span-2">{state}</p>}
          <button disabled={state === 'busy'} className="h-11 rounded-lg bg-ink-950 font-semibold text-white sm:col-span-2">{state === 'busy' ? '…' : es ? 'Enviar referido' : 'Send referral'}</button>
        </form>)}
    </section>
  );
}

/** The client chooses whether their Realtor can follow the loan's progress (stage and dates only). */
function RealtorShareCard({ token, name, initial, lang }: { token: string; name: string; initial: boolean | null | undefined; lang: 'es' | 'en' }) {
  const [v, setV] = useState<boolean | null | undefined>(initial);
  const [busy, setBusy] = useState(false);
  const en = lang === 'en';
  async function set(allow: boolean) {
    setBusy(true);
    try { const r = await api.post(`/api/portal/${token}/share-realtor`, { allow }); setV(r.realtor_share); } finally { setBusy(false); }
  }
  return (
    <div className="mt-3 rounded-xl bg-stone-50 p-3 text-sm">
      <p className="font-medium text-ink-950">{en ? `Can ${name} follow your loan's progress?` : `¿${name} puede ver el avance de tu préstamo?`}</p>
      <p className="mt-0.5 text-xs text-stone-500">{en ? 'Only the stage and key dates, never your income, credit or documents. You can change this anytime.' : 'Solo la etapa y las fechas clave, nunca tus ingresos, crédito ni documentos. Puedes cambiarlo cuando quieras.'}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button disabled={busy} onClick={() => set(true)} className={clsx('h-9 rounded-lg px-3 text-sm font-semibold', v === true ? 'bg-emerald-600 text-white' : 'bg-white ring-1 ring-stone-200')}>{v === true && <Check className="mr-1 inline size-4" />}{en ? 'Yes, I authorize' : 'Sí, lo autorizo'}</button>
        <button disabled={busy} onClick={() => set(false)} className={clsx('h-9 rounded-lg px-3 text-sm font-semibold', v === false ? 'bg-ink-950 text-white' : 'bg-white ring-1 ring-stone-200')}>{en ? 'No' : 'No'}</button>
      </div>
    </div>
  );
}
