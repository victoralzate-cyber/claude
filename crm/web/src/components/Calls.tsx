import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PhoneOutgoing, Play } from 'lucide-react';
import { api } from '../lib/api';
import { fdatetime } from '../lib/format';
import { Badge, Button, Modal, useToast } from './ui';
import { CallNotesModal } from './CallNotes';

type Call = { id: number; status: string; duration: number | null; record: number; has_recording: boolean; transcript: string | null; summary: { summary: string; next_step: string } | null; error: string | null; user_name: string; created_at: string };
const STATUS: Record<string, [string, 'gray' | 'green' | 'amber' | 'red' | 'blue']> = {
  queued: ['Preparando', 'gray'], ringing_agent: ['Sonando tu teléfono', 'blue'], connected: ['Conectada', 'green'], completed: ['Terminada', 'green'],
  client_no_answer: ['El cliente no contestó', 'amber'], client_busy: ['Cliente ocupado', 'amber'], agent_no_answer: ['No contestaste', 'amber'], agent_busy: ['Tu línea ocupada', 'amber'],
  failed: ['Falló', 'red'], canceled: ['Cancelada', 'gray'],
};
const LIVE = ['queued', 'ringing_agent', 'connected'];

/** "Llamar desde el CRM": Twilio rings your phone, then connects the client showing the company number. */
export function CallButton({ loanId, phone, onDone }: { loanId: number; phone?: string | null; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  if (!phone) return null;
  return <>
    <Button size="sm" icon={<PhoneOutgoing className="size-4" />} onClick={() => setOpen(true)}>Llamar desde el CRM</Button>
    {open && <CallsModal loanId={loanId} onClose={() => { setOpen(false); onDone(); }} />}
  </>;
}

function CallsModal({ loanId, onClose }: { loanId: number; onClose: () => void }) {
  const toast = useToast();
  const [record, setRecord] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<string | null>(null);
  const { data, refetch } = useQuery<{ ready: boolean; calls: Call[] }>({
    queryKey: ['calls', loanId], queryFn: () => api.get(`/api/loans/${loanId}/calls`),
    refetchInterval: (q) => (q.state.data?.calls.some((c) => LIVE.includes(c.status)) ? 3000 : false),
  });
  async function call() {
    setBusy(true);
    try { await api.post(`/api/loans/${loanId}/call`, { record }); toast('Contesta tu teléfono: al contestar te conectamos con el cliente'); refetch(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  if (notes !== null) return <CallNotesModal loanId={loanId} initialText={notes} onClose={() => setNotes(null)} onDone={() => { setNotes(null); refetch(); }} />;
  return (
    <Modal open title="Llamar desde el CRM" onClose={onClose} footer={<Button onClick={onClose}>Cerrar</Button>}>
      {!data ? null : !data.ready ? (
        <p className="text-sm text-stone-600">Las llamadas desde el CRM no están configuradas. El administrador debe agregar en Entorno las variables de Twilio (las mismas de SMS) y, si quiere otro número para llamadas, <b>TWILIO_VOICE_FROM</b>. Mientras tanto usa el botón “Llamar” de tu celular.</p>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-stone-600">1) El CRM llama a <b>tu celular</b> (el de Mi perfil). 2) Al contestar, marca al cliente mostrando el número de la empresa. Así no expones tu número personal y la llamada queda registrada.</p>
          <label className="flex items-start gap-2 rounded-lg bg-stone-50 p-3 text-sm">
            <input type="checkbox" className="mt-1" checked={record} onChange={(e) => setRecord(e.target.checked)} />
            <span><b>Grabar y transcribir</b> — el cliente escucha primero un aviso de que la llamada puede ser grabada (Florida y otros estados exigen el permiso de todos). Con IA activa, al terminar tendrás un resumen para revisar y guardar.</span>
          </label>
          <div className="text-right"><Button variant="primary" icon={<PhoneOutgoing className="size-4" />} disabled={busy} onClick={call}>Llamar ahora</Button></div>
        </div>
      )}
      {!!data?.calls.length && (
        <div className="mt-5 border-t border-stone-100 pt-4">
          <p className="mb-2 text-sm font-semibold text-stone-700">Llamadas de este préstamo</p>
          <ul className="space-y-3">
            {data.calls.map((c) => {
              const [label, tone] = STATUS[c.status] || [c.status, 'gray'];
              return (
                <li key={c.id} className="rounded-lg border border-stone-100 p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2"><Badge tone={tone} dot={LIVE.includes(c.status)}>{label}</Badge>
                    <span className="text-stone-500">{fdatetime(c.created_at)} · {c.user_name}{c.duration ? ` · ${Math.floor(c.duration / 60)}:${String(c.duration % 60).padStart(2, '0')} min` : ''}{c.record ? ' · grabada' : ''}</span></div>
                  {c.has_recording && <audio className="mt-2 w-full" controls preload="none" src={`/api/calls/${c.id}/recording`}><track kind="captions" /></audio>}
                  {c.summary && <p className="mt-2 rounded bg-gold-50 p-2 text-stone-700"><b>Resumen IA (revisar):</b> {c.summary.summary}{c.summary.next_step ? <><br /><b>Siguiente paso:</b> {c.summary.next_step}</> : null}</p>}
                  {c.transcript && <Button size="sm" className="mt-2" icon={<Play className="size-3.5" />} onClick={() => setNotes(c.transcript!)}>Revisar y guardar notas en el expediente</Button>}
                  {c.error && <p className="mt-1 text-xs text-red-600">{c.error}</p>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Modal>
  );
}
