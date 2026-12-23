// Call notes: the LO types, pastes or dictates what was said; AI drafts a summary,
// fields and tasks; the human reviews every item before anything is saved.
import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Sparkles, Save, PhoneCall, AlertTriangle } from 'lucide-react';
import { api } from '../lib/api';
import { money } from '../lib/format';
import { Button, Modal, Textarea, Badge, useToast } from './ui';

const FIELD_LABEL: Record<string, string> = {
  credit_score: 'Puntaje de crédito', monthly_income: 'Ingreso mensual', monthly_debts: 'Deudas mensuales', purchase_price: 'Precio de compra',
  down_payment: 'Inicial', monthly_rent: 'Renta mensual', property_state: 'Estado', timeline: 'Plazo', employment: 'Tipo de ingreso', first_time_buyer: 'Primer comprador',
};
const MONEY_FIELDS = ['monthly_income', 'monthly_debts', 'purchase_price', 'down_payment', 'monthly_rent'];

type Analysis = { summary: string; client_mood?: string; fields: Record<string, any>; tasks: { title: string; due_in_days: number }[]; documents: string[]; red_flags: string[]; next_step?: string };

export function CallNotesButton({ loanId, onDone }: { loanId: number; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button size="sm" icon={<PhoneCall className="size-4" />} onClick={() => setOpen(true)}>Notas de llamada</Button>
    {open && <CallNotesModal loanId={loanId} onClose={() => setOpen(false)} onDone={() => { setOpen(false); onDone(); }} />}
  </>;
}

export function CallNotesModal({ loanId, onClose, onDone, initialText = '' }: { loanId: number; onClose: () => void; onDone: () => void; initialText?: string }) {
  const toast = useToast();
  const [text, setText] = useState(initialText);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Analysis | null>(null);
  const [summary, setSummary] = useState('');
  const [fieldsOn, setFieldsOn] = useState<Record<string, boolean>>({});
  const [tasksOn, setTasksOn] = useState<boolean[]>([]);
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState<'es-US' | 'en-US'>('es-US');
  const recRef = useRef<any>(null);
  const SR: any = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;

  useEffect(() => () => { try { recRef.current?.stop(); } catch { /* ignore */ } }, []);

  function toggleDictation() {
    if (listening) { recRef.current?.stop(); return; }
    const rec = new SR();
    rec.lang = lang; rec.continuous = true; rec.interimResults = false;
    rec.onresult = (e: any) => {
      let add = '';
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) add += e.results[i][0].transcript;
      if (add) setText((t) => (t ? `${t.trimEnd()} ` : '') + add.trim());
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec; rec.start(); setListening(true);
  }

  async function analyze() {
    setBusy(true);
    try {
      const r: Analysis = await api.post(`/api/loans/${loanId}/call-notes/analyze`, { text });
      setRes(r); setSummary(r.summary || '');
      const on: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(r.fields || {})) if (v !== null && v !== '' && v !== undefined) on[k] = true;
      setFieldsOn(on); setTasksOn((r.tasks || []).map(() => true));
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }

  async function save(withAi: boolean) {
    setBusy(true);
    try {
      const body = withAi && res
        ? { ai: true, summary, mood: res.client_mood, next_step: res.next_step, documents: res.documents, red_flags: res.red_flags,
            fields: Object.fromEntries(Object.entries(res.fields || {}).filter(([k]) => fieldsOn[k])),
            tasks: (res.tasks || []).filter((_, i) => tasksOn[i]) }
        : { ai: false, summary: text, fields: {}, tasks: [] };
      const r = await api.post(`/api/loans/${loanId}/call-notes/save`, body);
      toast(`Notas guardadas${r.applied?.length ? ` · ${r.applied.length} dato(s) actualizados` : ''}${r.tasks ? ` · ${r.tasks} tarea(s)` : ''}`);
      onDone();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }

  const fmt = (k: string, v: any) => (MONEY_FIELDS.includes(k) && typeof v === 'number' ? money(v) : String(v));
  const fieldEntries = Object.entries(res?.fields || {}).filter(([, v]) => v !== null && v !== '' && v !== undefined);

  return (
    <Modal open onClose={onClose} title="Notas de llamada" size="lg">
      {!res ? (
        <div className="space-y-3">
          <p className="text-sm text-stone-600">Escribe, pega o dicta lo que hablaste con el cliente. La IA propone un resumen, datos y tareas; <b>tú revisas y apruebas</b> antes de guardar.</p>
          <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-900"><AlertTriangle className="size-4 shrink-0" />
            <span>Dicta <b>tus propias notas</b> después de colgar. No grabes la llamada sin permiso: Florida, California y otros estados exigen el consentimiento de todas las partes.</span></p>
          <Textarea rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ej.: Habló María, quiere comprar en Orlando en 3 meses, gana unos $5,200 al mes, tiene $15k para la inicial, crédito cerca de 660, trabaja con 1099…" />
          <div className="flex flex-wrap items-center gap-2">
            {SR ? <>
              <Button size="sm" variant={listening ? 'danger' : 'secondary'} icon={listening ? <MicOff className="size-4" /> : <Mic className="size-4" />} onClick={toggleDictation}>{listening ? 'Detener dictado' : 'Dictar'}</Button>
              <select value={lang} onChange={(e) => setLang(e.target.value as any)} disabled={listening} className="h-9 rounded-lg border border-stone-300 bg-white px-2 text-sm" aria-label="Idioma del dictado">
                <option value="es-US">Español</option><option value="en-US">English</option></select>
              {listening && <span className="flex items-center gap-1.5 text-xs text-red-600"><span className="size-2 animate-pulse rounded-full bg-red-500" />Escuchando…</span>}
            </> : <span className="text-xs text-stone-500">Para dictar usa Chrome o Edge (o el micrófono del teclado del celular).</span>}
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-stone-100 pt-3">
            <Button variant="ghost" onClick={() => save(false)} disabled={busy || text.trim().length < 5} icon={<Save className="size-4" />}>Guardar como nota sin IA</Button>
            <Button variant="gold" onClick={analyze} loading={busy} disabled={text.trim().length < 40} icon={<Sparkles className="size-4" />}>Analizar con IA</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2"><Badge tone="violet">Borrador de la IA</Badge>{res.client_mood && <Badge tone="gold">Interés: {res.client_mood}</Badge>}</div>
          <div><div className="mb-1 text-sm font-semibold">Resumen (puedes editarlo)</div><Textarea rows={4} value={summary} onChange={(e) => setSummary(e.target.value)} /></div>
          {fieldEntries.length > 0 && <div>
            <div className="mb-1 text-sm font-semibold">Datos detectados <span className="font-normal text-stone-500">— marca los que quieres guardar en el préstamo</span></div>
            <ul className="grid gap-1.5 sm:grid-cols-2">{fieldEntries.map(([k, v]) => (
              <li key={k}><label className="flex cursor-pointer items-center gap-2 rounded-lg bg-stone-50 px-3 py-2 text-sm">
                <input type="checkbox" checked={!!fieldsOn[k]} onChange={(e) => setFieldsOn({ ...fieldsOn, [k]: e.target.checked })} />
                <span className="text-stone-500">{FIELD_LABEL[k] || k}:</span><b className="truncate">{fmt(k, v)}</b></label></li>))}</ul>
          </div>}
          {res.tasks?.length > 0 && <div>
            <div className="mb-1 text-sm font-semibold">Tareas sugeridas</div>
            <ul className="space-y-1.5">{res.tasks.map((t, i) => (
              <li key={i}><label className="flex cursor-pointer items-center gap-2 rounded-lg bg-stone-50 px-3 py-2 text-sm">
                <input type="checkbox" checked={!!tasksOn[i]} onChange={(e) => setTasksOn(tasksOn.map((x, j) => (j === i ? e.target.checked : x)))} />
                <span className="flex-1">{t.title}</span><span className="text-xs text-stone-500">{t.due_in_days ? `en ${t.due_in_days} día(s)` : 'hoy'}</span></label></li>))}</ul>
          </div>}
          {(res.documents?.length > 0 || res.red_flags?.length > 0 || res.next_step) && <div className="space-y-1.5 rounded-lg bg-stone-50 p-3 text-sm">
            {res.documents?.length > 0 && <p><b>Documentos:</b> {res.documents.join('; ')}</p>}
            {res.red_flags?.length > 0 && <p className="text-red-700"><b>A revisar:</b> {res.red_flags.join('; ')}</p>}
            {res.next_step && <p><b>Siguiente paso:</b> {res.next_step}</p>}
          </div>}
          <div className="flex flex-wrap justify-end gap-2 border-t border-stone-100 pt-3">
            <Button variant="ghost" onClick={() => setRes(null)} disabled={busy}>Volver al texto</Button>
            <Button variant="gold" onClick={() => save(true)} loading={busy} disabled={!summary.trim()} icon={<Save className="size-4" />}>Aprobar y guardar</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
