import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useMeta, useSession } from '../lib/session';
import { fmtTime, fdate, relTime, daysUntil, todayStr } from '../lib/format';
import { Button, Card, Empty, Input, PageLoader, Select, Tabs, Badge, useToast } from '../components/ui';
import { PageHeader } from '../components/bits';
import type { Task } from '../lib/types';

export default function Tasks() {
  const meta = useMeta();
  const { user } = useSession();
  const qc = useQueryClient();
  const toast = useToast();
  const [scope, setScope] = useState<'mine' | 'all'>('mine');
  const [status, setStatus] = useState<'open' | 'done'>('open');
  const [t, setT] = useState({ title: '', due_date: todayStr(), due_time: '', kind: 'todo', assigned_to: user!.id, priority: 'normal' });
  const { data, isLoading } = useQuery<Task[]>({ queryKey: ['tasks', scope, status], queryFn: () => api.get('/api/tasks' + qs({ scope, status })) });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['tasks'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); };
  async function add() { if (!t.title.trim()) return; await api.post('/api/tasks', t); setT({ ...t, title: '', due_time: '' }); toast('Tarea creada'); refresh(); }
  async function toggle(x: Task) { await api.patch(`/api/tasks/${x.id}`, { done: !x.done_at }); refresh(); }
  const today = todayStr();
  const groups: [string, Task[]][] = status === 'done' ? [['Completadas', data || []]] : [
    ['Vencidas', (data || []).filter((x) => x.due_date && x.due_date < today)],
    ['Hoy', (data || []).filter((x) => x.due_date === today)],
    ['Próximas', (data || []).filter((x) => x.due_date && x.due_date > today)],
    ['Sin fecha', (data || []).filter((x) => !x.due_date)],
  ];
  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader title="Tareas" actions={<Tabs className="border-0" value={scope} onChange={setScope} tabs={[{ key: 'mine', label: 'Mías' }, { key: 'all', label: 'Equipo' }]} />} />
      <Card className="mb-4 p-4">
        <div className="flex flex-wrap gap-2">
          <Input className="min-w-[220px] flex-1" placeholder="Nueva tarea general (llamar, seguimiento, marketing…)" value={t.title} onChange={(e) => setT({ ...t, title: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <Select className="w-36" value={t.kind} onChange={(e) => setT({ ...t, kind: e.target.value })} aria-label="Tipo"><option value="todo">✅ Tarea</option><option value="call">📞 Llamada</option></Select>
          <Input type="date" className="w-40" value={t.due_date} onChange={(e) => setT({ ...t, due_date: e.target.value })} />
          <Input type="time" className="w-32" value={t.due_time} onChange={(e) => setT({ ...t, due_time: e.target.value })} aria-label="Hora (alarma)" title="Hora: te llega una alarma antes" />
          <Select className="w-44" value={t.assigned_to} onChange={(e) => setT({ ...t, assigned_to: Number(e.target.value) })}>{meta?.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>
          <Button variant="primary" icon={<Plus className="size-4" />} onClick={add}>Agregar</Button>
        </div>
      </Card>
      <Tabs className="mb-4" value={status} onChange={setStatus} tabs={[{ key: 'open', label: 'Pendientes' }, { key: 'done', label: 'Completadas' }]} />
      {isLoading ? <PageLoader /> : !data?.length ? <Card><Empty icon={<CheckCircle2 className="size-5" />} title={status === 'open' ? '¡Todo al día!' : 'Nada completado todavía'} /></Card> : (
        <div className="space-y-6">
          {groups.filter(([, xs]) => xs.length).map(([title, xs]) => (
            <div key={title}>
              <h3 className={clsx('mb-2 text-sm font-bold', title === 'Vencidas' ? 'text-red-700' : 'text-stone-600')}>{title} <span className="font-normal text-stone-400">· {xs.length}</span></h3>
              <Card><ul className="divide-y divide-stone-100">
                {xs.map((x) => {
                  const d = daysUntil(x.due_date);
                  return (
                    <li key={x.id} className="flex items-center gap-3 px-4 py-3">
                      <input type="checkbox" checked={!!x.done_at} onChange={() => toggle(x)} className="size-4 accent-gold-500" aria-label="Completar" />
                      <div className="min-w-0 flex-1">
                        <div className={clsx('text-sm font-medium', x.done_at && 'text-stone-400 line-through')}>{x.kind === 'call' && '📞 '}{x.title}{x.due_time && <span className="ml-2 rounded bg-sky-50 px-1.5 py-0.5 text-[11px] font-semibold text-sky-800 tabular">⏰ {fmtTime(x.due_time)}</span>}</div>
                        <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-stone-500">
                          {x.loan_id && <Link to={`/loans/${x.loan_id}`} className="font-medium text-gold-700 hover:underline">{x.borrower} · {x.number}</Link>}
                          {x.deal_id && <Link to={`/pipeline?p=${x.pipeline_id}&deal=${x.deal_id}`} className="font-medium text-gold-700 hover:underline">🗂 {x.deal_title}</Link>}
                          {scope === 'all' && x.assignee && <span>{x.assignee}</span>}
                          {x.automated ? <span>⚡ Automática</span> : null}
                        </div>
                      </div>
                      {x.priority === 'high' && <Badge tone="red">Alta</Badge>}
                      <span className={clsx('text-xs whitespace-nowrap tabular', !x.done_at && d !== null && d < 0 ? 'font-semibold text-red-600' : 'text-stone-500')}>
                        {x.done_at ? relTime(x.done_at) : d === null ? '' : d === 0 ? 'Hoy' : d < 0 ? `hace ${-d}d` : fdate(x.due_date, { day: 'numeric', month: 'short' })}
                      </span>
                      <button className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-red-600" onClick={async () => { await api.del(`/api/tasks/${x.id}`); refresh(); }} aria-label="Eliminar"><Trash2 className="size-4" /></button>
                    </li>
                  );
                })}
              </ul></Card>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
