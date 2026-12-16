// The pre-approval letter itself (US Letter), shared by the CRM editor and the public offer-letter page (/carta/:token).
import { money } from '../lib/format';

export type Lang = 'es' | 'en';
export type LetterData = { lang: Lang; names: string; price: number | null; amount: number | null; program: string; occupancy: string; property?: string; date: string; expires: string; notes?: string };
export type LetterCompany = { name?: string; website?: string; phone?: string; email?: string; nmls?: string; disclaimer?: string };
export type LetterLo = { name?: string; title?: string; nmls?: string; phone?: string; email?: string } | null | undefined;
export const OCC: Record<string, [string, string]> = { primary: ['residencia principal', 'primary residence'], second: ['segunda vivienda', 'second home'], investment: ['propiedad de inversión', 'investment property'] };
const longDate = (s: string, lang: Lang) => new Date(s + 'T12:00:00').toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' });

export function LetterPrintStyle() {
  return <style>{'@media print { @page { size: letter; margin: 0; } .letter { height: 100vh !important; min-height: 0 !important; overflow: hidden; font-size: 12.5px !important; line-height: 1.5 !important; } .letter .lp { padding-top: 22px !important; padding-bottom: 10px !important; } .letter .lsig { margin-top: 18px !important; } .letter td { padding-top: 6px !important; padding-bottom: 6px !important; } }'}</style>;
}

export function LetterDoc({ f, company, lo }: { f: LetterData; company: LetterCompany; lo: LetterLo }) {
  const es = f.lang === 'es';
  const down = f.price && f.amount ? f.price - f.amount : null;
  const occ = OCC[f.occupancy]?.[es ? 0 : 1] ?? f.occupancy;
  return (
    <article className="letter mx-auto flex min-h-[1056px] w-full max-w-[816px] flex-col bg-white text-[14px] leading-relaxed text-ink-950 shadow-xl ring-1 ring-stone-200 print:min-h-0 print:w-auto print:shadow-none print:ring-0">
      <div className="relative overflow-hidden bg-ink-950 px-14 pt-9 pb-7" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
        <img src="/brand/mark.png" alt="" aria-hidden className="absolute -top-6 -right-10 w-[260px] opacity-[0.07]" />
        <div className="relative flex items-end justify-between">
          <img src="/brand/logo.png" alt="Tony Valdes Loans" className="w-[170px]" />
          <div className="text-right text-[11px] leading-5 text-indigo-100/80">
            {company.website && <div className="font-semibold text-gold-300">{company.website.replace(/^https?:\/\//, '')}</div>}
            {company.phone && <div>{company.phone}</div>}
            {company.email && <div>{company.email}</div>}
            {company.nmls && <div>NMLS #{company.nmls}</div>}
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
              ...(down && down > 0 ? [[es ? 'Pago inicial' : 'Down payment', `${money(down)} (${((down / (f.price || 1)) * 100).toFixed(1)}%)`]] : []),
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
          <div className="font-display text-lg italic text-ink-800">{lo?.name || company.name}</div>
          <div className="mt-1 h-px w-64 bg-stone-300" />
          <div className="mt-2 font-semibold">{lo?.name || company.name}</div>
          <div className="text-[13px] text-stone-600">{lo?.title || (es ? 'Loan Officer' : 'Loan Officer')}{lo?.nmls ? ` · NMLS #${lo.nmls}` : ''}</div>
          <div className="text-[13px] text-stone-600">{[lo?.phone, lo?.email].filter(Boolean).join(' · ')}</div>
        </div>
      </div>

      <footer className="px-14 pb-8">
        <p className="border-t border-stone-200 pt-3 text-[10px] leading-4 text-stone-500">
          {es ? company.disclaimer : 'This is not a commitment to lend or a rate guarantee. Subject to credit approval, verification and property evaluation. Equal Housing Opportunity.'}
        </p>
        <div className="mt-3 h-[4px] bg-brand-gold" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }} />
      </footer>
    </article>
  );
}
