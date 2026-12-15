import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes, type ButtonHTMLAttributes } from 'react';
import clsxBase, { type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
const clsx = (...a: ClassValue[]) => twMerge(clsxBase(...a));
import { X, Loader2, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { initials } from '../lib/format';

// ---------- Button ----------
type BtnVariant = 'primary' | 'gold' | 'secondary' | 'ghost' | 'danger' | 'subtle';
export function Button({ variant = 'secondary', size = 'md', loading, icon, className, children, ...p }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' | 'lg'; loading?: boolean; icon?: ReactNode }) {
  return (
    <button
      {...p}
      disabled={p.disabled || loading}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400 disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap',
        size === 'sm' && 'h-8 px-3 text-[13px]', size === 'md' && 'h-10 px-4 text-sm', size === 'lg' && 'h-12 px-6 text-[15px]',
        variant === 'primary' && 'bg-ink-950 text-white hover:bg-ink-800 shadow-sm',
        variant === 'gold' && 'bg-brand-gold text-ink-950 font-semibold hover:brightness-105 shadow-sm',
        variant === 'secondary' && 'bg-white text-ink-900 border border-stone-300 hover:border-stone-400 hover:bg-stone-50 shadow-xs',
        variant === 'ghost' && 'text-stone-600 hover:bg-stone-100 hover:text-ink-900',
        variant === 'subtle' && 'bg-stone-100 text-ink-900 hover:bg-stone-200',
        variant === 'danger' && 'bg-white text-red-700 border border-red-200 hover:bg-red-50',
        className,
      )}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

// ---------- Form fields ----------
const fieldCls = 'w-full rounded-lg border border-stone-300 bg-white px-3 h-10 text-ink-900 placeholder:text-stone-400 focus:border-gold-500 focus:ring-3 focus:ring-gold-200/60 outline-none transition disabled:bg-stone-50 disabled:text-stone-500';
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={clsx(fieldCls, className)} />;
export const Select = ({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={clsx(fieldCls, 'pr-8', className)}>{children}</select>;
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={clsx(fieldCls, 'h-auto py-2.5 leading-relaxed', className)} />;
export function Field({ label, hint, children, className, required }: { label: string; hint?: ReactNode; children: ReactNode; className?: string; required?: boolean }) {
  return (
    <label className={clsx('block', className)}>
      <span className="mb-1.5 block text-[13px] font-medium text-stone-700">{label}{required && <span className="text-red-600"> *</span>}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-stone-500">{hint}</span>}
    </label>
  );
}
export function MoneyInput({ value, onChange, ...p }: { value: any; onChange: (v: number | null) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400">$</span>
      <Input {...p} inputMode="decimal" className="pl-7 tabular" value={value ?? ''} onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ''); onChange(v === '' ? null : Number(v)); }} />
    </div>
  );
}

// ---------- Surfaces ----------
export function Card({ className, children, ...p }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={clsx('min-w-0 rounded-xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(3,0,46,.04),0_6px_24px_-12px_rgba(3,0,46,.08)]', className)}>{children}</div>;
}
export function CardHeader({ title, subtitle, action, className }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={clsx('flex items-start justify-between gap-3 px-5 pt-4 pb-3', className)}>
      <div className="min-w-0"><h3 className="text-[15px] font-bold text-ink-900">{title}</h3>{subtitle && <p className="mt-0.5 text-[13px] text-stone-500">{subtitle}</p>}</div>
      {action}
    </div>
  );
}

type BadgeTone = 'gray' | 'gold' | 'green' | 'red' | 'amber' | 'blue' | 'violet' | 'dark';
export function Badge({ tone = 'gray', children, className, dot }: { tone?: BadgeTone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset',
      tone === 'gray' && 'bg-stone-100 text-stone-700 ring-stone-200', tone === 'gold' && 'bg-gold-50 text-gold-700 ring-gold-200',
      tone === 'green' && 'bg-emerald-50 text-emerald-700 ring-emerald-200', tone === 'red' && 'bg-red-50 text-red-700 ring-red-200',
      tone === 'amber' && 'bg-amber-50 text-amber-800 ring-amber-200', tone === 'blue' && 'bg-sky-50 text-sky-700 ring-sky-200',
      tone === 'violet' && 'bg-violet-50 text-violet-700 ring-violet-200', tone === 'dark' && 'bg-ink-900 text-gold-300 ring-ink-700', className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}{children}
    </span>
  );
}

export function Progress({ value, className, tone = 'gold' }: { value: number; className?: string; tone?: 'gold' | 'green' }) {
  return (
    <div className={clsx('h-1.5 w-full overflow-hidden rounded-full bg-stone-200', className)}>
      <div className={clsx('h-full rounded-full transition-all', tone === 'gold' ? 'bg-brand-gold' : 'bg-emerald-500')} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Avatar({ name, size = 'md', className }: { name: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 5;
  const tones = ['bg-gold-100 text-gold-700', 'bg-stone-200 text-stone-700', 'bg-amber-100 text-amber-800', 'bg-ink-900 text-gold-300', 'bg-emerald-100 text-emerald-800'];
  return (
    <span className={clsx('inline-flex shrink-0 items-center justify-center rounded-full font-semibold', tones[hue],
      size === 'sm' && 'size-7 text-[11px]', size === 'md' && 'size-9 text-xs', size === 'lg' && 'size-12 text-base', className)}>{initials(name) || '?'}</span>
  );
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      {icon && <div className="mb-3 rounded-full bg-stone-100 p-3 text-stone-500">{icon}</div>}
      <p className="font-semibold text-ink-900">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-stone-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
export const Spinner = ({ className }: { className?: string }) => <Loader2 className={clsx('size-5 animate-spin text-stone-400', className)} />;
export const PageLoader = () => <div className="flex h-64 items-center justify-center"><Spinner className="size-7" /></div>;

export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { key: T; label: ReactNode; count?: number }[]; value: T; onChange: (k: T) => void; className?: string }) {
  return (
    <div className={clsx('flex gap-1 overflow-x-auto border-b border-stone-200 scrollbar-thin', className)} role="tablist">
      {tabs.map((t) => (
        <button key={t.key} role="tab" aria-selected={value === t.key} onClick={() => onChange(t.key)}
          className={clsx('-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
            value === t.key ? 'border-gold-500 text-ink-900' : 'border-transparent text-stone-500 hover:text-ink-900')}>
          {t.label}
          {t.count !== undefined && <span className={clsx('rounded-full px-1.5 text-[11px] tabular', value === t.key ? 'bg-gold-100 text-gold-700' : 'bg-stone-100 text-stone-500')}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

// ---------- Modal / Drawer ----------
export function Modal({ open, onClose, title, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h); document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/50 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className={clsx('anim-fade flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl',
        size === 'sm' && 'sm:max-w-md', size === 'md' && 'sm:max-w-xl', size === 'lg' && 'sm:max-w-3xl', size === 'xl' && 'sm:max-w-5xl')}>
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100" aria-label="Cerrar"><X className="size-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-stone-200 bg-stone-50 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

// ---------- Toasts ----------
type ToastT = { id: number; tone: 'success' | 'error' | 'info'; text: string };
const ToastCtx = createContext<(text: string, tone?: ToastT['tone']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastT[]>([]);
  const idRef = useRef(0);
  const push = useCallback((text: string, tone: ToastT['tone'] = 'success') => {
    const id = ++idRef.current;
    setItems((x) => [...x, { id, tone, text }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), tone === 'error' ? 6000 : 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="anim-slide pointer-events-auto flex items-start gap-3 rounded-xl bg-ink-950 px-4 py-3 text-sm text-white shadow-xl">
            {t.tone === 'success' && <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-gold-300" />}
            {t.tone === 'error' && <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-400" />}
            {t.tone === 'info' && <Info className="mt-0.5 size-4 shrink-0 text-sky-300" />}
            <span className="whitespace-pre-line">{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ---------- Confirm ----------
type ConfirmOpts = { title: string; text?: ReactNode; confirm?: string; danger?: boolean };
const ConfirmCtx = createContext<(o: ConfirmOpts) => Promise<boolean>>(async () => false);
export const useConfirm = () => useContext(ConfirmCtx);
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const ask = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setState({ ...o, resolve })), []);
  const close = (v: boolean) => { state?.resolve(v); setState(null); };
  return (
    <ConfirmCtx.Provider value={ask}>
      {children}
      <Modal open={!!state} onClose={() => close(false)} title={state?.title} size="sm"
        footer={<><Button onClick={() => close(false)}>Cancelar</Button><Button variant={state?.danger ? 'danger' : 'primary'} onClick={() => close(true)}>{state?.confirm || 'Confirmar'}</Button></>}>
        <div className="text-sm text-stone-600">{state?.text}</div>
      </Modal>
    </ConfirmCtx.Provider>
  );
}

export function Stat({ label, value, sub, icon, tone }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; tone?: 'dark' }) {
  return (
    <Card className={clsx('relative overflow-hidden p-4', tone === 'dark' && 'border-ink-800 bg-brand-navy text-white')}>
      {tone !== 'dark' && <div className="absolute inset-x-0 top-0 h-[3px] bg-brand-gold opacity-80" />}
      <div className="flex items-center justify-between">
        <span className={clsx('text-[13px] font-medium', tone === 'dark' ? 'text-stone-400' : 'text-stone-500')}>{label}</span>
        {icon && <span className={clsx('rounded-lg p-1.5', tone === 'dark' ? 'bg-ink-800 text-gold-300' : 'bg-gold-50 text-gold-600')}>{icon}</span>}
      </div>
      <div className={clsx('mt-2 font-display text-[26px] leading-none font-bold tabular', tone === 'dark' ? 'text-brand-gold' : 'text-ink-950')}>{value}</div>
      {sub && <div className={clsx('mt-1.5 text-xs', tone === 'dark' ? 'text-stone-400' : 'text-stone-500')}>{sub}</div>}
    </Card>
  );
}

export async function copyText(text: string, toast?: (t: string, tone?: any) => void) {
  try { await navigator.clipboard.writeText(text); toast?.('Copiado al portapapeles'); }
  catch { toast?.('No se pudo copiar. Selecciona y copia manualmente.', 'error'); }
}

/** On/off switch with a visible label (“Activo” / “Apagado”). */
export function Switch({ on, onChange, disabled, label = true }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean; label?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={(e) => { e.stopPropagation(); onChange(!on); }}
      className={`inline-flex shrink-0 items-center gap-2 text-sm font-semibold ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}>
      <span className={`relative h-6 w-11 rounded-full transition ${on ? 'bg-emerald-500' : 'bg-stone-300'}`}>
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
      {label && <span className={on ? 'text-emerald-700' : 'text-stone-500'}>{on ? 'Activo' : 'Apagado'}</span>}
    </button>
  );
}
