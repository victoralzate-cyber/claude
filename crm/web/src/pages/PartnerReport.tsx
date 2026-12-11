import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Printer } from 'lucide-react';
import { api } from '../lib/api';
import { useMeta, stageName } from '../lib/session';
import { money, fdate } from '../lib/format';
import { Button, PageLoader, Empty } from '../components/ui';

export default function PartnerReport() {
  const { id } = useParams();
  const meta = useMeta();
  const { data, isLoading } = useQuery({ queryKey: ['partner', id], queryFn: () => api.get(`/api/partners/${id}`) });
  if (isLoading || !meta) return <PageLoader />;
  if (!data) return <Empty title="Aliado no encontrado" />;
  const { partner: p, loans } = data;
  const st = meta.settings;
  const year = new Date().getFullYear().toString();
  const active = loans.filter((l: any) => l.status === 'active' && !['lead', 'contacted'].includes(l.stage));
  const leads = loans.filter((l: any) => l.status === 'active' && ['lead', 'contacted'].includes(l.stage));
  const closed = loans.filter((l: any) => l.status === 'closed');
  const closedYear = closed.filter((l: any) => (l.funded_date || '').startsWith(year));
  const sum = (a: any[]) => a.reduce((x, l) => x + (l.amount || 0), 0);
  const order = meta.stages.map((s) => s.key);
  const pct = (l: any) => Math.round((order.indexOf(l.stage) / (order.length - 1)) * 100);
  const lo = meta.users.find((u) => u.role === 'admin') || meta.users[0];
  const color = { printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' } as const;
  return (
    <div className="mx-auto max-w-[900px]">
      <div className="no-print mb-4 flex items-center justify-between">
        <Link to={`/partners/${id}`} className="flex items-center gap-1.5 text-sm text-stone-500 hover:text-ink-900"><ArrowLeft className="size-4" />Volver al aliado</Link>
        <Button variant="gold" icon={<Printer className="size-4" />} onClick={() => window.print()}>Descargar PDF para el Realtor</Button>
      </div>
      <article className="overflow-hidden bg-white shadow-xl ring-1 ring-stone-200 print:shadow-none print:ring-0">
        <div className="relative overflow-hidden bg-ink-950 px-10 pt-8 pb-7 text-white print:pt-5 print:pb-4" style={color}>
          <img src="/brand/mark.png" alt="" aria-hidden className="absolute -top-8 -right-8 w-[240px] opacity-[0.07]" />
          <div className="relative flex flex-col items-center text-center">
            <img src="/brand/logo.png" alt="Tony Valdes Loans" className="w-[190px] print:w-[150px]" />
            <div className="mt-5 font-display text-2xl font-extrabold">Reporte de clientes referidos</div>
            <div className="mt-1 text-gold-300">{p.name}{p.company ? ` · ${p.company}` : ''}</div>
            <div className="mt-1 text-xs text-indigo-100/70">Actualizado el {new Date().toLocaleDateString('es-US', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
          </div>
        </div>
        <div className="h-[4px] bg-brand-gold" style={color} />
        <div className="px-10 py-8 print:py-5">
          <div className="grid grid-cols-4 gap-3">
            {[['En proceso', active.length, money(sum(active), true)], ['Prospectos', leads.length, 'Por contactar / en conversación'], [`Cerrados ${year}`, closedYear.length, money(sum(closedYear), true)], ['Cerrados en total', closed.length, money(sum(closed), true)]].map(([k, v, sub]) => (
              <div key={k as string} className="rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200"><div className="text-xs text-stone-500">{k}</div><div className="mt-1 font-display text-2xl font-extrabold text-ink-950">{v}</div><div className="text-xs text-stone-500">{sub}</div></div>
            ))}
          </div>

          <h2 className="mt-8 mb-3 print:mt-5 font-display text-base font-extrabold">Clientes en proceso</h2>
          {!active.length ? <p className="text-sm text-stone-500">Sin clientes en proceso en este momento.</p> : (
            <table className="w-full text-[13px]">
              <thead><tr className="border-b-2 border-gold-500 text-left text-xs text-stone-500"><th className="py-2">Cliente</th><th>Propiedad</th><th>Etapa</th><th className="w-32">Avance</th><th className="text-right">Cierre</th></tr></thead>
              <tbody className="divide-y divide-stone-100">
                {active.map((l: any) => (
                  <tr key={l.id} className="print-avoid">
                    <td className="py-2.5 print:py-1.5 font-semibold">{l.entity_name || `${l.first_name} ${l.last_name}`}</td>
                    <td className="text-stone-600">{l.property_address || 'Buscando propiedad'}</td>
                    <td>{stageName(meta, l.stage)}</td>
                    <td><div className="h-2 rounded-full bg-stone-100"><div className="h-2 rounded-full bg-brand-gold" style={{ width: `${pct(l)}%`, ...color }} /></div></td>
                    <td className="text-right tabular">{l.closing_date ? fdate(l.closing_date, { day: 'numeric', month: 'short' }) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {closed.length > 0 && <>
            <h2 className="mt-8 mb-3 print:mt-5 font-display text-base font-extrabold">Cierres recientes</h2>
            <table className="w-full text-[13px]">
              <thead><tr className="border-b-2 border-gold-500 text-left text-xs text-stone-500"><th className="py-2">Cliente</th><th>Propiedad</th><th className="text-right">Fecha</th></tr></thead>
              <tbody className="divide-y divide-stone-100">
                {closed.slice(0, 10).map((l: any) => <tr key={l.id}><td className="py-2.5 print:py-1.5 font-semibold">{l.entity_name || `${l.first_name} ${l.last_name}`}</td><td className="text-stone-600">{l.property_address || '—'}</td><td className="text-right tabular">{fdate(l.funded_date)}</td></tr>)}
              </tbody>
            </table>
          </>}

          <div className="print-avoid mt-10 print:mt-6 flex items-center justify-between rounded-xl bg-ink-950 p-5 text-white" style={color}>
            <div><div className="font-display text-lg font-bold text-gold-300">¡Gracias por tu confianza!</div><div className="text-sm text-indigo-100/80">Cada referido recibe atención en minutos y te mantenemos informado en cada paso.</div></div>
            <div className="text-right text-sm"><div className="font-semibold">{lo?.name}</div><div className="text-indigo-100/70">{[lo?.phone || st.company_phone, lo?.email || st.company_email].filter(Boolean).join(' · ')}</div></div>
          </div>
          <p className="mt-4 text-[10px] text-stone-500">Información confidencial para uso del agente. No incluye datos financieros del cliente. {st.company_name}{st.company_nmls ? ` · NMLS #${st.company_nmls}` : ''}.</p>
        </div>
      </article>
    </div>
  );
}
