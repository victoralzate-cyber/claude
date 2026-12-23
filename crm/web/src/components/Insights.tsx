import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Timer } from 'lucide-react';
import { api, qs } from '../lib/api';
import { Card, CardHeader, Empty, Stat } from './ui';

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
