import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { ArrowLeft, HelpCircle, Inbox as InboxIcon, Link2, RefreshCw, Search, UserX } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useMeta, useSession } from '../lib/session';
import { relTime, formatPhone } from '../lib/format';
import { Avatar, Button, Card, Empty, Input, Modal, useToast } from '../components/ui';
import { ConversationPanel, CH, type Channel } from '../components/Conversation';

type Thread = { loan_id: number; unread: number; last_body: string; last_channel: Channel; last_direction: 'in' | 'out'; last_at: string; number: string; first_name: string; last_name: string; entity_name?: string; loan_status: string };
type Unknown = { sender: string; channel: Channel; unread: number; total: number; last_body: string; last_at: string; display_name?: string };

export default function Inbox() {
  const meta = useMeta();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<'all' | 'unread' | 'mine'>('all');
  const [q, setQ] = useState('');
  const [help, setHelp] = useState(false);
  const loanSel = Number(params.get('loan')) || null;
  const senderSel = params.get('sender');
  const { data, refetch, isFetching } = useQuery<{ threads: Thread[]; unknown: Unknown[] }>({
    queryKey: ['inbox', filter, q], queryFn: () => api.get('/api/inbox' + qs({ filter, q: q || undefined })), refetchInterval: 15_000,
  });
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
          <p className="text-sm text-stone-500">Portal, WhatsApp, SMS, email, Messenger e Instagram de cada cliente en un solo hilo.</p>
        </div>
        <Button size="sm" icon={<HelpCircle className="size-4" />} onClick={() => setHelp(true)} className="shrink-0"><span className="sm:hidden">Ayuda</span><span className="hidden sm:inline">Cómo recibir respuestas</span></Button>
      </div>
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
              <Empty icon={<InboxIcon className="size-6" />} title={filter === 'unread' ? 'Todo al día' : 'Sin conversaciones'} text={filter === 'unread' ? 'No tienes mensajes sin leer.' : 'Abre un préstamo y escribe al cliente, o espera a que te escriba desde su portal.'} />
            ) : threads.map((t) => {
              const C = CH[t.last_channel] || CH.portal;
              return (
                <button key={t.loan_id} onClick={() => select({ loan: String(t.loan_id) })} className={clsx('flex w-full gap-3 border-b border-stone-100 px-4 py-3 text-left transition hover:bg-stone-50', loanSel === t.loan_id && 'bg-gold-50/70 shadow-[inset_3px_0_0_#b07908]')}>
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
      <HelpModal open={help} onClose={() => setHelp(false)} webhook={meta?.inbound?.webhook} twilio={!!meta?.inbound?.twilio} imap={!!meta?.inbound?.email} />
    </div>
  );
}

function UnknownPanel({ sender, onAssigned }: { sender: string; onAssigned: (loanId: number) => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { data } = useQuery<{ messages: { id: number; channel: Channel; body: string; subject?: string; created_at: string }[] }>({ queryKey: ['unknown', sender], queryFn: () => api.get('/api/inbox/unknown' + qs({ sender })) });
  const [q, setQ] = useState('');
  const { data: found } = useQuery<{ loans: { id: number; number: string; name: string; stage: string }[] }>({ queryKey: ['search', q], queryFn: () => api.get('/api/search' + qs({ q })), enabled: q.trim().length >= 2 });
  useEffect(() => { qc.invalidateQueries({ queryKey: ['inbox-count'] }); }, [data, qc]);
  async function assign(loanId: number) {
    try { await api.post('/api/inbox/assign', { sender, loanId }); toast('Conversación vinculada al préstamo'); qc.invalidateQueries({ queryKey: ['inbox'] }); onAssigned(loanId); }
    catch (e: any) { toast(e.message, 'error'); }
  }
  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <div className="border-b border-stone-200 px-4 py-3">
        <div className="font-semibold">{sender.includes('@') ? sender : formatPhone(sender)}</div>
        <div className="text-xs text-stone-500">Este número/correo no coincide con ningún cliente. Vincúlalo a un préstamo para responder y guardar el historial.</div>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-canvas/60 p-4">
        {data?.messages.map((m) => (
          <div key={m.id} className="max-w-[75%] rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-sm shadow-sm ring-1 ring-stone-200">
            {m.subject && <div className="mb-1 text-xs font-semibold text-stone-500">{m.subject}</div>}
            <div className="whitespace-pre-wrap">{m.body}</div><div className="mt-1 text-right text-[11px] text-stone-400">{CH[m.channel]?.label} · {relTime(m.created_at)}</div>
          </div>
        ))}
      </div>
      <div className="border-t border-stone-200 p-3">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold"><Link2 className="size-4 text-gold-700" />Vincular a un préstamo</div>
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
