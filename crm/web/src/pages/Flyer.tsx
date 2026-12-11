import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Printer, Copy } from 'lucide-react';
import { api } from '../lib/api';
import { formatPhone } from '../lib/format';
import { Button, Card, Field, Input, PageLoader, Select, Textarea, copyText, useToast } from '../components/ui';
import { Logo } from '../components/Brand';

type FlyerData = { partner: { id: number; name: string; company?: string; phone?: string; email?: string; license?: string }; url: string; qr: string; lo: { name: string; phone?: string; email?: string; nmls?: string; title?: string }; company: { name: string; nmls?: string; phone?: string; website?: string; disclaimer?: string } };

const PRESETS = {
  primera: { title: '¿Listo para tu primera casa?', sub: 'Te ayudamos a pre-aprobarte en días, no semanas.', bullets: 'Desde 3.5% de inicial (FHA)\nProgramas de ayuda para la inicial\nOpciones con ITIN y para self-employed\nAsesoría en español, sin costo' },
  inversion: { title: 'Invierte con la renta, no con tus taxes', sub: 'Préstamos DSCR, Fix & Flip y Multifamily para inversionistas.', bullets: 'Califica con la renta de la propiedad\nCompra a nombre de tu LLC\nRenta corta (Airbnb) y larga\nCierres rápidos para no perder el deal' },
  open: { title: 'Open House', sub: 'Pregúntanos cuánto pagarías al mes por esta casa.', bullets: 'Pre-calificación en 2 minutos\nSin afectar tu crédito\nPrograma correcto para tu caso\nAtención en español e inglés' },
};

export default function Flyer() {
  const { id } = useParams();
  const [to, setTo] = useState<'apply' | 'calculadora'>('apply');
  const { data } = useQuery({ queryKey: ['flyer', id, to], queryFn: () => api.get<FlyerData>(`/api/partners/${id}/flyer?to=${to}`) });
  const [preset, setPreset] = useState<keyof typeof PRESETS>('primera');
  const [c, setC] = useState(PRESETS.primera);
  const [address, setAddress] = useState('');
  const toast = useToast();
  if (!data) return <PageLoader />;
  const { partner: p, lo, company } = data;
  return (
    <div className="mx-auto max-w-[1200px]">
      <div className="mb-5 flex flex-wrap items-center gap-3 print:hidden">
        <Link to={`/partners/${id}`} className="flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-ink-950"><ArrowLeft className="size-4" />Volver al aliado</Link>
        <div className="flex-1" />
        <Button icon={<Copy className="size-4" />} onClick={() => copyText(data.url, toast)}>Copiar link con atribución</Button>
        <Button variant="primary" icon={<Printer className="size-4" />} onClick={() => window.print()}>Imprimir / PDF</Button>
      </div>
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="space-y-3 p-5 print:hidden">
          <h2 className="font-bold">Flyer co-branded</h2>
          <p className="text-sm text-stone-500">Los leads que escaneen el QR quedan asignados a <strong>{p.name}</strong> en el CRM.</p>
          <Field label="Plantilla"><Select value={preset} onChange={(e) => { const k = e.target.value as keyof typeof PRESETS; setPreset(k); setC(PRESETS[k]); }}><option value="primera">Primera casa</option><option value="inversion">Inversionistas</option><option value="open">Open House</option></Select></Field>
          <Field label="El QR lleva a"><Select value={to} onChange={(e) => setTo(e.target.value as any)}><option value="apply">Pre-calificación</option><option value="calculadora">Calculadora de pagos</option></Select></Field>
          <Field label="Título"><Input value={c.title} onChange={(e) => setC({ ...c, title: e.target.value })} /></Field>
          <Field label="Subtítulo"><Input value={c.sub} onChange={(e) => setC({ ...c, sub: e.target.value })} /></Field>
          <Field label="Puntos (uno por línea)"><Textarea rows={5} value={c.bullets} onChange={(e) => setC({ ...c, bullets: e.target.value })} /></Field>
          <Field label="Dirección de la propiedad (opcional)"><Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="123 Main St, Orlando, FL" /></Field>
          <p className="text-xs text-stone-500">Revisa con tu compliance el contenido publicitario (no prometas tasas ni aprobaciones). El pie incluye NMLS y Equal Housing.</p>
        </Card>
        <div className="flex justify-center">
          <article className="flyer-page w-full max-w-[816px] overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-stone-200 print:max-w-none print:rounded-none print:shadow-none print:ring-0" style={{ aspectRatio: '8.5 / 11' }}>
            <div className="flex h-full flex-col">
              <header className="bg-brand-navy px-10 pt-9 pb-8 text-white">
                <div className="flex items-start justify-between"><Logo size="md" sub={null} /><span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-gold-300 uppercase">{address ? 'Open House' : 'Financiamiento'}</span></div>
                <h1 className="mt-8 text-[40px] leading-[1.05] font-extrabold text-balance">{c.title}</h1>
                <p className="mt-3 text-lg text-stone-300">{c.sub}</p>
                {address && <p className="mt-3 text-base font-semibold text-gold-300">📍 {address}</p>}
              </header>
              <div className="h-1.5 bg-brand-gold" />
              <div className="grid flex-1 grid-cols-[1fr_230px] gap-8 px-10 py-8">
                <ul className="space-y-3.5 self-center">
                  {c.bullets.split('\n').filter(Boolean).map((b) => <li key={b} className="flex gap-3 text-[19px] font-semibold text-ink-950"><span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-gold text-sm text-ink-950">✓</span>{b}</li>)}
                </ul>
                <div className="flex flex-col items-center justify-center rounded-2xl bg-stone-50 p-4 text-center ring-1 ring-stone-200">
                  <img src={data.qr} alt="Código QR" className="w-full" />
                  <p className="mt-2 text-sm font-bold text-ink-950">{to === 'apply' ? 'Escanea y pre-califícate en 2 minutos' : 'Escanea y calcula tu pago'}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-6 border-t border-stone-200 px-10 py-6">
                <div><p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Tu Loan Officer</p><p className="mt-1 text-lg font-extrabold">{lo.name}</p><p className="text-sm text-stone-600">{lo.title || 'Loan Officer'}{lo.nmls ? ` · NMLS #${lo.nmls}` : ''}</p>{lo.phone && <p className="text-sm font-semibold">{formatPhone(lo.phone)}</p>}{lo.email && <p className="text-sm text-stone-600">{lo.email}</p>}</div>
                <div><p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Tu Realtor</p><p className="mt-1 text-lg font-extrabold">{p.name}</p>{p.company && <p className="text-sm text-stone-600">{p.company}{p.license ? ` · Lic. ${p.license}` : ''}</p>}{p.phone && <p className="text-sm font-semibold">{formatPhone(p.phone)}</p>}{p.email && <p className="text-sm text-stone-600">{p.email}</p>}</div>
              </div>
              <footer className="bg-stone-100 px-10 py-3 text-[10px] leading-snug text-stone-500">{company.name}{company.nmls ? ` · NMLS #${company.nmls}` : ''} · Loan Factory NMLS #320841 · Equal Housing Opportunity. {company.disclaimer}</footer>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
