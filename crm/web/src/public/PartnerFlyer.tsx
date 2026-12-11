import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, Printer } from 'lucide-react';
import { api } from '../lib/api';
import { Button, PageLoader } from '../components/ui';
import { FlyerEditor, FlyerSheet, initialFlyer, type FlyerData, type FlyerState } from '../components/FlyerSheet';

/** The Realtor builds a co-branded flyer from their partner portal link. Rate and APR come from the LO only. */
export default function PartnerFlyer() {
  const { token } = useParams();
  const [to, setTo] = useState<'apply' | 'calculadora'>('apply');
  const { data, isLoading, error } = useQuery({ queryKey: ['pflyer', token, to], queryFn: () => api.get<FlyerData>(`/api/partner/${token}/flyer?to=${to}`), retry: false });
  const [f, setF] = useState<FlyerState | null>(null);
  useEffect(() => { if (data && !f) setF(initialFlyer(data.rate)); }, [data, f]);
  if (isLoading) return <PageLoader />;
  if (error || !data) return <div className="flex min-h-full items-center justify-center p-6 text-center text-stone-600"><div><AlertCircle className="mx-auto mb-3 size-8 text-stone-400" />Enlace inválido. / Invalid link.</div></div>;
  if (!f) return <PageLoader />;
  async function print() {
    api.post(`/api/partner/${token}/flyer`, { address: f!.address }).catch(() => {});
    window.print();
  }
  return (
    <div className="min-h-full bg-canvas px-5 py-6 print:min-h-0 print:p-0">
      <div className="mx-auto max-w-[1200px]">
        <div className="mb-5 flex flex-wrap items-center gap-3 print:hidden">
          <Link to={`/r/${token}`} className="flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-ink-950"><ArrowLeft className="size-4" />Mi portal</Link>
          <div className="flex-1" />
          <Button variant="primary" icon={<Printer className="size-4" />} onClick={print}>Imprimir / guardar PDF</Button>
        </div>
        <div className="grid gap-6 lg:grid-cols-[340px_1fr] print:block">
          <div className="space-y-3 print:hidden">
            <div className="rounded-xl bg-white p-4 text-sm text-stone-600 ring-1 ring-stone-200">
              <h1 className="mb-1 font-bold text-ink-950">Tu flyer con {data.lo.name.split(' ')[0]}</h1>
              Pon la dirección, el precio y una foto. Quien escanee el QR queda registrado como tu cliente y te avisamos por email. La tasa y el APR de ejemplo los define tu Loan Officer.
            </div>
            <FlyerEditor data={data} f={f} setF={setF} canEditRate={false} to={to} setTo={setTo} />
          </div>
          <div className="flex justify-center"><FlyerSheet data={data} f={f} to={to} /></div>
        </div>
      </div>
    </div>
  );
}
