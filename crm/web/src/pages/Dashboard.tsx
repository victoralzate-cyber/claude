import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { Briefcase, TrendingUp, DollarSign, UserPlus, AlertTriangle, Lock, CalendarClock, Hourglass, Flame, CheckCircle2, Home, Target, Telescope } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useSession } from '../lib/session';
import { money, fdate, relTime, daysUntil } from '../lib/format';
import { Card, CardHeader, Stat, PageLoader, Empty, Tabs, useToast } from '../components/ui';
import { SpeedTile } from '../components/Insights';
import { PageHeader, StageBadge } from '../components/bits';
import { PendingLettersBanner } from './OfferLetters';
import { CallFirstCard } from '../components/Signals';
import { TrendChart, RankBars, GoalBar, fmtMoney, fmtInt } from '../components/charts';

const ALERT_ICON: Record<string, any> = { lock: Lock, closing: CalendarClock, stale: Hourglass, lead: Flame, appraisal: Home };

export default function Dashboard() {
  const { user } = useSession();
  const [scope, setScope] = useState<'all' | 'mine'>('all');
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isLoading } = useQuery({ queryKey: ['dashboard', scope], queryFn: () => api.get('/api/dashboard' + qs({ scope })) });
  if (isLoading || !data) return <PageLoader />;
  const k = data.kpis;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';

  async function done(id: number) {
    await api.patch(`/api/tasks/${id}`, { done: true });
    toast('Tarea completada');
    qc.invalidateQueries({ queryKey: ['dashboard'] }); qc.invalidateQueries({ queryKey: ['tasks'] });
  }

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader title={`${greet}, ${user!.name.split(' ')[0]}`}
        subtitle={new Date().toLocaleDateString('es-US', { weekday: 'long', day: 'numeric', month: 'long' })}
        actions={<Tabs value={scope} onChange={setScope} tabs={[{ key: 'all', label: 'Todo el equipo' }, { key: 'mine', label: 'Mis préstamos' }]} className="border-0" />} />
      <PendingLettersBanner />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <Stat tone="dark" label="Volumen en proceso" value={money(k.pipelineVolume, true)} sub={`${k.activeCount} préstamos activos`} icon={<Briefcase className="size-4" />} />
        <Stat label="Cerrados este mes" value={k.closedMonthCount} sub={money(k.closedMonthVolume)} icon={<CheckCircle2 className="size-4" />} />
        <Stat label="Fondeado en el año" value={money(k.closedYearVolume, true)} sub={`${k.closedYearCount} préstamos`} icon={<TrendingUp className="size-4" />} />
        <Stat label="Comisión estimada (año)" value={money(k.revenueYear, true)} sub="Según bps de cada préstamo" icon={<DollarSign className="size-4" />} />
        <Stat label="Leads (30 días)" value={k.leads30} sub={`${k.leadsOpen} por trabajar`} icon={<UserPlus className="size-4" />} />
        <SpeedTile />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><Target className="size-4 text-gold-600" />Meta del mes</span>}
            subtitle={new Date().toLocaleDateString('es-US', { month: 'long', year: 'numeric' })}
            action={(!data.goals.volume && !data.goals.units) ? <Link to="/settings" className="text-sm font-medium text-gold-700 hover:underline">Definir metas</Link> : undefined} />
          <div className="grid gap-5 px-5 pb-5 sm:grid-cols-2">
            <GoalBar label="Volumen fondeado" value={k.closedMonthVolume} goal={data.goals.volume} fmt={fmtMoney} />
            <GoalBar label="Préstamos cerrados" value={k.closedMonthCount} goal={data.goals.units} fmt={fmtInt} />
          </div>
          <div className="mx-5 mb-5 flex items-center justify-between rounded-lg bg-gold-50 px-4 py-3 text-sm">
            <span className="text-stone-600">Comisión estimada del mes</span><span className="font-display text-lg font-bold text-ink-950 tabular">{money(k.revenueMonth)}</span>
          </div>
        </Card>
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><Telescope className="size-4 text-gold-600" />Pronóstico de cierres</span>} subtitle="Préstamos activos con fecha de cierre en los próximos días" />
          <div className="grid grid-cols-3 divide-x divide-stone-100 px-2">
            {data.forecast.map((f: any) => (
              <div key={f.days} className="px-3 pb-4">
                <div className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{f.days} días</div>
                <div className="mt-1 font-display text-2xl font-bold text-ink-950 tabular">{money(f.volume, true)}</div>
                <div className="mt-0.5 text-xs text-stone-500">{f.count} préstamos · {money(f.revenue, true)} comisión</div>
              </div>
            ))}
          </div>
          <div className="mx-5 mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-brand-navy px-4 py-3 text-sm text-white">
            <span className="text-indigo-100/80">Pipeline ponderado <span className="text-indigo-100/50">(volumen × probabilidad de cierre por etapa)</span></span>
            <span className="font-display text-lg font-bold text-brand-gold tabular">{money(data.weighted.volume, true)} · {money(data.weighted.revenue, true)}</span>
          </div>
        </Card>
      </div>

      <div className="mt-6"><CallFirstCard /></div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader title="Requiere tu atención" subtitle="Locks por vencer, cierres próximos, leads sin contactar y préstamos estancados" />
          <div className="max-h-[420px] divide-y divide-stone-100 overflow-y-auto px-2 pb-2 scrollbar-thin">
            {data.alerts.length === 0 ? <Empty icon={<CheckCircle2 className="size-5" />} title="Todo en orden" text="No hay alertas pendientes." /> :
              data.alerts.map((a: any, i: number) => {
                const Icon = ALERT_ICON[a.type] || AlertTriangle;
                return (
                  <Link key={i} to={`/loans/${a.loan_id}`} className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-stone-50">
                    <span className={clsx('rounded-lg p-2', a.level === 'high' ? 'bg-red-50 text-red-600' : a.level === 'medium' ? 'bg-amber-50 text-amber-700' : 'bg-sky-50 text-sky-700')}><Icon className="size-4" /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{a.who}</span><span className="block truncate text-[13px] text-stone-500">{a.text}</span></span>
                  </Link>
                );
              })}
          </div>
        </Card>
        <Card>
          <CardHeader title="Tareas de hoy" subtitle="Vencidas y para hoy" action={<Link to="/tasks" className="text-sm font-medium text-gold-700 hover:underline">Ver todas</Link>} />
          <div className="max-h-[420px] overflow-y-auto px-2 pb-2 scrollbar-thin">
            {data.tasks.length === 0 ? <Empty icon={<CheckCircle2 className="size-5" />} title="Sin tareas pendientes para hoy" /> :
              data.tasks.map((t: any) => {
                const d = daysUntil(t.due_date);
                return (
                  <div key={t.id} className="flex items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-stone-50">
                    <input type="checkbox" className="mt-1 size-4 accent-gold-500" onChange={() => done(t.id)} aria-label="Completar" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{t.title}</div>
                      <div className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-stone-500">
                        {t.loan_id && <Link to={`/loans/${t.loan_id}`} className="hover:text-gold-700 hover:underline">{t.borrower}</Link>}
                        <span className={clsx(d !== null && d < 0 && 'font-semibold text-red-600')}>{d === 0 ? 'Hoy' : d !== null && d < 0 ? `Vencida hace ${-d}d` : fdate(t.due_date)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Pipeline por etapa" subtitle="Cantidad y volumen de préstamos activos" />
          <div className="space-y-2.5 px-5 pb-5">
            {data.byStage.map((s: any) => {
              const max = Math.max(...data.byStage.map((x: any) => x.volume), 1);
              return (
                <Link to="/pipeline" key={s.key} className="group grid grid-cols-[140px_1fr_90px] items-center gap-3 text-sm">
                  <span className="truncate text-stone-600 group-hover:text-ink-900">{s.name}</span>
                  <span className="h-6 overflow-hidden rounded-md bg-stone-100">
                    <span className="flex h-full items-center rounded-md bg-brand-gold px-2 text-xs font-semibold text-ink-950" style={{ width: `${Math.max(s.volume / max * 100, s.count ? 8 : 0)}%` }}>{s.count || ''}</span>
                  </span>
                  <span className="text-right font-medium tabular">{money(s.volume, true)}</span>
                </Link>
              );
            })}
          </div>
        </Card>
        <Card>
          <CardHeader title="Producción" subtitle="Últimos 12 meses · el mes actual en azul" />
          <TrendChart height={260} data={data.months} metrics={[{ key: 'volume', label: 'Volumen', fmt: fmtMoney }, { key: 'count', label: 'Préstamos', fmt: fmtInt }, { key: 'revenue', label: 'Comisión', fmt: fmtMoney }]} />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Mezcla de programas" subtitle="Volumen activo en proceso, por programa" />
          <RankBars rows={data.programMix} value={(r) => r.volume} label={(r) => r.key} extra={(r) => `${r.count} · ${money(r.volume, true)}`} empty="Sin préstamos en proceso" />
        </Card>
        <Card>
          <CardHeader title="De dónde vienen tus leads" subtitle="Últimos 90 días · leads y cerrados por fuente" action={<Link to="/reports" className="text-sm font-medium text-gold-700 hover:underline">Ver reportes</Link>} />
          <RankBars rows={data.src90} value={(r) => r.leads} label={(r) => r.key} extra={(r) => `${r.leads} leads · ${r.closed} cerrados`} empty="Sin leads en 90 días" />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Próximos cierres" />
          <div className="px-2 pb-2">
            {data.upcoming.length === 0 ? <Empty title="Sin cierres programados" /> : data.upcoming.map((l: any) => {
              const d = daysUntil(l.closing_date);
              return (
                <Link key={l.id} to={`/loans/${l.id}`} className="flex items-center gap-4 rounded-lg px-3 py-2.5 hover:bg-stone-50">
                  <div className="w-14 shrink-0 rounded-lg bg-ink-950 py-1.5 text-center text-white">
                    <div className="text-[10px] uppercase text-gold-300">{fdate(l.closing_date, { month: 'short' })}</div>
                    <div className="font-display text-lg leading-none font-bold">{fdate(l.closing_date, { day: 'numeric' })}</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{l.first_name} {l.last_name}</div>
                    <div className="truncate text-xs text-stone-500">{l.property_address || 'Sin dirección'} · {money(l.amount)}</div>
                  </div>
                  <div className="text-right"><StageBadge stage={l.stage} /><div className="mt-1 text-xs text-stone-500">{d === 0 ? 'Hoy' : `en ${d} días`}</div></div>
                </Link>
              );
            })}
          </div>
        </Card>
        <Card>
          <CardHeader title="Actividad reciente" />
          <div className="max-h-[360px] overflow-y-auto px-5 pb-4 scrollbar-thin">
            <ol className="relative border-l border-stone-200 pl-5">
              {data.recent.map((a: any) => (
                <li key={a.id} className="mb-4 last:mb-0">
                  <span className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full border-2 border-white bg-gold-500" />
                  <div className="text-sm"><Link to={`/loans/${a.loan_id}`} className="font-semibold hover:underline">{a.borrower || 'Sistema'}</Link> <span className="text-stone-600">· {a.body?.split('\n')[0]}</span></div>
                  <div className="text-xs text-stone-400">{a.user_name || a.actor || 'Sistema'} · {relTime(a.created_at)}</div>
                </li>
              ))}
            </ol>
          </div>
        </Card>
      </div>
    </div>
  );
}
