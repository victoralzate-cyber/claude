import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Printer, Copy } from 'lucide-react';
import { api } from '../lib/api';
import { Button, PageLoader, copyText, useToast } from '../components/ui';
import { FlyerEditor, FlyerSheet, initialFlyer, type FlyerData, type FlyerState } from '../components/FlyerSheet';

export default function Flyer() {
  const { id } = useParams();
  const [to, setTo] = useState<'apply' | 'calculadora'>('apply');
  const { data } = useQuery({ queryKey: ['flyer', id, to], queryFn: () => api.get<FlyerData>(`/api/partners/${id}/flyer?to=${to}`) });
  const [f, setF] = useState<FlyerState | null>(null);
  const toast = useToast();
  useEffect(() => { if (data && !f) setF(initialFlyer(data.rate)); }, [data, f]);
  if (!data || !f) return <PageLoader />;
  return (
    <div className="mx-auto max-w-[1200px]">
      <div className="mb-5 flex flex-wrap items-center gap-3 print:hidden">
        <Link to={`/partners/${id}`} className="flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-ink-950"><ArrowLeft className="size-4" />Volver al aliado</Link>
        <div className="flex-1" />
        <Button icon={<Copy className="size-4" />} onClick={() => copyText(data.url, toast)}>Copiar link con atribución</Button>
        <Button variant="primary" icon={<Printer className="size-4" />} onClick={() => window.print()}>Imprimir / PDF</Button>
      </div>
      <div className="grid gap-6 lg:grid-cols-[340px_1fr] print:block">
        <div className="space-y-3 print:hidden">
          <div className="rounded-xl bg-white p-4 text-sm text-stone-600 ring-1 ring-stone-200">
            <h2 className="mb-1 font-bold text-ink-950">Flyer co-branded</h2>
            Los leads del QR quedan asignados a <strong>{data.partner.name}</strong>{data.notify ? ' y le avisamos por email (solo nombre e inicial)' : ''}.
            {data.portal ? ' También puede crear sus propios flyers desde su portal de aliados.' : ' Activa su portal de aliados para que cree sus propios flyers.'}
          </div>
          <FlyerEditor data={data} f={f} setF={setF} canEditRate to={to} setTo={setTo} />
        </div>
        <div className="flex justify-center"><FlyerSheet data={data} f={f} to={to} /></div>
      </div>
    </div>
  );
}
