// Website panel → Homes: the property catalog (/web/homes) and one 4-step funnel per property.
// Each property is a funnel: create, edit (photos, description, data), duplicate, turn on/off, mark as sold.
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { AlertTriangle, ArrowLeft, ArrowRight, Copy, CopyPlus, Download, ExternalLink, Home, ImagePlus, Mail, Megaphone, MessageCircle, MousePointerClick, Pencil, Plus, RotateCcw, Save, Share2, Star, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { Badge, Button, Card, CardHeader, Field, Input, Modal, PageLoader, Select, Switch, Textarea, copyText, useConfirm, useToast } from '../components/ui';
import { Hint } from './extras';

type Pair = { es: string; en: string };
type HomeData = {
  title: Pair; subtitle: Pair; description: Pair; features: Pair; badge: Pair; price: number | null; type: string; beds: number | null; baths: number | null;
  sqft: number | null; lot: number | null; year: number | null; units: number | null; street: string; city: string; state: string; zip: string; show_address: boolean;
  strategies: string[]; arv: number | null; rehab: number | null; rent: number | null; photos: string[]; video: string; listed_by: string;
  half_baths: number | null; stories: number | null; garage: number | null; condition: string; hoa: number | null; tax: number | null; insurance: number | null; rehab_max: number | null; flip_days: number | null; facts: Record<string, string>;
  form_title: Pair; form_text: Pair; plan_text: Pair; cita_text: Pair;
};
type HomeRow = { id: number; slug: string; status: 'available' | 'pending' | 'sold'; active: boolean; data: HomeData; stats: Record<string, number>; created_by?: string; updated_at: string };
type SecItem = { icon: string; key?: string; t: Pair; x: Pair };
type Sec = { on: boolean; kicker?: Pair; title?: Pair; text?: Pair; button?: Pair; role?: Pair; name?: string; items?: SecItem[] };
type Sections = Record<'why' | 'who' | 'how' | 'quote' | 'faq' | 'cta', Sec>;
type FactGroup = { key: string; es: string; fields: [string, string, string][] };
type PageCfg = { on: boolean; hero: string; show_sold: boolean; alert_box: boolean; badge: Pair; title: Pair; text: Pair; sections: Sections };
type Data = { page: PageCfg; homes: HomeRow[]; steps: { key: string; name: string; path: string }[]; statuses: Record<string, string>; types: Record<string, string>; strategies: Record<string, string>; popup: { on: boolean; home_id: number | null }; facts: FactGroup[]; conditions: Record<string, string>; section_defaults: Sections };

const FACT_HINT: Record<string, string> = { kitchen: 'Isla de cuarzo, gabinetes blancos', appliances: 'Estufa, refrigerador, lavaplatos', flooring: 'Madera y cerámica', laundry: 'Cuarto de lavado', basement: 'Terminado', fireplace: 'Eléctrica en la sala', cooling: 'Central', heating: 'Gas, forzado', water: 'Público', parking: 'Carport para 2 autos', exterior: 'Ladrillo', roof: 'Shingle, nuevo 2024', outdoor: 'Patio trasero amplio', pool: 'No', foundation: 'Crawl space', construction: 'Ladrillo y madera' };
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
  const [promo, setPromo] = useState<HomeRow | null>(null);
  const [popBusy, setPopBusy] = useState(0);
  // the card switch: on = the website pop-up advertises this property; off = the pop-up is turned off
  async function popupFor(h: HomeRow, on: boolean) {
    setPopBusy(h.id);
    try {
      if (on) { const r = await api.post<{ warning: string | null }>(`/api/site/homes/${h.id}/popup`, {}); toast(r.warning || 'El pop-up ya anuncia esta propiedad ✓', r.warning ? 'error' : undefined); }
      else { const cur = await api.get<{ popup: any }>('/api/site/popup'); await api.put('/api/site/popup', { ...cur.popup, on: false }); toast('Pop-up apagado'); }
      await refetch();
    } catch (e: any) { toast(e.message, 'error'); } finally { setPopBusy(0); }
  }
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
            <div className="flex items-center gap-3 border-t border-stone-100 bg-gold-50/50 px-5 py-2.5 text-sm">
              <Megaphone className="size-4 shrink-0 text-gold-700" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-ink-900">Anunciar en el pop-up</div>
                <div className="truncate text-xs text-stone-500">{data.popup.on && data.popup.home_id === h.id ? 'Encendido: el pop-up de tu web muestra esta propiedad' : data.popup.on ? (data.popup.home_id ? 'Ahora anuncia otra propiedad: enciéndelo para cambiar a esta' : 'Ahora muestra otra promoción: enciéndelo para anunciar esta') : 'Apagado: enciéndelo para anunciar esta propiedad'}</div>
              </div>
              <Switch on={data.popup.on && data.popup.home_id === h.id} onChange={(v) => popupFor(h, v)} disabled={popBusy === h.id || (!h.active && !(data.popup.on && data.popup.home_id === h.id))} label={false} />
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
              <Button size="sm" icon={<Megaphone className="size-4" />} onClick={() => setPromo(h)}>Promocionar</Button>
              <Button size="sm" variant="primary" icon={<Pencil className="size-4" />} onClick={() => onEdit(h.id)}>Editar</Button>
            </div>
          </Card>
        ))}
      </div>
      {promo && <PromoteModal home={promo} origin={origin} catalogOn={data.page.on} onClose={() => { setPromo(null); refetch(); }} />}
    </div>
  );
}

const SOURCES: [string, string][] = [['whatsapp', 'WhatsApp'], ['facebook', 'Facebook'], ['instagram', 'Instagram'], ['email', 'Email'], ['sms', 'Mensaje de texto'], ['realtor', 'Para un Realtor']];
/** Share kit for one property: tracked link per channel, ready message, WhatsApp / Facebook / email, QR, and the website pop-up. */
function PromoteModal({ home, origin, catalogOn, onClose }: { home: HomeRow; origin: string; catalogOn: boolean; onClose: () => void }) {
  const toast = useToast();
  const d = home.data;
  const [src, setSrc] = useState('whatsapp');
  const link = `${origin}/web/homes/${home.slug}?utm_source=${src}&utm_campaign=home-${home.slug}`;
  const facts = [d.beds != null && `${d.beds} habitaciones`, d.baths != null && `${d.baths}${d.half_baths ? ` + ${d.half_baths} ½` : ''} baños`, d.sqft && `${d.sqft.toLocaleString('en-US')} pies²`].filter(Boolean).join(' · ');
  const place = [d.city, d.state].filter(Boolean).join(', ');
  const base = `🏡 ¡Nueva propiedad disponible!\n${d.title.es}\n${[d.price ? money(d.price) : '', facts, place].filter(Boolean).join(' · ')}${d.subtitle.es ? `\n\n${d.subtitle.es}` : ''}\n\nMira las fotos y descubre en 2 minutos cómo podrías comprarla, sin afectar tu crédito 👇`;
  const [msg, setMsg] = useState(base);
  const full = `${msg}\n${link}`;
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const live = home.active && catalogOn;
  // current state of the website pop-up, so it can be switched on/off right here
  const [pop, setPop] = useState<any>(null);
  const loadPop = () => api.get<{ popup: any }>('/api/site/popup').then((r) => setPop(r.popup)).catch(() => {});
  useEffect(() => { loadPop(); }, []);
  const mine = pop && pop.home_id === home.id;
  async function toPopup() {
    setBusy(true);
    try {
      const r = await api.post<{ warning: string | null; popup: any }>(`/api/site/homes/${home.id}/popup`, {});
      setDone(true); setPop(r.popup);
      if (r.warning) toast(r.warning, 'error'); else toast('El pop-up ya anuncia esta propiedad ✓');
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  async function switchPop(on: boolean) {
    if (!pop) return;
    setBusy(true);
    try { const r = await api.put<{ popup: any }>('/api/site/popup', { ...pop, on }); setPop(r.popup); toast(on ? 'Pop-up encendido ✓' : 'Pop-up apagado'); }
    catch (e: any) { toast(e.message, 'error'); loadPop(); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={`Promocionar: ${d.title.es}`} size="lg">
      <div className="space-y-5">
        {!live && <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900"><AlertTriangle className="mt-0.5 size-4 shrink-0" />{!home.active ? 'Esta propiedad está apagada: actívala con el interruptor de su tarjeta antes de compartir el link.' : 'Homes está apagado en la web: enciéndelo en “Portada de Homes” antes de compartir.'}</div>}
        <div>
          <p className="mb-2 text-sm font-semibold text-ink-900">1. ¿Dónde lo vas a compartir?</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Canal">{SOURCES.map(([k, v]) => <button key={k} aria-pressed={src === k} onClick={() => setSrc(k)} className={clsx('rounded-full px-3 py-1.5 text-xs font-semibold', src === k ? 'bg-ink-950 text-white' : 'bg-stone-100 text-ink-900 hover:bg-stone-200')}>{v}</button>)}</div>
          <p className="mt-1.5 text-xs text-stone-500">Cada canal tiene su propio link, así sabes de dónde llegan tus leads.</p>
        </div>
        <Field label="2. Link de la propiedad">
          <div className="flex gap-2"><Input readOnly value={link} onFocus={(e) => e.target.select()} /><Button icon={<Copy className="size-4" />} onClick={() => copyText(link, toast)}>Copiar</Button></div>
        </Field>
        <Field label="3. Mensaje listo para enviar" hint="Edítalo a tu gusto: el link se agrega al final.">
          <Textarea rows={7} value={msg} onChange={(e) => setMsg(e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <a className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 text-sm font-semibold text-white hover:opacity-90" href={`https://wa.me/?text=${encodeURIComponent(full)}`} target="_blank" rel="noopener"><MessageCircle className="size-4" />Enviar por WhatsApp</a>
          <a className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1877F2] px-3 text-sm font-semibold text-white hover:opacity-90" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`} target="_blank" rel="noopener"><Share2 className="size-4" />Compartir en Facebook</a>
          <a className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-sm font-semibold text-ink-900 hover:bg-stone-50" href={`mailto:?subject=${encodeURIComponent(`Nueva propiedad: ${d.title.es}`)}&body=${encodeURIComponent(full)}`}><Mail className="size-4" />Email</a>
          <Button icon={<Copy className="size-4" />} onClick={() => copyText(full, toast)}>Copiar mensaje + link</Button>
          <a className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-sm font-semibold text-ink-900 hover:bg-stone-50" href={`/api/site/homes/${home.id}/qr?src=${src === 'whatsapp' ? 'qr' : src}`} download><Download className="size-4" />Descargar QR</a>
        </div>
        <p className="text-xs text-stone-500">Para Instagram: copia el mensaje y pon el link en tu bio o en una historia con sticker de enlace. Al compartir, WhatsApp y Facebook muestran la foto de portada, el título y los datos de la propiedad.</p>

        <div className="rounded-xl border border-gold-200 bg-gold-50/60 p-4">
          <p className="flex items-center gap-2 font-bold text-ink-950"><Megaphone className="size-4" />Anunciarla en el pop-up de tu web</p>
          <p className="mt-1 text-sm text-stone-600">El pop-up muestra la foto de portada, “🏡 Nueva propiedad”, el título, precio y datos, con el botón “Ver la propiedad” que lleva a su embudo. Aparece a los 6 segundos en todas las páginas, también a quienes ya habían visto el anterior. Apágalo con el interruptor cuando la propiedad se venda.</p>
          {pop && (
            <div className="mt-3 flex items-center gap-3 rounded-lg bg-white px-3 py-2.5">
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold text-ink-950">{pop.on ? 'El pop-up está encendido' : 'El pop-up está apagado'}</p>
                <p className="truncate text-xs text-stone-500">{mine ? 'Está anunciando esta propiedad.' : pop.title?.es ? `Muestra ahora: “${pop.title.es}”` : 'Todavía no tiene contenido.'}</p>
              </div>
              <Switch on={!!pop.on} onChange={switchPop} disabled={busy || !pop.title?.es} />
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant="primary" icon={<Megaphone className="size-4" />} loading={busy} disabled={!live} onClick={toPopup}>{mine || done ? 'Actualizar el pop-up' : 'Usar en el pop-up'}</Button>
            {(done || mine) && <a href="/web/inicio?popup=preview" target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-900 underline"><MousePointerClick className="size-4" />Verlo en la página</a>}
            <a href="/web/panel/popup" className="text-sm font-semibold text-stone-600 underline">Editar textos del pop-up</a>
          </div>
        </div>
      </div>
    </Modal>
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
              <Field label="Medios baños"><Input type="number" min={0} value={d.half_baths ?? ''} onChange={num('half_baths')} /></Field>
              <Field label="Niveles / pisos"><Input type="number" min={1} value={d.stories ?? ''} onChange={num('stories')} /></Field>
              <Field label="Garaje (espacios)"><Input type="number" min={0} value={d.garage ?? ''} onChange={num('garage')} /></Field>
              <Field label="Condición"><Select value={d.condition || ''} onChange={(e) => set({ condition: e.target.value })}><option value="">Sin indicar</option>{Object.entries(data.conditions).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
              <Field label="HOA al mes (USD)"><Input type="number" min={0} value={d.hoa ?? ''} onChange={num('hoa')} /></Field>
              <Field label="Impuesto anual (USD)"><Input type="number" min={0} value={d.tax ?? ''} onChange={num('tax')} /></Field>
              <Field label="Seguro anual (USD)"><Input type="number" min={0} value={d.insurance ?? ''} onChange={num('insurance')} /></Field>
            </div>
            <div className="px-5 pb-5">
              <p className="mb-1.5 text-[13px] font-medium text-stone-700">Ideal para</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Ideal para">{Object.entries(data.strategies).map(([k, v]) => <button key={k} aria-pressed={d.strategies.includes(k)} onClick={() => toggleStrat(k)} className={clsx('rounded-full px-3 py-1.5 text-xs font-semibold', d.strategies.includes(k) ? 'bg-ink-950 text-white' : 'bg-stone-100 text-ink-900 hover:bg-stone-200')}>{v}</button>)}</div>
              <p className="mt-1.5 text-xs text-stone-500">Define los filtros del catálogo y las preguntas del embudo.</p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Características (cocina, pisos, clima, estacionamiento…)" subtitle="Escribe solo lo que aplica; lo vacío no se muestra. Aparece en “Datos y características” de la propiedad." />
            <div className="space-y-5 px-5 pb-5">
              {data.facts.map((g) => (
                <div key={g.key}>
                  <p className="mb-2 text-xs font-bold tracking-wider text-gold-700 uppercase">{g.es}</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {g.fields.map(([k, label]) => <Field key={k} label={label}><Input maxLength={140} value={d.facts?.[k] || ''} onChange={(e) => set({ facts: { ...(d.facts || {}), [k]: e.target.value } })} placeholder={FACT_HINT[k] || ''} /></Field>)}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {invest && (
            <Card>
              <CardHeader title="Números para inversionistas (opcional)" subtitle="Con precio + ARV aparece la calculadora “Los números” en modo Flip; con precio + renta, en modo Renta. El visitante puede cambiar los supuestos." />
              <div className="grid gap-4 px-5 pb-5 sm:grid-cols-3">
                <Field label="ARV estimado (valor después de remodelar)"><Input type="number" min={0} value={d.arv ?? ''} onChange={num('arv')} /></Field>
                <Field label="Remodelación desde"><Input type="number" min={0} value={d.rehab ?? ''} onChange={num('rehab')} /></Field>
                <Field label="Remodelación hasta (opcional)"><Input type="number" min={0} value={d.rehab_max ?? ''} onChange={num('rehab_max')} /></Field>
                <Field label="Renta mensual estimada"><Input type="number" min={0} value={d.rent ?? ''} onChange={num('rent')} /></Field>
                <Field label="Días del flip (compra a venta)"><Input type="number" min={15} value={d.flip_days ?? ''} onChange={num('flip_days')} placeholder="120" /></Field>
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

const SEC_META: { key: keyof Sections; name: string; hint: string; head?: boolean; items?: 'cards' | 'paths' | 'steps' | 'faq'; quote?: boolean; cta?: boolean }[] = [
  { key: 'why', name: 'Por qué con nosotros', hint: 'Debajo de la portada: el mensaje emocional y 3 tarjetas.', head: true, items: 'cards' },
  { key: 'who', name: 'Elige tu camino', hint: 'Debajo del catálogo: cada tarjeta filtra las propiedades por estrategia.', head: true, items: 'paths' },
  { key: 'how', name: 'Cómo funciona', hint: 'Los pasos para comprar, en fondo azul.', head: true, items: 'steps' },
  { key: 'quote', name: 'Testimonio', hint: 'Usa solo testimonios reales, con permiso de la persona.', quote: true },
  { key: 'faq', name: 'Preguntas frecuentes', hint: 'Se abren y cierran con un clic.', head: true, items: 'faq' },
  { key: 'cta', name: 'Llamado final', hint: 'Cierre de la página con botón para agendar y WhatsApp.', cta: true },
];
function SectionsEditor({ value, defaults, strategies, lang, setLang, onChange }: { value: Sections; defaults: Sections; strategies: Record<string, string>; lang: 'es' | 'en'; setLang: (l: 'es' | 'en') => void; onChange: (v: Sections) => void }) {
  const [open, setOpen] = useState<keyof Sections | null>('why');
  const E: Pair = { es: '', en: '' };
  const put = (k: keyof Sections, patch: Partial<Sec>) => onChange({ ...value, [k]: { ...value[k], ...patch } });
  return (
    <Card>
      <CardHeader title="Secciones de la página" subtitle="Enciende, apaga y edita cada bloque. Los textos vienen listos; cámbialos a tu estilo." action={<LangTabs lang={lang} setLang={setLang} />} />
      <div className="divide-y divide-stone-100 border-t border-stone-100">
        {SEC_META.map((m) => {
          const S = value[m.key]; const isOpen = open === m.key;
          const items = S.items || [];
          const setItem = (i: number, patch: Partial<SecItem>) => put(m.key, { items: items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });
          return (
            <div key={m.key} className="px-5 py-4">
              <div className="flex items-center gap-3">
                <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(isOpen ? null : m.key)} aria-expanded={isOpen}>
                  <p className="font-bold text-ink-950">{m.name} <span className="ml-1 text-xs font-medium text-stone-400">{isOpen ? '▲' : '▼'}</span></p>
                  <p className="text-xs text-stone-500">{m.hint}</p>
                </button>
                <Switch on={S.on} onChange={(v) => put(m.key, { on: v })} label={false} />
              </div>
              {isOpen && (
                <div className="mt-4 space-y-4">
                  {m.head && <>
                    <PairInput label="Etiqueta pequeña" value={S.kicker || E} onChange={(v) => put(m.key, { kicker: v })} lang={lang} max={140} />
                    <PairInput label="Título" value={S.title || E} onChange={(v) => put(m.key, { title: v })} lang={lang} max={140} />
                    <PairInput label="Texto (opcional)" value={S.text || E} onChange={(v) => put(m.key, { text: v })} lang={lang} max={600} rows={3} />
                  </>}
                  {m.quote && <>
                    <PairInput label="Testimonio" value={S.text || E} onChange={(v) => put(m.key, { text: v })} lang={lang} max={600} rows={3} placeholder="Lo que dijo tu cliente, con sus palabras" />
                    <Field label="Nombre"><Input maxLength={80} value={S.name || ''} onChange={(e) => put(m.key, { name: e.target.value })} placeholder="María G." /></Field>
                    <PairInput label="Detalle (opcional)" value={S.role || E} onChange={(v) => put(m.key, { role: v })} lang={lang} max={140} placeholder="Compró su primera casa en Orlando" />
                  </>}
                  {m.cta && <>
                    <PairInput label="Título" value={S.title || E} onChange={(v) => put(m.key, { title: v })} lang={lang} max={140} />
                    <PairInput label="Texto" value={S.text || E} onChange={(v) => put(m.key, { text: v })} lang={lang} max={600} rows={3} />
                    <PairInput label="Texto del botón" value={S.button || E} onChange={(v) => put(m.key, { button: v })} lang={lang} max={140} />
                  </>}
                  {m.items && (
                    <div className="space-y-3">
                      {items.map((it, i) => (
                        <div key={i} className="rounded-xl border border-stone-200 bg-stone-50/60 p-3">
                          <div className="flex flex-wrap items-end gap-3">
                            {m.items !== 'faq' && <Field label={m.items === 'steps' ? 'Número' : 'Ícono'}><Input className="w-20 text-center" maxLength={4} value={it.icon} onChange={(e) => setItem(i, { icon: e.target.value })} /></Field>}
                            {m.items === 'paths' && <Field label="Filtra por"><Select value={it.key || ''} onChange={(e) => setItem(i, { key: e.target.value })}><option value="">Todas</option>{Object.entries(strategies).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>}
                            <div className="ml-auto flex gap-1">
                              <button className="rounded-md p-1.5 text-stone-500 hover:bg-white disabled:opacity-30" disabled={i === 0} onClick={() => { const n = [...items]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; put(m.key, { items: n }); }} aria-label="Subir"><ArrowLeft className="size-4 rotate-90" /></button>
                              <button className="rounded-md p-1.5 text-stone-500 hover:bg-white" onClick={() => put(m.key, { items: items.filter((_, j) => j !== i) })} aria-label="Quitar"><Trash2 className="size-4" /></button>
                            </div>
                          </div>
                          <div className="mt-3 space-y-3">
                            <PairInput label={m.items === 'faq' ? 'Pregunta' : 'Título'} value={it.t} onChange={(v) => setItem(i, { t: v })} lang={lang} max={120} />
                            <PairInput label={m.items === 'faq' ? 'Respuesta' : 'Texto'} value={it.x} onChange={(v) => setItem(i, { x: v })} lang={lang} max={600} rows={2} />
                          </div>
                        </div>
                      ))}
                      <div className="flex flex-wrap gap-2">
                        {items.length < 8 && <Button size="sm" icon={<Plus className="size-4" />} onClick={() => put(m.key, { items: [...items, { icon: m.items === 'steps' ? String(items.length + 1) : '⭐', t: { es: 'Nuevo', en: '' }, x: { es: '', en: '' } }] })}>{m.items === 'faq' ? 'Agregar pregunta' : 'Agregar tarjeta'}</Button>}
                        <Button size="sm" variant="ghost" icon={<RotateCcw className="size-4" />} onClick={() => put(m.key, defaults[m.key])}>Volver al texto original</Button>
                      </div>
                    </div>
                  )}
                  {!m.items && <Button size="sm" variant="ghost" icon={<RotateCcw className="size-4" />} onClick={() => put(m.key, defaults[m.key])}>Volver al texto original</Button>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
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
        <SectionsEditor value={p.sections} defaults={data.section_defaults} strategies={data.strategies} lang={lang} setLang={setLang} onChange={(sections) => set({ sections })} />
        <div className="sticky bottom-3 z-10 flex justify-end"><Button variant="primary" icon={<Save className="size-4" />} loading={busy} onClick={() => save()}>Guardar portada</Button></div>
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
