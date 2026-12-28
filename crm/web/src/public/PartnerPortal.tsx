import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CalendarDays, Home, Phone, QrCode } from 'lucide-react';
import clsx from 'clsx';
import { api } from '../lib/api';
import { fdate, relTime, formatPhone, daysUntil, money } from '../lib/format';
import { Logo } from '../components/Brand';
import { PageLoader } from '../components/ui';
import { PortalLetters, PortalOpenHouses } from './RealtorKit';

export default function PartnerPortal() {
  const { token } = useParams();
  const { data, isLoading, error } = useQuery({ queryKey: ['partner-portal', token], queryFn: () => api.get(`/api/partner/${token}`), retry: false, refetchInterval: 60e3 });
  if (isLoading) return <PageLoader />;
  if (error || !data) return <div className="flex min-h-full items-center justify-center p-6 text-center text-stone-600"><div><AlertCircle className="mx-auto mb-3 size-8 text-stone-400" />Enlace inválido. / Invalid link.</div></div>;
  const { partner, loans, milestones, company, stats, history = [], pending = [] } = data;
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
        <PortalLetters token={token!} />
        <PortalOpenHouses token={token!} />
        {data.awaiting_auth > 0 && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">🔒 {data.awaiting_auth === 1 ? '1 cliente tuyo aún no autoriza' : `${data.awaiting_auth} clientes tuyos aún no autorizan`} compartir el avance de su préstamo. Aparecerán aquí cuando lo autoricen desde su portal o se lo confirmen a su Loan Officer.</p>}
        {stats && <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([['En proceso', stats.active], ['Cerrados este año', stats.closed_ytd], ['Volumen este año', money(stats.volume_ytd, true)], ['Referidos este año', stats.referred_ytd]] as const).map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-white p-4 text-center shadow-sm ring-1 ring-stone-200"><div className="font-display text-2xl font-extrabold text-ink-950 tabular">{v}</div><div className="text-xs text-stone-500">{k}</div></div>))}
        </div>}
        {pending.length > 0 && <section className="rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-200">
          <h2 className="font-bold text-amber-900">📋 Pendientes de tu parte ({pending.length})</h2>
          <p className="text-sm text-amber-800">Con esto evitamos atrasos en el cierre.</p>
          <ul className="mt-2 space-y-1 text-sm">{pending.map((x: any, i: number) => <li key={i} className="flex flex-wrap justify-between gap-2 rounded-lg bg-white/70 px-3 py-2"><span><b>{x.client}</b> · {x.name}</span>{x.due_date && <span className="text-amber-800">para el {fdate(x.due_date, { day: 'numeric', month: 'short' })}</span>}</li>)}</ul>
        </section>}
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
              {l.status !== 'closed' && (l.appraisal_due || l.contingency_date) && <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {l.appraisal_due && <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-700">🏠 Avalúo: {fdate(l.appraisal_due, { day: 'numeric', month: 'short' })}</span>}
                {l.contingency_date && <span className={clsx('rounded-full px-2.5 py-1', (daysUntil(l.contingency_date) ?? 99) <= 3 ? 'bg-amber-100 text-amber-800' : 'bg-stone-100 text-stone-700')}>⏳ Contingencia de financiamiento: {fdate(l.contingency_date, { day: 'numeric', month: 'short' })}</span>}
              </div>}
              {l.lo_name && <p className="mt-3 flex items-center gap-2 border-t border-stone-100 pt-3 text-sm text-stone-600">Loan Officer: <b>{l.lo_name}</b>{l.lo_phone && <a href={`tel:${l.lo_phone}`} className="flex items-center gap-1 text-gold-700"><Phone className="size-3.5" />{formatPhone(l.lo_phone)}</a>}</p>}
            </article>
          );
        })}
        {history.length > 0 && <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
          <h2 className="font-bold text-ink-950">🏆 Cierres juntos ({stats?.closed_all ?? history.length})</h2>
          <ul className="mt-2 divide-y divide-stone-100 text-sm">{history.slice(0, 25).map((h: any, i: number) => <li key={i} className="flex flex-wrap justify-between gap-2 py-2"><span><b>{h.client}</b>{h.program ? ` · ${h.program}` : ''}</span><span className="text-stone-500">{h.price ? money(h.price, true) + ' · ' : ''}{fdate(h.funded_date)}</span></li>)}</ul>
        </section>}
        <footer className="pt-6 text-center text-xs text-stone-400">{company.name}{company.nmls ? ` · NMLS #${company.nmls}` : ''}<br />Información confidencial para uso exclusivo del aliado.</footer>
      </main>
    </div>
  );
}
