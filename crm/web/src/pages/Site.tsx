import { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Globe, Eye, Users, MousePointerClick, PenLine, ExternalLink, Search, Undo2, Save, ImageUp, Phone, Mail, Calendar, Camera, PlayCircle, ThumbsUp, MessageCircle, Info, Copy, History, Check } from 'lucide-react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { fdatetime } from '../lib/format';
import { Badge, Button, Card, CardHeader, Empty, Field, Input, PageLoader, Select, Stat, Tabs, Textarea, copyText, useConfirm, useToast } from '../components/ui';
import { PageHeader } from '../components/bits';
import { Segmented, TrendChart, fmtInt } from '../components/charts';

type Lang = 'es' | 'en' | 'pt';
type PageRow = { page: string; label: string; url: string; visits7: number; visits30: number; leads30: number; conv30: number; edits: number; last_edit: string | null; texts: number; clicks: Record<string, number> };
type Contact = { key: string; label: string; type: string; original: string; value: string };
type Overview = { pages: PageRow[]; daily: { day: string; visits: number }[]; dailyLeads: { day: string; n: number }[]; changes: { page: string; key: string; lang: string; updated_at: string; by_name: string }[]; recentLeads: { id: number; funnel: string; program: string; lead_score: number; created_at: string; name: string }[]; contact: Contact[]; tools: boolean; analytics: { pixel: string; ga4: string }; chat: { enabled: boolean; ai: boolean }; domain: { webHost: string; publicUrl: string }; booking: { provider: string; leads30: number; visits30: number }; totalsClicks: Record<string, number> };
type Item = { key: string; kind: 'seo' | 'html' | 'option' | 'alt' | 'aria' | 'error' | 'legal'; section: string; original: Record<Lang, string>; value: Record<Lang, string | null>; preview: string };
type Img = { name: string; pages: string[]; size: number; replaced: boolean; replaced_size?: number; updated_at?: string; by?: string; url: string };

const LANGS: { key: Lang; label: string }[] = [{ key: 'es', label: 'Español' }, { key: 'en', label: 'English' }, { key: 'pt', label: 'Português' }];
const KIND: Record<Item['kind'], string> = { seo: 'SEO', html: 'Texto', option: 'Opción del formulario', alt: 'Texto de imagen', aria: 'Accesibilidad', error: 'Mensaje de error', legal: 'Texto legal' };
const CONTACT_ICON: Record<string, any> = { site_phone: Phone, site_whatsapp: MessageCircle, site_email: Mail, site_booking_url: Calendar, site_instagram: Camera, site_youtube: PlayCircle, site_facebook: ThumbsUp };
const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);
const pageName = (pages: PageRow[], f: string) => pages.find((p) => 'web-' + p.page === f)?.label || f.replace(/^web-/, '');

export default function Site() {
  const [tab, setTab] = useState<'overview' | 'texts' | 'contact' | 'images'>('overview');
  const [page, setPage] = useState('inicio');
  const { data, refetch } = useQuery({ queryKey: ['site'], queryFn: () => api.get<Overview>('/api/site') });
  if (!data) return <PageLoader />;
  const edit = (p: string) => { setPage(p); setTab('texts'); };
  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader title="Sitio web" subtitle="Edita los textos, datos de contacto e imágenes de tu página. Los cambios se publican al guardar."
        actions={<a href="/web" target="_blank" rel="noopener"><Button variant="primary" icon={<ExternalLink className="size-4" />}>Ver sitio</Button></a>} />
      <Tabs value={tab} onChange={setTab} className="mb-5" tabs={[{ key: 'overview', label: 'Resumen' }, { key: 'texts', label: 'Textos' }, { key: 'contact', label: 'Contacto, agenda y conexiones' }, { key: 'images', label: 'Imágenes' }]} />
      {tab === 'overview' && <OverviewTab data={data} edit={edit} />}
      {tab === 'texts' && <TextsTab pages={data.pages} page={page} setPage={setPage} onSaved={refetch} />}
      {tab === 'contact' && <ContactTab data={data} onSaved={refetch} />}
      {tab === 'images' && <ImagesTab pages={data.pages} onSaved={refetch} />}
    </div>
  );
}

function OverviewTab({ data, edit }: { data: Overview; edit: (p: string) => void }) {
  const { user } = useSession();
  const toast = useToast();
  const v30 = data.pages.reduce((a, p) => a + p.visits30, 0);
  const l30 = data.pages.reduce((a, p) => a + p.leads30, 0);
  const edits = data.pages.reduce((a, p) => a + p.edits, 0);
  const tc = data.totalsClicks || {};
  const chart = useMemo(() => {
    const out = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 864e5); const day = d.toISOString().slice(0, 10);
      out.push({ label: d.toLocaleDateString('es-US', { day: 'numeric', month: 'short' }), visits: data.daily.find((x) => x.day === day)?.visits || 0, leads: data.dailyLeads.find((x) => x.day === day)?.n || 0 });
    }
    return out;
  }, [data]);
  const origin = window.location.origin;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Visitas (30 días)" value={v30} icon={<Eye className="size-4" />} sub="Una por persona y página por sesión" />
        <Stat label="Leads del sitio (30 días)" value={l30} icon={<Users className="size-4" />} sub="Entran solos al Pipeline" />
        <Stat label="Conversión" value={`${v30 ? Math.round((l30 / v30) * 1000) / 10 : 0}%`} icon={<MousePointerClick className="size-4" />} sub="Leads ÷ visitas" />
        <Stat label="Cambios publicados" value={edits} icon={<PenLine className="size-4" />} sub="Textos editados sobre el original" tone="dark" />
      </div>
      <Card>
        <CardHeader title="Cómo te contactan desde la web" subtitle="Cada botón tiene su propio flujo y se cuenta por separado (30 días)" />
        <div className="grid grid-cols-2 gap-3 px-5 pb-5 sm:grid-cols-3 lg:grid-cols-6">
          {[['Formularios', l30, Users], ['Llamadas', tc.call || 0, Phone], ['WhatsApp', tc.whatsapp || 0, MessageCircle], ['Citas (botón Agendar)', tc.booking || 0, Calendar], ['Pre-calificación y calculadora', (tc.apply || 0) + (tc.calculator || 0), MousePointerClick], ['Programas especializados', tc.program || 0, Globe]].map(([l, v, I]: any) => (
            <div key={l} className="rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200"><I className="size-4 text-gold-600" /><div className="mt-2 font-display text-2xl font-bold text-ink-950 tabular">{v}</div><div className="text-xs text-stone-500">{l}</div></div>
          ))}
        </div>
      </Card>
      <Card>
        <CardHeader title="Tráfico del sitio" subtitle="Últimos 30 días" />
        <TrendChart data={chart} height={230} highlightLast={false} metrics={[{ key: 'visits', label: 'Visitas', fmt: fmtInt }, { key: 'leads', label: 'Leads', fmt: fmtInt }]} />
      </Card>
      <Card>
        <CardHeader title="Páginas" subtitle="Cada formulario identifica de qué página llegó el lead" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-y border-stone-200 bg-stone-50 text-left text-xs font-semibold text-stone-500 uppercase">
              <th className="px-4 py-2.5">Página</th><th className="px-3 py-2.5 text-right">Visitas 7 d</th><th className="px-3 py-2.5 text-right">Visitas 30 d</th><th className="px-3 py-2.5 text-right">Leads 30 d</th><th className="px-3 py-2.5 text-right">Llamadas</th><th className="px-3 py-2.5 text-right">WhatsApp</th><th className="px-3 py-2.5 text-right">Citas</th><th className="px-3 py-2.5 text-right">Conversión</th><th className="px-3 py-2.5">Último cambio</th><th className="px-4 py-2.5" />
            </tr></thead>
            <tbody>
              {data.pages.map((p) => (
                <tr key={p.page} className="border-b border-stone-100 last:border-0">
                  <td className="px-4 py-3"><div className="font-semibold text-ink-900">{p.label}</div><div className="text-xs text-stone-500">{p.url}</div></td>
                  <td className="px-3 py-3 text-right tabular">{p.visits7}</td>
                  <td className="px-3 py-3 text-right tabular">{p.visits30}</td>
                  <td className="px-3 py-3 text-right font-semibold tabular">{p.leads30}</td>
                  <td className="px-3 py-3 text-right tabular">{p.clicks?.call || 0}</td>
                  <td className="px-3 py-3 text-right tabular">{p.clicks?.whatsapp || 0}</td>
                  <td className="px-3 py-3 text-right tabular">{p.clicks?.booking || 0}</td>
                  <td className="px-3 py-3 text-right tabular">{p.conv30}%</td>
                  <td className="px-3 py-3 text-xs text-stone-500">{p.last_edit ? fdatetime(p.last_edit) : 'Original'}{p.edits > 0 && <Badge tone="gold" className="ml-2">{p.edits} editados</Badge>}</td>
                  <td className="px-4 py-3"><div className="flex justify-end gap-1.5">
                    <Button size="sm" icon={<PenLine className="size-3.5" />} onClick={() => edit(p.page)}>Editar</Button>
                    <Button size="sm" icon={<Copy className="size-3.5" />} onClick={() => copyText(origin + p.url, toast)} aria-label="Copiar enlace" />
                    <a href={p.url} target="_blank" rel="noopener"><Button size="sm" icon={<ExternalLink className="size-3.5" />} aria-label="Abrir" /></a>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        {user!.role === 'admin' && (
          <Card>
            <CardHeader title="Últimos leads del sitio" />
            {data.recentLeads.length ? <ul className="divide-y divide-stone-100">{data.recentLeads.map((l) => (
              <li key={l.id}><Link to={`/loans/${l.id}`} className="flex items-center gap-3 px-5 py-2.5 text-sm hover:bg-stone-50">
                <span className="flex-1 font-medium text-ink-900">{l.name}</span>
                <Badge tone="blue">{pageName(data.pages, l.funnel)}</Badge>
                {l.lead_score != null && <Badge tone={l.lead_score >= 65 ? 'red' : l.lead_score >= 40 ? 'gold' : 'gray'}>{l.lead_score}/100</Badge>}
                <span className="w-28 text-right text-xs text-stone-500">{fdatetime(l.created_at)}</span>
              </Link></li>
            ))}</ul> : <div className="px-5 pb-5 text-sm text-stone-500">Aún no llegan leads del sitio.</div>}
          </Card>
        )}
        <Card>
          <CardHeader title="Historial de cambios" />
          {data.changes.length ? <ul className="divide-y divide-stone-100">{data.changes.map((c, i) => (
            <li key={i} className="flex items-center gap-3 px-5 py-2.5 text-sm">
              <History className="size-4 text-stone-400" />
              <span className="flex-1 text-stone-700">{c.page === 'imagen' ? <>Imagen <span className="font-mono text-xs">{c.key}</span></> : <>{data.pages.find((p) => p.page === c.page)?.label || c.page} · <span className="font-mono text-xs">{c.key}</span> · {c.lang.toUpperCase()}</>}</span>
              <span className="text-xs text-stone-500">{c.by_name || '—'} · {fdatetime(c.updated_at)}</span>
            </li>
          ))}</ul> : <div className="px-5 pb-5 text-sm text-stone-500">Todavía no hay cambios: el sitio está como el código original.</div>}
        </Card>
      </div>
    </div>
  );
}

function TextsTab({ pages, page, setPage, onSaved }: { pages: PageRow[]; page: string; setPage: (p: string) => void; onSaved: () => void }) {
  const [lang, setLang] = useState<Lang>('es');
  const [q, setQ] = useState('');
  const [onlyEdited, setOnlyEdited] = useState(false);
  const [section, setSection] = useState('');
  const { data, refetch } = useQuery({ queryKey: ['site-page', page], queryFn: () => api.get<{ items: Item[] }>(`/api/site/pages/${page}`) });
  const items = data?.items || [];
  const sections = [...new Set(items.map((i) => i.section))];
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const shown = items.filter((i) => (!section || i.section === section) && (!onlyEdited || i.value[lang] != null) && (!q || norm(i.preview + ' ' + i.original[lang] + ' ' + (i.value[lang] || '')).includes(norm(q))));
  const grouped = sections.map((s) => [s, shown.filter((i) => i.section === s)] as const).filter(([, l]) => l.length);
  const editedCount = items.filter((i) => i.value[lang] != null).length;
  const pageUrl = pages.find((p) => p.page === page)?.url || '/web';
  const reload = () => { refetch(); onSaved(); };
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Página" className="w-56"><Select value={page} onChange={(e) => { setPage(e.target.value); setSection(''); }}>{pages.map((p) => <option key={p.page} value={p.page}>{p.label}</option>)}</Select></Field>
          <Field label="Sección" className="w-48"><Select value={section} onChange={(e) => setSection(e.target.value)}><option value="">Todas</option>{sections.map((s) => <option key={s} value={s}>{s}</option>)}</Select></Field>
          <Field label="Buscar" className="min-w-52 flex-1"><div className="relative"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" /><Input className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Escribe una palabra del texto…" /></div></Field>
          <div className="pb-0.5"><div className="mb-1.5 text-[13px] font-medium text-stone-700">Idioma</div><Segmented value={lang} onChange={setLang} options={LANGS} /></div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2 text-stone-600"><input type="checkbox" checked={onlyEdited} onChange={(e) => setOnlyEdited(e.target.checked)} className="size-4 accent-[#03002e]" />Solo los editados ({editedCount})</label>
          <span className="text-stone-400">·</span>
          <span className="text-stone-500">{shown.length} de {items.length} textos</span>
          <div className="flex-1" />
          <a href={`${pageUrl}?lang=${lang}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 font-medium text-gold-700 hover:underline"><Eye className="size-4" />Ver página en {LANGS.find((l) => l.key === lang)!.label}</a>
        </div>
      </Card>
      {!data ? <PageLoader /> : !grouped.length ? <Card><Empty icon={<Search className="size-6" />} title="Sin resultados" text="Prueba con otra palabra o quita los filtros." /></Card> : grouped.map(([s, list]) => (
        <Card key={s}>
          <CardHeader title={<span className="capitalize">{s.replace(/-/g, ' ')}</span>} subtitle={`${list.length} textos`} />
          <div className="divide-y divide-stone-100">{list.map((it) => <TextRow key={it.key + lang} it={it} lang={lang} page={page} onSaved={reload} />)}</div>
        </Card>
      ))}
    </div>
  );
}

function TextRow({ it, lang, page, onSaved }: { it: Item; lang: Lang; page: string; onSaved: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const current = it.value[lang] ?? it.original[lang];
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(current);
  const [busy, setBusy] = useState(false);
  const edited = it.value[lang] != null;
  const missing = !current;
  const plain = (s: string) => s.replace(/<br\s*\/?>/gi, ' ').replace(/<span class="line2[^>]*>/g, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim();
  const rich = /<[a-z]/i.test(it.original[lang] || it.original.es);
  async function save(value: string | null) {
    setBusy(true);
    try { await api.put(`/api/site/pages/${page}/texts`, { changes: [{ key: it.key, lang, value }] }); toast(value == null ? 'Texto original restaurado' : 'Publicado en el sitio ✓'); setOpen(false); onSaved(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <div className={clsx('px-5 py-3', open && 'bg-gold-50/40')}>
      <button className="flex w-full items-start gap-3 text-left" onClick={() => { setV(current); setOpen(!open); }}>
        <div className="min-w-0 flex-1">
          <div className={clsx('text-sm', missing ? 'text-stone-400 italic' : 'text-ink-900')}>{missing ? `Sin traducción: se muestra en español (“${plain(it.original.es).slice(0, 90)}”)` : plain(current).slice(0, 220) || <span className="text-stone-400">(vacío)</span>}</div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-stone-400"><span className="font-mono">{it.key}</span><span>·</span><span>{KIND[it.kind]}</span></div>
        </div>
        {edited ? <Badge tone="gold">Editado</Badge> : <Badge tone="gray">Original</Badge>}
        <PenLine className="mt-0.5 size-4 shrink-0 text-stone-400" />
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          <Textarea rows={it.kind === 'legal' ? 10 : Math.min(8, Math.max(2, Math.ceil((v || '').length / 90)))} value={v} onChange={(e) => setV(e.target.value)} className={clsx(rich && 'font-mono text-[13px]')} autoFocus />
          {rich && <div className="flex items-start gap-2 text-xs text-stone-500"><Info className="mt-0.5 size-3.5 shrink-0" />Este texto tiene formato (por ejemplo <code className="rounded bg-stone-100 px-1">&lt;span class="gold-text"&gt;</code> para el dorado o <code className="rounded bg-stone-100 px-1">&lt;br&gt;</code> para un salto de línea). Cambia solo las palabras y deja las etiquetas como están.</div>}
          {edited && <div className="rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-500"><span className="font-semibold">Original:</span> {plain(it.original[lang]) || '(sin traducción)'}</div>}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" icon={<Save className="size-3.5" />} loading={busy} disabled={!v.trim() || v === current} onClick={() => save(v)}>Guardar y publicar</Button>
            {edited && <Button size="sm" icon={<Undo2 className="size-3.5" />} disabled={busy} onClick={async () => { if (await confirm({ title: 'Restaurar texto original', text: 'Se publicará otra vez el texto del código original.', confirm: 'Restaurar' })) save(null); }}>Restaurar original</Button>}
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function ContactTab({ data, onSaved }: { data: Overview; onSaved: () => void }) {
  const toast = useToast();
  const contact = data.contact;
  const [f, setF] = useState<Record<string, any>>({ ...Object.fromEntries(contact.map((c) => [c.key, c.value])), site_tools: data.tools, ai_chat_enabled: data.chat.enabled, site_pixel_id: data.analytics.pixel, site_ga4_id: data.analytics.ga4 });
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try { await api.put('/api/site/contact', f); toast('Datos publicados en todas las páginas ✓'); onSaved(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const show = (c: Contact) => (c.type === 'phone' ? `(${c.original.slice(0, 3)}) ${c.original.slice(3, 6)}-${c.original.slice(6)}` : c.original);
  const book = String(f.site_booking_url || '');
  const provider = /^https:\/\/([\w-]+\.)?calendly\.com\//i.test(book) ? 'Calendly' : /^https:\/\/(calendar\.google\.com|calendar\.app\.google)\//i.test(book) ? 'Google Calendar' : book ? 'Otro enlace' : '';
  const field = (c: Contact) => {
    const Icon = CONTACT_ICON[c.key] || Globe;
    return (
      <Field key={c.key} label={c.label} hint={c.original ? <>Actual en el sitio: <span className="font-medium text-stone-700">{f[c.key] || show(c)}</span></> : undefined}>
        <div className="relative"><Icon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
          <Input className="pl-9" value={f[c.key] || ''} placeholder={c.original ? show(c) : 'https://calendly.com/tu-usuario/30min'} inputMode={c.type === 'phone' ? 'tel' : c.type === 'email' ? 'email' : 'url'} onChange={(e) => setF({ ...f, [c.key]: e.target.value })} /></div>
      </Field>
    );
  };
  const bookingField = contact.find((c) => c.key === 'site_booking_url')!;
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title="Agenda de citas" subtitle="Todos los botones “Agendar” de la web abren tu página /agendar: primero guarda al cliente en el CRM y después le muestra tu calendario." />
        <div className="grid gap-5 px-5 pb-5 lg:grid-cols-[1fr_340px]">
          <div className="space-y-3">
            {field(bookingField)}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {provider ? <Badge tone="green" dot>Conectado: {provider}</Badge> : <Badge tone="gold" dot>Sin calendario: el cliente deja su horario preferido y te sale una tarea para llamarlo</Badge>}
              <span className="text-stone-400">·</span><span className="text-stone-500">{data.booking.visits30} visitas y {data.booking.leads30} leads en /agendar (30 días)</span>
              <a href="/agendar" target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-medium text-gold-700 hover:underline"><ExternalLink className="size-3.5" />Probar</a>
            </div>
          </div>
          <div className="rounded-xl bg-stone-50 p-4 text-sm text-stone-600 ring-1 ring-stone-200">
            <div className="mb-2 font-semibold text-ink-900">¿Qué enlace pego?</div>
            <p><span className="font-semibold">Calendly (recomendado):</span> el enlace de tu evento, por ejemplo <span className="font-mono text-xs">https://calendly.com/usuario/30min</span>. La cita se registra sola en el CRM y crea la tarea “Preparar la llamada”.</p>
            <p className="mt-2"><span className="font-semibold">Google Calendar:</span> en tu calendario → Agenda de citas → Compartir → copia el enlace. El cliente confirma con el botón “Ya agendé mi cita”.</p>
          </div>
        </div>
      </Card>
      <Card>
        <CardHeader title="Contacto y redes" subtitle="Llamadas y WhatsApp tienen cada uno su propio botón y su propio conteo. Se cambian en todas las páginas a la vez; deja vacío para usar el valor original." />
        <div className="grid gap-4 px-5 pb-5 md:grid-cols-2">{contact.filter((c) => c.key !== 'site_booking_url').map(field)}</div>
      </Card>
      <Card>
        <CardHeader title="Conexión con el CRM" />
        <div className="space-y-3 px-5 pb-5 text-sm text-stone-600">
          <label className="flex items-start gap-3"><input type="checkbox" checked={!!f.site_tools} onChange={(e) => setF({ ...f, site_tools: e.target.checked })} className="mt-0.5 size-4 accent-[#03002e]" />
            <span><span className="font-semibold text-ink-900">Mostrar “Herramientas gratis” en la web</span> (antes del pie de página): pre-calificación en 2 minutos, calculadora, agenda de citas y los programas especializados de tus embudos.</span></label>
          <ul className="grid gap-2 md:grid-cols-2">
            {['Formularios de la web → lead en el Pipeline con página de origen, programa, puntaje y campaña (UTM)', 'Realtors → se crean como aliados con sus tareas', 'Seguimiento automático (Embudos) arranca solo con cada lead', 'Si el cliente ya existe, no se duplica: se avisa con una tarea “volvió a escribir”'].map((x) => (
              <li key={x} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />{x}</li>
            ))}
          </ul>
        </div>
      </Card>
      <Card>
        <CardHeader title="Chat con IA en la web" subtitle="Un asistente virtual responde preguntas 24/7, se presenta como IA y convierte la conversación en lead solo si el visitante acepta ser contactado." />
        <div className="space-y-3 px-5 pb-5 text-sm text-stone-600">
          {!data.chat.ai && <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Para activarlo agrega la variable <code>ANTHROPIC_API_KEY</code> en Easypanel → Entorno (la clave nunca se pega en el chat ni aquí) y dale Implementar.</p>}
          <label className="flex items-start gap-3"><input type="checkbox" checked={!!f.ai_chat_enabled} onChange={(e) => setF({ ...f, ai_chat_enabled: e.target.checked })} className="mt-0.5 size-4 accent-[#03002e]" />
            <span><span className="font-semibold text-ink-900">Mostrar el chat en la web</span>{data.chat.ai ? ' · IA conectada ✓' : ' · se mostrará cuando la IA esté conectada'}. No pide datos sensibles, no promete tasas ni aprobaciones, y la conversación queda en la ficha del lead.</span></label>
        </div>
      </Card>
      <Card>
        <CardHeader title="Meta Pixel y Google Analytics 4" subtitle="Mide qué anuncios traen leads. Solo se cargan después de que el visitante acepta las cookies; cada formulario enviado cuenta como “Lead”." />
        <div className="grid gap-4 px-5 pb-5 md:grid-cols-2">
          <Field label="ID de Meta Pixel" hint="Administrador de eventos de Meta → Orígenes de datos. Solo números."><Input value={f.site_pixel_id || ''} onChange={(e) => setF({ ...f, site_pixel_id: e.target.value.replace(/\D/g, '') })} placeholder="123456789012345" /></Field>
          <Field label="ID de Google Analytics 4" hint="Analytics → Administrar → Flujos de datos → ID de medición."><Input value={f.site_ga4_id || ''} onChange={(e) => setF({ ...f, site_ga4_id: e.target.value.toUpperCase() })} placeholder="G-XXXXXXXXXX" /></Field>
        </div>
      </Card>
      <Card>
        <CardHeader title="Dominio propio" />
        <div className="space-y-2 px-5 pb-5 text-sm text-stone-600">
          {data.domain.webHost
            ? <p className="flex items-center gap-2"><Check className="size-4 text-emerald-600" />La web se muestra en <strong className="text-ink-900">https://{data.domain.webHost}</strong> y el CRM sigue en <strong className="text-ink-900">{data.domain.publicUrl}</strong>.</p>
            : <p>Hoy la web está en <strong className="text-ink-900">{data.domain.publicUrl}/web</strong>. Cuando conectes tu dominio:</p>}
          {!data.domain.webHost && <ol className="list-decimal space-y-1 pl-5">
            <li>En tu proveedor de dominio crea un registro <strong>A</strong> de <code>@</code> (y de <code>www</code>) hacia la IP de tu VPS.</li>
            <li>En Easypanel → servicio <code>tvl-crm</code> → Dominios, agrega <code>tonyvaldesloans.com</code> y <code>www.tonyvaldesloans.com</code> (puerto 3000).</li>
            <li>En Entorno agrega <code>WEB_HOST=tonyvaldesloans.com</code> y dale Implementar.</li>
          </ol>}
        </div>
      </Card>
      <div className="flex justify-end"><Button variant="primary" icon={<Save className="size-4" />} loading={busy} onClick={save}>Guardar y publicar</Button></div>
    </div>
  );
}

function ImagesTab({ pages, onSaved }: { pages: PageRow[]; onSaved: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const { data, refetch } = useQuery({ queryKey: ['site-images'], queryFn: () => api.get<Img[]>('/api/site/images') });
  const input = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  async function upload(file: File) {
    if (!target) return;
    if (file.size > 3 * 1024 * 1024) return toast('La imagen pesa más de 3 MB. Comprímela antes de subirla.', 'error');
    const fd = new FormData(); fd.append('file', file);
    setBusy(target);
    try { await api.post(`/api/site/images/${target}`, fd); toast('Imagen reemplazada y publicada ✓'); refetch(); onSaved(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); setTarget(null); }
  }
  async function restore(name: string) {
    if (!(await confirm({ title: 'Restaurar imagen original', text: 'Se volverá a mostrar la imagen del código original.', confirm: 'Restaurar' }))) return;
    await api.del(`/api/site/images/${name}`); toast('Imagen original restaurada'); refetch(); onSaved();
  }
  if (!data) return <PageLoader />;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2.5 rounded-xl bg-sky-50 px-4 py-2.5 text-sm text-sky-900"><Info className="size-4 shrink-0" />Usa imágenes del mismo formato y proporción que la original (PNG, JPG o WebP, máximo 3 MB). Si la imagen se usa en varias páginas, se cambia en todas.</div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f); }} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((img) => (
          <Card key={img.name} className="overflow-hidden">
            <div className="flex h-44 items-center justify-center bg-[repeating-conic-gradient(#f5f5f4_0_25%,#fff_0_50%)] bg-[length:16px_16px] p-3"><img src={img.url} alt="" className="max-h-full max-w-full object-contain" /></div>
            <div className="space-y-2 p-4">
              <div className="flex items-center gap-2"><span className="flex-1 truncate font-mono text-xs text-stone-500">{img.name}</span>{img.replaced ? <Badge tone="gold">Reemplazada</Badge> : <Badge tone="gray">Original</Badge>}</div>
              <div className="text-xs text-stone-500">En: {img.pages.map((p) => pages.find((x) => x.page === p)?.label || p).join(', ')} · {kb(img.replaced ? img.replaced_size || 0 : img.size)}</div>
              {img.replaced && <div className="text-xs text-stone-400">{img.by || '—'} · {fdatetime(img.updated_at)}</div>}
              <div className="flex gap-2 pt-1">
                <Button size="sm" variant="primary" icon={<ImageUp className="size-3.5" />} loading={busy === img.name} onClick={() => { setTarget(img.name); input.current?.click(); }}>Reemplazar</Button>
                {img.replaced && <Button size="sm" icon={<Undo2 className="size-3.5" />} onClick={() => restore(img.name)}>Original</Button>}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
