import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Printer } from 'lucide-react';
import { api } from '../lib/api';
import { useMeta } from '../lib/session';
import { money, addDaysStr } from '../lib/format';
import { Button, Card, Field, Input, MoneyInput, PageLoader, Select, Textarea, Empty, useToast } from '../components/ui';

import { LetterDoc, LetterPrintStyle, OCC, type Lang } from '../components/LetterDoc';

export default function PreapprovalLetter() {
  const { id } = useParams();
  const meta = useMeta();
  const toast = useToast();
  const { data, isLoading } = useQuery({ queryKey: ['loan', id], queryFn: () => api.get(`/api/loans/${id}`) });
  const [f, setF] = useState<any>(null);

  useEffect(() => {
    if (!data || f) return;
    const l = data.loan;
    const names = [data.borrower, data.coBorrower].filter(Boolean).map((b: any) => `${b.first_name} ${b.last_name}`.trim()).join(lang(data) === 'es' ? ' y ' : ' and ');
    setF({
      lang: lang(data), names, price: l.purchase_price || null, amount: l.amount || null,
      program: meta?.programs[l.program]?.name || l.program, occupancy: l.occupancy || 'primary',
      property: l.property_address ? [l.property_address, l.property_city, l.property_state].filter(Boolean).join(', ') : '',
      date: addDaysStr(0), expires: addDaysStr(90), notes: '',
    });
  }, [data, meta, f]);

  if (isLoading || !meta) return <PageLoader />;
  if (!data) return <Empty title="Préstamo no encontrado" />;
  if (!f) return <PageLoader />;

  const st = meta.settings;
  const lo = meta.users.find((u) => u.id === data.loan.lo_id);
  const es = f.lang === 'es';
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e?.target ? e.target.value : e });

  async function print() {
    window.print();
    try { await api.post(`/api/loans/${id}/activities`, { type: 'note', body: `Carta de pre-aprobación generada (${es ? 'español' : 'inglés'}) · precio ${money(f.price)} · préstamo ${money(f.amount)} · vence ${f.expires}` }); }
    catch { toast('La carta se generó, pero no se pudo registrar en la actividad.', 'error'); }
  }

  return (
    <div className="mx-auto grid max-w-[1300px] gap-6 xl:grid-cols-[360px_1fr] print:block">
      <LetterPrintStyle />
      <Card className="no-print h-fit p-5">
        <Link to={`/loans/${id}`} className="mb-4 flex items-center gap-1.5 text-sm text-stone-500 hover:text-ink-900"><ArrowLeft className="size-4" />Volver al préstamo</Link>
        <h1 className="text-xl font-extrabold">Carta de pre-aprobación</h1>
        <p className="mt-1 text-sm text-stone-500">Revisa los datos. Los cambios aquí solo afectan la carta.</p>
        <div className="mt-5 space-y-3">
          <Field label="Idioma"><Select value={f.lang} onChange={set('lang')}><option value="es">Español</option><option value="en">English</option></Select></Field>
          <Field label="Comprador(es)"><Input value={f.names} onChange={set('names')} /></Field>
          <Field label="Precio de compra máximo"><MoneyInput value={f.price} onChange={set('price')} /></Field>
          <Field label="Monto del préstamo"><MoneyInput value={f.amount} onChange={set('amount')} /></Field>
          <Field label="Programa"><Input value={f.program} onChange={set('program')} /></Field>
          <Field label="Uso de la propiedad"><Select value={f.occupancy} onChange={set('occupancy')}>{Object.entries(OCC).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</Select></Field>
          <Field label="Propiedad (opcional)" hint="Déjalo vacío si aún está buscando casa."><Input value={f.property} onChange={set('property')} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fecha"><Input type="date" value={f.date} onChange={set('date')} /></Field>
            <Field label="Válida hasta"><Input type="date" value={f.expires} onChange={set('expires')} /></Field>
          </div>
          <Field label="Nota adicional (opcional)"><Textarea rows={3} value={f.notes} onChange={set('notes')} /></Field>
        </div>
        <Button variant="gold" size="lg" className="mt-5 w-full" icon={<Printer className="size-4" />} onClick={print} disabled={!f.names || !f.amount}>Imprimir / Guardar PDF</Button>
        <p className="mt-3 text-xs text-stone-500">En la ventana de impresión elige «Guardar como PDF». Se registra en la actividad del préstamo.</p>
      </Card>

      {/* Letter (US Letter proportions) */}
      <div className="overflow-x-auto">
        <LetterDoc f={f} company={{ name: st.company_name, website: st.company_website, phone: st.company_phone, email: st.company_email, nmls: st.company_nmls, disclaimer: st.disclaimer }} lo={lo} />
      </div>
    </div>
  );
}

function lang(d: any): Lang { return d?.borrower?.language === 'en' ? 'en' : 'es'; }
