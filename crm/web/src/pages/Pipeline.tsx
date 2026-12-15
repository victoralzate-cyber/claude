import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DndContext, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, DragOverlay, type DragEndEvent } from '@dnd-kit/core';
import clsx from 'clsx';
import { LayoutGrid, List, Download, Search, FileCheck2, CalendarDays, Settings2 } from 'lucide-react';
import { DealBoard, type Pipe } from './Deals';
import { useSession } from '../lib/session';
import { api, qs } from '../lib/api';
import { useMeta, programName, stageName } from '../lib/session';
import { money, fdate, daysUntil } from '../lib/format';
import { Button, Input, Select, Card, PageLoader, Progress, Avatar, useToast, Empty } from '../components/ui';
import { PageHeader, StageBadge, LockBadge, StaleBadge } from '../components/bits';
import type { Loan } from '../lib/types';

export default function Pipeline() {
  const [params, setParams] = useSearchParams();
  const { user } = useSession();
  const { data: pipes } = useQuery<Pipe[]>({ queryKey: ['pipelines'], queryFn: () => api.get('/api/pipelines') });
  const pid = Number(params.get('p')) || null;
  const pipe = pipes?.find((x) => x.id === pid);
  const tabs = (
    <div className="-mx-4 mb-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1 scrollbar-thin sm:mx-0 sm:px-0">
      <button onClick={() => setParams({})} className={clsx('shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1', !pid ? 'bg-ink-950 text-white ring-ink-950' : 'bg-white text-stone-600 ring-stone-300 hover:bg-stone-50')}>🏠 Hipotecas</button>
      {pipes?.map((x) => (
        <button key={x.id} onClick={() => setParams({ p: String(x.id) })} className={clsx('flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1', pid === x.id ? 'bg-ink-950 text-white ring-ink-950' : 'bg-white text-stone-600 ring-stone-300 hover:bg-stone-50')}>
          <span className="size-2 rounded-full" style={{ background: x.color }} />{x.name}{x.open.n > 0 && <span className={clsx('text-xs', pid === x.id ? 'text-white/70' : 'text-stone-400')}>{x.open.n}</span>}
        </button>))}
      {['admin', 'lo'].includes(user?.role || '') && <Link to="/pipelines/ajustes" className="flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium text-stone-500 hover:bg-stone-100 hover:text-ink-950"><Settings2 className="size-4" />Crear y configurar</Link>}
    </div>
  );
  if (pid && pipe) return (
    <div className="mx-auto max-w-[1800px]">
      <PageHeader title={pipe.name} subtitle={`${pipe.open.n} abiertas · ${money(pipe.open.v)}`} />
      {tabs}
      <DealBoard key={pipe.id} pipe={pipe} />
    </div>
  );
  return <LoanPipeline tabs={tabs} />;
}

function LoanPipeline({ tabs }: { tabs: React.ReactNode }) {
  const meta = useMeta();
  const qc = useQueryClient();
  const toast = useToast();
  const [view, setView] = useState<'board' | 'list'>(() => (localStorage.getItem('tvl.pipeView') as any) || 'board');
  const [status, setStatus] = useState('active');
  const [program, setProgram] = useState('');
  const [lo, setLo] = useState('');
  const [q, setQ] = useState('');
  const [dragging, setDragging] = useState<Loan | null>(null);
  const key = ['loans', status, program, lo];
  const { data: loans, isLoading } = useQuery<Loan[]>({ queryKey: key, queryFn: () => api.get('/api/loans' + qs({ status, program, lo })) });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }));
  const stale = Number(meta?.settings.stale_days || 14);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (loans || []).filter((l) => !s || `${l.first_name} ${l.last_name} ${l.number} ${l.property_address ?? ''} ${l.entity_name ?? ''}`.toLowerCase().includes(s));
  }, [loans, q]);

  async function onDragEnd(e: DragEndEvent) {
    setDragging(null);
    const loan = filtered.find((l) => l.id === Number(e.active.id));
    const to = e.over?.id as string | undefined;
    if (!loan || !to || loan.stage === to) return;
    qc.setQueryData<Loan[]>(key, (old) => old?.map((l) => (l.id === loan.id ? { ...l, stage: to, daysInStage: 0 } : l)));
    try {
      await api.post(`/api/loans/${loan.id}/stage`, { stage: to });
      toast(`${loan.first_name} → ${stageName(meta, to)}\nTareas automáticas creadas`);
    } catch (err: any) { toast(err.message, 'error'); }
    qc.invalidateQueries({ queryKey: ['loans'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); qc.invalidateQueries({ queryKey: ['tasks'] });
  }
  const setV = (v: 'board' | 'list') => { setView(v); localStorage.setItem('tvl.pipeView', v); };
  const total = filtered.reduce((a, l) => a + (l.amount || 0), 0);
  const stages = meta?.stages.filter((s) => (!s.hidden || filtered.some((l) => l.stage === s.key)) && (status === 'closed' ? s.key === 'closed' : status === 'active' ? s.key !== 'closed' : true)) ?? [];

  return (
    <div className="mx-auto max-w-[1800px]">
      <PageHeader title="Pipeline" subtitle={`${filtered.length} préstamos · ${money(total)}`}
        actions={<>
          <div className="flex rounded-lg border border-stone-300 bg-white p-0.5">
            <button onClick={() => setV('board')} className={clsx('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm', view === 'board' ? 'bg-ink-950 text-white' : 'text-stone-600')}><LayoutGrid className="size-4" />Tablero</button>
            <button onClick={() => setV('list')} className={clsx('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm', view === 'list' ? 'bg-ink-950 text-white' : 'text-stone-600')}><List className="size-4" />Lista</button>
          </div>
          <a href="/api/export/loans.csv"><Button icon={<Download className="size-4" />}>Exportar</Button></a>
        </>} />
      {tabs}

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative w-full sm:w-72"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" /><Input placeholder="Filtrar…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" /></div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-auto"><option value="active">Activos</option><option value="on_hold">En pausa</option><option value="closed">Cerrados</option><option value="lost">Perdidos</option><option value="all">Todos</option></Select>
        <Select value={program} onChange={(e) => setProgram(e.target.value)} className="w-auto"><option value="">Todos los programas</option>{meta && Object.entries(meta.programs).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}</Select>
        <Select value={lo} onChange={(e) => setLo(e.target.value)} className="w-auto"><option value="">Todos los LO</option>{meta?.users.filter((u) => ['lo', 'admin'].includes(u.role)).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>
      </div>

      {isLoading ? <PageLoader /> : view === 'board' && status === 'active' ? (
        <DndContext sensors={sensors} onDragStart={(e) => setDragging(filtered.find((l) => l.id === Number(e.active.id)) || null)} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 scrollbar-thin sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
            {stages.map((s) => {
              const items = filtered.filter((l) => l.stage === s.key);
              return <Column key={s.key} id={s.key} title={s.name} count={items.length} volume={items.reduce((a, l) => a + (l.amount || 0), 0)}>
                {items.map((l) => <DealCard key={l.id} loan={l} stale={stale} />)}
              </Column>;
            })}
          </div>
          <DragOverlay>{dragging && <div className="rotate-2"><DealCardBody loan={dragging} stale={stale} /></div>}</DragOverlay>
        </DndContext>
      ) : (
        <LoanTable loans={filtered} />
      )}
    </div>
  );
}

function Column({ id, title, count, volume, children }: { id: string; title: string; count: number; volume: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={clsx('flex w-[272px] shrink-0 flex-col rounded-xl border bg-stone-100/70 transition-colors', isOver ? 'border-gold-400 bg-gold-50' : 'border-stone-200')}>
      <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
        <div className="flex items-center gap-2"><span className="text-[13px] font-bold">{title}</span><span className="rounded-full bg-white px-1.5 text-[11px] font-semibold text-stone-500 ring-1 ring-stone-200 tabular">{count}</span></div>
        <span className="text-xs font-medium text-stone-500 tabular">{money(volume, true)}</span>
      </div>
      <div className="flex max-h-[calc(100vh-260px)] min-h-[120px] flex-col gap-2 overflow-y-auto px-2 pb-2 scrollbar-thin">{children}</div>
    </div>
  );
}

function DealCard({ loan, stale }: { loan: Loan; stale: number }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: loan.id });
  const nav = useNavigate();
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} onClick={() => nav(`/loans/${loan.id}`)} className={clsx('cursor-grab touch-manipulation', isDragging && 'opacity-30')}>
      <DealCardBody loan={loan} stale={stale} />
    </div>
  );
}

function DealCardBody({ loan: l, stale }: { loan: Loan; stale: number }) {
  const meta = useMeta();
  const pct = l.items_total ? Math.round((l.items_done / l.items_total) * 100) : 0;
  const close = daysUntil(l.closing_date);
  return (
    <div className="rounded-lg border border-stone-200 bg-white p-3 shadow-xs transition hover:border-gold-300 hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{l.entity_name || `${l.first_name} ${l.last_name}`}</div>
          <div className="truncate text-xs text-stone-500">{programName(meta, l.program)}<span className={clsx('ml-1.5 rounded px-1 text-[10px] font-bold', l.occupancy === 'investment' || meta?.programs?.[l.program]?.group === 'Inversión' ? 'bg-blue-50 text-blue-700' : 'bg-gold-50 text-gold-800')}>{l.occupancy === 'investment' || meta?.programs?.[l.program]?.group === 'Inversión' ? 'B' : 'A'}</span></div>
          {l.lender_loan_number && <div className="truncate text-[11px] text-stone-400">{l.lender ? `${l.lender} ` : ''}#{l.lender_loan_number}</div>}
        </div>
        {l.priority === 'high' && <span className="mt-1 size-2 shrink-0 rounded-full bg-red-500" title="Prioridad alta" />}
      </div>
      <div className="mt-2 flex items-baseline justify-between">
        <span className="font-display text-[15px] font-bold tabular">{money(l.amount)}</span>
        {l.closing_date && <span className={clsx('flex items-center gap-1 text-xs', close !== null && close <= 7 ? 'font-semibold text-amber-700' : 'text-stone-500')}><CalendarDays className="size-3" />{fdate(l.closing_date, { month: 'short', day: 'numeric' })}</span>}
      </div>
      <div className="mt-2 flex items-center gap-2"><FileCheck2 className="size-3.5 text-stone-400" /><Progress value={pct} tone={pct === 100 ? 'green' : 'gold'} /><span className="text-[11px] text-stone-500 tabular">{l.items_done}/{l.items_total}</span></div>
      <div className="mt-2 flex flex-wrap items-center gap-1">
        <LockBadge days={l.lockDays} /><StaleBadge days={l.daysInStage} threshold={stale} />
        {l.realtor_name && <span className="truncate text-[11px] text-stone-500">🤝 {l.realtor_name}</span>}
      </div>
    </div>
  );
}

function LoanTable({ loans }: { loans: Loan[] }) {
  const meta = useMeta();
  const nav = useNavigate();
  const [sort, setSort] = useState<{ k: keyof Loan; d: 1 | -1 }>({ k: 'updated_at', d: -1 });
  const rows = [...loans].sort((a: any, b: any) => ((a[sort.k] ?? '') > (b[sort.k] ?? '') ? 1 : -1) * sort.d);
  const th = (k: keyof Loan, label: string, right?: boolean) => (
    <th className={clsx('cursor-pointer px-4 py-3 font-medium select-none hover:text-ink-900', right && 'text-right')} onClick={() => setSort({ k, d: sort.k === k ? (-sort.d as 1 | -1) : 1 })}>
      {label}{sort.k === k ? (sort.d === 1 ? ' ↑' : ' ↓') : ''}
    </th>
  );
  if (!loans.length) return <Card><Empty title="No hay préstamos con estos filtros" /></Card>;
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[980px] text-sm">
        <thead className="border-b border-stone-200 bg-stone-50 text-left text-xs text-stone-500">
          <tr>{th('first_name', 'Cliente')}{th('program', 'Programa')}{th('stage', 'Etapa')}{th('amount', 'Monto', true)}{th('rate', 'Tasa', true)}<th className="px-4 py-3 font-medium">Docs</th>{th('lock_expires', 'Lock')}{th('closing_date', 'Cierre')}{th('lo_name', 'LO')}</tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {rows.map((l) => (
            <tr key={l.id} onClick={() => nav(`/loans/${l.id}`)} className="cursor-pointer hover:bg-gold-50/40">
              <td className="px-4 py-3"><div className="flex items-center gap-3"><Avatar name={`${l.first_name} ${l.last_name}`} size="sm" /><div className="min-w-0"><Link to={`/loans/${l.id}`} className="block truncate font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>{l.entity_name || `${l.first_name} ${l.last_name}`}</Link><div className="text-xs text-stone-500">{l.number}</div></div></div></td>
              <td className="px-4 py-3 text-stone-600">{programName(meta, l.program)}</td>
              <td className="px-4 py-3"><StageBadge stage={l.stage} status={l.status} /></td>
              <td className="px-4 py-3 text-right font-semibold tabular">{money(l.amount)}</td>
              <td className="px-4 py-3 text-right tabular">{l.rate ? l.rate.toFixed(3) + '%' : '—'}</td>
              <td className="px-4 py-3"><div className="flex w-24 items-center gap-2"><Progress value={l.items_total ? (l.items_done / l.items_total) * 100 : 0} /><span className="text-xs text-stone-500 tabular">{l.items_done}/{l.items_total}</span></div></td>
              <td className="px-4 py-3">{l.lock_expires ? <LockBadge days={l.lockDays} /> : <span className="text-stone-400">—</span>}</td>
              <td className="px-4 py-3 whitespace-nowrap tabular">{fdate(l.closing_date)}</td>
              <td className="px-4 py-3 text-stone-600">{l.lo_name}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
