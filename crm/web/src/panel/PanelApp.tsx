// Website admin panel (/web/panel): separate from the CRM, with its own login. Admins and "Editor del sitio web" users.
import { createContext, useContext, useEffect, useState, type FormEvent } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { LayoutDashboard, Rocket, Type, LayoutList, Link2, Image, Megaphone, MessageSquareShare, Star, Phone, Paintbrush, UserCog, House, ExternalLink, LogOut, Menu, Lock, User, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { Avatar, Button, Field, Input, PageLoader } from '../components/ui';
import { Logo, Mark } from '../components/Brand';
import { ForgotForm } from '../public/ResetPassword';
import { OverviewTab, TextsTab, ContactTab, ImagesTab, type Overview } from './sections';
import { SectionsPage, LinksPage, AnnouncePage, ReviewsPage, StylesPage, AccountPage } from './extras';
import { LandingsPage } from './landings';
import { PopupPage } from './popup';
import { HomesPage } from './homes';
import { useBrand, brandLine } from '../lib/brand';

const BASE = '/web/panel';
const NAV = [
  { to: '', label: 'Resumen', icon: LayoutDashboard, end: true, title: 'Resumen', sub: 'Visitas, leads y cambios de tu página web.' },
  { to: 'landings', label: 'Landings y webinars', icon: Rocket, title: 'Landings y webinars', sub: 'Tus embudos de inversionistas, primeros compradores y webinars: encender, compartir y programar.' },
  { to: 'homes', label: 'Homes', icon: House, title: 'Homes', sub: 'Tu catálogo de propiedades en venta: cada propiedad con su propio embudo de 4 pasos.' },
  { to: 'textos', label: 'Textos y SEO', icon: Type, title: 'Textos y SEO', sub: 'Cambia cualquier texto de cada página en español, inglés y portugués, y cómo aparece en Google.' },
  { to: 'secciones', label: 'Secciones', icon: LayoutList, title: 'Secciones', sub: 'Muestra, oculta y cambia el orden de los bloques de cada página.' },
  { to: 'botones', label: 'Botones y enlaces', icon: Link2, title: 'Botones y enlaces', sub: 'Elige a dónde lleva cada botón y cada enlace de la página.' },
  { to: 'imagenes', label: 'Imágenes', icon: Image, title: 'Imágenes', sub: 'Reemplaza las fotos y gráficos del sitio.' },
  { to: 'anuncio', label: 'Barra de anuncio', icon: Megaphone, title: 'Barra de anuncio', sub: 'Un aviso arriba de todas las páginas: promociones, eventos o noticias.' },
  { to: 'popup', label: 'Pop-up', icon: MessageSquareShare, title: 'Pop-up', sub: 'Una ventana emergente para promociones, guías, eventos o captar leads. Actívala o apágala cuando quieras.' },
  { to: 'resenas', label: 'Reseñas', icon: Star, title: 'Reseñas', sub: 'Las opiniones de tus clientes que se muestran en la web.' },
  { to: 'contacto', label: 'Contacto y conexiones', icon: Phone, title: 'Contacto, agenda y conexiones', sub: 'Teléfono, WhatsApp, correo, redes, calendario, chat con IA, Pixel, Analytics y dominio.' },
  { to: 'estilos', label: 'Estilos (CSS)', icon: Paintbrush, title: 'Estilos personalizados', sub: 'Ajustes de diseño avanzados: colores, tamaños y espacios.' },
  { to: 'cuenta', label: 'Mi cuenta', icon: UserCog, title: 'Mi cuenta', sub: 'Tu contraseña y los usuarios que pueden entrar al panel.' },
];

export type PanelUser = { id: number; username: string; name: string; email: string; owner: boolean; active: boolean; last_login_at: string | null; created_at: string };
type Ctx = { user: PanelUser | null; setUser: (u: PanelUser | null) => void; logout: () => Promise<void> };
const PanelCtx = createContext<Ctx>({ user: null, setUser: () => {}, logout: async () => {} });
export const usePanel = () => useContext(PanelCtx);

export default function PanelApp() {
  const brand = useBrand();
  useEffect(() => { document.title = `Panel de la página web${brand.company ? ' · ' + brand.company : ''}`; }, [brand.company]);
  const [user, setUser] = useState<PanelUser | null>(null);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();
  useEffect(() => {
    const sso = new URLSearchParams(location.hash.slice(1)).get('sso');
    if (sso) history.replaceState(null, '', location.pathname + location.search);
    (sso ? api.post('/api/panel/sso', { t: sso }).catch(() => api.get('/api/panel/me')) : api.get('/api/panel/me'))
      .then((r) => setUser(r.user)).catch(() => setUser(null)).finally(() => setLoading(false));
    const h = () => { setUser(null); qc.removeQueries({ queryKey: ['site'] }); };
    window.addEventListener('tvl:unauthorized', h);
    return () => window.removeEventListener('tvl:unauthorized', h);
  }, [qc]);
  const logout = async () => { await api.post('/api/panel/logout').catch(() => {}); qc.clear(); setUser(null); };
  if (loading) return <PageLoader />;
  return <PanelCtx.Provider value={{ user, setUser, logout }}>{user ? <PanelShell /> : <PanelLogin onLogin={setUser} />}</PanelCtx.Provider>;
}

function PanelLogin({ onLogin }: { onLogin: (u: PanelUser) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const { data: status } = useQuery({ queryKey: ['panel-status'], queryFn: () => api.get<{ configured: boolean; problem: string | null }>('/api/panel/status') });
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try { const r = await api.post('/api/panel/login', { username, password }); onLogin(r.user); } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  }
  return (
    <div className="grid min-h-full lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-brand-navy p-12 text-white lg:flex lg:flex-col">
        <img src="/brand/mark.png" alt="" aria-hidden className="pointer-events-none absolute -right-28 -bottom-24 w-[620px] opacity-[0.07]" />
        <Logo size="xl" className="relative z-10 mt-6" />
        <div className="relative z-10 mt-auto max-w-lg">
          <div className="mb-5 h-[3px] w-20 bg-brand-gold" />
          <h1 className="text-[42px] leading-[1.08] font-extrabold text-balance">Tu página web, <span className="text-brand-gold">siempre al día.</span></h1>
          <p className="mt-5 text-lg text-indigo-100/70">Textos, secciones, botones, imágenes, anuncios, reseñas y contacto: todo se edita aquí y se publica al guardar.</p>
        </div>
        <div className="relative z-10 mt-10 flex gap-6 text-sm text-indigo-100/70"><span className="flex items-center gap-2"><ShieldCheck className="size-4 text-gold-300" /> Acceso independiente del CRM</span></div>
      </section>
      <section className="flex items-center justify-center p-6 sm:p-12">
        {forgot ? <div className="w-full max-w-sm"><div className="mb-8 lg:hidden"><Logo size="lg" light={false} /></div><ForgotForm kind="panel" onBack={() => setForgot(false)} /></div> :
        <form onSubmit={submit} className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Logo size="lg" light={false} /></div>
          <div className="text-xs font-bold tracking-[0.16em] text-gold-700 uppercase">Panel de la página web</div>
          <h2 className="mt-1 text-[28px] font-extrabold">Iniciar sesión</h2>
          <p className="mt-1.5 text-stone-500">Ingresa con tu usuario y contraseña del panel.</p>
          {status?.problem && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert"><strong>Revisa Easypanel → Entorno:</strong> {status.problem} Corrígelo, guarda y dale Implementar.</p>}
          {status && !status.configured && !status.problem && <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Aún no hay usuarios del panel. Agrega <code>PANEL_USER</code> y <code>PANEL_PASSWORD</code> en Easypanel → Entorno y dale Implementar.</p>}
          <div className="mt-8 space-y-4">
            <Field label="Usuario">
              <div className="relative"><User className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
                <Input autoComplete="username" autoCapitalize="none" required value={username} onChange={(e) => setUsername(e.target.value)} className="pl-9" autoFocus /></div>
            </Field>
            <Field label="Contraseña">
              <div className="relative"><Lock className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
                <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="pl-9" /></div>
            </Field>
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>Entrar</Button>
            <button type="button" className="w-full text-sm font-medium text-gold-700 hover:underline" onClick={() => { setError(''); setForgot(true); }}>¿Olvidaste tu contraseña?</button>
          </div>
          <p className="mt-10 text-xs text-stone-400">Acceso solo para el equipo autorizado. Toda actividad queda registrada.</p>
        </form>}
      </section>
    </div>
  );
}

function PanelShell() {
  const { user, logout } = usePanel();
  const loc = useLocation();
  const [mobile, setMobile] = useState(false);
  useEffect(() => setMobile(false), [loc.pathname]);
  const site = useQuery({ queryKey: ['site'], queryFn: () => api.get<Overview>('/api/site') });
  const sub = loc.pathname.replace(/^\/web\/panel\/?/, '').split('/')[0];
  const cur = NAV.find((n) => n.to === sub) || NAV[0];
  const sidebar = (
    <div className="relative flex h-full flex-col overflow-hidden bg-brand-navy px-3 py-5 text-stone-300">
      <img src="/brand/mark.png" alt="" aria-hidden className="pointer-events-none absolute -bottom-10 -left-16 w-[300px] opacity-[0.05]" />
      <div className="relative flex justify-center pt-1"><Logo size="md" /></div>
      <div className="relative mt-3 text-center text-[11px] font-semibold tracking-[0.18em] text-gold-300 uppercase">Panel de la página web</div>
      <nav className="relative mt-6 flex flex-1 flex-col gap-0.5 overflow-y-auto">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to ? `${BASE}/${n.to}` : BASE} end={n.end}
            className={({ isActive }) => clsx('group flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium transition-colors',
              isActive ? 'bg-white/[0.08] text-white shadow-[inset_3px_0_0_var(--color-gold-400)]' : 'text-indigo-100/60 hover:bg-white/[0.05] hover:text-white')}>
            {({ isActive }) => (<><n.icon className={clsx('size-[18px]', isActive ? 'text-gold-300' : 'text-indigo-200/40 group-hover:text-indigo-100')} /><span className="flex-1">{n.label}</span></>)}
          </NavLink>
        ))}
      </nav>
      <div className="relative mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-3">
        <div className="flex items-center gap-3">
          <Avatar name={user!.name} size="sm" />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-[13px] font-semibold text-white">{user!.name}</div>
            <div className="text-[11px] text-stone-500">{user!.owner ? 'Administrador del panel' : 'Editor'} · {user!.username}</div>
          </div>
          <button onClick={logout} className="rounded-md p-1.5 text-stone-500 hover:bg-ink-800 hover:text-white" title="Cerrar sesión" aria-label="Cerrar sesión"><LogOut className="size-4" /></button>
        </div>
      </div>
    </div>
  );
  return (
    <div className="flex min-h-full">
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
          <Mark className="w-8 lg:hidden" />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate font-display text-[17px] font-bold text-ink-950">{cur.title}</div>
            <div className="hidden truncate text-xs text-stone-500 sm:block">{cur.sub}</div>
          </div>
          <a href="/web" target="_blank" rel="noopener"><Button variant="primary" size="sm" icon={<ExternalLink className="size-4" />}>Ver sitio</Button></a>
        </header>
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {!site.data ? <PageLoader /> : (
            <Routes>
              <Route index element={<OverviewRoute data={site.data} />} />
              <Route path="landings" element={<LandingsPage />} />
              <Route path="textos" element={<TextsRoute data={site.data} refetch={site.refetch} />} />
              <Route path="secciones" element={<SectionsPage pages={site.data.pages} />} />
              <Route path="botones" element={<LinksPage pages={site.data.pages} />} />
              <Route path="imagenes" element={<ImagesTab pages={site.data.pages} onSaved={site.refetch} />} />
              <Route path="anuncio" element={<AnnouncePage />} />
              <Route path="popup" element={<PopupPage />} />
              <Route path="homes" element={<HomesPage />} />
              <Route path="resenas" element={<ReviewsPage />} />
              <Route path="contacto" element={<ContactTab data={site.data} onSaved={site.refetch} />} />
              <Route path="estilos" element={<StylesPage />} />
              <Route path="cuenta" element={<AccountPage />} />
              <Route path="*" element={<Navigate to={BASE} replace />} />
            </Routes>
          )}
        </main>
      </div>
    </div>
  );
}

function OverviewRoute({ data }: { data: Overview }) {
  const nav = useNavigate();
  return <OverviewTab data={data} edit={(p) => nav(`${BASE}/textos?p=${p}`)} />;
}
function TextsRoute({ data, refetch }: { data: Overview; refetch: () => void }) {
  const [sp, setSp] = useSearchParams();
  const page = sp.get('p') || 'inicio';
  return <TextsTab pages={data.pages} page={page} setPage={(p) => setSp({ p })} onSaved={refetch} />;
}
