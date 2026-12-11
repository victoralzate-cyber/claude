import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Sparkles, AlertTriangle, FileDown } from 'lucide-react';
import { api } from '../lib/api';
import { money } from '../lib/format';
import { Badge, Button, Modal, useToast } from './ui';
import type { FileRec } from '../lib/types';

export const useAi = () => useQuery({ queryKey: ['ai-status'], queryFn: () => api.get<{ enabled: boolean; model: string }>('/api/ai/status'), staleTime: 5 * 60e3 }).data;

type Analysis = {
  doc_type_label: string; person_name: string; employer_or_business: string; period: string; pay_frequency: string;
  gross_this_period: number; ytd_gross: number; gross_monthly_income: number; monthly_income_method: string; ending_balance: number;
  large_deposits: { date: string; amount: number; description: string }[]; red_flags: string[]; summary: string; confidence: string;
};
const FREQ: Record<string, string> = { weekly: 'Semanal', biweekly: 'Quincenal (cada 2 semanas)', semimonthly: 'Dos veces al mes', monthly: 'Mensual', annual: 'Anual', unknown: '—' };

/** "Analizar con IA" for a PDF or photo in the loan file: extracts income data for the LO to verify. */
export function AiFileButton({ file, onDone }: { file: FileRec & { ai_json?: string | null }; onDone?: () => void }) {
  const ai = useAi();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<Analysis | null>(() => { try { return file.ai_json ? JSON.parse(file.ai_json) : null; } catch { return null; } });
  if (!ai?.enabled || !/^(application\/pdf|image\/(jpeg|png|webp|gif))$/.test(file.mime || '')) return null;
  async function run() {
    setBusy(true);
    try { const r = await api.post(`/api/files/${file.id}/analyze`, {}); setResult(r.analysis); setOpen(true); onDone?.(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <>
      <Button size="sm" variant="ghost" loading={busy} onClick={() => (result ? setOpen(true) : run())} title={result ? 'Ver análisis de IA' : 'Analizar con IA'} icon={<Sparkles className={result ? 'size-4 text-gold-600' : 'size-4'} />}>
        <span className="hidden xl:inline">{result ? 'Ver IA' : 'IA'}</span>
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} size="lg" title={<span className="flex items-center gap-2"><Sparkles className="size-5 text-gold-600" />Análisis con IA · {file.name}</span>}
        footer={<><Button loading={busy} onClick={run}>Analizar de nuevo</Button><Button variant="primary" onClick={() => setOpen(false)}>Cerrar</Button></>}>
        {result && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2"><Badge tone="dark">{result.doc_type_label}</Badge><Badge tone={result.confidence === 'alta' ? 'green' : result.confidence === 'media' ? 'amber' : 'red'}>Confianza {result.confidence}</Badge></div>
            <p className="text-[15px] leading-relaxed">{result.summary}</p>
            <dl className="grid gap-x-6 gap-y-2 rounded-xl bg-stone-50 p-4 sm:grid-cols-2">
              {[
                ['Nombre', result.person_name], ['Empleador / negocio', result.employer_or_business], ['Periodo', result.period], ['Frecuencia de pago', FREQ[result.pay_frequency]],
                ['Bruto del periodo', result.gross_this_period ? money(result.gross_this_period) : ''], ['Bruto acumulado (YTD)', result.ytd_gross ? money(result.ytd_gross) : ''],
                ['Saldo final', result.ending_balance ? money(result.ending_balance) : ''],
              ].filter(([, v]) => v && v !== '—').map(([k, v]) => <div key={k}><dt className="text-xs text-stone-500">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
            </dl>
            {result.gross_monthly_income > 0 && <div className="rounded-xl bg-gold-50 p-4 ring-1 ring-gold-200"><div className="text-xs font-semibold text-gold-800 uppercase">Ingreso bruto mensual estimado</div><div className="text-2xl font-extrabold">{money(result.gross_monthly_income)}</div><div className="text-xs text-stone-600">{result.monthly_income_method}</div></div>}
            {result.large_deposits.length > 0 && <div><h4 className="mb-1.5 font-semibold">Depósitos grandes a documentar</h4><ul className="space-y-1">{result.large_deposits.map((d, i) => <li key={i} className="flex justify-between gap-3 rounded-lg bg-stone-50 px-3 py-1.5"><span>{d.date} · {d.description}</span><span className="font-semibold tabular">{money(d.amount)}</span></li>)}</ul></div>}
            {result.red_flags.length > 0 && <div className="rounded-xl bg-amber-50 p-4 text-amber-900"><h4 className="mb-1.5 flex items-center gap-1.5 font-semibold"><AlertTriangle className="size-4" />Revisar</h4><ul className="list-disc space-y-1 pl-5">{result.red_flags.map((r) => <li key={r}>{r}</li>)}</ul></div>}
            <p className="text-xs text-stone-500">Generado por IA a partir del documento. Es una ayuda: verifica los números antes de usarlos para calificar al cliente.</p>
          </div>
        )}
      </Modal>
    </>
  );
}

/** MISMO 3.4 export for the LOS. Tax IDs and birth date only when asked (and audited). */
export function MismoButton({ loanId, canPii }: { loanId: number; canPii: boolean }) {
  const [open, setOpen] = useState(false);
  const [pii, setPii] = useState(false);
  return (
    <>
      <Button size="sm" icon={<FileDown className="size-4" />} onClick={() => setOpen(true)}>Exportar a LOS</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Exportar MISMO 3.4 (beta)" size="sm"
        footer={<><Button onClick={() => setOpen(false)}>Cancelar</Button><a href={`/api/loans/${loanId}/mismo.xml${pii ? '?pii=1' : ''}`} onClick={() => setOpen(false)}><Button variant="primary" icon={<FileDown className="size-4" />}>Descargar XML</Button></a></>}>
        <div className="space-y-3 text-sm text-stone-700">
          <p>Archivo estándar MISMO 3.4 para importar en tu LOS (Encompass, LendingPad, Arive, Byte…): prestatarios, contacto, ingreso, propiedad, términos del préstamo y Loan Officer.</p>
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Revisa el expediente después de importarlo: cada LOS mapea algunos campos de forma distinta.</p>
          {canPii && <label className="flex items-start gap-2"><input type="checkbox" className="mt-1 size-4 accent-[#03002e]" checked={pii} onChange={(e) => setPii(e.target.checked)} /><span>Incluir Seguro Social / ITIN y fecha de nacimiento. Queda registrado en la auditoría; guarda el archivo en un lugar seguro y bórralo después de importarlo.</span></label>}
        </div>
      </Modal>
    </>
  );
}
