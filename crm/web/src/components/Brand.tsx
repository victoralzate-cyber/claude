import clsx from 'clsx';

/** Official Tony Valdes Loans logo (gold gradient). Works on navy (dark theme) and on white (gradient use). */
export function Logo({ className, sub = 'Centro de operaciones', size = 'md', light = true, center = true }: { className?: string; sub?: string | null; size?: 'sm' | 'md' | 'lg' | 'xl'; light?: boolean; center?: boolean }) {
  const w = { sm: 'w-[150px]', md: 'w-[190px]', lg: 'w-[240px]', xl: 'w-[320px]' }[size];
  return (
    <div className={clsx('flex flex-col', center ? 'items-center text-center' : 'items-start', className)}>
      <img src="/brand/logo.png" alt="Tony Valdes Loans" className={clsx(w, 'h-auto select-none')} draggable={false} />
      {sub && <div className={clsx('mt-2 text-[10px] font-semibold tracking-[0.25em] uppercase', light ? 'text-gold-300/80' : 'text-gold-700')}>{sub}</div>}
    </div>
  );
}

/** House mark only, for tight spaces (headers, avatars, favicons). */
export function Mark({ className }: { className?: string }) {
  return <img src="/brand/mark.png" alt="" aria-hidden className={clsx('h-auto select-none', className)} draggable={false} />;
}

/** Thin gold rule used across the brand (business cards, letterheads). */
export function GoldRule({ className }: { className?: string }) {
  return <div className={clsx('h-[3px] w-full bg-gradient-to-r from-gold-600 via-gold-400 to-gold-300', className)} />;
}
