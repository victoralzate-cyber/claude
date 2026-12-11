import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Printer } from 'lucide-react';
import { api } from '../lib/api';
import { useMeta } from '../lib/session';
import { money, addDaysStr } from '../lib/format';
import { Button, Card, Field, Input, MoneyInput, PageLoader, Select, Textarea, Empty, useToast } from '../components/ui';

type Lang = 'es' | 'en';
const OCC: Record<string, [string, string]> = { primary: ['residencia principal', 'primary residence'], second: ['segunda vivienda', 'second home'], investment: ['propiedad de inversión', 'investment property'] };

const longDate = (s: string, lang: Lang) => new Date(s + 'T12:00:00').toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' });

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
  const down = f.price && f.amount ? f.price - f.amount : null;
  const occ = OCC[f.occupancy]?.[es ? 0 : 1] ?? f.occupancy;

  async function print() {
    window.print();
    try { await api.post(`/api/loans/${id}/activities`, { type: 'note', body: `Carta de pre-aprobación generada (${es ? 'español' : 'inglés'}) · precio ${money(f.price)} · préstamo ${money(f.amount)} · vence ${f.expires}` }); }
    catch { toast('La carta se generó, pero no se pudo registrar en la actividad.', 'error'); }
  }

  return (
    <div className="mx-auto grid max-w-[1300px] gap-6 xl:grid-cols-[360px_1fr] print:block">
      <style>{'@media print { @page { size: letter; margin: 0; } .letter { height: 100vh !important; min-height: 0 !important; overflow: hidden; font-size: 12.5px !important; line-height: 1.5 !important; } .letter .lp { padding-top: 22px !important; padding-bottom: 10px !important; } .letter .lsig { margin-top: 18px !important; } .letter td { padding-top: 6px !important; padding-bottom: 6px !important; } }'}</style>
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
        <article className="letter mx-auto flex min-h-[1056px] w-full max-w-[816px] flex-col bg-white text-[14px] leading-relaxed text-ink-950 shadow-xl ring-1 ring-stone-200 print:min-h-0 print:w-auto print:shadow-none print:ring-0">
          <div className="relative overflow-hidden bg-ink-950 px-14 pt-9 pb-7" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
            <img src="/brand/mark.png" alt="" aria-hidden className="absolute -top-6 -right-10 w-[260px] opacity-[0.07]" />
            <div className="relative flex items-end justify-between">
              <img src="/brand/logo.png" alt="Tony Valdes Loans" className="w-[170px]" />
              <div className="text-right text-[11px] leading-5 text-indigo-100/80">
                {st.company_website && <div className="font-semibold text-gold-300">{st.company_website.replace(/^https?:\/\//, '')}</div>}
                {st.company_phone && <div>{st.company_phone}</div>}
                {st.company_email && <div>{st.company_email}</div>}
                {st.company_nmls && <div>NMLS #{st.company_nmls}</div>}
              </div>
            </div>
          </div>
          <div className="h-[5px] bg-brand-gold" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }} />

          <div className="lp flex-1 px-14 pt-10 pb-8">
            <div className="text-right text-stone-600">{longDate(f.date, f.lang)}</div>
            <h2 className="mt-6 font-display text-[22px] font-extrabold tracking-tight">{es ? 'Carta de Pre-Aprobación' : 'Pre-Approval Letter'}</h2>
            <div className="mt-1 h-[3px] w-16 bg-brand-gold" />

            <p className="mt-7"><strong>{es ? 'Para:' : 'Re:'}</strong> {f.names}</p>
            {f.property && <p><strong>{es ? 'Propiedad:' : 'Property:'}</strong> {f.property}</p>}

            <p className="mt-5">{es ? 'A quien corresponda:' : 'To whom it may concern:'}</p>
            <p className="mt-3">
              {es
                ? <>Nos complace informarle que <strong>{f.names}</strong> {f.names.includes(' y ') ? 'han sido pre-aprobados' : 'ha sido pre-aprobado(a)'} para un préstamo hipotecario con los siguientes términos, después de revisar su información de crédito, ingresos y activos:</>
                : <>We are pleased to inform you that <strong>{f.names}</strong> {f.names.includes(' and ') ? 'have' : 'has'} been pre-approved for a mortgage loan with the following terms, based on a review of credit, income and asset information:</>}
            </p>

            <table className="mt-5 w-full overflow-hidden rounded-lg text-[14px] ring-1 ring-stone-200">
              <tbody className="divide-y divide-stone-200">
                {[
                  [es ? 'Precio de compra hasta' : 'Purchase price up to', money(f.price)],
                  [es ? 'Monto del préstamo' : 'Loan amount', money(f.amount)],
                  ...(down && down > 0 ? [[es ? 'Pago inicial' : 'Down payment', `${money(down)} (${((down / f.price) * 100).toFixed(1)}%)`]] : []),
                  [es ? 'Programa' : 'Loan program', f.program],
                  [es ? 'Uso de la propiedad' : 'Occupancy', occ],
                  [es ? 'Válida hasta' : 'Valid through', longDate(f.expires, f.lang)],
                ].map(([k, v]) => (
                  <tr key={k as string}><td className="w-[45%] bg-gold-50/60 px-4 py-2.5 font-semibold text-stone-700">{k}</td><td className="px-4 py-2.5 font-semibold tabular">{v}</td></tr>
                ))}
              </tbody>
            </table>

            {f.notes && <p className="mt-5 whitespace-pre-wrap">{f.notes}</p>}

            <p className="mt-5">
              {es
                ? 'Esta pre-aprobación está sujeta a una tasación satisfactoria, título libre de gravámenes, contrato de compraventa firmado, verificación final de la información presentada y a que no existan cambios materiales en la situación financiera del comprador antes del cierre.'
                : 'This pre-approval is subject to a satisfactory appraisal, clear title, an executed purchase contract, final verification of the information provided, and no material change in the borrower’s financial condition prior to closing.'}
            </p>
            <p className="mt-3">{es ? 'Para cualquier pregunta, no dude en contactarme directamente.' : 'Please feel free to contact me directly with any questions.'}</p>

            <div className="lsig mt-10">
              <div className="font-display text-lg italic text-ink-800">{lo?.name || st.company_name}</div>
              <div className="mt-1 h-px w-64 bg-stone-300" />
              <div className="mt-2 font-semibold">{lo?.name || st.company_name}</div>
              <div className="text-[13px] text-stone-600">{lo?.title || (es ? 'Loan Officer' : 'Loan Officer')}{lo?.nmls ? ` · NMLS #${lo.nmls}` : ''}</div>
              <div className="text-[13px] text-stone-600">{[lo?.phone, lo?.email].filter(Boolean).join(' · ')}</div>
            </div>
          </div>

          <footer className="px-14 pb-8">
            <p className="border-t border-stone-200 pt-3 text-[10px] leading-4 text-stone-500">
              {es ? st.disclaimer : 'This is not a commitment to lend or a rate guarantee. Subject to credit approval, verification and property evaluation. Equal Housing Opportunity.'}
            </p>
            <div className="mt-3 h-[4px] bg-brand-gold" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }} />
          </footer>
        </article>
      </div>
    </div>
  );
}

function lang(d: any): Lang { return d?.borrower?.language === 'en' ? 'en' : 'es'; }
