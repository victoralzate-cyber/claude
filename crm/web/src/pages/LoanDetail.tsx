import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  ArrowLeft, Phone, Mail, MessageCircle, Link2, Copy, MoreHorizontal, Upload, Download, Trash2, Plus, Eye, EyeOff, ShieldCheck, Send,
  Check, FileText, StickyNote, PhoneCall, Users, ExternalLink, PauseCircle, XCircle, PlayCircle, Sparkles, RefreshCw, Lock, Paperclip, BookOpen, Home } from 'lucide-react';
import { api } from '../lib/api';
import { useMeta, programName, stageName, useSession } from '../lib/session';
import { fmtTime, money, pct, fdate, fdatetime, relTime, daysUntil, fullName, fileSize, waLink, formatPhone, todayStr } from '../lib/format';
import { ConversationPanel, DocRequest } from '../components/Conversation';
import { Button, Card, CardHeader, Field, Input, MoneyInput, Modal, PageLoader, Select, Tabs, Textarea, Badge, Avatar, Empty, Progress, Switch, useToast, useConfirm, copyText } from '../components/ui';
import { StageBadge, LockBadge, KV } from '../components/bits';
import { LicenseBanner } from '../components/Ops';
import { ComplianceCard, ApptButton } from '../components/LoanPro';
import { AiFileButton, MismoButton, AiReviewButton } from '../components/ai';
import { HeatBadge, DocDataCard } from '../components/Signals';
import { CallNotesButton } from '../components/CallNotes';
import { CallButton } from '../components/Calls';
import { CreditPlanCard } from './GrowthPlus';
import type { Loan, Item, FileRec, Task, Activity, Partner, Template, Borrower } from '../lib/types';
import { useBrand, brandLine } from '../lib/brand';

type Sig = { id: number; title: string; status: string; signer_name?: string; signed_at?: string; created_at: string };
type Detail = { signatures: Sig[]; loan: Loan; borrower: Borrower; coBorrower?: Borrower; realtor?: Partner; title?: Partner; items: Item[]; files: FileRec[]; tasks: Task[]; activities: Activity[]; history: any[]; otherLoans: any[]; portalUrl: string };
const ITEM_STATUS: Record<string, { label: string; tone: any }> = {
  needed: { label: 'Pendiente', tone: 'gray' }, received: { label: 'Recibido', tone: 'blue' }, review: { label: 'En revisión', tone: 'violet' },
  approved: { label: 'Aprobado', tone: 'green' }, rejected: { label: 'Rechazado', tone: 'red' }, waived: { label: 'No aplica', tone: 'gray' },
};

export default function LoanDetail() {
  const { id } = useParams();
  const meta = useMeta();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const nav = useNavigate();
  const { user } = useSession();
  const [tab, setTab] = useState<'summary' | 'details' | 'docs' | 'tasks' | 'messages'>('summary');
  const [lostOpen, setLostOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const { data, isLoading, error } = useQuery<Detail>({ queryKey: ['loan', id], queryFn: () => api.get(`/api/loans/${id}`) });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['loan', id] }); qc.invalidateQueries({ queryKey: ['loans'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); qc.invalidateQueries({ queryKey: ['tasks'] }); };

  if (isLoading) return <PageLoader />;
  if (error || !data) return <Empty title="Préstamo no encontrado" action={<Link to="/pipeline"><Button>Volver al pipeline</Button></Link>} />;
  const { loan: l, borrower: b } = data;
  const name = l.entity_name || fullName(b);
  const pending = data.items.filter((i) => ['needed', 'rejected'].includes(i.status) && i.status !== 'waived');
  const openTasks = data.tasks.filter((t) => !t.done_at);
  const stages = (meta?.stages ?? []).filter((s) => !s.hidden || s.key === l.stage);
  const curIdx = stages.findIndex((s) => s.key === l.stage);
  const isInvest = l.occupancy === 'investment' || meta?.programs[l.program]?.group === 'Inversión';

  async function moveTo(stage: string) {
    if (stage === l.stage) return;
    if (stage === 'closed' && !(await confirm({ title: 'Marcar como cerrado', text: 'El préstamo pasará a Cerrado/Fondeado y se programarán las tareas de post-cierre (review, referidos, seguimiento a 6 meses).', confirm: 'Sí, cerrado' }))) return;
    try { await api.post(`/api/loans/${l.id}/stage`, { stage }); toast(`Etapa: ${stageName(meta, stage)} · automatizaciones ejecutadas`); refresh(); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function setStatus(status: string, reason?: string) {
    await api.post(`/api/loans/${l.id}/status`, { status, reason }); setMenu(false); setLostOpen(false); toast('Estado actualizado'); refresh();
  }
  async function remove() {
    setMenu(false);
    if (!(await confirm({ title: 'Eliminar préstamo', text: `Se eliminará ${l.number} con todos sus documentos, tareas y actividad. Esta acción no se puede deshacer.`, confirm: 'Eliminar', danger: true }))) return;
    await api.del(`/api/loans/${l.id}`); toast('Préstamo eliminado'); qc.invalidateQueries(); nav('/pipeline');
  }

  return (
    <div className="mx-auto max-w-[1400px]">
      <Link to="/pipeline" className="mb-4 inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-ink-900"><ArrowLeft className="size-4" />Pipeline</Link>
      <LicenseBanner loanId={l.id} />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-start gap-4 p-5 sm:p-6">
          <Avatar name={name} size="lg" />
          <div className="min-w-0 flex-1 basis-[300px]">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[26px] leading-tight font-extrabold">{name}</h1>
              <StageBadge stage={l.stage} status={l.status} />
              {(l as any).lead_score != null && <Badge tone={(l as any).lead_score >= 65 ? 'red' : (l as any).lead_score >= 40 ? 'amber' : 'gray'}>{(l as any).lead_score >= 65 ? '🔥 ' : ''}Puntaje {(l as any).lead_score}</Badge>}
              {['lead', 'contacted', 'prequal', 'application', 'preapproved'].includes(l.stage) && l.status === 'active' && <HeatBadge value={(l as any).heat} />}
              {l.priority === 'high' && <Badge tone="red">Prioridad alta</Badge>}
              <Badge tone={routeOf(meta, l) === 'B' ? 'blue' : 'gold'}>{meta?.routes?.[routeOf(meta, l)] || `Ruta ${routeOf(meta, l)}`}</Badge>
              {l.client_type && <Badge tone="gray">TYPE-{l.client_type}</Badge>}
              {l.escalation && <Badge tone={l.escalation === 'red' ? 'red' : l.escalation === 'yellow' ? 'amber' : 'green'}>● {meta?.escalation?.[l.escalation] || l.escalation}</Badge>}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-stone-500">
              <span className="font-medium text-stone-700">{l.number}</span><span>{programName(meta, l.program)}</span>
              <span>{{ purchase: 'Compra', refi: 'Refinanciamiento', cashout: 'Cash-out', construction: 'Construcción' }[l.purpose] ?? l.purpose}</span>
              {l.property_address && <span>{l.property_address}{l.property_city ? `, ${l.property_city}` : ''}{l.property_state ? ` ${l.property_state}` : ''}</span>}
            </div>
            {l.status === 'lost' && <p className="mt-2 text-sm text-red-700">Perdido{l.lost_reason ? `: ${l.lost_reason}` : ''}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {b.phone && <a href={`tel:${b.phone}`}><Button icon={<Phone className="size-4" />} size="sm">Llamar</Button></a>}
            {waLink(b.phone) && <a href={waLink(b.phone)!} target="_blank" rel="noreferrer"><Button icon={<MessageCircle className="size-4" />} size="sm">WhatsApp</Button></a>}
            <CallButton loanId={l.id} phone={b.phone} onDone={refresh} />
            <CallNotesButton loanId={l.id} onDone={refresh} />
            <Button size="sm" icon={<Link2 className="size-4" />} onClick={() => copyText(data.portalUrl, toast)}>Link del portal</Button>
            <Link to={`/loans/${l.id}/letter`}><Button size="sm" variant="gold" icon={<FileText className="size-4" />}>Carta pre-aprobación</Button></Link>
            <Button size="sm" icon={<Home className="size-4" />} onClick={async () => { try { const r = await api.post(`/api/loans/${l.id}/tvre`, {}); toast(r.existed ? 'Ya tenía una oportunidad TVRE' : 'Oportunidad TVRE creada'); nav(`/pipeline?p=${r.pipeline_id}&deal=${r.id}`); } catch (e: any) { toast(e.message, 'error'); } }}>Oportunidad TVRE</Button>
            {['admin', 'lo', 'processor'].includes(user!.role) && <><AiReviewButton loanId={l.id} onDone={refresh} /><MismoButton loanId={l.id} canPii /></>}
            <div className="relative">
              <Button size="sm" variant="ghost" onClick={() => setMenu(!menu)} aria-label="Más acciones"><MoreHorizontal className="size-4" /></Button>
              {menu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
                  <div className="anim-fade absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-xl border border-stone-200 bg-white py-1 shadow-xl">
                    <a href={data.portalUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-stone-50"><ExternalLink className="size-4" />Ver portal del cliente</a>
                    {l.status !== 'active' && <MenuBtn icon={PlayCircle} onClick={() => setStatus('active')}>Reactivar</MenuBtn>}
                    {l.status === 'active' && <MenuBtn icon={PauseCircle} onClick={() => setStatus('on_hold')}>Poner en pausa</MenuBtn>}
                    {l.status !== 'lost' && <MenuBtn icon={XCircle} onClick={() => { setMenu(false); setLostOpen(true); }}>Marcar como perdido</MenuBtn>}
                    <MenuBtn icon={RefreshCw} onClick={async () => { setMenu(false); if (await confirm({ title: 'Regenerar link del portal', text: 'El link anterior dejará de funcionar. Tendrás que enviarle el nuevo al cliente.' })) { await api.post(`/api/loans/${l.id}/portal-token`); refresh(); toast('Nuevo link generado'); } }}>Regenerar link del portal</MenuBtn>
                    {['admin', 'lo'].includes(user!.role) && <MenuBtn icon={Trash2} danger onClick={remove}>Eliminar préstamo</MenuBtn>}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Stage stepper */}
        <div className="overflow-x-auto border-t border-stone-100 px-5 py-4 scrollbar-thin sm:px-6">
          <ol className="flex min-w-max items-center">
            {stages.map((s, i) => {
              const done = i < curIdx, cur = i === curIdx;
              return (
                <li key={s.key} className="flex items-center">
                  <button onClick={() => moveTo(s.key)} title={`Mover a ${s.name}`}
                    className={clsx('flex items-center gap-2 rounded-full px-2.5 py-1.5 text-xs font-medium transition',
                      cur ? 'bg-ink-950 text-white' : done ? 'text-ink-900 hover:bg-stone-100' : 'text-stone-400 hover:bg-stone-100 hover:text-stone-700')}>
                    <span className={clsx('flex size-5 items-center justify-center rounded-full text-[10px] font-bold', cur ? 'bg-gold-400 text-ink-950' : done ? 'bg-gold-100 text-gold-700' : 'bg-stone-100')}>
                      {done ? <Check className="size-3" /> : i + 1}
                    </span>
                    {s.name}
                  </button>
                  {i < stages.length - 1 && <span className={clsx('mx-1 h-px w-5', i < curIdx ? 'bg-gold-400' : 'bg-stone-200')} />}
                </li>
              );
            })}
          </ol>
        </div>

        {/* Key numbers */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-stone-100 bg-stone-50/60 px-5 py-4 sm:grid-cols-4 sm:px-6 lg:grid-cols-8">
          <KV label="Monto" value={money(l.amount)} />
          <KV label={l.purpose === 'purchase' ? 'Precio' : 'Valor'} value={money(l.appraised_value || l.purchase_price)} />
          <KV label="LTV" value={pct(l.ltv)} />
          <KV label="Tasa" value={l.rate ? `${l.rate.toFixed(3)}%` : '—'} />
          <KV label="Pago P&I" value={l.payment ? money(l.payment) : '—'} />
          {isInvest ? <KV label="DSCR aprox." value={l.dscr ? l.dscr.toFixed(2) + 'x' : '—'} /> : <KV label="DTI aprox." value={pct(l.dti)} />}
          <KV label="Rate lock" value={l.lock_expires ? <span className={clsx(l.lockDays !== null && l.lockDays <= 7 && 'text-amber-700', l.lockDays !== null && l.lockDays <= 2 && 'text-red-600')}>{fdate(l.lock_expires, { month: 'short', day: 'numeric' })} · {l.lockDays! < 0 ? 'vencido' : `${l.lockDays}d`}</span> : 'Sin lock'} />
          <KV label="Cierre" value={l.closing_date ? `${fdate(l.closing_date, { month: 'short', day: 'numeric' })} · ${daysUntil(l.closing_date)}d` : '—'} />
        </div>
      </Card>

      <Tabs className="mt-6" value={tab} onChange={setTab} tabs={[
        { key: 'summary', label: 'Resumen' }, { key: 'details', label: 'Detalles del préstamo' },
        { key: 'docs', label: 'Documentos', count: pending.length }, { key: 'tasks', label: 'Tareas', count: openTasks.length }, { key: 'messages', label: 'Conversación' },
      ]} />

      <div className="mt-6">
        {tab === 'summary' && <Summary data={data} refresh={refresh} goDocs={() => setTab('docs')} goMsg={() => setTab('messages')} />}
        {tab === 'details' && <Details loan={l} refresh={refresh} />}
        {tab === 'docs' && <Docs data={data} refresh={refresh} goMsg={() => setTab('messages')} />}
        {tab === 'tasks' && <LoanTasks loanId={l.id} tasks={data.tasks} refresh={refresh} />}
        {tab === 'messages' && <div className="space-y-6"><ConversationPanel loanId={l.id} className="h-[640px]" /><Messages data={data} refresh={refresh} /></div>}
      </div>

      <LostModal open={lostOpen} onClose={() => setLostOpen(false)} onSave={(r) => setStatus('lost', r)} reasons={meta?.lostReasons ?? []} />
    </div>
  );
}

const MenuBtn = ({ icon: Icon, children, onClick, danger }: any) => (
  <button onClick={onClick} className={clsx('flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-stone-50', danger && 'text-red-700')}><Icon className="size-4" />{children}</button>
);

function LostModal({ open, onClose, onSave, reasons }: { open: boolean; onClose: () => void; onSave: (r: string) => void; reasons: string[] }) {
  const [r, setR] = useState(reasons[0] ?? '');
  return (
    <Modal open={open} onClose={onClose} title="Marcar como perdido" size="sm" footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="danger" onClick={() => onSave(r)}>Marcar perdido</Button></>}>
      <Field label="Motivo"><Select value={r} onChange={(e) => setR(e.target.value)}>{reasons.map((x) => <option key={x}>{x}</option>)}</Select></Field>
      <p className="mt-3 text-sm text-stone-500">Se creará una tarea de seguimiento en 90 días. Muchos leads perdidos regresan.</p>
    </Modal>
  );
}

// ============ SUMMARY ============
function Summary({ data, refresh, goDocs, goMsg }: { data: Detail; refresh: () => void; goDocs: () => void; goMsg: () => void }) {
  const { user } = useSession();
  const { loan: l, borrower: b, realtor, title } = data;
  const meta = useMeta();
  const toast = useToast();
  const [note, setNote] = useState('');
  const [type, setType] = useState<'note' | 'call' | 'meeting'>('note');
  const [pii, setPii] = useState(false);
  const docsPct = l.items_total ? Math.round((l.items_done / l.items_total) * 100) : 0;
  async function addNote() {
    if (!note.trim()) return;
    await api.post(`/api/loans/${l.id}/activities`, { type, body: note }); setNote(''); toast('Registrado'); refresh();
  }
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <Card>
          <CardHeader title="Registrar actividad" />
          <div className="px-5 pb-5">
            <div className="mb-2 flex gap-1">
              {([['note', 'Nota', StickyNote], ['call', 'Llamada', PhoneCall], ['meeting', 'Reunión', Users]] as const).map(([k, lbl, I]) => (
                <button key={k} onClick={() => setType(k)} className={clsx('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm', type === k ? 'bg-ink-950 text-white' : 'text-stone-600 hover:bg-stone-100')}><I className="size-4" />{lbl}</button>
              ))}
            </div>
            <Textarea rows={3} placeholder={type === 'call' ? 'Resumen de la llamada, acuerdos, próximos pasos…' : 'Escribe una nota…'} value={note} onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) addNote(); }} />
            <div className="mt-2 flex justify-end"><Button variant="primary" size="sm" onClick={addNote} disabled={!note.trim()}>Guardar</Button></div>
          </div>
        </Card>
        <Card>
          <CardHeader title="Historial" subtitle={`${data.activities.length} eventos`} />
          <Timeline items={data.activities} />
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader title="Cliente" action={<Link to={`/contacts/${b.id}`} className="text-sm font-medium text-gold-700 hover:underline">Ver perfil</Link>} />
          <div className="space-y-2.5 px-5 pb-5 text-sm">
            <div className="font-semibold">{fullName(b)}{b.entity_name && <span className="font-normal text-stone-500"> · {b.entity_name}</span>}</div>
            {b.phone && <a href={`tel:${b.phone}`} className="flex items-center gap-2 text-stone-600 hover:text-ink-900"><Phone className="size-4 text-stone-400" />{formatPhone(b.phone)}</a>}
            {b.email && <a href={`mailto:${b.email}`} className="flex items-center gap-2 break-all text-stone-600 hover:text-ink-900"><Mail className="size-4 shrink-0 text-stone-400" />{b.email}</a>}
            <div className="flex items-center gap-2 text-stone-600"><span className="text-stone-400">Idioma:</span>{b.language === 'en' ? 'English' : 'Español'}</div>
            {data.coBorrower && <div className="text-stone-600"><span className="text-stone-400">Co-borrower:</span> {fullName(data.coBorrower)}</div>}
            <Button size="sm" variant="subtle" className="mt-1 w-full" icon={<ShieldCheck className="size-4" />} onClick={() => setPii(true)}>Datos sensibles (SSN, ID)</Button>
            <div className="flex justify-center pt-1"><ApptButton loanId={l.id} name={fullName(b)} onDone={refresh} /></div>
          </div>
        </Card>
        <ComplianceCard loanId={l.id} onChange={refresh} />
        {(['lead', 'contacted', 'prequal'].includes(l.stage) || l.status === 'on_hold') && <CreditPlanCard loanId={l.id} />}
        <Card>
          <CardHeader title="Documentos" action={<button onClick={goDocs} className="text-sm font-medium text-gold-700 hover:underline">Gestionar</button>} />
          <div className="px-5 pb-5">
            <div className="flex items-baseline justify-between"><span className="font-display text-2xl font-bold tabular">{docsPct}%</span><span className="text-sm text-stone-500">{l.items_done} de {l.items_total} completos</span></div>
            <Progress value={docsPct} className="mt-2" tone={docsPct === 100 ? 'green' : 'gold'} />
            {docsPct < 100 && <Button size="sm" className="mt-4 w-full" icon={<Send className="size-4" />} onClick={goMsg}>Pedir documentos pendientes</Button>}
          </div>
        </Card>
        {['admin', 'lo', 'processor'].includes(user!.role) && <DocDataCard loanId={l.id} onChange={refresh} />}
        <SignaturesCard loanId={l.id} sigs={data.signatures} onChange={refresh} />
        <FollowUpCard loanId={l.id} onChange={refresh} />
        <ConsentsCard loanId={l.id} />
        <Card>
          <CardHeader title="Equipo y aliados" />
          <div className="space-y-3 px-5 pb-5 text-sm">
            <Row label="Loan Officer" value={l.lo_name} />
            {(l.processor_id || l.processor2_id) && <Row label="Processor" value={meta?.users.find((u) => u.id === l.processor_id)?.name || '—'} sub={l.processor2_id ? `Respaldo: ${meta?.users.find((u) => u.id === l.processor2_id)?.name}` : undefined} />}
            {realtor ? <Row label="Realtor" value={<Link to={`/partners/${realtor.id}`} className="hover:underline">{realtor.name}</Link>} sub={[realtor.company, formatPhone(realtor.phone)].filter(Boolean).join(' · ')} /> : <Row label="Realtor" value="—" />}
            {realtor && <RealtorShare loanId={l.id} value={(l as any).realtor_share} realtorName={realtor.name} onChange={refresh} />}
            {title && <Row label="Title / Escrow" value={<Link to={`/partners/${title.id}`} className="hover:underline">{title.name}</Link>} />}
            <Row label="Lender" value={l.lender || '—'} sub={l.lender_loan_number ? `#${l.lender_loan_number}` : undefined} />
            <Row label="Origen" value={l.source || '—'} />
          </div>
        </Card>
        <Card className="border-ink-800 bg-ink-950 text-white">
          <div className="p-5">
            <div className="flex items-center gap-2 text-gold-300"><Sparkles className="size-4" /><span className="text-sm font-semibold">Portal del cliente</span></div>
            <p className="mt-2 text-sm text-stone-400">Tu cliente ve su avance, la lista de documentos pendientes y sube archivos cifrados desde su teléfono.</p>
            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="gold" icon={<Copy className="size-4" />} onClick={() => copyText(data.portalUrl, toast)}>Copiar link</Button>
              <a href={data.portalUrl} target="_blank" rel="noreferrer"><Button size="sm" className="border-ink-700 bg-ink-800 text-white hover:bg-ink-700" icon={<ExternalLink className="size-4" />}>Abrir</Button></a>
            </div>
          </div>
        </Card>
        {data.otherLoans.length > 0 && (
          <Card>
            <CardHeader title="Otros préstamos del cliente" />
            <div className="px-2 pb-2">{data.otherLoans.map((o) => <Link key={o.id} to={`/loans/${o.id}`} className="flex items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-stone-50"><span>{o.number}</span><StageBadge stage={o.stage} status={o.status} /></Link>)}</div>
          </Card>
        )}
      </div>
      <SensitiveModal open={pii} onClose={() => setPii(false)} borrowerId={b.id} />
    </div>
  );
}
const Row = ({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) => (
  <div className="flex justify-between gap-3"><span className="text-stone-500">{label}</span><span className="min-w-0 text-right"><span className="block truncate font-medium">{value}</span>{sub && <span className="block truncate text-xs text-stone-500">{sub}</span>}</span></div>
);

const ACT_ICON: Record<string, any> = { note: StickyNote, call: PhoneCall, meeting: Users, email: Mail, sms: MessageCircle, whatsapp: MessageCircle, stage: Sparkles, upload: Upload, portal: ExternalLink, doc: FileText, task: Check, system: RefreshCw };
export function Timeline({ items }: { items: Activity[] }) {
  if (!items.length) return <Empty title="Sin actividad todavía" />;
  return (
    <ol className="px-5 pb-5">
      {items.map((a) => {
        const I = ACT_ICON[a.type] || StickyNote;
        const m = a.meta ? JSON.parse(a.meta) : null;
        return (
          <li key={a.id} className="relative flex gap-3 pb-5 last:pb-0">
            <span className="absolute top-8 bottom-0 left-4 w-px bg-stone-200 last:hidden" />
            <span className={clsx('z-[1] flex size-8 shrink-0 items-center justify-center rounded-full ring-4 ring-white',
              a.type === 'stage' ? 'bg-gold-100 text-gold-700' : ['email', 'sms', 'whatsapp'].includes(a.type) ? 'bg-sky-50 text-sky-700' : a.type === 'portal' || a.type === 'upload' ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-600')}><I className="size-4" /></span>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-stone-500">
                <span className="font-semibold text-stone-700">{a.user_name || a.actor || 'Sistema'}</span><span>{fdatetime(a.created_at)}</span>
                {m?.to && <span>→ {m.to}</span>}
                {m?.status === 'not_sent' && <Badge tone="red">No enviado: {m.error}</Badge>}
                {m?.status === 'sent' && <Badge tone="green">Enviado</Badge>}
              </div>
              <div className="mt-1 text-sm whitespace-pre-line text-ink-900">{a.body}</div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function SensitiveModal({ open, onClose, borrowerId }: { open: boolean; onClose: () => void; borrowerId: number }) {
  const [data, setData] = useState<any>(null);
  const [edit, setEdit] = useState<any>({});
  const [show, setShow] = useState(false);
  const toast = useToast();
  useEffect(() => { if (!open) { setData(null); setShow(false); } }, [open]);
  const reveal = async () => { const d = await api.get(`/api/borrowers/${borrowerId}/sensitive`); setData(d); setEdit(d); setShow(true); };
  const save = async () => { await api.put(`/api/borrowers/${borrowerId}/sensitive`, edit); toast('Datos guardados cifrados'); setData(edit); };
  const mask = (s?: string) => (s ? '•••-••-' + s.replace(/\D/g, '').slice(-4) : '—');
  return (
    <Modal open={open} onClose={onClose} title="Datos sensibles" size="md" footer={show ? <><Button onClick={onClose}>Cerrar</Button><Button variant="primary" onClick={save}>Guardar</Button></> : undefined}>
      <div className="mb-4 flex gap-3 rounded-lg bg-gold-50 p-3 text-sm text-gold-700"><Lock className="mt-0.5 size-4 shrink-0" />Cifrados con AES-256. Cada vez que alguien los ve queda registrado en la auditoría.</div>
      {!show ? (
        <div className="text-center"><Button variant="primary" icon={<Eye className="size-4" />} onClick={reveal}>Mostrar datos</Button></div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="SSN" hint={`Guardado: ${mask(data?.ssn)}`}><Input value={edit.ssn || ''} onChange={(e) => setEdit({ ...edit, ssn: e.target.value })} placeholder="000-00-0000" autoComplete="off" /></Field>
          <Field label="ITIN"><Input value={edit.itin || ''} onChange={(e) => setEdit({ ...edit, itin: e.target.value })} autoComplete="off" /></Field>
          <Field label="Fecha de nacimiento"><Input type="date" value={edit.dob || ''} onChange={(e) => setEdit({ ...edit, dob: e.target.value })} /></Field>
          <Field label="# de licencia / ID"><Input value={edit.id_number || ''} onChange={(e) => setEdit({ ...edit, id_number: e.target.value })} autoComplete="off" /></Field>
          <Field label="Estado del ID"><Input value={edit.id_state || ''} onChange={(e) => setEdit({ ...edit, id_state: e.target.value })} maxLength={2} /></Field>
          <Field label="Vence"><Input type="date" value={edit.id_expires || ''} onChange={(e) => setEdit({ ...edit, id_expires: e.target.value })} /></Field>
          <button className="col-span-full flex items-center gap-1.5 text-sm text-stone-500 hover:text-ink-900" onClick={() => { setShow(false); setData(null); }}><EyeOff className="size-4" />Ocultar</button>
        </div>
      )}
    </Modal>
  );
}

// Regla Diamond and helpers for the classification fields
const routeOf = (meta: any, l: any) => (l.occupancy === 'investment' || meta?.programs?.[l.program]?.group === 'Inversión' ? 'B' : 'A');
function suggestType(meta: any, l: any) {
  if (l.program === 'foreign_national') return 'D';
  if (l.program === 'construction' && l.occupancy === 'investment') return 'H';
  if (routeOf(meta, l) === 'B') return 'C';
  if (['refi', 'heloc'].includes(l.program) || l.purpose === 'refi') return 'B';
  if (['bankstatement', 'p1099'].includes(l.program)) return 'E';
  return 'A';
}
function lenderHint(meta: any, f: any) {
  const x = meta?.lenders?.find((y: any) => y.name.toLowerCase() === String(f.lender || '').toLowerCase());
  if (!x) return 'Elige del catálogo (Ajustes → Lenders) o escribe uno';
  if (f.program === 'foreign_national' && !x.foreign_national) return `⚠️ ${x.name} no acepta Foreign National`;
  return meta?.lenderCategories?.[x.category] || '';
}

// ============ DETAILS (editable) ============
function Details({ loan, refresh }: { loan: Loan; refresh: () => void }) {
  const brand = useBrand();
  const meta = useMeta();
  const toast = useToast();
  const [f, setF] = useState<any>(loan);
  const [busy, setBusy] = useState(false);
  const { data: partners } = useQuery<Partner[]>({ queryKey: ['partners'], queryFn: () => api.get('/api/partners') });
  useEffect(() => setF(loan), [loan]);
  const dirty = useMemo(() => Object.keys(f).some((k) => (f[k] ?? '') !== ((loan as any)[k] ?? '')), [f, loan]);
  const s = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const n = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value === '' ? null : Number(e.target.value) });
  const m = (k: string) => (v: number | null) => setF({ ...f, [k]: v });
  async function save() {
    setBusy(true);
    const changed = Object.fromEntries(Object.keys(f).filter((k) => (f[k] ?? '') !== ((loan as any)[k] ?? '')).map((k) => [k, f[k] === '' ? null : f[k]]));
    try { await api.patch(`/api/loans/${loan.id}`, changed); toast('Cambios guardados'); refresh(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const users = meta?.users ?? [];
  const sec = 'grid gap-4 px-5 pb-5 sm:grid-cols-2 lg:grid-cols-4';
  return (
    <div className="space-y-6 pb-20">
      <Card><CardHeader title="Préstamo" />
        <div className={sec}>
          <Field label="Programa"><Select value={f.program} onChange={s('program')}>{meta && Object.entries(meta.programs).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}</Select></Field>
          <Field label="Propósito"><Select value={f.purpose} onChange={s('purpose')}><option value="purchase">Compra</option><option value="refi">Refinanciamiento</option><option value="cashout">Cash-out</option><option value="construction">Construcción</option></Select></Field>
          <Field label="Ocupación"><Select value={f.occupancy} onChange={s('occupancy')}><option value="primary">Principal</option><option value="second">Segunda casa</option><option value="investment">Inversión</option></Select></Field>
          <Field label="Prioridad"><Select value={f.priority} onChange={s('priority')}><option value="normal">Normal</option><option value="high">Alta</option><option value="low">Baja</option></Select></Field>
          <Field label="Monto del préstamo"><MoneyInput value={f.amount} onChange={m('amount')} /></Field>
          <Field label="Precio de compra"><MoneyInput value={f.purchase_price} onChange={m('purchase_price')} /></Field>
          <Field label="Valor de avalúo"><MoneyInput value={f.appraised_value} onChange={m('appraised_value')} /></Field>
          <Field label="Down payment"><MoneyInput value={f.down_payment} onChange={m('down_payment')} /></Field>
          <Field label="Tasa (%)"><Input type="number" step="0.001" value={f.rate ?? ''} onChange={n('rate')} /></Field>
          <Field label="Plazo"><Select value={f.term_months ?? 360} onChange={n('term_months')}><option value={360}>30 años</option><option value={300}>25 años</option><option value={240}>20 años</option><option value={180}>15 años</option><option value={120}>10 años</option><option value={12}>12 meses</option><option value={18}>18 meses</option><option value={24}>24 meses</option></Select></Field>
          <Field label="Lender / Inversionista" hint={lenderHint(meta, f)}><Input list="lender-catalog" value={f.lender ?? ''} onChange={s('lender')} /><datalist id="lender-catalog">{meta?.lenders?.map((x) => <option key={x.id} value={x.name}>{meta.lenderCategories?.[x.category]}</option>)}</datalist></Field>
          <Field label="# préstamo del lender"><Input value={f.lender_loan_number ?? ''} onChange={s('lender_loan_number')} /></Field>
          <Field label="Compensación (bps)" hint="150 bps = 1.5%"><Input type="number" value={f.comp_bps ?? ''} onChange={n('comp_bps')} /></Field>
          <Field label="Origen del lead"><Select value={f.source ?? ''} onChange={s('source')}><option value="">—</option>{meta?.sources.map((x) => <option key={x}>{x}</option>)}</Select></Field>
        </div>
      </Card>
      <Card><CardHeader title="Clasificación" subtitle={`${meta?.routes?.[routeOf(meta, f)] || ''} · Regla Diamond: vivienda principal → ${meta?.routes?.A || 'Ruta A'}; inversión → ${meta?.routes?.B || 'Ruta B'}`} />
        <div className={sec}>
          <Field label="Tipo de cliente" hint={!f.client_type ? `Sugerido: TYPE-${suggestType(meta, f)}` : undefined} className="sm:col-span-2"><Select value={f.client_type ?? ''} onChange={s('client_type')}><option value="">— Sin asignar —</option>{meta?.clientTypes && Object.entries(meta.clientTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label="Escalación" hint={`Verde: normal · Amarillo: atención · Rojo: ${brand.short || 'el Loan Officer'} decide`}><Select value={f.escalation ?? ''} onChange={s('escalation')}><option value="">—</option>{meta?.escalation && Object.entries(meta.escalation).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        </div>
      </Card>
      <Card><CardHeader title="Fechas clave" subtitle="Se usan para las alertas del dashboard" />
        <div className={sec}>
          {([['contract_date', 'Contrato firmado'], ['lock_date', 'Fecha del lock'], ['lock_expires', 'Lock vence'], ['appraisal_due', 'Avalúo esperado'], ['contingency_date', 'Fin de contingencias'], ['closing_date', 'Fecha de cierre'], ['funded_date', 'Fondeado']] as const).map(([k, lbl]) => (
            <Field key={k} label={lbl}><Input type="date" value={f[k] ?? ''} onChange={s(k)} /></Field>
          ))}
        </div>
      </Card>
      <Card><CardHeader title="Propiedad" />
        <div className={sec}>
          <Field label="Dirección" className="sm:col-span-2"><Input value={f.property_address ?? ''} onChange={s('property_address')} /></Field>
          <Field label="Ciudad"><Input value={f.property_city ?? ''} onChange={s('property_city')} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Estado"><Input value={f.property_state ?? ''} maxLength={2} onChange={(e) => setF({ ...f, property_state: e.target.value.toUpperCase() })} /></Field><Field label="ZIP"><Input value={f.property_zip ?? ''} onChange={s('property_zip')} /></Field></div>
          <Field label="Tipo"><Select value={f.property_type ?? 'sfr'} onChange={s('property_type')}><option value="sfr">Unifamiliar</option><option value="condo">Condo</option><option value="townhouse">Townhouse</option><option value="2-4">2–4 unidades</option><option value="5+">5+ unidades</option><option value="mixed">Mixed-use</option><option value="land">Terreno</option></Select></Field>
          <Field label="Unidades"><Input type="number" value={f.units ?? ''} onChange={n('units')} /></Field>
        </div>
      </Card>
      <Card><CardHeader title="Perfil financiero e inversión" />
        <div className={sec}>
          <Field label="Score de crédito"><Input type="number" value={f.credit_score ?? ''} onChange={n('credit_score')} /></Field>
          <Field label="Ingreso mensual"><MoneyInput value={f.monthly_income} onChange={m('monthly_income')} /></Field>
          <Field label="Deudas mensuales"><MoneyInput value={f.monthly_debts} onChange={m('monthly_debts')} /></Field>
          <Field label="Activos líquidos (cuentas)"><MoneyInput value={f.liquid_assets} onChange={m('liquid_assets')} /></Field>
          <Field label="Renta mensual (DSCR)"><MoneyInput value={f.monthly_rent} onChange={m('monthly_rent')} /></Field>
          <Field label="ARV (Fix & Flip)"><MoneyInput value={f.arv} onChange={m('arv')} /></Field>
          <Field label="Presupuesto de remodelación"><MoneyInput value={f.rehab_budget} onChange={m('rehab_budget')} /></Field>
        </div>
      </Card>
      <Card><CardHeader title="Equipo" />
        <div className={sec}>
          <Field label="Loan Officer"><Select value={f.lo_id ?? ''} onChange={n('lo_id')}><option value="">—</option>{users.filter((u) => ['lo', 'admin'].includes(u.role)).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
          <Field label="Processor"><Select value={f.processor_id ?? ''} onChange={n('processor_id')}><option value="">—</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
          <Field label="Processor de respaldo" hint="Cubre cuando el principal no está"><Select value={f.processor2_id ?? ''} onChange={n('processor2_id')}><option value="">—</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
          <Field label="Realtor"><Select value={f.realtor_id ?? ''} onChange={n('realtor_id')}><option value="">—</option>{(partners || []).filter((p) => p.type === 'realtor').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
          <Field label="Title / Escrow"><Select value={f.title_partner_id ?? ''} onChange={n('title_partner_id')}><option value="">—</option>{(partners || []).filter((p) => p.type === 'title').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        </div>
      </Card>
      <div className={clsx('fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-white/95 px-4 py-3 backdrop-blur transition lg:left-[248px]', dirty ? 'translate-y-0' : 'translate-y-full')}>
        <div className="mx-auto flex max-w-[1400px] items-center justify-end gap-3">
          <span className="mr-auto text-sm text-stone-600">Tienes cambios sin guardar</span>
          <Button onClick={() => setF(loan)}>Descartar</Button><Button variant="primary" loading={busy} onClick={save}>Guardar cambios</Button>
        </div>
      </div>
    </div>
  );
}

// ============ DOCUMENTS ============
const ITEM_OWNERS: Record<string, string> = { borrower: 'Cliente', realtor: 'Realtor', title: 'Title / escrow', lender: 'Lender / UW', lo: 'Loan Officer', processor: 'Processor', other: 'Otro' };

function Docs({ data, refresh, goMsg }: { data: Detail; refresh: () => void; goMsg: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [add, setAdd] = useState<{ kind: 'doc' | 'condition'; name: string } | null>(null);
  const [lib, setLib] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [uploading, setUploading] = useState<number | 'general' | null>(null);
  const filesBy = (id: number | null) => data.files.filter((f) => (f.item_id ?? null) === id);
  const { user } = useSession();
  const canDelete = ['admin', 'lo'].includes(user!.role);

  async function upload(files: FileList | null, itemId: number | null) {
    if (!files?.length) return;
    const fd = new FormData();
    if (itemId) fd.append('item_id', String(itemId));
    [...files].forEach((f) => fd.append('file', f));
    setUploading(itemId ?? 'general');
    try { await api.post(`/api/loans/${data.loan.id}/files`, fd); toast(`${files.length} archivo(s) subido(s) y cifrado(s)`); refresh(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setUploading(null); }
  }
  async function setStatus(it: Item, status: string) { await api.patch(`/api/items/${it.id}`, { status }); refresh(); }
  async function addItem() {
    if (!add?.name.trim()) return;
    await api.post(`/api/loans/${data.loan.id}/items`, add); setAdd(null); refresh();
  }
  const groups: [string, Item[]][] = [['Documentos', data.items.filter((i) => i.kind === 'doc')], ['Condiciones del underwriter', data.items.filter((i) => i.kind === 'condition')]];

  return (
    <div className="space-y-6">
      <DocRequest open={lib} onClose={() => setLib(false)} loanId={data.loan.id} items={data.items} english={data.borrower.language === 'en'} addOnly onAdded={refresh} />
      <input ref={fileRef} type="file" multiple hidden onChange={(e) => { upload(e.target.files, target); e.target.value = ''; }} />
      <div className="flex flex-wrap gap-2">
        <Button variant="gold" icon={<BookOpen className="size-4" />} onClick={() => setLib(true)}>Biblioteca de documentos</Button>
        <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setAdd({ kind: 'doc', name: '' })}>Documento</Button>
        <Button icon={<Plus className="size-4" />} onClick={() => setAdd({ kind: 'condition', name: '' })}>Condición</Button>
        <Button icon={<Upload className="size-4" />} loading={uploading === 'general'} onClick={() => { setTarget(null); fileRef.current?.click(); }}>Subir archivo suelto</Button>
        <Button icon={<Send className="size-4" />} onClick={goMsg}>Pedir pendientes al cliente</Button>
      </div>
      {groups.map(([title, items]) => (
        <Card key={title}>
          <CardHeader title={title} subtitle={`${items.filter((i) => ['approved', 'received', 'waived'].includes(i.status)).length} de ${items.length} completos`} />
          {!items.length ? <p className="px-5 pb-5 text-sm text-stone-500">Ninguno todavía.</p> : (
            <ul className="divide-y divide-stone-100 border-t border-stone-100">
              {items.map((it) => {
                const fs = filesBy(it.id);
                return (
                  <li key={it.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <div className="min-w-[200px] flex-1">
                      <div className={clsx('text-sm font-medium', it.status === 'waived' && 'text-stone-400 line-through')}>{it.name}</div>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {fs.map((f) => (
                          <span key={f.id} className="inline-flex items-center gap-1.5 rounded-md bg-stone-100 px-2 py-1 text-xs">
                            <Paperclip className="size-3 text-stone-500" />
                            <a href={`/api/files/${f.id}?inline=1`} target="_blank" rel="noreferrer" className="max-w-[180px] truncate hover:underline">{f.name}</a>
                            <span className="text-stone-400">{fileSize(f.size)}{f.uploaded_by === 'borrower' ? ' · cliente' : ''}</span>
                            <a href={`/api/files/${f.id}`} className="text-stone-500 hover:text-ink-900" aria-label="Descargar"><Download className="size-3" /></a>
                            <AiFileButton file={f} loanId={data.loan.id} onDone={refresh} />
                          </span>
                        ))}
                        {!it.borrower_visible && <Badge tone="gray"><EyeOff className="size-3" />Interno</Badge>}
                      </div>
                    </div>
                    <Select value={it.owner || 'borrower'} onChange={async (e) => { await api.patch(`/api/items/${it.id}`, { owner: e.target.value }); refresh(); }} className="h-9 w-36 text-sm" title="¿Quién lo debe?" aria-label="Responsable">
                      {Object.entries(ITEM_OWNERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </Select>
                    {it.kind === 'doc' && <Input type="date" className="h-9 w-36 px-2 text-xs" title="Fecha del documento (para calcular su vigencia)" aria-label="Fecha del documento" defaultValue={it.doc_date || ''} key={it.doc_date || ''} onBlur={async (e) => { if (e.target.value !== (it.doc_date || '')) { await api.patch(`/api/items/${it.id}`, { doc_date: e.target.value }); refresh(); } }} />}
                    <Select value={it.status} onChange={(e) => setStatus(it, e.target.value)} className="h-9 w-40 text-sm">
                      {Object.entries(ITEM_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                    </Select>
                    <Badge tone={ITEM_STATUS[it.status]?.tone} dot className="hidden sm:inline-flex">{ITEM_STATUS[it.status]?.label}</Badge>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" loading={uploading === it.id} onClick={() => { setTarget(it.id); fileRef.current?.click(); }} title="Subir archivo"><Upload className="size-4" /></Button>
                      <Button size="sm" variant="ghost" title={it.borrower_visible ? 'Ocultar al cliente' : 'Mostrar al cliente'} onClick={async () => { await api.patch(`/api/items/${it.id}`, { borrower_visible: it.borrower_visible ? 0 : 1 }); refresh(); }}>{it.borrower_visible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}</Button>
                      {canDelete && <Button size="sm" variant="ghost" title="Eliminar" onClick={async () => { if (await confirm({ title: 'Eliminar elemento', text: `"${it.name}" se quitará del checklist. Los archivos se conservan.`, danger: true, confirm: 'Eliminar' })) { await api.del(`/api/items/${it.id}`); refresh(); } }}><Trash2 className="size-4" /></Button>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      ))}
      {filesBy(null).length > 0 && (
        <Card><CardHeader title="Otros archivos" />
          <ul className="divide-y divide-stone-100 border-t border-stone-100">
            {filesBy(null).map((f) => (
              <li key={f.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                <FileText className="size-4 text-stone-400" />
                <a href={`/api/files/${f.id}?inline=1`} target="_blank" rel="noreferrer" className="flex-1 truncate font-medium hover:underline">{f.name}</a>
                <span className="text-xs text-stone-500">{fileSize(f.size)} · {f.uploader_name} · {relTime(f.created_at)}</span>
                <AiFileButton file={f} loanId={data.loan.id} onDone={refresh} />
                <a href={`/api/files/${f.id}`}><Button size="sm" variant="ghost"><Download className="size-4" /></Button></a>
                {canDelete && <Button size="sm" variant="ghost" onClick={async () => { if (await confirm({ title: 'Eliminar archivo', text: f.name, danger: true, confirm: 'Eliminar' })) { await api.del(`/api/files/${f.id}`); refresh(); } }}><Trash2 className="size-4" /></Button>}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="flex items-center gap-2 text-xs text-stone-500"><ShieldCheck className="size-4" />Todos los archivos se guardan cifrados (AES-256-GCM) y cada descarga queda en la auditoría.</p>
      <Modal open={!!add} onClose={() => setAdd(null)} title={add?.kind === 'condition' ? 'Nueva condición' : 'Nuevo documento'} size="sm"
        footer={<><Button onClick={() => setAdd(null)}>Cancelar</Button><Button variant="primary" onClick={addItem}>Agregar</Button></>}>
        <Field label="Nombre"><Input autoFocus value={add?.name ?? ''} onChange={(e) => setAdd({ ...add!, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && addItem()} placeholder={add?.kind === 'condition' ? 'Ej. Carta de explicación por depósito grande' : 'Ej. Estado de cuenta de retiro (401k)'} /></Field>
      </Modal>
    </div>
  );
}

// ============ TASKS ============
export function LoanTasks({ loanId, tasks, refresh }: { loanId: number; tasks: Task[]; refresh: () => void }) {
  const meta = useMeta();
  const { user } = useSession();
  const [t, setT] = useState({ title: '', due_date: todayStr(), due_time: '', kind: 'todo', assigned_to: user!.id, priority: 'normal' });
  async function add() { if (!t.title.trim()) return; await api.post('/api/tasks', { ...t, loan_id: loanId }); setT({ ...t, title: '', due_time: '' }); refresh(); }
  async function toggle(x: Task) { await api.patch(`/api/tasks/${x.id}`, { done: !x.done_at }); refresh(); }
  return (
    <div className="space-y-6">
      <Card className="p-4">
        <div className="flex flex-wrap gap-2">
          <Input className="min-w-[220px] flex-1" placeholder="Nueva tarea…" value={t.title} onChange={(e) => setT({ ...t, title: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <Select className="w-36" value={t.kind} onChange={(e) => setT({ ...t, kind: e.target.value })} aria-label="Tipo"><option value="todo">✅ Tarea</option><option value="call">📞 Llamada</option></Select>
          <Input type="date" className="w-40" value={t.due_date} onChange={(e) => setT({ ...t, due_date: e.target.value })} />
          <Input type="time" className="w-32" value={t.due_time} onChange={(e) => setT({ ...t, due_time: e.target.value })} aria-label="Hora (alarma)" title="Hora: te llega una alarma antes" />
          <Select className="w-44" value={t.assigned_to} onChange={(e) => setT({ ...t, assigned_to: Number(e.target.value) })}>{meta?.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>
          <Button variant="primary" onClick={add} icon={<Plus className="size-4" />}>Agregar</Button>
        </div>
      </Card>
      <Card>
        {!tasks.length ? <Empty title="Sin tareas" /> : (
          <ul className="divide-y divide-stone-100">
            {tasks.map((x) => {
              const d = daysUntil(x.due_date);
              return (
                <li key={x.id} className="flex items-center gap-3 px-5 py-3">
                  <input type="checkbox" checked={!!x.done_at} onChange={() => toggle(x)} className="size-4 accent-gold-500" aria-label="Completar" />
                  <div className="min-w-0 flex-1">
                    <div className={clsx('text-sm font-medium', x.done_at && 'text-stone-400 line-through')}>{x.kind === 'call' && '📞 '}{x.title}{x.due_time && <span className="ml-2 rounded bg-sky-50 px-1.5 py-0.5 text-[11px] font-semibold text-sky-800 tabular">⏰ {fmtTime(x.due_time)}</span>}</div>
                    <div className="flex gap-2 text-xs text-stone-500">{x.assignee && <span>{x.assignee}</span>}{x.automated ? <span className="text-gold-700">⚡ Automática</span> : null}</div>
                  </div>
                  <span className={clsx('text-xs tabular', !x.done_at && d !== null && d < 0 ? 'font-semibold text-red-600' : 'text-stone-500')}>{x.done_at ? `Hecha ${relTime(x.done_at)}` : x.due_date ? (d === 0 ? 'Hoy' : fdate(x.due_date)) : 'Sin fecha'}</span>
                  <button className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-red-600" onClick={async () => { await api.del(`/api/tasks/${x.id}`); refresh(); }} aria-label="Eliminar"><Trash2 className="size-4" /></button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

// ============ MESSAGES ============
function Messages({ data, refresh }: { data: Detail; refresh: () => void }) {
  const meta = useMeta();
  const toast = useToast();
  const { data: templates } = useQuery<Template[]>({ queryKey: ['templates'], queryFn: () => api.get('/api/templates') });
  const [tplId, setTplId] = useState<number | ''>('');
  const [channel, setChannel] = useState<'whatsapp' | 'email' | 'sms'>('whatsapp');
  const [to, setTo] = useState<{ borrower: boolean; realtor: boolean }>({ borrower: !data.realtor, realtor: !!data.realtor });
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const { loan: l, borrower: b, realtor } = data;

  useEffect(() => {
    if (templates && tplId === '') {
      const docs = templates.find((t) => t.key === 'docs');
      if (docs && data.items.some((i) => i.status === 'needed')) setTplId(docs.id);
    }
  }, [templates, tplId, data.items]);
  useEffect(() => {
    const t = templates?.find((x) => x.id === tplId);
    if (!t) return;
    api.post(`/api/loans/${l.id}/render`, { subject: t.subject, body: t.body }).then((r) => { setSubject(r.subject); setBody(r.body); });
  }, [tplId, templates, l.id]);

  async function send() {
    if (!body.trim()) return;
    if (channel === 'whatsapp') {
      const phone = to.realtor && !to.borrower ? realtor?.phone : b.phone;
      const link = waLink(phone, body);
      if (!link) return toast('Ese contacto no tiene teléfono.', 'error');
      window.open(link, '_blank', 'noopener');
      await api.post(`/api/loans/${l.id}/activities`, { type: 'whatsapp', body: `WhatsApp a ${to.realtor && !to.borrower ? realtor?.name : fullName(b)}:\n${body}` });
      toast('WhatsApp abierto · quedó registrado en el historial'); refresh(); return;
    }
    setBusy(true);
    try {
      const recipients = [to.borrower && 'borrower', to.realtor && 'realtor'].filter(Boolean);
      const r = await api.post(`/api/loans/${l.id}/messages`, { channel, recipients, subject, body });
      const bad = r.results.filter((x: any) => x.status !== 'sent');
      if (bad.length) toast(`No se envió: ${bad[0].error}. Quedó guardado en el historial.`, 'error'); else toast('Mensaje enviado');
      refresh();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const chOk = channel === 'whatsapp' || (channel === 'email' ? meta?.channels.email : meta?.channels.sms);

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <Card>
        <CardHeader title="Mensaje al Realtor o a varios" subtitle="Para escribir al cliente usa la conversación de arriba" />
        <div className="space-y-4 px-5 pb-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Plantilla"><Select value={tplId} onChange={(e) => setTplId(e.target.value ? Number(e.target.value) : '')}><option value="">— Mensaje libre —</option>{templates?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
            <Field label="Canal">
              <div className="flex rounded-lg border border-stone-300 bg-white p-0.5">
                {(['whatsapp', 'email', 'sms'] as const).map((c) => <button key={c} onClick={() => setChannel(c)} className={clsx('flex-1 rounded-md py-1.5 text-sm capitalize', channel === c ? 'bg-ink-950 text-white' : 'text-stone-600')}>{c === 'whatsapp' ? 'WhatsApp' : c === 'email' ? 'Email' : 'SMS'}</button>)}
              </div>
            </Field>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <span className="text-stone-500">Para:</span>
            <label className="flex items-center gap-2"><input type="checkbox" className="accent-gold-500" checked={to.borrower} onChange={(e) => setTo({ ...to, borrower: e.target.checked })} />{fullName(b)} <span className="text-stone-400">{channel === 'email' ? b.email || 'sin email' : formatPhone(b.phone) || 'sin teléfono'}</span></label>
            {realtor && <label className="flex items-center gap-2"><input type="checkbox" className="accent-gold-500" checked={to.realtor} onChange={(e) => setTo({ ...to, realtor: e.target.checked })} />{realtor.name} (Realtor)</label>}
          </div>
          {channel === 'email' && <Field label="Asunto"><Input value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>}
          <Field label="Mensaje"><Textarea rows={9} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
          {!chOk && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{channel === 'email' ? 'El envío de email no está configurado en el servidor (SMTP).' : 'El envío de SMS no está configurado (Twilio).'} El mensaje se guardará en el historial como “no enviado”. Puedes usar WhatsApp o copiar el texto.</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button icon={<Copy className="size-4" />} onClick={() => copyText(body, toast)}>Copiar</Button>
            <Button variant="primary" icon={<Send className="size-4" />} loading={busy} onClick={send} disabled={!to.borrower && !to.realtor}>{channel === 'whatsapp' ? 'Abrir WhatsApp' : 'Enviar'}</Button>
          </div>
        </div>
      </Card>
      <Card>
        <CardHeader title="Mensajes enviados" />
        <Timeline items={data.activities.filter((a) => ['email', 'sms', 'whatsapp'].includes(a.type))} />
      </Card>
    </div>
  );
}

function SignaturesCard({ loanId, sigs, onChange }: { loanId: number; sigs: Sig[]; onChange: () => void }) {
  const meta = useMeta();
  const toast = useToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [tpl, setTpl] = useState('credit');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const pick = (k: string) => { setTpl(k); const t = meta?.signatureTemplates.find((x) => x.key === k); setTitle(t?.title || ''); setBody(t?.body || ''); };
  async function create() {
    try { await api.post(`/api/loans/${loanId}/signatures`, { title, body }); setOpen(false); onChange(); toast('Listo: el cliente lo verá en su portal para firmar'); }
    catch (e: any) { toast(e.message, 'error'); }
  }
  const tone: Record<string, any> = { pending: 'amber', signed: 'green', void: 'gray' };
  const label: Record<string, string> = { pending: 'Pendiente', signed: 'Firmado', void: 'Anulado' };
  return (
    <Card>
      <CardHeader title="Firmas electrónicas" action={<button onClick={() => { pick('credit'); setOpen(true); }} className="text-sm font-medium text-gold-700 hover:underline">+ Solicitar</button>} />
      <div className="px-5 pb-5">
        {!sigs.length ? <p className="text-sm text-stone-500">Pide al cliente que firme autorizaciones desde su portal: crédito, consentimiento electrónico o compartir información con el Realtor.</p> : (
          <ul className="space-y-2">
            {sigs.map((sg) => (
              <li key={sg.id} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{sg.title}</span><span className="text-xs text-stone-500">{sg.status === 'signed' ? `${sg.signer_name} · ${fdatetime(sg.signed_at)}` : `Enviado ${fdate(sg.created_at)}`}</span></span>
                <Badge tone={tone[sg.status]}>{label[sg.status] ?? sg.status}</Badge>
                {sg.status === 'signed' && <Link to={`/signatures/${sg.id}`} className="text-xs font-medium text-gold-700 hover:underline">Certificado</Link>}
                {sg.status === 'pending' && <button className="text-xs text-stone-500 hover:text-red-700" onClick={async () => { if (await confirm({ title: 'Anular solicitud de firma', text: 'El cliente ya no podrá firmarla.' })) { await api.post(`/api/signatures/${sg.id}/void`); onChange(); } }}>Anular</button>}
              </li>
            ))}
          </ul>
        )}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Solicitar firma electrónica" size="lg"
        footer={<><Button onClick={() => setOpen(false)}>Cancelar</Button><Button variant="gold" onClick={create} disabled={!title.trim() || !body.trim()}>Enviar al portal del cliente</Button></>}>
        <div className="space-y-4">
          <Field label="Plantilla"><Select value={tpl} onChange={(e) => pick(e.target.value)}>{meta?.signatureTemplates.map((t) => <option key={t.key} value={t.key}>{t.title}</option>)}<option value="custom">Documento personalizado</option></Select></Field>
          <Field label="Título"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="Texto del documento" hint="Variables como {nombre_completo}, {numero}, {empresa} se completan automáticamente."><Textarea rows={9} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">Úsalo para autorizaciones internas. Las divulgaciones reguladas (Loan Estimate, Closing Disclosure, etc.) se firman en el sistema del lender.</p>
        </div>
      </Modal>
    </Card>
  );
}

type Enrollment = { id: number; seq_key: string; name: string; status: string; step: number; steps: number; next_at?: string; stop_reason?: string; started_at: string };
function FollowUpCard({ loanId, onChange }: { loanId: number; onChange: () => void }) {
  const toast = useToast();
  const { data, refetch } = useQuery({ queryKey: ['loan-seq', loanId], queryFn: () => api.get<{ optOut: boolean; items: Enrollment[]; available: { key: string; name: string }[] }>(`/api/loans/${loanId}/sequences`) });
  const [pick, setPick] = useState('');
  if (!data) return null;
  const active = data.items.filter((i) => i.status === 'active');
  const past = data.items.filter((i) => i.status !== 'active').slice(0, 3);
  const done = () => { refetch(); onChange(); };
  async function add() { if (!pick) return; try { await api.post(`/api/loans/${loanId}/sequences`, { key: pick }); setPick(''); toast('Inscrito en el seguimiento'); done(); } catch (e: any) { toast(e.message, 'error'); } }
  async function stop(e: Enrollment) { await api.del(`/api/loans/${loanId}/sequences/${e.id}`); toast('Seguimiento detenido'); done(); }
  async function optIn() { await api.post(`/api/loans/${loanId}/opt-in`, {}); toast('Listo'); done(); }
  return (
    <Card>
      <CardHeader title="Seguimiento automático" action={<Link to="/funnels" className="text-sm font-medium text-gold-700 hover:underline">Embudos</Link>} />
      <div className="space-y-3 px-5 pb-5 text-sm">
        {data.optOut && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">El cliente pidió no recibir mensajes (STOP). <button onClick={optIn} className="font-semibold underline">Volvió a aceptar</button></div>}
        {active.length ? active.map((e) => (
          <div key={e.id} className="rounded-lg bg-emerald-50 px-3 py-2.5 ring-1 ring-emerald-200">
            <div className="flex items-center justify-between gap-2"><span className="font-semibold text-emerald-900">{e.name}</span><button onClick={() => stop(e)} className="text-xs font-medium text-stone-500 hover:text-red-600">Detener</button></div>
            <div className="mt-0.5 text-xs text-emerald-800">Paso {Math.min(e.step + 1, e.steps)} de {e.steps}{e.next_at ? ` · siguiente: ${fdatetime(e.next_at)}` : ''}</div>
          </div>
        )) : <p className="text-stone-500">Sin seguimiento activo.</p>}
        {past.map((e) => <div key={e.id} className="text-xs text-stone-500">{e.name}: {e.status === 'completed' ? 'completado' : `detenido (${e.stop_reason})`}</div>)}
        {!data.optOut && <div className="flex gap-2"><Select className="h-9 flex-1 text-sm" value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Inscribir en…</option>{data.available.map((a) => <option key={a.key} value={a.key}>{a.name}</option>)}</Select><Button size="sm" onClick={add} disabled={!pick}>Inscribir</Button></div>}
      </div>
    </Card>
  );
}

/** The client's authorization to let their Realtor follow the loan (GLBA privacy); the Realtor portal hides the loan until it is on. */
function RealtorShare({ loanId, value, realtorName, onChange }: { loanId: number; value: number | null | undefined; realtorName: string; onChange: () => void }) {
  const toast = useToast();
  const on = value === 1;
  async function set(v: boolean) {
    try { await api.patch(`/api/loans/${loanId}`, { realtor_share: v }); toast(v ? `${realtorName} ya puede ver el avance en su portal` : 'Autorización retirada'); onChange(); }
    catch (e: any) { toast(e.message, 'error'); }
  }
  return (
    <div className="rounded-lg bg-stone-50 px-3 py-2 text-xs">
      <div className="flex items-center gap-2"><Switch on={on} onChange={set} label={false} /><span className="font-medium text-stone-700">El cliente autorizó compartir el avance con su Realtor</span></div>
      <p className="mt-1 text-stone-500">{on ? 'El Realtor ve etapa y fechas en su portal (sin datos financieros personales).' : value === 0 ? 'El cliente dijo que no. El Realtor no ve este préstamo.' : 'Pendiente: el cliente puede autorizarlo desde su portal, o márcalo aquí si lo autorizó por escrito.'}</p>
    </div>
  );
}

/** Proof of consent: TCPA (calls / texts), email unsubscribes and Realtor sharing, with date, page and IP. */
function ConsentsCard({ loanId }: { loanId: number }) {
  const { data } = useQuery<{ id: number; kind: string; granted: number; text: string | null; page: string | null; ip: string | null; actor: string | null; created_at: string }[]>({
    queryKey: ['consents', loanId], queryFn: () => api.get(`/api/loans/${loanId}/consents`),
  });
  const KIND: Record<string, string> = { tcpa: 'Llamadas, SMS y WhatsApp (TCPA)', email: 'Correos', realtor_share: 'Compartir con Realtor' };
  return (
    <Card>
      <CardHeader title="Consentimientos" subtitle="Prueba de lo que aceptó el cliente: texto, fecha, página e IP" />
      <div className="px-5 pb-5 text-sm">
        {!data?.length ? <p className="text-stone-500">Sin registros. Los formularios web y el portal los guardan solos.</p> : (
          <ul className="space-y-2">
            {data.map((c) => (
              <li key={c.id} className="rounded-lg border border-stone-100 px-3 py-2">
                <div className="flex flex-wrap items-center gap-2"><Badge tone={c.granted ? 'green' : 'red'}>{c.granted ? 'Aceptó' : 'Retiró / no aceptó'}</Badge><span className="font-medium">{KIND[c.kind] || c.kind}</span><span className="text-xs text-stone-500">{fdatetime(c.created_at)}</span></div>
                {c.text && <p className="mt-1 text-xs text-stone-600">{c.text}</p>}
                <p className="mt-0.5 text-[11px] text-stone-400">{[c.page && `Página: ${c.page}`, c.ip && `IP ${c.ip}`, c.actor].filter(Boolean).join(' · ')}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
