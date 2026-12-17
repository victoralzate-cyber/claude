import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DndContext, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, DragOverlay, type DragEndEvent } from '@dnd-kit/core';
import clsx from 'clsx';
import { Plus, Search, Phone, Mail, Trophy, XCircle, RotateCcw, Trash2, CheckSquare, Zap, Clock, ExternalLink, MessageCircle, Pause, ChevronDown, Home, Landmark } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useMeta, useSession } from '../lib/session';
import { money, formatPhone, waLink, fmtTime } from '../lib/format';
import { Badge, Button, Card, Empty, Field, Input, Modal, MoneyInput, PageLoader, Select, Textarea, useConfirm, useToast } from '../components/ui';
import { useBrand, brandLine } from '../lib/brand';

export type Stage = { id: number; name: string; color: string; position: number; open_count?: number; auto_count?: number };
export type Pipe = { id: number; name: string; color: string; kind?: string | null; stages: Stage[]; open: { n: number; v: number } };
type TvreField = { key: string; label: string; group: string; type: 'select' | 'text' | 'money' | 'date' | 'pct'; options?: string[]; readonly?: boolean; hint?: string };
type Tvre = { fields: TvreField[]; lost: string[] };
const STATUS: Record<string, [string, 'green' | 'red' | 'amber' | undefined]> = { won: ['Ganada', 'green'], lost: ['Perdida', 'red'], paused: ['En pausa', 'amber'], open: ['Abierta', undefined] };
type Deal = { id: number; pipeline_id: number; stage_id: number; title: string; value?: number; status: string; owner_id?: number; owner_name?: string; contact_name?: string; contact_phone?: string; contact_email?: string; contact_kind?: 'borrower' | 'partner'; borrower_id?: number; partner_id?: number; open_tasks: number; stage_changed_at: string; notes?: string; lost_reason?: string; stage_name?: string; data?: Record<string, any>; loan_id?: number; loan_number?: string };

const since = (d: string) => Math.floor((Date.now() - new Date(d.replace(' ', 'T') + 'Z').getTime()) / 864e5);

export function DealBoard({ pipe }: { pipe: Pipe }) {
  const qc = useQueryClient(); const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState('open');
  const [q, setQ] = useState('');
  const [mine, setMine] = useState(false);
  const [adding, setAdding] = useState<number | null>(null);
  const [dragging, setDragging] = useState<Deal | null>(null);
  const openId = Number(params.get('deal')) || null;
  const isTv = pipe.kind === 'tvre';
  const cfg = useQuery<{ tvre: Tvre | null }>({ queryKey: ['pipeline', pipe.id, 'cfg'], enabled: isTv, queryFn: () => api.get(`/api/pipelines/${pipe.id}`) });
  const tvre = cfg.data?.tvre || null;
  const key = ['deals', pipe.id, status, mine];
  const { data, isLoading } = useQuery<Deal[]>({ queryKey: key, queryFn: () => api.get('/api/deals' + qs({ pipeline: pipe.id, status, mine: mine ? 1 : '' })) });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }));
  const deals = useMemo(() => { const s = q.trim().toLowerCase(); return (data || []).filter((d) => !s || `${d.title} ${d.contact_name ?? ''} ${d.contact_phone ?? ''}`.toLowerCase().includes(s)); }, [data, q]);
  const setOpen = (id: number | null) => { const p = new URLSearchParams(params); if (id) p.set('deal', String(id)); else p.delete('deal'); setParams(p, { replace: true }); };

  async function onDragEnd(e: DragEndEvent) {
    setDragging(null);
    const d = deals.find((x) => x.id === Number(e.active.id)); const to = Number(e.over?.id);
    if (!d || !to || d.stage_id === to) return;
    qc.setQueryData<Deal[]>(key, (old) => old?.map((x) => (x.id === d.id ? { ...x, stage_id: to, stage_changed_at: new Date().toISOString().slice(0, 19).replace('T', ' ') } : x)));
    try { await api.patch(`/api/deals/${d.id}`, { stage_id: to }); toast(`${d.title} → ${pipe.stages.find((s) => s.id === to)?.name}`); } catch (err: any) { toast(err.message, 'error'); }
    qc.invalidateQueries({ queryKey: ['deals', pipe.id] }); qc.invalidateQueries({ queryKey: ['pipelines'] }); qc.invalidateQueries({ queryKey: ['tasks'] });
  }
  const total = deals.reduce((a, d) => a + (d.value || 0), 0);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72"><Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" /><Input placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" /></div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-auto"><option value="open">Abiertas</option><option value="won">Ganadas</option><option value="lost">Perdidas</option>{isTv && <option value="paused">En pausa</option>}<option value="all">Todas</option></Select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#03002e]" checked={mine} onChange={(e) => setMine(e.target.checked)} />Solo mías</label>
        <span className="text-sm text-stone-500">{deals.length} · {money(total)}</span>
        <div className="flex-1" />
        <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setAdding(pipe.stages[0]?.id ?? null)}>Nueva oportunidad</Button>
      </div>
      {isTv && <TvreSummary pipe={pipe} onOpen={setOpen} />}
      {isLoading ? <PageLoader /> : status === 'open' ? (
        <DndContext sensors={sensors} onDragStart={(e) => setDragging(deals.find((d) => d.id === Number(e.active.id)) || null)} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 scrollbar-thin sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
            {pipe.stages.map((s) => {
              const items = deals.filter((d) => d.stage_id === s.id);
              return (
                <Column key={s.id} stage={s} count={items.length} volume={items.reduce((a, d) => a + (d.value || 0), 0)} onAdd={() => setAdding(s.id)}>
                  {items.map((d) => <DraggableDeal key={d.id} deal={d} onOpen={() => setOpen(d.id)} />)}
                </Column>
              );
            })}
          </div>
          <DragOverlay>{dragging && <div className="rotate-2"><DealCardBody deal={dragging} /></div>}</DragOverlay>
        </DndContext>
      ) : (
        <Card className="overflow-x-auto">
          {!deals.length ? <Empty title="No hay oportunidades con estos filtros" /> : (
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-left text-xs text-stone-500"><tr><th className="px-4 py-3">Oportunidad</th><th className="px-4 py-3">Contacto</th><th className="px-4 py-3">Etapa</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3 text-right">Valor</th><th className="px-4 py-3">Responsable</th></tr></thead>
              <tbody className="divide-y divide-stone-100">{deals.map((d) => (
                <tr key={d.id} onClick={() => setOpen(d.id)} className="cursor-pointer hover:bg-gold-50/40">
                  <td className="px-4 py-3 font-semibold">{d.title}</td><td className="px-4 py-3 text-stone-600">{d.contact_name || '—'}</td>
                  <td className="px-4 py-3">{d.stage_name}</td>
                  <td className="px-4 py-3"><Badge tone={STATUS[d.status]?.[1]}>{STATUS[d.status]?.[0] || d.status}</Badge></td>
                  <td className="px-4 py-3 text-right tabular">{money(d.value)}</td><td className="px-4 py-3 text-stone-600">{d.owner_name}</td>
                </tr>))}</tbody>
            </table>)}
        </Card>
      )}
      <NewDeal pipe={pipe} tvre={tvre} stageId={adding} onClose={() => setAdding(null)} onCreated={(id) => { setAdding(null); qc.invalidateQueries({ queryKey: ['deals', pipe.id] }); qc.invalidateQueries({ queryKey: ['pipelines'] }); setOpen(id); }} />
      {openId && <DealModal id={openId} pipe={pipe} tvre={tvre} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Column({ stage, count, volume, onAdd, children }: { stage: Stage; count: number; volume: number; onAdd: () => void; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  return (
    <div ref={setNodeRef} className={clsx('flex w-[272px] shrink-0 flex-col rounded-xl border bg-stone-100/70 transition-colors', isOver ? 'border-gold-400 bg-gold-50' : 'border-stone-200')}>
      <div className="h-1 rounded-t-xl" style={{ background: stage.color }} />
      <div className="flex items-center justify-between gap-2 px-3 pt-2.5 pb-2">
        <div className="flex min-w-0 items-center gap-2"><span className="truncate text-[13px] font-bold">{stage.name}</span><span className="rounded-full bg-white px-1.5 text-[11px] font-semibold text-stone-500 ring-1 ring-stone-200 tabular">{count}</span>{!!stage.auto_count && <span title={`${stage.auto_count} automatización(es)`}><Zap className="size-3.5 text-gold-600" /></span>}</div>
        <div className="flex items-center gap-1"><span className="text-xs font-medium text-stone-500 tabular">{volume ? money(volume, true) : ''}</span><button onClick={onAdd} className="rounded p-0.5 text-stone-400 hover:bg-white hover:text-ink-950" aria-label="Agregar"><Plus className="size-4" /></button></div>
      </div>
      <div className="flex max-h-[calc(100vh-300px)] min-h-[120px] flex-col gap-2 overflow-y-auto px-2 pb-2 scrollbar-thin">{children}</div>
    </div>
  );
}

function DraggableDeal({ deal, onOpen }: { deal: Deal; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: deal.id });
  return <div ref={setNodeRef} {...attributes} {...listeners} onClick={onOpen} className={clsx('cursor-grab touch-manipulation', isDragging && 'opacity-30')}><DealCardBody deal={deal} /></div>;
}

function DealCardBody({ deal: d }: { deal: Deal }) {
  const days = since(d.stage_changed_at);
  return (
    <div className="rounded-lg border border-stone-200 bg-white p-3 shadow-xs transition hover:border-gold-300 hover:shadow-md">
      <div className="truncate text-sm font-semibold">{d.title}</div>
      {d.contact_name && d.contact_name.trim() !== d.title && <div className="truncate text-xs text-stone-500">{d.contact_kind === 'partner' ? '🤝 ' : ''}{d.contact_name}</div>}
      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-stone-500">
        <span className="font-display text-[14px] font-bold text-ink-950 tabular">{d.value ? money(d.value) : ''}</span>
        <span className="flex items-center gap-2">{d.open_tasks > 0 && <span className="flex items-center gap-0.5"><CheckSquare className="size-3" />{d.open_tasks}</span>}<span className={clsx(days >= 14 && 'font-semibold text-amber-700')}>{days}d</span></span>
      </div>
      {(d.data?.tipo_operacion || d.loan_number) && <div className="mt-1.5 flex flex-wrap gap-1 text-[10.5px] font-semibold">
        {d.data?.tipo_operacion && <span className="rounded bg-teal-50 px-1.5 py-0.5 text-teal-800">{d.data.tipo_operacion}</span>}
        {d.loan_number && <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-800">💰 {d.loan_number}</span>}
        {d.data?.fecha_fin_due_diligence && since(d.data.fecha_fin_due_diligence + ' 12:00:00') > -6 && since(d.data.fecha_fin_due_diligence + ' 12:00:00') <= 0 && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">DD {d.data.fecha_fin_due_diligence.slice(5)}</span>}
      </div>}
      {d.owner_name && <div className="mt-1 truncate text-[11px] text-stone-400">{d.owner_name}</div>}
    </div>
  );
}

function NewDeal({ pipe, tvre, stageId, onClose, onCreated }: { pipe: Pipe; tvre: Tvre | null; stageId: number | null; onClose: () => void; onCreated: (id: number) => void }) {
  const brand = useBrand();
  const meta = useMeta(); const { user } = useSession(); const toast = useToast();
  const [f, setF] = useState<any>({});
  const [mode, setMode] = useState<'borrower' | 'partner' | 'new_b' | 'new_p'>('new_b');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (stageId) { setF({ stage_id: stageId, owner_id: user?.id }); setQ(''); setMode(/realtor/i.test(pipe.name) ? 'new_p' : 'new_b'); } }, [stageId]); // eslint-disable-line
  const borrowers = useQuery<any[]>({ queryKey: ['b-pick', q], enabled: mode === 'borrower' && q.length > 1, queryFn: () => api.get('/api/borrowers' + qs({ q })) });
  const partners = useQuery<any[]>({ queryKey: ['partners'], enabled: mode === 'partner', queryFn: () => api.get('/api/partners') });
  const pRows = (partners.data || []).filter((p) => !q || `${p.name} ${p.company ?? ''}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  async function save() {
    setBusy(true);
    try {
      const body: any = { pipeline_id: pipe.id, stage_id: f.stage_id, title: f.title, value: f.value, owner_id: f.owner_id, notes: f.notes, data: tvre ? f.data : undefined };
      if (tvre && !f.data?.tipo_operacion) throw new Error('Elige el tipo de operación');
      if (mode === 'borrower') body.borrower_id = f.borrower_id;
      if (mode === 'partner') body.partner_id = f.partner_id;
      if (mode === 'new_b') body.new_contact = { kind: 'borrower', first_name: f.first_name, last_name: f.last_name, phone: f.phone, email: f.email };
      if (mode === 'new_p') body.new_contact = { kind: 'partner', name: f.name, company: f.company, phone: f.phone, email: f.email };
      if (!body.title && !body.borrower_id && !body.partner_id && !(body.new_contact?.first_name || body.new_contact?.name)) throw new Error('Pon un título o un contacto');
      const r = await api.post('/api/deals', body); toast('Oportunidad creada'); onCreated(r.id);
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const picked = mode === 'borrower' ? f.borrower_label : mode === 'partner' ? f.partner_label : null;
  return (
    <Modal open={!!stageId} onClose={onClose} title={`Nueva oportunidad · ${pipe.name}`} size="lg" footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" loading={busy} onClick={save}>Crear</Button></>}>
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Etapa"><Select value={f.stage_id || ''} onChange={(e) => setF({ ...f, stage_id: Number(e.target.value) })}>{pipe.stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="Responsable"><Select value={f.owner_id || ''} onChange={(e) => setF({ ...f, owner_id: Number(e.target.value) })}>{meta?.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
        </div>
        <div>
          <div className="mb-1.5 text-sm font-medium text-stone-700">Contacto</div>
          <div className="flex flex-wrap gap-1.5">{([['new_b', 'Cliente nuevo'], ['borrower', 'Cliente existente'], ['new_p', 'Realtor / aliado nuevo'], ['partner', 'Aliado existente']] as const).map(([k, l]) => (
            <button key={k} type="button" onClick={() => { setMode(k); setQ(''); }} className={clsx('rounded-full px-3 py-1.5 text-xs font-semibold ring-1', mode === k ? 'bg-ink-950 text-white ring-ink-950' : 'text-stone-600 ring-stone-300 hover:bg-stone-50')}>{l}</button>))}
          </div>
        </div>
        {mode === 'new_b' && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nombre"><Input value={f.first_name || ''} onChange={(e) => setF({ ...f, first_name: e.target.value })} /></Field>
          <Field label="Apellido"><Input value={f.last_name || ''} onChange={(e) => setF({ ...f, last_name: e.target.value })} /></Field>
          <Field label="Teléfono"><Input type="tel" value={f.phone || ''} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Email"><Input type="email" value={f.email || ''} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <p className="text-xs text-stone-500 sm:col-span-2">Si ya existe un cliente con ese email o teléfono, se usa el mismo (no se duplica).</p>
        </div>}
        {mode === 'new_p' && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nombre"><Input value={f.name || ''} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Compañía"><Input value={f.company || ''} onChange={(e) => setF({ ...f, company: e.target.value })} /></Field>
          <Field label="Teléfono"><Input type="tel" value={f.phone || ''} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Email"><Input type="email" value={f.email || ''} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        </div>}
        {(mode === 'borrower' || mode === 'partner') && <div>
          <Input placeholder="Escribe para buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
          {picked && <p className="mt-1 text-sm">Seleccionado: <strong>{picked}</strong></p>}
          <ul className="mt-1 max-h-44 overflow-auto rounded-lg ring-1 ring-stone-200 empty:hidden">
            {mode === 'borrower' && (borrowers.data || []).slice(0, 8).map((b) => <li key={b.id}><button type="button" className="w-full px-3 py-1.5 text-left text-sm hover:bg-stone-50" onClick={() => { setF({ ...f, borrower_id: b.id, borrower_label: `${b.first_name} ${b.last_name}` }); setQ(''); }}>{b.first_name} {b.last_name} <span className="text-stone-400">{b.phone || b.email}</span></button></li>)}
            {mode === 'partner' && q && pRows.map((p) => <li key={p.id}><button type="button" className="w-full px-3 py-1.5 text-left text-sm hover:bg-stone-50" onClick={() => { setF({ ...f, partner_id: p.id, partner_label: p.name }); setQ(''); }}>{p.name} <span className="text-stone-400">{p.company}</span></button></li>)}
          </ul>
        </div>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Título (opcional)" hint="Si lo dejas vacío usa el nombre del contacto"><Input value={f.title || ''} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="Valor estimado (opcional)"><MoneyInput value={f.value ?? null} onChange={(v) => setF({ ...f, value: v })} /></Field>
        </div>
        {tvre && <div className="grid gap-3 rounded-lg bg-teal-50/60 p-3 sm:grid-cols-2">
          {tvre.fields.filter((x) => ['tipo_operacion', 'objetivo', 'primer_comprador', 'fuente', 'financiamiento', 'presupuesto_max'].includes(x.key)).map((x) => (
            <TvreInput key={x.key} field={x} value={f.data?.[x.key]} onChange={(v) => setF({ ...f, data: { ...(f.data || {}), [x.key]: v } })} />))}
          <p className="text-xs text-teal-900 sm:col-span-2">Comprador o inversionista sin pre-aprobación: al llegar a <b>Calificación</b> se crea solo su préstamo en {brand.company} (cross-sell) y se le avisa al Loan Officer.</p>
        </div>}
        <Field label="Notas"><Textarea rows={2} value={f.notes || ''} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        {pipe.stages.find((s) => s.id === f.stage_id)?.auto_count ? <p className="flex items-center gap-1.5 rounded-lg bg-gold-50 px-3 py-2 text-xs text-gold-900"><Zap className="size-3.5" />Al crearla se activan las automatizaciones de la etapa.</p> : null}
      </div>
    </Modal>
  );
}

function DealModal({ id, pipe, tvre, onClose }: { id: number; pipe: Pipe; tvre: Tvre | null; onClose: () => void }) {
  const meta = useMeta(); const qc = useQueryClient(); const toast = useToast(); const confirm = useConfirm();
  const { data, refetch } = useQuery<any>({ queryKey: ['deal', id], queryFn: () => api.get(`/api/deals/${id}`) });
  const [f, setF] = useState<any>(null);
  const [note, setNote] = useState('');
  const [task, setTask] = useState({ title: '', due_date: '', due_time: '', kind: 'todo' });
  const [losing, setLosing] = useState<string | null>(null);
  useEffect(() => { if (data) setF({ title: data.deal.title, value: data.deal.value, owner_id: data.deal.owner_id, notes: data.deal.notes || '', ...(tvre ? { data: { ...(data.deal.data || {}) } } : {}) }); }, [data?.deal.id, data?.deal.updated_at, !!tvre]); // eslint-disable-line
  const refresh = () => { refetch(); qc.invalidateQueries({ queryKey: ['deals', pipe.id] }); qc.invalidateQueries({ queryKey: ['pipelines'] }); };
  const patch = async (body: any, msg?: string) => { try { await api.patch(`/api/deals/${id}`, body); refresh(); if (msg) toast(msg); } catch (e: any) { toast(e.message, 'error'); } };
  const d = data?.deal; const c = data?.contact;
  return (
    <Modal open onClose={onClose} size="lg" title={d ? d.title : 'Oportunidad'} footer={d && <>
      <Button variant="ghost" className="mr-auto text-red-600" icon={<Trash2 className="size-4" />} onClick={async () => { if (await confirm({ title: '¿Borrar esta oportunidad?', text: 'Se borran también sus tareas e historial.', danger: true, confirm: 'Borrar' })) { await api.del(`/api/deals/${id}`); refresh(); onClose(); } }}>Borrar</Button>
      <Button onClick={onClose}>Cerrar</Button>
      <Button variant="primary" onClick={() => patch(f, 'Guardado')}>Guardar</Button></>}>
      {!d || !f ? <PageLoader /> : <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={d.stage_id || ''} onChange={(e) => patch({ stage_id: Number(e.target.value) }, 'Etapa cambiada')} className="w-auto" disabled={d.status !== 'open'}>{pipe.stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
          {d.status === 'open' ? <>
            <Button size="sm" icon={<Trophy className="size-4" />} onClick={() => patch({ status: 'won' }, '🏆 ¡Ganada!')}>Ganada</Button>
            <Button size="sm" icon={<XCircle className="size-4" />} onClick={async () => { if (tvre) { setLosing(''); return; } const r = window.prompt('¿Por qué se perdió? (opcional)') ?? null; if (r !== null) patch({ status: 'lost', lost_reason: r }, 'Marcada como perdida'); }}>Perdida</Button>
            {tvre && <Button size="sm" icon={<Pause className="size-4" />} onClick={() => patch({ status: 'paused' }, 'En pausa')}>Pausa</Button>}
          </> : <><Badge tone={STATUS[d.status]?.[1]}>{STATUS[d.status]?.[0]}{d.status === 'lost' && d.lost_reason ? ': ' + d.lost_reason : ''}</Badge><Button size="sm" icon={<RotateCcw className="size-4" />} onClick={() => patch({ status: 'open' }, 'Reabierta')}>Reabrir</Button></>}
        </div>
        {losing !== null && <div className="flex flex-wrap items-end gap-2 rounded-lg bg-red-50 p-3">
          <Field label="Motivo de pérdida (obligatorio)" className="min-w-[220px] flex-1"><Select value={losing} onChange={(e) => setLosing(e.target.value)}><option value="">Elige…</option>{tvre?.lost.map((r) => <option key={r}>{r}</option>)}</Select></Field>
          <Button variant="danger" disabled={!losing} onClick={async () => { await patch({ status: 'lost', lost_reason: losing }, losing === 'Sin financiamiento' ? 'Perdida · enviado a Loan Recovery (plan de crédito)' : 'Marcada como perdida'); setLosing(null); }}>Confirmar</Button>
          <Button onClick={() => setLosing(null)}>Cancelar</Button>
          {losing === 'Sin financiamiento' && <p className="w-full text-xs text-red-800">Se inscribe al cliente en el plan de crédito de 90 días (Loan Recovery) para recuperarlo más adelante.</p>}
        </div>}
        {c && <div className="flex flex-wrap items-center gap-2 rounded-lg bg-stone-50 px-3 py-2 text-sm">
          <span className="font-semibold">{c.kind === 'partner' ? '🤝 ' : ''}{c.name}</span>
          {c.phone && <a className="flex items-center gap-1 text-gold-800 hover:underline" href={`tel:${c.phone}`}><Phone className="size-3.5" />{formatPhone(c.phone)}</a>}
          {c.phone && <a className="flex items-center gap-1 text-emerald-700 hover:underline" href={waLink(c.phone, '') || '#'} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-3.5" />WhatsApp</a>}
          {c.email && <a className="flex items-center gap-1 text-gold-800 hover:underline" href={`mailto:${c.email}`}><Mail className="size-3.5" />{c.email}</a>}
          {c.opt_out && <Badge tone="red">No quiere mensajes</Badge>}
          <Link className="ml-auto flex items-center gap-1 text-xs text-stone-500 hover:underline" to={c.kind === 'partner' ? `/partners/${c.id}` : `/contacts/${c.id}`}><ExternalLink className="size-3.5" />Ver ficha</Link>
        </div>}
        {data.loans?.length > 0 && <div className="flex flex-wrap gap-1.5 text-xs">{data.loans.map((l: any) => <Link key={l.id} to={`/loans/${l.id}`} className={clsx('rounded-full px-2.5 py-1 font-medium hover:underline', l.id === d.loan_id ? 'bg-indigo-600 text-white' : 'bg-indigo-50 text-indigo-800')}>{l.id === d.loan_id ? '🔗 ' : ''}Préstamo {l.number} · {meta?.stages.find((s) => s.key === l.stage)?.name}</Link>)}</div>}
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Título" className="sm:col-span-3"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="Valor"><MoneyInput value={f.value ?? null} onChange={(v) => setF({ ...f, value: v })} /></Field>
          <Field label="Responsable" className="sm:col-span-2"><Select value={f.owner_id || ''} onChange={(e) => setF({ ...f, owner_id: Number(e.target.value) })}>{meta?.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
          <Field label="Notas" className="sm:col-span-3"><Textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        </div>
        {tvre && f.data && <TvreForm tvre={tvre} data={f.data} onChange={(data) => setF({ ...f, data })} />}
        {data.pending?.length > 0 && <div>
          <div className="mb-1 text-xs font-semibold tracking-wide text-stone-400 uppercase">Automatizaciones en espera</div>
          <ul className="space-y-1 text-sm">{data.pending.map((p: any, i: number) => <li key={i} className="flex items-center gap-2 text-stone-600"><Clock className="size-3.5 text-gold-600" />{new Date(p.run_at.replace(' ', 'T') + 'Z').toLocaleString('es-US', { dateStyle: 'medium', timeStyle: 'short' })} · {p.action === 'message' ? `Mensaje (${p.channel}): ${p.subject || ''}` : p.action === 'move' ? 'Mover de etapa si sigue aquí' : p.title || 'Aviso'}</li>)}</ul>
        </div>}
        <div>
          <div className="mb-1 text-xs font-semibold tracking-wide text-stone-400 uppercase">Tareas</div>
          <ul className="space-y-1">{data.tasks.map((t: any) => (
            <li key={t.id} className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#03002e]" checked={!!t.done_at} onChange={async (e) => { await api.patch(`/api/tasks/${t.id}`, { done: e.target.checked }); refresh(); }} /><span className={clsx('flex-1', t.done_at && 'text-stone-400 line-through')}>{t.kind === 'call' && '📞 '}{t.title}</span><span className="text-xs text-stone-400">{t.due_date}{t.due_time ? ` · ${fmtTime(t.due_time)}` : ''}</span></li>))}</ul>
          <div className="mt-2 flex flex-wrap gap-2"><Input className="min-w-[180px] flex-1" placeholder="Nueva tarea…" value={task.title} onChange={(e) => setTask({ ...task, title: e.target.value })} /><Select className="w-36" value={task.kind} onChange={(e) => setTask({ ...task, kind: e.target.value })} aria-label="Tipo"><option value="todo">✅ Tarea</option><option value="call">📞 Llamada</option></Select><Input type="date" className="w-40" value={task.due_date} onChange={(e) => setTask({ ...task, due_date: e.target.value })} /><Input type="time" className="w-32" value={task.due_time} onChange={(e) => setTask({ ...task, due_time: e.target.value })} aria-label="Hora (alarma)" />
            <Button onClick={async () => { if (!task.title.trim()) return; await api.post(`/api/deals/${id}/tasks`, task); setTask({ title: '', due_date: '', due_time: '', kind: 'todo' }); refresh(); }}>Agregar</Button></div>
        </div>
        <div>
          <div className="mb-1 text-xs font-semibold tracking-wide text-stone-400 uppercase">Historial</div>
          <div className="flex gap-2"><Input placeholder="Agregar nota o resultado de llamada…" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={async (e) => { if (e.key === 'Enter' && note.trim()) { await api.post(`/api/deals/${id}/notes`, { body: note }); setNote(''); refresh(); } }} />
            <Button onClick={async () => { if (!note.trim()) return; await api.post(`/api/deals/${id}/notes`, { body: note }); setNote(''); refresh(); }}>Anotar</Button></div>
          <ul className="mt-2 max-h-60 space-y-2 overflow-y-auto">{data.events.map((e: any) => (
            <li key={e.id} className="rounded-lg bg-stone-50 px-3 py-2 text-sm"><div className="text-[11px] text-stone-400">{new Date(e.at.replace(' ', 'T') + 'Z').toLocaleString('es-US', { dateStyle: 'medium', timeStyle: 'short' })} · {e.author || (e.type === 'auto' || ['email', 'sms', 'whatsapp'].includes(e.type) ? '⚡ Automatización' : 'Sistema')}</div><div className="whitespace-pre-wrap">{e.body}</div></li>))}</ul>
        </div>
      </div>}
    </Modal>
  );
}

function TvreInput({ field: x, value, onChange }: { field: TvreField; value: any; onChange: (v: any) => void }) {
  return (
    <Field label={x.label} hint={x.hint}>
      {x.type === 'select' ? <Select value={value ?? ''} onChange={(e) => onChange(e.target.value)}><option value="">—</option>{x.options?.map((o) => <option key={o}>{o}</option>)}</Select>
        : x.type === 'money' ? (x.readonly ? <div className="rounded-lg bg-stone-100 px-3 py-2 text-sm font-semibold tabular">{value != null ? money(value) : 'Se calcula al cerrar'}</div> : <MoneyInput value={value ?? null} onChange={onChange} />)
        : x.type === 'date' ? <Input type="date" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
        : x.type === 'pct' ? <Input type="number" min={0} max={100} step="0.1" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
        : <Input value={value ?? ''} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  );
}

function TvreForm({ tvre, data, onChange }: { tvre: Tvre; data: Record<string, any>; onChange: (d: Record<string, any>) => void }) {
  const groups = [...new Set(tvre.fields.map((x) => x.group))];
  const [open, setOpen] = useState<string>(groups[0]);
  return (
    <div className="rounded-xl ring-1 ring-teal-200">
      <div className="flex items-center gap-2 rounded-t-xl bg-teal-50 px-3 py-2 text-sm font-bold text-teal-900"><Home className="size-4" />Ficha Real Estate{data.vos_id && <span className="ml-auto text-xs font-medium">VOS / préstamo: {data.vos_id}</span>}</div>
      {groups.map((g) => (
        <div key={g} className="border-t border-teal-100">
          <button type="button" onClick={() => setOpen(open === g ? '' : g)} className="flex w-full items-center justify-between px-3 py-2 text-left text-[13px] font-semibold text-stone-700 hover:bg-stone-50">{g}<ChevronDown className={clsx('size-4 transition', open === g && 'rotate-180')} /></button>
          {open === g && <div className="grid gap-3 px-3 pb-3 sm:grid-cols-2">{tvre.fields.filter((x) => x.group === g).map((x) => <TvreInput key={x.key} field={x} value={data[x.key]} onChange={(v) => onChange({ ...data, [x.key]: v })} />)}</div>}
        </div>))}
      <p className="border-t border-teal-100 px-3 py-2 text-[11px] text-stone-500">Guarda con el botón “Guardar”. Las fechas activan avisos: due diligence (5, 2 y 1 días), acuerdo por vencer (15 días) y pre-aprobación por vencer (10 días).</p>
    </div>
  );
}

type Summary = { byType: Record<string, number>; month: { closed: number; net: number }; year: { closed: number; net: number }; upcoming: { id: number; title: string; date: string; stage: string }[]; dueDiligence: { id: number; title: string; date: string }[]; crossSell: { buyers: number; financed: number; pct: number | null }; sources: { source: string; closed: number }[] };
function TvreSummary({ pipe, onOpen }: { pipe: Pipe; onOpen: (id: number) => void }) {
  const brand = useBrand();
  const [show, setShow] = useState(() => localStorage.getItem('tvre_summary') !== '0');
  const { data } = useQuery<Summary>({ queryKey: ['tvre-summary', pipe.id], queryFn: () => api.get('/api/tvre/summary' + qs({ pipeline: pipe.id })) });
  const toggle = () => { localStorage.setItem('tvre_summary', show ? '0' : '1'); setShow(!show); };
  const Tile = ({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) => <div className="rounded-xl bg-white p-3 ring-1 ring-stone-200"><div className="text-[11px] font-semibold tracking-wide text-stone-500 uppercase">{label}</div><div className="font-display text-xl font-bold text-ink-950 tabular">{value}</div>{sub && <div className="text-xs text-stone-500">{sub}</div>}</div>;
  return (
    <div className="mb-4">
      <button onClick={toggle} className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-teal-800"><Landmark className="size-4" />Resumen Real Estate<ChevronDown className={clsx('size-4 transition', show && 'rotate-180')} /></button>
      {show && data && <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        <Tile label="Cerrados este mes" value={data.month.closed} sub={<>Comisión neta {money(data.month.net)}</>} />
        <Tile label="Cerrados en el año" value={data.year.closed} sub={<>Comisión neta {money(data.year.net)}</>} />
        <Tile label={`Cross-sell a ${brand.company}`} value={data.crossSell.pct == null ? '—' : `${data.crossSell.pct}%`} sub={`${data.crossSell.financed} de ${data.crossSell.buyers} compradores cerrados financiaron con ${brand.company}`} />
        <Tile label="Abiertas por tipo" value={Object.values(data.byType).reduce((a, b) => a + b, 0)} sub={Object.entries(data.byType).map(([k, v]) => `${k} ${v}`).join(' · ') || 'Sin oportunidades'} />
        <div className="col-span-2 rounded-xl bg-white p-3 ring-1 ring-stone-200"><div className="mb-1 text-[11px] font-semibold tracking-wide text-stone-500 uppercase">Cierres próximos 30 días</div>
          {data.upcoming.length ? <ul className="space-y-0.5 text-sm">{data.upcoming.slice(0, 5).map((x) => <li key={x.id}><button className="hover:underline" onClick={() => onOpen(x.id)}><b className="tabular">{x.date.slice(5)}</b> · {x.title} <span className="text-stone-400">({x.stage})</span></button></li>)}</ul> : <p className="text-sm text-stone-400">Ninguno con fecha estimada</p>}</div>
        <div className="rounded-xl bg-white p-3 ring-1 ring-stone-200"><div className="mb-1 text-[11px] font-semibold tracking-wide text-stone-500 uppercase">Due diligence esta semana</div>
          {data.dueDiligence.length ? <ul className="space-y-0.5 text-sm">{data.dueDiligence.map((x) => <li key={x.id}><button className="text-amber-800 hover:underline" onClick={() => onOpen(x.id)}><b className="tabular">{x.date.slice(5)}</b> · {x.title}</button></li>)}</ul> : <p className="text-sm text-stone-400">Nada vence</p>}</div>
        <div className="rounded-xl bg-white p-3 ring-1 ring-stone-200"><div className="mb-1 text-[11px] font-semibold tracking-wide text-stone-500 uppercase">Fuentes que más cierran</div>
          {data.sources.length ? <ul className="space-y-0.5 text-sm">{data.sources.slice(0, 4).map((x) => <li key={x.source} className="flex justify-between"><span>{x.source}</span><b className="tabular">{x.closed}</b></li>)}</ul> : <p className="text-sm text-stone-400">Aún sin cierres</p>}</div>
      </div>}
    </div>
  );
}
