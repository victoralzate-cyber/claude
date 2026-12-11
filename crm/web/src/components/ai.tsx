import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Sparkles, AlertTriangle, FileDown, Bot, ClipboardCheck, ListPlus, CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api';
import { money } from '../lib/format';
import { Badge, Button, Card, CardHeader, Field, Modal, Select, useToast } from './ui';
import type { FileRec } from '../lib/types';

export type AiStatus = { enabled: boolean; model: string; auto_analyze: boolean; inbox: { mode: 'off' | 'after_hours' | 'always'; channels: string[]; start: number; end: number; tz: string; active_now: string[] } };
export const useAi = () => useQuery({ queryKey: ['ai-status'], queryFn: () => api.get<AiStatus>('/api/ai/status'), staleTime: 5 * 60e3 }).data;

type Analysis = {
  doc_type_label: string; person_name: string; employer_or_business: string; period: string; pay_frequency: string;
  gross_this_period: number; ytd_gross: number; gross_monthly_income: number; monthly_income_method: string; ending_balance: number;
  large_deposits: { date: string; amount: number; description: string }[]; red_flags: string[]; summary: string; confidence: string;
};
const FREQ: Record<string, string> = { weekly: 'Semanal', biweekly: 'Quincenal (cada 2 semanas)', semimonthly: 'Dos veces al mes', monthly: 'Mensual', annual: 'Anual', unknown: '—' };

/** "Analizar con IA" for a PDF or photo in the loan file: extracts income data for the LO to verify. */
export function AiFileButton({ file, loanId, onDone }: { file: FileRec & { ai_json?: string | null }; loanId?: number; onDone?: () => void }) {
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
            {result.gross_monthly_income > 0 && <div className="rounded-xl bg-gold-50 p-4 ring-1 ring-gold-200"><div className="text-xs font-semibold text-gold-800 uppercase">Ingreso bruto mensual estimado</div><div className="text-2xl font-extrabold">{money(result.gross_monthly_income)}</div><div className="text-xs text-stone-600">{result.monthly_income_method}</div>
              {loanId ? <Button size="sm" className="mt-2" icon={<CheckCircle2 className="size-4" />} onClick={async () => { try { await api.post(`/api/loans/${loanId}/apply-income`, { monthly_income: result.gross_monthly_income }); toast('Ingreso mensual actualizado en el préstamo'); onDone?.(); } catch (e: any) { toast(e.message, 'error'); } }}>Usar como ingreso del préstamo</Button> : null}</div>}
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

type Review = {
  monthly_income_total: number; income_lines: { person: string; source: string; monthly: number; method: string; documents: string }[];
  missing: string[]; issues: string[]; next_steps: string[]; dti_note: string; summary: string;
};

/** Reviews the whole file with the per-document analyses: qualifying income, missing documents, issues. */
export function AiReviewButton({ loanId, onDone }: { loanId: number; onDone?: () => void }) {
  const ai = useAi();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState<Record<string, boolean>>({});
  const { data, refetch } = useQuery({ queryKey: ['ai-review', loanId], enabled: open, queryFn: () => api.get<{ review: Review | null; at: string | null; monthly_income: number | null; monthly_debts: number | null; analyzed: number }>(`/api/loans/${loanId}/ai-review`) });
  if (!ai?.enabled) return null;
  const r = data?.review;
  async function run() {
    setBusy(true);
    try { await api.post(`/api/loans/${loanId}/ai-review`, {}); await refetch(); setPick({}); onDone?.(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const chosen = Object.entries(pick).filter(([, v]) => v).map(([k]) => k);
  const List = ({ title, items, tone }: { title: string; items: string[]; tone: string }) => !items.length ? null : (
    <div className={`rounded-xl p-4 ${tone}`}><h4 className="mb-2 font-semibold">{title}</h4>
      <ul className="space-y-1.5">{items.map((t) => <li key={t}><label className="flex items-start gap-2"><input type="checkbox" className="mt-1 size-4 accent-[#03002e]" checked={!!pick[t]} onChange={(e) => setPick({ ...pick, [t]: e.target.checked })} /><span>{t}</span></label></li>)}</ul></div>
  );
  return (
    <>
      <Button size="sm" icon={<ClipboardCheck className="size-4" />} onClick={() => setOpen(true)}>Revisar con IA</Button>
      <Modal open={open} onClose={() => setOpen(false)} size="lg" title={<span className="flex items-center gap-2"><Sparkles className="size-5 text-gold-600" />Revisión del expediente con IA</span>}
        footer={<>
          {chosen.length > 0 && <Button icon={<ListPlus className="size-4" />} onClick={async () => { try { const x = await api.post(`/api/loans/${loanId}/ai-tasks`, { titles: chosen }); toast(`${x.created} tarea(s) creadas`); setPick({}); onDone?.(); } catch (e: any) { toast(e.message, 'error'); } }}>Crear {chosen.length} tarea(s)</Button>}
          <Button loading={busy} onClick={run} disabled={!data?.analyzed}>{r ? 'Revisar de nuevo' : 'Revisar ahora'}</Button>
          <Button variant="primary" onClick={() => setOpen(false)}>Cerrar</Button></>}>
        {!data ? <p className="text-sm text-stone-500">Cargando…</p> : !r ? (
          <div className="space-y-3 text-sm text-stone-700">
            <p>La IA junta los análisis de todos los documentos del préstamo y te dice: <strong>ingreso calificable</strong>, <strong>qué falta</strong> e <strong>inconsistencias</strong> que preguntaría el underwriter. Luego pasas el ingreso al préstamo y conviertes lo pendiente en tareas con un clic.</p>
            {data.analyzed ? <p className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-900">{data.analyzed} documento(s) analizados listos para revisar.</p>
              : <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Primero toca <strong>IA</strong> en cada documento (pestaña Documentos) para analizarlo. Puedes activar el análisis automático de lo que suben los clientes en Ajustes → IA y respaldos.</p>}
          </div>
        ) : (
          <div className="space-y-4 text-sm">
            <p className="text-[15px] leading-relaxed">{r.summary}</p>
            {r.monthly_income_total > 0 && (
              <div className="rounded-xl bg-gold-50 p-4 ring-1 ring-gold-200">
                <div className="text-xs font-semibold text-gold-800 uppercase">Ingreso calificable estimado</div>
                <div className="flex flex-wrap items-end gap-3"><span className="text-2xl font-extrabold">{money(r.monthly_income_total)}/mes</span>
                  <span className="text-xs text-stone-600">En el préstamo: {data.monthly_income ? money(data.monthly_income) : 'sin dato'}</span></div>
                {data.monthly_income !== r.monthly_income_total && <Button size="sm" className="mt-2" icon={<CheckCircle2 className="size-4" />} onClick={async () => { try { await api.post(`/api/loans/${loanId}/apply-income`, { monthly_income: r.monthly_income_total }); toast('Ingreso mensual actualizado'); refetch(); onDone?.(); } catch (e: any) { toast(e.message, 'error'); } }}>Pasar al préstamo</Button>}
                {r.income_lines.length > 0 && <ul className="mt-3 space-y-1">{r.income_lines.map((x, i) => <li key={i} className="flex justify-between gap-3 rounded-lg bg-white/70 px-3 py-1.5"><span><strong>{x.person}</strong> · {x.source}<span className="block text-xs text-stone-500">{x.method} · {x.documents}</span></span><span className="font-semibold tabular">{money(x.monthly)}</span></li>)}</ul>}
                {r.dti_note && <p className="mt-2 text-xs text-stone-600">{r.dti_note}</p>}
              </div>
            )}
            <List title="Falta en el expediente" items={r.missing} tone="bg-stone-50" />
            <List title="Revisar" items={r.issues} tone="bg-amber-50 text-amber-900" />
            <List title="Siguientes pasos" items={r.next_steps} tone="bg-indigo-50/60" />
            <p className="text-xs text-stone-500">Marca lo que quieras convertir en tareas. {data.at ? `Revisión del ${data.at.slice(0, 16)} UTC. ` : ''}Es una ayuda: verifica los números antes de calificar al cliente.</p>
          </div>
        )}
      </Modal>
    </>
  );
}

/** Per-conversation switch for the inbox assistant. */
export function AiInboxToggle({ loanId }: { loanId: number }) {
  const ai = useAi();
  const toast = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const { data, refetch } = useQuery({ queryKey: ['ai-inbox', loanId], enabled: !!ai?.enabled && ai.inbox.mode !== 'off', queryFn: () => api.get<{ paused: boolean; paused_until: string | null; total: number }>(`/api/loans/${loanId}/ai-inbox`) });
  if (!ai?.enabled || ai.inbox.mode === 'off' || !data) return null;
  async function set(pause_hours: number) {
    setOpen(false);
    try { await api.post(`/api/loans/${loanId}/ai-inbox`, { pause_hours }); refetch(); qc.invalidateQueries({ queryKey: ['conversation', loanId] }); toast(pause_hours ? 'Asistente IA pausado en esta conversación' : 'Asistente IA activo en esta conversación'); } catch (e: any) { toast(e.message, 'error'); }
  }
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(!open)} title="Asistente IA en esta conversación"
        className={`flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold ring-1 ${data.paused ? 'text-stone-500 ring-stone-300' : 'bg-emerald-50 text-emerald-800 ring-emerald-200'}`}>
        <Bot className="size-3.5" /><span className="hidden sm:inline">{data.paused ? 'IA pausada' : 'IA activa'}</span>
      </button>
      {open && (<>
        <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
        <div className="anim-fade absolute right-0 z-20 mt-1 w-64 overflow-hidden rounded-xl border border-stone-200 bg-white py-1 text-sm shadow-xl">
          <p className="px-3 py-2 text-xs text-stone-500">La IA responde aquí {ai.inbox.mode === 'always' ? 'siempre' : `fuera de horario (${ai.inbox.start}:00–${ai.inbox.end}:00 y fines de semana)`}, y se calla 12 h cuando alguien del equipo escribe.{data.total ? ` Ha respondido ${data.total} ${data.total === 1 ? 'vez' : 'veces'}.` : ''}</p>
          {data.paused ? <button className="block w-full px-3 py-2 text-left hover:bg-stone-50" onClick={() => set(0)}>Reactivar la IA aquí</button> : <>
            <button className="block w-full px-3 py-2 text-left hover:bg-stone-50" onClick={() => set(24)}>Pausar 24 horas</button>
            <button className="block w-full px-3 py-2 text-left hover:bg-stone-50" onClick={() => set(720)}>Pausar 30 días</button>
            <button className="block w-full px-3 py-2 text-left hover:bg-stone-50" onClick={() => set(87600)}>No usar IA con este cliente</button></>}
        </div>
      </>)}
    </div>
  );
}

const CH_LABEL: Record<string, string> = { whatsapp: 'WhatsApp', sms: 'SMS', messenger: 'Messenger', instagram: 'Instagram' };

/** Settings card: the inbox assistant and automatic document reading. */
export function AiInboxSettings() {
  const ai = useAi();
  const qc = useQueryClient();
  const toast = useToast();
  if (!ai) return null;
  async function save(patch: Record<string, unknown>) {
    try { await api.put('/api/ai/settings', patch); await qc.invalidateQueries({ queryKey: ['ai-status'] }); toast('Guardado'); } catch (e: any) { toast(e.message, 'error'); }
  }
  const hours = Array.from({ length: 25 }, (_, i) => i);
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><Bot className="size-5 text-gold-600" />Asistente IA en WhatsApp y redes</span>}
        subtitle="Contesta a leads y clientes cuando tú no puedes, los lleva a pre-calificarse o agendar, y te pasa la conversación cuando hace falta."
        action={ai.inbox.active_now.length ? <Badge tone="green">Respondiendo ahora</Badge> : <Badge tone="gray">En pausa ahora</Badge>} />
      <div className="space-y-4 px-5 pb-5 text-sm">
        {!ai.enabled && <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Necesita la IA conectada (ANTHROPIC_API_KEY en Entorno).</p>}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Cuándo responde">
            <Select value={ai.inbox.mode} onChange={(e) => save({ mode: e.target.value })}>
              <option value="off">Apagado</option><option value="after_hours">Fuera de horario y fines de semana</option><option value="always">Siempre (24/7)</option>
            </Select>
          </Field>
          <Field label="Tu horario empieza" hint={ai.inbox.tz}><Select value={ai.inbox.start} onChange={(e) => save({ start: Number(e.target.value) })}>{hours.slice(0, 24).map((h) => <option key={h} value={h}>{h}:00</option>)}</Select></Field>
          <Field label="Tu horario termina"><Select value={ai.inbox.end} onChange={(e) => save({ end: Number(e.target.value) })}>{hours.slice(1).map((h) => <option key={h} value={h}>{h}:00</option>)}</Select></Field>
        </div>
        <div><div className="mb-1.5 text-xs font-semibold text-stone-600">Canales</div>
          <div className="flex flex-wrap gap-4">{Object.entries(CH_LABEL).map(([k, v]) => (
            <label key={k} className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[#03002e]" checked={ai.inbox.channels.includes(k)}
              onChange={(e) => save({ channels: e.target.checked ? [...ai.inbox.channels, k] : ai.inbox.channels.filter((c) => c !== k) })} />{v}</label>))}</div></div>
        <ul className="list-disc space-y-1 pl-5 text-stone-600">
          <li>Se presenta como asistente virtual con IA. No promete tasas ni aprobaciones, no pide Seguro Social ni documentos, y no da el estado de un préstamo.</li>
          <li>Cuando alguien del equipo escribe en esa conversación, la IA se calla 12 horas. Puedes pausarla por cliente con el botón <strong>IA activa</strong> en Conversaciones.</li>
          <li>Si el cliente pide hablar contigo o el tema es delicado, te crea una tarea urgente y deja de responder 24 horas.</li>
          <li>Los WhatsApp de números nuevos se crean como lead. Respeta STOP / BAJA. Máximo 12 respuestas por conversación al día.</li>
        </ul>
        <label className="flex items-start gap-2 border-t border-stone-100 pt-4"><input type="checkbox" className="mt-0.5 size-4 accent-[#03002e]" checked={ai.auto_analyze} onChange={(e) => save({ auto_analyze: e.target.checked })} />
          <span><strong>Analizar automáticamente</strong> los documentos que suben los clientes al portal (PDF o foto). Así, cuando los abres, ya tienen el ingreso calculado y lo que hay que revisar. Cada análisis consume la API de IA.</span></label>
      </div>
    </Card>
  );
}
