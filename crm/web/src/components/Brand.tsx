import clsx from 'clsx';

export function Logo({ className, light = true, sub = 'Centro de operaciones' }: { className?: string; light?: boolean; sub?: string | null }) {
  return (
    <div className={clsx('flex items-center gap-3', className)}>
      <svg viewBox="0 0 64 64" className="size-9 shrink-0" aria-hidden>
        <rect width="64" height="64" rx="14" fill={light ? '#1b1d22' : '#0b0c0e'} />
        <path d="M14 20h36v6H35v24h-6V26H14z" fill="#D4AC57" />
        <path d="M38 34l6 16h-6l-3-9z" fill="#EBC972" />
      </svg>
      <div className="leading-tight">
        <div className={clsx('font-display text-[15px] font-extrabold', light ? 'text-white' : 'text-ink-950')}>Tony Valdes Loans</div>
        {sub && <div className="text-[11px] font-medium text-gold-400">{sub}</div>}
      </div>
    </div>
  );
}
