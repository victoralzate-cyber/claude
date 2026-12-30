import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { MessagesSquare, LayoutDashboard, KanbanSquare, Users, Handshake, CheckSquare, BarChart3, Calculator, Settings, Search, Plus, LogOut, Menu, X, FileText, Building2, HelpCircle, BookOpen, Funnel, Sprout, CalendarDays, ShieldCheck, Globe, ExternalLink, Share2, Link2 } from 'lucide-react';
import { useSession, useMeta, stageName } from '../lib/session';
import { api, qs } from '../lib/api';
import { money } from '../lib/format';
import { Avatar, Button, useToast } from './ui';
import { Logo, Mark } from './Brand';
import NewLoanModal from './NewLoanModal';
import AlertBell from './AlertBell';
import { InstallButton } from '../lib/install';
import HelpPanel, { searchHelp } from './Help';
import { useBrand } from '../lib/brand';
import { SetupWizard } from '../pages/BrandSettings';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/pipeline', label: 'Pipeline', icon: KanbanSquare },
  { to: '/inbox', label: 'Conversaciones', icon: MessagesSquare, badge: 'inbox' },
  { to: '/tasks', label: 'Tareas', icon: CheckSquare, badge: 'tasks' },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/contacts', label: 'Clientes', icon: Users },
  { to: '/links', label: 'Links para clientes', icon: Link2 },
  { to: '/funnels', label: 'Embudos', icon: Funnel },
  { to: '/crecimiento', label: 'Crecimiento', icon: Sprout },
  { to: '/redes', label: 'Redes sociales', icon: Share2, badge: 'social' },
  { to: '/partners', label: 'Aliados', icon: Handshake },
  { to: '/cartas', label: 'Cartas para ofertas', icon: FileText },
  { to: '/control', label: 'Control', icon: ShieldCheck },
  { to: '/reports', label: 'Reportes', icon: BarChart3 },
  { to: '/calculators', label: 'Calculadoras', icon: Calculator },
  { to: '/settings', label: 'Ajustes', icon: Settings },
];

export default function Shell({ children }: { children: ReactNode }) {
  const { user, logout } = useSession();
  const toast = useToast();
  const meta = useMeta();
  const [mobile, setMobile] = useState(false);
  const [newLoan, setNewLoan] = useState(false);
  const [search, setSearch] = useState(false);
  const [help, setHelp] = useState<string | null | false>(false);
  const loc = useLocation();
  const webOnly = user!.role === 'web';
  const brand = useBrand();
  const navItems = NAV.filter((n) => n.to !== '/redes' || brand.modules.social);
  const { data: tasks } = useQuery({ queryKey: ['tasks', 'mine', 'open'], queryFn: () => api.get('/api/tasks' + qs({ scope: 'mine', status: 'open' })), enabled: !webOnly });
  const today = new Date(); const t = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const { data: inbox } = useQuery<{ unread: number }>({ queryKey: ['inbox-count'], queryFn: () => api.get('/api/inbox/count'), refetchInterval: 20_000, enabled: !webOnly });
  const unread = inbox?.unread ?? 0;
  const { data: social } = useQuery<{ comments: number; failed: number }>({ queryKey: ['social-badge'], queryFn: () => api.get('/api/social/badge'), refetchInterval: 60_000, enabled: !webOnly && brand.modules.social });
  const socialN = (social?.comments ?? 0) + (social?.failed ?? 0);
  const due = (tasks || []).filter((x: any) => x.due_date && x.due_date <= t).length;

  useEffect(() => setMobile(false), [loc.pathname]);
  useEffect(() => { if (!webOnly && !localStorage.getItem('help_seen')) { localStorage.setItem('help_seen', '1'); setHelp('intro'); } }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (webOnly) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); }
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) { e.preventDefault(); setSearch(true); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  async function openWebPanel() {
    const w = window.open('about:blank', '_blank'); if (w) w.opener = null;
    try { const r = await api.post<{ url: string }>('/api/web-panel/link', {}); if (w) w.location.href = r.url; else location.href = r.url; }
    catch (e: any) { w?.close(); toast(e.message, 'error'); }
  }

  const sidebar = (
    <div className="relative flex h-full flex-col overflow-hidden bg-brand-navy px-3 py-5 text-stone-300">
      <img src="/brand/mark.png" alt="" aria-hidden className="pointer-events-none absolute -bottom-10 -left-16 w-[300px] opacity-[0.05]" />
      <div className="relative flex shrink-0 justify-center pt-1 pb-1 [@media(max-height:820px)]:origin-top [@media(max-height:820px)]:scale-[0.8] [@media(max-height:820px)]:-mb-6"><Logo size="md" /></div>
      {!webOnly && <Button variant="gold" className="mx-1 mt-6 shrink-0 [@media(max-height:900px)]:mt-4" icon={<Plus className="size-4" />} onClick={() => setNewLoan(true)}>Nuevo préstamo</Button>}
      <nav className="nav-scroll relative -mx-1 mt-6 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1 [@media(max-height:900px)]:mt-4">
        {navItems.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}
            className={({ isActive }) => clsx('group flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium transition-colors [@media(max-height:900px)]:py-[7px]',
              isActive ? 'bg-white/[0.08] text-white shadow-[inset_3px_0_0_var(--color-gold-400)]' : 'text-indigo-100/60 hover:bg-white/[0.05] hover:text-white')}>
            {({ isActive }) => (<>
              <n.icon className={clsx('size-[18px]', isActive ? 'text-gold-300' : 'text-indigo-200/40 group-hover:text-indigo-100')} />
              <span className="flex-1">{n.label}</span>
              {n.badge === 'inbox' && unread > 0 && <span className="rounded-full bg-emerald-500 px-1.5 text-[11px] font-bold text-white tabular">{unread}</span>}
              {n.badge === 'social' && socialN > 0 && <span className={`rounded-full px-1.5 text-[11px] font-bold text-white tabular ${social?.failed ? 'bg-red-500' : 'bg-pink-500'}`}>{socialN}</span>}
              {n.badge === 'tasks' && due > 0 && <span className="rounded-full bg-gold-400 px-1.5 text-[11px] font-bold text-ink-950 tabular">{due}</span>}
            </>)}
          </NavLink>
        ))}
      </nav>
      {user!.role === 'admin' && brand.modules.web && (
        <button onClick={openWebPanel} title="Abre el panel de la página web sin volver a escribir la clave (solo administradores)"
          className="group relative mt-2 flex shrink-0 items-center gap-3 rounded-lg border border-white/10 px-3 py-2 text-[13px] font-medium text-indigo-100/70 transition-colors hover:bg-white/[0.05] hover:text-white">
          <Globe className="size-[18px] text-gold-300/80" /><span className="flex-1 text-left">Panel de la web</span><ExternalLink className="size-3.5 opacity-60" />
        </button>
      )}
      <InstallButton dark className="mt-2 w-full shrink-0" label="Instalar app en este equipo" />
      <div className="relative mt-3 shrink-0 rounded-xl border border-white/10 bg-white/[0.04] p-3">
        <div className="flex items-center gap-3">
          <Avatar name={user!.name} size="sm" />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-[13px] font-semibold text-white">{user!.name}</div>
            <div className="text-[11px] text-stone-500">{meta?.roles[user!.role] ?? user!.role}</div>
          </div>
          <button onClick={logout} className="rounded-md p-1.5 text-stone-500 hover:bg-ink-800 hover:text-white" title="Cerrar sesión" aria-label="Cerrar sesión"><LogOut className="size-4" /></button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-full">
      <SetupWizard />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] lg:block">{sidebar}</aside>
      {mobile && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink-950/60" onClick={() => setMobile(false)} />
          <div className="anim-slide absolute inset-y-0 left-0 w-[264px]">{sidebar}</div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-stone-200 bg-canvas/85 px-4 backdrop-blur sm:px-6">
          <button className="rounded-lg p-2 text-stone-600 hover:bg-stone-200 lg:hidden" onClick={() => setMobile(true)} aria-label="Menú"><Menu className="size-5" /></button>
          <Mark className="hidden w-8 sm:block lg:hidden" />
          {webOnly ? <div className="font-display text-sm font-semibold text-ink-900">Panel del sitio web</div> : <button onClick={() => setSearch(true)} aria-label="Buscar" className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-400 hover:border-stone-400 sm:w-full sm:max-w-lg sm:flex-none">
            <Search className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate text-left whitespace-nowrap"><span className="sm:hidden">Buscar…</span><span className="hidden sm:inline">Buscar cliente, préstamo o función del CRM…</span></span>
            <kbd className="hidden rounded border border-stone-200 bg-stone-50 px-1.5 text-[11px] text-stone-500 sm:block">Ctrl K</kbd>
          </button>}
          <div className="hidden flex-1 sm:block" />
          {!webOnly && <button onClick={() => setHelp(null)} className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-stone-600 hover:bg-stone-200 sm:px-3" aria-label="Ayuda"><HelpCircle className="size-5" /><span className="hidden sm:inline">Ayuda</span></button>}
          {!webOnly && <AlertBell />}
          {!webOnly && <Button variant="primary" className="shrink-0 lg:hidden" size="sm" icon={<Plus className="size-4" />} onClick={() => setNewLoan(true)}>Nuevo</Button>}
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
      <NewLoanModal open={newLoan} onClose={() => setNewLoan(false)} />
      {search && <SearchPalette onClose={() => setSearch(false)} onHelp={(id) => { setSearch(false); setHelp(id); }} stageLabel={(k) => stageName(meta, k)} />}
      {help !== false && <HelpPanel initial={help ?? undefined} onClose={() => setHelp(false)} />}
    </div>
  );
}

function SearchPalette({ onClose, onHelp, stageLabel }: { onClose: () => void; onHelp: (id: string) => void; stageLabel: (k: string) => string }) {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [idx, setIdx] = useState(0);
  const nav = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { const t = setTimeout(() => setDebounced(q), 180); return () => clearTimeout(t); }, [q]);
  const { data, isFetching } = useQuery({ queryKey: ['search', debounced], queryFn: () => api.get('/api/search' + qs({ q: debounced })), enabled: debounced.trim().length >= 2 });
  const helpHits = debounced.trim().length >= 2 ? searchHelp(debounced).slice(0, 4) : [];
  const results: { key: string; to: string; icon: any; title: string; sub: string; help?: string }[] = [
    ...helpHits.map((h) => ({ key: 'h' + h.id, to: '', help: h.id, icon: BookOpen, title: h.title, sub: '📍 ' + h.where })),
    ...(data?.loans || []).map((l: any) => ({ key: 'l' + l.id, to: `/loans/${l.id}`, icon: FileText, title: l.name, sub: `${l.number}${l.lender_loan_number ? ' · Lender #' + l.lender_loan_number : ''} · ${stageLabel(l.stage)} · ${money(l.amount)}${l.property_address ? ' · ' + l.property_address : ''}` })),
    ...(data?.borrowers || []).map((b: any) => ({ key: 'b' + b.id, to: `/contacts/${b.id}`, icon: Users, title: b.name, sub: [b.email, b.phone].filter(Boolean).join(' · ') || 'Cliente' })),
    ...(data?.partners || []).map((p: any) => ({ key: 'p' + p.id, to: `/partners/${p.id}`, icon: Building2, title: p.name, sub: p.company || 'Aliado' })),
  ];
  useEffect(() => setIdx(0), [debounced]);
  const go = (r: { to: string; help?: string }) => { if (r.help) return onHelp(r.help); nav(r.to); onClose(); };
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink-950/50 p-4 pt-[12vh] backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="anim-fade w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b border-stone-200 px-4">
          <Search className="size-5 text-stone-400" />
          <input ref={inputRef} autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, teléfono, # de préstamo, dirección… o una función (ej: carta)"
            className="h-14 flex-1 bg-transparent text-[16px] outline-none"
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
              if (e.key === 'Enter' && results[idx]) go(results[idx]);
            }} />
          <button onClick={onClose} className="rounded p-1 text-stone-400 hover:bg-stone-100" aria-label="Cerrar"><X className="size-4" /></button>
        </div>
        <div className="max-h-[50vh] overflow-y-auto p-2">
          {debounced.length < 2 ? <p className="px-3 py-6 text-center text-sm text-stone-500">Escribe al menos 2 letras. Busca clientes, préstamos, aliados y funciones del CRM.</p>
            : !results.length ? <p className="px-3 py-6 text-center text-sm text-stone-500">{isFetching ? 'Buscando…' : 'Sin resultados.'}</p>
            : results.map((r, i) => (
              <button key={r.key} onClick={() => go(r)} onMouseEnter={() => setIdx(i)}
                className={clsx('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left', i === idx ? 'bg-gold-50' : 'hover:bg-stone-50')}>
                <r.icon className="size-4 shrink-0 text-stone-400" />
                <span className="min-w-0"><span className="block truncate font-medium">{r.title}</span><span className="block truncate text-xs text-stone-500">{r.sub}</span></span>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
