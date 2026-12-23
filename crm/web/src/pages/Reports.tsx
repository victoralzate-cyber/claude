import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { Printer, Download } from 'lucide-react';
import { useMeta } from '../lib/session';
import { TrendChart, RankBars, ShareBar, PrintLetterhead, BRAND, fmtMoney, fmtInt } from '../components/charts';
import { api, qs } from '../lib/api';
import { money } from '../lib/format';
import { Button, Card, CardHeader, Field, Input, PageLoader, Stat, Empty } from '../components/ui';
import { PageHeader } from '../components/bits';
import { SpeedReport } from '../components/Insights';

const PRESETS: [string, () => [string, string]][] = [
  ['Este mes', () => { const d = new Date(); return [`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`, local(d)]; }],
  ['Últimos 90 días', () => { const d = new Date(); const f = new Date(); f.setDate(f.getDate() - 90); return [local(f), local(d)]; }],
  ['Este año', () => { const d = new Date(); return [`${d.getFullYear()}-01-01`, local(d)]; }],
  ['Últimos 12 meses', () => { const d = new Date(); const f = new Date(); f.setFullYear(f.getFullYear() - 1); return [local(f), local(d)]; }],
];
function local(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

export default function Reports() {
  const [[from, to], setRange] = useState<[string, string]>(PRESETS[2][1]());
  const { data, isLoading } = useQuery({ queryKey: ['reports', from, to], queryFn: () => api.get('/api/reports' + qs({ from, to })) });
  const meta = useMeta();
  const st = meta?.settings || {};
  const range = `${new Date(from + 'T12:00').toLocaleDateString('es-US', { day: 'numeric', month: 'short', year: 'numeric' })} – ${new Date(to + 'T12:00').toLocaleDateString('es-US', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  return (
    <div className="mx-auto max-w-[1400px]">
      <PrintLetterhead title="Reporte de producción" subtitle={range} company={{ name: st.company_name, nmls: st.company_nmls, phone: st.company_phone, email: st.company_email, website: st.company_website }} />
      <div className="no-print">
        <PageHeader title="Reportes" subtitle={`Qué fuentes, programas y aliados generan tu negocio · ${range}`} actions={<>
          <a href="/api/export/loans.csv"><Button icon={<Download className="size-4" />}>Exportar Excel (CSV)</Button></a>
          <Button variant="primary" icon={<Printer className="size-4" />} onClick={() => window.print()}>Descargar PDF con logo</Button></>} />
      </div>
      <Card className="no-print mb-6 flex flex-wrap items-end gap-3 p-4">
        {PRESETS.map(([label, fn]) => <Button key={label} size="sm" variant="subtle" onClick={() => setRange(fn())}>{label}</Button>)}
        <div className="flex-1" />
        <Field label="Desde"><Input type="date" value={from} onChange={(e) => setRange([e.target.value, to])} /></Field>
        <Field label="Hasta"><Input type="date" value={to} onChange={(e) => setRange([from, e.target.value])} /></Field>
      </Card>
      {isLoading || !data ? <PageLoader /> : (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-5">
            <Stat tone="dark" label="Volumen fondeado" value={money(data.totals.volume, true)} sub={`${data.totals.closed} préstamos cerrados`} />
            <Stat label="Comisión estimada" value={money(data.totals.revenue, true)} sub="Según bps de cada préstamo" />
            <Stat label="Préstamo promedio" value={money(data.totals.avgLoan, true)} />
            <Stat label="Leads nuevos" value={data.totals.leads} sub={`${data.totals.apps} llegaron a aplicación`} />
            <Stat label="Lead → Aplicación" value={data.totals.leadToApp != null ? data.totals.leadToApp + '%' : '—'} />
            <Stat label="Pull-through" value={data.totals.pullThrough != null ? data.totals.pullThrough + '%' : '—'} sub="Cerrados ÷ (cerrados + perdidos)" />
            <Stat label="Días lead → cierre" value={data.totals.avgCycle ?? '—'} sub="Promedio del ciclo" />
            <Stat label="Tasa promedio" value={data.totals.avgRate ? data.totals.avgRate.toFixed(3) + '%' : '—'} />
            <Stat label="Crédito promedio" value={data.totals.avgCredit ? Math.round(data.totals.avgCredit) : '—'} sub="FICO de préstamos cerrados" />
            <Stat label="Perdidos" value={data.totals.lost} />
          </div>

          <Card className="mt-6 print-avoid">
            <CardHeader title="Producción mes a mes" subtitle="El mes más reciente se resalta en azul" />
            <TrendChart data={data.monthly} metrics={[
              { key: 'volume', label: 'Volumen', fmt: fmtMoney }, { key: 'closed', label: 'Cerrados', fmt: fmtInt },
              { key: 'leads', label: 'Leads', fmt: fmtInt }, { key: 'revenue', label: 'Comisión', fmt: fmtMoney }]} />
          </Card>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <Card className="print-avoid"><CardHeader title="Cerrados por programa" subtitle="Volumen fondeado" />
              <RankBars rows={data.closedMix} value={(r) => r.volume} label={(r) => r.key} extra={(r) => `${r.count} · ${money(r.volume, true)}`} /></Card>
            <Card className="print-avoid"><CardHeader title="Compra vs. refinanciamiento" subtitle="Participación en volumen fondeado" />
              <ShareBar rows={data.byPurpose} value={(r) => r.volume} fmt={(r) => `${r.count} · ${money(r.volume, true)}`} /></Card>
            <Card className="print-avoid"><CardHeader title="Por estado" subtitle="Dónde están las propiedades" />
              <RankBars rows={data.byState} value={(r) => r.volume} label={(r) => r.key} extra={(r) => `${r.count} · ${money(r.volume, true)}`} /></Card>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <Card className="print-avoid">
              <CardHeader title="Embudo de conversión" subtitle="De los leads creados en el periodo, cuántos llegaron a cada etapa" />
              <div className="space-y-2 px-5 pb-5">
                {data.funnel.map((f: any, i: number) => {
                  const top = data.funnel[0].count || 1;
                  const prev = i ? data.funnel[i - 1].count : f.count;
                  return (
                    <div key={f.key} className="grid grid-cols-[150px_1fr_70px] items-center gap-3 text-sm">
                      <span className="truncate text-stone-600">{f.name}</span>
                      <span className="h-7 rounded-md bg-stone-100"><span className="flex h-full items-center rounded-md bg-ink-950 px-2 text-xs font-semibold text-gold-300" style={{ width: `${Math.max((f.count / top) * 100, f.count ? 6 : 0)}%` }}>{f.count}</span></span>
                      <span className="text-right text-xs text-stone-500 tabular">{i && prev ? Math.round((f.count / prev) * 100) + '%' : ''}</span>
                    </div>
                  );
                })}
              </div>
            </Card>
            <Card>
              <CardHeader title="Días promedio por etapa" subtitle="Dónde se atoran los préstamos · en azul las etapas de más de 10 días" />
              <div className="h-[340px] px-2 pb-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.stageDays.filter((s: any) => s.days !== null)} layout="vertical" margin={{ left: 20, right: 24 }}>
                    <CartesianGrid horizontal={false} stroke={BRAND.grid} />
                    <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#78716c' }} unit="d" />
                    <YAxis type="category" dataKey="name" width={150} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#44403c' }} />
                    <Tooltip formatter={(v: any) => [`${v} días`, 'Promedio']} cursor={{ fill: 'rgba(3,0,46,0.04)' }} />
                    <Bar dataKey="days" radius={[0, 4, 4, 0]} maxBarSize={22}>
                      {data.stageDays.filter((s: any) => s.days !== null).map((s: any, i: number) => <Cell key={i} fill={s.days > 10 ? BRAND.navy : BRAND.gold} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <GroupTable title="Por origen del lead" subtitle="Para decidir dónde invertir en marketing" rows={data.bySource} />
            <GroupTable title="Por programa" rows={data.byProgram} />
            <GroupTable title="Ranking de Realtors" subtitle="Quién te manda más negocio" rows={data.byRealtor} />
            <GroupTable title="Por Loan Officer" rows={data.byLo} />
          </div>
          <SpeedReport from={from} to={to} />
          <p className="no-print mt-4 text-sm text-stone-500">¿Cuánto te cuesta cada lead y cada cierre por fuente? Registra tu gasto en <a href="/control?t=marketing" className="font-medium text-gold-700 hover:underline">Control → Costo por fuente</a>.</p>
          {data.lost.length > 0 && (
            <Card className="mt-6">
              <CardHeader title="Motivos de pérdida" />
              <div className="flex flex-wrap gap-3 px-5 pb-5">{data.lost.map((l: any) => <div key={l.key} className="rounded-lg bg-stone-50 px-4 py-2 text-sm"><span className="font-bold tabular">{l.count}</span> <span className="text-stone-600">{l.key}</span></div>)}</div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function GroupTable({ title, subtitle, rows }: { title: string; subtitle?: string; rows: any[] }) {
  const max = Math.max(...rows.map((r) => r.volume), 1);
  return (
    <Card className="print-avoid">
      <CardHeader title={title} subtitle={subtitle} />
      {!rows.length ? <Empty title="Sin datos en el periodo" /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-y border-stone-200 bg-stone-50 text-xs text-stone-500"><tr><th className="px-5 py-2 text-left font-medium"></th><th className="px-3 py-2 text-right font-medium">Leads</th><th className="px-3 py-2 text-right font-medium">Cerrados</th><th className="px-3 py-2 text-right font-medium">Conv.</th><th className="px-5 py-2 text-right font-medium">Volumen</th></tr></thead>
            <tbody className="divide-y divide-stone-100">
              {rows.map((r) => (
                <tr key={r.key}>
                  <td className="px-5 py-2.5"><div className="font-medium">{r.key}</div><div className="mt-1 h-1 rounded-full bg-stone-100"><div className="h-1 rounded-full bg-brand-gold" style={{ width: `${(r.volume / max) * 100}%` }} /></div></td>
                  <td className="px-3 py-2.5 text-right tabular">{r.leads}</td><td className="px-3 py-2.5 text-right tabular">{r.closed}</td>
                  <td className="px-3 py-2.5 text-right tabular">{r.conversion}%</td><td className="px-5 py-2.5 text-right font-semibold tabular whitespace-nowrap">{money(r.volume)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
