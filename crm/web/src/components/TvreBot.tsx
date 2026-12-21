import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { Home, Send, RotateCcw, CheckCircle2, AlertTriangle, Pencil, MessageSquareText, Play } from 'lucide-react';
import { api } from '../lib/api';
import { relTime } from '../lib/format';
import { Badge, Button, Card, CardHeader, Field, Input, Modal, PageLoader, Select, Switch, Tabs, Textarea, useToast } from './ui';

type Text = { id: number; when: string; es: string; en: string; use: 'send' | 'ref' | 'later'; edited: boolean; status: 'approved' | 'change' | 'review'; note: string; by: string | null; at: string | null; default_es: string; default_en: string };
type BotState = {
  texts: Text[]; required: number[]; counts: { approved: number; change: number; review: number; total: number };
  settings: { on: boolean; channels: string[]; keywords: string; loan_keywords: string; wait_h: number; reminders: number; ask_lang: boolean; tpl_es: string; tpl_en: string; tpl_loan_es: string; tpl_loan_en: string; test_phones: string };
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
  const [tab, setTab] = useState<'config' | 'test' | 'texts'>(() => (location.hash === '#pruebas' ? 'test' : 'config'));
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
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'config', label: 'Configuración' }, { key: 'test', label: '🧪 Panel de pruebas' }, { key: 'texts', label: 'Textos', count: data.counts.total - data.counts.approved || undefined }]} />
      {tab === 'test' && <TestPanel module={data.module} testPhones={data.settings.test_phones} onSaveCfg={saveCfg} onEdit={(id) => setEdit(data.texts.find((t) => t.id === id) || null)} />}
      {tab === 'config' && <Card>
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
      </Card>}

      {tab === 'texts' && <Card>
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
      </Card>}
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

type SimMsg = { from: 'bot' | 'me' | 'sys'; text: string; id?: number; status?: string };
type SimRes = { state: any; trigger: 'loan' | 're' | null; business?: 'loan' | 're'; name?: string; company?: string; live?: boolean; replies: { id: number; text: string; status?: string }[]; options: { n: number; label: string }[]; events: any[]; data: Record<string, any>[] };
type Scenario = { key: string; group: 'loan' | 're' | 'special'; label: string; first: string; answers: Record<string, string>; lang?: 'es' | 'en'; channel?: string };
const SCENARIOS: Scenario[] = [
  { key: 'buy', group: 'loan', label: '💰 Préstamo para comprar casa', first: 'Hola, quiero un préstamo para comprar casa', answers: { L01: '1', L02: '1', L03: 'FL', L08: '2', L08b: '1', L10: '1' } },
  { key: 'refi', group: 'loan', label: '🔄 Refinanciamiento cash-out', first: 'Hola, quiero refinanciar mi casa', answers: { L01: '3', L02: '1', L03: 'FL', L06: '2', L10: '1' } },
  { key: 'self', group: 'loan', label: '💼 Refinanciar siendo self-employed', first: 'Quiero refinanciar, soy independiente', answers: { L01: '2', L02: '1', L03: 'FL', L06: '2', L10: '1' } },
  { key: 'dscr', group: 'loan', label: '📈 Inversionista DSCR', first: 'Necesito un préstamo DSCR', answers: { L01: '1', L02: '2', L03: 'TX', L10: '2' } },
  { key: 'const', group: 'loan', label: '🏗️ Préstamo de construcción', first: 'Necesito un préstamo de construcción', answers: { L01: '4', L02: '1', L03: 'FL', L10: '1' } },
  { key: 'flip', group: 'loan', label: '🔨 Préstamo Fix & Flip', first: 'Busco un préstamo para fix and flip', answers: { L01: '5', L02: '2', L03: 'FL', L10: '1' } },
  { key: 'later', group: 'loan', label: '⏳ Contesta “Después” al final', first: 'Hola, quiero un préstamo', answers: { L01: '1', L03: 'FL', L10: '2' } },
  { key: 'home', group: 're', label: '🏠 Comprador de vivienda', first: 'Hola, quiero comprar casa', answers: { Q00: '1', Q01: '1', B02: 'Orlando, FL' } },
  { key: 'cross', group: 're', label: '🏠➜💰 Comprador que pide ayuda con el préstamo', first: 'Hola, quiero comprar casa', answers: { Q00: '1', Q01: '1', B02: 'Orlando, FL', B06: '3', F01: '1', B09: '1', L03: 'FL', L10: '1' } },
  { key: 'inv', group: 're', label: '📊 Inversionista que necesita financiamiento', first: 'Hola, quiero comprar casa', answers: { Q00: '1', Q01: '2', I05: '2', F01: '1', I09: '1', L03: 'FL', L10: '1' } },
  { key: 'sellok', group: 're', label: '🏡 Vendedor sin agente', first: 'Quiero vender mi casa', answers: { Q00: '2', S02: 'Miami, FL', S05: '450K' } },
  { key: 'sell', group: 're', label: '🏡 Vendedor que ya tiene agente', first: 'Quiero vender mi casa', answers: { Q00: '2', S08: '2' } },
  { key: 'both', group: 're', label: '🔁 Quiere comprar y vender', first: 'Quiero vender mi casa', answers: { Q00: '3', Q02: '2', Q01: '1', S02: 'Miami, FL', B02: 'Orlando, FL' } },
  { key: 'menu4', group: 're', label: '4️⃣ Menú → opción 4 (préstamo)', first: 'Hola, quiero comprar casa', answers: { Q00: '4', L01: '1', L02: '1', L03: 'FL', L10: '1' } },
  { key: 'en', group: 'special', label: '🇺🇸 Cliente que escribe en inglés', first: 'Hi, I need a mortgage loan', lang: 'en', answers: { L: '2', L01: '2', L02: '1', L03: 'FL', L06: '1', L10: '1' } },
  { key: 'words', group: 'special', label: '🔤 Responde con palabras, no con números', first: 'Hola, quiero un préstamo', answers: { L: 'español', L01: 'refinanciar', L02: 'vivienda', L03: 'Florida', L04: 'no sé', L06: '1099', L09: 'pronto', L10: 'sí' } },
  { key: 'miss', group: 'special', label: '❓ No se le entiende dos veces', first: 'Hola, quiero un préstamo', answers: { L01: 'mmm no sé qué poner' } },
  { key: 'msgr', group: 'special', label: '💬 Messenger sin teléfono', first: 'Hola, quiero un préstamo', channel: 'messenger', answers: { L01: '1', L02: '1', L03: 'FL', L10: '1' } },
  { key: 'human', group: 'special', label: '🙋 Pide hablar con una persona', first: 'Hola, quiero un préstamo', answers: { L01: 'quiero hablar con una persona' } },
  { key: 'stop', group: 'special', label: '⛔ Escribe STOP', first: 'Hola, quiero un préstamo', answers: { L01: 'STOP' } },
];
const GROUP_LABEL = { loan: 'Préstamos', re: 'Bienes raíces', special: 'Situaciones especiales' };
const FREE: Record<string, string> = { N: 'Ana Prueba', C: '305 555 0100', B05: '3' };
const ROUTE: Record<string, string> = { BUY_HOME: 'comprador de vivienda', BUY_INV: 'comprador inversionista', SELL: 'vendedor', LOAN: 'lead de préstamo' };
const STATUS_TXT: Record<string, string> = { approved: 'Aprobado', change: 'Por cambiar', review: 'Por revisar' };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Ajustes → Asistente WhatsApp → Panel de pruebas: chat like a client, quick scenarios and real tests from the team's phones. */
type Check = {
  connection: { meta_cloud: boolean; meta_webhook: boolean; twilio: boolean; webhook_meta: string; webhook_twilio: string };
  channel_on: boolean; phones: number; last_any_in: string | null; optout: boolean;
  last_in: null | { at: string; body: string }; last_bot: null | { at: string; body: string; status: string; error: string | null };
  session: null | { status: string; reason: string | null; at: string };
};
/** Step-by-step check of a real test: where the message stopped. */
function TestCheck() {
  const { data, refetch, isFetching } = useQuery({ queryKey: ['tvre-bot-check'], queryFn: () => api.get<Check>('/api/tvre-bot/test-check'), refetchInterval: 15000 });
  if (!data) return null;
  const c = data.connection;
  const connected = (c.meta_cloud && c.meta_webhook) || c.twilio;
  const sent = data.last_bot && data.last_bot.status !== 'not_sent';
  const steps: { ok: boolean | null; title: string; detail: string }[] = [
    { ok: connected, title: 'WhatsApp principal conectado al CRM', detail: connected ? (c.meta_cloud ? 'Conectado por Meta (WhatsApp Cloud API).' : 'Conectado por Twilio.')
      : c.meta_cloud && !c.meta_webhook ? 'Falta el webhook de Meta: en Entorno faltan META_APP_SECRET y META_VERIFY_TOKEN.'
      : 'No hay número de WhatsApp conectado. Sin esto los mensajes de WhatsApp no llegan al CRM y el asistente no puede contestar. Hay que conectar el número principal (Meta WhatsApp Cloud API o Twilio).' },
    { ok: data.channel_on, title: 'WhatsApp marcado en "Canales donde responde"', detail: data.channel_on ? 'Sí.' : 'Márcalo en la pestaña Configuración.' },
    { ok: data.phones > 0, title: 'Número de prueba guardado', detail: data.phones ? `${data.phones} número(s).` : 'Escribe tu número arriba y haz clic fuera del campo para guardarlo.' },
    { ok: data.last_in ? true : connected ? false : null, title: 'Tu mensaje llegó al CRM', detail: data.last_in ? `${relTime(data.last_in.at)}: “${data.last_in.body}”`
      : connected ? `No ha llegado ningún mensaje de tu número.${data.last_any_in ? ` (El último WhatsApp de cualquier cliente llegó ${relTime(data.last_any_in)}.)` : ' Ningún WhatsApp ha llegado nunca: revisa que el webhook esté configurado con esta dirección: ' + (c.meta_cloud ? c.webhook_meta : c.webhook_twilio)}` : 'Primero conecta WhatsApp.' },
    { ok: data.last_bot ? !!sent : data.last_in ? false : null, title: 'El asistente contestó', detail: data.last_bot ? (sent ? `${relTime(data.last_bot.at)}: “${data.last_bot.body}”` : `Intentó contestar pero WhatsApp rechazó el envío: ${data.last_bot.error || 'sin detalle'}`)
      : data.last_in ? 'Llegó tu mensaje pero no contestó: escribe una frase con palabra clave (ej. “quiero un préstamo”) o toca “Reiniciar mis pruebas”.' : 'Pendiente.' },
  ];
  return (
    <div className="space-y-2 rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200">
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold text-stone-700">Revisar mi prueba real</p>
        <Button icon={<RotateCcw className="size-4" />} disabled={isFetching} onClick={() => refetch()}>Revisar de nuevo</Button>
      </div>
      {steps.map((st, i) => (
        <div key={i} className="flex gap-2 text-sm">
          <span className="w-5 shrink-0 text-center">{st.ok === true ? '✅' : st.ok === false ? '❌' : '⏳'}</span>
          <div className="min-w-0"><p className="font-medium">{st.title}</p><p className="break-words text-stone-600">{st.detail}</p></div>
        </div>
      ))}
      {data.optout && <p className="text-sm text-amber-700">Tu número quedó dado de baja (STOP). Toca “Reiniciar mis pruebas” para quitarla.</p>}
      {data.session && <p className="text-xs text-stone-500">Última conversación de prueba: {({ active: 'en curso', paused: 'en pausa', human: 'pasó a una persona', done: 'terminó', optout: 'de baja' } as Record<string, string>)[data.session.status] || data.session.status}{data.session.reason ? ` (${data.session.reason})` : ''}, {relTime(data.session.at)}.</p>}
    </div>
  );
}

function TestPanel({ module, testPhones, onSaveCfg, onEdit }: { module: boolean; testPhones: string; onSaveCfg: (p: Record<string, unknown>) => void; onEdit: (id: number) => void }) {
  const toast = useToast();
  const [start, setStart] = useState<'auto' | 'loan' | 'menu'>('auto');
  const [channel, setChannel] = useState('whatsapp');
  const [lang, setLang] = useState<'es' | 'en'>('es');
  const [needName, setNeedName] = useState(true);
  const [state, setState] = useState<any>(null);
  const [head, setHead] = useState<{ name: string; company: string; live: boolean; business: 'loan' | 're' } | null>(null);
  const [msgs, setMsgs] = useState<SimMsg[]>([]);
  const [opts, setOpts] = useState<SimRes['options']>([]);
  const [data, setData] = useState<Record<string, any>[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [phones, setPhones] = useState(testPhones);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }); }, [msgs]);
  useEffect(() => setPhones(testPhones), [testPhones]);

  async function call(input: string | null, st: any, entry: string, ov: { lang?: string; channel?: string } = {}): Promise<SimRes | null> {
    try {
      return await api.post<SimRes>('/api/tvre-bot/simulate', { state: st, text: input, lang: ov.lang || lang, entry, channel: ov.channel || channel, needName });
    } catch (e: any) { toast(e.message, 'error'); return null; }
  }
  function apply(input: string | null, r: SimRes) {
    const sys: SimMsg[] = [];
    const intro: SimMsg[] = r.trigger ? [{ from: 'sys', text: `Este mensaje lo contesta el asistente de ${r.trigger === 'loan' ? 'préstamos' : 'bienes raíces'} (${r.name})` }] : [];
    for (const e of r.events) {
      if (e.type === 'op') sys.push({ from: 'sys', text: e.route === 'LOAN' ? '📋 Se actualiza el préstamo del cliente (lead de financiamiento)' : `📋 Se crea la oportunidad: ${ROUTE[e.route] || e.route}` });
      if (e.type === 'handoff') sys.push({ from: 'sys', text: `🙋 Pasa a una persona: ${e.reason}` });
      if (e.type === 'finish') sys.push({ from: 'sys', text: e.outcome === 'qualified' ? '✅ Terminó: pidió consulta → tarea y aviso para el equipo' : '✅ Terminó: queda en seguimiento' });
      if (e.type === 'optout') sys.push({ from: 'sys', text: '⛔ Baja registrada: no recibe más mensajes automáticos' });
    }
    setMsgs((m) => [...m, ...(input !== null ? [{ from: 'me' as const, text: input }] : []), ...intro, ...r.replies.map((x) => ({ from: 'bot' as const, text: x.text, id: x.id, status: x.status })), ...sys]);
    setState(r.state); setOpts(r.options); setData(r.data);
    if (r.name) setHead({ name: r.name, company: r.company || '', live: !!r.live, business: r.business || 'loan' });
  }
  /** Sends one client message: the first one opens the conversation. */
  async function send(input: string, st: any = state): Promise<SimRes | null> {
    if (!st) {
      if (start === 'auto') {
        const r = await call(input, null, 'auto');
        if (!r) return null;
        if (!r.trigger) { setMsgs((m) => [...m, { from: 'me', text: input }, { from: 'sys', text: 'Este mensaje no activa el asistente: no tiene ninguna palabra clave. Agrégala en Configuración o prueba con otra frase.' }]); return null; }
        apply(input, r); return r;
      }
      const r = await call(null, null, start === 'loan' ? 'loan' : 'menu');
      if (r) apply(null, r);
      return r;
    }
    const r = await call(input, st, '');
    if (r) apply(input, r);
    return r;
  }
  function reset() { setMsgs([]); setState(null); setOpts([]); setData([]); setHead(null); }
  async function openFromButton() { reset(); await send('', null); }
  async function runScenario(sc: Scenario) {
    reset(); setBusy(true);
    const ov = { lang: sc.lang || 'es', channel: sc.channel || 'whatsapp' };
    setLang(ov.lang as 'es' | 'en'); setChannel(ov.channel); setStart('auto');
    try {
      let r = await call(sc.first, null, 'auto', ov);
      if (!r || !r.trigger) { setMsgs([{ from: 'me', text: sc.first }, { from: 'sys', text: 'La frase de este escenario no activa el asistente con las palabras clave actuales (o ese negocio está apagado en el módulo).' }]); return; }
      apply(sc.first, r);
      for (let i = 0; i < 40 && r && r.state && !r.state.done && r.state.q; i++) {
        await sleep(450);
        const q = r.state.q as string;
        const ans = sc.answers[q] ?? FREE[q] ?? (r.options.length ? '1' : 'Prueba');
        const st = r.state;
        r = await call(ans, st, '', ov);
        if (r) apply(ans, r);
      }
    } finally { setBusy(false); }
  }
  async function resetPhones() {
    try { const r = await api.post<{ n: number }>('/api/tvre-bot/test-reset', {}); toast(`Listo: ${r.n} conversación(es) de prueba reiniciadas`); } catch (e: any) { toast(e.message, 'error'); }
  }
  const done = state?.done;
  const started = msgs.length > 0;
  const initials = (head?.name || '?').slice(0, 1).toUpperCase();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title={<span className="flex items-center gap-2"><Play className="size-5 text-gold-600" />Panel de pruebas</span>}
          subtitle="Escribe como si fueras el cliente y mira cómo contesta el asistente. No se envía ni se guarda nada, funciona aunque esté apagado y muestra textos aprobados o pendientes." />
        <div className="grid gap-5 px-5 pb-5 lg:grid-cols-[240px_minmax(0,1fr)_280px]">
          {/* settings and scenarios */}
          <div className="space-y-4 text-sm">
            <Field label="Cómo empieza" hint="Como cliente real: el primer mensaje y sus palabras clave deciden qué negocio contesta.">
              <Select value={start} disabled={started} onChange={(e) => setStart(e.target.value as any)}>
                <option value="auto">Como cliente real</option>
                <option value="loan">Préstamos (botón)</option>
                {module && <option value="menu">Bienes raíces (menú)</option>}
              </Select>
            </Field>
            <Field label="Canal">
              <Select value={channel} disabled={started} onChange={(e) => setChannel(e.target.value)}>{Object.entries(CH).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
            </Field>
            <Field label="Idioma del cliente">
              <Select value={lang} disabled={started} onChange={(e) => setLang(e.target.value as any)}><option value="es">Español</option><option value="en">English</option></Select>
            </Field>
            <label className="flex items-center gap-2"><input type="checkbox" checked={needName} disabled={started} onChange={(e) => setNeedName(e.target.checked)} />Cliente nuevo (pregunta el nombre)</label>
            <div className="flex gap-2">
              {start !== 'auto' && !started && <Button variant="primary" icon={<Play className="size-4" />} onClick={openFromButton}>Empezar</Button>}
              {started && <Button icon={<RotateCcw className="size-4" />} disabled={busy} onClick={reset}>Nueva prueba</Button>}
            </div>
            <div className="space-y-2 border-t border-stone-200 pt-4">
              <p className="font-semibold text-stone-700">Escenarios rápidos</p>
              <p className="text-xs text-stone-500">Se contestan solos, paso a paso.</p>
              {(['loan', 're', 'special'] as const).filter((g) => g !== 're' || module).map((g) => (
                <div key={g} className="space-y-1.5 pt-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">{GROUP_LABEL[g]}</p>
                  {SCENARIOS.filter((sc) => sc.group === g).map((sc) => (
                    <button key={sc.key} type="button" disabled={busy} onClick={() => runScenario(sc)} className="block w-full rounded-lg px-3 py-1.5 text-left text-[13px] ring-1 ring-stone-200 hover:bg-stone-50 disabled:opacity-50">{sc.label}</button>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* phone */}
          <div className="mx-auto w-full max-w-md">
            <div className="overflow-hidden rounded-[28px] border-[6px] border-ink-950 bg-[#efeae2] shadow-xl">
              <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3 text-white">
                <span className="grid size-9 place-items-center rounded-full bg-white/20 font-semibold">{initials}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{head ? `${head.name} · ${head.company}` : 'Asistente WhatsApp'}</p>
                  <p className="text-xs text-white/70">{head ? (head.live ? 'En vivo: encendido' : 'En vivo: apagado · solo prueba') : 'Prueba'}</p>
                </div>
              </div>
              <div ref={box} className="h-[460px] space-y-2 overflow-y-auto p-3">
                {!started && <p className="mx-auto mt-24 max-w-[80%] rounded-xl bg-white/80 p-3 text-center text-sm text-stone-600">{start === 'auto' ? 'Escribe el primer mensaje como lo haría un cliente, por ejemplo “Hola, quiero un préstamo para comprar casa”, o elige un escenario rápido.' : 'Toca “Empezar” o elige un escenario rápido.'}</p>}
                {msgs.map((m, i) => m.from === 'sys'
                  ? <p key={i} className="mx-auto w-fit max-w-[90%] rounded-lg bg-[#fff5c4] px-3 py-1 text-center text-xs text-stone-700 shadow-sm">{m.text}</p>
                  : (
                    <div key={i} className={clsx('max-w-[85%] rounded-xl px-3 py-2 text-sm shadow-sm', m.from === 'me' ? 'ml-auto bg-[#d9fdd3]' : 'bg-white')}>
                      <div className="whitespace-pre-wrap">{m.text}</div>
                      {m.id && (
                        <div className="mt-1 flex items-center justify-end gap-2 text-[11px] text-stone-400">
                          <span>Texto {m.id}</span>
                          <span className={m.status === 'approved' ? 'text-teal-600' : 'text-amber-600'}>{STATUS_TXT[m.status || 'review']}</span>
                          <button type="button" className="font-semibold text-stone-500 hover:text-ink-950" onClick={() => onEdit(m.id!)}>Corregir</button>
                        </div>
                      )}
                    </div>
                  ))}
              </div>
              {opts.length > 0 && !done && (
                <div className="flex flex-wrap gap-1.5 border-t border-black/5 bg-white/70 px-3 py-2">
                  {opts.map((o) => <button key={o.n} type="button" disabled={busy} onClick={() => send(String(o.n))} className="rounded-full bg-white px-3 py-1 text-xs font-medium text-[#075e54] ring-1 ring-[#075e54]/30 hover:bg-[#075e54] hover:text-white">{o.n}) {o.label}</button>)}
                </div>
              )}
              <form className="flex gap-2 bg-[#f0f2f5] p-2" onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (!t || done || busy) return; setText(''); send(t); }}>
                <Input value={text} disabled={done || busy || (start !== 'auto' && !started)} onChange={(e) => setText(e.target.value)} placeholder={done ? 'Conversación terminada: toca “Nueva prueba”' : 'Escribe como el cliente…'} />
                <Button variant="primary" icon={<Send className="size-4" />} disabled={done || busy}>Enviar</Button>
              </form>
            </div>
          </div>

          {/* what happens in the CRM */}
          <div className="space-y-3 text-sm">
            <p className="font-semibold text-stone-700">Lo que se guardaría en el CRM</p>
            {!data.some((d) => Object.keys(d).length) && <p className="text-stone-500">Aparece cuando el cliente elige qué necesita.</p>}
            {data.filter((d) => Object.keys(d).length).map((d, i) => (
              <dl key={i} className="space-y-1 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
                {Object.entries(d).map(([k, v]) => <div key={k}><dt className="text-xs text-stone-500">{k.replace(/_/g, ' ')}</dt><dd className="font-medium">{String(v)}</dd></div>)}
              </dl>
            ))}
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="📱 Probar en tu WhatsApp real"
          subtitle="Agrega los teléfonos del equipo. Desde esos números el asistente contesta de verdad, aunque esté apagado o le falten textos por aprobar. Los clientes no lo ven." />
        <div className="grid gap-4 px-5 pb-5 md:grid-cols-[1fr_auto] md:items-end">
          <Field label="Números de prueba" hint="Hasta 5, separados por coma, con código de área. Ej. 305 555 0100, 786 555 0199">
            <Input value={phones} onChange={(e) => setPhones(e.target.value)} onBlur={() => phones !== testPhones && onSaveCfg({ test_phones: phones })} placeholder="305 555 0100" />
          </Field>
          <Button icon={<RotateCcw className="size-4" />} onClick={resetPhones}>Reiniciar mis pruebas</Button>
          <div className="md:col-span-2"><TestCheck /></div>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-600 md:col-span-2">
            <li>Desde uno de esos números, escríbele al WhatsApp de la empresa una frase con palabra clave, por ejemplo “quiero un préstamo” o “quiero vender mi casa”.</li>
            <li>Contesta las preguntas. Todo queda en Conversaciones con la marca 💰 o 🏠, y se crean el préstamo, la oportunidad y las tareas como con un cliente real.</li>
            <li>Para repetir, toca “Reiniciar mis pruebas” y vuelve a escribir. También borra la baja si probaste STOP.</li>
          </ol>
        </div>
      </Card>
    </div>
  );
}
