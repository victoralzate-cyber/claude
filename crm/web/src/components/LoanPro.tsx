import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { ShieldAlert, CalendarPlus } from 'lucide-react';
import { api } from '../lib/api';
import { fdate } from '../lib/format';
import { useMeta, useSession } from '../lib/session';
import { Button, Card, CardHeader, Field, Input, Modal, Select, Textarea, useToast } from './ui';

type CItem = { key: string; label: string; due: string; done: boolean; left: number; help: string; state: 'ok' | 'late' | 'soon' | 'pending' };
type CDoc = { item_id: number; name: string; from: string; from_is_upload: boolean; expires: string; days: number; left: number; state: 'ok' | 'late' | 'soon' };
type Comp = { today: string; items: CItem[]; docs: CDoc[]; app_date?: string; le_sent_date?: string; cd_sent_date?: string };
const TONE = { ok: 'bg-emerald-50 text-emerald-800', late: 'bg-red-50 text-red-800', soon: 'bg-amber-50 text-amber-800', pending: 'bg-stone-50 text-stone-700' };
const leftTxt = (n: number) => (n < 0 ? `venció hace ${-n} d` : n === 0 ? 'hoy' : n === 1 ? 'mañana' : `en ${n} d`);

// TRID dates + document freshness for one loan. Editing the 3 dates recalculates the deadlines.
export function ComplianceCard({ loanId, onChange }: { loanId: number; onChange: () => void }) {
  const toast = useToast();
  const { data, refetch } = useQuery<Comp>({ queryKey: ['compliance', loanId], queryFn: () => api.get(`/api/loans/${loanId}/compliance`) });
  if (!data) return null;
  const set = async (k: 'app_date' | 'le_sent_date' | 'cd_sent_date', v: string) => {
    try { await api.patch(`/api/loans/${loanId}`, { [k]: v || null }); toast('Fecha guardada'); refetch(); onChange(); } catch (e: any) { toast(e.message, 'error'); }
  };
  const bad = data.items.filter((i) => i.state === 'late').length + data.docs.filter((d) => d.state === 'late').length;
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><ShieldAlert className={clsx('size-4', bad ? 'text-red-600' : 'text-gold-700')} />Cumplimiento y fechas</span> } subtitle={bad ? `${bad} vencido(s)` : 'TRID, lock y documentos'} />
      <div className="space-y-3 px-5 pb-5">
        <div className="grid grid-cols-3 gap-2">
          {([['app_date', 'Aplicación'], ['le_sent_date', 'LE enviado'], ['cd_sent_date', 'CD enviado']] as const).map(([k, l]) => (
            <Field key={k} label={l}><Input type="date" className="h-9 px-2 text-xs" defaultValue={data[k] || ''} key={data[k] || ''} onBlur={(e) => e.target.value !== (data[k] || '') && set(k, e.target.value)} /></Field>
          ))}
        </div>
        {!data.app_date && <p className="text-xs text-stone-500">Pon la fecha de aplicación (cuando tienes las 6 piezas: nombre, ingreso, SSN, dirección, valor y monto) y calculo el plazo del LE y el cierre más temprano.</p>}
        {data.items.length > 0 && <ul className="space-y-1.5">{data.items.map((i) => (
          <li key={i.key} className={clsx('rounded-lg px-3 py-2 text-sm', TONE[i.state])} title={i.help}>
            <div className="flex justify-between gap-2"><span className="font-medium">{i.done ? '✓ ' : ''}{i.label}</span><span className="text-xs whitespace-nowrap tabular">{fdate(i.due, { day: 'numeric', month: 'short' })}{!i.done && ` · ${leftTxt(i.left)}`}</span></div>
            {i.state !== 'ok' && <div className="text-xs opacity-80">{i.help}</div>}
          </li>))}</ul>}
        {data.docs.length > 0 && <div>
          <div className="mb-1 text-[11px] font-semibold tracking-wide text-stone-400 uppercase">Vigencia de documentos</div>
          <ul className="space-y-1">{data.docs.map((d) => (
            <li key={d.item_id} className={clsx('flex justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs', TONE[d.state])}>
              <span className="truncate">{d.name}</span><span className="whitespace-nowrap tabular">vence {fdate(d.expires, { day: 'numeric', month: 'short' })} · {leftTxt(d.left)}</span>
            </li>))}</ul>
          <p className="mt-1 text-[11px] text-stone-500">Se cuenta desde la fecha del documento (o desde que se subió si no la pones en Documentos).</p>
        </div>}
      </div>
    </Card>
  );
}

const KINDS: [string, string][] = [['call', '📞 Llamada'], ['meeting', '🤝 Reunión'], ['video', '💻 Videollamada'], ['closing', '✍️ Cierre'], ['appraisal', '🏠 Avalúo'], ['other', '📌 Otro']];
const pad = (n: number) => String(n).padStart(2, '0');
const nextSlot = () => { const d = new Date(Date.now() + 60 * 60e3); d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

// Quick "Agendar cita" from a loan: goes to the Agenda and fires the alarms (team + client reminder).
export function ApptButton({ loanId, name, onDone }: { loanId: number; name: string; onDone?: () => void }) {
  const meta = useMeta(); const { user } = useSession(); const toast = useToast();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: '', kind: 'call', at: nextSlot(), duration_min: 30, location: '', notes: '', user_id: user!.id, remind_client: true });
  const save = async () => {
    try {
      await api.post('/api/appointments', { ...f, title: f.title.trim() || `${KINDS.find((k) => k[0] === f.kind)?.[1].slice(2) || 'Cita'} con ${name}`, starts_at: new Date(f.at).toISOString(), loan_id: loanId });
      toast('Cita agendada · te llegará la alarma antes'); setOpen(false); onDone?.();
    } catch (e: any) { toast(e.message, 'error'); }
  };
  return <>
    <Button size="sm" icon={<CalendarPlus className="size-4" />} onClick={() => { setF({ ...f, at: nextSlot() }); setOpen(true); }}>Agendar cita</Button>
    <Modal open={open} onClose={() => setOpen(false)} title={`Agendar cita · ${name}`} footer={<><Button onClick={() => setOpen(false)}>Cancelar</Button><Button variant="primary" onClick={save}>Agendar</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tipo"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <Field label="Fecha y hora"><Input type="datetime-local" value={f.at} onChange={(e) => setF({ ...f, at: e.target.value })} /></Field>
        <Field label="Título (opcional)" className="sm:col-span-2"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={`Llamada con ${name}`} /></Field>
        <Field label="Duración (min)"><Input type="number" min={5} max={600} value={f.duration_min} onChange={(e) => setF({ ...f, duration_min: Number(e.target.value) })} /></Field>
        <Field label="Con"><Select value={f.user_id} onChange={(e) => setF({ ...f, user_id: Number(e.target.value) })}>{meta?.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
        <Field label="Lugar o link" className="sm:col-span-2"><Input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} placeholder="Zoom, oficina, dirección…" /></Field>
        <Field label="Notas" className="sm:col-span-2"><Textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" className="size-4 accent-[#03002e]" checked={f.remind_client} onChange={(e) => setF({ ...f, remind_client: e.target.checked })} />Recordarle al cliente (solo si dio su consentimiento para mensajes)</label>
      </div>
    </Modal>
  </>;
}
