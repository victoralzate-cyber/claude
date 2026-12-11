// Website admin panel (/web/panel): separate from the CRM, with its own login. Admins and "Editor del sitio web" users.
import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { LayoutDashboard, Type, LayoutList, Link2, Image, Megaphone, Star, Phone, Paintbrush, UserCog, ExternalLink, LogOut, Menu, ShieldAlert } from 'lucide-react';
import { api } from '../lib/api';
import { useSession, useMeta } from '../lib/session';
import { Avatar, Button, Card, PageLoader } from '../components/ui';
import { Logo, Mark } from '../components/Brand';
import Login, { PANEL_COPY } from '../pages/Login';
import { Security } from '../pages/Settings';
import { OverviewTab, TextsTab, ContactTab, ImagesTab, type Overview } from './sections';
import { SectionsPage, LinksPage, AnnouncePage, ReviewsPage, StylesPage } from './extras';

const BASE = '/web/panel';
const NAV = [
  { to: '', label: 'Resumen', icon: LayoutDashboard, end: true, title: 'Resumen', sub: 'Visitas, leads y cambios de tu página web.' },
  { to: 'textos', label: 'Textos y SEO', icon: Type, title: 'Textos y SEO', sub: 'Cambia cualquier texto de cada página en español, inglés y portugués, y cómo aparece en Google.' },
  { to: 'secciones', label: 'Secciones', icon: LayoutList, title: 'Secciones', sub: 'Muestra, oculta y cambia el orden de los bloques de cada página.' },
  { to: 'botones', label: 'Botones y enlaces', icon: Link2, title: 'Botones y enlaces', sub: 'Elige a dónde lleva cada botón y cada enlace de la página.' },
  { to: 'imagenes', label: 'Imágenes', icon: Image, title: 'Imágenes', sub: 'Reemplaza las fotos y gráficos del sitio.' },
  { to: 'anuncio', label: 'Barra de anuncio', icon: Megaphone, title: 'Barra de anuncio', sub: 'Un aviso arriba de todas las páginas: promociones, eventos o noticias.' },
  { to: 'resenas', label: 'Reseñas', icon: Star, title: 'Reseñas', sub: 'Las opiniones de tus clientes que se muestran en la web.' },
  { to: 'contacto', label: 'Contacto y conexiones', icon: Phone, title: 'Contacto, agenda y conexiones', sub: 'Teléfono, WhatsApp, correo, redes, calendario, chat con IA, Pixel, Analytics y dominio.' },
  { to: 'estilos', label: 'Estilos (CSS)', icon: Paintbrush, title: 'Estilos personalizados', sub: 'Ajustes de diseño avanzados: colores, tamaños y espacios.' },
  { to: 'cuenta', label: 'Mi cuenta', icon: UserCog, title: 'Mi cuenta', sub: 'Tu contraseña y la verificación en 2 pasos.' },
];

export default function PanelApp() {
  const { user, loading, logout } = useSession();
  useEffect(() => { document.title = 'Panel de la página web · Tony Valdes Loans'; }, []);
  if (loading) return <PageLoader />;
  if (!user) return <Login copy={PANEL_COPY} />;
  if (!['admin', 'web'].includes(user.role)) return (
    <div className="flex min-h-full items-center justify-center p-6">
      <Card className="max-w-md p-8 text-center">
        <ShieldAlert className="mx-auto size-10 text-gold-600" />
        <h1 className="mt-4 text-xl font-extrabold">Sin acceso al panel de la web</h1>
        <p className="mt-2 text-sm text-stone-500">Tu usuario no tiene permiso para editar la página web. Pídele al administrador el rol “Editor del sitio web”.</p>
        <div className="mt-6 flex justify-center gap-2"><a href="/"><Button variant="primary">Ir al CRM</Button></a><Button onClick={logout}>Cerrar sesión</Button></div>
      </Card>
    </div>
  );
  return <PanelShell />;
}

function PanelShell() {
  const { user, logout } = useSession();
  const meta = useMeta();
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
              isActive ? 'bg-white/[0.08] text-white shadow-[inset_3px_0_0_#dfbd45]' : 'text-indigo-100/60 hover:bg-white/[0.05] hover:text-white')}>
            {({ isActive }) => (<><n.icon className={clsx('size-[18px]', isActive ? 'text-gold-300' : 'text-indigo-200/40 group-hover:text-indigo-100')} /><span className="flex-1">{n.label}</span></>)}
          </NavLink>
        ))}
      </nav>
      <div className="relative mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-3">
        <div className="flex items-center gap-3">
          <Avatar name={user!.name} size="sm" />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-[13px] font-semibold text-white">{user!.name}</div>
            <div className="text-[11px] text-stone-500">{meta?.roles[user!.role] ?? user!.role}</div>
          </div>
          <button onClick={logout} className="rounded-md p-1.5 text-stone-500 hover:bg-ink-800 hover:text-white" title="Cerrar sesión" aria-label="Cerrar sesión"><LogOut className="size-4" /></button>
        </div>
        {user!.role === 'admin' && <a href="/" className="mt-2 block rounded-lg px-2 py-1.5 text-center text-[12px] font-medium text-indigo-100/60 hover:bg-white/[0.05] hover:text-white">← Volver al CRM</a>}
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
              <Route path="textos" element={<TextsRoute data={site.data} refetch={site.refetch} />} />
              <Route path="secciones" element={<SectionsPage pages={site.data.pages} />} />
              <Route path="botones" element={<LinksPage pages={site.data.pages} />} />
              <Route path="imagenes" element={<ImagesTab pages={site.data.pages} onSaved={site.refetch} />} />
              <Route path="anuncio" element={<AnnouncePage />} />
              <Route path="resenas" element={<ReviewsPage />} />
              <Route path="contacto" element={<ContactTab data={site.data} onSaved={site.refetch} />} />
              <Route path="estilos" element={<StylesPage />} />
              <Route path="cuenta" element={<Security />} />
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
