import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { Bell, BellRing, X } from 'lucide-react';
import { api } from '../lib/api';
import { enablePush, pushState } from '../lib/push';

type Alert = { level: 'danger' | 'warn' | 'info'; kind: string; title: string; body?: string; url: string; at?: string };
const GROUPS: [Alert['level'], string, string][] = [
  ['danger', 'Urgente', 'text-red-700'],
  ['warn', 'Pronto', 'text-amber-700'],
  ['info', 'Hoy', 'text-stone-600'],
];
const DOT = { danger: 'bg-red-500', warn: 'bg-amber-400', info: 'bg-sky-400' };

// Bell in the header: everything that needs attention (appointments, calls, overdue tasks,
// uncontacted leads, unanswered messages, expiring docs). Refreshes every minute.
export default function AlertBell() {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [perm, setPerm] = useState(pushState());
  const ref = useRef<HTMLDivElement>(null);
  const { data } = useQuery<{ items: Alert[]; urgent: number; total: number }>({ queryKey: ['alerts'], queryFn: () => api.get('/api/alerts'), refetchInterval: 60_000 });
  const items = data?.items || [];
  const urgent = data?.urgent ?? 0;
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  const go = (url: string) => { setOpen(false); nav(url); };
  return (
    <div className="relative shrink-0" ref={ref}>
      <button onClick={() => setOpen(!open)} aria-label={`Alertas (${urgent} urgentes)`} className="relative rounded-lg p-2 text-stone-600 hover:bg-stone-200">
        {urgent > 0 ? <BellRing className="size-5 text-red-600" /> : <Bell className="size-5" />}
        {(urgent > 0 || items.length > 0) && <span className={clsx('absolute -top-0.5 -right-0.5 min-w-[18px] rounded-full px-1 text-center text-[11px] leading-[18px] font-bold text-white tabular', urgent > 0 ? 'bg-red-600' : 'bg-stone-400')}>{urgent > 0 ? (urgent > 99 ? '99+' : urgent) : items.length > 99 ? '99+' : items.length}</span>}
      </button>
      {open && (
        <div className="fixed inset-x-2 top-16 z-40 max-h-[75vh] overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[400px]">
          <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
            <div className="font-display text-sm font-semibold text-ink-900">Alertas <span className="font-normal text-stone-400">· {items.length}</span></div>
            <button onClick={() => setOpen(false)} className="rounded p-1 text-stone-400 hover:bg-stone-100" aria-label="Cerrar"><X className="size-4" /></button>
          </div>
          {perm !== 'granted' && perm !== 'unsupported' && (
            <button onClick={async () => { try { await enablePush(); } catch { /* denied */ } setPerm(pushState()); }} className="block w-full border-b border-amber-100 bg-amber-50 px-4 py-2 text-left text-xs text-amber-800 hover:bg-amber-100">
              🔔 <b>Activa las notificaciones</b> para recibir estas alarmas en el celular aunque el CRM esté cerrado.
            </button>
          )}
          <div className="max-h-[calc(75vh-50px)] overflow-y-auto">
            {!items.length ? <div className="px-4 py-10 text-center text-sm text-stone-500">✅ Nada pendiente. ¡Todo al día!</div> : GROUPS.map(([lvl, label, cls]) => {
              const xs = items.filter((x) => x.level === lvl);
              if (!xs.length) return null;
              return (
                <div key={lvl}>
                  <div className={clsx('sticky top-0 bg-stone-50 px-4 py-1.5 text-[11px] font-bold tracking-wide uppercase', cls)}>{label} · {xs.length}</div>
                  <ul>{xs.slice(0, 40).map((x, i) => (
                    <li key={i}><button onClick={() => go(x.url)} className="flex w-full gap-3 px-4 py-2.5 text-left hover:bg-stone-50">
                      <span className={clsx('mt-1.5 size-2 shrink-0 rounded-full', DOT[x.level])} />
                      <span className="min-w-0"><span className="block text-sm font-medium text-ink-900">{x.title}</span>{x.body && <span className="block truncate text-xs text-stone-500">{x.body}</span>}</span>
                    </button></li>
                  ))}{xs.length > 40 && <li className="px-4 py-2 text-xs text-stone-400">+{xs.length - 40} más…</li>}</ul>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
