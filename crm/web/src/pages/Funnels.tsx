import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { Zap, Sprout, Gauge, Search, FileCheck, Gift, RotateCcw, Megaphone, MessageSquare, Mail, CheckSquare, Pencil, Plus, Trash2, Copy, ExternalLink, QrCode, Play, AlertTriangle, CheckCircle2, Undo2, FolderUp, Info, ChevronDown, Globe, TrendingUp, RefreshCw, CopyPlus, ImagePlus, X, ArrowUp, ArrowDown, Wand2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useMeta, useSession } from '../lib/session';
import { Badge, Button, Card, CardHeader, Field, Input, Modal, PageLoader, Select, Tabs, Textarea, copyText, useConfirm, useToast, Switch } from '../components/ui';
import { PageHeader } from '../components/bits';
import { FUNNEL_ICONS } from '../public/Funnel';

type Step = { id: number; seq_key: string; delay_minutes: number; channel: 'sms' | 'email' | 'task'; subject?: string; body: string; subject_en?: string; body_en?: string };
type Seq = { key: string; name: string; icon: string; trigger: string; goal: string; keep: string[]; stopOnReply: boolean; next?: string; custom?: boolean; active: boolean; enrolled: number; total: number; steps: Step[] };
type PageCopy = { title: string; sub: string; cta: string; bullets: string[]; faq: [string, string][] };
type PageData = { name: string; icon: string; goal?: string; program?: string; employment: string; sequence: string; image: string; partner: boolean; es: PageCopy; en: PageCopy };
type FunnelRow = { slug: string; name: string; icon: string; partner: boolean; active: boolean; title: string; url: string; builtin: boolean; edited: boolean; page: PageData; visits30: number; leads30: number; leads: number; apps: number; closed: number; volume: number };
type WebRow = { key: string; label: string; url: string; visits30: number; leads30: number; leads: number; apps: number; closed: number; clicks: Record<string, number> };
type Overview = { goals: Record<string, string>; icons: string[]; programs: Record<string, string>; enabled: boolean; reviewUrl: string; channels: Record<string, boolean>; funnels: FunnelRow[]; web: WebRow[]; sequences: Seq[]; byStage: Record<string, number>; lost: number; closed: number; quiet: { start: number; end: number; tz: string } };

const SEQ_ICONS: Record<string, any> = { zap: Zap, sprout: Sprout, gauge: Gauge, search: Search, filecheck: FileCheck, gift: Gift, rotate: RotateCcw, trending: TrendingUp, refresh: RefreshCw };
const CH = { sms: { label: 'SMS', icon: MessageSquare, tone: 'green' as const }, email: { label: 'Email', icon: Mail, tone: 'blue' as const }, task: { label: 'Tarea', icon: CheckSquare, tone: 'gold' as const } };

export function fmtDelay(m: number) {
  if (m <= 10) return m <= 1 ? 'Al instante' : `${m} min`;
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  if (!d) return h ? `${h} h${mm ? ` ${mm} min` : ''}` : `${mm} min`;
  const base = d >= 365 && d % 365 === 0 ? `${d / 365 === 1 ? '1 año' : `${d / 365} años`}` : `Día ${d}`;
  return h ? `${base} + ${h} h` : base;
}

export default function Funnels() {
  const [tab, setTab] = useState<'map' | 'pages' | 'seq'>('map');
  const { data, refetch } = useQuery({ queryKey: ['funnels'], queryFn: () => api.get<Overview>('/api/funnels') });
  const { user } = useSession();
  const meta = useMeta();
  const toast = useToast();
  const qc = useQueryClient();
  const admin = user!.role === 'admin';
  const canEdit = ['admin', 'lo'].includes(user!.role);
  if (!data || !meta) return <PageLoader />;
  async function toggleAll() {
    await api.put('/api/settings', { sequences_enabled: data!.enabled ? '0' : '1' });
    qc.invalidateQueries({ queryKey: ['meta'] }); refetch();
    toast(data!.enabled ? 'Seguimiento automático pausado' : 'Seguimiento automático activado');
  }
  async function runNow() { const r = await api.post('/api/sequences/run', {}); refetch(); toast(r.skipped ? 'El seguimiento está pausado' : `Pasos procesados: ${r.done.length}`); }
  const ch = data.channels;
  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader title="Embudos" subtitle="Capta el lead, respóndele al instante y dale seguimiento hasta años después del cierre."
        actions={admin && <div className="flex gap-2">
          <Button icon={<Play className="size-4" />} onClick={runNow}>Ejecutar ahora</Button>
          <Button variant={data.enabled ? 'secondary' : 'primary'} onClick={toggleAll}>{data.enabled ? 'Pausar seguimiento' : 'Activar seguimiento'}</Button>
        </div>} />
      <div className="mb-5 space-y-2">
        <div className={clsx('flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium', data.enabled ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800')}>
          {data.enabled ? <CheckCircle2 className="size-5" /> : <AlertTriangle className="size-5" />}
          {data.enabled ? `Seguimiento automático ACTIVO · mensajes solo de ${data.quiet.start}:00 a ${data.quiet.end}:00 (${data.quiet.tz.replace('America/', '').replace('_', ' ')}) · se detiene cuando el cliente responde` : 'Seguimiento automático en PAUSA: no se envía nada ni se crean tareas de seguimiento.'}
        </div>
        {!ch.email && !ch.sms && <Warn>No hay email ni SMS configurados: solo se crean las tareas. Configura SMTP (Gmail) y Twilio en Easypanel → Entorno.</Warn>}
        {ch.email && !ch.sms && <Warn>SMS (Twilio) no configurado: los pasos de SMS se envían por email cuando el cliente tiene correo.</Warn>}
        {!data.reviewUrl && <Warn>Falta tu link de reseñas de Google: agrégalo en la pestaña Seguimiento automático para el paso de post-cierre.</Warn>}
      </div>
      <Tabs value={tab} onChange={setTab} className="mb-5" tabs={[{ key: 'map', label: 'Mapa del lead' }, { key: 'pages', label: 'Páginas de captación', count: data.funnels.length }, { key: 'seq', label: 'Seguimiento automático', count: data.sequences.length }]} />
      {tab === 'map' && <JourneyMap data={data} remindersOn={meta.settings.reminders_enabled === '1'} go={setTab} />}
      {tab === 'pages' && <Pages data={data} canEdit={canEdit} refetch={refetch} />}
      {tab === 'seq' && <Sequences data={data} refetch={refetch} canEdit={canEdit} admin={admin} />}
    </div>
  );
}

const Warn = ({ children }: { children: React.ReactNode }) => <div className="flex items-center gap-2.5 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800"><AlertTriangle className="size-4 shrink-0" />{children}</div>;

function JourneyMap({ data, remindersOn, go }: { data: Overview; remindersOn: boolean; go: (t: 'pages' | 'seq') => void }) {
  const seq = (k: string) => data.sequences.find((s) => s.key === k)!;
  const st = (...k: string[]) => k.reduce((a, x) => a + (data.byStage[x] || 0), 0);
  const leads30 = data.funnels.reduce((a, f) => a + (f.partner ? 0 : f.leads30), 0);
  const phases: { n: number; title: string; icon: any; text: string; items: string[]; count?: string; seqs?: string[]; warn?: string; tab?: 'pages' | 'seq' }[] = [
    { n: 1, title: 'Captación', icon: Megaphone, tab: 'pages', count: `${leads30} leads de embudos (30 días)`,
      text: 'Todas las puertas de entrada crean el lead en el CRM automáticamente, con su origen y puntaje.',
      items: ['Sitio web (4 páginas) con formularios, agenda de citas y herramientas', '9 páginas de captación por nicho + formulario general', 'Calculadora pública', 'Facebook / Instagram Lead Ads', 'Mensajes directos de Messenger, Instagram y WhatsApp', 'Realtors aliados y referidos', 'Código QR para volantes y eventos'] },
    { n: 2, title: 'Respuesta inmediata (menos de 5 minutos)', icon: Zap, seqs: ['nuevo_lead'], count: `${st('lead')} en Nuevo lead`,
      text: 'SMS automático en 1 minuto y tarea para llamar. Si el lead es caliente (puntaje 65+), la tarea sale con 🔥 y prioridad alta.',
      items: ['SMS de bienvenida al instante', 'Email de bienvenida con su portal', 'Tarea 🔥 “llamar ya”'] },
    { n: 3, title: 'Seguimiento de 14 días', icon: MessageSquare, seqs: ['nuevo_lead'],
      text: '12 toques entre llamadas, SMS y emails. Se detiene apenas el cliente responde y te crea la tarea para contestar.',
      items: ['4 intentos de llamada en distintos horarios', 'SMS y emails de valor', 'Mensaje final “¿sigo o lo dejamos para después?”'] },
    { n: 4, title: 'Nutrición y crédito (no está listo todavía)', icon: Sprout, seqs: ['nutricion', 'inversionista', 'refi_watch', 'credito'], count: `Perdidos o en pausa: ${data.lost}`,
      text: 'Si no responde en 14 días o te dice “más adelante”, pasa a 12 meses de educación según su perfil: comprador, inversionista o refinanciamiento. Si es por crédito, a un plan de 90 días.',
      items: ['Contenido mensual: down payment, crédito, rentar vs. comprar', 'Llamadas programadas a los 3, 6 y 12 meses', 'Plan de crédito de 90 días con revisión final'] },
    { n: 5, title: 'Pre-calificación y aplicación', icon: FolderUp, seqs: ['documentos'], count: `${st('contacted', 'prequal', 'application')} en proceso de aplicar`,
      text: 'Checklist de documentos por programa, portal seguro y recordatorios automáticos de documentos pendientes.',
      items: ['Lista de documentos según programa', 'Portal para subir documentos y firmar', 'Seguimiento de documentos de 14 días'], warn: remindersOn ? undefined : 'Los recordatorios de documentos están apagados: actívalos en Ajustes → Empresa → Recordatorios.' },
    { n: 6, title: 'Pre-aprobado buscando casa', icon: Search, seqs: ['preaprobado'], count: `Pre-aprobados: ${st('preapproved')}`,
      text: 'Que no se enfríe ni se vaya con otro lender: check-ins, tips para ofertas y aviso antes de que venza la pre-aprobación.',
      items: ['Contacto con el cliente y su Realtor', 'Carta actualizada para cada oferta', 'Aviso de vencimiento a los 80 días'] },
    { n: 7, title: 'Bajo contrato hasta el cierre', icon: FileCheck, seqs: ['contrato'], count: `${st('contract', 'processing', 'underwriting', 'conditional', 'ctc')} en proceso`,
      text: 'Protege la aprobación y mantiene informados al cliente y al Realtor en cada etapa.',
      items: ['“Lo que NO debes hacer hasta el cierre”', 'Updates automáticos de etapa al cliente y al Realtor', 'Recordatorio de cierre y alerta de fraude de wire'] },
    { n: 8, title: 'Post-cierre, referidos y cliente para siempre', icon: Gift, seqs: ['post_cierre', 'cliente_vida'], count: `Cerrados: ${data.closed}`,
      text: 'Reseña, referidos, tips de dueño de casa, aniversarios y revisión de equity para refi o la siguiente inversión.',
      items: ['Reseña de Google al día 3', 'Pedido de referidos al mes', 'Revisión anual de hipoteca hasta el año 10'] },
    { n: 9, title: 'Reactivación de perdidos', icon: RotateCcw, seqs: ['reactivacion'],
      text: 'Si se fue con otro lender o no calificó por ingresos, vuelves a aparecer a los 30, 60, 90 y 180 días.',
      items: ['SMS “¿cómo te fue?”', 'Email con programas nuevos', 'Llamada de reactivación'] },
  ];
  return (
    <div className="relative space-y-3">
      <div className="absolute top-6 bottom-6 left-[27px] w-0.5 bg-gold-200 max-sm:hidden" />
      {phases.map((p) => {
        const seqs = (p.seqs || []).map(seq);
        const off = seqs.some((s) => !s.active) || (p.seqs && !data.enabled);
        return (
          <div key={p.n} className="relative flex gap-4">
            <div className="z-10 flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand-navy text-gold-300 shadow-sm max-sm:hidden"><p.icon className="size-6" /></div>
            <Card className="flex-1 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold tracking-wide text-gold-700 uppercase">Etapa {p.n}</div>
                  <h3 className="text-lg font-extrabold text-ink-950">{p.title}</h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {p.count && <Badge>{p.count}</Badge>}
                  {seqs.map((s) => <Badge key={s.key} tone="dark">{s.enrolled} en “{s.name}”</Badge>)}
                  {p.warn ? <Badge tone="amber">Revisar</Badge> : off ? <Badge tone="amber">En pausa</Badge> : <Badge tone="green" dot>Cubierto</Badge>}
                </div>
              </div>
              <p className="mt-2 text-sm text-stone-600">{p.text}</p>
              <ul className="mt-3 grid gap-1.5 text-sm sm:grid-cols-3">{p.items.map((i) => <li key={i} className="flex items-start gap-2 text-stone-700"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />{i}</li>)}</ul>
              {p.warn && <div className="mt-3"><Warn>{p.warn}</Warn></div>}
              {(p.tab || p.seqs) && <button onClick={() => go(p.tab || 'seq')} className="mt-3 text-sm font-semibold text-gold-700 hover:underline">{p.tab === 'pages' ? 'Ver páginas de captación →' : 'Ver y editar mensajes →'}</button>}
            </Card>
          </div>
        );
      })}
    </div>
  );
}

function Pages({ data, canEdit, refetch }: { data: Overview; canEdit: boolean; refetch: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<string | null>(null);
  const [creating, setCreating] = useState<string | false>(false);
  async function remove(f: FunnelRow) {
    if (!(await confirm({ title: `¿Borrar “${f.name}”?`, text: 'El link dejará de funcionar. Los leads que ya llegaron se quedan en el CRM.', confirm: 'Borrar', danger: true }))) return;
    try { await api.del(`/api/funnels/${f.slug}`); refetch(); toast('Embudo borrado'); } catch (e: any) { toast(e.message, 'error'); }
  }
  const editRow = editing ? data.funnels.find((f) => f.slug === editing) : null;
  async function toggleFunnel(f: FunnelRow, v: boolean) { await api.put(`/api/funnels/${f.slug}/active`, { active: v }); refetch(); toast(v ? `“${f.name}” activada` : `“${f.name}” apagada`); }
  const base = data.funnels[0]?.url.replace(/\/f\/.*$/, '') || location.origin;
  const extra = [{ name: 'Formulario general', url: `${base}/apply` }, { name: 'Calculadora pública', url: `${base}/calculadora` }, { name: 'Agenda de citas', url: `${base}/agendar` }];
  const c = (w: WebRow, k: string) => w.clicks[k] || 0;
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title="Sitio web" subtitle="Cada página y cada botón alimenta el CRM: formularios, llamadas, WhatsApp, citas y herramientas (últimos 30 días)" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-y border-stone-200 bg-stone-50 text-left text-xs font-semibold text-stone-500 uppercase">
              <th className="px-4 py-2.5">Página</th><th className="px-3 py-2.5 text-right">Visitas</th><th className="px-3 py-2.5 text-right">Leads</th><th className="px-3 py-2.5 text-right">Llamadas</th><th className="px-3 py-2.5 text-right">WhatsApp</th><th className="px-3 py-2.5 text-right">Citas</th><th className="px-3 py-2.5 text-right">Herramientas</th><th className="px-3 py-2.5 text-right">Cerrados</th><th className="px-4 py-2.5" />
            </tr></thead>
            <tbody>{(data.web || []).map((w) => (
              <tr key={w.key} className="border-b border-stone-100 last:border-0">
                <td className="px-4 py-2.5"><div className="font-semibold text-ink-900">{w.label}</div><div className="text-xs text-stone-500">{w.url}</div></td>
                <td className="px-3 py-2.5 text-right tabular">{w.visits30}</td>
                <td className="px-3 py-2.5 text-right font-semibold tabular">{w.leads30}</td>
                <td className="px-3 py-2.5 text-right tabular">{c(w, 'call')}</td>
                <td className="px-3 py-2.5 text-right tabular">{c(w, 'whatsapp')}</td>
                <td className="px-3 py-2.5 text-right tabular">{c(w, 'booking')}</td>
                <td className="px-3 py-2.5 text-right tabular">{c(w, 'apply') + c(w, 'calculator') + c(w, 'program')}</td>
                <td className="px-3 py-2.5 text-right tabular">{w.closed}</td>
                <td className="px-4 py-2.5 text-right"><a href={w.url} target="_blank" rel="noreferrer"><Button size="sm" icon={<ExternalLink className="size-3.5" />} aria-label="Abrir" /></a></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-navy px-5 py-4 text-white">
        <div><div className="font-bold">Tus embudos de captación</div><div className="text-sm text-stone-300">Crea los tuyos, edita los textos y la foto, y elige qué seguimiento recibe cada lead.</div></div>
        {canEdit && <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setCreating('')}>Crear embudo</Button>}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.funnels.map((f) => {
          const Icon = FUNNEL_ICONS[f.icon];
          const conv = f.visits30 ? Math.round((f.leads30 / f.visits30) * 100) : null;
          return (
            <Card key={f.slug} className={clsx('flex flex-col p-5', !f.active && 'bg-stone-50')}>
              <div className="flex items-start gap-3">
                <div className={clsx('flex size-11 shrink-0 items-center justify-center rounded-xl ring-1', f.active ? 'bg-gold-50 text-gold-700 ring-gold-200' : 'bg-stone-100 text-stone-400 ring-stone-200')}><Icon className="size-5" /></div>
                <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-1.5 font-bold text-ink-950">{f.name}{!f.builtin && <Badge tone="gold">Propio</Badge>}{f.builtin && f.edited && <Badge tone="blue">Editado</Badge>}</div><div className="mt-0.5 line-clamp-2 text-sm text-stone-500">{f.title}</div></div>
                <Switch on={f.active} disabled={!canEdit} label={false} onChange={(v) => toggleFunnel(f, v)} />
              </div>
              {!f.active && <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">{f.builtin ? 'Apagada: el link muestra “no disponible” y no entran leads.' : 'Apagado: revísalo con “Vista previa” y enciéndelo cuando esté listo.'}</div>}
              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                {[['Visitas', f.visits30], [f.partner ? 'Realtors' : 'Leads', f.leads30], ['Conversión', conv == null ? '—' : `${conv}%`], [f.partner ? 'Total' : 'Cerrados', f.partner ? f.leads : f.closed]].map(([l, v]) => (
                  <div key={l as string} className="rounded-lg bg-stone-50 py-2"><div className="text-lg font-extrabold text-ink-950">{v}</div><div className="text-[11px] text-stone-500">{l}</div></div>
                ))}
              </div>
              <div className="mt-1 text-right text-[11px] text-stone-400">últimos 30 días</div>
              <div className="mt-3 flex items-center gap-1 rounded-lg bg-stone-50 py-1 pr-1 pl-3 text-xs text-stone-600 ring-1 ring-stone-200">
                <span className="min-w-0 flex-1 truncate">{f.url}</span>
                <button title="Copiar link" onClick={() => copyText(f.url, toast)} className="rounded-md p-1.5 hover:bg-white"><Copy className="size-4" /></button>
              </div>
              <div className="mt-3 flex gap-2">
                <a href={f.url} target="_blank" rel="noreferrer" className="flex-1"><Button size="sm" className="w-full" icon={<ExternalLink className="size-4" />}>Abrir</Button></a>
                <a href={`/api/funnels/${f.slug}/qr?src=qr`} className="flex-1"><Button size="sm" className="w-full" icon={<QrCode className="size-4" />}>Descargar QR</Button></a>
              </div>
              {canEdit && <div className="mt-2 flex gap-2">
                <Button size="sm" variant="primary" className="flex-1" icon={<Pencil className="size-4" />} onClick={() => setEditing(f.slug)}>Editar</Button>
                {!f.partner && <Button size="sm" className="flex-1" icon={<CopyPlus className="size-4" />} onClick={() => setCreating(f.slug)}>Duplicar</Button>}
                {!f.builtin && <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => remove(f)} aria-label="Borrar" />}
              </div>}
            </Card>
          );
        })}
      </div>
      {creating !== false && <CreateFunnelModal data={data} from={creating} onClose={() => setCreating(false)} onCreated={async (slug) => { setCreating(false); await refetch(); setEditing(slug); }} />}
      {editRow && <FunnelEditor row={editRow} data={data} onClose={() => setEditing(null)} onSaved={refetch} />}
      <Card><CardHeader title="Otras entradas" subtitle="También crean el lead automáticamente" />
        <div className="grid gap-2 px-5 pb-5 sm:grid-cols-2">{extra.map((e) => (
          <div key={e.url} className="flex items-center gap-2 rounded-lg bg-stone-50 py-1.5 pr-1.5 pl-3 text-sm ring-1 ring-stone-200"><span className="font-medium">{e.name}</span><span className="min-w-0 flex-1 truncate text-stone-500">{e.url}</span><button onClick={() => copyText(e.url, toast)} className="rounded-md p-1.5 hover:bg-white"><Copy className="size-4" /></button></div>
        ))}</div>
      </Card>
      <Card><CardHeader title="Cómo usar los embudos" />
        <ul className="grid gap-3 px-5 pb-5 text-sm text-stone-700 md:grid-cols-2">
          <li className="flex gap-2.5"><Info className="mt-0.5 size-4 shrink-0 text-gold-600" /><span><b>Anuncios:</b> usa el link del nicho y agrega al final <code className="rounded bg-stone-100 px-1">?utm_source=facebook&utm_campaign=nombre</code> para saber qué campaña trajo cada lead.</span></li>
          <li className="flex gap-2.5"><Info className="mt-0.5 size-4 shrink-0 text-gold-600" /><span><b>Link en bio y estados:</b> pon “Primera casa” o el nicho de tu contenido de la semana en Instagram, TikTok y WhatsApp.</span></li>
          <li className="flex gap-2.5"><Info className="mt-0.5 size-4 shrink-0 text-gold-600" /><span><b>Volantes, open houses y eventos:</b> descarga el QR y ponlo en tu material impreso.</span></li>
          <li className="flex gap-2.5"><Info className="mt-0.5 size-4 shrink-0 text-gold-600" /><span><b>Realtors:</b> comparte la página “Alianza con Realtors”. Cada registro crea el aliado y 3 tareas para cerrarlo.</span></li>
          <li className="flex gap-2.5"><Info className="mt-0.5 size-4 shrink-0 text-gold-600" /><span><b>Inglés:</b> agrega <code className="rounded bg-stone-100 px-1">?lang=en</code> al link para abrir la página en inglés.</span></li>
          <li className="flex gap-2.5"><Info className="mt-0.5 size-4 shrink-0 text-gold-600" /><span><b>Puntaje:</b> cada lead llega con un puntaje de 0 a 100 según su plazo, crédito y down payment. Los de 65+ son 🔥 calientes.</span></li>
        </ul>
      </Card>
    </div>
  );
}

function Sequences({ data, refetch, canEdit, admin }: { data: Overview; refetch: () => void; canEdit: boolean; admin: boolean }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState<string | null>('nuevo_lead');
  const [edit, setEdit] = useState<{ seq: string; step?: Step } | null>(null);
  const [review, setReview] = useState(data.reviewUrl);
  async function toggle(s: Seq) { await api.put(`/api/sequences/${s.key}`, { active: !s.active }); refetch(); toast(s.active ? `“${s.name}” en pausa` : `“${s.name}” activada`); }
  async function reset(s: Seq) {
    if (!(await confirm({ title: 'Restaurar mensajes', text: `Se reemplazarán los pasos de “${s.name}” por los originales. Los cambios que hiciste se perderán.`, confirm: 'Restaurar', danger: true }))) return;
    await api.post(`/api/sequences/${s.key}/reset`, {}); refetch(); toast('Mensajes restaurados');
  }
  async function del(st: Step) {
    if (!(await confirm({ title: 'Eliminar paso', text: 'Este paso dejará de enviarse.', confirm: 'Eliminar', danger: true }))) return;
    await api.del(`/api/sequence-steps/${st.id}`); refetch();
  }
  async function saveReview() { await api.put('/api/settings', { review_url: review.trim() }); refetch(); toast('Link de reseñas guardado'); }
  const [newSeq, setNewSeq] = useState<Seq | 'new' | null>(null);
  async function delSeq(s: Seq) {
    if (!(await confirm({ title: `¿Borrar “${s.name}”?`, text: 'Se detiene para los clientes que lo están recibiendo y se borran sus mensajes.', confirm: 'Borrar', danger: true }))) return;
    try { await api.del(`/api/sequences/${s.key}`); refetch(); toast('Seguimiento borrado'); } catch (e: any) { toast(e.message, 'error'); }
  }
  return (
    <div className="space-y-3">
      {canEdit && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-navy px-5 py-4 text-white">
        <div><div className="font-bold">Crea tu propio seguimiento</div><div className="text-sm text-stone-300">Mensajes por SMS, email y tareas, con los tiempos que tú decidas. Luego lo eliges en tus embudos.</div></div>
        <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setNewSeq('new')}>Crear seguimiento</Button>
      </div>}
      {admin && (
        <Card className="p-5">
          <Field label="Link de reseñas de Google" hint="Se usa en el SMS de post-cierre ({review}). En Google Business Profile → “Pedir reseñas” copias este link.">
            <div className="flex gap-2"><Input value={review} onChange={(e) => setReview(e.target.value)} placeholder="https://g.page/r/..." /><Button onClick={saveReview}>Guardar</Button></div>
          </Field>
        </Card>
      )}
      {data.sequences.map((s) => {
        const Icon = SEQ_ICONS[s.icon] || Zap;
        const isOpen = open === s.key;
        const counts = s.steps.reduce((a: any, x) => ({ ...a, [x.channel]: (a[x.channel] || 0) + 1 }), {});
        return (
          <Card key={s.key} className={clsx(!s.active && 'opacity-75')}>
            <div className="flex flex-wrap items-center gap-4 p-5">
              <button onClick={() => setOpen(isOpen ? null : s.key)} className="flex min-w-0 flex-1 items-center gap-4 text-left">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-navy text-gold-300"><Icon className="size-5" /></div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 font-bold text-ink-950">{s.name}{s.custom && <Badge tone="gold">Propio</Badge>}{!s.active && <Badge tone="amber">En pausa</Badge>}</div>
                  <div className="mt-0.5 text-sm text-stone-500"><b className="font-medium text-stone-600">Cuándo inicia:</b> {s.trigger}</div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">{(['sms', 'email', 'task'] as const).filter((c) => counts[c]).map((c) => <Badge key={c} tone={CH[c].tone}>{counts[c]} {CH[c].label}</Badge>)}<Badge tone="dark">{s.enrolled} activos ahora</Badge></div>
                </div>
                <ChevronDown className={clsx('ml-auto size-5 shrink-0 text-stone-400 transition', isOpen && 'rotate-180')} />
              </button>
              <Switch on={s.active} disabled={!canEdit} onChange={() => toggle(s)} />
            </div>
            {isOpen && (
              <div className="border-t border-stone-100 px-5 pt-4 pb-5">
                {s.goal && <p className="mb-1 text-sm text-stone-600"><b>Objetivo:</b> {s.goal}</p>}
                <p className="mb-4 text-xs text-stone-500">{s.stopOnReply ? 'Se detiene cuando el cliente responde. ' : ''}Se detiene si el préstamo cambia a una etapa que no le corresponde o si el cliente responde STOP.{s.next ? ` Al terminar pasa a “${data.sequences.find((x) => x.key === s.next)?.name}”.` : ''}</p>
                <ol className="relative space-y-2.5 border-l-2 border-gold-200 pl-5">
                  {s.steps.map((st) => {
                    const c = CH[st.channel];
                    return (
                      <li key={st.id} className="relative">
                        <span className="absolute top-3 -left-[27px] size-3 rounded-full border-2 border-white bg-gold-500" />
                        <div className="rounded-xl bg-stone-50 p-3.5 ring-1 ring-stone-200">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-bold text-ink-950">{fmtDelay(st.delay_minutes)}</span>
                            <Badge tone={c.tone}><c.icon className="mr-1 size-3" />{c.label}</Badge>
                            {st.subject && <span className="truncate font-medium text-stone-700">“{st.subject}”</span>}
                            {canEdit && <span className="ml-auto flex gap-1"><button title="Editar" onClick={() => setEdit({ seq: s.key, step: st })} className="rounded-md p-1.5 text-stone-500 hover:bg-white"><Pencil className="size-4" /></button><button title="Eliminar" onClick={() => del(st)} className="rounded-md p-1.5 text-stone-500 hover:bg-white hover:text-red-600"><Trash2 className="size-4" /></button></span>}
                          </div>
                          <p className="mt-1.5 line-clamp-3 text-sm whitespace-pre-line text-stone-600">{st.body}</p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
                {canEdit && <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" icon={<Plus className="size-4" />} onClick={() => setEdit({ seq: s.key })}>Agregar paso</Button>
                  {s.custom
                    ? <><Button size="sm" variant="ghost" icon={<Pencil className="size-4" />} onClick={() => setNewSeq(s)}>Nombre y reglas</Button><Button size="sm" variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => delSeq(s)}>Borrar seguimiento</Button></>
                    : <Button size="sm" variant="ghost" icon={<Undo2 className="size-4" />} onClick={() => reset(s)}>Restaurar originales</Button>}</div>}
              </div>
            )}
          </Card>
        );
      })}
      {edit && <StepModal seq={edit.seq} step={edit.step} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); refetch(); }} />}
      {newSeq && <SeqModal seq={newSeq === 'new' ? undefined : newSeq} all={data.sequences} onClose={() => setNewSeq(null)} onSaved={(key) => { setNewSeq(null); refetch(); if (key) setOpen(key); }} />}
    </div>
  );
}

function SeqModal({ seq, all, onClose, onSaved }: { seq?: Seq; all: Seq[]; onClose: () => void; onSaved: (key?: string) => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: seq?.name || '', goal: seq?.goal || '', stop_on_reply: seq ? seq.stopOnReply : true, next: seq?.next || '' });
  const [err, setErr] = useState('');
  async function save() {
    setErr('');
    try {
      if (seq) { await api.put(`/api/sequences/${seq.key}/info`, f); toast('Seguimiento guardado'); onSaved(); }
      else { const r = await api.post<{ key: string }>('/api/sequences', f); toast('Seguimiento creado: ya trae un SMS y una tarea para empezar ✓'); onSaved(r.key); }
    } catch (e: any) { setErr(e.message); }
  }
  return (
    <Modal open onClose={onClose} title={seq ? 'Nombre y reglas del seguimiento' : 'Crear seguimiento'} footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={save}>{seq ? 'Guardar' : 'Crear'}</Button></>}>
      <div className="space-y-4">
        <Field label="Nombre"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ej.: Seguimiento compradores ITIN" autoFocus /></Field>
        <Field label="Objetivo (opcional)"><Input value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })} placeholder="Ej.: Que agende su llamada en los primeros 3 días" /></Field>
        <label className="flex items-start gap-3 rounded-xl bg-stone-50 p-3 text-sm"><input type="checkbox" className="mt-0.5 size-4 accent-gold-600" checked={f.stop_on_reply} onChange={(e) => setF({ ...f, stop_on_reply: e.target.checked })} /><span><b>Detener cuando el cliente responda</b><br /><span className="text-stone-500">Recomendado: cuando contesta, ya lo atiende una persona.</span></span></label>
        <Field label="Al terminar, pasar a (opcional)"><Select value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })}><option value="">Nada: termina aquí</option>{all.filter((x) => x.key !== seq?.key).map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}</Select></Field>
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      </div>
    </Modal>
  );
}

function CreateFunnelModal({ data, from, onClose, onCreated }: { data: Overview; from: string; onClose: () => void; onCreated: (slug: string) => void }) {
  const toast = useToast();
  const [src, setSrc] = useState(from);
  const base = data.funnels.find((f) => f.slug === src);
  const [name, setName] = useState(from ? `${base?.name} (copia)` : '');
  const [busy, setBusy] = useState(false);
  async function create() {
    setBusy(true);
    try { const r = await api.post<{ slug: string }>('/api/funnels', { name, from: src || undefined }); toast('Embudo creado ✓ Ahora personalízalo'); onCreated(r.slug); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title="Crear embudo" footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" loading={busy} onClick={create} icon={<Wand2 className="size-4" />}>Crear y editar</Button></>}>
      <div className="space-y-4">
        <Field label="Nombre del embudo" hint="Solo lo ves tú; también forma el link. Ej.: “Compradores en Orlando”."><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
        <Field label="Empezar desde">
          <Select value={src} onChange={(e) => { setSrc(e.target.value); const b = data.funnels.find((f) => f.slug === e.target.value); if (b && (!name || name.endsWith('(copia)'))) setName(`${b.name} (copia)`); }}>
            <option value="">En blanco (plantilla con ejemplos)</option>
            {data.funnels.filter((f) => !f.partner).map((f) => <option key={f.slug} value={f.slug}>Copia de: {f.name}</option>)}
          </Select>
        </Field>
        <p className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900">El embudo nuevo empieza apagado. Edita los textos, revisa la vista previa y enciéndelo cuando esté listo.</p>
      </div>
    </Modal>
  );
}

const ICON_LABEL: Record<string, string> = { home: 'Casa', briefcase: 'Negocio', idcard: 'ITIN', shield: 'Veteranos', trending: 'Inversión', hammer: 'Remodelación', refresh: 'Refinanciar', gauge: 'Crédito', handshake: 'Alianza' };
function FunnelEditor({ row, data, onClose, onSaved }: { row: FunnelRow; data: Overview; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [d, setD] = useState<PageData>(() => JSON.parse(JSON.stringify(row.page)));
  const [lang, setLang] = useState<'es' | 'en'>('es');
  const [busy, setBusy] = useState(false);
  const c = d[lang];
  const setC = (patch: Partial<PageCopy>) => setD({ ...d, [lang]: { ...c, ...patch } });
  const move = <T,>(arr: T[], i: number, dir: number) => { const a = [...arr]; const j = i + dir; if (j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j], a[i]]; return a; };
  async function save(close = true) {
    setBusy(true);
    try {
      const r = await api.put<{ warning: string | null }>(`/api/funnels/${row.slug}`, d);
      onSaved();
      if (r.warning) toast(r.warning, 'error'); else toast('Embudo guardado ✓');
      if (close) onClose();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  async function upload(file: File) {
    const fd = new FormData(); fd.append('file', file);
    try { const r = await api.post<{ image: string }>(`/api/funnels/${row.slug}/image`, fd); setD({ ...d, image: r.image }); onSaved(); toast('Foto lista ✓'); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function removeImg() { await api.del(`/api/funnels/${row.slug}/image`); setD({ ...d, image: '' }); onSaved(); }
  async function restore() {
    if (!(await confirm({ title: 'Volver al original', text: 'Se borran tus cambios de textos, foto y seguimiento de este embudo.', confirm: 'Restaurar', danger: true }))) return;
    await api.post(`/api/funnels/${row.slug}/restore`, {}); onSaved(); toast('Embudo restaurado'); onClose();
  }
  return (
    <Modal open onClose={onClose} size="xl" title={`Editar: ${row.name}`}
      footer={<>
        {row.builtin && row.edited && <Button variant="ghost" icon={<Undo2 className="size-4" />} onClick={restore} className="mr-auto">Volver al original</Button>}
        <a href={`/f/${row.slug}${lang === 'en' ? '?lang=en' : ''}`} target="_blank" rel="noreferrer"><Button icon={<ExternalLink className="size-4" />} onClick={() => save(false)}>Guardar y ver</Button></a>
        <Button variant="primary" loading={busy} onClick={() => save(true)}>Guardar</Button>
      </>}>
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="space-y-4">
          <Field label="Nombre interno"><Input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
          <Field label="Link"><div className="flex items-center gap-1 rounded-lg bg-stone-50 py-1 pr-1 pl-3 text-xs text-stone-600 ring-1 ring-stone-200"><span className="min-w-0 flex-1 truncate">{row.url}</span><button onClick={() => copyText(row.url, toast)} className="rounded-md p-1.5 hover:bg-white" aria-label="Copiar link"><Copy className="size-4" /></button></div></Field>
          <Field label="Ícono">
            <div className="grid grid-cols-5 gap-1.5">{data.icons.map((k) => { const I = FUNNEL_ICONS[k]; return <button key={k} title={ICON_LABEL[k]} aria-label={ICON_LABEL[k]} aria-pressed={d.icon === k} onClick={() => setD({ ...d, icon: k })} className={clsx('flex h-10 items-center justify-center rounded-lg ring-1', d.icon === k ? 'bg-gold-50 text-gold-700 ring-gold-400' : 'text-stone-500 ring-stone-200 hover:bg-stone-50')}><I className="size-5" /></button>; })}</div>
          </Field>
          {!d.partner && <>
            <Field label="Objetivo del cliente" hint="Define las preguntas del formulario."><Select value={d.goal} onChange={(e) => setD({ ...d, goal: e.target.value })}>{Object.entries(data.goals).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Programa del lead"><Select value={d.program} onChange={(e) => setD({ ...d, program: e.target.value })}>{Object.entries(data.programs).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Tipo de ingreso (opcional)" hint="Se marca solo en el formulario. Ej.: ITIN, Self-employed."><Input value={d.employment} onChange={(e) => setD({ ...d, employment: e.target.value })} /></Field>
            <Field label="Seguimiento automático" hint="Lo que recibe el lead al llenar el formulario.">
              <Select value={d.sequence} onChange={(e) => setD({ ...d, sequence: e.target.value })}>
                <option value="">Respuesta inmediata + 14 días (normal)</option>
                {data.sequences.filter((s) => s.key !== 'nuevo_lead').map((s) => <option key={s.key} value={s.key}>{s.name}{s.custom ? ' · propio' : ''}</option>)}
              </Select>
            </Field>
          </>}
          <Field label="Foto de portada (opcional)" hint="Se ve detrás del título. JPG, PNG o WebP, hasta 4 MB.">
            {d.image
              ? <div className="relative overflow-hidden rounded-xl ring-1 ring-stone-200"><img src={d.image} alt="" className="h-32 w-full object-cover" /><button onClick={removeImg} className="absolute top-2 right-2 rounded-full bg-white/90 p-1.5 shadow" aria-label="Quitar foto"><X className="size-4" /></button></div>
              : <label className="flex h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-300 text-sm text-stone-500 hover:border-gold-400 hover:bg-gold-50/40"><ImagePlus className="size-5" />Subir foto<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></label>}
          </Field>
        </div>
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-bold text-ink-950">Textos de la página</p>
            <div className="flex rounded-lg bg-stone-100 p-0.5 text-xs" role="group" aria-label="Idioma">{(['es', 'en'] as const).map((k) => <button key={k} aria-pressed={lang === k} onClick={() => setLang(k)} className={clsx('rounded-md px-3 py-1 font-semibold', lang === k ? 'bg-white text-ink-950 shadow-sm' : 'text-stone-500')}>{k === 'es' ? 'Español' : 'Inglés'}</button>)}</div>
          </div>
          <Field label="Título grande"><Textarea rows={2} value={c.title} onChange={(e) => setC({ title: e.target.value })} /></Field>
          <Field label="Subtítulo"><Textarea rows={2} value={c.sub} onChange={(e) => setC({ sub: e.target.value })} /></Field>
          <Field label="Texto del botón en celular (opcional)" hint={d.partner ? 'Por defecto: “Quiero ser aliado”.' : 'Por defecto: “Ver para cuánto califico”.'}><Input value={c.cta} onChange={(e) => setC({ cta: e.target.value })} maxLength={40} /></Field>
          <div>
            <p className="mb-1.5 text-sm font-semibold">Beneficios (con ✓)</p>
            <div className="space-y-2">{c.bullets.map((b, i) => (
              <div key={i} className="flex gap-1.5"><Input value={b} onChange={(e) => setC({ bullets: c.bullets.map((x, j) => (j === i ? e.target.value : x)) })} />
                <button onClick={() => setC({ bullets: move(c.bullets, i, -1) })} disabled={i === 0} className="rounded-md p-2 text-stone-400 hover:bg-stone-100 disabled:opacity-30" aria-label="Subir"><ArrowUp className="size-4" /></button>
                <button onClick={() => setC({ bullets: c.bullets.filter((_, j) => j !== i) })} className="rounded-md p-2 text-stone-400 hover:bg-stone-100 hover:text-red-600" aria-label="Quitar"><Trash2 className="size-4" /></button></div>
            ))}</div>
            {c.bullets.length < 6 && <Button size="sm" variant="ghost" className="mt-1.5" icon={<Plus className="size-4" />} onClick={() => setC({ bullets: [...c.bullets, ''] })}>Agregar beneficio</Button>}
          </div>
          <div>
            <p className="mb-1.5 text-sm font-semibold">Preguntas frecuentes</p>
            <div className="space-y-2.5">{c.faq.map(([q, a], i) => (
              <div key={i} className="rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
                <div className="flex gap-1.5"><Input value={q} placeholder="Pregunta" onChange={(e) => setC({ faq: c.faq.map((x, j) => (j === i ? [e.target.value, x[1]] : x)) as [string, string][] })} />
                  <button onClick={() => setC({ faq: move(c.faq, i, -1) })} disabled={i === 0} className="rounded-md p-2 text-stone-400 hover:bg-white disabled:opacity-30" aria-label="Subir"><ArrowUp className="size-4" /></button>
                  <button onClick={() => setC({ faq: move(c.faq, i, 1) })} disabled={i === c.faq.length - 1} className="rounded-md p-2 text-stone-400 hover:bg-white disabled:opacity-30" aria-label="Bajar"><ArrowDown className="size-4" /></button>
                  <button onClick={() => setC({ faq: c.faq.filter((_, j) => j !== i) })} className="rounded-md p-2 text-stone-400 hover:bg-white hover:text-red-600" aria-label="Quitar"><Trash2 className="size-4" /></button></div>
                <Textarea rows={2} className="mt-2" value={a} placeholder="Respuesta" onChange={(e) => setC({ faq: c.faq.map((x, j) => (j === i ? [x[0], e.target.value] : x)) as [string, string][] })} />
              </div>
            ))}</div>
            {c.faq.length < 10 && <Button size="sm" variant="ghost" className="mt-1.5" icon={<Plus className="size-4" />} onClick={() => setC({ faq: [...c.faq, ['', '']] })}>Agregar pregunta</Button>}
          </div>
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Cumplimiento: si escribes una tasa, pago mensual o monto de inicial, debes mostrar también el APR y los términos (Reg Z). No uses testimonios inventados.</p>
        </div>
      </div>
    </Modal>
  );
}

const VARS = ['{nombre}', '{programa}', '{lo_nombre}', '{lo_telefono}', '{empresa}', '{portal}', '{calculadora}', '{aplicar}', '{agendar}', '{alerta}', '{guias}', '{review}', '{realtor}', '{monto}'];

function StepModal({ seq, step, onClose, onSaved }: { seq: string; step?: Step; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const m = step?.delay_minutes ?? 1440;
  const [f, setF] = useState<any>({ channel: step?.channel || 'sms', days: Math.floor(m / 1440), hours: Math.floor((m % 1440) / 60), minutes: m % 60, subject: step?.subject || '', body: step?.body || '', subject_en: step?.subject_en || '', body_en: step?.body_en || '' });
  const [err, setErr] = useState('');
  const s = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  async function save() {
    setErr('');
    try {
      if (step) await api.put(`/api/sequence-steps/${step.id}`, f); else await api.post(`/api/sequences/${seq}/steps`, f);
      toast('Paso guardado'); onSaved();
    } catch (e: any) { setErr(e.message); }
  }
  const email = f.channel === 'email';
  return (
    <Modal open onClose={onClose} title={step ? 'Editar paso' : 'Nuevo paso'} size="lg" footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Canal"><Select value={f.channel} onChange={s('channel')}><option value="sms">SMS</option><option value="email">Email</option><option value="task">Tarea para el LO</option></Select></Field>
          <Field label="Días después"><Input type="number" min={0} value={f.days} onChange={s('days')} /></Field>
          <Field label="+ horas"><Input type="number" min={0} max={23} value={f.hours} onChange={s('hours')} /></Field>
          <Field label="+ minutos"><Input type="number" min={0} max={59} value={f.minutes} onChange={s('minutes')} /></Field>
        </div>
        <p className="-mt-2 text-xs text-stone-500">Se cuenta desde que el cliente entra a esta secuencia. Resultado: <b>{fmtDelay(Number(f.days) * 1440 + Number(f.hours) * 60 + Number(f.minutes))}</b>.</p>
        {email && <Field label="Asunto (español)"><Input value={f.subject} onChange={s('subject')} /></Field>}
        <Field label={f.channel === 'task' ? 'Título de la tarea' : 'Mensaje (español)'}><Textarea rows={f.channel === 'email' ? 8 : 3} value={f.body} onChange={s('body')} /></Field>
        {f.channel !== 'task' && <>
          {email && <Field label="Asunto (inglés, opcional)"><Input value={f.subject_en} onChange={s('subject_en')} /></Field>}
          <Field label="Mensaje (inglés, opcional)" hint="Se usa con los clientes que tienen idioma inglés."><Textarea rows={email ? 6 : 3} value={f.body_en} onChange={s('body_en')} /></Field>
        </>}
        <div className="flex flex-wrap gap-1.5">{VARS.map((v) => <button key={v} onClick={() => setF({ ...f, body: f.body + v })} className="rounded-md bg-stone-100 px-2 py-1 font-mono text-xs text-stone-600 hover:bg-gold-100">{v}</button>)}</div>
        {f.channel === 'sms' && <p className="text-xs text-stone-500">A cada SMS se le agrega automáticamente “Responde STOP para no recibir mensajes”. {f.body.length} caracteres.</p>}
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      </div>
    </Modal>
  );
}

