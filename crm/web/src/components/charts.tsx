import { useId, useState, type ReactNode } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import clsx from 'clsx';
import { money } from '../lib/format';

/** Brand chart palette. Categorical order validated for color-blind separation and contrast on white. */
export const BRAND = {
  navy: '#03002e', gold: '#b07908', goldMid: '#dfbd45', jasmine: '#f4e478',
  grid: '#ebebf2', axis: '#6b6a80', muted: '#d9d9e3',
  cat: ['#3563d6', '#b07908', '#7888f4'],
};

export type Metric = { key: string; label: string; fmt: (v: number) => string };
export const fmtMoney = (v: number) => money(v, true);
export const fmtInt = (v: number) => String(Math.round(v));

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { key: T; label: string }[] }) {
  return (
    <div className="no-print inline-flex rounded-lg bg-stone-100 p-0.5 text-xs font-semibold" role="tablist">
      {options.map((o) => (
        <button key={o.key} role="tab" aria-selected={value === o.key} onClick={() => onChange(o.key)}
          className={clsx('rounded-md px-2.5 py-1 transition', value === o.key ? 'bg-ink-950 text-gold-300 shadow-sm' : 'text-stone-500 hover:text-ink-900')}>{o.label}</button>
      ))}
    </div>
  );
}

function TipBox({ title, rows }: { title: ReactNode; rows: [string, string][] }) {
  return (
    <div className="rounded-lg bg-ink-950 px-3 py-2 text-xs text-white shadow-xl ring-1 ring-white/10">
      <div className="mb-1 font-semibold text-gold-300">{title}</div>
      {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-6"><span className="text-indigo-100/70">{k}</span><span className="font-semibold tabular">{v}</span></div>)}
    </div>
  );
}

/** Column chart over time with a metric switcher. One measure at a time — never a dual axis. */
export function TrendChart({ data, metrics, height = 280, highlightLast = true }: { data: any[]; metrics: Metric[]; height?: number; highlightLast?: boolean }) {
  const [m, setM] = useState(metrics[0].key);
  const metric = metrics.find((x) => x.key === m)!;
  const gid = useId().replace(/:/g, '');
  const total = data.reduce((a, d) => a + (Number(d[m]) || 0), 0);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-2">
        <div className="text-sm text-stone-500">Total del periodo: <span className="font-display font-bold text-ink-950 tabular">{metric.fmt(total)}</span></div>
        {metrics.length > 1 && <Segmented value={m} onChange={setM} options={metrics.map((x) => ({ key: x.key, label: x.label }))} />}
      </div>
      <div style={{ height }} className="px-2 pb-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ left: 4, right: 16, top: 12 }} barCategoryGap="22%">
            <defs>
              <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={BRAND.goldMid} /><stop offset="1" stopColor={BRAND.gold} /></linearGradient>
              <linearGradient id={gid + 'n'} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#252271" /><stop offset="1" stopColor={BRAND.navy} /></linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={BRAND.grid} />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: BRAND.muted }} tick={{ fontSize: 12, fill: BRAND.axis }} />
            <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: BRAND.axis }} tickFormatter={(v) => metric.fmt(v)} width={60} allowDecimals={false} />
            <Tooltip cursor={{ fill: 'rgba(3,0,46,0.04)' }} content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload;
              return <TipBox title={p.month ?? p.label} rows={metrics.map((x) => [x.label, x.fmt(Number(p[x.key]) || 0)] as [string, string])} />;
            }} />
            <Bar dataKey={m} radius={[4, 4, 0, 0]} maxBarSize={38} isAnimationActive={false}>
              {data.map((_, i) => <Cell key={i} fill={highlightLast && i === data.length - 1 ? `url(#${gid}n)` : `url(#${gid})`} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Ranked horizontal bars — values in text ink, bar carries magnitude only. */
export function RankBars({ rows, value, label, extra, max: maxN = 8, empty = 'Sin datos' }: {
  rows: any[]; value: (r: any) => number; label: (r: any) => ReactNode; extra?: (r: any) => ReactNode; max?: number; empty?: string;
}) {
  const list = rows.slice(0, maxN);
  const max = Math.max(...list.map(value), 1);
  if (!list.length) return <p className="px-5 pb-6 text-sm text-stone-500">{empty}</p>;
  return (
    <div className="space-y-3 px-5 pb-5">
      {list.map((r, i) => (
        <div key={i} className="group print-avoid">
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-medium text-ink-900">{label(r)}</span>
            <span className="shrink-0 text-stone-500 tabular">{extra?.(r)}</span>
          </div>
          <div className="h-2.5 rounded-full bg-stone-100">
            <div className={clsx('h-full rounded-full transition-all', i === 0 ? 'bg-ink-950' : 'bg-brand-gold')} style={{ width: `${Math.max((value(r) / max) * 100, 2)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Part-to-whole for a few categories: one segmented bar + a legend that carries the numbers. */
export function ShareBar({ rows, value, fmt }: { rows: { key: string }[]; value: (r: any) => number; fmt: (r: any) => string }) {
  const list = rows.slice(0, 3);
  const total = list.reduce((a, r) => a + value(r), 0) || 1;
  if (!rows.length) return <p className="px-5 pb-6 text-sm text-stone-500">Sin datos</p>;
  return (
    <div className="px-5 pb-5">
      <div className="flex h-4 gap-[2px] overflow-hidden rounded-full">
        {list.map((r, i) => <div key={r.key} title={`${r.key}: ${fmt(r)}`} style={{ width: `${(value(r) / total) * 100}%`, background: BRAND.cat[i] }} className="first:rounded-l-full last:rounded-r-full" />)}
      </div>
      <ul className="mt-4 space-y-2 text-sm">
        {list.map((r, i) => (
          <li key={r.key} className="flex items-center gap-2.5">
            <span className="size-2.5 shrink-0 rounded-sm" style={{ background: BRAND.cat[i] }} />
            <span className="flex-1 text-ink-900">{r.key}</span>
            <span className="text-stone-500 tabular">{fmt(r)}</span>
            <span className="w-11 text-right font-semibold tabular">{Math.round((value(r) / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Progress toward a goal, as a stat with a bar (not a gauge). */
export function GoalBar({ label, value, goal, fmt }: { label: string; value: number; goal: number; fmt: (v: number) => string }) {
  const pct = goal ? Math.round((value / goal) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate text-sm whitespace-nowrap text-stone-500">{label}</span>
        <span className="shrink-0 text-xs whitespace-nowrap text-stone-500 tabular">{goal ? `Meta ${fmt(goal)}` : 'Sin meta definida'}</span>
      </div>
      <div className="mt-1 flex items-baseline gap-2"><span className="font-display text-2xl font-bold text-ink-950 tabular">{fmt(value)}</span>{goal > 0 && <span className={clsx('text-sm font-semibold tabular', pct >= 100 ? 'text-emerald-700' : 'text-gold-700')}>{pct}%</span>}</div>
      <div className="mt-2 h-2.5 rounded-full bg-stone-100"><div className={clsx('h-full rounded-full', pct >= 100 ? 'bg-emerald-600' : 'bg-brand-gold')} style={{ width: `${Math.min(pct, 100)}%` }} /></div>
    </div>
  );
}

/** Branded header/footer that only appear when printing or saving as PDF. */
export function PrintLetterhead({ title, subtitle, company }: { title: string; subtitle?: string; company?: { name?: string; nmls?: string; phone?: string; email?: string; website?: string } }) {
  return (
    <div className="print-only mb-6">
      <div className="flex items-end justify-between border-b-[3px] border-gold-500 pb-4" style={{ background: '#03002e', padding: '7mm 8mm 5mm', borderRadius: 6 }}>
        <img src="/brand/logo.png" alt="Logo" style={{ width: 150 }} />
        <div className="text-right text-white">
          <div className="font-display text-xl font-extrabold">{title}</div>
          {subtitle && <div className="text-sm" style={{ color: 'var(--color-gold-300)' }}>{subtitle}</div>}
          <div className="mt-1 text-[11px] opacity-70">Generado el {new Date().toLocaleDateString('es-US', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
        </div>
      </div>
      {company && <div className="mt-2 text-[11px] text-stone-500">{[company.name, company.nmls && `NMLS ${company.nmls}`, company.phone, company.email, company.website].filter(Boolean).join(' · ')}</div>}
    </div>
  );
}
