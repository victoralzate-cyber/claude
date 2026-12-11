import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CalendarDays, Home, Phone, QrCode } from 'lucide-react';
import clsx from 'clsx';
import { api } from '../lib/api';
import { fdate, relTime, formatPhone, daysUntil } from '../lib/format';
import { Logo } from '../components/Brand';
import { PageLoader } from '../components/ui';

export default function PartnerPortal() {
  const { token } = useParams();
  const { data, isLoading, error } = useQuery({ queryKey: ['partner-portal', token], queryFn: () => api.get(`/api/partner/${token}`), retry: false, refetchInterval: 60e3 });
  if (isLoading) return <PageLoader />;
  if (error || !data) return <div className="flex min-h-full items-center justify-center p-6 text-center text-stone-600"><div><AlertCircle className="mx-auto mb-3 size-8 text-stone-400" />Enlace inválido. / Invalid link.</div></div>;
  const { partner, loans, milestones, company } = data;
  const active = loans.filter((l: any) => l.status !== 'closed');
  const closed = loans.filter((l: any) => l.status === 'closed');
  const total = milestones.length - 1;
  return (
    <div className="min-h-full bg-canvas">
      <header className="relative overflow-hidden border-b-[3px] border-gold-500 bg-brand-navy text-white">
        <div className="mx-auto flex max-w-5xl justify-center px-5 pt-7 pb-4"><Logo size="md" sub="Portal de aliados" /></div>
        <div className="mx-auto max-w-5xl px-5 pt-2 pb-10 text-center">
          <p className="text-gold-300">Hola, {partner.name.split(' ')[0]} 🤝</p>
          <h1 className="mt-1 text-[32px] font-extrabold">Tus clientes en proceso</h1>
          <p className="mt-2 text-stone-400">{active.length} activos · {closed.length} cerrados recientemente · se actualiza en tiempo real</p>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-4 px-5 py-8">
        <Link to={`/r/${token}/flyer`} className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gold-300 transition hover:ring-gold-500">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-gold text-ink-950"><QrCode className="size-6" /></span>
          <span className="flex-1"><span className="block font-bold text-ink-950">Crea un flyer de tu propiedad</span><span className="block text-sm text-stone-500">Con foto, precio, pago estimado y un QR: los compradores que lo escaneen quedan registrados como tus clientes.</span></span>
          <span className="text-sm font-semibold text-gold-700">Crear →</span>
        </Link>
        {!loans.length && <p className="rounded-xl bg-white p-8 text-center text-stone-500 ring-1 ring-stone-200">Todavía no hay clientes activos. ¡Gracias por tus referidos!</p>}
        {[...active, ...closed].map((l: any) => {
          const d = daysUntil(l.closing_date);
          const pct = l.status === 'closed' ? 100 : Math.round((l.milestone / total) * 100);
          return (
            <article key={l.number} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{l.client}</h2>
                  <p className="flex flex-wrap items-center gap-x-3 text-sm text-stone-500">{l.property_address && <span className="flex items-center gap-1"><Home className="size-3.5" />{l.property_address}</span>}<span>{l.program}</span></p>
                </div>
                <div className="text-right">
                  <span className={clsx('inline-block rounded-full px-3 py-1 text-sm font-semibold', l.status === 'closed' ? 'bg-emerald-50 text-emerald-700' : 'bg-gold-50 text-gold-700')}>{l.status === 'closed' ? 'Cerrado ✓' : l.stage}</span>
                  {l.closing_date && <p className={clsx('mt-1 flex items-center justify-end gap-1 text-sm', d !== null && d <= 7 && l.status !== 'closed' ? 'font-semibold text-amber-700' : 'text-stone-500')}><CalendarDays className="size-3.5" />Cierre {fdate(l.closing_date, { day: 'numeric', month: 'short' })}</p>}
                </div>
              </div>
              <div className="mt-4">
                <div className="flex gap-1">{milestones.map((_: any, i: number) => <span key={i} className={clsx('h-2 flex-1 rounded-full', i <= l.milestone || l.status === 'closed' ? 'bg-gold-400' : 'bg-stone-200')} />)}</div>
                <div className="mt-2 flex justify-between text-xs text-stone-500"><span>{pct}% del proceso</span><span>Actualizado {relTime(l.updated_at)}</span></div>
              </div>
              {l.lo_name && <p className="mt-3 flex items-center gap-2 border-t border-stone-100 pt-3 text-sm text-stone-600">Loan Officer: <b>{l.lo_name}</b>{l.lo_phone && <a href={`tel:${l.lo_phone}`} className="flex items-center gap-1 text-gold-700"><Phone className="size-3.5" />{formatPhone(l.lo_phone)}</a>}</p>}
            </article>
          );
        })}
        <footer className="pt-6 text-center text-xs text-stone-400">{company.name}{company.nmls ? ` · NMLS #${company.nmls}` : ''}<br />Información confidencial para uso exclusivo del aliado.</footer>
      </main>
    </div>
  );
}
