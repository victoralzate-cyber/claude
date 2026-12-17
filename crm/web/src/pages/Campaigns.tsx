import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Mail, Plus, Send, FlaskConical, Info, Pencil, Trash2, Sparkles, TrendingDown, CalendarClock, BarChart3, X, Workflow, Pause, Play, Bot, Gauge, MousePointerClick, MailOpen, UserMinus, ExternalLink } from 'lucide-react';
import { api } from '../lib/api';
import { fdate, fdatetime } from '../lib/format';
import { Badge, Button, Card, CardHeader, Empty, Field, Input, Modal, PageLoader, Select, Stat, Textarea, useConfirm, useToast } from '../components/ui';

type Campaign = {
  id: number; subject: string; body: string; segment: string; status: 'draft' | 'scheduled' | 'sending' | 'sent'; total: number; sent: number; failed: number;
  created_at: string; sent_at?: string; scheduled_at?: string; by_name?: string; auto: number; opened: number; clicked: number; unsubscribed: number;
};
type Step = { delay_days: number; subject: string; body: string };
type Series = {
  id: number; name: string; segment: string; steps: Step[]; active: boolean; include_existing: boolean; created_at: string;
  people: { active: number; done: number; stopped: number }; mail: { sent: number; pending: number; opened: number; clicked: number; unsubscribed: number };
};
type Data = {
  segments: { key: string; label: string; count: number }[]; campaigns: Campaign[]; series: Series[]; address: string; footer: string; ai: boolean;
  mail: { limit: number; last24h: number; queued: number; blocker: string | null }; auto: Record<string, string>;
};

const STARTER = `Hola {nombre},

Este mes te comparto 3 cosas que te pueden ayudar:

1. Tasas: [escribe aquí cómo están las tasas y qué significa para comprar o refinanciar].
2. Consejo del mes: [por ejemplo, cómo subir tu crédito antes de aplicar].
3. Oportunidad: [un programa, un evento o una casa/deal destacado].

¿Quieres saber cuánto puedes comprar o si te conviene refinanciar? Pre-califícate en 2 minutos: {aplicar}

Un abrazo,
{asesor}`;
const monthName = () => new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' }).format(new Date());
const MARKET = (rate: string) => `Hola {nombre},

Este es tu Reporte del mercado de ${monthName()} 🏡

• Tasas: este mes las tasas a 30 años para un buen perfil rondan ${rate ? rate + '%' : '[tasa]'} (promedio aproximado; no es una oferta y depende de cada caso).
• Qué significa para ti: [si conviene comprar ahora, esperar o revisar un refinanciamiento].
• Consejo del mes: [por ejemplo, no abras tarjetas nuevas antes de comprar casa].
• Oportunidad: [un programa de ayuda para la inicial, una casa o un deal para inversionistas].

¿Quieres saber cuánto puedes comprar o si te conviene refinanciar? Pre-califícate en 2 minutos: {aplicar}

Un abrazo,
{asesor}`;

// Ready-made series the LO can start from and edit.
const SERIES_TEMPLATES: { name: string; segment: string; steps: Step[] }[] = [
  { name: 'Bienvenida a leads nuevos', segment: 'leads', steps: [
    { delay_days: 0, subject: '¡Bienvenido, {nombre}! Así funciona el camino a tu casa 🏡', body: 'Hola {nombre},\n\nGracias por escribirnos. Comprar casa en EE. UU. es más fácil cuando tienes un plan. Estos son los 3 primeros pasos:\n\n• Saber cuánto puedes comprar.\n• Revisar tu crédito y tus ingresos.\n• Elegir el programa correcto (FHA, Convencional, sin W-2, ITIN y más).\n\nEl primer paso toma 2 minutos: {aplicar}\n\nUn abrazo,\n{asesor}' },
    { delay_days: 3, subject: '¿Cuánto necesitas de inicial? (te sorprenderá)', body: 'Hola {nombre},\n\nMuchas familias creen que necesitan el 20 %, pero hay programas desde 3 % y 3.5 %, y ayudas para la inicial en varios estados.\n\nHaz tus números aquí: {calculadora}\n\nSi quieres, lo revisamos juntos por WhatsApp.\n\n{asesor}' },
    { delay_days: 7, subject: '3 errores que frenan una aprobación', body: 'Hola {nombre},\n\nAntes de aplicar, evita esto:\n\n• Abrir tarjetas o financiar un carro.\n• Mover dinero grande sin poder explicarlo.\n• Cambiar de trabajo sin avisar.\n\n¿Listo para dar el paso? {aplicar}\n\n{asesor}' },
  ] },
  { name: 'Clientes cerrados: cuidarlos y pedir referidos', segment: 'clientes', steps: [
    { delay_days: 30, subject: '¿Cómo va todo en tu casa nueva, {nombre}?', body: 'Hola {nombre},\n\nYa pasó un mes desde tu cierre. ¿Cómo te sientes en tu casa? Si tienes cualquier duda con tu primer pago o tu escrow, escríbeme.\n\nUn abrazo,\n{asesor}' },
    { delay_days: 60, subject: 'Un favor que me ayuda mucho 🙏', body: 'Hola {nombre},\n\nSi conoces a alguien que quiera comprar o refinanciar, me encantaría ayudarle con el mismo cuidado que a ti. Que me escriba o que use este enlace: {aplicar}\n\n¡Gracias por tu confianza!\n{asesor}' },
  ] },
];

function Note({ children, tone = 'gold' }: { children: React.ReactNode; tone?: 'gold' | 'red' }) {
  return <div className={clsx('flex gap-2.5 rounded-xl px-4 py-3 text-sm ring-1', tone === 'red' ? 'bg-red-50 text-red-900 ring-red-200' : 'bg-gold-50 text-gold-900 ring-gold-200')}><Info className="mt-0.5 size-4 shrink-0" /><div>{children}</div></div>;
}
const rate = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16);

export function CampaignsTab({ settings, save }: { settings: Record<string, string>; save: (p: Record<string, string>, m?: string) => void }) {
  const { data, refetch } = useQuery({ queryKey: ['campaigns'], queryFn: () => api.get<Data>('/api/campaigns'), refetchInterval: (q) => (q.state.data?.mail.queued ? 5000 : false) });
  const [edit, setEdit] = useState<Partial<Campaign> | null>(null);
  const [topic, setTopic] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [sched, setSched] = useState<{ c: Campaign; at: string } | null>(null);
  const [stats, setStats] = useState<number | null>(null);
  const [series, setSeries] = useState<Partial<Series> | null>(null);
  const [seriesView, setSeriesView] = useState<number | null>(null);
  const toast = useToast(); const confirm = useConfirm();
  if (!data) return <PageLoader />;
  const segLabel = (k: string) => data.segments.find((s) => s.key === k)?.label || k;
  const segCount = (k: string) => data.segments.find((s) => s.key === k)?.count || 0;
  const run = async (fn: () => Promise<unknown>, msg?: string) => { try { await fn(); if (msg) toast(msg); refetch(); return true; } catch (e: any) { toast(e.message, 'error'); return false; } };
  async function aiDraft() {
    setDrafting(true);
    try { const r = await api.post('/api/campaigns/draft-ai', { segment: edit!.segment, topic }); setEdit({ ...edit!, subject: r.subject, body: r.body }); toast('Borrador listo: revísalo antes de guardar'); }
    catch (e: any) { toast(e.message, 'error'); } finally { setDrafting(false); }
  }
  const submit = () => run(async () => { if (edit!.id) await api.put(`/api/campaigns/${edit!.id}`, edit); else await api.post('/api/campaigns', edit); setEdit(null); }, 'Borrador guardado');
  const test = (c: Campaign) => run(async () => { const r = await api.post(`/api/campaigns/${c.id}/test`, {}); toast(`Prueba enviada a ${r.to}`); });
  async function send(c: Campaign) {
    const n = segCount(c.segment);
    const days = Math.ceil((n + data!.mail.queued) / data!.mail.limit);
    if (!(await confirm({ title: `¿Enviar ahora a ${n} contactos?`, text: `“${c.subject}” · ${segLabel(c.segment)}. Sale desde tu correo de Google Workspace, uno cada 1.5 segundos${days > 1 ? `, en unos ${days} días por el límite diario de ${data!.mail.limit}` : ''}. No se puede deshacer.` }))) return;
    run(() => api.post(`/api/campaigns/${c.id}/send`, {}), 'Enviando…');
  }
  const saveAuto = (patch: Record<string, string>) => run(() => api.put('/api/campaigns/settings', patch), 'Guardado');
  const auto = data.auto;
  const mode = auto.auto_report_mode || 'off';
  const used = Math.min(100, Math.round((data.mail.last24h / data.mail.limit) * 100));

  return (
    <div className="space-y-5">
      {data.mail.blocker && <Note tone="red">{data.mail.blocker}{!data.address && <> Ve a <Link className="font-semibold underline" to="/settings">Ajustes → Empresa</Link>.</>}</Note>}

      <div className="grid gap-3 md:grid-cols-3">
        <Card className="p-4">
          <div className="flex items-center gap-2 text-sm font-semibold"><Gauge className="size-4 text-gold-700" /> Envío por Google Workspace</div>
          <div className="mt-2 text-2xl font-bold">{data.mail.last24h.toLocaleString('en-US')} <span className="text-sm font-medium text-stone-500">de {data.mail.limit.toLocaleString('en-US')} en 24 h</span></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100"><div className={clsx('h-full rounded-full', used >= 90 ? 'bg-red-500' : 'bg-brand-gold')} style={{ width: `${used}%` }} /></div>
          <div className="mt-2 text-xs text-stone-500">{data.mail.queued ? `${data.mail.queued.toLocaleString('en-US')} en cola · ${used >= 100 ? 'en pausa hasta que se libere el cupo de 24 h' : 'enviando…'}` : 'Nada en cola'}</div>
          <label className="mt-3 flex items-center gap-2 text-xs text-stone-600">Límite diario
            <select className="rounded-md border border-stone-300 px-2 py-1 text-xs" value={String(data.mail.limit)} onChange={(e) => saveAuto({ mail_daily_limit: e.target.value })}>
              {[300, 500, 1000, 1500, 1800].map((n) => <option key={n} value={n}>{n.toLocaleString('en-US')}</option>)}
              {![300, 500, 1000, 1500, 1800].includes(data.mail.limit) && <option value={data.mail.limit}>{data.mail.limit}</option>}
            </select></label>
        </Card>
        <Card className="p-4 md:col-span-2">
          <div className="flex items-center gap-2 text-sm font-semibold"><Bot className="size-4 text-gold-700" /> Reporte del mercado automático</div>
          <p className="mt-1 text-xs text-stone-500">Cada mes se arma solo{data.ai ? ' con IA, usando tu tasa de mercado' : ''}. Tú eliges si te lo deja listo para revisar o si se envía solo.</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Field label="Modo"><Select value={mode} onChange={(e) => saveAuto({ auto_report_mode: e.target.value })}>
              <option value="off">Apagado</option><option value="draft">Preparar y avisarme</option><option value="send">Enviar automáticamente</option></Select></Field>
            <Field label="Día del mes"><Select value={auto.auto_report_day || '1'} onChange={(e) => saveAuto({ auto_report_day: e.target.value })}>{Array.from({ length: 28 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</Select></Field>
            <Field label="Hora"><Select value={auto.auto_report_hour || '10'} onChange={(e) => saveAuto({ auto_report_hour: e.target.value })}>{Array.from({ length: 15 }, (_, i) => i + 6).map((h) => <option key={h} value={h}>{h <= 12 ? `${h}:00 ${h === 12 ? 'pm' : 'am'}` : `${h - 12}:00 pm`}</option>)}</Select></Field>
            <Field label="Enviar a"><Select value={auto.auto_report_segment || 'todos'} onChange={(e) => saveAuto({ auto_report_segment: e.target.value })}>{data.segments.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</Select></Field>
          </div>
          {mode === 'send' && !data.ai && <p className="mt-2 text-xs text-amber-700">La IA no está activa: el reporte se prepara con la plantilla y te avisa para que llenes los espacios antes de enviarlo.</p>}
          {mode !== 'off' && <Field className="mt-2" label="Ideas fijas para el reporte (opcional)"><Input defaultValue={auto.auto_report_topic} onBlur={(e) => e.target.value !== (auto.auto_report_topic || '') && saveAuto({ auto_report_topic: e.target.value })} placeholder="Ej.: siempre recordar el programa de ayuda para la inicial y la opción de refinanciar" /></Field>}
          {mode === 'off' && <label className="mt-3 flex items-center gap-2 text-xs text-stone-600"><input type="checkbox" className="size-4 accent-[#03002e]" checked={settings.newsletter_reminder !== '0'} onChange={(e) => save({ newsletter_reminder: e.target.checked ? '1' : '0' })} />Recordatorio: crear la tarea “Enviar el Reporte del mercado” el día 1 de cada mes.</label>}
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">{data.segments.map((s) => <Stat key={s.key} label={s.label} value={s.count} sub="con email, sin baja" />)}</div>

      <Card>
        <CardHeader title="Campañas" subtitle="Envíalas ahora o prográmalas. Cada correo lleva tu marca, la dirección física y el enlace para darse de baja." action={<div className="flex flex-wrap gap-2">
          <Button size="sm" icon={<TrendingDown className="size-4" />} onClick={() => setEdit({ subject: `Reporte del mercado · ${monthName()} 🏡`, body: MARKET(settings.market_rate_30y), segment: 'todos' })}>Reporte del mercado</Button>
          <Button size="sm" variant="primary" icon={<Plus className="size-4" />} onClick={() => setEdit({ subject: '', body: STARTER, segment: 'clientes' })}>Nueva campaña</Button></div>} />
        {data.campaigns.length ? <ul className="divide-y divide-stone-100">{data.campaigns.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
            <Mail className="size-5 shrink-0 text-stone-400" />
            <div className="min-w-[220px] flex-1">
              <div className="font-semibold">{c.subject}</div>
              <div className="text-xs text-stone-500">{segLabel(c.segment)} · {c.auto ? 'Automático' : c.by_name || '—'} · {fdate(c.created_at)}</div>
              {c.status !== 'draft' && c.status !== 'scheduled' && c.sent > 0 && <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-600">
                <span className="inline-flex items-center gap-1"><MailOpen className="size-3.5" /> Abrieron {rate(c.opened, c.sent)}</span>
                <span className="inline-flex items-center gap-1"><MousePointerClick className="size-3.5" /> Clic {rate(c.clicked, c.sent)} ({c.clicked})</span>
                <span className="inline-flex items-center gap-1"><UserMinus className="size-3.5" /> Bajas {c.unsubscribed}</span></div>}
            </div>
            {c.status === 'draft' ? <Badge>Borrador</Badge>
              : c.status === 'scheduled' ? <Badge tone="blue"><CalendarClock className="mr-1 inline size-3.5" />Programada · {fdatetime(c.scheduled_at)}</Badge>
              : c.status === 'sending' ? <Badge tone="gold" dot>Enviando {c.sent}/{c.total}</Badge>
              : <Badge tone="green">Enviada · {c.sent}/{c.total}{c.failed ? ` · ${c.failed} fallaron` : ''}</Badge>}
            <div className="flex flex-wrap gap-1.5">
              {c.status === 'draft' && <>
                <Button size="sm" icon={<Pencil className="size-3.5" />} onClick={() => setEdit(c)}>Editar</Button>
                <Button size="sm" icon={<FlaskConical className="size-3.5" />} onClick={() => test(c)}>Prueba</Button>
                <Button size="sm" icon={<CalendarClock className="size-3.5" />} onClick={() => { const d = new Date(Date.now() + 864e5); d.setHours(10, 0, 0, 0); setSched({ c, at: localInput(d) }); }}>Programar</Button>
                <Button size="sm" variant="primary" icon={<Send className="size-3.5" />} onClick={() => send(c)}>Enviar</Button>
                <button aria-label="Borrar" className="rounded p-1.5 text-stone-400 hover:bg-stone-100 hover:text-red-600" onClick={async () => { if (await confirm({ title: '¿Borrar el borrador?', danger: true })) run(() => api.del(`/api/campaigns/${c.id}`)); }}><Trash2 className="size-4" /></button>
              </>}
              {c.status === 'scheduled' && <Button size="sm" icon={<X className="size-3.5" />} onClick={() => run(() => api.post(`/api/campaigns/${c.id}/unschedule`, {}), 'Programación cancelada: volvió a borrador')}>Cancelar programación</Button>}
              {(c.status === 'sending' || c.status === 'sent') && <Button size="sm" icon={<BarChart3 className="size-3.5" />} onClick={() => setStats(c.id)}>Estadísticas</Button>}
            </div>
          </li>))}</ul> : <Empty icon={<Mail className="size-6" />} title="Aún no hay campañas" text="Un newsletter mensual mantiene tu nombre presente para la próxima compra, refi o referido." />}
      </Card>

      <Card>
        <CardHeader title="Series automáticas" subtitle="Correos que salen solos, uno tras otro, a cada persona que entra a un segmento. Se detienen si se da de baja o sale del segmento."
          action={<Button size="sm" variant="primary" icon={<Plus className="size-4" />} onClick={() => setSeries({ name: '', segment: 'leads', include_existing: false, steps: [{ delay_days: 0, subject: '', body: 'Hola {nombre},\n\n\n\nUn abrazo,\n{asesor}' }] })}>Nueva serie</Button>} />
        {data.series.length ? <ul className="divide-y divide-stone-100">{data.series.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
            <Workflow className="size-5 shrink-0 text-stone-400" />
            <div className="min-w-[220px] flex-1">
              <div className="font-semibold">{s.name}</div>
              <div className="text-xs text-stone-500">{segLabel(s.segment)} · {s.steps.length} correos en {s.steps.reduce((a, x) => a + x.delay_days, 0)} días · {s.include_existing ? 'incluye a los actuales' : 'solo contactos nuevos'}</div>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-600">
                <span>{s.people.active} en curso · {s.people.done} terminaron · {s.people.stopped} detenidos</span>
                <span>{s.mail.sent} enviados · abrieron {rate(s.mail.opened, s.mail.sent)} · clic {rate(s.mail.clicked, s.mail.sent)}</span></div>
            </div>
            {s.active ? <Badge tone="green" dot>Activa</Badge> : <Badge>Pausada</Badge>}
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" icon={<BarChart3 className="size-3.5" />} onClick={() => setSeriesView(s.id)}>Ver</Button>
              <Button size="sm" icon={<Pencil className="size-3.5" />} onClick={() => setSeries(s)}>Editar</Button>
              {s.active ? <Button size="sm" icon={<Pause className="size-3.5" />} onClick={() => run(() => api.put(`/api/series/${s.id}`, { active: false }), 'Serie en pausa')}>Pausar</Button>
                : <Button size="sm" variant="primary" icon={<Play className="size-3.5" />} onClick={async () => {
                  if (await confirm({ title: `¿Activar “${s.name}”?`, text: s.include_existing ? `Empieza con los ${segCount(s.segment)} contactos actuales del segmento y con cada uno nuevo que entre.` : 'Empieza con cada contacto nuevo que entre al segmento desde ahora.' })) run(() => api.put(`/api/series/${s.id}`, { active: true }), 'Serie activa'); }}>Activar</Button>}
              {!s.active && <button aria-label="Borrar" className="rounded p-1.5 text-stone-400 hover:bg-stone-100 hover:text-red-600" onClick={async () => { if (await confirm({ title: '¿Borrar la serie?', text: 'Se borran también sus estadísticas.', danger: true })) run(() => api.del(`/api/series/${s.id}`)); }}><Trash2 className="size-4" /></button>}
            </div>
          </li>))}</ul> : <div className="p-5">
            <Empty icon={<Workflow className="size-6" />} title="Aún no hay series" text="Empieza con una de estas y ajústala a tu estilo:" action={<div className="flex flex-wrap justify-center gap-2">{SERIES_TEMPLATES.map((t) => <Button key={t.name} size="sm" onClick={() => setSeries({ ...t, include_existing: false })}>{t.name}</Button>)}</div>} />
          </div>}
      </Card>

      <Note>Quien hace clic en un enlace de tus correos queda marcado como <strong>interesado</strong>: se anota en su expediente y te creamos una tarea para llamarlo hoy. Variables: <code>{'{nombre}'}</code>, <code>{'{asesor}'}</code>, <code>{'{empresa}'}</code>, <code>{'{aplicar}'}</code>, <code>{'{calculadora}'}</code>.</Note>

      <Modal size="lg" open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar campaña' : 'Nueva campaña'} footer={<><Button onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" onClick={submit}>Guardar borrador</Button></>}>
        {edit && <div className="space-y-3">
          <Field label="Asunto"><Input value={edit.subject} onChange={(e) => setEdit({ ...edit, subject: e.target.value })} placeholder="Tasas de este mes + 1 consejo para tu casa 🏡" /></Field>
          <Field label="Enviar a"><Select value={edit.segment} onChange={(e) => setEdit({ ...edit, segment: e.target.value })}>{data.segments.map((s) => <option key={s.key} value={s.key}>{s.label} ({s.count})</option>)}</Select></Field>
          <div className="rounded-xl bg-gold-50/60 p-3 ring-1 ring-gold-200">
            <Field label="Redactar con IA (opcional)" hint="Escribe el tema o ideas y la IA arma el asunto y el mensaje para el público elegido. Reemplaza lo que hay abajo."><Textarea rows={2} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Ej.: bajaron un poco las tasas; consejo para subir el crédito; recordar el programa de ayuda para la inicial en Florida" /></Field>
            <Button size="sm" className="mt-2" loading={drafting} icon={<Sparkles className="size-4" />} onClick={aiDraft}>Redactar con IA</Button>
          </div>
          <Field label="Mensaje"><Textarea rows={14} value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} /></Field>
          <pre className="rounded-lg bg-stone-50 p-3 text-xs whitespace-pre-wrap text-stone-500">{`—\n${data.footer}\nPara no recibir más correos: [enlace de baja]`}</pre>
        </div>}
      </Modal>

      <Modal size="sm" open={!!sched} onClose={() => setSched(null)} title="Programar envío" footer={<><Button onClick={() => setSched(null)}>Cancelar</Button>
        <Button variant="primary" icon={<CalendarClock className="size-4" />} onClick={async () => { if (await run(() => api.post(`/api/campaigns/${sched!.c.id}/schedule`, { at: new Date(sched!.at).toISOString() }), 'Campaña programada')) setSched(null); }}>Programar</Button></>}>
        {sched && <div className="space-y-3">
          <p className="text-sm text-stone-600">“{sched.c.subject}” · {segLabel(sched.c.segment)} ({segCount(sched.c.segment)} contactos)</p>
          <Field label="Fecha y hora (tu hora local)"><Input type="datetime-local" value={sched.at} min={localInput(new Date())} onChange={(e) => setSched({ ...sched, at: e.target.value })} /></Field>
          <p className="text-xs text-stone-500">Los contactos se toman del segmento en el momento del envío, así que entran los nuevos y salen los que se dieron de baja.</p>
        </div>}
      </Modal>

      {stats !== null && <StatsModal id={stats} onClose={() => setStats(null)} />}
      {seriesView !== null && <SeriesModal id={seriesView} onClose={() => setSeriesView(null)} />}
      {series && <SeriesEditor value={series} segments={data.segments} onClose={() => setSeries(null)} onSaved={() => { setSeries(null); refetch(); }} />}
    </div>
  );
}

type StatsData = {
  campaign: Campaign; rates: { opened: number; clicked: number; unsubscribed: number }; links: { url: string; clicks: number; people: number }[];
  people: { id: number; kind: string; name?: string; email: string; status: string; error?: string; opened_at?: string; clicked_at?: string; clicks: number; unsubscribed_at?: string; loan_id?: number }[];
};
function StatsModal({ id, onClose }: { id: number; onClose: () => void }) {
  const { data } = useQuery({ queryKey: ['campaign-stats', id], queryFn: () => api.get<StatsData>(`/api/campaigns/${id}/stats`) });
  const [filter, setFilter] = useState<'all' | 'clicked' | 'opened' | 'unsub' | 'failed'>('all');
  const people = (data?.people || []).filter((p) => filter === 'all' || (filter === 'clicked' ? p.clicked_at : filter === 'opened' ? p.opened_at : filter === 'unsub' ? p.unsubscribed_at : p.status === 'failed'));
  return (
    <Modal size="xl" open onClose={onClose} title={data ? `Estadísticas · ${data.campaign.subject}` : 'Estadísticas'}>
      {!data ? <PageLoader /> : <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Enviados" value={`${data.campaign.sent}/${data.campaign.total}`} sub={data.campaign.failed ? `${data.campaign.failed} fallaron` : 'sin fallas'} />
          <Stat label="Abrieron" value={`${data.rates.opened}%`} sub={`${data.campaign.opened} personas`} icon={<MailOpen className="size-5" />} />
          <Stat label="Hicieron clic" value={`${data.rates.clicked}%`} sub={`${data.campaign.clicked} interesados`} icon={<MousePointerClick className="size-5" />} />
          <Stat label="Se dieron de baja" value={data.campaign.unsubscribed} sub={`${data.rates.unsubscribed}%`} icon={<UserMinus className="size-5" />} />
        </div>
        <p className="text-xs text-stone-500">“Abrieron” es aproximado: algunos correos (por ejemplo Apple Mail) cargan la imagen solos y otros la bloquean. Los clics sí son exactos.</p>
        {data.links.length > 0 && <div>
          <h4 className="mb-2 text-sm font-semibold">Enlaces con más clics</h4>
          <ul className="divide-y divide-stone-100 rounded-lg ring-1 ring-stone-200">{data.links.map((l) => <li key={l.url} className="flex items-center gap-3 px-3 py-2 text-sm">
            <a href={l.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-gold-800 hover:underline">{l.url}</a>
            <span className="shrink-0 text-xs text-stone-500">{l.clicks} clics · {l.people} personas</span></li>)}</ul></div>}
        <div>
          <div className="mb-2 flex flex-wrap gap-1.5">{([['all', 'Todos'], ['clicked', 'Hicieron clic'], ['opened', 'Abrieron'], ['unsub', 'Bajas'], ['failed', 'Fallaron']] as const).map(([k, l]) =>
            <button key={k} onClick={() => setFilter(k)} className={clsx('rounded-full px-3 py-1 text-xs font-medium ring-1', filter === k ? 'bg-brand-navy text-white ring-brand-navy' : 'bg-white text-stone-600 ring-stone-200')}>{l}</button>)}</div>
          <div className="max-h-[45vh] overflow-auto rounded-lg ring-1 ring-stone-200">
            <table className="w-full text-sm"><thead className="sticky top-0 bg-stone-50 text-left text-xs text-stone-500"><tr><th className="px-3 py-2">Persona</th><th className="px-3 py-2">Estado</th><th className="px-3 py-2">Abrió</th><th className="px-3 py-2">Clic</th></tr></thead>
              <tbody className="divide-y divide-stone-100">{people.map((p) => <tr key={p.id}>
                <td className="px-3 py-2"><div className="font-medium">{p.loan_id ? <Link className="hover:underline" to={`/loans/${p.loan_id}`}>{p.name || p.email}</Link> : p.name || p.email}{p.kind === 'p' && <span className="ml-1 text-xs text-stone-400">(aliado)</span>}</div><div className="text-xs text-stone-500">{p.email}</div></td>
                <td className="px-3 py-2">{p.unsubscribed_at ? <Badge tone="red">Se dio de baja</Badge> : p.status === 'sent' ? <Badge tone="green">Enviado</Badge> : p.status === 'failed' ? <Badge tone="red">{p.error ? 'Falló' : 'Falló'}</Badge> : p.status === 'skipped' ? <Badge>Omitido</Badge> : <Badge tone="gold">En cola</Badge>}</td>
                <td className="px-3 py-2 text-xs">{p.opened_at ? fdatetime(p.opened_at) : '—'}</td>
                <td className="px-3 py-2 text-xs">{p.clicked_at ? <span className="font-semibold text-gold-800">🔥 {p.clicks} · {fdatetime(p.clicked_at)}</span> : '—'}</td>
              </tr>)}{!people.length && <tr><td colSpan={4} className="px-3 py-6 text-center text-stone-500">Nadie en este filtro.</td></tr>}</tbody></table>
          </div>
        </div>
      </div>}
    </Modal>
  );
}

function SeriesModal({ id, onClose }: { id: number; onClose: () => void }) {
  const { data } = useQuery({ queryKey: ['series', id], queryFn: () => api.get<{ series: Series; steps: { step: number; queued: number; sent: number; opened: number; clicked: number; unsubscribed: number }[]; people: { kind: string; ref_id: number; step: number; next_at?: string; status: string; reason?: string; name?: string; email?: string; enrolled_at: string }[] }>(`/api/series/${id}`) });
  return (
    <Modal size="xl" open onClose={onClose} title={data ? data.series.name : 'Serie'}>
      {!data ? <PageLoader /> : <div className="space-y-4">
        <ol className="space-y-2">{data.series.steps.map((s, i) => { const st = data.steps.find((x) => x.step === i); return (
          <li key={i} className="flex flex-wrap items-center gap-3 rounded-lg px-3 py-2 ring-1 ring-stone-200">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-navy text-xs font-bold text-white">{i + 1}</span>
            <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{s.subject}</div><div className="text-xs text-stone-500">{i === 0 ? (s.delay_days ? `${s.delay_days} días después de entrar` : 'Al entrar al segmento') : `${s.delay_days} días después del correo ${i}`}</div></div>
            <div className="text-xs text-stone-600">{st ? `${st.sent} enviados · abrieron ${rate(st.opened, st.sent)} · clic ${rate(st.clicked, st.sent)} · ${st.unsubscribed} bajas` : 'Aún sin envíos'}</div>
          </li>); })}</ol>
        <div className="max-h-[45vh] overflow-auto rounded-lg ring-1 ring-stone-200">
          <table className="w-full text-sm"><thead className="sticky top-0 bg-stone-50 text-left text-xs text-stone-500"><tr><th className="px-3 py-2">Persona</th><th className="px-3 py-2">Avance</th><th className="px-3 py-2">Próximo correo</th></tr></thead>
            <tbody className="divide-y divide-stone-100">{data.people.map((p) => <tr key={`${p.kind}${p.ref_id}`}>
              <td className="px-3 py-2"><div className="font-medium">{p.name || p.email}</div><div className="text-xs text-stone-500">{p.email}</div></td>
              <td className="px-3 py-2 text-xs">{p.status === 'active' ? `${p.step} de ${data.series.steps.length} enviados` : p.status === 'done' ? <Badge tone="green">Terminó</Badge> : <Badge tone="red">Detenida · {p.reason}</Badge>}</td>
              <td className="px-3 py-2 text-xs">{p.status === 'active' && p.next_at ? fdatetime(p.next_at) : '—'}</td>
            </tr>)}{!data.people.length && <tr><td colSpan={3} className="px-3 py-6 text-center text-stone-500">Todavía no hay personas en esta serie.</td></tr>}</tbody></table>
        </div>
      </div>}
    </Modal>
  );
}

function SeriesEditor({ value, segments, onClose, onSaved }: { value: Partial<Series>; segments: Data['segments']; onClose: () => void; onSaved: () => void }) {
  const [s, setS] = useState<Partial<Series>>({ ...value, steps: (value.steps || []).map((x) => ({ ...x })) });
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const steps = s.steps || [];
  const setStep = (i: number, p: Partial<Step>) => setS({ ...s, steps: steps.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  async function submit() {
    setSaving(true);
    try { if (s.id) await api.put(`/api/series/${s.id}`, s); else await api.post('/api/series', s); toast(s.id ? 'Serie guardada' : 'Serie creada: actívala cuando esté lista'); onSaved(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setSaving(false); }
  }
  return (
    <Modal size="xl" open onClose={onClose} title={s.id ? 'Editar serie' : 'Nueva serie'} footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" loading={saving} onClick={submit}>Guardar</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nombre"><Input value={s.name || ''} onChange={(e) => setS({ ...s, name: e.target.value })} placeholder="Bienvenida a leads nuevos" /></Field>
          <Field label="Segmento" hint={s.id ? 'No se puede cambiar cuando ya tiene personas.' : undefined}><Select value={s.segment} onChange={(e) => setS({ ...s, segment: e.target.value })}>{segments.map((x) => <option key={x.key} value={x.key}>{x.label} ({x.count})</option>)}</Select></Field>
        </div>
        {!s.id && <div className="flex flex-wrap items-center gap-2 rounded-xl bg-gold-50/60 p-3 text-sm ring-1 ring-gold-200"><Sparkles className="size-4 text-gold-700" /> Empezar con una plantilla:
          {SERIES_TEMPLATES.map((t) => <Button key={t.name} size="sm" onClick={() => setS({ ...s, name: t.name, segment: t.segment, steps: t.steps.map((x) => ({ ...x })) })}>{t.name}</Button>)}</div>}
        {!s.id && <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 size-4 accent-[#03002e]" checked={!!s.include_existing} onChange={(e) => setS({ ...s, include_existing: e.target.checked })} />
          <span>Incluir también a los contactos que <strong>ya están</strong> en el segmento. Si lo dejas sin marcar, solo reciben la serie los que entren desde que la actives.</span></label>}
        <ol className="space-y-3">{steps.map((st, i) => (
          <li key={i} className="rounded-xl p-3 ring-1 ring-stone-200">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="grid size-7 place-items-center rounded-full bg-brand-navy text-xs font-bold text-white">{i + 1}</span>
              <span className="text-sm text-stone-600">Enviar</span>
              <Input type="number" min={0} max={365} className="!w-20" value={st.delay_days} onChange={(e) => setStep(i, { delay_days: Math.max(0, Number(e.target.value) || 0) })} />
              <span className="text-sm text-stone-600">días {i === 0 ? 'después de entrar al segmento' : `después del correo ${i}`}</span>
              <div className="flex-1" />
              {steps.length > 1 && <button aria-label="Quitar correo" className="rounded p-1.5 text-stone-400 hover:bg-stone-100 hover:text-red-600" onClick={() => setS({ ...s, steps: steps.filter((_, j) => j !== i) })}><Trash2 className="size-4" /></button>}
            </div>
            <Field label="Asunto"><Input value={st.subject} onChange={(e) => setStep(i, { subject: e.target.value })} /></Field>
            <Field className="mt-2" label="Mensaje"><Textarea rows={7} value={st.body} onChange={(e) => setStep(i, { body: e.target.value })} /></Field>
          </li>))}</ol>
        {steps.length < 12 && <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setS({ ...s, steps: [...steps, { delay_days: 3, subject: '', body: 'Hola {nombre},\n\n\n\nUn abrazo,\n{asesor}' }] })}>Agregar correo</Button>}
        <p className="flex items-center gap-1.5 text-xs text-stone-500"><ExternalLink className="size-3.5" /> A cada correo se le agregan solos la dirección física y el enlace para darse de baja.</p>
      </div>
    </Modal>
  );
}
