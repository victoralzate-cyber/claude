import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Timer, Trash2, Plus } from 'lucide-react';
import { api, qs } from '../lib/api';
import { money } from '../lib/format';
import { Button, Card, CardHeader, Empty, Field, Input, Stat, useToast } from './ui';

type SpeedSum = { leads: number; contacted: number; median: number | null; avg: number | null; in5: number | null; in60: number | null; never: number; auto: number };
type SpeedRow = { id: number; number: string; name: string; source: string; lo_name: string; created_at: string; minutes: number | null; waiting: number | null };
type Speed = { totals: SpeedSum; byLo: (SpeedSum & { key: string })[]; bySource: (SpeedSum & { key: string })[]; waiting: SpeedRow[]; slowest: SpeedRow[] };

/** 7 min · 2 h 10 min · 3 d 4 h */
export const fmtMin = (m: number | null | undefined) => {
  if (m == null) return '—';
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
  return `${Math.floor(m / 1440)} d${Math.floor((m % 1440) / 60) ? ` ${Math.floor((m % 1440) / 60)} h` : ''}`;
};
const tone = (m: number | null) => (m == null ? 'text-stone-400' : m <= 5 ? 'text-teal-700' : m <= 60 ? 'text-amber-700' : 'text-red-700');

/** Reportes: speed to lead with the ranking by Loan Officer. */
export function SpeedReport({ from, to }: { from: string; to: string }) {
  const { data } = useQuery({ queryKey: ['speed', from, to], queryFn: () => api.get<Speed>('/api/insights/speed' + qs({ from, to })) });
  if (!data) return null;
  const t = data.totals;
  return (
    <Card className="mt-6 print-avoid">
      <CardHeader title={<span className="flex items-center gap-2"><Timer className="size-4 text-gold-600" />Velocidad de respuesta (speed to lead)</span>}
        subtitle="Minutos desde que entra el lead hasta que una persona del equipo lo contacta: mensaje, llamada o cambio de etapa. Las respuestas automáticas no cuentan." />
      <div className="grid grid-cols-2 gap-4 px-5 md:grid-cols-5">
        <Stat label="Tiempo típico (mediana)" value={<span className={tone(t.median)}>{fmtMin(t.median)}</span>} sub={`Promedio ${fmtMin(t.avg)}`} />
        <Stat label="Contactados en 5 min" value={t.in5 != null ? `${t.in5}%` : '—'} sub="Meta: 80% o más" />
        <Stat label="Contactados en 1 hora" value={t.in60 != null ? `${t.in60}%` : '—'} />
        <Stat label="Sin contacto humano" value={t.never} sub={`de ${t.leads} leads`} />
        <Stat label="Con respuesta automática" value={t.auto} sub="Asistente, IA o secuencia" />
      </div>
      <div className="grid gap-6 p-5 xl:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-semibold text-stone-700">Ranking por Loan Officer</p>
          {!data.byLo.length ? <Empty title="Sin leads en el periodo" /> : (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-stone-500"><th className="py-1">#</th><th>Loan Officer</th><th className="text-right">Leads</th><th className="text-right">Mediana</th><th className="text-right">En 5 min</th><th className="text-right">Sin contacto</th></tr></thead>
              <tbody>{data.byLo.map((r, i) => (
                <tr key={r.key} className="border-t border-stone-100"><td className="py-1.5">{i === 0 && r.median != null ? '🥇' : i + 1}</td><td className="font-medium">{r.key}</td>
                  <td className="text-right tabular">{r.leads}</td><td className={`text-right font-semibold tabular ${tone(r.median)}`}>{fmtMin(r.median)}</td>
                  <td className="text-right tabular">{r.in5 != null ? `${r.in5}%` : '—'}</td><td className="text-right tabular">{r.never}</td></tr>
              ))}</tbody>
            </table>
          )}
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold text-stone-700">Esperando contacto ahora</p>
          {!data.waiting.length ? <Empty title="Todos los leads del periodo fueron contactados" /> : data.waiting.map((r) => (
            <Link key={r.id} to={`/loans/${r.id}`} className="flex items-center justify-between border-t border-stone-100 py-1.5 text-sm hover:bg-stone-50">
              <span><span className="font-medium">{r.name}</span> <span className="text-stone-500">· {r.source} · {r.lo_name}</span></span>
              <span className="font-semibold text-red-700 tabular">{fmtMin(r.waiting)}</span>
            </Link>
          ))}
        </div>
      </div>
    </Card>
  );
}

/** Dashboard tile: my speed to lead in the last 30 days. */
export function SpeedTile() {
  const { data } = useQuery({ queryKey: ['speed-mine'], queryFn: () => api.get<Speed>('/api/insights/speed' + qs({ scope: 'mine' })) });
  if (!data) return null;
  const t = data.totals;
  return <Stat label="Tu velocidad de respuesta" value={<span className={tone(t.median)}>{fmtMin(t.median)}</span>}
    sub={t.leads ? `${t.in5 ?? 0}% en 5 min · ${t.never} sin contacto (30 días)` : 'Sin leads en 30 días'} icon={<Timer className="size-4" />} />;
}

type RoiRow = { source: string; leads: number; funded: number; volume: number; revenue: number; spend: number; cpl: number | null; cpf: number | null; roi: number | null };
type Roi = { rows: RoiRow[]; totals: Omit<RoiRow, 'source'>; spend: { id: number; month: string; source: string; amount: number; notes: string | null }[] };

/** Reportes: return on marketing spend by lead source, with the monthly spend entry. */
export function RoiReport({ from, to }: { from: string; to: string }) {
  const toast = useToast();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['roi', from, to], queryFn: () => api.get<Roi>('/api/insights/roi' + qs({ from, to })) });
  const [f, setF] = useState({ month: to.slice(0, 7), source: '', amount: '' });
  if (!data) return null;
  const sources = Array.from(new Set(data.rows.map((r) => r.source).filter((s) => s !== 'Sin dato')));
  async function save() {
    try { await api.put('/api/marketing-spend', { ...f, amount: Number(f.amount) }); setF({ ...f, source: '', amount: '' }); qc.invalidateQueries({ queryKey: ['roi'] }); toast('Gasto guardado'); }
    catch (e: any) { toast(e.message, 'error'); }
  }
  async function del(id: number) { await api.del(`/api/marketing-spend/${id}`); qc.invalidateQueries({ queryKey: ['roi'] }); }
  const T = data.totals;
  return (
    <Card className="mt-6 print-avoid">
      <CardHeader title="Retorno por fuente de leads" subtitle="Cuánto gastas en cada fuente, cuánto te cuesta cada lead y cada préstamo cerrado, y cuánto te devuelve en comisión." />
      <div className="grid grid-cols-2 gap-4 px-5 md:grid-cols-4">
        <Stat label="Gasto en marketing" value={money(T.spend, true)} />
        <Stat label="Costo por lead" value={T.cpl != null ? money(T.cpl) : '—'} />
        <Stat label="Costo por préstamo cerrado" value={T.cpf != null ? money(T.cpf) : '—'} />
        <Stat label="Retorno (ROI)" value={T.roi != null ? `${T.roi}%` : '—'} sub="(Comisión − gasto) ÷ gasto" />
      </div>
      <div className="overflow-x-auto p-5">
        {!data.rows.length ? <Empty title="Sin leads ni gastos en el periodo" /> : (
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="text-left text-xs text-stone-500"><th className="py-1">Fuente</th><th className="text-right">Gasto</th><th className="text-right">Leads</th><th className="text-right">Cerrados</th><th className="text-right">Volumen</th><th className="text-right">Comisión</th><th className="text-right">Costo / lead</th><th className="text-right">Costo / cierre</th><th className="text-right">ROI</th></tr></thead>
            <tbody>{data.rows.map((r) => (
              <tr key={r.source} className="border-t border-stone-100">
                <td className="py-1.5 font-medium">{r.source}</td><td className="text-right tabular">{r.spend ? money(r.spend) : '—'}</td>
                <td className="text-right tabular">{r.leads}</td><td className="text-right tabular">{r.funded}</td><td className="text-right tabular">{money(r.volume, true)}</td>
                <td className="text-right tabular">{money(r.revenue, true)}</td><td className="text-right tabular">{r.cpl != null ? money(r.cpl) : '—'}</td>
                <td className="text-right tabular">{r.cpf != null ? money(r.cpf) : '—'}</td>
                <td className={`text-right font-semibold tabular ${r.roi == null ? '' : r.roi >= 0 ? 'text-teal-700' : 'text-red-700'}`}>{r.roi != null ? `${r.roi}%` : '—'}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
      <div className="no-print border-t border-stone-100 p-5">
        <p className="mb-3 text-sm font-semibold text-stone-700">Registrar gasto del mes</p>
        <div className="grid gap-3 md:grid-cols-[150px_1fr_150px_auto] md:items-end">
          <Field label="Mes"><Input type="month" value={f.month} onChange={(e) => setF({ ...f, month: e.target.value })} /></Field>
          <Field label="Fuente" hint="Escríbela igual que el origen del lead (ej. Facebook, Zillow).">
            <Input list="roi-sources" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} placeholder="Facebook" />
            <datalist id="roi-sources">{sources.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <Field label="Monto (USD)"><Input type="number" min={0} step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
          <Button variant="primary" icon={<Plus className="size-4" />} disabled={!f.source || !f.amount} onClick={save}>Guardar</Button>
        </div>
        {data.spend.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {data.spend.map((s) => (
              <span key={s.id} className="flex items-center gap-2 rounded-full bg-stone-50 px-3 py-1 text-xs ring-1 ring-stone-200">
                {s.month} · {s.source} · <b>{money(s.amount)}</b>
                <button type="button" title="Borrar" onClick={() => del(s.id)} className="text-stone-400 hover:text-red-600"><Trash2 className="size-3.5" /></button>
              </span>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
