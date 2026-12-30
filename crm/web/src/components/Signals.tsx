// "Llamar primero" (lead heat), Realtor ranking, income and assets read from documents, and the system monitor.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { AlertTriangle, BellRing, CheckCircle2, FileWarning, Flame, Handshake, Phone, Send, Sparkles, Trophy } from 'lucide-react';
import { api } from '../lib/api';
import { money, formatPhone, relTime } from '../lib/format';
import { Badge, Button, Card, CardHeader, Empty, Field, Input, PageLoader, Stat, Switch, useToast } from './ui';
import { StageBadge } from './bits';

// ---------------------------------------------------------------- heat
export const heatTone = (n?: number | null) => (n == null ? 'gray' : n >= 50 ? 'red' : n >= 30 ? 'amber' : 'gray') as 'red' | 'amber' | 'gray';
export function HeatBadge({ value }: { value?: number | null }) {
  if (value == null) return null;
  return <Badge tone={heatTone(value)}>{value >= 50 ? '🔥 ' : ''}Interés {value}/100</Badge>;
}

type CallRow = { id: number; number: string; stage: string; heat: number; heat_reasons: string[]; first_name: string; last_name: string; phone: string | null; opt_out: number; last_touch: string | null; done_today: boolean; label: string };
export function CallFirstCard() {
  const { data } = useQuery<{ leads: CallRow[]; total: number; hot: number }>({ queryKey: ['call-first'], queryFn: () => api.get('/api/call-first?limit=8'), refetchInterval: 5 * 60e3 });
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><Flame className="size-4 text-red-500" />Llamar primero</span>}
        subtitle={data ? `${data.hot} lead(s) calientes de ${data.total} abiertos · ordenados por interés real` : 'Calculando…'} />
      {!data ? <PageLoader /> : !data.leads.length ? <Empty icon={<CheckCircle2 className="size-5" />} title="No hay leads abiertos" text="Cuando entren leads nuevos aparecerán aquí ordenados por interés." /> : (
        <ol className="divide-y divide-stone-100 border-t border-stone-100">
          {data.leads.map((r, i) => (
            <li key={r.id} className={clsx('flex items-start gap-3 px-5 py-3', r.done_today && 'opacity-55')}>
              <span className={clsx('mt-0.5 grid size-9 shrink-0 place-items-center rounded-full text-sm font-extrabold tabular', r.heat >= 50 ? 'bg-red-50 text-red-700' : r.heat >= 30 ? 'bg-amber-50 text-amber-800' : 'bg-stone-100 text-stone-600')} title="Interés de 1 a 100">{r.heat}</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/loans/${r.id}`} className="font-semibold hover:underline">{i + 1}. {r.first_name} {r.last_name}</Link>
                  <StageBadge stage={r.stage} />
                  {r.done_today && <Badge tone="green">Contactado hoy</Badge>}
                </div>
                <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-stone-600">{r.heat_reasons.slice(0, 3).map((x) => <li key={x} className={clsx(/No ha|Sin señales|STOP/.test(x) && 'text-amber-700')}>• {x}</li>)}</ul>
                {r.last_touch && <p className="mt-0.5 text-[11px] text-stone-400">Último contacto tuyo {relTime(r.last_touch)}</p>}
              </div>
              {r.phone && <a href={`tel:${r.phone}`} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-ink-950 px-3 py-2 text-xs font-bold text-white hover:bg-ink-900" title={formatPhone(r.phone)}><Phone className="size-3.5" />Llamar</a>}
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- Realtor ranking
type RankRow = { id: number; rank: number; name: string; company: string | null; phone: string | null; referred: number; referred_12m: number; closed: number; closed_12m: number; volume: number; volume_12m: number; active: number; conversion: number; days_quiet: number | null; status: 'top' | 'active' | 'quiet' | 'new'; points: number };
type Ranking = { realtors: RankRow[]; nudge_days: number; nudge: boolean; totals: { realtors: number; referred_12m: number; closed_12m: number; volume_12m: number; quiet: number } };
const STATUS: Record<RankRow['status'], [string, 'gold' | 'green' | 'amber' | 'gray']> = { top: ['Top', 'gold'], active: ['Activo', 'green'], quiet: ['Sin referir', 'amber'], new: ['Sin referidos aún', 'gray'] };

export function RealtorRanking({ canManage }: { canManage: boolean }) {
  const { data, refetch } = useQuery<Ranking>({ queryKey: ['realtor-ranking'], queryFn: () => api.get('/api/realtors/ranking') });
  const toast = useToast();
  const [days, setDays] = useState(45);
  const [filter, setFilter] = useState<'all' | 'quiet'>('all');
  useEffect(() => { if (data) setDays(data.nudge_days); }, [data]);
  if (!data) return <PageLoader />;
  const t = data.totals;
  const list = data.realtors.filter((r) => filter === 'all' || r.status === 'quiet');
  async function saveCfg(on = data!.nudge) {
    try { await api.put('/api/realtors/ranking/settings', { days, on }); toast('Guardado'); refetch(); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function nudge() {
    try { const r = await api.post<{ created: number }>('/api/realtors/ranking/nudge'); toast(r.created ? `${r.created} tarea(s) creadas para llamar` : 'No hay Realtors nuevos para recordar'); refetch(); } catch (e: any) { toast(e.message, 'error'); }
  }
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat tone="dark" label="Referidos (12 meses)" value={t.referred_12m} sub={`${t.realtors} Realtors`} icon={<Handshake className="size-4" />} />
        <Stat label="Cerrados (12 meses)" value={t.closed_12m} icon={<CheckCircle2 className="size-4" />} />
        <Stat label="Volumen cerrado (12 meses)" value={money(t.volume_12m, true)} icon={<Trophy className="size-4" />} />
        <Stat label="Sin referirte" value={t.quiet} sub={`Más de ${data.nudge_days} días`} icon={<BellRing className="size-4" />} />
      </div>
      <Card>
        <CardHeader title="Ranking de Realtors" subtitle="Puntos: cierres del último año, referidos recientes, volumen y préstamos activos."
          action={<div className="flex gap-1">{(['all', 'quiet'] as const).map((k) => <button key={k} onClick={() => setFilter(k)} className={clsx('rounded-md px-2.5 py-1 text-xs font-semibold', filter === k ? 'bg-ink-950 text-white' : 'text-stone-500 hover:bg-stone-100')}>{k === 'all' ? 'Todos' : `Sin referir (${t.quiet})`}</button>)}</div>} />
        {!list.length ? <Empty icon={<Handshake className="size-5" />} title={filter === 'quiet' ? 'Todos tus Realtors te refieren a tiempo' : 'Aún no tienes Realtors'} /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead><tr className="border-y border-stone-100 bg-stone-50 text-left text-xs text-stone-500">
                <th className="px-4 py-2 font-semibold">#</th><th className="px-2 py-2 font-semibold">Realtor</th><th className="px-2 py-2 text-right font-semibold">Referidos</th><th className="px-2 py-2 text-right font-semibold">Cerrados</th>
                <th className="px-2 py-2 text-right font-semibold">Conversión</th><th className="px-2 py-2 text-right font-semibold">Volumen</th><th className="px-2 py-2 font-semibold">Último referido</th><th className="px-4 py-2 font-semibold">Estado</th>
              </tr></thead>
              <tbody className="divide-y divide-stone-100">
                {list.map((r) => (
                  <tr key={r.id} className="hover:bg-stone-50">
                    <td className="px-4 py-2.5 font-bold tabular text-stone-500">{r.rank <= 3 && r.points > 0 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</td>
                    <td className="px-2 py-2.5"><Link to={`/partners/${r.id}`} className="font-semibold hover:underline">{r.name}</Link>{r.company && <div className="text-xs text-stone-500">{r.company}</div>}</td>
                    <td className="px-2 py-2.5 text-right tabular">{r.referred}<div className="text-[11px] text-stone-400">{r.referred_12m} este año</div></td>
                    <td className="px-2 py-2.5 text-right tabular">{r.closed}</td>
                    <td className="px-2 py-2.5 text-right tabular">{r.referred ? `${r.conversion}%` : '—'}</td>
                    <td className="px-2 py-2.5 text-right font-semibold tabular">{money(r.volume, true)}</td>
                    <td className="px-2 py-2.5 text-stone-600">{r.days_quiet == null ? '—' : r.days_quiet === 0 ? 'Hoy' : `Hace ${r.days_quiet} días`}</td>
                    <td className="px-4 py-2.5"><Badge tone={STATUS[r.status][1]}>{STATUS[r.status][0]}</Badge>{r.status === 'quiet' && r.phone && <a href={`tel:${r.phone}`} className="ml-2 text-xs font-semibold text-gold-700 hover:underline">Llamar</a>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {canManage && (
        <Card>
          <CardHeader title="Aviso de Realtors inactivos" subtitle="Cada mañana el CRM crea una tarea para llamar a quien te refería y dejó de hacerlo (máximo una vez al mes por Realtor)." />
          <div className="flex flex-wrap items-end gap-4 px-5 pb-5">
            <div className="flex items-center gap-3 pb-2"><Switch on={data.nudge} onChange={(v) => saveCfg(v)} label={false} /><span className="text-sm">{data.nudge ? 'Activo' : 'Apagado'}</span></div>
            <Field label="Avisar después de (días sin referir)"><Input type="number" min={14} max={365} value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-32" /></Field>
            <Button onClick={() => saveCfg()}>Guardar</Button>
            <Button variant="ghost" icon={<Send className="size-4" />} onClick={nudge}>Crear tareas ahora</Button>
          </div>
        </Card>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- income and assets from the documents
type DocData = {
  income: { total: number; lines: { file_id: number; file: string; person: string; source: string; label: string; monthly: number; method: string; period: string; confidence: string }[] };
  assets: { total: number; large_deposits: number; lines: { file_id: number; file: string; account: string; balance: number; period: string }[] };
  missing_pages: { file_id: number; file: string; label: string; pages: string[] }[]; flags: string[]; analyzed: number;
  current: { monthly_income: number | null; liquid_assets: number | null };
};
export function DocDataCard({ loanId, onChange }: { loanId: number; onChange: () => void }) {
  const { data, refetch } = useQuery<DocData>({ queryKey: ['doc-data', loanId], queryFn: () => api.get(`/api/loans/${loanId}/doc-data`) });
  const toast = useToast();
  const qc = useQueryClient();
  if (!data || !data.analyzed) return null;
  const diff = (a: number, b: number | null) => a > 0 && (b == null || Math.abs(a - b) >= 1);
  const canInc = diff(data.income.total, data.current.monthly_income), canAst = diff(data.assets.total, data.current.liquid_assets);
  async function apply(fields: string[]) {
    try { await api.post(`/api/loans/${loanId}/doc-data/apply`, { fields }); toast('Datos aplicados al préstamo'); refetch(); onChange(); qc.invalidateQueries({ queryKey: ['loan', loanId] }); } catch (e: any) { toast(e.message, 'error'); }
  }
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><Sparkles className="size-4 text-gold-600" />Datos de los documentos</span>} subtitle={`${data.analyzed} documento(s) leídos con IA`} />
      <div className="space-y-3 px-5 pb-5 text-sm">
        {data.missing_pages.map((m) => (
          <div key={m.file_id} className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-amber-900"><FileWarning className="mt-0.5 size-4 shrink-0" /><span><b>{m.file}</b>: falta {m.pages.join(', ')}</span></div>
        ))}
        <div className="rounded-lg bg-stone-50 p-3">
          <div className="flex items-baseline justify-between"><span className="text-xs font-semibold text-stone-500 uppercase">Ingreso mensual</span><span className="font-display text-lg font-bold tabular">{data.income.total ? money(data.income.total) : '—'}</span></div>
          {data.income.lines.map((x) => <p key={x.file_id} className="text-xs text-stone-600">{x.source}{x.person ? ` · ${x.person}` : ''}: {money(x.monthly)} <span className="text-stone-400">({x.label})</span></p>)}
          {data.current.monthly_income != null && <p className="mt-1 text-[11px] text-stone-400">En el préstamo: {money(data.current.monthly_income)}</p>}
        </div>
        <div className="rounded-lg bg-stone-50 p-3">
          <div className="flex items-baseline justify-between"><span className="text-xs font-semibold text-stone-500 uppercase">Activos líquidos</span><span className="font-display text-lg font-bold tabular">{data.assets.total ? money(data.assets.total) : '—'}</span></div>
          {data.assets.lines.map((x) => <p key={x.file_id + x.account} className="text-xs text-stone-600">{x.account}: {money(x.balance)} {x.period && <span className="text-stone-400">({x.period})</span>}</p>)}
          {data.assets.large_deposits > 0 && <p className="mt-1 flex items-center gap-1 text-[11px] text-amber-700"><AlertTriangle className="size-3" />{data.assets.large_deposits} depósito(s) grande(s) que documentar</p>}
          {data.current.liquid_assets != null && <p className="mt-1 text-[11px] text-stone-400">En el préstamo: {money(data.current.liquid_assets)}</p>}
        </div>
        {data.flags.map((f) => <p key={f} className="text-xs text-amber-800">• {f}</p>)}
        {(canInc || canAst) && <Button size="sm" variant="gold" className="w-full" icon={<CheckCircle2 className="size-4" />} onClick={() => apply([canInc && 'monthly_income', canAst && 'liquid_assets'].filter(Boolean) as string[])}>Usar estos datos en el préstamo</Button>}
        <p className="text-[11px] text-stone-400">Ayuda generada por IA. Verifica los números antes de calificar al cliente.</p>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- monitor
type MonitorInfo = { enabled: boolean; email: string; phone: string; last: string | null; ping: { configured: boolean; last: string | null; error: string | null }; health_url: string; events: { id: number; state: string; label: string; detail: string; sent_via: string; at: string }[] };
export function MonitorCard() {
  const { data, refetch } = useQuery<MonitorInfo>({ queryKey: ['monitor'], queryFn: () => api.get('/api/monitor') });
  const toast = useToast();
  const [f, setF] = useState({ enabled: true, email: '', phone: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setF({ enabled: data.enabled, email: data.email, phone: data.phone }); }, [data]);
  if (!data) return <PageLoader />;
  async function save(next = f) {
    try { await api.put('/api/monitor', next); toast('Alertas guardadas'); refetch(); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function test() {
    setBusy(true);
    try { await api.put('/api/monitor', f); const r = await api.post<{ sent: string[] }>('/api/monitor/test'); toast(r.sent.length ? `Prueba enviada por ${r.sent.join(' y ')}` : 'No se pudo enviar: revisa que el email (SMTP) o SMS/WhatsApp (Twilio) estén configurados', r.sent.length ? 'success' : 'error'); refetch(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><BellRing className="size-4 text-gold-600" />Alertas automáticas</span>}
        subtitle="Cada 5 minutos el CRM se revisa solo. Si algo importante falla (disco, base de datos, respaldo, email, SMS, WhatsApp, automatizaciones), te avisa; y otra vez cuando se arregla."
        action={<Switch on={f.enabled} onChange={(v) => { const n = { ...f, enabled: v }; setF(n); save(n); }} />} />
      <div className="space-y-4 px-5 pb-5 text-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email para alertas"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Celular para alertas (WhatsApp o SMS)" hint="Con código de área. Los admins también reciben notificación en la app."><Input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+1 407 555 0100" /></Field>
        </div>
        <div className="flex gap-2"><Button variant="primary" onClick={() => save()}>Guardar</Button><Button loading={busy} onClick={test}>Enviar prueba</Button></div>
        <div className="rounded-lg bg-stone-50 p-3">
          <p className="font-semibold">Si el servidor completo se apaga</p>
          {data.ping.configured
            ? <p className="text-stone-600">✅ Conectado a tu monitor externo. Último aviso de vida {data.ping.last ? relTime(data.ping.last) : 'pendiente'}.{data.ping.error && <span className="text-amber-700"> Último error: {data.ping.error}</span>}</p>
            : <p className="text-stone-600">Las alertas de arriba no pueden salir si el servidor está apagado. Para cubrir eso, crea un chequeo gratis en Healthchecks.io (o Better Stack) y pega su enlace de "ping" en Easypanel → tvl-crm → Entorno como <code className="rounded bg-white px-1">MONITOR_PING_URL</code>. Si el CRM deja de avisar que está vivo, ese servicio te escribe. También puedes vigilar esta dirección: <code className="rounded bg-white px-1 break-all">{data.health_url}</code></p>}
        </div>
        {data.events.length > 0 && (
          <div><p className="mb-1 text-xs font-semibold text-stone-500 uppercase">Historial</p>
            <ul className="divide-y divide-stone-100 rounded-lg ring-1 ring-stone-100">{data.events.slice(0, 8).map((e) => (
              <li key={e.id} className="flex items-start gap-2 px-3 py-2"><span>{e.state === 'error' ? '🚨' : '✅'}</span><span className="min-w-0 flex-1"><b>{e.label}</b> <span className="text-stone-500">{e.detail}</span></span><span className="shrink-0 text-xs text-stone-400">{relTime(e.at)}{e.sent_via ? ` · ${e.sent_via}` : ''}</span></li>
            ))}</ul></div>
        )}
      </div>
    </Card>
  );
}
