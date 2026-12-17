import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { ArrowLeft, HelpCircle, Inbox as InboxIcon, Link2, RefreshCw, Search, UserX, Send, UserPlus, MessageSquare } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useMeta, useSession } from '../lib/session';
import { relTime, formatPhone } from '../lib/format';
import { Avatar, Button, Card, Empty, Input, Modal, Textarea, useToast } from '../components/ui';
import { ConversationPanel, CH, type Channel } from '../components/Conversation';
import { CommentsList, FacebookIcon } from './Social';

type Thread = { loan_id: number; unread: number; last_body: string; last_channel: Channel; last_direction: 'in' | 'out'; last_at: string; number: string; first_name: string; last_name: string; entity_name?: string; loan_status: string };
type Unknown = { sender: string; channel: Channel; unread: number; total: number; last_body: string; last_at: string; display_name?: string };

export default function Inbox() {
  const meta = useMeta();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<'all' | 'unread' | 'mine'>('all');
  const [chan, setChan] = useState<'' | Channel | 'comments'>(() => (params.get('canal') as any) || '');
  const [q, setQ] = useState('');
  const [help, setHelp] = useState(false);
  const loanSel = Number(params.get('loan')) || null;
  const senderSel = params.get('sender');
  const { data, refetch, isFetching } = useQuery<{ threads: Thread[]; unknown: Unknown[]; unreadBy: Record<string, number>; comments: number }>({
    queryKey: ['inbox', filter, q, chan], queryFn: () => api.get('/api/inbox' + qs({ filter, q: q || undefined, channel: chan && chan !== 'comments' ? chan : undefined })), refetchInterval: 15_000,
  });
  const { data: social } = useQuery<{ page: unknown; ai: boolean }>({ queryKey: ['social-status'], queryFn: () => api.get('/api/social/status'), enabled: chan === 'comments' });
  const ub = data?.unreadBy || {};
  const CHIPS: { key: '' | Channel | 'comments'; label: string; icon?: React.ComponentType<{ className?: string }>; cls?: string; n?: number }[] = [
    { key: '', label: 'Todos' },
    { key: 'messenger', label: 'Facebook', icon: FacebookIcon, cls: 'text-blue-600', n: ub.messenger },
    { key: 'instagram', label: 'Instagram', icon: CH.instagram.icon, cls: CH.instagram.cls, n: ub.instagram },
    { key: 'comments', label: 'Comentarios FB/IG', icon: MessageSquare, cls: 'text-pink-600', n: data?.comments },
    { key: 'whatsapp', label: 'WhatsApp', icon: CH.whatsapp.icon, cls: CH.whatsapp.cls, n: ub.whatsapp },
    { key: 'sms', label: 'SMS', icon: CH.sms.icon, cls: CH.sms.cls, n: ub.sms },
    { key: 'email', label: 'Email', icon: CH.email.icon, cls: CH.email.cls, n: ub.email },
    { key: 'portal', label: 'Portal', icon: CH.portal.icon, cls: CH.portal.cls, n: ub.portal },
  ];
  const pickChan = (k: typeof chan) => { setChan(k); setParams(k ? { canal: k } : {}, { replace: true }); };
  const select = (p: Record<string, string>) => setParams(p, { replace: true });
  const open = loanSel || senderSel;
  const threads = data?.threads || [];
  const unknown = data?.unknown || [];
  const nm = (t: Thread) => t.entity_name || `${t.first_name} ${t.last_name}`.trim();

  return (
    <div className="mx-auto flex h-[calc(100dvh-7.5rem)] max-w-[1400px] flex-col">
      <div className={clsx('mb-4 flex items-center justify-between gap-3', open && 'hidden lg:flex')}>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-extrabold text-ink-950">Conversaciones</h1>
          <p className="text-sm text-stone-500">Portal, WhatsApp, SMS, email, Facebook e Instagram (mensajes y comentarios) en un solo lugar.</p>
        </div>
        <Button size="sm" icon={<HelpCircle className="size-4" />} onClick={() => setHelp(true)} className="shrink-0"><span className="sm:hidden">Ayuda</span><span className="hidden sm:inline">Cómo recibir respuestas</span></Button>
      </div>
      <div className={clsx('-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1 scrollbar-thin', open && 'hidden lg:flex')}>
        {CHIPS.map((c) => (
          <button key={c.key || 'all'} onClick={() => pickChan(c.key)} className={clsx('flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition',
            chan === c.key ? 'bg-ink-950 text-white ring-ink-950' : 'bg-white text-stone-600 ring-stone-200 hover:ring-stone-300')}>
            {c.icon && <c.icon className={clsx('size-3.5', chan !== c.key && c.cls)} />}{c.label}
            {!!c.n && <span className={clsx('rounded-full px-1.5 text-[10px] tabular', c.key === 'comments' ? 'bg-pink-500 text-white' : 'bg-gold-500 text-white')}>{c.n}</span>}
          </button>
        ))}
      </div>
      {chan === 'comments' ? (
        <div className="min-h-0 flex-1 overflow-y-auto pb-4"><CommentsList connected={!!social?.page} ai={!!social?.ai} /></div>
      ) : (
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[360px_1fr]">
        {/* list */}
        <Card className={clsx('flex min-h-0 flex-col overflow-hidden', open && 'hidden lg:flex')}>
          <div className="space-y-2 border-b border-stone-200 p-3">
            <div className="relative"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" /><Input className="pl-9" placeholder="Buscar cliente, préstamo, teléfono…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <div className="flex items-center gap-1">
              {([['all', 'Todos'], ['unread', 'Sin leer'], ['mine', 'Míos']] as const).map(([k, l]) => (
                <button key={k} onClick={() => setFilter(k)} className={clsx('rounded-full px-3 py-1 text-xs font-semibold', filter === k ? 'bg-ink-950 text-white' : 'text-stone-600 hover:bg-stone-100')}>{l}</button>
              ))}
              <button onClick={() => refetch()} className="ml-auto rounded-md p-1.5 text-stone-400 hover:bg-stone-100" title="Actualizar"><RefreshCw className={clsx('size-4', isFetching && 'animate-spin')} /></button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {unknown.length > 0 && (
              <div className="border-b border-stone-200 bg-amber-50/50">
                <div className="px-4 pt-3 pb-1 text-[11px] font-semibold tracking-wide text-amber-700 uppercase">Sin identificar · {unknown.length}</div>
                {unknown.map((u) => {
                  const C = CH[u.channel] || CH.sms;
                  return (
                    <button key={u.sender} onClick={() => select({ sender: u.sender })} className={clsx('flex w-full gap-3 px-4 py-3 text-left hover:bg-amber-50', senderSel === u.sender && 'bg-amber-100/60')}>
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700"><UserX className="size-4" /></span>
                      <div className="min-w-0 flex-1">
                        <div className="flex justify-between gap-2"><span className="truncate text-sm font-semibold">{u.display_name || (u.sender.includes('@') ? u.sender : u.sender.includes(':') ? CH[u.channel]?.label : formatPhone(u.sender))}</span><span className="shrink-0 text-[11px] text-stone-400">{relTime(u.last_at)}</span></div>
                        <div className="flex items-center gap-1.5 text-xs text-stone-500"><C.icon className={clsx('size-3 shrink-0', C.cls)} /><span className="truncate">{u.last_body}</span>{u.unread > 0 && <span className="ml-auto rounded-full bg-gold-500 px-1.5 text-[10px] font-bold text-white">{u.unread}</span>}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
            {!threads.length && !unknown.length ? (
              <Empty icon={<InboxIcon className="size-6" />} title={filter === 'unread' ? 'Todo al día' : 'Sin conversaciones'} text={filter === 'unread' ? 'No tienes mensajes sin leer.' : chan === 'messenger' || chan === 'instagram' ? `Cuando alguien te escriba por ${chan === 'instagram' ? 'Instagram' : 'Facebook Messenger'} aparece aquí y lo respondes desde el CRM. Requiere la conexión con Meta (Redes sociales → Conexión).` : 'Abre un préstamo y escribe al cliente, o espera a que te escriba desde su portal.'} />
            ) : threads.map((t) => {
              const C = CH[t.last_channel] || CH.portal;
              return (
                <button key={t.loan_id} onClick={() => select({ loan: String(t.loan_id) })} className={clsx('flex w-full gap-3 border-b border-stone-100 px-4 py-3 text-left transition hover:bg-stone-50', loanSel === t.loan_id && 'bg-gold-50/70 shadow-[inset_3px_0_0_var(--color-gold-600)]')}>
                  <Avatar name={nm(t)} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2"><span className={clsx('truncate text-sm', t.unread ? 'font-bold text-ink-950' : 'font-semibold text-ink-900')}>{nm(t)}</span><span className={clsx('shrink-0 text-[11px]', t.unread ? 'font-semibold text-gold-700' : 'text-stone-400')}>{relTime(t.last_at)}</span></div>
                    <div className="text-[11px] text-stone-400">{t.number}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs">
                      <C.icon className={clsx('size-3 shrink-0', C.cls)} />
                      <span className={clsx('truncate', t.unread ? 'font-medium text-ink-950' : 'text-stone-500')}>{t.last_direction === 'out' && 'Tú: '}{t.last_body}</span>
                      {t.unread > 0 && <span className="ml-auto shrink-0 rounded-full bg-gold-500 px-1.5 text-[10px] font-bold text-white tabular">{t.unread}</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* thread */}
        <div className={clsx('min-h-0', !open && 'hidden lg:block')}>
          {open && <button onClick={() => select({})} className="mb-2 flex items-center gap-1.5 text-sm text-stone-500 lg:hidden"><ArrowLeft className="size-4" />Conversaciones</button>}
          {loanSel ? <ConversationPanel loanId={loanSel} showLoanLink className="h-full" />
            : senderSel ? <UnknownPanel sender={senderSel} onAssigned={(id) => select({ loan: String(id) })} />
            : <Card className="flex h-full items-center justify-center"><Empty icon={<InboxIcon className="size-6" />} title="Elige una conversación" text="Aquí ves y respondes los mensajes de tus clientes." /></Card>}
        </div>
      </div>
      )}
      <HelpModal open={help} onClose={() => setHelp(false)} webhook={meta?.inbound?.webhook} twilio={!!meta?.inbound?.twilio} imap={!!meta?.inbound?.email} />
    </div>
  );
}

function UnknownPanel({ sender, onAssigned }: { sender: string; onAssigned: (loanId: number) => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  type M = { id: number; channel: Channel; body: string; subject?: string; created_at: string; direction: 'in' | 'out'; status?: string; error?: string };
  const { data, refetch } = useQuery<{ messages: M[]; social: { platform: 'messenger' | 'instagram'; name?: string; username?: string; last_in_at?: string } | null }>({ queryKey: ['unknown', sender], queryFn: () => api.get('/api/inbox/unknown' + qs({ sender })), refetchInterval: 15_000 });
  const [q, setQ] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const { data: found } = useQuery<{ loans: { id: number; number: string; name: string; stage: string }[] }>({ queryKey: ['search', q], queryFn: () => api.get('/api/search' + qs({ q })), enabled: q.trim().length >= 2 });
  useEffect(() => { qc.invalidateQueries({ queryKey: ['inbox-count'] }); }, [data, qc]);
  useEffect(() => { setText(''); setQ(''); }, [sender]);
  const sc = data?.social;
  const isSocial = !!sc || /^(messenger|instagram):/.test(sender);
  const platform = sc?.platform || (sender.startsWith('instagram:') ? 'instagram' : 'messenger');
  const C = CH[platform];
  const title = sc ? (sc.name || (sc.username ? '@' + sc.username : C.label)) + (sc.username && sc.name ? ` · @${sc.username}` : '') : sender.includes('@') ? sender : formatPhone(sender);
  const hours = sc?.last_in_at ? (Date.now() - new Date(sc.last_in_at.replace(' ', 'T') + 'Z').getTime()) / 36e5 : 0;
  async function assign(loanId: number) {
    try { await api.post('/api/inbox/assign', { sender, loanId }); toast('Conversación vinculada al préstamo'); qc.invalidateQueries({ queryKey: ['inbox'] }); onAssigned(loanId); }
    catch (e: any) { toast(e.message, 'error'); }
  }
  async function send() {
    setBusy('send');
    try { await api.post('/api/inbox/unknown/reply', { sender, body: text }); setText(''); refetch(); qc.invalidateQueries({ queryKey: ['inbox'] }); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); }
  }
  async function makeLead() {
    setBusy('lead');
    try { const r = await api.post<{ loanId: number }>('/api/inbox/unknown/lead', { sender }); toast('Lead creado con toda la conversación'); qc.invalidateQueries({ queryKey: ['inbox'] }); onAssigned(r.loanId); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); }
  }
  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-stone-200 px-4 py-3">
        {isSocial && <span className={clsx('flex size-9 shrink-0 items-center justify-center rounded-full bg-stone-100', C.cls)}><C.icon className="size-4" /></span>}
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{title}</div>
          <div className="text-xs text-stone-500">{isSocial ? `Te escribió por ${platform === 'instagram' ? 'Instagram' : 'Facebook Messenger'}. Todavía no es cliente: respóndele aquí y créalo como lead cuando quieras.` : 'Este número/correo no coincide con ningún cliente. Vincúlalo a un préstamo para responder y guardar el historial.'}</div>
        </div>
        {isSocial && <Button size="sm" variant="gold" icon={<UserPlus className="size-4" />} loading={busy === 'lead'} onClick={makeLead}>Crear lead</Button>}
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-canvas/60 p-4">
        {data?.messages.map((m) => (
          <div key={m.id} className={clsx('max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm', m.direction === 'out' ? 'ml-auto rounded-br-md bg-ink-900 text-white' : 'rounded-bl-md bg-white ring-1 ring-stone-200')}>
            {m.subject && <div className="mb-1 text-xs font-semibold text-stone-500">{m.subject}</div>}
            <div className="whitespace-pre-wrap">{m.body}</div>
            <div className={clsx('mt-1 text-right text-[11px]', m.direction === 'out' ? 'text-white/60' : 'text-stone-400')}>{CH[m.channel]?.label} · {relTime(m.created_at)}{m.status === 'not_sent' && ' · ⚠️ no enviado'}</div>
          </div>
        ))}
      </div>
      {isSocial && (
        <div className="border-t border-stone-200 p-3">
          {hours > 24 && <p className="mb-2 text-xs text-amber-700">Pasaron más de 24 h desde su último mensaje: Meta permite responder hasta 7 días como agente humano.</p>}
          <div className="flex items-end gap-2">
            <Textarea rows={2} className="flex-1" placeholder={`Responder por ${platform === 'instagram' ? 'Instagram' : 'Messenger'}…`} value={text} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && text.trim()) { e.preventDefault(); send(); } }} />
            <Button variant="primary" icon={<Send className="size-4" />} loading={busy === 'send'} disabled={!text.trim()} onClick={send}>Enviar</Button>
          </div>
        </div>
      )}
      <div className="border-t border-stone-200 p-3">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold"><Link2 className="size-4 text-gold-700" />{isSocial ? 'O vincular a un préstamo existente' : 'Vincular a un préstamo'}</div>
        <Input placeholder="Busca por nombre o número de préstamo…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
          {found?.loans.map((l) => <button key={l.id} onClick={() => assign(l.id)} className="flex w-full justify-between rounded-lg px-3 py-2 text-left text-sm ring-1 ring-stone-200 hover:bg-gold-50"><span className="font-medium">{l.name}</span><span className="text-stone-500">{l.number}</span></button>)}
        </div>
      </div>
    </Card>
  );
}

function HelpModal({ open, onClose, webhook, twilio, imap }: { open: boolean; onClose: () => void; webhook?: string; twilio: boolean; imap: boolean }) {
  const { user } = useSession();
  const social = useMeta()?.social;
  const ok = (b: boolean) => <span className={clsx('rounded-full px-2 py-0.5 text-[11px] font-semibold', b ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-500')}>{b ? 'Activo' : 'Por configurar'}</span>;
  return (
    <Modal open={open} onClose={onClose} title="Cómo llegan las respuestas aquí" size="lg">
      <div className="space-y-4 text-sm leading-relaxed">
        <div className="rounded-lg bg-stone-50 p-3"><div className="flex items-center justify-between font-semibold">1. Portal del cliente {ok(true)}</div><p className="mt-1 text-stone-600">Funciona ya. El cliente escribe desde su portal y tú respondes aquí.</p></div>
        <div className="rounded-lg bg-stone-50 p-3"><div className="flex items-center justify-between font-semibold">2. SMS y WhatsApp (Twilio) {ok(twilio)}</div>
          <p className="mt-1 text-stone-600">En Twilio, en tu número de SMS y en tu remitente de WhatsApp, pon en <b>"A message comes in"</b> (método POST):</p>
          <code className="mt-1 block rounded bg-white px-2 py-1.5 text-xs break-all ring-1 ring-stone-200">{webhook}</code>
          <p className="mt-1 text-xs text-stone-500">Usa tu dominio real (variable PUBLIC_URL). Verificamos la firma de Twilio en cada mensaje.</p></div>
        <div className="rounded-lg bg-stone-50 p-3"><div className="flex items-center justify-between font-semibold">3. Respuestas por email (IMAP) {ok(imap)}</div>
          <p className="mt-1 text-stone-600">En Easypanel → Entorno agrega <b>IMAP_HOST</b> (ej. imap.gmail.com o outlook.office365.com) y, si es otro buzón, <b>IMAP_USER</b> e <b>IMAP_PASS</b>. Cada 2 minutos leemos los correos nuevos y guardamos solo los de tus clientes.</p></div>
        <div className="rounded-lg bg-stone-50 p-3"><div className="flex items-center justify-between font-semibold">4. Facebook Messenger, Instagram, WhatsApp Business y Lead Ads (Meta) {ok(!!social?.messenger || !!social?.whatsappCloud)}</div>
          <p className="mt-1 text-stone-600">Se configura en Ajustes → Empresa → Redes sociales (Meta), donde verás la URL del webhook y los pasos.</p></div>
        {user?.role === 'admin' && <p className="text-xs text-stone-500">Recibirás un email cada vez que un cliente te escriba (Ajustes → Empresa → Recordatorios para el resto de avisos).</p>}
      </div>
    </Modal>
  );
}
