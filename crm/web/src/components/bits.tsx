import clsx from 'clsx';
import { Lock, AlertTriangle } from 'lucide-react';
import { Badge } from './ui';
import { useMeta, stageName } from '../lib/session';

const STAGE_TONE: Record<string, any> = {
  lead: 'blue', contacted: 'blue', prequal: 'violet', application: 'violet', preapproved: 'gold', contract: 'gold',
  processing: 'amber', underwriting: 'amber', conditional: 'amber', ctc: 'green', closed: 'green',
};
export function StageBadge({ stage, status }: { stage: string; status?: string }) {
  const meta = useMeta();
  if (status === 'lost') return <Badge tone="red" dot>Perdido</Badge>;
  if (status === 'on_hold') return <Badge tone="gray" dot>En pausa</Badge>;
  return <Badge tone={STAGE_TONE[stage] || 'gray'} dot>{stageName(meta, stage)}</Badge>;
}

export function LockBadge({ days }: { days: number | null }) {
  if (days === null) return null;
  const tone = days < 0 ? 'red' : days <= 3 ? 'red' : days <= 7 ? 'amber' : 'gray';
  return <Badge tone={tone}><Lock className="size-3" />{days < 0 ? 'Lock vencido' : `Lock ${days}d`}</Badge>;
}

export function StaleBadge({ days, threshold = 14 }: { days: number; threshold?: number }) {
  if (days < threshold) return null;
  return <Badge tone="amber"><AlertTriangle className="size-3" />{days}d sin avanzar</Badge>;
}

export function KV({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={clsx('min-w-0', className)}>
      <div className="text-xs text-stone-500">{label}</div>
      <div className="mt-0.5 truncate font-semibold tabular text-ink-900">{value ?? '—'}</div>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[28px] leading-tight font-extrabold text-balance">{title}</h1>
        {subtitle && <p className="mt-1 text-stone-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export const CHART = { gold: '#D4AC57', goldDark: '#9E732A', ink: '#1b1d22', gray: '#a8a29e', grid: '#e7e5e4', green: '#059669' };
