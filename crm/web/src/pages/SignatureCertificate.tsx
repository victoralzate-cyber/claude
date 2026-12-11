import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Printer, ShieldCheck, ShieldAlert } from 'lucide-react';
import { api } from '../lib/api';
import { fdatetime } from '../lib/format';
import { useMeta } from '../lib/session';
import { Button, PageLoader, Empty } from '../components/ui';

export default function SignatureCertificate() {
  const { id } = useParams();
  const meta = useMeta();
  const { data, isLoading } = useQuery({ queryKey: ['signature', id], queryFn: () => api.get(`/api/signatures/${id}`) });
  if (isLoading) return <PageLoader />;
  if (!data) return <Empty title="Firma no encontrada" />;
  const st = meta?.settings || {};
  return (
    <div className="mx-auto max-w-[860px]">
      <div className="no-print mb-4 flex items-center justify-between">
        <Link to={`/loans/${data.loan.id}`} className="flex items-center gap-1.5 text-sm text-stone-500 hover:text-ink-900"><ArrowLeft className="size-4" />Volver al préstamo</Link>
        <Button variant="primary" icon={<Printer className="size-4" />} onClick={() => window.print()}>Imprimir / Guardar PDF</Button>
      </div>
      <article className="overflow-hidden bg-white shadow-xl ring-1 ring-stone-200 print:shadow-none print:ring-0">
        <div className="flex items-center justify-between bg-ink-950 px-10 py-6 print:py-4" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
          <img src="/brand/logo.png" alt="Tony Valdes Loans" className="w-[150px]" />
          <div className="text-right text-white"><div className="font-display text-lg font-extrabold">Documento firmado electrónicamente</div><div className="text-sm text-gold-300">Préstamo {data.loan.number}</div></div>
        </div>
        <div className="h-[4px] bg-brand-gold" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }} />
        <div className="px-10 py-8 text-[14px] leading-relaxed print:py-5 print:text-[12.5px]">
          <h1 className="font-display text-xl font-extrabold">{data.title}</h1>
          <div className="mt-4 whitespace-pre-wrap">{data.body}</div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 print:mt-4">
            <div>
              {data.signature && <img src={data.signature} alt="Firma" className="h-24 w-auto print:h-16" />}
              <div className="border-t border-stone-400 pt-1 font-semibold">{data.signer_name}</div>
              <div className="text-xs text-stone-500">Firmado el {fdatetime(data.signed_at)}</div>
            </div>
          </div>
          <section className="print-avoid mt-10 print:mt-5 rounded-xl bg-stone-50 p-5 text-[12px] ring-1 ring-stone-200">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">{data.hash_ok ? <ShieldCheck className="size-4 text-emerald-600" /> : <ShieldAlert className="size-4 text-red-600" />}Registro de auditoría</h2>
            <dl className="grid grid-cols-[170px_1fr] gap-x-4 gap-y-1.5">
              <dt className="text-stone-500">Cliente</dt><dd>{data.borrower.name}{data.borrower.email ? ` · ${data.borrower.email}` : ''}</dd>
              <dt className="text-stone-500">Nombre escrito al firmar</dt><dd>{data.signer_name}</dd>
              <dt className="text-stone-500">Solicitado</dt><dd>{fdatetime(data.created_at)}</dd>
              <dt className="text-stone-500">Firmado</dt><dd>{fdatetime(data.signed_at)}</dd>
              <dt className="text-stone-500">Dirección IP</dt><dd>{data.ip}</dd>
              <dt className="text-stone-500">Dispositivo</dt><dd className="break-all">{data.user_agent}</dd>
              <dt className="text-stone-500">Huella del documento (SHA-256)</dt><dd className="font-mono break-all">{data.doc_hash}</dd>
              <dt className="text-stone-500">Integridad</dt><dd className={data.hash_ok ? 'text-emerald-700' : 'text-red-700'}>{data.hash_ok ? 'El texto no ha cambiado desde que se firmó' : 'ALERTA: el texto no coincide con la huella'}</dd>
              <dt className="text-stone-500">Método</dt><dd>Firma dibujada en el portal seguro del cliente, con aceptación expresa de firma electrónica.</dd>
            </dl>
          </section>
          <p className="mt-6 print:mt-3 text-[10px] text-stone-500">{[st.company_name, st.company_nmls && `NMLS #${st.company_nmls}`, st.company_phone, st.company_website].filter(Boolean).join(' · ')}</p>
        </div>
      </article>
    </div>
  );
}
