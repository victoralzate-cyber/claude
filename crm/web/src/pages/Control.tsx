import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { ShieldAlert, Users2, DollarSign, Megaphone, Star, ClipboardList, Bell, Plus, Trash2, Merge, EyeOff, Play, Check, Smartphone } from 'lucide-react';
import { api } from '../lib/api';
import { money, fdate } from '../lib/format';
import { useSession } from '../lib/session';
import { Badge, Button, Card, CardHeader, Empty, Field, Input, Modal, PageLoader, Select, Stat, Tabs, useToast, Switch } from '../components/ui';
import { PageHeader } from '../components/bits';
import { pushSupported, pushState, enablePush } from '../lib/push';

type TabKey = 'fechas' | 'condiciones' | 'duplicados' | 'comisiones' | 'marketing' | 'encuestas' | 'reparto';
const left = (n: number) => (n < 0 ? `hace ${-n} d` : n === 0 ? 'hoy' : n === 1 ? 'mañana' : `en ${n} días`);

export default function Control() {
  const [sp, setSp] = useSearchParams();
  const { user } = useSession();
  const manager = ['admin', 'lo'].includes(user!.role);
  const tab = (sp.get('t') as TabKey) || 'fechas';
  const tabs: { key: TabKey; label: string }[] = [
    { key: 'fechas', label: 'Vencimientos' }, { key: 'condiciones', label: 'Condiciones' }, { key: 'duplicados', label: 'Duplicados' },
    ...(manager ? [{ key: 'comisiones' as const, label: 'Comisiones' }, { key: 'marketing' as const, label: 'Costo por fuente' }] : []),
    { key: 'encuestas', label: 'Encuestas' }, { key: 'reparto', label: 'Reparto y avisos' },
  ];
  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader title="Control" subtitle="Fechas de cumplimiento, condiciones, duplicados, comisiones, marketing y satisfacción: todo lo que protege tu licencia y tu negocio." />
      <Tabs className="mb-5" value={tab} onChange={(t) => setSp({ t })} tabs={tabs} />
      {tab === 'fechas' && <Deadlines />}
      {tab === 'condiciones' && <Conditions />}
      {tab === 'duplicados' && <Duplicates canMerge={manager} />}
      {tab === 'comisiones' && manager && <Commissions />}
      {tab === 'marketing' && manager && <Marketing />}
      {tab === 'encuestas' && <Nps />}
      {tab === 'reparto' && <Assignment manager={manager} />}
    </div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="mb-4 rounded-xl bg-gold-50 px-4 py-3 text-sm text-gold-900 ring-1 ring-gold-200">{children}</p>;
}

// ---------------- deadlines ----------------
type DRow = { loan: { id: number; number: string; first_name: string; last_name: string }; label: string; due: string; left: number; state: 'late' | 'soon'; help: string };
function Deadlines() {
  const { data, refetch } = useQuery({ queryKey: ['compliance'], queryFn: () => api.get<{ rows: DRow[] }>('/api/compliance') });
  const toast = useToast();
  if (!data) return <PageLoader />;
  const late = data.rows.filter((r) => r.state === 'late'), soon = data.rows.filter((r) => r.state === 'soon');
  return (
    <div className="space-y-4">
      <Note>Calculamos los plazos de TRID (Loan Estimate 3 días hábiles, Closing Disclosure 3 días antes del cierre), el vencimiento del rate lock, avalúo, contingencia y la vigencia de talones de pago y estados de cuenta. Llena en cada préstamo la <strong>fecha de aplicación</strong>, <strong>LE enviado</strong> y <strong>CD enviado</strong>. Es una guía de apoyo: confirma siempre las fechas en tu LOS.</Note>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat label="Vencidos" value={late.length} sub="atender hoy" icon={<ShieldAlert className="size-5" />} />
        <Stat label="Por vencer" value={soon.length} sub="próximos días" />
        <Card className="flex items-center justify-center p-4"><Button icon={<Play className="size-4" />} onClick={async () => { const r = await api.post('/api/compliance/run', {}); toast(`Revisión lista: ${r.alerts} alertas nuevas`); refetch(); }}>Revisar ahora</Button></Card>
      </div>
      <Card>
        {data.rows.length ? <ul className="divide-y divide-stone-100">{data.rows.map((r, i) => (
          <li key={i} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <Badge tone={r.state === 'late' ? 'red' : 'amber'} dot>{r.state === 'late' ? 'Vencido' : 'Por vencer'}</Badge>
            <div className="min-w-[220px] flex-1"><div className="font-semibold">{r.label}</div><div className="text-xs text-stone-500">{r.help}</div></div>
            <Link to={`/loans/${r.loan.id}`} className="text-sm font-medium hover:underline">{r.loan.first_name} {r.loan.last_name} · {r.loan.number}</Link>
            <div className="w-28 text-right text-sm"><div className="font-semibold">{fdate(r.due)}</div><div className={clsx('text-xs', r.left < 0 ? 'text-red-600' : 'text-stone-500')}>{left(r.left)}</div></div>
          </li>))}</ul> : <Empty icon={<Check className="size-6" />} title="Todo al día" text="No hay fechas vencidas ni por vencer." />}
      </Card>
    </div>
  );
}

// ---------------- conditions ----------------
type CRow = { id: number; name: string; kind: string; status: string; owner: string; due_date?: string; partner_reminded_at?: string; loan_id: number; number: string; stage: string; closing_date?: string; first_name: string; last_name: string; realtor_name?: string; title_name?: string };
function Conditions() {
  const { data, refetch } = useQuery({ queryKey: ['conditions'], queryFn: () => api.get<{ rows: CRow[]; owners: Record<string, string> }>('/api/conditions') });
  const [owner, setOwner] = useState('all');
  const toast = useToast();
  if (!data) return <PageLoader />;
  const rows = data.rows.filter((r) => owner === 'all' || r.owner === owner);
  const count = (k: string) => data.rows.filter((r) => r.owner === k).length;
  const today = new Date().toISOString().slice(0, 10);
  async function set(r: CRow, patch: Record<string, any>) { try { await api.patch(`/api/items/${r.id}`, patch); refetch(); } catch (e: any) { toast(e.message, 'error'); } }
  return (
    <div className="space-y-4">
      <Note>Todas las condiciones abiertas de tus préstamos, por quién las debe. A los Realtors y al title les enviamos un recordatorio por email cada 2 días con lo que les falta (solo nombre e inicial del cliente).</Note>
      <div className="flex flex-wrap gap-1.5">
        <button onClick={() => setOwner('all')} className={clsx('rounded-full px-3 py-1 text-sm ring-1', owner === 'all' ? 'bg-brand-navy text-white ring-brand-navy' : 'bg-white ring-stone-200')}>Todas ({data.rows.length})</button>
        {Object.entries(data.owners).map(([k, v]) => count(k) > 0 && <button key={k} onClick={() => setOwner(k)} className={clsx('rounded-full px-3 py-1 text-sm ring-1', owner === k ? 'bg-brand-navy text-white ring-brand-navy' : 'bg-white ring-stone-200')}>{v} ({count(k)})</button>)}
      </div>
      <Card>
        {rows.length ? <ul className="divide-y divide-stone-100">{rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <div className="min-w-[220px] flex-1">
              <div className="font-semibold">{r.name}</div>
              <div className="text-xs text-stone-500"><Link className="hover:underline" to={`/loans/${r.loan_id}`}>{r.first_name} {r.last_name} · {r.number}</Link>{r.closing_date && ` · cierre ${fdate(r.closing_date)}`}{r.partner_reminded_at && ` · recordado ${fdate(r.partner_reminded_at)}`}</div>
            </div>
            <Select className="!h-9 !w-44 text-sm" value={r.owner} onChange={(e) => set(r, { owner: e.target.value })}>{Object.entries(data.owners).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            <Input type="date" className="!h-9 !w-40 text-sm" value={r.due_date || ''} onChange={(e) => set(r, { due_date: e.target.value || null })} />
            {r.due_date && r.due_date < today ? <Badge tone="red">Vencida</Badge> : <Badge tone={r.status === 'review' ? 'blue' : 'gray'}>{r.status === 'review' ? 'En revisión' : 'Pendiente'}</Badge>}
            <Button size="sm" icon={<Check className="size-3.5" />} onClick={() => set(r, { status: 'received' })}>Recibida</Button>
          </li>))}</ul> : <Empty icon={<ClipboardList className="size-6" />} title="Sin condiciones abiertas" />}
      </Card>
    </div>
  );
}

// ---------------- duplicates ----------------
type Person = { id: number; first_name: string; last_name: string; email?: string; phone?: string; created_at: string; source?: string; loans: number; loanList: { id: number; number: string; stage: string; status: string; program: string; created_at: string }[] };
function Duplicates({ canMerge }: { canMerge: boolean }) {
  const { data, refetch } = useQuery({ queryKey: ['duplicates'], queryFn: () => api.get<{ groups: { key: string; people: Person[] }[] }>('/api/duplicates') });
  const [merge, setMerge] = useState<{ people: Person[]; keep: number; close: number[] } | null>(null);
  const toast = useToast();
  if (!data) return <PageLoader />;
  async function doMerge() {
    const m = merge!;
    try {
      for (const p of m.people.filter((x) => x.id !== m.keep)) await api.post('/api/duplicates/merge', { keep: m.keep, remove: p.id, close_loans: m.close });
      toast('Contactos unidos'); setMerge(null); refetch();
    } catch (e: any) { toast(e.message, 'error'); }
  }
  const allLoans = merge ? merge.people.flatMap((p) => p.loanList) : [];
  return (
    <div className="space-y-4">
      <Note>Buscamos contactos con el mismo teléfono o el mismo email. Al unirlos se juntan préstamos, mensajes, notas y archivos en un solo expediente, y puedes cerrar como “Duplicado” los préstamos repetidos. Cuando creas un préstamo nuevo también te avisamos si el contacto ya existe.</Note>
      {data.groups.length ? data.groups.map((g) => (
        <Card key={g.key} className="p-4">
          <div className="grid gap-3 md:grid-cols-2">{g.people.map((p) => (
            <div key={p.id} className="rounded-lg p-3 ring-1 ring-stone-200">
              <div className="font-semibold">{p.first_name} {p.last_name}</div>
              <div className="text-xs text-stone-500">{p.email || '—'} · {p.phone || '—'}</div>
              <div className="text-xs text-stone-500">Creado {fdate(p.created_at)} · {p.source || 'sin origen'} · {p.loans} préstamo(s)</div>
              <div className="mt-1 flex flex-wrap gap-1">{p.loanList.map((l) => <Link key={l.id} to={`/loans/${l.id}`} className="rounded bg-stone-100 px-1.5 py-0.5 text-xs hover:bg-stone-200">{l.number}</Link>)}</div>
            </div>))}</div>
          {canMerge && <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="primary" icon={<Merge className="size-4" />} onClick={() => setMerge({ people: g.people, keep: g.people[0].id, close: [] })}>Unir</Button>
            <Button size="sm" icon={<EyeOff className="size-4" />} onClick={async () => { await api.post('/api/duplicates/ignore', { key: g.key }); refetch(); }}>No son la misma persona</Button>
          </div>}
        </Card>)) : <Card><Empty icon={<Users2 className="size-6" />} title="No hay duplicados" text="Tu base de contactos está limpia." /></Card>}
      <Modal open={!!merge} onClose={() => setMerge(null)} title="Unir contactos" size="lg" footer={<><Button onClick={() => setMerge(null)}>Cancelar</Button><Button variant="primary" onClick={doMerge}>Unir</Button></>}>
        {merge && <div className="space-y-4 text-sm">
          <Field label="¿Cuál se queda como principal?">{merge.people.map((p) => <label key={p.id} className="mt-1 flex items-center gap-2"><input type="radio" checked={merge.keep === p.id} onChange={() => setMerge({ ...merge, keep: p.id })} />{p.first_name} {p.last_name} · {p.email || p.phone} · creado {fdate(p.created_at)}</label>)}</Field>
          <p className="text-stone-500">Los datos vacíos del principal se completan con los del otro. Nada se pierde: préstamos, mensajes y archivos pasan al principal.</p>
          {allLoans.length > 1 && <Field label="Préstamos repetidos para cerrar como “Duplicado” (opcional)">{allLoans.map((l) => <label key={l.id} className="mt-1 flex items-center gap-2"><input type="checkbox" checked={merge.close.includes(l.id)} disabled={l.status === 'closed'} onChange={(e) => setMerge({ ...merge, close: e.target.checked ? [...merge.close, l.id] : merge.close.filter((x) => x !== l.id) })} />{l.number} · {l.stage} · creado {fdate(l.created_at)}</label>)}</Field>}
        </div>}
      </Modal>
    </div>
  );
}

// ---------------- commissions ----------------
type Split = { id: number; payee: string; amount: number; paid_date?: string; notes?: string };
type CommRow = { id: number; number: string; amount: number; comp_bps?: number; comp_actual?: number; comp_paid_date?: string; funded_date?: string; closing_date?: string; first_name: string; last_name: string; lo_name?: string; estimated: number | null; splits: Split[]; split_total: number; net: number; state: 'paid' | 'pending' | 'pipeline' };
function Commissions() {
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const { data, refetch } = useQuery({ queryKey: ['commissions', year], queryFn: () => api.get<{ rows: CommRow[]; totals: Record<string, number>; months: { month: string; gross: number; net: number }[] }>(`/api/commissions?year=${year}`) });
  const [edit, setEdit] = useState<CommRow | null>(null);
  const toast = useToast();
  if (!data) return <PageLoader />;
  const max = Math.max(1, ...data.months.map((m) => m.gross));
  const M = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2"><span className="text-sm text-stone-600">Año</span><Select className="!w-28" value={year} onChange={(e) => setYear(e.target.value)}>{[0, 1, 2, 3].map((i) => { const y = String(new Date().getFullYear() - i); return <option key={y}>{y}</option>; })}</Select></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Comisión bruta" value={money(data.totals.gross, true)} sub="préstamos cerrados" tone="dark" />
        <Stat label="Cobrado" value={money(data.totals.received, true)} />
        <Stat label="Por cobrar" value={money(data.totals.pending, true)} />
        <Stat label="Pagado al equipo" value={money(data.totals.splits, true)} />
        <Stat label="En camino" value={money(data.totals.pipeline, true)} sub="por cerrar (estimado)" />
      </div>
      <Card className="p-5">
        <div className="mb-2 text-sm font-semibold">Comisión por mes · {year}</div>
        <div className="flex h-32 items-end gap-1.5">{data.months.map((m, i) => (
          <div key={m.month} className="group flex flex-1 flex-col items-center gap-1" title={`${M[i]}: ${money(m.gross)} bruto · ${money(m.net)} neto`}>
            <div className="w-full rounded-t bg-brand-gold" style={{ height: `${Math.max(2, (m.gross / max) * 100)}%` }} />
            <span className="text-[10px] text-stone-500">{M[i]}</span>
          </div>))}</div>
      </Card>
      <Card>
        <CardHeader title="Préstamos" subtitle="Escribe lo que realmente cobraste y a quién le pagas una parte (processor, asistente, referidos permitidos)." />
        {data.rows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm">
          <thead className="bg-stone-50 text-left text-xs text-stone-500"><tr><th className="px-4 py-2">Cliente</th><th className="px-4 py-2">Fecha</th><th className="px-4 py-2 text-right">Monto</th><th className="px-4 py-2 text-right">Estimada</th><th className="px-4 py-2 text-right">Real</th><th className="px-4 py-2 text-right">Pagos</th><th className="px-4 py-2 text-right">Neto</th><th className="px-4 py-2">Estado</th></tr></thead>
          <tbody className="divide-y divide-stone-100">{data.rows.map((r) => (
            <tr key={r.id} className="cursor-pointer hover:bg-stone-50" onClick={() => setEdit(r)}>
              <td className="px-4 py-2"><div className="font-medium">{r.first_name} {r.last_name}</div><div className="text-xs text-stone-500">{r.number}{r.lo_name ? ` · ${r.lo_name}` : ''}</div></td>
              <td className="px-4 py-2">{fdate(r.funded_date || r.closing_date)}</td>
              <td className="px-4 py-2 text-right">{money(r.amount)}</td>
              <td className="px-4 py-2 text-right text-stone-500">{r.estimated != null ? money(r.estimated) : '—'}</td>
              <td className="px-4 py-2 text-right font-semibold">{r.comp_actual != null ? money(r.comp_actual) : '—'}</td>
              <td className="px-4 py-2 text-right">{r.split_total ? money(r.split_total) : '—'}</td>
              <td className="px-4 py-2 text-right font-semibold">{money(r.net)}</td>
              <td className="px-4 py-2">{r.state === 'paid' ? <Badge tone="green">Cobrada</Badge> : r.state === 'pending' ? <Badge tone="amber">Por cobrar</Badge> : <Badge tone="blue">Por cerrar</Badge>}</td>
            </tr>))}</tbody></table></div> : <Empty icon={<DollarSign className="size-6" />} title="Aún no hay préstamos cerrados este año" />}
      </Card>
      {edit && <CommissionModal row={edit} onClose={() => setEdit(null)} onSaved={() => { refetch(); toast('Guardado'); }} />}
    </div>
  );
}
function CommissionModal({ row, onClose, onSaved }: { row: CommRow; onClose: () => void; onSaved: () => void }) {
  const [actual, setActual] = useState(row.comp_actual != null ? String(row.comp_actual) : row.estimated != null ? String(row.estimated) : '');
  const [paid, setPaid] = useState(row.comp_paid_date || '');
  const [splits, setSplits] = useState<Split[]>(row.splits);
  const [n, setN] = useState({ payee: '', amount: '', paid_date: '' });
  const toast = useToast();
  async function save() {
    try { await api.patch(`/api/loans/${row.id}`, { comp_actual: actual === '' ? null : Number(actual), comp_paid_date: paid || null }); onSaved(); onClose(); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function add() {
    try { const r = await api.post(`/api/loans/${row.id}/splits`, { ...n, amount: Number(n.amount) }); setSplits([...splits, { id: r.id, payee: n.payee, amount: Number(n.amount), paid_date: n.paid_date || undefined }]); setN({ payee: '', amount: '', paid_date: '' }); onSaved(); }
    catch (e: any) { toast(e.message, 'error'); }
  }
  return (
    <Modal open onClose={onClose} size="lg" title={`Comisión · ${row.first_name} ${row.last_name}`} footer={<><Button onClick={onClose}>Cerrar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Comisión real cobrada ($)" hint={row.estimated != null ? `Estimada: ${money(row.estimated)} (${row.comp_bps} bps)` : 'Pon los bps en el préstamo para ver la estimada'}><Input type="number" value={actual} onChange={(e) => setActual(e.target.value)} /></Field>
          <Field label="Fecha en que la cobraste"><Input type="date" value={paid} onChange={(e) => setPaid(e.target.value)} /></Field>
        </div>
        <div>
          <div className="mb-2 text-sm font-semibold">Pagos a terceros</div>
          <ul className="divide-y divide-stone-100 rounded-lg ring-1 ring-stone-200">{splits.map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-3 py-2 text-sm"><span className="flex-1">{s.payee}{s.paid_date && <span className="text-xs text-stone-500"> · pagado {fdate(s.paid_date)}</span>}</span><span className="font-semibold">{money(s.amount)}</span>
              <button aria-label="Quitar" className="text-stone-400 hover:text-red-600" onClick={async () => { await api.del(`/api/splits/${s.id}`); setSplits(splits.filter((x) => x.id !== s.id)); onSaved(); }}><Trash2 className="size-4" /></button></li>))}
            {!splits.length && <li className="px-3 py-3 text-sm text-stone-500">Sin pagos a terceros.</li>}</ul>
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_120px_150px_auto]">
            <Input placeholder="A quién (ej. Processor Ana)" value={n.payee} onChange={(e) => setN({ ...n, payee: e.target.value })} />
            <Input type="number" placeholder="$" value={n.amount} onChange={(e) => setN({ ...n, amount: e.target.value })} />
            <Input type="date" value={n.paid_date} onChange={(e) => setN({ ...n, paid_date: e.target.value })} />
            <Button icon={<Plus className="size-4" />} onClick={add}>Agregar</Button>
          </div>
          <p className="mt-2 text-xs text-stone-500">Recuerda: RESPA no permite pagar comisiones por referidos a Realtors ni a personas sin licencia.</p>
        </div>
      </div>
    </Modal>
  );
}

// ---------------- marketing ----------------
type MRow = { source: string; leads: number; apps: number; closed: number; volume: number; revenue: number; cost: number; cpl: number | null; cpc: number | null; roi: number | null };
function Marketing() {
  const y = new Date().getFullYear();
  const [range, setRange] = useState({ from: `${y}-01-01`, to: new Date().toISOString().slice(0, 10) });
  const { data, refetch } = useQuery({ queryKey: ['marketing', range], queryFn: () => api.get<{ rows: MRow[]; costs: { id: number; month: string; source: string; amount: number; notes?: string }[]; sources: string[] }>(`/api/marketing?from=${range.from}&to=${range.to}`) });
  const [n, setN] = useState({ month: new Date().toISOString().slice(0, 7), source: 'Facebook / Instagram Ads', amount: '', notes: '' });
  const toast = useToast();
  if (!data) return <PageLoader />;
  const tot = data.rows.reduce((a, r) => ({ cost: a.cost + r.cost, leads: a.leads + r.leads, closed: a.closed + r.closed, revenue: a.revenue + r.revenue }), { cost: 0, leads: 0, closed: 0, revenue: 0 });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Desde"><Input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></Field>
        <Field label="Hasta"><Input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Invertido" value={money(tot.cost, true)} tone="dark" />
        <Stat label="Costo por lead" value={tot.cost && tot.leads ? money(tot.cost / tot.leads) : '—'} sub={`${tot.leads} leads`} />
        <Stat label="Costo por préstamo cerrado" value={tot.cost && tot.closed ? money(tot.cost / tot.closed) : '—'} sub={`${tot.closed} cerrados`} />
        <Stat label="Retorno" value={tot.cost ? `${Math.round(((tot.revenue - tot.cost) / tot.cost) * 100)}%` : '—'} sub={`${money(tot.revenue, true)} en comisiones`} />
      </div>
      <Card>
        <CardHeader title="Por fuente" subtitle="Leads creados en el periodo y cuánto te costó cada uno. La comisión usa la real o la estimada por bps." />
        <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm">
          <thead className="bg-stone-50 text-left text-xs text-stone-500"><tr><th className="px-4 py-2">Fuente</th><th className="px-4 py-2 text-right">Leads</th><th className="px-4 py-2 text-right">Aplicaron</th><th className="px-4 py-2 text-right">Cerrados</th><th className="px-4 py-2 text-right">Invertido</th><th className="px-4 py-2 text-right">Costo/lead</th><th className="px-4 py-2 text-right">Costo/cierre</th><th className="px-4 py-2 text-right">Comisión</th><th className="px-4 py-2 text-right">Retorno</th></tr></thead>
          <tbody className="divide-y divide-stone-100">{data.rows.map((r) => (
            <tr key={r.source}><td className="px-4 py-2 font-medium">{r.source}</td><td className="px-4 py-2 text-right">{r.leads}</td><td className="px-4 py-2 text-right">{r.apps}</td><td className="px-4 py-2 text-right">{r.closed}</td>
              <td className="px-4 py-2 text-right">{r.cost ? money(r.cost) : '—'}</td><td className="px-4 py-2 text-right">{r.cpl != null ? money(r.cpl) : '—'}</td><td className="px-4 py-2 text-right">{r.cpc != null ? money(r.cpc) : '—'}</td>
              <td className="px-4 py-2 text-right">{r.revenue ? money(r.revenue) : '—'}</td><td className={clsx('px-4 py-2 text-right font-semibold', r.roi != null && r.roi < 0 && 'text-red-600')}>{r.roi != null ? `${Math.round(r.roi * 100)}%` : '—'}</td></tr>))}</tbody></table></div>
      </Card>
      <Card className="p-5">
        <div className="mb-3 text-sm font-semibold">Registrar inversión del mes</div>
        <div className="grid gap-2 sm:grid-cols-[150px_1fr_130px_1fr_auto]">
          <Input type="month" value={n.month} onChange={(e) => setN({ ...n, month: e.target.value })} />
          <Select value={n.source} onChange={(e) => setN({ ...n, source: e.target.value })}>{data.sources.map((s) => <option key={s}>{s}</option>)}</Select>
          <Input type="number" placeholder="$ invertido" value={n.amount} onChange={(e) => setN({ ...n, amount: e.target.value })} />
          <Input placeholder="Nota (opcional)" value={n.notes} onChange={(e) => setN({ ...n, notes: e.target.value })} />
          <Button variant="primary" icon={<Plus className="size-4" />} onClick={async () => { try { await api.post('/api/marketing/costs', { ...n, amount: Number(n.amount) }); setN({ ...n, amount: '', notes: '' }); refetch(); toast('Guardado'); } catch (e: any) { toast(e.message, 'error'); } }}>Guardar</Button>
        </div>
        {data.costs.length > 0 && <ul className="mt-3 divide-y divide-stone-100 text-sm">{data.costs.map((c) => (
          <li key={c.id} className="flex items-center gap-3 py-2"><span className="w-20 text-stone-500">{c.month}</span><span className="flex-1">{c.source}{c.notes && <span className="text-xs text-stone-500"> · {c.notes}</span>}</span><span className="font-semibold">{money(c.amount)}</span>
            <button aria-label="Borrar" className="text-stone-400 hover:text-red-600" onClick={async () => { await api.del(`/api/marketing/costs/${c.id}`); refetch(); }}><Trash2 className="size-4" /></button></li>))}</ul>}
      </Card>
    </div>
  );
}

// ---------------- NPS ----------------
function Nps() {
  const { data } = useQuery({ queryKey: ['nps'], queryFn: () => api.get<{ rows: { id: number; loan_id: number; score?: number; comment?: string; sent_at?: string; answered_at?: string; first_name: string; last_name: string; number: string }[]; sent: number; answered: number; nps: number | null; promoters: number; detractors: number; passives: number }>('/api/nps') });
  if (!data) return <PageLoader />;
  return (
    <div className="space-y-4">
      <Note>Unos días después del cierre le enviamos al cliente una encuesta de 10 segundos. Si califica 9 o 10, le pedimos la reseña de Google y le damos su link de referidos. Si califica 6 o menos, te creamos una tarea urgente para llamarlo.</Note>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="NPS" value={data.nps ?? '—'} sub="de -100 a 100" tone="dark" icon={<Star className="size-5" />} />
        <Stat label="Respondieron" value={`${data.answered}/${data.sent}`} />
        <Stat label="Promotores (9–10)" value={data.promoters} />
        <Stat label="Detractores (0–6)" value={data.detractors} />
      </div>
      <Card>
        {data.rows.length ? <ul className="divide-y divide-stone-100">{data.rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <span className={clsx('grid size-10 place-items-center rounded-full text-sm font-bold', r.score == null ? 'bg-stone-100 text-stone-400' : r.score >= 9 ? 'bg-emerald-100 text-emerald-700' : r.score >= 7 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700')}>{r.score ?? '…'}</span>
            <div className="min-w-[220px] flex-1"><Link className="font-semibold hover:underline" to={`/loans/${r.loan_id}`}>{r.first_name} {r.last_name}</Link><div className="text-xs text-stone-500">{r.comment ? `“${r.comment}”` : r.score == null ? `Enviada ${fdate(r.sent_at)} · sin respuesta` : 'Sin comentario'}</div></div>
            <span className="text-xs text-stone-500">{fdate(r.answered_at || r.sent_at)}</span>
          </li>))}</ul> : <Empty icon={<Star className="size-6" />} title="Aún no hay encuestas" text="Se envían solas a los clientes que cierran." />}
      </Card>
    </div>
  );
}

// ---------------- assignment & alerts ----------------
type ProSettings = { settings: Record<string, string>; users: { id: number; name: string; role: string; takes_leads: number }[]; programs: { key: string; name: string }[] };
type Rule = { program: string | null; language: string | null; user_id: number | null };
function Assignment({ manager }: { manager: boolean }) {
  const { data, refetch } = useQuery({ queryKey: ['pro-settings'], queryFn: () => api.get<ProSettings>('/api/pro/settings') });
  const toast = useToast();
  const [rules, setRules] = useState<Rule[] | null>(null);
  if (!data) return <PageLoader />;
  const s = data.settings;
  const r: Rule[] = rules ?? (() => { try { return JSON.parse(s.assign_rules || '[]'); } catch { return []; } })();
  const save = async (patch: Record<string, any>, msg = 'Guardado') => { try { await api.put('/api/pro/settings', patch); toast(msg); refetch(); } catch (e: any) { toast(e.message, 'error'); } };
  const los = data.users.filter((u) => ['lo', 'admin'].includes(u.role));
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <PushCard />
      <AlarmCard manager={manager} />
      <Card className="p-5">
        <div className="mb-1 flex items-center gap-2 font-semibold"><Users2 className="size-4 text-gold-700" /> Reparto de leads nuevos</div>
        <p className="mb-3 text-sm text-stone-500">Quién recibe cada lead que entra por la web, embudos, WhatsApp, Facebook o Instagram. A esa persona le llega la notificación al instante.</p>
        <Field label="Modo"><Select disabled={!manager} value={s.assign_mode || 'first'} onChange={(e) => save({ assign_mode: e.target.value })}>
          <option value="first">Todo al Loan Officer principal</option><option value="single">Todo a una persona</option><option value="round">Por turnos entre el equipo</option></Select></Field>
        {s.assign_mode === 'single' && <Field className="mt-3" label="Persona"><Select disabled={!manager} value={s.assign_user || ''} onChange={(e) => save({ assign_user: e.target.value })}><option value="">Elegir…</option>{data.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>}
        {s.assign_mode === 'round' && <div className="mt-3 space-y-1 text-sm"><div className="text-[13px] font-medium text-stone-700">Entran en los turnos</div>{los.map((u) => (
          <label key={u.id} className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[#03002e]" disabled={!manager} checked={!!u.takes_leads} onChange={(e) => save({ takes_leads: [{ id: u.id, on: e.target.checked }] })} />{u.name}</label>))}</div>}
        <div className="mt-4 text-[13px] font-medium text-stone-700">Reglas especiales (se revisan primero)</div>
        <div className="mt-1 space-y-2">{r.map((x, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
            <Select value={x.program || ''} onChange={(e) => setRules(r.map((y, j) => (j === i ? { ...y, program: e.target.value || null } : y)))}><option value="">Cualquier programa</option>{data.programs.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}</Select>
            <Select value={x.language || ''} onChange={(e) => setRules(r.map((y, j) => (j === i ? { ...y, language: e.target.value || null } : y)))}><option value="">Cualquier idioma</option><option value="es">Español</option><option value="en">Inglés</option></Select>
            <Select value={x.user_id || ''} onChange={(e) => setRules(r.map((y, j) => (j === i ? { ...y, user_id: Number(e.target.value) || null } : y)))}><option value="">Asignar a…</option>{data.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>
            <button aria-label="Quitar" className="text-stone-400 hover:text-red-600" onClick={() => setRules(r.filter((_, j) => j !== i))}><Trash2 className="size-4" /></button>
          </div>))}</div>
        {manager && <div className="mt-2 flex gap-2"><Button size="sm" icon={<Plus className="size-4" />} onClick={() => setRules([...r, { program: null, language: null, user_id: null }])}>Regla</Button>
          {rules && <Button size="sm" variant="primary" onClick={() => { save({ assign_rules: r }); setRules(null); }}>Guardar reglas</Button>}</div>}
        <p className="mt-2 text-xs text-stone-500">Ejemplo: “DSCR → Ana” o “Inglés → Carlos”.</p>
      </Card>
      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2 font-semibold"><Star className="size-4 text-gold-700" /> Encuesta después del cierre</div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#03002e]" disabled={!manager} checked={s.nps_enabled === '1'} onChange={(e) => save({ nps_enabled: e.target.checked ? '1' : '0' })} />Enviar la encuesta automáticamente</label>
        <Field className="mt-3" label="Días después del cierre"><Input type="number" min={1} max={60} disabled={!manager} defaultValue={s.nps_delay_days || '7'} onBlur={(e) => save({ nps_delay_days: e.target.value })} /></Field>
      </Card>
      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2 font-semibold"><Megaphone className="size-4 text-gold-700" /> Recordatorios a Realtors y title</div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#03002e]" disabled={!manager} checked={s.partner_condition_reminders === '1'} onChange={(e) => save({ partner_condition_reminders: e.target.checked ? '1' : '0' })} />Enviarles por email lo que deben, cada 2 días</label>
        <p className="mt-2 text-xs text-stone-500">Solo condiciones marcadas como responsabilidad del Realtor o del title.</p>
      </Card>
    </div>
  );
}

type AlarmS = Record<'alert_appt_minutes' | 'alert_task_lead' | 'alert_lead_minutes' | 'alert_reply_hours' | 'alert_digest_hour' | 'alert_digest_email' | 'alert_afternoon' | 'alert_deal_stale_days' | 'alert_loan_stale_days' | 'alert_preapproval_days' | 'alert_off', string> & { groups?: { key: string; label: string; help: string }[] };
function AlarmCard({ manager }: { manager: boolean }) {
  const { data, refetch } = useQuery({ queryKey: ['alert-settings'], queryFn: () => api.get<AlarmS>('/api/alerts/settings') });
  const toast = useToast();
  if (!data) return <Card className="p-5"><PageLoader /></Card>;
  const save = async (patch: Partial<Record<Exclude<keyof AlarmS, 'groups'>, string>>) => { try { await api.put('/api/alerts/settings', patch); toast('Alarmas guardadas'); refetch(); } catch (e: any) { toast(e.message, 'error'); } };
  const txt = (k: Exclude<keyof AlarmS, 'groups'>, label: string, hint: string, type = 'text') => (
    <Field label={label}><Input type={type} disabled={!manager} defaultValue={data[k]} key={data[k]} onBlur={(e) => e.target.value !== data[k] && save({ [k]: e.target.value })} /><span className="mt-1 block text-[11px] text-stone-500">{hint}</span></Field>
  );
  return (
    <Card className="p-5 lg:row-span-2">
      <div className="mb-1 flex items-center gap-2 font-semibold"><Bell className="size-4 text-gold-700" /> Alarmas para no dejar nada suelto</div>
      <p className="mb-3 text-sm text-stone-500">Llegan como notificación al celular/computadora y aparecen en la 🔔 de arriba. Solo avisan a quien tiene la cita, la tarea o el cliente.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {txt('alert_appt_minutes', '📅 Citas: avisar antes (min)', 'Ej. 60,10 = una hora antes y 10 min antes')}
        {txt('alert_task_lead', '📞 Llamadas/tareas con hora (min antes)', 'Y otro aviso si pasa 1 h sin marcarla', 'number')}
        {txt('alert_lead_minutes', '🔥 Lead sin contactar (min)', 'Ej. 5,30,120. El último aviso también le llega al admin')}
        {txt('alert_reply_hours', '💬 Mensaje sin responder (horas)', 'Solo en horario de oficina', 'number')}
        {txt('alert_digest_hour', '☀️ Resumen del día (hora 0–23)', 'Citas, llamadas y pendientes de hoy', 'number')}
        {txt('alert_deal_stale_days', '🗂 Oportunidad quieta (días)', 'Avisa si un deal no se mueve', 'number')}
        {txt('alert_loan_stale_days', '🐢 Préstamo estancado (días)', 'Avisa si un préstamo no cambia de etapa', 'number')}
        {txt('alert_preapproval_days', '📄 Pre-aprobación por vencer (días)', 'Avisa desde este día; a los 90 días, vencida', 'number')}
      </div>
      {data.groups && (
        <div className="mt-4">
          <div className="mb-2 text-sm font-semibold text-ink-900">Activa o apaga cada tipo de alarma</div>
          <div className="divide-y divide-stone-100 rounded-xl border border-stone-200">
            {data.groups.map((g) => {
              const off = (data.alert_off || '').split(',').filter(Boolean);
              const on = !off.includes(g.key);
              return (
                <div key={g.key} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1"><div className="text-sm font-medium text-ink-900">{g.label}</div><div className="text-xs text-stone-500">{g.help}</div></div>
                  <Switch on={on} disabled={!manager} label={false} onChange={(v) => save({ alert_off: (v ? off.filter((k) => k !== g.key) : [...off, g.key]).join(',') })} />
                </div>
              );
            })}
          </div>
        </div>
      )}
      <div className="mt-3 space-y-2 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[#03002e]" disabled={!manager} checked={data.alert_digest_email === '1'} onChange={(e) => save({ alert_digest_email: e.target.checked ? '1' : '0' })} />Enviar también el resumen del día por email</label>
        <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[#03002e]" disabled={!manager} checked={data.alert_afternoon === '1'} onChange={(e) => save({ alert_afternoon: e.target.checked ? '1' : '0' })} />Recordatorio en la tarde de tareas sin cerrar</label>
      </div>
      <div className="mt-3 rounded-lg bg-stone-50 p-3 text-xs text-stone-600">También avisa: citas que ya pasaron y no se marcaron, tareas vencidas, documentos por vencer, fechas TRID y cierres en 3 días o menos. El horario de oficina se ajusta en <Link className="text-gold-800 underline" to="/settings/autoreplies">Respuestas automáticas</Link>.</div>
      {manager && <Button size="sm" className="mt-3" icon={<Play className="size-4" />} onClick={async () => { try { const r = await api.post<{ sent: number }>('/api/alerts/run', {}); toast(`Revisión hecha · ${r.sent} aviso(s) enviados`); } catch (e: any) { toast(e.message, 'error'); } }}>Revisar ahora</Button>}
    </Card>
  );
}

export function PushCard() {
  const [state, setState] = useState(pushState());
  const toast = useToast();
  const { data } = useQuery({ queryKey: ['push-key'], queryFn: () => api.get<{ key: string; devices: number }>('/api/push/key') });
  return (
    <Card className="p-5">
      <div className="mb-1 flex items-center gap-2 font-semibold"><Smartphone className="size-4 text-gold-700" /> App y notificaciones</div>
      <p className="mb-3 text-sm text-stone-500">Te avisamos al instante de leads nuevos, mensajes de clientes, clics en tus correos y fechas por vencer. {data ? `Equipos activos: ${data.devices}.` : ''}</p>
      {!pushSupported() ? <p className="text-sm text-amber-700">Este navegador no permite notificaciones. En iPhone: abre el CRM en Safari → Compartir → <strong>Agregar a inicio</strong>, ábrelo desde el ícono y vuelve aquí.</p>
        : state === 'denied' ? <p className="text-sm text-red-700">Bloqueaste las notificaciones para este sitio. Actívalas en los ajustes del navegador.</p>
        : <div className="flex flex-wrap gap-2">
          {state !== 'granted' && <Button variant="primary" icon={<Bell className="size-4" />} onClick={async () => { try { await enablePush(); setState(pushState()); toast('Notificaciones activadas en este equipo'); } catch (e: any) { toast(e.message, 'error'); } }}>Activar en este equipo</Button>}
          {state === 'granted' && <><Badge tone="green" dot>Activas en este equipo</Badge><Button size="sm" onClick={async () => { try { await enablePush(); await api.post('/api/push/test', {}); toast('Notificación de prueba enviada'); } catch (e: any) { toast(e.message, 'error'); } }}>Enviar prueba</Button></>}
        </div>}
      <div className="mt-3 rounded-lg bg-stone-50 p-3 text-xs text-stone-600"><strong>Instalar como app:</strong> en Android/Chrome toca ⋮ → “Instalar app”. En iPhone (Safari) toca Compartir → “Agregar a inicio”. En computadora, el ícono de instalar en la barra de direcciones.</div>
    </Card>
  );
}

