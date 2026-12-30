// Website panel → Pop-up: one configurable pop-up for the public pages (on/off, pages, timing, frequency, lead form or button).
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { AlertTriangle, ImagePlus, MousePointerClick, RotateCcw, Save, Sparkles, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { Button, Card, CardHeader, Field, Input, PageLoader, Select, Stat, Switch, Textarea, useToast } from '../components/ui';
import { Hint } from './extras';

type Tri = { es: string; en: string; pt: string };
export type Popup = {
  on: boolean; kind: 'link' | 'lead'; style: 'light' | 'dark' | 'gold'; trigger: 'delay' | 'scroll' | 'exit'; delay: number; scroll: number;
  frequency: 'session' | 'days' | 'always'; days: number; pages: string[]; start: string; end: string;
  badge: Tri; title: Tri; text: Tri; button: Tri; link: string; goal: string; image: string; version: number;
};
type Data = { popup: Popup; goals: Record<string, string>; stats: { views: number; clicks: number; leads: number; closes: number; rate: number }; pages: string[] };
type L = 'es' | 'en' | 'pt';

const PAGE_NAMES: Record<string, string> = { inicio: 'Inicio', inversionistas: 'Inversionistas', 'primeros-compradores': 'Primeros compradores', realtors: 'Realtors' };
const pageName = (p: string) => PAGE_NAMES[p] || p.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

const IDEAS: { label: string; p: Partial<Popup> }[] = [
  { label: 'Guía gratis', p: { kind: 'link', link: '/guia/primera-casa', badge: { es: 'Gratis', en: 'Free', pt: 'Grátis' }, title: { es: 'Descarga la guía para comprar tu primera casa', en: 'Get the first-time homebuyer guide', pt: '' }, text: { es: 'Inicial, costos de cierre y documentos explicados paso a paso. En español.', en: 'Down payment, closing costs and documents explained step by step.', pt: '' }, button: { es: 'Quiero la guía', en: 'Get the guide', pt: '' } } },
  { label: 'Pre-calificación', p: { kind: 'lead', goal: 'compra', badge: { es: 'Sin afectar tu crédito', en: 'No credit impact', pt: '' }, title: { es: '¿Cuánto puedes comprar?', en: 'How much home can you buy?', pt: '' }, text: { es: 'Déjanos tus datos y te llamamos para revisar tus opciones, sin compromiso.', en: 'Leave your info and we will call you to review your options, no commitment.', pt: '' }, button: { es: 'Quiero que me llamen', en: 'Call me', pt: '' } } },
  { label: 'Webinar / evento', p: { kind: 'link', link: '/web/masterclass', badge: { es: 'Evento gratis', en: 'Free event', pt: '' }, title: { es: 'Masterclass: cómo invertir en bienes raíces con DSCR', en: 'Masterclass: investing in real estate with DSCR', pt: '' }, text: { es: 'Cupos limitados. Reserva tu lugar.', en: 'Limited seats. Save your spot.', pt: '' }, button: { es: 'Reservar mi lugar', en: 'Save my spot', pt: '' } } },
  { label: 'Agendar cita', p: { kind: 'link', link: '/agendar', badge: { es: '', en: '', pt: '' }, title: { es: '¿Tienes preguntas sobre tu préstamo?', en: 'Questions about your loan?', pt: '' }, text: { es: 'Agenda una llamada de 15 minutos con nuestro equipo.', en: 'Book a 15-minute call with our team.', pt: '' }, button: { es: 'Agendar llamada', en: 'Book a call', pt: '' } } },
];

export function PopupPage() {
  const { data, refetch } = useQuery({ queryKey: ['site-popup'], queryFn: () => api.get<Data>('/api/site/popup') });
  const toast = useToast();
  const [p, setP] = useState<Popup | null>(null);
  const [lang, setLang] = useState<L>('es');
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [reset, setReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (data) setP(data.popup); }, [data]);
  if (!p || !data) return <PageLoader />;
  const set = (patch: Partial<Popup>) => setP({ ...p, ...patch });
  const setTri = (k: 'badge' | 'title' | 'text' | 'button', v: string) => set({ [k]: { ...p[k], [lang]: v } } as Partial<Popup>);

  async function save(on = p!.on, base: Popup = p!, resetViews = reset) {
    setBusy(true);
    try {
      const r = await api.put<{ popup: Popup; warning: string | null }>('/api/site/popup', { ...base, on, reset_views: resetViews });
      setWarning(r.warning); setReset(false); setP(r.popup);
      toast(on ? 'Pop-up activo en la página ✓' : 'Pop-up guardado (apagado)');
      refetch();
    } catch (e: any) {
      // keep the switch honest: if it was not saved, show what is really live
      toast(e.message, 'error'); setP({ ...base, on: data!.popup.on });
    } finally { setBusy(false); }
  }
  // A ready-to-use sample (lead form, no rates or payments: Reg Z safe), published at once and shown again to everyone.
  async function example() {
    const sample: Popup = {
      ...p!, kind: 'lead', style: 'light', trigger: 'delay', delay: 5, frequency: 'days', days: 7, pages: [], start: '', end: '', goal: 'compra', link: '',
      badge: { es: 'Sin afectar tu crédito', en: 'No impact on your credit', pt: 'Sem afetar seu crédito' },
      title: { es: '¿Cuánto puedes comprar?', en: 'How much home can you buy?', pt: 'Quanto você pode comprar?' },
      text: { es: 'Déjanos tus datos y te decimos cuánto podrías comprar y con qué programa. Sin compromiso, en español o inglés.', en: "Leave your details and we'll tell you how much you could buy and with which program. No commitment.", pt: 'Deixe seus dados e diremos quanto você poderia comprar e com qual programa. Sem compromisso.' },
      button: { es: 'Quiero saberlo', en: 'Tell me', pt: 'Quero saber' },
    };
    setP(sample); await save(true, sample, true);
  }
  async function upload(f: File) {
    const fd = new FormData(); fd.append('file', f);
    try { const r = await api.post<{ image: string }>('/api/site/popup/image', fd); set({ image: r.image }); toast('Imagen lista ✓'); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function removeImg() { await api.del('/api/site/popup/image'); set({ image: '' }); }
  const togglePage = (pg: string) => set({ pages: p.pages.includes(pg) ? p.pages.filter((x) => x !== pg) : [...p.pages, pg] });
  const s = data.stats;
  const mainPages = data.pages.filter((x) => !x.startsWith('webinar') && !x.includes('-sala') && !x.includes('-confirmado') && x !== 'privacidad' && x !== 'terminos');

  return (
    <div className="space-y-5">
      <Card className="flex flex-wrap items-center gap-4 p-5">
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold text-ink-950">{p.on ? 'El pop-up está activo' : 'El pop-up está apagado'}</p>
          <p className="text-sm text-stone-500">{p.on ? 'Los visitantes lo ven según las reglas de abajo.' : 'Prepáralo y actívalo cuando quieras. Los cambios se publican al guardar.'}</p>
        </div>
        <Button icon={<Sparkles className="size-4" />} onClick={example} disabled={busy}>Usar pop-up de muestra</Button>
        <a href="/web/inicio?popup=preview" target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-900 underline"><MousePointerClick className="size-4" />Verlo en la página</a>
        <Switch on={p.on} onChange={(v) => { set({ on: v }); save(v, { ...p, on: v }); }} disabled={busy} />
      </Card>

      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Vistas (30 días)" value={s.views} />
        <Stat label="Clics en el botón" value={s.clicks} />
        <Stat label="Leads del pop-up" value={s.leads} />
        <Stat label="Conversión" value={`${s.rate}%`} sub={`${s.closes} lo cerraron sin responder`} />
      </div>

      {warning && <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900"><AlertTriangle className="mt-0.5 size-4 shrink-0" /><div>{warning}</div><button onClick={() => setWarning(null)} aria-label="Cerrar aviso" className="ml-auto"><X className="size-4" /></button></div>}

      <div className="grid gap-5 lg:grid-cols-[1fr_400px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Contenido" subtitle="Escribe en español; inglés y portugués son opcionales (si faltan se usa el español)." action={<LangPick lang={lang} setLang={setLang} />} />
            <div className="space-y-4 px-5 pb-5">
              <div className="flex flex-wrap items-center gap-2 text-xs"><span className="font-semibold text-stone-500">Ideas rápidas:</span>{IDEAS.map((i) => <button key={i.label} onClick={() => set(i.p)} className="rounded-full bg-stone-100 px-3 py-1 font-semibold text-ink-900 hover:bg-gold-100">{i.label}</button>)}</div>
              <Field label="Etiqueta pequeña (opcional)" hint={`${p.badge[lang].length}/40`}><Input maxLength={40} value={p.badge[lang]} onChange={(e) => setTri('badge', e.target.value)} placeholder="Gratis · Cupos limitados" /></Field>
              <Field label={`Título${lang === 'es' ? ' *' : ''}`} hint={`${p.title[lang].length}/90`}><Input maxLength={90} value={p.title[lang]} onChange={(e) => setTri('title', e.target.value)} placeholder="¿Cuánto puedes comprar?" /></Field>
              <Field label="Texto" hint={`${p.text[lang].length}/400`}><Textarea rows={3} maxLength={400} value={p.text[lang]} onChange={(e) => setTri('text', e.target.value)} /></Field>
              <Field label="Texto del botón" hint={`${p.button[lang].length}/40`}><Input maxLength={40} value={p.button[lang]} onChange={(e) => setTri('button', e.target.value)} placeholder={p.kind === 'lead' ? 'Quiero que me llamen' : 'Ver más'} /></Field>
              <Hint>No pongas tasas, pagos mensuales ni montos de inicial: en anuncios de hipotecas eso obliga a mostrar el APR y los términos completos. Si lo haces, el panel te avisa al guardar.</Hint>
            </div>
          </Card>

          <Card>
            <CardHeader title="Acción" subtitle="Qué pasa cuando el visitante responde." />
            <div className="space-y-4 px-5 pb-5">
              <div className="grid gap-3 sm:grid-cols-2">
                {([['link', 'Botón con enlace', 'Lleva a una guía, un evento, la agenda o cualquier página.'], ['lead', 'Formulario corto', 'Nombre, teléfono y email con consentimiento TCPA. El lead entra al CRM.']] as const).map(([k, t, d]) => (
                  <button key={k} onClick={() => set({ kind: k })} className={clsx('rounded-xl border p-4 text-left transition', p.kind === k ? 'border-gold-500 bg-gold-50 ring-1 ring-gold-500' : 'border-stone-200 hover:border-stone-300')}>
                    <p className="text-sm font-bold text-ink-950">{t}</p><p className="mt-1 text-xs text-stone-500">{d}</p>
                  </button>
                ))}
              </div>
              {p.kind === 'link'
                ? <Field label="Enlace del botón *"><Input value={p.link} onChange={(e) => set({ link: e.target.value })} placeholder="/agendar, /guia/primera-casa o https://…" /></Field>
                : <Field label="El lead entra al CRM como" hint="Define el embudo y el programa."><Select value={p.goal} onChange={(e) => set({ goal: e.target.value })}>{Object.entries(data.goals).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>}
            </div>
          </Card>

          <Card>
            <CardHeader title="Cuándo y dónde aparece" />
            <div className="space-y-4 px-5 pb-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Momento">
                  <Select value={p.trigger} onChange={(e) => set({ trigger: e.target.value as Popup['trigger'] })}>
                    <option value="delay">Después de unos segundos</option><option value="scroll">Al bajar por la página</option><option value="exit">Cuando va a salir de la página</option>
                  </Select>
                </Field>
                {p.trigger === 'delay' && <Field label="Segundos"><Input type="number" min={0} max={120} value={p.delay} onChange={(e) => set({ delay: Number(e.target.value) })} /></Field>}
                {p.trigger === 'scroll' && <Field label="Porcentaje de la página"><Input type="number" min={10} max={90} value={p.scroll} onChange={(e) => set({ scroll: Number(e.target.value) })} /></Field>}
                {p.trigger === 'exit' && <p className="self-end pb-2 text-xs text-stone-500">En computadora: al mover el mouse hacia arriba para salir. En celular: a los 20 segundos.</p>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Frecuencia">
                  <Select value={p.frequency} onChange={(e) => set({ frequency: e.target.value as Popup['frequency'] })}>
                    <option value="days">Una vez cada ciertos días</option><option value="session">Una vez por visita</option><option value="always">En cada página que abra</option>
                  </Select>
                </Field>
                {p.frequency === 'days' && <Field label="Cada cuántos días"><Input type="number" min={1} max={90} value={p.days} onChange={(e) => set({ days: Number(e.target.value) })} /></Field>}
              </div>
              <p className="text-xs text-stone-500">Quien ya hizo clic o dejó sus datos no lo vuelve a ver.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Desde (opcional)"><Input type="date" value={p.start} onChange={(e) => set({ start: e.target.value })} /></Field>
                <Field label="Hasta (opcional)" hint="Se apaga solo después de esta fecha."><Input type="date" value={p.end} onChange={(e) => set({ end: e.target.value })} /></Field>
              </div>
              <Field label="Páginas" hint={p.pages.length ? `${p.pages.length} seleccionada(s)` : 'Todas las páginas'}>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => set({ pages: [] })} className={clsx('rounded-full px-3 py-1.5 text-xs font-semibold', !p.pages.length ? 'bg-ink-950 text-white' : 'bg-stone-100 text-ink-900 hover:bg-stone-200')}>Todas</button>
                  {mainPages.map((pg) => <button key={pg} onClick={() => togglePage(pg)} className={clsx('rounded-full px-3 py-1.5 text-xs font-semibold', p.pages.includes(pg) ? 'bg-ink-950 text-white' : 'bg-stone-100 text-ink-900 hover:bg-stone-200')}>{pageName(pg)}</button>)}
                </div>
              </Field>
              <label className="flex items-center gap-2 text-sm text-ink-900"><input type="checkbox" className="size-4 accent-[#03002e]" checked={reset} onChange={(e) => setReset(e.target.checked)} /> Mostrarlo de nuevo a quienes ya lo cerraron (úsalo cuando cambies de campaña)</label>
            </div>
          </Card>

          <div className="flex justify-end gap-2">
            <Button variant="primary" icon={<Save className="size-4" />} loading={busy} onClick={() => save()}>{p.on ? 'Guardar y publicar' : 'Guardar'}</Button>
          </div>
        </div>

        <div className="space-y-5 lg:sticky lg:top-4 lg:h-fit">
          <Card>
            <CardHeader title="Vista previa" action={<LangPick lang={lang} setLang={setLang} />} />
            <div className="px-5 pb-5">
              <Preview p={p} lang={lang} />
              {!p.on && <p className="mt-2 text-xs text-stone-500">Apagado: no se muestra en el sitio.</p>}
            </div>
          </Card>
          <Card>
            <CardHeader title="Diseño" />
            <div className="space-y-4 px-5 pb-5">
              <Field label="Estilo"><Select value={p.style} onChange={(e) => set({ style: e.target.value as Popup['style'] })}><option value="light">Blanco</option><option value="dark">Azul marino</option><option value="gold">Dorado suave</option></Select></Field>
              <Field label="Imagen (opcional)" hint="PNG, JPG o WebP, máximo 3 MB. Ideal 920 × 440 px.">
                <div className="flex gap-2">
                  <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }} />
                  <Button icon={<ImagePlus className="size-4" />} onClick={() => fileRef.current?.click()}>{p.image ? 'Cambiar' : 'Subir imagen'}</Button>
                  {p.image && <Button variant="ghost" icon={<Trash2 className="size-4" />} onClick={removeImg}>Quitar</Button>}
                </div>
              </Field>
              <a href="/web/inicio?popup=preview" target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-900 underline"><MousePointerClick className="size-4" />Probarlo en la página</a>
              <p className="text-xs text-stone-500">La prueba lo muestra al instante aunque esté apagado o ya lo hayas cerrado. Guarda antes de probar.</p>
            </div>
          </Card>
          {s.views > 0 && <button onClick={() => refetch()} className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-ink-900"><RotateCcw className="size-3" />Actualizar números</button>}
        </div>
      </div>
    </div>
  );
}

function LangPick({ lang, setLang }: { lang: L; setLang: (l: L) => void }) {
  return <div className="flex gap-1">{(['es', 'en', 'pt'] as const).map((l) => <button key={l} onClick={() => setLang(l)} className={clsx('rounded-md px-2 py-1 text-xs font-bold uppercase', lang === l ? 'bg-ink-950 text-white' : 'text-stone-500 hover:bg-stone-100')}>{l}</button>)}</div>;
}

function Preview({ p, lang }: { p: Popup; lang: L }) {
  const tx = (o: Tri) => o[lang] || o.es;
  const dark = p.style === 'dark';
  return (
    <div className={clsx('relative overflow-hidden rounded-xl bg-[#03002E]/60 p-4', !p.on && 'opacity-60')}>
      <div className={clsx('mx-auto max-w-[320px] overflow-hidden rounded-2xl shadow-xl', dark ? 'bg-[#03002E] text-white' : p.style === 'gold' ? 'bg-[linear-gradient(160deg,#FFFBEA,#F8E7A8)] text-[#03002E]' : 'bg-white text-[#03002E]')}>
        {p.image && <img src={p.image} alt="" className="max-h-32 w-full object-cover" />}
        <div className="p-5">
          {tx(p.badge) && <span className={clsx('mb-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold tracking-wide uppercase', dark ? 'bg-[#F4E478]/15 text-[#F4E478]' : 'bg-[#FBF3D5] text-[#7A5A06]')}>{tx(p.badge)}</span>}
          <p className="text-lg leading-tight font-extrabold">{tx(p.title) || 'Escribe el título'}</p>
          {tx(p.text) && <p className={clsx('mt-1.5 text-xs leading-relaxed', dark ? 'text-[#C9C7E0]' : 'text-[#4A4865]')}>{tx(p.text)}</p>}
          {p.kind === 'lead' && <div className="mt-3 space-y-1.5">{['Nombre completo', 'Teléfono', 'Email (opcional)'].map((x) => <div key={x} className="h-8 rounded-lg border border-stone-300 bg-white px-2 text-[11px] leading-8 text-stone-400">{x}</div>)}<p className={clsx('text-[9px] leading-snug', dark ? 'text-[#C9C7E0]' : 'text-stone-500')}>☐ Acepto que me contacten por llamada, SMS, WhatsApp y email… (texto TCPA completo)</p></div>}
          <div className="mt-3 rounded-lg bg-[linear-gradient(90deg,#B07908,#D9B23F_50%,#F4E478)] py-2.5 text-center text-sm font-extrabold text-[#03002E]">{tx(p.button) || (p.kind === 'lead' ? 'Enviar' : '→')}</div>
        </div>
      </div>
    </div>
  );
}
