import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { AlertTriangle, AlarmClock, Check, CheckCheck, Copy, ExternalLink, FileUp, Globe, Mail, MessageCircle, MessageSquare, Phone, Plus, Send, Smartphone, Sparkles, X, Zap } from 'lucide-react';
import { api } from '../lib/api';
import { useMeta, stageName } from '../lib/session';
import { fdate, formatPhone, waLink } from '../lib/format';
import { Avatar, Badge, Button, Field, Input, Modal, Spinner, copyText, useToast } from './ui';
import type { Template } from '../lib/types';
import { useAi, AiInboxToggle } from './ai';
import { TvreBotToggle } from './TvreBot';

export type Channel = 'portal' | 'whatsapp' | 'whatsapp_link' | 'sms' | 'email' | 'messenger' | 'instagram';
type Msg = { id: number | string; channel: Channel; subject?: string; body: string; status: string; error?: string; direction: 'in' | 'out'; sender?: string; created_at: string; author?: string };
type Conv = {
  loan: { id: number; number: string; stage: string; status: string; program: string; portal_token: string };
  borrower: { id: number; first_name: string; last_name: string; entity_name?: string; phone?: string; email?: string; language?: string };
  messages: Msg[]; pendingItems: { id: number; name: string; status: string }[]; markedRead: number; socials: { platform: 'messenger' | 'instagram'; name?: string; username?: string; last_in_at?: string }[];
};

export function MessengerIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden><path d="M12 2.5C6.7 2.5 2.5 6.4 2.5 11.4c0 2.8 1.3 5.2 3.5 6.8v3.3l3.2-1.8c.9.2 1.8.4 2.8.4 5.3 0 9.5-3.9 9.5-8.9S17.3 2.5 12 2.5Z" /><path d="m7 13.5 3.2-3.4 2.3 2.2 4-3.3-3.2 3.4-2.3-2.2-4 3.3Z" fill="currentColor" stroke="none" /></svg>;
}
export function InstagramIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></svg>;
}
export const CH: Record<Channel, { label: string; icon: React.ComponentType<{ className?: string }>; cls: string }> = {
  portal: { label: 'Portal', icon: Globe, cls: 'text-indigo-600' },
  whatsapp: { label: 'WhatsApp', icon: MessageCircle, cls: 'text-emerald-600' },
  whatsapp_link: { label: 'WhatsApp (app)', icon: MessageCircle, cls: 'text-emerald-600' },
  sms: { label: 'SMS', icon: Smartphone, cls: 'text-sky-600' },
  email: { label: 'Email', icon: Mail, cls: 'text-amber-700' },
  messenger: { label: 'Facebook Messenger', icon: MessengerIcon, cls: 'text-blue-600' },
  instagram: { label: 'Instagram', icon: InstagramIcon, cls: 'text-pink-600' },
};
const URL_RE = /(https?:\/\/[^\s]+)/g;
export function Linkify({ text, className }: { text: string; className?: string }) {
  return <>{text.split(URL_RE).map((part, i) => (i % 2 ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" className={className ?? 'underline underline-offset-2 break-all'}>{part}</a> : part))}</>;
}
const toDate = (s: string) => new Date(s.replace(' ', 'T') + (s.includes('Z') ? '' : 'Z'));
const hhmm = (s: string) => toDate(s).toLocaleTimeString('es-US', { hour: 'numeric', minute: '2-digit' });
const dayKey = (s: string) => toDate(s).toLocaleDateString('en-CA');
const dayLabel = (s: string) => {
  const k = dayKey(s); const today = new Date().toLocaleDateString('en-CA');
  const y = new Date(Date.now() - 864e5).toLocaleDateString('en-CA');
  return k === today ? 'Hoy' : k === y ? 'Ayer' : fdate(k, { weekday: 'long', day: 'numeric', month: 'long' });
};

const pad2 = (n: number) => String(n).padStart(2, '0');
const toLocalInput = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
function quickTimes(): [string, Date][] {
  const at = (days: number, h: number) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, 0, 0, 0); return d; };
  const monday = at(((8 - new Date().getDay()) % 7) || 7, 9);
  return [['En 1 hora', new Date(Date.now() + 3600e3)], ['Hoy 6 pm', at(0, 18)], ['Mañana 9 am', at(1, 9)], ['Lunes 9 am', monday]].filter(([, d]) => (d as Date).getTime() > Date.now() + 60e3) as [string, Date][];
}

const DOCS_ES = 'Hola {nombre} 👋 Para avanzar con tu préstamo necesitamos estos documentos:\n\n{lista}\n\nPuedes subirlos de forma segura (cifrados) desde tu celular aquí: {portal}\n\nCualquier duda me escribes por aquí. — {lo_nombre}';
const DOCS_EN = 'Hi {nombre} 👋 To move your loan forward we need these documents:\n\n{lista}\n\nYou can upload them securely (encrypted) from your phone here: {portal}\n\nAny questions, just reply here. — {lo_nombre}';

export function ConversationPanel({ loanId, showLoanLink = false, className }: { loanId: number; showLoanLink?: boolean; className?: string }) {
  const meta = useMeta();
  const qc = useQueryClient();
  const toast = useToast();
  const { data, refetch } = useQuery<Conv>({ queryKey: ['conversation', loanId], queryFn: () => api.get(`/api/loans/${loanId}/conversation`), refetchInterval: 10_000 });
  const { data: templates } = useQuery<Template[]>({ queryKey: ['templates'], queryFn: () => api.get('/api/templates') });
  const [channel, setChannel] = useState<Channel | null>(null);
  const [body, setBody] = useState('');
  const [subject, setSubject] = useState('');
  const [busy, setBusy] = useState(false);
  const [quick, setQuick] = useState(false);
  const [docs, setDocs] = useState(false);
  const [slash, setSlash] = useState<{ q: string; start: number; i: number } | null>(null);
  const [sched, setSched] = useState<string | null>(null);
  const { data: scheduled, refetch: refetchSched } = useQuery<{ id: number; channel: Channel; body: string; send_at: string; status: string; error?: string; author?: string }[]>({ queryKey: ['scheduled', loanId], queryFn: () => api.get(`/api/loans/${loanId}/scheduled`), refetchInterval: 30_000 });
  const ai = useAi();
  const [suggesting, setSuggesting] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { if (data?.markedRead) { qc.invalidateQueries({ queryKey: ['inbox'] }); qc.invalidateQueries({ queryKey: ['inbox-count'] }); } }, [data?.markedRead, qc]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [data?.messages.length, loanId]);
  useEffect(() => { setChannel(null); setBody(''); setSubject(''); }, [loanId]);

  const b = data?.borrower;
  const avail = useMemo(() => {
    const c = meta?.channels;
    const r: Record<Channel, string | null> = {
      portal: null,
      whatsapp: !c?.whatsapp ? 'WhatsApp automático no configurado (Twilio)' : !b?.phone ? 'El cliente no tiene teléfono' : null,
      whatsapp_link: !b?.phone ? 'El cliente no tiene teléfono' : null,
      sms: !c?.sms ? 'SMS no configurado (Twilio)' : !b?.phone ? 'El cliente no tiene teléfono' : null,
      email: !c?.email ? 'Email no configurado (SMTP)' : !b?.email ? 'El cliente no tiene email' : null,
      messenger: !c?.messenger ? 'Messenger no configurado (Meta)' : !data?.socials?.some((x) => x.platform === 'messenger') ? 'No ha escrito por Messenger' : null,
      instagram: !c?.instagram ? 'Instagram no configurado (Meta)' : !data?.socials?.some((x) => x.platform === 'instagram') ? 'No ha escrito por Instagram' : null,
    };
    return r;
  }, [meta, b, data?.socials]);
  const socialCh = (data?.socials || []).map((x) => x.platform as Channel).filter((x, i, a) => a.indexOf(x) === i);
  const order: Channel[] = [...socialCh, ...(meta?.channels.whatsapp ? ['portal', 'whatsapp', 'whatsapp_link', 'sms', 'email'] as Channel[] : ['portal', 'whatsapp_link', 'sms', 'email'] as Channel[])];
  const lastIn = data?.messages.filter((m) => m.direction === 'in').at(-1)?.channel;
  const fallback: Channel = lastIn && !avail[lastIn] ? lastIn : lastIn === 'whatsapp' && !avail.whatsapp_link ? 'whatsapp_link' : 'portal';
  const ch: Channel = channel ?? fallback;

  if (!data || !meta) return <div className={clsx('flex items-center justify-center', className)}><Spinner className="size-7" /></div>;
  const name = b!.entity_name || `${b!.first_name} ${b!.last_name}`.trim();

  async function render(text: string) { return (await api.post(`/api/loans/${loanId}/render`, { subject: '', body: text })).body as string; }
  async function useTemplate(t: Template) {
    setQuick(false);
    const r = await api.post(`/api/loans/${loanId}/render`, { subject: t.subject || '', body: t.body });
    setBody((x) => (x.trim() ? x.trimEnd() + '\n\n' : '') + r.body);
    if (r.subject && !subject) setSubject(r.subject);
    taRef.current?.focus();
  }
  const slashList = slash ? (templates || []).filter((t) => t.shortcut).map((t) => {
    const q = slash.q.toLowerCase();
    const rank = t.shortcut!.startsWith(q) ? 0 : q.length >= 3 && t.name.toLowerCase().includes(q) ? 1 : 9;
    return { t, rank };
  }).filter((x) => x.rank < 9).sort((a, z) => a.rank - z.rank || Number(!!z.t.mine) - Number(!!a.t.mine)).map((x) => x.t).slice(0, 8) : [];
  function onBodyChange(v: string, caret: number) {
    setBody(v);
    const m = /(?:^|\s)\/([a-z0-9ñ_-]*)$/i.exec(v.slice(0, caret));
    setSlash(m ? { q: m[1], start: caret - m[1].length - 1, i: 0 } : null);
  }
  async function pickSlash(t: Template) {
    if (!slash) return;
    const r = await api.post(`/api/loans/${loanId}/render`, { subject: t.subject || '', body: t.body });
    const end = slash.start + 1 + slash.q.length;
    setBody((x) => x.slice(0, slash.start) + r.body + x.slice(end));
    if (r.subject && !subject) setSubject(r.subject);
    setSlash(null);
    setTimeout(() => { const el = taRef.current; if (el) { el.focus(); const pos = slash.start + r.body.length; el.setSelectionRange(pos, pos); } }, 30);
  }
  async function schedule(at: string) {
    const text = body.trim();
    if (!text) return toast('Escribe el mensaje primero', 'error');
    if (ch === 'whatsapp_link') return toast('WhatsApp (app) no se puede programar: elige Portal, SMS, WhatsApp automático o Email', 'error');
    if (avail[ch]) return toast(avail[ch]!, 'error');
    try {
      await api.post(`/api/loans/${loanId}/chat`, { channel: ch, body: text, subject, send_at: new Date(at).toISOString() });
      setBody(''); setSubject(''); setSched(null); refetchSched();
      toast(`Programado para ${new Date(at).toLocaleString('es-US', { dateStyle: 'medium', timeStyle: 'short' })}`);
    } catch (e: any) { toast(e.message, 'error'); }
  }
  async function send() {
    const text = body.trim();
    if (!text || busy) return;
    if (avail[ch]) return toast(avail[ch]!, 'error');
    setBusy(true);
    try {
      if (ch === 'whatsapp_link') {
        const link = waLink(b!.phone, text);
        if (!link) throw new Error('El cliente no tiene teléfono');
        window.open(link, '_blank', 'noopener');
        await api.post(`/api/loans/${loanId}/activities`, { type: 'whatsapp', body: `WhatsApp a ${name}:\n${text}` });
        toast('WhatsApp abierto en tu teléfono/computadora · quedó registrado');
      } else {
        const r = await api.post(`/api/loans/${loanId}/chat`, { channel: ch, body: text, subject });
        if (r.status !== 'sent') toast(`No se envió: ${r.error}`, 'error');
        else toast(ch === 'portal' ? (r.notified ? `Publicado en el portal · aviso enviado por ${r.notified === 'email' ? 'email' : 'SMS'}` : 'Publicado en el portal del cliente') : 'Mensaje enviado');
      }
      setBody(''); setSubject('');
      refetch(); qc.invalidateQueries({ queryKey: ['inbox'] });
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }

  const qr = (templates || []).filter((t) => t.key?.startsWith('qr_'));
  const others = (templates || []).filter((t) => !t.key?.startsWith('qr_'));
  let lastDay = '';

  return (
    <div className={clsx('flex min-h-0 flex-col overflow-hidden rounded-xl bg-white ring-1 ring-stone-200', className)}>
      {/* header */}
      <div className="flex items-center gap-3 border-b border-stone-200 px-4 py-3">
        <Avatar name={name} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2"><span className="truncate font-semibold text-ink-950">{name}</span><Badge tone="dark" className="hidden sm:inline-flex">{stageName(meta, data.loan.stage)}</Badge></div>
          <div className="flex flex-wrap gap-x-3 text-xs text-stone-500">
            <span>{data.loan.number}</span>
            {b!.phone && <span>{formatPhone(b!.phone)}</span>}
            {b!.email && <span className="truncate">{b!.email}</span>}
          </div>
        </div>
        <TvreBotToggle loanId={loanId} />
        <AiInboxToggle loanId={loanId} />
        {b!.phone && <a href={`tel:${b!.phone}`} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-ink-950" title="Llamar"><Phone className="size-4" /></a>}
        {showLoanLink && <Link to={`/loans/${loanId}`} className="flex items-center gap-1 rounded-lg px-2.5 py-2 text-sm font-medium text-gold-700 hover:bg-gold-50"><ExternalLink className="size-4" /><span className="hidden sm:inline">Préstamo</span></Link>}
      </div>

      {/* messages */}
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-canvas/60 px-4 py-4">
        {!data.messages.length && (
          <div className="mx-auto mt-10 max-w-sm text-center text-sm text-stone-500">
            <MessageSquare className="mx-auto mb-3 size-8 text-stone-300" />
            Aún no hay conversación. Escribe abajo: puedes publicar en el portal del cliente o enviar por WhatsApp, SMS o email.
          </div>
        )}
        {data.messages.map((m) => {
          const showDay = dayKey(m.created_at) !== lastDay; lastDay = dayKey(m.created_at);
          const C = CH[m.channel] || CH.portal;
          const out = m.direction === 'out';
          return (
            <div key={m.id}>
              {showDay && <div className="my-3 text-center"><span className="rounded-full bg-white px-3 py-1 text-[11px] font-medium text-stone-500 capitalize ring-1 ring-stone-200">{dayLabel(m.created_at)}</span></div>}
              <div className={clsx('flex', out ? 'justify-end' : 'justify-start')}>
                <div className={clsx('max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed shadow-sm sm:max-w-[75%]',
                  out ? (m.status === 'not_sent' ? 'rounded-br-md bg-red-50 text-red-950 ring-1 ring-red-200' : 'rounded-br-md bg-ink-950 text-white') : 'rounded-bl-md bg-white text-ink-950 ring-1 ring-stone-200')}>
                  {m.subject && <div className={clsx('mb-1 text-xs font-semibold', out && m.status !== 'not_sent' ? 'text-gold-300' : 'text-stone-500')}>{m.subject}</div>}
                  <div className="break-words whitespace-pre-wrap"><Linkify text={m.body} /></div>
                  <div className={clsx('mt-1.5 flex items-center justify-end gap-1.5 text-[11px]', out && m.status !== 'not_sent' ? 'text-indigo-100/60' : 'text-stone-400')}>
                    <C.icon className="size-3" /><span>{C.label}</span><span>·</span>
                    {out && m.sender === 'ai' ? <><span>🤖 IA</span><span>·</span></> : out && m.sender === 'tvre-bot' ? <><span>🏠 Asistente</span><span>·</span></> : out && m.sender === 'tvl-bot' ? <><span>💰 Asistente</span><span>·</span></> : out && m.sender === 'auto' ? <><span>⚡ Automática</span><span>·</span></> : out && m.author && <><span>{m.author.split(' ')[0]}</span><span>·</span></>}
                    <span>{hhmm(m.created_at)}</span>
                    {out && (m.status === 'not_sent' ? <span className="flex items-center gap-0.5 font-semibold text-red-600" title={m.error}><AlertTriangle className="size-3" />No enviado</span>
                      : m.status === 'opened' ? <Check className="size-3.5" /> : <CheckCheck className="size-3.5 text-gold-300" />)}
                  </div>
                  {out && m.status === 'not_sent' && m.error && <div className="mt-1 text-[11px] text-red-700">{m.error}</div>}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {/* composer */}
      <div className="border-t border-stone-200 bg-white p-3">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {order.map((c) => {
            const C = CH[c]; const why = avail[c];
            return (
              <button key={c} type="button" onClick={() => setChannel(c)} title={why || undefined}
                className={clsx('flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ring-1 transition',
                  ch === c ? 'bg-ink-950 text-white ring-ink-950' : why ? 'text-stone-400 ring-stone-200' : 'text-stone-600 ring-stone-300 hover:bg-stone-50')}>
                <C.icon className={clsx('size-3.5', ch !== c && !why && C.cls)} />{C.label}{why && <span className="size-1.5 rounded-full bg-amber-400" />}
              </button>
            );
          })}
          <div className="ml-auto flex gap-1">
            <div className="relative">
              <Button size="sm" icon={<Zap className="size-4" />} onClick={() => setQuick((x) => !x)}>Respuestas</Button>
              {quick && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setQuick(false)} />
                  <div className="absolute right-0 bottom-10 z-40 max-h-80 w-80 overflow-y-auto rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-stone-200">
                    <div className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wide text-stone-400 uppercase">Respuestas rápidas</div>
                    {qr.map((t) => <button key={t.id} onClick={() => useTemplate(t)} className="block w-full rounded-lg px-2.5 py-2 text-left hover:bg-stone-50"><div className="text-sm font-medium">{t.name.replace(/^⚡\s*/, '')}</div><div className="line-clamp-1 text-xs text-stone-500">{t.body}</div></button>)}
                    {others.length > 0 && <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-stone-400 uppercase">Plantillas</div>}
                    {others.map((t) => <button key={t.id} onClick={() => useTemplate(t)} className="block w-full rounded-lg px-2.5 py-2 text-left text-sm hover:bg-stone-50">{t.name}</button>)}
                  </div>
                </>
              )}
            </div>
            {ai?.enabled && <Button size="sm" loading={suggesting} icon={<Sparkles className="size-4" />} title="La IA lee la conversación y te deja un borrador. Tú lo revisas y lo envías." onClick={async () => {
              setSuggesting(true);
              try {
                const r = await api.post(`/api/loans/${loanId}/suggest-reply`, { channel: ch === 'whatsapp_link' ? 'whatsapp' : ch, intent: body.trim() || undefined });
                setBody(r.draft); if (r.notes) toast(`IA: ${r.notes}`); setTimeout(() => taRef.current?.focus(), 50);
              } catch (e: any) { toast(e.message, 'error'); } finally { setSuggesting(false); }
            }}>Sugerir con IA</Button>}
            <Button size="sm" variant="gold" icon={<FileUp className="size-4" />} onClick={() => setDocs(true)}>Pedir documentos</Button>
          </div>
        </div>
        {avail[ch] && <p className="mb-2 rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-800">{avail[ch]}. Usa Portal o WhatsApp (app).</p>}
        {ch === 'portal' && <p className="mb-2 text-xs text-stone-500">Se publica en el portal seguro del cliente{meta.channels.email || meta.channels.sms ? ' y le avisamos por email/SMS que tiene un mensaje nuevo' : ''}.</p>}
        {(ch === 'messenger' || ch === 'instagram') && <p className="mb-2 text-xs text-stone-500">Meta permite responder libremente 24 h después de su último mensaje (hasta 7 días como agente). Para algo formal, pídele su teléfono o email.</p>}
        {ch === 'whatsapp' && meta.social?.whatsappCloud && <p className="mb-2 text-xs text-stone-500">WhatsApp Business: texto libre solo dentro de 24 h desde su último mensaje.</p>}
        {ch === 'whatsapp_link' && <p className="mb-2 text-xs text-stone-500">Se abre WhatsApp con el texto listo para enviar desde tu número. Las respuestas llegan a tu WhatsApp, no aquí.</p>}
        {ch === 'email' && <Input className="mb-2" placeholder={`Asunto (por defecto: Tu préstamo ${data.loan.number})`} value={subject} onChange={(e) => setSubject(e.target.value)} />}
        {!!scheduled?.length && <div className="mb-2 space-y-1">{scheduled.map((x) => (
          <div key={x.id} className={clsx('flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs', x.status === 'failed' ? 'bg-red-50 text-red-800' : 'bg-indigo-50 text-indigo-900')}>
            <AlarmClock className="size-3.5 shrink-0" />
            <span className="shrink-0 font-semibold">{x.status === 'failed' ? 'No se envió' : new Date(x.send_at.replace(' ', 'T') + 'Z').toLocaleString('es-US', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · {CH[x.channel]?.label}</span>
            <span className="min-w-0 flex-1 truncate">{x.status === 'failed' ? x.error : x.body}</span>
            <button className="shrink-0 font-semibold underline" onClick={async () => { await api.del(`/api/scheduled/${x.id}`); refetchSched(); }}>{x.status === 'failed' ? 'Quitar' : 'Cancelar'}</button>
          </div>))}</div>}
        <div className="relative flex items-end gap-2">
          {slash && slashList.length > 0 && (
            <div className="absolute bottom-full left-0 z-40 mb-2 w-80 max-w-full overflow-hidden rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-stone-200">
              <div className="px-2.5 pt-1 pb-1 text-[11px] font-semibold tracking-wide text-stone-400 uppercase">Plantillas · Enter para insertar</div>
              {slashList.map((t, i) => (
                <button key={t.id} type="button" onMouseDown={(e) => { e.preventDefault(); pickSlash(t); }} className={clsx('block w-full rounded-lg px-2.5 py-1.5 text-left', i === slash.i ? 'bg-gold-50' : 'hover:bg-stone-50')}>
                  <div className="flex items-center gap-2 text-sm"><code className="text-gold-800">/{t.shortcut}</code><span className="truncate font-medium">{t.name.replace(/^⚡\s*/, '')}</span>{t.mine && <span className="text-[10px] text-stone-400">mía</span>}</div>
                  <div className="line-clamp-1 text-xs text-stone-500">{t.body}</div>
                </button>))}
            </div>)}
          <textarea ref={taRef} rows={Math.min(6, Math.max(2, body.split('\n').length))} value={body} onChange={(e) => onBodyChange(e.target.value, e.target.selectionStart)}
            onBlur={() => setTimeout(() => setSlash(null), 150)}
            onKeyDown={(e) => {
              if (slash && slashList.length) {
                if (e.key === 'ArrowDown') { e.preventDefault(); setSlash({ ...slash, i: (slash.i + 1) % slashList.length }); return; }
                if (e.key === 'ArrowUp') { e.preventDefault(); setSlash({ ...slash, i: (slash.i - 1 + slashList.length) % slashList.length }); return; }
                if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pickSlash(slashList[slash.i]); return; }
                if (e.key === 'Escape') { setSlash(null); return; }
              }
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); }
            }}
            placeholder={`Escribe a ${b!.first_name}… ( / para plantillas · Ctrl + Enter para enviar)`}
            className="min-h-[52px] flex-1 resize-none rounded-xl border border-stone-300 px-3.5 py-2.5 text-[14px] outline-none focus:border-gold-500 focus:ring-3 focus:ring-gold-200/60" />
          <div className="flex flex-col gap-1.5">
            <button type="button" onClick={() => copyText(body, toast)} className="rounded-lg p-2 text-stone-400 hover:bg-stone-100 hover:text-ink-950" title="Copiar"><Copy className="size-4" /></button>
            <Button variant="primary" loading={busy} onClick={send} disabled={!body.trim() || !!avail[ch]} icon={<Send className="size-4" />}><span className="hidden sm:inline">{ch === 'whatsapp_link' ? 'Abrir' : 'Enviar'}</span></Button>
            {ch !== 'whatsapp_link' && <button type="button" disabled={!body.trim() || !!avail[ch]} onClick={() => { const d = new Date(Date.now() + 3600e3); d.setMinutes(0, 0, 0); setSched(toLocalInput(d)); }} className="flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-stone-500 hover:bg-stone-100 hover:text-ink-950 disabled:opacity-40" title="Programar envío"><AlarmClock className="size-4" /><span className="hidden sm:inline">Programar</span></button>}
          </div>
        </div>
      </div>

      <Modal open={!!sched} onClose={() => setSched(null)} title="Programar mensaje" size="sm" footer={<><Button onClick={() => setSched(null)}>Cancelar</Button><Button variant="primary" icon={<AlarmClock className="size-4" />} onClick={() => sched && schedule(sched)}>Programar</Button></>}>
        {sched && <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">{quickTimes().map(([l, d]) => <button key={l} type="button" onClick={() => setSched(toLocalInput(d))} className="rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-stone-300 hover:bg-stone-50">{l}</button>)}</div>
          <Field label="Fecha y hora (tu hora local)"><Input type="datetime-local" value={sched} onChange={(e) => setSched(e.target.value)} /></Field>
          <p className="text-xs text-stone-500">Se envía por <strong>{CH[ch].label}</strong>. Las variables como {'{nombre}'} o {'{documentos_pendientes}'} se llenan al momento de enviar.{ch === 'whatsapp' ? ' Ojo: WhatsApp Business solo permite texto libre dentro de 24 h desde el último mensaje del cliente.' : ''}</p>
        </div>}
      </Modal>
      <DocRequest open={docs} onClose={() => setDocs(false)} loanId={loanId} items={data.pendingItems} english={b!.language === 'en'}
        onInsert={async (text) => { const r = await render(text); setBody((x) => (x.trim() ? x.trimEnd() + '\n\n' : '') + r); setDocs(false); refetch(); setTimeout(() => taRef.current?.focus(), 50); }} />
    </div>
  );
}

export function DocRequest({ open, onClose, loanId, items, english, onInsert, addOnly = false, onAdded }: { open: boolean; onClose: () => void; loanId: number; items: { id: number; name: string; status: string }[]; english: boolean; onInsert?: (text: string) => void; addOnly?: boolean; onAdded?: () => void }) {
  const meta = useMeta();
  const toast = useToast();
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [keys, setKeys] = useState<Set<string>>(new Set());
  const [extra, setExtra] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'pkg' | 'lib'>('pkg');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setSel(addOnly ? new Set() : new Set(items.map((i) => i.id))); setKeys(new Set()); setExtra([]); setDraft(''); setQ(''); } }, [open, items, addOnly]);
  const lib = meta?.docLibrary || [];
  const label = (k: string) => { const d = lib.find((x) => x.key === k); return d ? (english ? d.en : d.es) : k; };
  const have = new Set(items.map((i) => i.name));
  const toggleKey = (k: string) => { const n = new Set(keys); n.has(k) ? n.delete(k) : n.add(k); setKeys(n); };
  const addPkg = (docs: string[]) => { const n = new Set(keys); const all = docs.every((k) => n.has(k) || have.has(label(k))); docs.forEach((k) => (all ? n.delete(k) : !have.has(label(k)) && n.add(k))); setKeys(n); };
  const add = (n: string) => { const v = n.trim(); if (v && !extra.includes(v)) setExtra([...extra, v]); setDraft(''); };
  const total = sel.size + keys.size + extra.length;
  const ql = q.trim().toLowerCase();
  const filtered = lib.filter((d) => !ql || d.es.toLowerCase().includes(ql) || d.en.toLowerCase().includes(ql));
  async function go() {
    if (!total) return toast('Elige al menos un documento', 'error');
    setBusy(true);
    try {
      const r = keys.size || extra.length ? await api.post(`/api/loans/${loanId}/request-docs`, { keys: [...keys], newDocs: extra }) : { names: [] };
      if (addOnly) { toast(`${r.created?.length ?? 0} documento(s) agregado(s) al checklist`); onAdded?.(); onClose(); return; }
      const names = [...items.filter((i) => sel.has(i.id)).map((i) => i.name), ...r.names.filter((n: string) => !items.some((i) => i.name === n))];
      onInsert?.((english ? DOCS_EN : DOCS_ES).replace('{lista}', names.map((n) => '• ' + n).join('\n')));
      onAdded?.();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} size="lg" title={addOnly ? 'Agregar documentos de la biblioteca' : 'Pedir documentos'}
      footer={<><span className="mr-auto text-sm text-stone-500">{total} seleccionado(s)</span><Button onClick={onClose}>Cancelar</Button><Button variant="gold" loading={busy} onClick={go}>{addOnly ? 'Agregar al checklist' : 'Preparar mensaje'}</Button></>}>
      <div className="space-y-4">
        {!addOnly && items.length > 0 && (
          <div>
            <div className="mb-1.5 text-xs font-semibold tracking-wide text-stone-400 uppercase">Pendientes en su checklist</div>
            <div className="grid gap-0.5 sm:grid-cols-2">{items.map((i) => (
              <label key={i.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-stone-50">
                <input type="checkbox" className="size-4 accent-gold-600" checked={sel.has(i.id)} onChange={() => { const n = new Set(sel); n.has(i.id) ? n.delete(i.id) : n.add(i.id); setSel(n); }} />
                <span className="flex-1">{i.name}</span>{i.status === 'rejected' && <Badge tone="red">Rechazado</Badge>}
              </label>))}
            </div>
          </div>
        )}
        <div className="flex gap-1 border-b border-stone-200">
          {([['pkg', 'Por situación'], ['lib', `Biblioteca completa (${lib.length})`]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={clsx('-mb-px border-b-2 px-3 py-2 text-sm font-semibold', tab === k ? 'border-gold-500 text-ink-950' : 'border-transparent text-stone-500 hover:text-ink-950')}>{l}</button>
          ))}
        </div>
        {tab === 'pkg' ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {meta?.docPackages.map((p) => {
              const on = p.docs.filter((k) => keys.has(k)).length;
              return (
                <button key={p.key} onClick={() => addPkg(p.docs)} className={clsx('rounded-xl p-3 text-left ring-1 transition', on ? 'bg-gold-50 ring-gold-400' : 'ring-stone-200 hover:bg-stone-50')}>
                  <div className="flex items-center justify-between gap-2 text-sm font-semibold">{p.name}{on > 0 && <span className="rounded-full bg-gold-500 px-1.5 text-[11px] text-white">{on}</span>}</div>
                  <div className="mt-0.5 line-clamp-2 text-xs text-stone-500">{p.docs.map(label).join(' · ')}</div>
                </button>
              );
            })}
          </div>
        ) : (
          <div>
            <Input placeholder="Buscar documento (ej. 401k, divorcio, 4506-C)…" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="mt-2 max-h-[340px] space-y-3 overflow-y-auto pr-1">
              {Object.entries(meta?.docCategories || {}).map(([cat, name]) => {
                const docs = filtered.filter((d) => d.cat === cat);
                if (!docs.length) return null;
                return (
                  <div key={cat}>
                    <div className="sticky top-0 bg-white py-1 text-xs font-semibold tracking-wide text-stone-400 uppercase">{name}</div>
                    {docs.map((d) => {
                      const already = have.has(english ? d.en : d.es);
                      return (
                        <label key={d.key} className={clsx('flex items-start gap-2.5 rounded-lg px-2 py-1.5 text-sm', already ? 'opacity-50' : 'cursor-pointer hover:bg-stone-50')}>
                          <input type="checkbox" disabled={already} className="mt-0.5 size-4 accent-gold-600" checked={keys.has(d.key)} onChange={() => toggleKey(d.key)} />
                          <span className="flex-1"><span className="font-medium">{d.es}</span>{already && <span className="ml-1.5 text-xs text-stone-500">(ya está)</span>}{d.tip && <span className="block text-xs text-stone-500">{d.tip}</span>}</span>
                        </label>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <div>
          <div className="mb-1.5 text-xs font-semibold tracking-wide text-stone-400 uppercase">Otro documento</div>
          <div className="flex gap-2"><Input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add(draft))} placeholder="Ej. Carta de explicación del depósito de $5,000 del 3 de marzo" /><Button icon={<Plus className="size-4" />} onClick={() => add(draft)}>Agregar</Button></div>
          {(extra.length > 0 || keys.size > 0) && <div className="mt-2 flex flex-wrap gap-1.5">
            {[...keys].map((k) => <span key={k} className="flex items-center gap-1 rounded-full bg-gold-50 px-2.5 py-1 text-xs font-medium text-gold-800 ring-1 ring-gold-300">{label(k)}<button onClick={() => toggleKey(k)} aria-label="Quitar"><X className="size-3" /></button></span>)}
            {extra.map((x) => <span key={x} className="flex items-center gap-1 rounded-full bg-gold-50 px-2.5 py-1 text-xs font-medium text-gold-800 ring-1 ring-gold-300">{x}<button onClick={() => setExtra(extra.filter((y) => y !== x))} aria-label="Quitar"><X className="size-3" /></button></span>)}
          </div>}
        </div>
      </div>
    </Modal>
  );
}
