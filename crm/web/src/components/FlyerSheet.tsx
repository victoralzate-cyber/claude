import { useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { formatPhone } from '../lib/format';
import { Card, Field, Input, Select, Textarea } from './ui';
import { Logo } from './Brand';
import { useBrand, brandLine } from '../lib/brand';

export type FlyerData = {
  partner: { id: number; name: string; company?: string; phone?: string; email?: string; license?: string };
  url: string; qr: string;
  lo: { name: string; phone?: string; email?: string; nmls?: string; title?: string };
  company: { name: string; nmls?: string; phone?: string; website?: string; disclaimer?: string };
  rate: { rate: number; apr: number } | null; notify?: boolean; portal?: boolean;
};

const PRESETS = {
  propiedad: { title: 'Tu nueva casa te espera', sub: 'Mira cuánto podrías pagar al mes y pre-califícate en 2 minutos.', bullets: 'Programas desde 3.5% de inicial\nAyuda para la inicial y costos de cierre\nOpciones con ITIN y para self-employed' },
  primera: { title: '¿Listo para tu primera casa?', sub: 'Te ayudamos a pre-aprobarte en días, no semanas.', bullets: 'Desde 3.5% de inicial (FHA)\nProgramas de ayuda para la inicial\nOpciones con ITIN y para self-employed\nAsesoría en español, sin costo' },
  inversion: { title: 'Invierte con la renta, no con tus taxes', sub: 'Préstamos DSCR, Fix & Flip y Multifamily para inversionistas.', bullets: 'Califica con la renta de la propiedad\nCompra a nombre de tu LLC\nRenta corta (Airbnb) y larga\nCierres rápidos para no perder el deal' },
  open: { title: 'Open House', sub: 'Pregúntanos cuánto pagarías al mes por esta casa.', bullets: 'Pre-calificación en 2 minutos\nSin afectar tu crédito\nPrograma correcto para tu caso\nAtención en español e inglés' },
};
type PresetKey = keyof typeof PRESETS;
const usd = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
const num = (v: string) => { const n = Number(String(v).replace(/[$,\s]/g, '')); return Number.isFinite(n) ? n : 0; };

export type FlyerState = {
  preset: PresetKey; title: string; sub: string; bullets: string; address: string; photo: string | null;
  price: string; downPct: string; rate: string; apr: string; taxes: string; insurance: string; hoa: string; showPayment: boolean;
};
export const initialFlyer = (rate: FlyerData['rate'], preset: PresetKey = 'propiedad'): FlyerState => ({
  preset, ...PRESETS[preset], address: '', photo: null, price: '', downPct: '3.5', rate: rate ? String(rate.rate) : '', apr: rate ? String(rate.apr) : '',
  taxes: '', insurance: '', hoa: '', showPayment: true,
});

/** Payment example with the disclosures Reg Z requires once a payment amount is advertised. */
export function paymentExample(f: FlyerState) {
  const price = num(f.price), down = Math.min(Math.max(num(f.downPct), 0), 100), rate = num(f.rate), apr = num(f.apr);
  if (!f.showPayment || f.preset !== 'propiedad' || !(price > 0) || !(rate > 0) || !(apr >= rate)) return null;
  const loan = price * (1 - down / 100), r = rate / 100 / 12, n = 360;
  const pi = loan * r / (1 - Math.pow(1 + r, -n));
  const taxes = num(f.taxes) / 12, ins = num(f.insurance) / 12, hoa = num(f.hoa);
  const total = pi + taxes + ins + hoa;
  const extras = [taxes && 'impuestos', ins && 'seguro de la casa', hoa && 'HOA'].filter(Boolean) as string[];
  const disclosure = `Ejemplo de pago: precio de ${usd(price)}, inicial de ${down}% (${usd(price * down / 100)}), préstamo de ${usd(loan)} a 30 años con tasa fija de ${rate}% (APR ${apr}%): 360 pagos mensuales de capital e interés de ${usd(pi)}.${extras.length ? ` El pago total estimado incluye ${extras.join(', ')} según los valores indicados.` : ' No incluye impuestos ni seguros; el pago real será mayor.'} No incluye seguro hipotecario (PMI/MIP), que aplica con menos de 20% de inicial y aumenta el pago. Tasas y APR de ejemplo, sujetas a cambio sin aviso y a aprobación de crédito; no es una oferta ni un compromiso de préstamo.`;
  return { loan, pi, total, down, disclosure };
}

export function FlyerEditor({ data, f, setF, canEditRate, to, setTo }: { data: FlyerData; f: FlyerState; setF: (f: FlyerState) => void; canEditRate: boolean; to: string; setTo: (t: 'apply' | 'calculadora') => void }) {
  const brand = useBrand();
  const set = (k: keyof FlyerState, v: any) => setF({ ...f, [k]: v });
  const [photoErr, setPhotoErr] = useState('');
  function onPhoto(file?: File) {
    setPhotoErr('');
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return setPhotoErr('Usa una foto JPG, PNG o WEBP.');
    if (file.size > 8 * 1024 * 1024) return setPhotoErr('La foto pesa más de 8 MB.');
    const rd = new FileReader(); rd.onload = () => set('photo', String(rd.result)); rd.readAsDataURL(file);
  }
  const pay = paymentExample(f);
  return (
    <Card className="space-y-3 p-5 print:hidden">
      <Field label="Plantilla"><Select value={f.preset} onChange={(e) => { const k = e.target.value as PresetKey; setF({ ...f, preset: k, ...PRESETS[k] }); }}>
        <option value="propiedad">Propiedad (con pago estimado)</option><option value="primera">Primera casa</option><option value="inversion">Inversionistas</option><option value="open">Open House</option></Select></Field>
      <Field label="El QR lleva a"><Select value={to} onChange={(e) => setTo(e.target.value as any)}><option value="apply">Pre-calificación</option><option value="calculadora">Calculadora de pagos</option></Select></Field>
      <Field label="Dirección de la propiedad"><Input value={f.address} onChange={(e) => set('address', e.target.value)} placeholder="123 Main St, Orlando, FL" /></Field>
      {f.preset === 'propiedad' && <>
        <Field label="Foto de la propiedad" hint={photoErr || 'No se guarda: solo se usa para imprimir este flyer.'}>
          {f.photo ? <div className="relative"><img src={f.photo} alt="" className="h-28 w-full rounded-lg object-cover" /><button type="button" onClick={() => set('photo', null)} className="absolute top-1.5 right-1.5 rounded-full bg-white/90 p-1" aria-label="Quitar foto"><X className="size-4" /></button></div>
            : <label className="flex h-20 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-stone-300 text-sm text-stone-500 hover:bg-stone-50"><ImagePlus className="size-5" />Subir foto<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} /></label>}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Precio"><Input inputMode="numeric" value={f.price} onChange={(e) => set('price', e.target.value)} placeholder="350,000" /></Field>
          <Field label="Inicial (%)"><Select value={f.downPct} onChange={(e) => set('downPct', e.target.value)}>{['3', '3.5', '5', '10', '15', '20', '25'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
          <Field label="Tasa (%)">{canEditRate ? <Input inputMode="decimal" value={f.rate} onChange={(e) => set('rate', e.target.value)} placeholder="6.25" /> : <Input value={f.rate || '—'} disabled />}</Field>
          <Field label="APR (%)">{canEditRate ? <Input inputMode="decimal" value={f.apr} onChange={(e) => set('apr', e.target.value)} placeholder="6.41" /> : <Input value={f.apr || '—'} disabled />}</Field>
          <Field label="Impuestos / año"><Input inputMode="numeric" value={f.taxes} onChange={(e) => set('taxes', e.target.value)} placeholder="4,200" /></Field>
          <Field label="Seguro / año"><Input inputMode="numeric" value={f.insurance} onChange={(e) => set('insurance', e.target.value)} placeholder="2,400" /></Field>
          <Field label="HOA / mes"><Input inputMode="numeric" value={f.hoa} onChange={(e) => set('hoa', e.target.value)} placeholder="0" /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#03002e]" checked={f.showPayment} onChange={(e) => set('showPayment', e.target.checked)} />Mostrar pago mensual estimado</label>
        {f.showPayment && !pay && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{!canEditRate && !data.rate ? `${brand.short || 'El Loan Officer'} todavía no configuró la tasa de ejemplo para flyers. El flyer sale sin pago estimado.` : 'Para mostrar el pago escribe precio, tasa y APR (el APR es obligatorio por ley cuando anuncias un pago).'}</p>}
      </>}
      <Field label="Título"><Input value={f.title} onChange={(e) => set('title', e.target.value)} /></Field>
      <Field label="Subtítulo"><Input value={f.sub} onChange={(e) => set('sub', e.target.value)} /></Field>
      <Field label="Puntos (uno por línea)"><Textarea rows={4} value={f.bullets} onChange={(e) => set('bullets', e.target.value)} /></Field>
      <p className="text-xs text-stone-500">No prometas tasas ni aprobaciones. Cuando el flyer muestra un pago, el pie incluye automáticamente el ejemplo con inicial, plazo, tasa y APR (Reg Z), además de NMLS y Equal Housing.</p>
    </Card>
  );
}

export function FlyerSheet({ data, f, to }: { data: FlyerData; f: FlyerState; to: string }) {
  const brand = useBrand();
  const { partner: p, lo, company } = data;
  const pay = paymentExample(f);
  const property = f.preset === 'propiedad';
  const bullets = f.bullets.split('\n').filter(Boolean).slice(0, property ? 3 : 5);
  return (
    <article className="flyer-page w-full max-w-[816px] overflow-hidden rounded-xl print:overflow-visible bg-white shadow-lg ring-1 ring-stone-200 print:max-w-none print:rounded-none print:shadow-none print:ring-0" style={{ minHeight: 0, aspectRatio: '8.5 / 11' }}>
      <div className="flex h-full flex-col">
        <div className={`bg-brand-navy px-10 text-white ${property && f.photo ? 'pt-6 pb-5' : 'pt-9 pb-8'}`}>
          <div className="flex items-start justify-between"><Logo size="md" sub={null} /><span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-gold-300 uppercase">{property ? 'En venta' : f.preset === 'open' ? 'Open House' : 'Financiamiento'}</span></div>
          <h1 className={`${property && f.photo ? 'mt-4 text-[32px]' : 'mt-8 text-[40px]'} leading-[1.05] font-extrabold text-balance`}>{f.title}</h1>
          <p className="mt-2 text-lg text-stone-300">{f.sub}</p>
          {f.address && <p className="mt-2 text-base font-semibold text-gold-300">📍 {f.address}</p>}
        </div>
        {property && f.photo && <img src={f.photo} alt="" className="h-[190px] w-full object-cover print:h-[140px]" />}
        <div className="h-1.5 bg-brand-gold" />
        <div className="grid flex-1 grid-cols-[1fr_200px] gap-7 px-10 py-5">
          <div className="flex flex-col justify-center gap-4">
            {property && (num(f.price) > 0 || pay) && (
              <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
                {num(f.price) > 0 && <div><p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Precio</p><p className="text-[30px] leading-none font-extrabold text-ink-950">{usd(num(f.price))}</p></div>}
                {pay && <div className="rounded-xl bg-gold-50 px-4 py-2.5 ring-1 ring-gold-300"><p className="text-xs font-semibold tracking-wide text-gold-800 uppercase">Pago estimado*</p><p className="text-[30px] leading-none font-extrabold text-ink-950">{usd(pay.total)}<span className="text-base font-semibold text-stone-500">/mes</span></p><p className="mt-1 text-[11px] text-stone-600">{pay.down}% inicial · 30 años fijo · {f.rate}% (APR {f.apr}%)</p></div>}
              </div>
            )}
            <ul className="space-y-3">
              {bullets.map((b) => <li key={b} className={`flex gap-3 font-semibold text-ink-950 ${property ? 'text-[16px]' : 'text-[19px]'}`}><span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-gold text-sm text-ink-950">✓</span>{b}</li>)}
            </ul>
          </div>
          <div className="flex flex-col items-center justify-center rounded-2xl bg-stone-50 p-4 text-center ring-1 ring-stone-200">
            <img src={data.qr} alt="Código QR" className="w-full" />
            <p className="mt-2 text-sm font-bold text-ink-950">{to === 'apply' ? 'Escanea y pre-califícate en 2 minutos' : 'Escanea y calcula tu pago'}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-6 border-t border-stone-200 px-10 py-4">
          <div><p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Tu Loan Officer</p><p className="mt-0.5 text-lg font-extrabold">{lo.name}</p><p className="text-sm text-stone-600">{lo.title || 'Loan Officer'}{lo.nmls ? ` · NMLS #${lo.nmls}` : ''}</p>{lo.phone && <p className="text-sm font-semibold">{formatPhone(lo.phone)}</p>}{lo.email && <p className="text-sm text-stone-600">{lo.email}</p>}</div>
          <div><p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Tu Realtor</p><p className="mt-0.5 text-lg font-extrabold">{p.name}</p>{p.company && <p className="text-sm text-stone-600">{p.company}{p.license ? ` · Lic. ${p.license}` : ''}</p>}{p.phone && <p className="text-sm font-semibold">{formatPhone(p.phone)}</p>}{p.email && <p className="text-sm text-stone-600">{p.email}</p>}</div>
        </div>
        <footer className="space-y-1 bg-stone-100 px-10 py-3 text-[9.5px] leading-snug text-stone-500">
          {pay && <p>* {pay.disclosure}</p>}
          <p>{company.name}{company.nmls ? ` · NMLS #${company.nmls}` : ''}{brand.partner ? ` · ${brand.partner}${brand.partnerNmls ? ` NMLS #${brand.partnerNmls}` : ''}` : ''} · Equal Housing Opportunity. {company.disclaimer}</p>
        </footer>
      </div>
    </article>
  );
}
