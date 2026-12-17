import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { Palette, ImageUp, RotateCcw, Check, ChevronLeft, ChevronRight, Sparkles, Blocks, Building2, UserRound, Globe } from 'lucide-react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { Button, Card, CardHeader, Field, Input, PageLoader, Switch, useToast } from '../components/ui';

type State = {
  values: Record<string, string>; brand: any; themes: string[]; modules: { key: string; label: string }[]; original: boolean;
  uploads: { logo: boolean; mark: boolean }; siteImages: { total: number; replaced: number }; users: number;
};
const SWATCH: Record<string, string> = { gold: '#c9981f', blue: '#3b82f6', green: '#10b981', red: '#f43f5e', purple: '#8b5cf6', teal: '#14b8a6' };
const THEME_LABEL: Record<string, string> = { gold: 'Dorado', blue: 'Azul', green: 'Verde', red: 'Rojo', purple: 'Morado', teal: 'Turquesa' };

function useBrandState() {
  return useQuery<State>({ queryKey: ['brand-state'], queryFn: () => api.get('/api/brand') });
}
function useRefreshBrand() {
  const qc = useQueryClient();
  return (st?: State) => {
    if (st) qc.setQueryData(['brand-state'], st);
    qc.invalidateQueries({ queryKey: ['brand'] }); qc.invalidateQueries({ queryKey: ['meta'] });
  };
}

function CompanyFields({ f, set }: { f: Record<string, string>; set: (k: string) => (e: any) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Nombre de la empresa" required hint="Así aparece en la web, los correos, las cartas y el CRM."><Input value={f.company_name ?? ''} onChange={set('company_name')} placeholder="Ej. Pérez Home Loans" /></Field>
      <Field label="Slogan"><Input value={f.company_tagline ?? ''} onChange={set('company_tagline')} placeholder="Ej. Tu casa, nuestro compromiso" /></Field>
      <Field label="Teléfono"><Input value={f.company_phone ?? ''} onChange={set('company_phone')} /></Field>
      <Field label="Email de contacto"><Input type="email" value={f.company_email ?? ''} onChange={set('company_email')} /></Field>
      <Field label="Sitio web (dominio)" hint="Ej. perezhomeloans.com. Reemplaza el dominio original en la página web."><Input value={f.company_website ?? ''} onChange={set('company_website')} /></Field>
      <Field label="NMLS de la empresa"><Input inputMode="numeric" value={f.company_nmls ?? ''} onChange={set('company_nmls')} /></Field>
      <Field label="Dirección física" className="sm:col-span-2" hint="Obligatoria en cada correo masivo (CAN-SPAM)."><Input value={f.company_address ?? ''} onChange={set('company_address')} /></Field>
    </div>
  );
}
function AdvisorFields({ f, set }: { f: Record<string, string>; set: (k: string) => (e: any) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Nombre del Loan Officer principal" required hint="Firma de mensajes, IA y página web."><Input value={f.brand_advisor ?? ''} onChange={set('brand_advisor')} placeholder="Ej. María Pérez" /></Field>
      <Field label="Nombre corto" hint="Cómo lo llaman los clientes: “Agenda con María”."><Input value={f.brand_advisor_short ?? ''} onChange={set('brand_advisor_short')} placeholder="Ej. María" /></Field>
      <Field label="NMLS del Loan Officer" hint="Obligatorio en publicidad."><Input inputMode="numeric" value={f.brand_advisor_nmls ?? ''} onChange={set('brand_advisor_nmls')} /></Field>
      <div />
      <Field label="Lender / compañía socia (opcional)" hint="Si trabaja bajo otra compañía hipotecaria (Ruta A, vivienda principal)."><Input value={f.brand_partner ?? ''} onChange={set('brand_partner')} placeholder="Ej. Nombre del broker o banco" /></Field>
      <Field label="NMLS del socio"><Input inputMode="numeric" value={f.brand_partner_nmls ?? ''} onChange={set('brand_partner_nmls')} /></Field>
      <Field label="Marca propia para inversión (Ruta B)" hint="Non-QM / DSCR. Si lo dejas vacío: “Empresa Direct”."><Input value={f.brand_direct ?? ''} onChange={set('brand_direct')} /></Field>
      <Field label="Nombre de bienes raíces" hint="Para el pipeline de compradores y vendedores."><Input value={f.brand_realestate ?? ''} onChange={set('brand_realestate')} /></Field>
      <Field label="Prefijo de los préstamos" hint="Ej. PHL → PHL-2027-0001. Solo afecta préstamos nuevos."><Input maxLength={6} value={f.brand_prefix ?? ''} onChange={set('brand_prefix')} /></Field>
    </div>
  );
}

function ThemePicker({ themes, value, onChange }: { themes: string[]; value: string; onChange: (t: string) => void }) {
  return (
    <div className="flex flex-wrap gap-3">
      {themes.map((t) => (
        <button key={t} type="button" onClick={() => { onChange(t); document.documentElement.dataset.theme = t; }}
          className={clsx('flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold', value === t ? 'border-ink-900 ring-2 ring-ink-900/10' : 'border-stone-200 hover:border-stone-300')}>
          <span className="grid size-6 place-items-center rounded-full" style={{ background: SWATCH[t] }}>{value === t && <Check className="size-4 text-white" />}</span>{THEME_LABEL[t] || t}
        </button>
      ))}
    </div>
  );
}

function LogoUploads({ st, onChange }: { st: State; onChange: (s: State) => void }) {
  const toast = useToast();
  const [v, setV] = useState(Date.now());
  const refs = { logo: useRef<HTMLInputElement>(null), mark: useRef<HTMLInputElement>(null) };
  async function upload(kind: 'logo' | 'mark', file?: File) {
    if (!file) return;
    const fd = new FormData(); fd.append('file', file);
    try { const r = await api.post<State>(`/api/brand/${kind}`, fd); onChange(r); setV(Date.now()); toast('Imagen actualizada'); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function reset(kind: 'logo' | 'mark') { const r = await api.del<State>(`/api/brand/${kind}`); onChange(r); setV(Date.now()); }
  const box = (kind: 'logo' | 'mark', title: string, hint: string) => (
    <div className="rounded-xl border border-stone-200 p-4">
      <div className="text-sm font-semibold text-ink-900">{title}</div>
      <p className="mt-0.5 text-xs text-stone-500">{hint}</p>
      <div className={clsx('mt-3 grid h-28 place-items-center rounded-lg bg-ink-950 p-3')}>
        <img src={`/brand/${kind === 'logo' ? 'logo' : 'mark'}.png?v=${v}`} alt="" className={kind === 'logo' ? 'max-h-20 max-w-full' : 'size-20 object-contain'} />
      </div>
      <input ref={refs[kind]} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { upload(kind, e.target.files?.[0]); e.target.value = ''; }} />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="primary" icon={<ImageUp className="size-4" />} onClick={() => refs[kind].current?.click()}>Subir</Button>
        {st.uploads[kind] && <Button size="sm" variant="ghost" icon={<RotateCcw className="size-4" />} onClick={() => reset(kind)}>Quitar</Button>}
      </div>
    </div>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {box('logo', 'Logo horizontal', 'PNG con fondo transparente, ideal 600×160 px. Se ve sobre fondo oscuro y en cartas.')}
      {box('mark', 'Ícono cuadrado', 'PNG 512×512 px. Favicon, ícono de la app en el celular y marca de agua.')}
    </div>
  );
}

function ModuleSwitches({ st, f, setF }: { st: State; f: Record<string, string>; setF: (f: Record<string, string>) => void }) {
  return (
    <div className="divide-y divide-stone-100">
      {st.modules.map((m) => (
        <div key={m.key} className="flex items-center justify-between gap-4 py-3">
          <span className="text-sm text-stone-700">{m.label}</span>
          <Switch on={f[m.key] !== '0'} onChange={(on) => setF({ ...f, [m.key]: on ? '1' : '0' })} />
        </div>
      ))}
    </div>
  );
}

/** Ajustes → Marca */
export default function BrandSettings() {
  const { data: st } = useBrandState();
  const refresh = useRefreshBrand();
  const toast = useToast();
  const [f, setF] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (st) setF(st.values); }, [st]);
  if (!st) return <PageLoader />;
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  async function save() {
    setBusy(true);
    try { const r = await api.put<State>('/api/brand', f); refresh(r); toast('Marca guardada. La web y el CRM ya la usan.'); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-6">
      <Card><CardHeader title={<span className="flex items-center gap-2"><Building2 className="size-5 text-gold-600" />Empresa</span>} subtitle="Marca blanca: todo el CRM, la página web y su panel usan estos datos." />
        <div className="px-5 pb-5"><CompanyFields f={f} set={set} /></div></Card>
      <Card><CardHeader title={<span className="flex items-center gap-2"><UserRound className="size-5 text-gold-600" />Loan Officer y socios</span>} subtitle="Lo usa la IA, las firmas, las rutas A/B y los avisos legales." />
        <div className="px-5 pb-5"><AdvisorFields f={f} set={set} /></div></Card>
      <Card><CardHeader title={<span className="flex items-center gap-2"><Palette className="size-5 text-gold-600" />Logo y color</span>} />
        <div className="space-y-5 px-5 pb-5"><LogoUploads st={st} onChange={(r) => refresh(r)} /><div><div className="mb-1.5 text-[13px] font-medium text-stone-700">Color de acento</div><ThemePicker themes={st.themes} value={f.brand_theme || 'gold'} onChange={(t) => setF({ ...f, brand_theme: t })} /></div></div></Card>
      <Card><CardHeader title={<span className="flex items-center gap-2"><Blocks className="size-5 text-gold-600" />Módulos</span>} subtitle="Apaga lo que esta empresa no usa: desaparece del menú." />
        <div className="px-5 pb-3"><ModuleSwitches st={st} f={f} setF={setF} /></div></Card>
      <Card><CardHeader title={<span className="flex items-center gap-2"><Globe className="size-5 text-gold-600" />Página web</span>} />
        <div className="space-y-2 px-5 pb-5 text-sm text-stone-600">
          <p>Los nombres, NMLS, socio y dominio de las 20 páginas se cambian solos con estos datos.</p>
          {!st.original && <p>Fotos reemplazadas: <strong className="text-ink-900">{st.siteImages.replaced} de {st.siteImages.total}</strong>. Cambia las fotos del asesor original en <strong>Panel de la web → Imágenes</strong>; también revisa ahí los textos de “Sobre mí”, testimonios, términos y privacidad.</p>}
        </div></Card>
      <div className="flex justify-end"><Button variant="primary" loading={busy} onClick={save}>Guardar marca</Button></div>
    </div>
  );
}

/** First run of a new install: the admin sets the brand before using the CRM. */
export function SetupWizard() {
  const { user } = useSession();
  const { data: st } = useBrandState();
  const refresh = useRefreshBrand();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [f, setF] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (st) setF((x) => (Object.keys(x).length ? x : st.values)); }, [st]);
  if (user?.role !== 'admin' || !st || st.brand.setupDone) return null;
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const steps = ['Empresa', 'Loan Officer', 'Logo y color', 'Módulos'];
  async function next() {
    setBusy(true);
    try {
      const last = step === steps.length - 1;
      const r = await api.put<State>('/api/brand', { ...f, ...(last ? { finish: true } : {}) });
      refresh(r);
      if (last) toast('¡Listo! Tu CRM ya tiene tu marca.'); else setStep(step + 1);
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-ink-950/80 p-4 backdrop-blur-sm">
      <div className="mx-auto my-6 max-w-3xl rounded-2xl bg-white shadow-2xl">
        <div className="border-b border-stone-200 px-6 py-5">
          <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-gold-700 uppercase"><Sparkles className="size-4" />Instalación nueva</div>
          <h2 className="mt-1 font-display text-2xl font-extrabold text-ink-900">Configura tu marca</h2>
          <p className="mt-1 text-sm text-stone-500">4 pasos. Todo se puede cambiar después en Ajustes → Marca.</p>
          <ol className="mt-4 flex flex-wrap gap-2">
            {steps.map((s, i) => <li key={s} className={clsx('rounded-full px-3 py-1 text-xs font-semibold', i === step ? 'bg-ink-950 text-white' : i < step ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-500')}>{i + 1}. {s}</li>)}
          </ol>
        </div>
        <div className="px-6 py-5">
          {step === 0 && <CompanyFields f={f} set={set} />}
          {step === 1 && <AdvisorFields f={f} set={set} />}
          {step === 2 && <div className="space-y-5"><LogoUploads st={st} onChange={(r) => refresh(r)} /><div><div className="mb-1.5 text-[13px] font-medium text-stone-700">Color de acento</div><ThemePicker themes={st.themes} value={f.brand_theme || 'gold'} onChange={(t) => setF({ ...f, brand_theme: t })} /></div></div>}
          {step === 3 && <ModuleSwitches st={st} f={f} setF={setF} />}
        </div>
        <div className="flex items-center justify-between border-t border-stone-200 px-6 py-4">
          <Button variant="ghost" icon={<ChevronLeft className="size-4" />} disabled={step === 0} onClick={() => setStep(step - 1)}>Atrás</Button>
          <Button variant="primary" loading={busy} onClick={next}>{step === steps.length - 1 ? 'Terminar' : <span className="flex items-center gap-1">Siguiente<ChevronRight className="size-4" /></span>}</Button>
        </div>
      </div>
    </div>
  );
}
