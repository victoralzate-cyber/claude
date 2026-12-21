import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { Home, Send, RotateCcw, CheckCircle2, AlertTriangle, Pencil, MessageSquareText, Play } from 'lucide-react';
import { api } from '../lib/api';
import { relTime } from '../lib/format';
import { Badge, Button, Card, CardHeader, Field, Input, Modal, PageLoader, Select, Switch, Textarea, useToast } from './ui';

type Text = { id: number; when: string; es: string; en: string; use: 'send' | 'ref' | 'later'; edited: boolean; status: 'approved' | 'change' | 'review'; note: string; by: string | null; at: string | null; default_es: string; default_en: string };
type BotState = {
  texts: Text[]; required: number[]; counts: { approved: number; change: number; review: number; total: number };
  settings: { on: boolean; channels: string[]; keywords: string; loan_keywords: string; wait_h: number; reminders: number; ask_lang: boolean; tpl_es: string; tpl_en: string; tpl_loan_es: string; tpl_loan_en: string };
  business: Record<'loan' | 're', Biz>;
  all_approved: boolean; active: boolean; module: boolean; company: string; company_tvl: string; stats: { status: string; n: number }[];
};
type Biz = { on: boolean; active: boolean; approved: boolean; name: string; default_name: string; required: number[]; counts: { approved: number; total: number } };
type LoanBot = { bot: null | { status: string; channel: string; question: number | null; reminders: number; reason: string | null; deals: number[]; pipeline: number | null; updated_at: string }; active: boolean; module: boolean; business: { loan: boolean; re: boolean }; names: { loan: string; re: string } };

const CH: Record<string, string> = { whatsapp: 'WhatsApp', sms: 'SMS', messenger: 'Messenger', instagram: 'Instagram' };
const STATUS: Record<string, { label: string; tone: 'green' | 'amber' | 'gray' | 'blue' | 'red' | 'violet' }> = {
  active: { label: 'Asistente preguntando', tone: 'green' }, paused: { label: 'Asistente en pausa', tone: 'amber' }, human: { label: 'Atiende una persona', tone: 'blue' },
  done: { label: 'Asistente terminó', tone: 'violet' }, optout: { label: 'De baja', tone: 'red' },
};

/** Conversation header: real-estate assistant status and controls. */
export function TvreBotToggle({ loanId }: { loanId: number }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const { data, refetch } = useQuery({ queryKey: ['tvre-bot-loan', loanId], queryFn: () => api.get<LoanBot>(`/api/loans/${loanId}/tvre-bot`) });
  if (!data || (!data.active && !data.bot)) return null;
  const b = data.bot;
  const st = b ? STATUS[b.status] : null;
  async function act(action: 'start' | 'stop', channel?: string, entry?: 'loan') {
    setOpen(false);
    try {
      const r = await api.post<{ sent?: { status: string; error?: string } }>(`/api/loans/${loanId}/tvre-bot`, { action, channel, entry });
      refetch(); qc.invalidateQueries({ queryKey: ['conversation', loanId] });
      if (action === 'start') toast(r.sent?.status === 'sent' ? 'Asistente iniciado: se envió la bienvenida' : `Asistente iniciado, pero el mensaje no salió: ${r.sent?.error || 'revisa el canal'}`, r.sent?.status === 'sent' ? 'success' : 'error');
      else toast('El asistente dejó esta conversación: ahora la atiende una persona');
    } catch (e: any) { toast(e.message, 'error'); }
  }
  const live = b && ['active', 'paused'].includes(b.status);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(!open)} title="Asistente de bienes raíces"
        className={clsx('flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold ring-1', live ? 'bg-teal-50 text-teal-800 ring-teal-200' : 'text-stone-500 ring-stone-300')}>
        <Home className="size-3.5" /><span className="hidden sm:inline">{st ? st.label : 'Asistente WhatsApp'}</span>
      </button>
      {open && (<>
        <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
        <div className="anim-fade absolute right-0 z-20 mt-1 w-72 overflow-hidden rounded-xl border border-stone-200 bg-white py-1 text-sm shadow-xl">
          <p className="px-3 py-2 text-xs text-stone-500">
            {b ? <>Por {CH[b.channel] || b.channel} · {st?.label}{b.question ? ` · espera respuesta al texto ${b.question}` : ''}{b.reminders ? ` · ${b.reminders} recordatorio(s)` : ''}{b.reason ? `. Motivo: ${b.reason}` : ''}. Actualizado {relTime(b.updated_at)}.</>
              : 'El asistente hace las preguntas una por una: préstamo (precalificación) o, si está activo bienes raíces, compra, venta o inversión.'}
          </p>
          {b && b.deals.length > 0 && <a href={`/pipeline?p=${b.pipeline}&deal=${b.deals[0]}`} className="block px-3 py-2 hover:bg-stone-50">Ver oportunidad{b.deals.length > 1 ? 'es' : ''}</a>}
          {live && <button className="block w-full px-3 py-2 text-left hover:bg-stone-50" onClick={() => act('stop')}>Tomar la conversación (detener el asistente)</button>}
          {data.active && !live && ['whatsapp', 'sms', 'messenger', 'instagram'].map((c) => (<div key={c} className="border-t border-stone-100">
            <p className="px-3 pt-2 text-[11px] font-semibold uppercase tracking-wide text-stone-400">Por {CH[c]}</p>
            {data.business.loan && <button className="block w-full px-3 py-1.5 text-left hover:bg-stone-50" onClick={() => act('start', c, 'loan')}>💰 Préstamos ({data.names.loan}): precalificación</button>}
            {data.business.re && <button className="block w-full px-3 py-1.5 text-left hover:bg-stone-50" onClick={() => act('start', c)}>🏠 Bienes raíces ({data.names.re}): comprar, vender o invertir</button>}
          </div>))}
        </div>
      </>)}
    </div>
  );
}

const GROUPS: [string, number, number][] = [
  ['Préstamos (precalificación)', 60, 73],
  ['Lo primero', 1, 2], ['Inicio de la conversación', 3, 12], ['Si compra para vivir', 13, 22], ['Si compra para invertir', 23, 42], ['Si vende', 43, 51], ['Cierres y otros mensajes', 52, 59],
];
/** One business: its switch, assistant name and approval count. */
function BizCard({ k, b, company, onSave }: { k: 'loan' | 're'; b: Biz; company: string; onSave: (p: Record<string, unknown>) => void }) {
  const [name, setName] = useState(b.name);
  useEffect(() => setName(b.name), [b.name]);
  const left = b.counts.total - b.counts.approved;
  return (
    <div className={clsx('space-y-3 rounded-xl p-4 ring-1', b.active ? 'bg-teal-50/50 ring-teal-200' : 'bg-stone-50 ring-stone-200')}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold">{k === 'loan' ? '💰 Préstamos' : '🏠 Bienes raíces'}</p>
          <p className="text-xs text-stone-500">{company}</p>
        </div>
        <Switch label={false} on={b.active} disabled={!b.approved} onChange={(v) => onSave({ [`on_${k}`]: v })} />
      </div>
      <p className="text-sm font-medium">{b.active ? 'Encendido: responde a los clientes' : 'Apagado'}</p>
      <Badge tone={left ? 'amber' : 'green'}>{b.counts.approved} de {b.counts.total} textos aprobados</Badge>
      {left > 0 && <p className="text-xs text-stone-600">Para encenderlo, aprueben sus textos abajo (filtro “{k === 'loan' ? 'Préstamos' : 'Bienes raíces'}: pendientes”).</p>}
      <Field label="Nombre del asistente" hint={`Se presenta así: “Soy ${name || b.default_name}, asistente virtual de ${company}”.`}>
        <Input value={name} maxLength={40} placeholder={b.default_name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() !== b.name && onSave({ [`name_${k}`]: name })} />
      </Field>
    </div>
  );
}

const ST_BADGE = { approved: <Badge tone="green">Aprobado</Badge>, change: <Badge tone="amber">Por cambiar</Badge>, review: <Badge tone="gray">Por revisar</Badge> };

/** Ajustes → Asistente TVRE. */
export default function TvreBotSettings() {
  const toast = useToast();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['tvre-bot'], queryFn: () => api.get<BotState>('/api/tvre-bot') });
  const [edit, setEdit] = useState<Text | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'loan' | 're'>('all');
  const [cfg, setCfg] = useState<BotState['settings'] | null>(null);
  useEffect(() => { if (data && !cfg) setCfg(data.settings); }, [data, cfg]);
  if (!data || !cfg) return <PageLoader />;
  const set = (d: BotState) => qc.setQueryData(['tvre-bot'], d);
  async function status(t: Text, s: Text['status'], note?: string) {
    try { set(await api.put<BotState>(`/api/tvre-bot/texts/${t.id}/status`, { status: s, note })); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function saveCfg(patch: Partial<BotState['settings']> | Record<string, unknown>) {
    try { const d = await api.put<BotState>('/api/tvre-bot/settings', patch); set(d); setCfg(d.settings); toast('Guardado'); } catch (e: any) { toast(e.message, 'error'); }
  }
  const shown = data.texts.filter((t) => filter === 'all' || (t.use === 'send' && t.status !== 'approved' && (filter === 'pending' || data.business[filter].required.includes(t.id))));

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title={<span className="flex items-center gap-2"><Home className="size-5 text-gold-600" />Asistente de WhatsApp: préstamos y bienes raíces</span>}
          subtitle={`Hace una pregunta por mensaje. Préstamos: precalifica al cliente y actualiza su préstamo con programa sugerido y puntaje. Bienes raíces: lo clasifica (comprador, inversionista o vendedor) y crea la oportunidad en el pipeline de ${data.company}. Cada negocio tiene su propio interruptor, su propio nombre de asistente y sus propios textos por aprobar.`} />
        <div className="space-y-4 px-5 pb-5">
          {!data.module && <p className="rounded-lg bg-stone-50 px-3 py-2 text-sm text-stone-700 ring-1 ring-stone-200">El módulo de bienes raíces está apagado: el asistente solo hace la precalificación del préstamo y solo hay que aprobar esos textos.</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {(['loan', 're'] as const).filter((k) => k === 'loan' || data.module).map((k) => <BizCard key={k} k={k} b={data.business[k]} company={k === 'loan' ? data.company_tvl : data.company} onSave={saveCfg} />)}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {data.counts.change > 0 && <Badge tone="amber">{data.counts.change} textos por cambiar</Badge>}
            {data.stats.map((s) => <Badge key={s.status} tone={STATUS[s.status]?.tone || 'gray'}>{STATUS[s.status]?.label || s.status}: {s.n} (30 días)</Badge>)}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Canales donde responde">
              <div className="flex flex-wrap gap-3 pt-1">
                {Object.entries(CH).map(([k, l]) => (
                  <label key={k} className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={cfg.channels.includes(k)}
                    onChange={(e) => saveCfg({ channels: e.target.checked ? [...cfg.channels, k] : cfg.channels.filter((x) => x !== k) })} />{l}</label>
                ))}
              </div>
            </Field>
            <Field label="Pregunta el idioma" hint="Texto 12. Si lo apagas, sigue en el idioma del cliente.">
              <div className="pt-1"><Switch on={cfg.ask_lang} onChange={(v) => saveCfg({ ask_lang: v })} /></div>
            </Field>
            <Field label="Palabras que abren la precalificación del préstamo" hint="Separadas por coma. Ej. préstamo, hipoteca, refinanciar." className="md:col-span-2">
              <Input value={cfg.loan_keywords} onChange={(e) => setCfg({ ...cfg, loan_keywords: e.target.value })} onBlur={() => cfg.loan_keywords !== data.settings.loan_keywords && saveCfg({ loan_keywords: cfg.loan_keywords })} />
            </Field>
            <Field label={data.module ? 'Palabras que abren el menú general (comprar, vender, préstamo)' : 'Otras palabras que lo activan'} hint="Separadas por coma. Si el mensaje del cliente las contiene, empieza el asistente. También puedes iniciarlo desde Conversaciones." className="md:col-span-2">
              <Input value={cfg.keywords} onChange={(e) => setCfg({ ...cfg, keywords: e.target.value })} onBlur={() => cfg.keywords !== data.settings.keywords && saveCfg({ keywords: cfg.keywords })} />
            </Field>
            <Field label="Horas de espera antes de recordar" hint="Los recordatorios solo salen entre 9 am y 8 pm.">
              <Input type="number" min={1} max={72} value={cfg.wait_h} onChange={(e) => setCfg({ ...cfg, wait_h: Number(e.target.value) })} onBlur={() => saveCfg({ wait_h: cfg.wait_h })} />
            </Field>
            <Field label="Recordatorios como máximo" hint="Después queda en pausa hasta que el cliente vuelva a escribir.">
              <Select value={cfg.reminders} onChange={(e) => saveCfg({ reminders: Number(e.target.value) })}>{[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}</Select>
            </Field>
            <Field label="Plantilla de Meta para el texto 2 (español)" hint="Pasadas 24 h, WhatsApp solo deja enviar una plantilla aprobada (categoría Utility). Formato: nombre|idioma, ej. tvre_pendiente|es">
              <Input value={cfg.tpl_es} placeholder="tvre_pendiente|es" onChange={(e) => setCfg({ ...cfg, tpl_es: e.target.value })} onBlur={() => cfg.tpl_es !== data.settings.tpl_es && saveCfg({ tpl_es: cfg.tpl_es })} />
            </Field>
            <Field label="Plantilla de Meta para el texto 2 (inglés)" hint="Ej. tvre_pending|en_US. Vacío: usa la de español.">
              <Input value={cfg.tpl_en} placeholder="tvre_pending|en_US" onChange={(e) => setCfg({ ...cfg, tpl_en: e.target.value })} onBlur={() => cfg.tpl_en !== data.settings.tpl_en && saveCfg({ tpl_en: cfg.tpl_en })} />
            </Field>
            {data.module && <>
              <Field label="Plantilla de préstamos para el texto 2 (español)" hint="Opcional: plantilla con el nombre de la empresa de préstamos. Vacío: usa la de arriba.">
                <Input value={cfg.tpl_loan_es} placeholder="tvl_pendiente|es" onChange={(e) => setCfg({ ...cfg, tpl_loan_es: e.target.value })} onBlur={() => cfg.tpl_loan_es !== data.settings.tpl_loan_es && saveCfg({ tpl_loan_es: cfg.tpl_loan_es })} />
              </Field>
              <Field label="Plantilla de préstamos para el texto 2 (inglés)" hint="Ej. tvl_pending|en_US.">
                <Input value={cfg.tpl_loan_en} placeholder="tvl_pending|en_US" onChange={(e) => setCfg({ ...cfg, tpl_loan_en: e.target.value })} onBlur={() => cfg.tpl_loan_en !== data.settings.tpl_loan_en && saveCfg({ tpl_loan_en: cfg.tpl_loan_en })} />
              </Field>
            </>}
          </div>
        </div>
      </Card>

      <Simulator />

      <Card>
        <CardHeader title={<span className="flex items-center gap-2"><MessageSquareText className="size-5 text-gold-600" />Textos del asistente</span>}
          subtitle="Reglas al corregir: en las opciones numeradas pueden cambiar las palabras, pero no la cantidad ni el orden. Ningún texto promete precios, aprobaciones ni plazos, ni pide seguro social, identificación, datos bancarios o de crédito. {asistente} y {empresa} = nombre del asistente y empresa de bienes raíces, {asistente_tvl} y {empresa_tvl} = los de préstamos, {nmls} = número NMLS, {agendar} = enlace para agendar. Ningún texto da tasas ni pagos."
          action={<Select value={filter} onChange={(e) => setFilter(e.target.value as any)} className="w-56"><option value="all">Todos</option><option value="pending">Solo pendientes</option><option value="loan">Préstamos: pendientes</option>{data.module && <option value="re">Bienes raíces: pendientes</option>}</Select>} />
        <div className="space-y-6 px-5 pb-5">
          {GROUPS.map(([g, a, z]) => {
            const items = shown.filter((t) => t.id >= a && t.id <= z);
            if (!items.length) return null;
            return (
              <div key={g}>
                <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-stone-500">{g}</h3>
                <div className="space-y-2">
                  {items.map((t) => (
                    <div key={t.id} className="rounded-xl p-3 ring-1 ring-stone-200">
                      <div className="mb-1.5 flex flex-wrap items-center gap-2">
                        <span className="grid size-6 place-items-center rounded-full bg-ink-950 text-xs font-bold text-white">{t.id}</span>
                        <span className="text-sm font-medium text-stone-700">{t.when}</span>
                        <span className="ml-auto flex items-center gap-2">
                          {t.use === 'send' ? ST_BADGE[t.status] : <Badge tone="gray">{t.use === 'ref' ? 'Solo referencia' : 'Pendiente (anuncios)'}</Badge>}
                          {t.edited && <Badge tone="blue">Editado</Badge>}
                        </span>
                      </div>
                      <div className="grid gap-2 text-sm md:grid-cols-2">
                        <p className="whitespace-pre-wrap rounded-lg bg-stone-50 px-3 py-2"><span className="mr-1 text-xs font-bold text-stone-400">ES</span>{t.es}</p>
                        <p className="whitespace-pre-wrap rounded-lg bg-stone-50 px-3 py-2"><span className="mr-1 text-xs font-bold text-stone-400">EN</span>{t.en}</p>
                      </div>
                      {t.note && <p className="mt-1.5 text-xs text-amber-800">💬 {t.note}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Button size="sm" icon={<Pencil className="size-3.5" />} onClick={() => setEdit(t)}>Corregir</Button>
                        {t.use === 'send' && t.status !== 'approved' && <Button size="sm" variant="primary" icon={<CheckCircle2 className="size-3.5" />} onClick={() => status(t, 'approved')}>Aprobar</Button>}
                        {t.use === 'send' && t.status !== 'change' && <Button size="sm" variant="ghost" icon={<AlertTriangle className="size-3.5" />} onClick={() => { const n = prompt('¿Qué hay que cambiar? (comentario)'); if (n !== null) status(t, 'change', n); }}>Por cambiar</Button>}
                        {t.by && <span className="text-xs text-stone-400">{t.status === 'approved' ? 'Aprobó' : 'Marcó'} {t.by} · {relTime(t.at!)}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      {edit && <EditText t={edit} onClose={() => setEdit(null)} onSaved={(d) => { set(d); setEdit(null); }} />}
    </div>
  );
}

function EditText({ t, onClose, onSaved }: { t: Text; onClose: () => void; onSaved: (d: BotState) => void }) {
  const toast = useToast();
  const [es, setEs] = useState(t.es);
  const [en, setEn] = useState(t.en);
  async function save() {
    try { onSaved(await api.put<BotState>(`/api/tvre-bot/texts/${t.id}`, { es, en })); toast('Texto guardado: queda por revisar'); } catch (e: any) { toast(e.message, 'error'); }
  }
  return (
    <Modal open onClose={onClose} title={`Texto ${t.id} · ${t.when}`} size="lg"
      footer={<><Button icon={<RotateCcw className="size-4" />} onClick={() => { setEs(t.default_es); setEn(t.default_en); }}>Volver al original</Button><Button onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}>
      <div className="space-y-4">
        <Field label="Español"><Textarea rows={4} value={es} onChange={(e) => setEs(e.target.value)} /></Field>
        <Field label="English"><Textarea rows={4} value={en} onChange={(e) => setEn(e.target.value)} /></Field>
        <p className="text-xs text-stone-500">Al guardar, el texto queda <b>Por revisar</b> y hay que aprobarlo de nuevo. Si el asistente estaba encendido y este texto se envía, se apaga hasta que lo aprueben.</p>
      </div>
    </Modal>
  );
}

type SimMsg = { from: 'bot' | 'me' | 'sys'; text: string };
/** Runs the conversation without sending or saving anything. */
function Simulator() {
  const toast = useToast();
  const [state, setState] = useState<any>(null);
  const [msgs, setMsgs] = useState<SimMsg[]>([]);
  const [text, setText] = useState('');
  const [lang, setLang] = useState<'es' | 'en'>('es');
  const [entry, setEntry] = useState<'menu' | 'loan'>('menu');
  const [data, setData] = useState<Record<string, any>[]>([]);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [msgs]);
  async function step(input: string | null, st: any = state) {
    try {
      const r = await api.post<{ state: any; replies: { id: number; text: string }[]; events: any[]; data: Record<string, any>[] }>('/api/tvre-bot/simulate', { state: st, text: input, lang, entry });
      const sys: SimMsg[] = r.events.flatMap((e) => e.type === 'op' ? [{ from: 'sys' as const, text: `Se crea la oportunidad: ${({ BUY_HOME: 'comprador de vivienda', BUY_INV: 'comprador inversionista', SELL: 'vendedor' } as any)[e.route]}` }]
        : e.type === 'handoff' ? [{ from: 'sys' as const, text: `Pasa a una persona: ${e.reason}` }] : e.type === 'finish' ? [{ from: 'sys' as const, text: e.outcome === 'qualified' ? 'Terminó: quiere consulta → tarea para el equipo' : 'Terminó: queda en seguimiento' }]
        : e.type === 'optout' ? [{ from: 'sys' as const, text: 'Baja registrada: no recibe más mensajes automáticos' }] : []);
      setMsgs((m) => [...m, ...(input !== null ? [{ from: 'me' as const, text: input }] : []), ...r.replies.map((x) => ({ from: 'bot' as const, text: `[${x.id}] ${x.text}` })), ...sys]);
      setState(r.state); setData(r.data);
    } catch (e: any) { toast(e.message, 'error'); }
  }
  function reset() { setMsgs([]); setState(null); setData([]); step(null, null); }
  const done = state?.done;
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><Play className="size-5 text-gold-600" />Probar la conversación</span>}
        subtitle="Escribe como si fueras el cliente. No se envía ni se guarda nada. Responde con el número o con palabras."
        action={<div className="flex flex-wrap gap-2"><Select value={entry} onChange={(e) => setEntry(e.target.value as any)} className="w-56"><option value="menu">Empieza por el menú</option><option value="loan">Empieza por préstamo</option></Select><Select value={lang} onChange={(e) => setLang(e.target.value as any)} className="w-32"><option value="es">Español</option><option value="en">English</option></Select><Button icon={<RotateCcw className="size-4" />} onClick={reset}>{msgs.length ? 'Reiniciar' : 'Empezar'}</Button></div>} />
      {msgs.length > 0 && (
        <div className="grid gap-4 px-5 pb-5 lg:grid-cols-[1fr_280px]">
          <div>
            <div ref={box} className="h-96 space-y-2 overflow-y-auto rounded-xl bg-[#efeae2] p-3">
              {msgs.map((m, i) => m.from === 'sys'
                ? <p key={i} className="mx-auto w-fit rounded-full bg-white/80 px-3 py-1 text-center text-xs text-stone-600">{m.text}</p>
                : <div key={i} className={clsx('max-w-[85%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm shadow-sm', m.from === 'me' ? 'ml-auto bg-[#d9fdd3]' : 'bg-white')}>{m.text}</div>)}
            </div>
            <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!text.trim() || done) return; step(text.trim()); setText(''); }}>
              <Input value={text} disabled={done} onChange={(e) => setText(e.target.value)} placeholder={done ? 'Conversación terminada: reinicia para probar otra' : 'Respuesta del cliente…'} />
              <Button variant="primary" icon={<Send className="size-4" />} disabled={done}>Enviar</Button>
            </form>
          </div>
          <div className="space-y-3 text-sm">
            <p className="font-semibold text-stone-700">Lo que se guarda en la oportunidad</p>
            {!data.length && <p className="text-stone-500">Aparece cuando el cliente elige qué necesita.</p>}
            {data.map((d, i) => (
              <dl key={i} className="space-y-1 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
                {Object.entries(d).map(([k, v]) => <div key={k}><dt className="text-xs text-stone-500">{k.replace(/_/g, ' ')}</dt><dd className="font-medium">{String(v)}</dd></div>)}
              </dl>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
