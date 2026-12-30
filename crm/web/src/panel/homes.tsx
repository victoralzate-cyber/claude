// Website panel → Homes: the property catalog (/web/homes) and one 4-step funnel per property.
// Each property is a funnel: create, edit (photos, description, data), duplicate, turn on/off, mark as sold.
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { AlertTriangle, ArrowLeft, ArrowRight, Copy, CopyPlus, ExternalLink, Home, ImagePlus, Pencil, Plus, Save, Star, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { Badge, Button, Card, CardHeader, Field, Input, PageLoader, Select, Switch, Textarea, copyText, useConfirm, useToast } from '../components/ui';
import { Hint } from './extras';

type Pair = { es: string; en: string };
type HomeData = {
  title: Pair; subtitle: Pair; description: Pair; features: Pair; badge: Pair; price: number | null; type: string; beds: number | null; baths: number | null;
  sqft: number | null; lot: number | null; year: number | null; units: number | null; street: string; city: string; state: string; zip: string; show_address: boolean;
  strategies: string[]; arv: number | null; rehab: number | null; rent: number | null; photos: string[]; video: string; listed_by: string;
  form_title: Pair; form_text: Pair; plan_text: Pair; cita_text: Pair;
};
type HomeRow = { id: number; slug: string; status: 'available' | 'pending' | 'sold'; active: boolean; data: HomeData; stats: Record<string, number>; created_by?: string; updated_at: string };
type PageCfg = { on: boolean; hero: string; show_sold: boolean; alert_box: boolean; badge: Pair; title: Pair; text: Pair };
type Data = { page: PageCfg; homes: HomeRow[]; steps: { key: string; name: string; path: string }[]; statuses: Record<string, string>; types: Record<string, string>; strategies: Record<string, string> };

const money = (n: number | null) => (n == null ? 'Sin precio' : '$' + Math.round(n).toLocaleString('en-US'));
const img = (n: string) => `/web/assets/img/${n}`;

export function HomesPage() {
  const { data, refetch } = useQuery({ queryKey: ['site-homes'], queryFn: () => api.get<Data>('/api/site/homes') });
  const [tab, setTab] = useState<'props' | 'portada'>('props');
  const [editing, setEditing] = useState<number | null>(null);
  if (!data) return <PageLoader />;
  const current = data.homes.find((h) => h.id === editing);
  if (current) return <Editor key={current.id} home={current} data={data} onClose={() => { setEditing(null); refetch(); }} onSaved={refetch} />;
  return (
    <div className="space-y-5">
      <Card className="flex flex-wrap items-center gap-4 p-5">
        <div className="flex size-11 items-center justify-center rounded-xl bg-brand-navy text-gold-300"><Home className="size-5" /></div>
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold text-ink-950">{data.page.on ? 'Homes está publicado en tu web' : 'Homes está apagado'}</p>
          <p className="text-sm text-stone-500">{data.page.on ? 'La pestaña “Homes” aparece en el menú y cada propiedad activa tiene su embudo.' : 'Carga tus propiedades y enciéndelo en la pestaña Portada cuando esté listo.'}</p>
        </div>
        <a href="/web/homes" target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-900 hover:underline"><ExternalLink className="size-4" /> Ver catálogo</a>
      </Card>
      <div className="flex gap-1 rounded-xl bg-stone-100 p-1 text-sm font-semibold sm:w-fit">
        {([['props', `Propiedades (${data.homes.length})`], ['portada', 'Portada de Homes']] as const).map(([k, t]) => (
          <button key={k} onClick={() => setTab(k)} className={clsx('rounded-lg px-4 py-2', tab === k ? 'bg-white text-ink-950 shadow-sm' : 'text-stone-500 hover:text-ink-900')}>{t}</button>
        ))}
      </div>
      {tab === 'props' ? <PropertyList data={data} refetch={refetch} onEdit={setEditing} /> : <Portada data={data} refetch={refetch} />}
    </div>
  );
}

function PropertyList({ data, refetch, onEdit }: { data: Data; refetch: () => void; onEdit: (id: number) => void }) {
  const toast = useToast(); const confirm = useConfirm();
  const origin = window.location.origin;
  async function create() {
    try { const r = await api.post<{ home: HomeRow }>('/api/site/homes', { title: 'Nueva propiedad' }); await refetch(); onEdit(r.home.id); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function examples() {
    if (!(await confirm({ title: '¿Cargar 4 propiedades de ejemplo?', text: 'Se publican en la web con fotos y textos de ejemplo, sin precio ni dirección, y se enciende Homes en el menú. Después edítalas con tus datos reales o elimínalas.', confirm: 'Cargar ejemplos' }))) return;
    try { const r = await api.post<{ created: number }>('/api/site/homes/examples'); toast(`${r.created} propiedades de ejemplo publicadas en la web`); refetch(); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function toggle(h: HomeRow, active: boolean) {
    try { await api.put(`/api/site/homes/${h.id}`, { active }); toast(active ? 'Propiedad publicada ✓' : 'Propiedad oculta'); refetch(); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function status(h: HomeRow, s: string) {
    try { await api.put(`/api/site/homes/${h.id}`, { status: s }); toast(`Marcada como ${data.statuses[s].toLowerCase()}`); refetch(); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function duplicate(h: HomeRow) {
    try { const r = await api.post<{ home: HomeRow }>(`/api/site/homes/${h.id}/duplicate`); toast('Embudo duplicado: queda oculto hasta que lo actives'); await refetch(); onEdit(r.home.id); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function remove(h: HomeRow) {
    if (!(await confirm({ title: `¿Eliminar "${h.data.title.es}"?`, text: 'Se borran la propiedad, sus fotos y su embudo. Los leads que ya llegaron se quedan en el CRM.', confirm: 'Eliminar', danger: true }))) return;
    try { await api.del(`/api/site/homes/${h.id}`); toast('Propiedad eliminada'); refetch(); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function move(i: number, dir: -1 | 1) {
    const ids = data.homes.map((h) => h.id); const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await api.put('/api/site/homes-order', { ids }); refetch();
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Hint>Cada propiedad es un embudo de 4 pasos. El cliente la ve en el catálogo, entra a su landing, se precalifica (el lead entra al CRM con la propiedad), ve su plan y agenda la cita.</Hint>
        <Button icon={<ImagePlus className="size-4" />} onClick={examples} className="ml-auto">Cargar ejemplos</Button>
        <Button variant="primary" icon={<Plus className="size-4" />} onClick={create}>Nueva propiedad</Button>
      </div>
      {!data.homes.length && (
        <Card className="p-10 text-center">
          <p className="text-4xl">🏡</p><p className="mt-3 font-bold text-ink-950">Todavía no tienes propiedades</p>
          <p className="mt-1 text-sm text-stone-500">Crea la primera: sube fotos, escribe la descripción y actívala.</p>
          <div className="mt-4 flex justify-center gap-2"><Button variant="primary" icon={<Plus className="size-4" />} onClick={create}>Nueva propiedad</Button><Button icon={<ImagePlus className="size-4" />} onClick={examples}>Cargar ejemplos</Button></div>
        </Card>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        {data.homes.map((h, i) => (
          <Card key={h.id} className={h.active ? '' : 'opacity-80'}>
            <div className="flex items-start gap-4 px-5 pt-4 pb-3">
              <button onClick={() => onEdit(h.id)} className="h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-stone-100" aria-label="Editar">
                {h.data.photos[0] ? <img src={img(h.data.photos[0])} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-2xl">🏠</span>}
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold text-ink-950">{h.data.title.es || 'Sin título'}</p>
                <p className="text-sm text-stone-500">{money(h.data.price)}{h.data.city && ` · ${h.data.city}, ${h.data.state}`}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <Select value={h.status} onChange={(e) => status(h, e.target.value)} className="!h-8 !w-auto !py-0 text-xs">{Object.entries(data.statuses).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
                  <span className="text-xs text-stone-500">{h.data.photos.length} fotos</span>
                  {h.stats.lead > 0 && <Badge tone="green">{h.stats.lead} leads</Badge>}
                </div>
              </div>
              <div className="flex flex-col items-end gap-1"><Switch on={h.active} onChange={(v) => toggle(h, v)} /></div>
            </div>
            <div className="divide-y divide-stone-100 border-t border-stone-100">
              {data.steps.map((s, k) => {
                const url = `/web/homes/${h.slug}${s.path}`;
                return (
                  <div key={s.key} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-stone-100 text-[11px] font-bold text-stone-600">{k + 1}</span>
                    <div className="min-w-0 flex-1"><div className="font-semibold text-ink-900">{s.name}</div><div className="truncate text-xs text-stone-500">{url}</div></div>
                    <div className="hidden text-xs text-stone-500 tabular sm:block">{h.stats[s.key] || 0} visitas</div>
                    <button className="rounded-md p-1.5 text-stone-500 hover:bg-stone-100" title="Copiar enlace" aria-label={`Copiar enlace de ${s.name}`} onClick={() => copyText(origin + url, toast)}><Copy className="size-4" /></button>
                    <a className="rounded-md p-1.5 text-stone-500 hover:bg-stone-100" href={url} target="_blank" rel="noopener" title="Abrir" aria-label={`Abrir ${s.name}`}><ExternalLink className="size-4" /></a>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 px-5 py-3">
              <button className="rounded-md p-1.5 text-stone-400 hover:bg-stone-100 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} title="Subir en el catálogo" aria-label="Subir"><ArrowLeft className="size-4 rotate-90" /></button>
              <button className="rounded-md p-1.5 text-stone-400 hover:bg-stone-100 disabled:opacity-30" disabled={i === data.homes.length - 1} onClick={() => move(i, 1)} title="Bajar en el catálogo" aria-label="Bajar"><ArrowRight className="size-4 rotate-90" /></button>
              <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => remove(h)} className="ml-auto">Eliminar</Button>
              <Button size="sm" icon={<CopyPlus className="size-4" />} onClick={() => duplicate(h)}>Duplicar embudo</Button>
              <Button size="sm" variant="primary" icon={<Pencil className="size-4" />} onClick={() => onEdit(h.id)}>Editar</Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function PairInput({ label, value, onChange, lang, max, rows, placeholder, hint }: { label: string; value: Pair; onChange: (v: Pair) => void; lang: 'es' | 'en'; max: number; rows?: number; placeholder?: string; hint?: string }) {
  const v = value[lang];
  const set = (t: string) => onChange({ ...value, [lang]: t });
  return (
    <Field label={`${label}${lang === 'en' ? ' (inglés)' : ''}`} hint={hint || `${v.length}/${max}`}>
      {rows ? <Textarea rows={rows} maxLength={max} value={v} onChange={(e) => set(e.target.value)} placeholder={placeholder} /> : <Input maxLength={max} value={v} onChange={(e) => set(e.target.value)} placeholder={placeholder} />}
    </Field>
  );
}
const LangTabs = ({ lang, setLang }: { lang: 'es' | 'en'; setLang: (l: 'es' | 'en') => void }) => (
  <div className="flex gap-1">{(['es', 'en'] as const).map((l) => <button key={l} onClick={() => setLang(l)} className={clsx('rounded-md px-2 py-1 text-xs font-bold uppercase', lang === l ? 'bg-ink-950 text-white' : 'text-stone-500 hover:bg-stone-100')}>{l}</button>)}</div>
);

function Editor({ home, data, onClose, onSaved }: { home: HomeRow; data: Data; onClose: () => void; onSaved: () => void }) {
  const toast = useToast(); const confirm = useConfirm();
  const [d, setD] = useState<HomeData>(home.data);
  const [slug, setSlug] = useState(home.slug);
  const [status, setStatus] = useState(home.status);
  const [active, setActive] = useState(home.active);
  const [lang, setLang] = useState<'es' | 'en'>('es');
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (p: Partial<HomeData>) => { setD({ ...d, ...p }); setDirty(true); };
  const num = (k: keyof HomeData) => (e: React.ChangeEvent<HTMLInputElement>) => set({ [k]: e.target.value === '' ? null : Number(e.target.value) } as Partial<HomeData>);
  useEffect(() => { window.scrollTo({ top: 0 }); }, []);

  async function save(nextActive = active) {
    setBusy(true);
    try {
      const r = await api.put<{ home: HomeRow; warning: string | null }>(`/api/site/homes/${home.id}`, { data: d, slug, status, active: nextActive });
      setD(r.home.data); setSlug(r.home.slug); setActive(r.home.active); setWarning(r.warning); setDirty(false);
      toast(r.home.active ? 'Guardado y publicado ✓' : 'Guardado (oculta en la web)'); onSaved();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  async function upload(files: FileList) {
    const fd = new FormData(); Array.from(files).slice(0, 10).forEach((f) => fd.append('file', f));
    setBusy(true);
    try {
      const r = await api.post<{ photos: string[]; errors: string[] }>(`/api/site/homes/${home.id}/photos`, fd);
      setD((x) => ({ ...x, photos: r.photos })); toast(r.errors.length ? r.errors.join(' ') : 'Fotos subidas ✓', r.errors.length ? 'error' : undefined); onSaved();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  }
  async function removePhoto(p: string) {
    if (!(await confirm({ title: '¿Borrar esta foto?', confirm: 'Borrar', danger: true }))) return;
    try { const r = await api.del<{ photos: string[] }>(`/api/site/homes/${home.id}/photos/${p}`); setD((x) => ({ ...x, photos: r.photos })); onSaved(); } catch (e: any) { toast(e.message, 'error'); }
  }
  const movePhoto = (i: number, to: number) => { const ph = [...d.photos]; const [x] = ph.splice(i, 1); ph.splice(to, 0, x); set({ photos: ph }); };
  async function back() {
    if (dirty && !(await confirm({ title: '¿Salir sin guardar?', text: 'Tienes cambios sin guardar.', confirm: 'Salir sin guardar', danger: true }))) return;
    onClose();
  }
  const toggleStrat = (k: string) => set({ strategies: d.strategies.includes(k) ? d.strategies.filter((x) => x !== k) : [...d.strategies, k] });
  const invest = d.strategies.includes('renta') || d.strategies.includes('flip');

  return (
    <div className="space-y-5 pb-24">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" icon={<ArrowLeft className="size-4" />} onClick={back}>Propiedades</Button>
        <h2 className="min-w-0 flex-1 truncate text-lg font-bold text-ink-950">{d.title.es || 'Nueva propiedad'}</h2>
        <a href={`/web/homes/${slug}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-900 hover:underline"><ExternalLink className="size-4" /> Ver landing</a>
        <Switch on={active} onChange={(v) => { setActive(v); save(v); }} disabled={busy} />
      </div>
      {!active && <Hint>La propiedad está oculta. Para publicarla necesita título y al menos una foto; luego activa el interruptor de arriba.</Hint>}
      {warning && <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900"><AlertTriangle className="mt-0.5 size-4 shrink-0" /><div>{warning}</div><button onClick={() => setWarning(null)} aria-label="Cerrar aviso" className="ml-auto"><X className="size-4" /></button></div>}

      <Card>
        <CardHeader title={`Fotos (${d.photos.length})`} subtitle="La primera es la portada en el catálogo. JPG, PNG o WebP de hasta 5 MB; puedes subir varias a la vez." action={<Button size="sm" icon={<ImagePlus className="size-4" />} loading={busy} onClick={() => fileRef.current?.click()}>Subir fotos</Button>} />
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(e) => e.target.files?.length && upload(e.target.files)} />
        <div className="grid grid-cols-2 gap-3 px-5 pb-5 sm:grid-cols-4 lg:grid-cols-6">
          {d.photos.map((p, i) => (
            <div key={p} className={clsx('group relative aspect-[4/3] overflow-hidden rounded-lg bg-stone-100', i === 0 && 'ring-2 ring-gold-500')}>
              <img src={img(p)} alt="" className="h-full w-full object-cover" />
              {i === 0 && <span className="absolute top-1.5 left-1.5 rounded-full bg-gold-400 px-2 py-0.5 text-[10px] font-bold text-ink-950">Portada</span>}
              <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-gradient-to-t from-black/70 p-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                <button className="rounded bg-white/90 p-1 disabled:opacity-40" disabled={i === 0} onClick={() => movePhoto(i, i - 1)} aria-label="Mover a la izquierda"><ArrowLeft className="size-3.5" /></button>
                {i > 0 && <button className="rounded bg-white/90 p-1" onClick={() => movePhoto(i, 0)} title="Usar como portada" aria-label="Usar como portada"><Star className="size-3.5" /></button>}
                <button className="rounded bg-white/90 p-1 text-red-600" onClick={() => removePhoto(p)} aria-label="Borrar foto"><Trash2 className="size-3.5" /></button>
                <button className="rounded bg-white/90 p-1 disabled:opacity-40" disabled={i === d.photos.length - 1} onClick={() => movePhoto(i, i + 1)} aria-label="Mover a la derecha"><ArrowRight className="size-3.5" /></button>
              </div>
            </div>
          ))}
          <button onClick={() => fileRef.current?.click()} className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-stone-300 text-xs font-semibold text-stone-500 hover:border-gold-500 hover:text-ink-900"><ImagePlus className="size-5" />Agregar</button>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Título y descripción" subtitle="Escribe en español; el inglés es opcional (si falta se usa el español)." action={<LangTabs lang={lang} setLang={setLang} />} />
            <div className="space-y-4 px-5 pb-5">
              <PairInput label="Título *" value={d.title} onChange={(v) => set({ title: v })} lang={lang} max={90} placeholder="Casa remodelada con piscina en Kissimmee" />
              <PairInput label="Frase corta" value={d.subtitle} onChange={(v) => set({ subtitle: v })} lang={lang} max={140} placeholder="Lista para mudarte, cerca de escuelas y parques" />
              <PairInput label="Descripción" value={d.description} onChange={(v) => set({ description: v })} lang={lang} max={4000} rows={7} placeholder="Cuenta lo que hace especial a esta propiedad. Deja una línea en blanco entre párrafos." />
              <PairInput label="Lo que más gusta (una por línea)" value={d.features} onChange={(v) => set({ features: v })} lang={lang} max={1500} rows={5} placeholder={'Cocina nueva\nPatio cercado\nGaraje para 2 autos'} />
              <PairInput label="Etiqueta en la foto (opcional)" value={d.badge} onChange={(v) => set({ badge: v })} lang={lang} max={30} placeholder="Nuevo · Precio rebajado" />
              <Hint>Puedes poner el precio de la propiedad, pero no tasas, pagos mensuales ni montos de inicial: en publicidad de hipotecas eso obliga a mostrar el APR y los términos (Reg Z). Si lo haces, el panel te avisa al guardar.</Hint>
            </div>
          </Card>

          <Card>
            <CardHeader title="Datos de la propiedad" />
            <div className="grid gap-4 px-5 pb-5 sm:grid-cols-3">
              <Field label="Precio (USD)"><Input type="number" min={0} value={d.price ?? ''} onChange={num('price')} placeholder="385000" /></Field>
              <Field label="Tipo"><Select value={d.type} onChange={(e) => set({ type: e.target.value })}>{Object.entries(data.types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
              <Field label="Estado"><Select value={status} onChange={(e) => { setStatus(e.target.value as HomeRow['status']); setDirty(true); }}>{Object.entries(data.statuses).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
              <Field label="Habitaciones"><Input type="number" min={0} value={d.beds ?? ''} onChange={num('beds')} /></Field>
              <Field label="Baños"><Input type="number" min={0} step={0.5} value={d.baths ?? ''} onChange={num('baths')} /></Field>
              <Field label="Pies²"><Input type="number" min={0} value={d.sqft ?? ''} onChange={num('sqft')} /></Field>
              <Field label="Lote (pies²)"><Input type="number" min={0} value={d.lot ?? ''} onChange={num('lot')} /></Field>
              <Field label="Año de construcción"><Input type="number" min={1800} max={2100} value={d.year ?? ''} onChange={num('year')} /></Field>
              {d.type === 'multifamily' && <Field label="Unidades"><Input type="number" min={2} value={d.units ?? ''} onChange={num('units')} /></Field>}
            </div>
            <div className="px-5 pb-5">
              <p className="mb-1.5 text-[13px] font-medium text-stone-700">Ideal para</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Ideal para">{Object.entries(data.strategies).map(([k, v]) => <button key={k} aria-pressed={d.strategies.includes(k)} onClick={() => toggleStrat(k)} className={clsx('rounded-full px-3 py-1.5 text-xs font-semibold', d.strategies.includes(k) ? 'bg-ink-950 text-white' : 'bg-stone-100 text-ink-900 hover:bg-stone-200')}>{v}</button>)}</div>
              <p className="mt-1.5 text-xs text-stone-500">Define los filtros del catálogo y las preguntas del embudo.</p>
            </div>
          </Card>

          {invest && (
            <Card>
              <CardHeader title="Números para inversionistas (opcional)" subtitle="Se muestran como estimados, con un enlace al Analizador de inversión." />
              <div className="grid gap-4 px-5 pb-5 sm:grid-cols-3">
                <Field label="ARV estimado"><Input type="number" min={0} value={d.arv ?? ''} onChange={num('arv')} /></Field>
                <Field label="Remodelación estimada"><Input type="number" min={0} value={d.rehab ?? ''} onChange={num('rehab')} /></Field>
                <Field label="Renta mensual estimada"><Input type="number" min={0} value={d.rent ?? ''} onChange={num('rent')} /></Field>
              </div>
            </Card>
          )}

          <Card>
            <CardHeader title="Textos del embudo (opcional)" subtitle="Si los dejas vacíos se usan textos que ya funcionan." action={<LangTabs lang={lang} setLang={setLang} />} />
            <div className="space-y-4 px-5 pb-5">
              <PairInput label="Paso 2 · Título de la precalificación" value={d.form_title} onChange={(v) => set({ form_title: v })} lang={lang} max={90} placeholder="¿Cómo te gustaría comprarla?" />
              <PairInput label="Paso 2 · Texto" value={d.form_text} onChange={(v) => set({ form_text: v })} lang={lang} max={400} rows={2} />
              <PairInput label="Paso 3 · Texto del plan" value={d.plan_text} onChange={(v) => set({ plan_text: v })} lang={lang} max={600} rows={3} />
              <PairInput label="Paso 4 · Texto de la cita" value={d.cita_text} onChange={(v) => set({ cita_text: v })} lang={lang} max={400} rows={2} />
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Ubicación" />
            <div className="space-y-4 px-5 pb-5">
              <Field label="Dirección"><Input value={d.street} onChange={(e) => set({ street: e.target.value })} placeholder="123 Main St" /></Field>
              <div className="grid grid-cols-[1fr_70px_100px] gap-2">
                <Field label="Ciudad"><Input value={d.city} onChange={(e) => set({ city: e.target.value })} /></Field>
                <Field label="Estado"><Input maxLength={2} value={d.state} onChange={(e) => set({ state: e.target.value.toUpperCase() })} /></Field>
                <Field label="ZIP"><Input value={d.zip} onChange={(e) => set({ zip: e.target.value })} /></Field>
              </div>
              <label className="flex items-center justify-between gap-3 text-sm"><span><b className="text-ink-900">Mostrar la dirección exacta</b><br /><span className="text-xs text-stone-500">Si está apagado, solo se ve la ciudad y el estado.</span></span><Switch on={d.show_address} onChange={(v) => set({ show_address: v })} label={false} /></label>
            </div>
          </Card>
          <Card>
            <CardHeader title="Más detalles" />
            <div className="space-y-4 px-5 pb-5">
              <Field label="Video (enlace de YouTube, Vimeo o tour 3D)"><Input value={d.video} onChange={(e) => set({ video: e.target.value })} placeholder="https://…" /></Field>
              <Field label="Listada por (brokerage)" hint="Si la propiedad la lista otra oficina, escribe su nombre: se muestra “Cortesía de …”."><Input value={d.listed_by} onChange={(e) => set({ listed_by: e.target.value })} /></Field>
              <Field label="Dirección web del embudo" hint={`/web/homes/${slug}`}><Input value={slug} onChange={(e) => { setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-')); setDirty(true); }} /></Field>
            </div>
          </Card>
          <Card className="p-5 text-sm text-stone-600">
            <p className="font-bold text-ink-950">Resultados del embudo</p>
            <ul className="mt-2 space-y-1">{data.steps.map((s, i) => <li key={s.key} className="flex justify-between"><span>{i + 1}. {s.name}</span><b className="tabular text-ink-900">{home.stats[s.key] || 0}</b></li>)}<li className="flex justify-between border-t border-stone-100 pt-1"><span>Leads al CRM</span><b className="tabular text-emerald-700">{home.stats.lead || 0}</b></li></ul>
          </Card>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-white/95 px-5 py-3 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-6xl items-center justify-end gap-3">
          {dirty && <span className="text-sm font-semibold text-amber-700">Cambios sin guardar</span>}
          <Button variant="ghost" onClick={back}>Cerrar</Button>
          <Button variant="primary" icon={<Save className="size-4" />} loading={busy} onClick={() => save()}>Guardar</Button>
        </div>
      </div>
    </div>
  );
}

function Portada({ data, refetch }: { data: Data; refetch: () => void }) {
  const toast = useToast();
  const [p, setP] = useState<PageCfg>(data.page);
  const [lang, setLang] = useState<'es' | 'en'>('es');
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (x: Partial<PageCfg>) => setP({ ...p, ...x });
  async function save(next = p) {
    setBusy(true);
    try { const r = await api.put<{ page: PageCfg; warning: string | null }>('/api/site/homes-page', next); setP({ ...r.page, hero: p.hero }); setWarning(r.warning); toast(next.on ? 'Homes publicado ✓' : 'Guardado (Homes apagado)'); refetch(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  async function upload(f: File) {
    const fd = new FormData(); fd.append('file', f);
    try { const r = await api.post<{ hero: string }>('/api/site/homes-page/image', fd); set({ hero: r.hero }); toast('Imagen lista ✓'); refetch(); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function removeHero() { await api.del('/api/site/homes-page/image'); set({ hero: '' }); refetch(); }
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_420px]">
      <div className="space-y-5">
        <Card className="flex flex-wrap items-center gap-4 p-5">
          <div className="min-w-0 flex-1"><p className="font-bold text-ink-950">Mostrar “Homes” en la web</p><p className="text-sm text-stone-500">Agrega la pestaña al menú de tu página y publica el catálogo en /web/homes.</p></div>
          <Switch on={p.on} onChange={(v) => { const n = { ...p, on: v }; setP(n); save(n); }} disabled={busy} />
        </Card>
        {warning && <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900"><AlertTriangle className="mt-0.5 size-4 shrink-0" /><div>{warning}</div></div>}
        <Card>
          <CardHeader title="Textos de la portada" action={<LangTabs lang={lang} setLang={setLang} />} />
          <div className="space-y-4 px-5 pb-5">
            <PairInput label="Etiqueta pequeña" value={p.badge} onChange={(v) => set({ badge: v })} lang={lang} max={40} />
            <PairInput label="Título" value={p.title} onChange={(v) => set({ title: v })} lang={lang} max={100} />
            <PairInput label="Texto" value={p.text} onChange={(v) => set({ text: v })} lang={lang} max={300} rows={3} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Opciones del catálogo" />
          <div className="space-y-4 px-5 pb-5 text-sm">
            <label className="flex items-center justify-between gap-3"><span><b className="text-ink-900">Mostrar las vendidas y bajo contrato</b><br /><span className="text-xs text-stone-500">Aparecen al final con su etiqueta: dan confianza y el botón cambia a “Quiero una parecida”.</span></span><Switch on={p.show_sold} onChange={(v) => set({ show_sold: v })} label={false} /></label>
            <label className="flex items-center justify-between gap-3"><span><b className="text-ink-900">Caja “Avísame de propiedades”</b><br /><span className="text-xs text-stone-500">Al final del catálogo: quien no encuentra lo que busca deja sus datos y entra al CRM.</span></span><Switch on={p.alert_box} onChange={(v) => set({ alert_box: v })} label={false} /></label>
          </div>
        </Card>
        <div className="flex justify-end"><Button variant="primary" icon={<Save className="size-4" />} loading={busy} onClick={() => save()}>Guardar portada</Button></div>
      </div>
      <Card className="h-fit">
        <CardHeader title="Imagen de fondo" subtitle="Una foto horizontal grande (1920 px de ancho). Se oscurece para que el texto se lea." />
        <div className="space-y-3 px-5 pb-5">
          <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-brand-navy" style={p.hero ? { backgroundImage: `linear-gradient(rgba(3,0,46,.75),rgba(3,0,46,.9)),url('${p.hero}')`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
            <div className="absolute inset-0 flex flex-col justify-center p-5 text-white">
              <p className="text-[10px] font-bold tracking-widest text-gold-300 uppercase">{p.badge[lang] || p.badge.es}</p>
              <p className="mt-1 text-lg leading-tight font-extrabold">{p.title[lang] || p.title.es}</p>
              <p className="mt-1 line-clamp-2 text-xs text-indigo-100/80">{p.text[lang] || p.text.es}</p>
            </div>
          </div>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          <div className="flex gap-2">
            <Button size="sm" icon={<ImagePlus className="size-4" />} onClick={() => fileRef.current?.click()}>{p.hero ? 'Cambiar imagen' : 'Subir imagen'}</Button>
            {p.hero && <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" />} onClick={removeHero}>Quitar</Button>}
          </div>
          <a href="/web/homes" target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-900 hover:underline"><ExternalLink className="size-4" /> Ver el catálogo</a>
        </div>
      </Card>
    </div>
  );
}
