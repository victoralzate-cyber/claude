// Website panel screens beyond texts/images/contact: sections, buttons & links, announcement bar, reviews, custom CSS.
import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { ArrowDown, ArrowUp, Eye, EyeOff, ExternalLink, Info, Link2, Pencil, Plus, Save, Star, Trash2, Undo2 } from 'lucide-react';
import { api } from '../lib/api';
import { Badge, Button, Card, CardHeader, Empty, Field, Input, Modal, PageLoader, Select, Textarea, useConfirm, useToast } from '../components/ui';
import type { PageRow } from './sections';
import { usePanel } from './PanelApp';

type Section = { key: string; id: string | null; label: string; hidden: boolean };
type LinkRow = { href: string; value: string | null; labels: string[]; count: number; section: string };
type Layout = { sections: Section[]; links: LinkRow[] };
type Announce = { on: boolean; es: string; en: string; pt: string; link: string; style: 'gold' | 'dark' };
type Review = { id: number; name: string; city: string | null; rating: number; body: string; lang: string; source: string; published: number; sort: number };
type Extras = { announce: Announce; css: string; reviews: Review[]; site_reviews: boolean; review_url: string };

export const Hint = ({ children }: { children: ReactNode }) => <div className="flex items-start gap-2.5 rounded-xl bg-sky-50 px-4 py-2.5 text-sm text-sky-900"><Info className="mt-0.5 size-4 shrink-0" /><div>{children}</div></div>;

function usePage(pages: PageRow[]) {
  const [sp, setSp] = useSearchParams();
  const p = sp.get('p');
  const page = p && pages.some((x) => x.page === p) ? p : 'inicio';
  return [page, (v: string) => setSp({ p: v })] as const;
}
function PagePicker({ pages, page, setPage, right }: { pages: PageRow[]; page: string; setPage: (p: string) => void; right?: ReactNode }) {
  return (
    <Card className="flex flex-wrap items-end gap-3 p-4">
      <Field label="Página" className="w-60"><Select value={page} onChange={(e) => setPage(e.target.value)}>{pages.map((p) => <option key={p.page} value={p.page}>{p.label}</option>)}</Select></Field>
      <div className="flex-1" />
      {right}
    </Card>
  );
}
const pageUrl = (pages: PageRow[], page: string) => pages.find((p) => p.page === page)?.url || '/web';

// ---------- sections ----------
export function SectionsPage({ pages }: { pages: PageRow[] }) {
  const [page, setPage] = usePage(pages);
  const toast = useToast(); const confirm = useConfirm();
  const { data, refetch } = useQuery({ queryKey: ['site-layout', page], queryFn: () => api.get<Layout>(`/api/site/pages/${page}/layout`) });
  const [list, setList] = useState<Section[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setList(data.sections); }, [data]);
  const dirty = !!data && JSON.stringify(list) !== JSON.stringify(data.sections);
  const move = (i: number, d: number) => { const l = [...list]; const [x] = l.splice(i, 1); l.splice(i + d, 0, x); setList(l); };
  async function save(body: { order: string[]; hidden: string[] }, msg: string) {
    setBusy(true);
    try { await api.put(`/api/site/pages/${page}/layout`, body); toast(msg); refetch(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const url = pageUrl(pages, page);
  return (
    <div className="space-y-4">
      <PagePicker pages={pages} page={page} setPage={setPage} right={<a href={url} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 pb-2 text-sm font-medium text-gold-700 hover:underline"><Eye className="size-4" />Ver página</a>} />
      <Hint>Usa las flechas para cambiar el orden y el ojo para ocultar o mostrar una sección. Los cambios se publican al pulsar <strong>Guardar y publicar</strong>. Si ocultas una sección, revisa en <strong>Botones y enlaces</strong> que ningún botón del menú apunte a ella.</Hint>
      {!data ? <PageLoader /> : !list.length ? <Card><Empty title="Esta página no tiene secciones" text="Las páginas legales se editan desde Textos y SEO." /></Card> : (
        <Card>
          <ul className="divide-y divide-stone-100">
            {list.map((s, i) => (
              <li key={s.key} className={clsx('flex items-center gap-3 px-5 py-3', s.hidden && 'bg-stone-50')}>
                <span className="w-6 text-center font-display text-sm font-bold text-stone-400 tabular">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className={clsx('truncate font-semibold', s.hidden ? 'text-stone-400 line-through' : 'text-ink-900')}>{s.label}</div>
                  <div className="text-xs text-stone-400">{s.id ? `#${s.id}` : 'Sin ancla'}</div>
                </div>
                {s.hidden ? <Badge tone="gray">Oculta</Badge> : <Badge tone="green">Visible</Badge>}
                <div className="flex gap-1">
                  <Button size="sm" aria-label="Subir" icon={<ArrowUp className="size-3.5" />} disabled={i === 0} onClick={() => move(i, -1)} />
                  <Button size="sm" aria-label="Bajar" icon={<ArrowDown className="size-3.5" />} disabled={i === list.length - 1} onClick={() => move(i, 1)} />
                  <Button size="sm" aria-label={s.hidden ? 'Mostrar' : 'Ocultar'} icon={s.hidden ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />} onClick={() => setList(list.map((x) => (x.key === s.key ? { ...x, hidden: !x.hidden } : x)))} />
                  {s.id && !s.hidden && <a href={`${url}#${s.id}`} target="_blank" rel="noopener"><Button size="sm" aria-label="Ver sección" icon={<ExternalLink className="size-3.5" />} /></a>}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap justify-end gap-2 border-t border-stone-100 px-5 py-3">
            <Button icon={<Undo2 className="size-4" />} disabled={busy} onClick={async () => { if (await confirm({ title: 'Volver al diseño original', text: 'Todas las secciones vuelven a mostrarse en su orden original.', confirm: 'Restaurar' })) save({ order: [], hidden: [] }, 'Orden original restaurado'); }}>Orden original</Button>
            {dirty && <Button onClick={() => setList(data.sections)}>Descartar</Button>}
            <Button variant="primary" icon={<Save className="size-4" />} loading={busy} disabled={!dirty} onClick={() => save({ order: list.map((s) => s.key), hidden: list.filter((s) => s.hidden).map((s) => s.key) }, 'Secciones publicadas ✓')}>Guardar y publicar</Button>
          </div>
        </Card>
      )}
    </div>
  );
}

// ---------- buttons & links ----------
const SUGGEST = [
  ['/apply', 'Pre-calificación (formulario del CRM)'], ['/agendar', 'Agendar cita'], ['/calculadora', 'Calculadora de pagos'], ['/alerta-tasa', 'Alerta de tasa'],
  ['/guia/primera-casa', 'Guía: primera casa'], ['/web', 'Inicio'], ['/web/inversionistas', 'Página Inversionistas'], ['/web/realtors', 'Página Realtors'],
  ['/web/primeros-compradores', 'Página Primeros compradores'], ['#contacto', 'Sección de contacto de la misma página'],
];
export function LinksPage({ pages }: { pages: PageRow[] }) {
  const [page, setPage] = usePage(pages);
  const [q, setQ] = useState('');
  const { data, refetch } = useQuery({ queryKey: ['site-layout', page], queryFn: () => api.get<Layout>(`/api/site/pages/${page}/layout`) });
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const shown = (data?.links || []).filter((l) => !q || norm(l.href + ' ' + (l.value || '') + ' ' + l.labels.join(' ')).includes(norm(q)));
  const groups = [...new Set(shown.map((l) => l.section))].map((s) => [s, shown.filter((l) => l.section === s)] as const);
  return (
    <div className="space-y-4">
      <PagePicker pages={pages} page={page} setPage={setPage} right={<Field label="Buscar" className="min-w-56"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Texto del botón o enlace…" /></Field>} />
      <Hint>Cada fila es un destino: si varios botones llevan al mismo lugar, se cambian juntos. Teléfono, WhatsApp, correo, redes y “Agendar” se cambian en <strong>Contacto y conexiones</strong>. Puedes usar un enlace completo (<code>https://…</code>), una página del sitio (<code>/web/realtors</code>) o una sección (<code>#faq</code>).</Hint>
      <datalist id="tvl-links">{SUGGEST.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</datalist>
      {!data ? <PageLoader /> : !groups.length ? <Card><Empty icon={<Link2 className="size-6" />} title="Sin enlaces" text="No hay botones o enlaces que coincidan." /></Card> : groups.map(([s, list]) => (
        <Card key={s}>
          <CardHeader title={<span className="capitalize">{s.replace(/-/g, ' ')}</span>} subtitle={`${list.length} destinos`} />
          <div className="divide-y divide-stone-100">{list.map((l) => <LinkEdit key={l.href} l={l} page={page} onSaved={refetch} />)}</div>
        </Card>
      ))}
    </div>
  );
}
function LinkEdit({ l, page, onSaved }: { l: LinkRow; page: string; onSaved: () => void }) {
  const toast = useToast();
  const [v, setV] = useState(l.value || '');
  const [busy, setBusy] = useState(false);
  useEffect(() => setV(l.value || ''), [l.value]);
  async function save(to: string) {
    setBusy(true);
    try { await api.put(`/api/site/pages/${page}/layout`, { links: { [l.href]: to } }); toast(to ? 'Enlace publicado ✓' : 'Enlace original restaurado'); onSaved(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <div className="grid gap-3 px-5 py-3 lg:grid-cols-[1fr_minmax(280px,420px)] lg:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap gap-1.5">{l.labels.map((x) => <span key={x} className="rounded-md bg-stone-100 px-2 py-0.5 text-[13px] font-medium text-ink-900">{x}</span>)}{l.count > l.labels.length && <span className="text-xs text-stone-400">+{l.count - l.labels.length}</span>}</div>
        <div className="mt-1 truncate font-mono text-[11px] text-stone-400">{l.value ? <><s>{l.href}</s> → <span className="text-gold-700">{l.value}</span></> : l.href}</div>
      </div>
      <div className="flex gap-2">
        <Input list="tvl-links" value={v} onChange={(e) => setV(e.target.value)} placeholder={l.href} aria-label="Nuevo destino" className="font-mono text-[13px]" />
        <Button size="sm" variant="primary" className="h-10" loading={busy} disabled={!v.trim() || v.trim() === (l.value || '')} onClick={() => save(v.trim())} aria-label="Guardar" icon={<Save className="size-3.5" />} />
        {l.value && <Button size="sm" className="h-10" disabled={busy} onClick={() => save('')} aria-label="Restaurar original" icon={<Undo2 className="size-3.5" />} />}
      </div>
    </div>
  );
}

// ---------- announcement bar ----------
function useExtras() { return useQuery({ queryKey: ['site-extras'], queryFn: () => api.get<Extras>('/api/site/extras') }); }
export function AnnouncePage() {
  const { data, refetch } = useExtras();
  const toast = useToast();
  const [a, setA] = useState<Announce | null>(null);
  const [lang, setLang] = useState<'es' | 'en' | 'pt'>('es');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setA(data.announce); }, [data]);
  if (!a) return <PageLoader />;
  async function save() {
    setBusy(true);
    try { await api.put('/api/site/extras', { announce: a }); toast(a!.on ? 'Anuncio publicado en todas las páginas ✓' : 'Anuncio guardado (apagado)'); refetch(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const text = a[lang] || a.es;
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
      <Card>
        <CardHeader title="Contenido del anuncio" subtitle="Aparece arriba del menú en todas las páginas, en el idioma que elija el visitante." />
        <div className="space-y-4 px-5 pb-5">
          <label className="flex items-center gap-3 text-sm font-semibold text-ink-900"><input type="checkbox" className="size-4 accent-[#03002e]" checked={a.on} onChange={(e) => setA({ ...a, on: e.target.checked })} />Mostrar la barra de anuncio</label>
          <Field label="Texto en español" hint={`${a.es.length}/200`}><Input maxLength={200} value={a.es} onChange={(e) => setA({ ...a, es: e.target.value })} placeholder="🏡 Taller gratis para compradores primerizos — sábado 10 a. m." /></Field>
          <Field label="Texto en inglés (opcional)" hint="Si lo dejas vacío se muestra el de español."><Input maxLength={200} value={a.en} onChange={(e) => setA({ ...a, en: e.target.value })} /></Field>
          <Field label="Texto en portugués (opcional)"><Input maxLength={200} value={a.pt} onChange={(e) => setA({ ...a, pt: e.target.value })} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Enlace al hacer clic (opcional)"><Input list="tvl-links" value={a.link} onChange={(e) => setA({ ...a, link: e.target.value })} placeholder="/agendar o https://…" /></Field>
            <Field label="Estilo"><Select value={a.style} onChange={(e) => setA({ ...a, style: e.target.value as Announce['style'] })}><option value="gold">Dorado</option><option value="dark">Azul marino</option></Select></Field>
          </div>
          <datalist id="tvl-links">{SUGGEST.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</datalist>
          <div className="flex justify-end"><Button variant="primary" icon={<Save className="size-4" />} loading={busy} onClick={save}>Guardar y publicar</Button></div>
        </div>
      </Card>
      <Card className="h-fit">
        <CardHeader title="Vista previa" action={<div className="flex gap-1">{(['es', 'en', 'pt'] as const).map((l) => <button key={l} onClick={() => setLang(l)} className={clsx('rounded-md px-2 py-1 text-xs font-bold uppercase', lang === l ? 'bg-ink-950 text-white' : 'text-stone-500 hover:bg-stone-100')}>{l}</button>)}</div>} />
        <div className="px-5 pb-5">
          <div className="overflow-hidden rounded-xl ring-1 ring-stone-200">
            <div className={clsx('px-3 py-2 text-center text-[13px] font-semibold', a.style === 'dark' ? 'bg-[#03002E] text-[#F4E478]' : 'bg-[linear-gradient(90deg,#B07908,#D9B23F_50%,#F4E478)] text-[#03002E]', !a.on && 'opacity-40')}>{text || 'Escribe el texto del anuncio'}{a.link && ' →'}</div>
            <div className="flex h-10 items-center bg-[#03002E]/95 px-3"><div className="h-3 w-24 rounded bg-white/30" /><div className="ml-auto h-3 w-32 rounded bg-white/15" /></div>
            <div className="h-24 bg-[#03002E]" />
          </div>
          {!a.on && <p className="mt-2 text-xs text-stone-500">Apagado: no se muestra en el sitio.</p>}
        </div>
      </Card>
    </div>
  );
}

// ---------- reviews ----------
const emptyReview = { name: '', city: '', rating: 5, body: '', lang: 'es', source: 'Google', published: 1, sort: 0 };
export function ReviewsPage() {
  const { data, refetch } = useExtras();
  const toast = useToast(); const confirm = useConfirm();
  const [edit, setEdit] = useState<(typeof emptyReview & { id?: number }) | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  if (!data) return <PageLoader />;
  const put = async (body: object, msg: string) => { try { await api.put('/api/site/extras', body); toast(msg); refetch(); } catch (e: any) { toast(e.message, 'error'); } };
  async function submit() {
    try { if (edit!.id) await api.put(`/api/site/reviews/${edit!.id}`, edit); else await api.post('/api/site/reviews', edit); setEdit(null); refetch(); toast('Reseña publicada ✓'); }
    catch (e: any) { toast(e.message, 'error'); }
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <Card className="h-fit p-5">
        <CardHeader title="En la página web" className="mb-3 p-0" />
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="size-4 accent-[#03002e]" checked={data.site_reviews} onChange={(e) => put({ site_reviews: e.target.checked }, e.target.checked ? 'Reseñas visibles en la web' : 'Reseñas ocultas en la web')} />Mostrar las reseñas publicadas (hasta 6, antes del pie de página)</label>
        <div className="mt-4 space-y-2">
          <Field label="Link de reseñas de Google" hint="Google Business → “Pedir reseñas”."><Input value={url ?? data.review_url} onChange={(e) => setUrl(e.target.value)} placeholder="https://g.page/r/…" /></Field>
          <Button variant="primary" className="w-full" disabled={url == null || url === data.review_url} onClick={() => put({ review_url: url }, 'Link guardado')}>Guardar link</Button>
        </div>
        <p className="mt-4 text-xs text-stone-500">Usa reseñas reales de tus clientes (Google, Zillow, Facebook) y con su permiso. El orden: número más bajo primero.</p>
      </Card>
      <Card>
        <CardHeader title="Reseñas" action={<Button size="sm" variant="primary" icon={<Plus className="size-4" />} onClick={() => setEdit({ ...emptyReview })}>Agregar</Button>} />
        {data.reviews.length ? <ul className="divide-y divide-stone-100">{data.reviews.map((r) => (
          <li key={r.id} className="flex gap-3 px-5 py-4">
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2"><strong>{r.name}</strong>{r.city && <span className="text-sm text-stone-500">· {r.city}</span>}<span className="text-gold-600">{'★'.repeat(r.rating)}</span><Badge>{r.source}</Badge>{!r.published && <Badge tone="gray">Oculta</Badge>}</div>
              <p className="mt-1 text-sm text-stone-700">{r.body}</p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button aria-label={r.published ? 'Ocultar' : 'Publicar'} title={r.published ? 'Ocultar' : 'Publicar'} className="rounded p-1.5 text-stone-400 hover:bg-stone-100" onClick={async () => { await api.put(`/api/site/reviews/${r.id}`, { ...r, published: r.published ? 0 : 1 }); refetch(); }}>{r.published ? <Eye className="size-4" /> : <EyeOff className="size-4" />}</button>
              <button aria-label="Editar" title="Editar" className="rounded p-1.5 text-stone-400 hover:bg-stone-100" onClick={() => setEdit({ ...r, city: r.city || '' })}><Pencil className="size-4" /></button>
              <button aria-label="Borrar" title="Borrar" className="rounded p-1.5 text-stone-400 hover:bg-stone-100 hover:text-red-600" onClick={async () => { if (await confirm({ title: '¿Borrar esta reseña?', danger: true })) { await api.del(`/api/site/reviews/${r.id}`); refetch(); } }}><Trash2 className="size-4" /></button>
            </div>
          </li>))}</ul> : <Empty icon={<Star className="size-6" />} title="Aún no hay reseñas" text="Agrega las reseñas de tus clientes para mostrarlas en la web." />}
      </Card>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar reseña' : 'Nueva reseña'} footer={<><Button onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" onClick={submit}>Guardar y publicar</Button></>}>
        {edit && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nombre del cliente"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="María G." /></Field>
          <Field label="Ciudad (opcional)"><Input value={edit.city} onChange={(e) => setEdit({ ...edit, city: e.target.value })} placeholder="Orlando, FL" /></Field>
          <Field label="Estrellas"><Select value={edit.rating} onChange={(e) => setEdit({ ...edit, rating: Number(e.target.value) })}>{[5, 4, 3].map((n) => <option key={n} value={n}>{'★'.repeat(n)}</option>)}</Select></Field>
          <Field label="Fuente"><Select value={edit.source} onChange={(e) => setEdit({ ...edit, source: e.target.value })}>{['Google', 'Zillow', 'Facebook', 'Yelp', 'Cliente'].map((s) => <option key={s}>{s}</option>)}</Select></Field>
          <Field label="Orden" hint="1 = primera"><Input type="number" value={edit.sort} onChange={(e) => setEdit({ ...edit, sort: Number(e.target.value) })} /></Field>
          <Field label="Estado"><Select value={edit.published} onChange={(e) => setEdit({ ...edit, published: Number(e.target.value) })}><option value={1}>Publicada</option><option value={0}>Oculta</option></Select></Field>
          <Field label="Reseña" className="sm:col-span-2"><Textarea rows={5} value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} /></Field>
        </div>}
      </Modal>
    </div>
  );
}

// ---------- custom CSS ----------
const SNIPPETS: [string, string][] = [
  ['Botones dorados más redondos', '#tvl .btn { border-radius: 999px; }'],
  ['Títulos un poco más grandes', '#tvl .section-head h2 { font-size: clamp(2rem, 4vw, 3rem); }'],
  ['Menos espacio entre secciones', '#tvl section { padding-top: 64px; padding-bottom: 64px; }'],
  ['Ocultar el botón flotante de WhatsApp', '#tvl .wa-float { display: none; }'],
];
export function StylesPage() {
  const { data, refetch } = useExtras();
  const toast = useToast();
  const [css, setCss] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!data) return <PageLoader />;
  const v = css ?? data.css;
  async function save(value: string) {
    setBusy(true);
    try { await api.put('/api/site/extras', { css: value }); toast(value.trim() ? 'Estilos publicados ✓' : 'Estilos personalizados quitados'); setCss(null); refetch(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <Card>
        <CardHeader title="CSS personalizado" subtitle="Se aplica en todas las páginas después del diseño original. Si algo se ve mal, borra el código y guarda." />
        <div className="space-y-3 px-5 pb-5">
          <Textarea rows={16} spellCheck={false} value={v} onChange={(e) => setCss(e.target.value)} className="font-mono text-[13px]" placeholder={'#tvl .btn {\n  border-radius: 999px;\n}'} />
          <div className="flex flex-wrap justify-end gap-2">
            {data.css && <Button icon={<Undo2 className="size-4" />} disabled={busy} onClick={() => save('')}>Quitar todo</Button>}
            <Button variant="primary" icon={<Save className="size-4" />} loading={busy} disabled={v === data.css} onClick={() => save(v)}>Guardar y publicar</Button>
          </div>
        </div>
      </Card>
      <Card className="h-fit">
        <CardHeader title="Ejemplos" subtitle="Clic para agregarlo al código" />
        <div className="space-y-2 px-5 pb-5">
          {SNIPPETS.map(([l, c]) => <button key={l} onClick={() => setCss((v ? v.trimEnd() + '\n' : '') + c + '\n')} className="block w-full rounded-lg px-3 py-2 text-left text-sm ring-1 ring-stone-200 hover:bg-stone-50"><div className="font-semibold text-ink-900">{l}</div><div className="mt-0.5 truncate font-mono text-[11px] text-stone-500">{c}</div></button>)}
          <p className="pt-2 text-xs text-stone-500">Colores de la marca: azul <code>#03002E</code> y dorado <code>#D9B23F</code>. No se permiten <code>@import</code> ni scripts.</p>
        </div>
      </Card>
    </div>
  );
}

// ---------- my account & panel users ----------
type PUser = { id: number; username: string; name: string; email: string; owner: boolean; active: boolean; last_login_at: string | null };
export function AccountPage() {
  const { user, setUser } = usePanel();
  const toast = useToast();
  const [me, setMe] = useState({ name: user!.name, email: user!.email || '' });
  async function saveMe() {
    try { const r = await api.patch('/api/panel/me', me); setUser(r.user); toast('Datos guardados ✓'); } catch (e: any) { toast(e.message, 'error'); }
  }
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  async function change() {
    if (pw.new_password !== pw.confirm) return toast('Las contraseñas no coinciden', 'error');
    setBusy(true);
    try { await api.post('/api/panel/password', pw); setPw({ current_password: '', new_password: '', confirm: '' }); toast('Contraseña actualizada. Se cerraron tus otras sesiones.'); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title="Mis datos" subtitle="Tu correo sirve para recuperar la contraseña con “¿Olvidaste tu contraseña?”." />
        <div className="grid gap-4 px-5 pb-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label="Nombre"><Input value={me.name} onChange={(e) => setMe({ ...me, name: e.target.value })} /></Field>
          <Field label="Correo para recuperar la contraseña"><Input type="email" value={me.email} onChange={(e) => setMe({ ...me, email: e.target.value })} placeholder="tu@correo.com" /></Field>
          <Button variant="primary" onClick={saveMe} disabled={me.name === user!.name && me.email === (user!.email || '')}>Guardar</Button>
        </div>
        {!user!.email && <p className="mx-5 mb-5 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Agrega tu correo: sin él no podrás recuperar la contraseña por tu cuenta.</p>}
      </Card>
      <Card>
        <CardHeader title="Cambiar mi contraseña" subtitle={<>Usuario: <strong className="text-ink-900">{user!.username}</strong> · mínimo 10 caracteres, con letras y números.</>} />
        <div className="grid gap-4 px-5 pb-5 sm:grid-cols-3">
          <Field label="Contraseña actual"><Input type="password" autoComplete="current-password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} /></Field>
          <Field label="Nueva"><Input type="password" autoComplete="new-password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} /></Field>
          <Field label="Confirmar nueva"><Input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
          <div className="flex justify-end sm:col-span-3"><Button variant="primary" loading={busy} disabled={!pw.current_password || !pw.new_password} onClick={change}>Cambiar contraseña</Button></div>
        </div>
      </Card>
      {user!.owner && <PanelUsers />}
    </div>
  );
}
function PanelUsers() {
  const { user } = usePanel();
  const toast = useToast(); const confirm = useConfirm();
  const { data, refetch } = useQuery({ queryKey: ['panel-users'], queryFn: () => api.get<PUser[]>('/api/panel/users') });
  const [edit, setEdit] = useState<{ id?: number; username: string; name: string; email: string; password: string; owner: boolean } | null>(null);
  async function submit() {
    try {
      if (edit!.id) await api.patch(`/api/panel/users/${edit!.id}`, { name: edit!.name, email: edit!.email, owner: edit!.owner, ...(edit!.password ? { password: edit!.password } : {}) });
      else await api.post('/api/panel/users', edit);
      setEdit(null); refetch(); toast('Usuario guardado ✓');
    } catch (e: any) { toast(e.message, 'error'); }
  }
  const patch = async (u: PUser, body: object, msg: string) => { try { await api.patch(`/api/panel/users/${u.id}`, body); refetch(); toast(msg); } catch (e: any) { toast(e.message, 'error'); } };
  return (
    <Card>
      <CardHeader title="Usuarios del panel" subtitle="Personas que pueden entrar a administrar la página web. No tienen acceso al CRM." action={<Button size="sm" variant="primary" icon={<Plus className="size-4" />} onClick={() => setEdit({ username: '', name: '', email: '', password: '', owner: false })}>Nuevo usuario</Button>} />
      {!data ? <PageLoader /> : <ul className="divide-y divide-stone-100">{data.map((u) => (
        <li key={u.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><strong>{u.name}</strong><span className="font-mono text-xs text-stone-500">{u.username}</span>{u.email && <span className="text-xs text-stone-500">· {u.email}</span>}{u.owner ? <Badge tone="gold">Administrador</Badge> : <Badge>Editor</Badge>}{!u.active && <Badge tone="gray">Desactivado</Badge>}</div>
            <div className="text-xs text-stone-400">{u.last_login_at ? `Último ingreso: ${u.last_login_at.replace('T', ' ').slice(0, 16)}` : 'Aún no ha ingresado'}</div>
          </div>
          <Button size="sm" icon={<Pencil className="size-3.5" />} onClick={() => setEdit({ id: u.id, username: u.username, name: u.name, email: u.email || '', password: '', owner: u.owner })}>Editar</Button>
          {u.id !== user!.id && <Button size="sm" onClick={() => patch(u, { active: !u.active }, u.active ? 'Usuario desactivado' : 'Usuario activado')}>{u.active ? 'Desactivar' : 'Activar'}</Button>}
          {u.id !== user!.id && <Button size="sm" aria-label="Borrar" icon={<Trash2 className="size-3.5" />} onClick={async () => { if (await confirm({ title: `¿Borrar a ${u.name}?`, text: 'Ya no podrá entrar al panel.', danger: true })) { await api.del(`/api/panel/users/${u.id}`); refetch(); } }} />}
        </li>
      ))}</ul>}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar usuario' : 'Nuevo usuario del panel'} footer={<><Button onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" onClick={submit}>Guardar</Button></>}>
        {edit && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nombre"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Ana Pérez" /></Field>
          <Field label="Usuario" hint="Sin espacios. Con esto inicia sesión."><Input value={edit.username} disabled={!!edit.id} autoCapitalize="none" onChange={(e) => setEdit({ ...edit, username: e.target.value.trim() })} placeholder="ana.web" /></Field>
          <Field label="Correo (para recuperar la contraseña)" className="sm:col-span-2"><Input type="email" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} placeholder="ana@correo.com" /></Field>
          <Field label={edit.id ? 'Nueva contraseña (opcional)' : 'Contraseña'} hint="Mínimo 10 caracteres, letras y números." className="sm:col-span-2"><Input type="password" autoComplete="new-password" value={edit.password} onChange={(e) => setEdit({ ...edit, password: e.target.value })} /></Field>
          {edit.id !== user!.id && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" className="size-4 accent-[#03002e]" checked={edit.owner} onChange={(e) => setEdit({ ...edit, owner: e.target.checked })} />Administrador del panel (puede crear y quitar usuarios)</label>}
        </div>}
      </Modal>
    </Card>
  );
}
