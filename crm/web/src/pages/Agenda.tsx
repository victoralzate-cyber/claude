import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Link2, Check, X, UserX, Trash2, MapPin } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useSession } from '../lib/session';
import { Badge, Button, Card, CardHeader, Empty, Field, Input, Modal, PageLoader, Select, Textarea, copyText, useConfirm, useToast } from '../components/ui';
import { PageHeader } from '../components/bits';

type Appt = { id: number; title: string; kind: string; kind_label: string; starts_at: string; duration_min: number; location?: string; notes?: string; status: string; loan_id?: number; user_id?: number; user_name?: string; first_name?: string; last_name?: string; phone?: string; number?: string; remind_client: number };
type KeyDate = { date: string; kind: string; label: string; loan_id: number; number: string; name: string };
type Busy = { id: number; title: string; starts_at: string; ends_at: string; user_name: string; provider: string };
type Data = { appointments: Appt[]; dates: KeyDate[]; kinds: Record<string, string>; busy?: Busy[] };

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toLocal = (utc: string) => new Date(utc.replace(' ', 'T') + 'Z');
const timeOf = (utc: string) => toLocal(utc).toLocaleTimeString('es-US', { hour: 'numeric', minute: '2-digit' });
const localInput = (d: Date) => `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const WD = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const DATE_TONE: Record<string, string> = { closing_date: 'bg-emerald-100 text-emerald-800', appraisal_due: 'bg-blue-100 text-blue-800', lock_expires: 'bg-red-100 text-red-800', contingency_date: 'bg-amber-100 text-amber-800' };

export default function Agenda() {
  const [month, setMonth] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const [mine, setMine] = useState(true);
  const [day, setDay] = useState(ymd(new Date()));
  const [edit, setEdit] = useState<Partial<Appt> & { at?: string; loan_query?: string } | null>(null);
  const [cal, setCal] = useState<string | null>(null);
  const { user } = useSession();
  const toast = useToast(); const confirm = useConfirm();
  const grid = useMemo(() => {
    const first = new Date(month); const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  }, [month]);
  const from = new Date(grid[0]); const to = new Date(grid[41]); to.setDate(to.getDate() + 1);
  const { data, refetch } = useQuery({ queryKey: ['appointments', ymd(month), mine], queryFn: () => api.get<Data>(`/api/appointments${qs({ from: from.toISOString(), to: to.toISOString(), mine: mine ? 1 : '' })}`) });
  const loans = useQuery({ queryKey: ['loan-pick', edit?.loan_query], enabled: !!edit, queryFn: () => api.get<any>(`/api/loans${qs({ q: edit?.loan_query, limit: 20 })}`) });
  if (!data) return <PageLoader />;
  const byDay = (d: string) => data.appointments.filter((a) => ymd(toLocal(a.starts_at)) === d);
  const datesOn = (d: string) => data.dates.filter((x) => x.date === d);
  const busyOn = (d: string) => (data.busy || []).filter((b) => ymd(toLocal(b.starts_at)) === d);
  const today = ymd(new Date());
  const list = byDay(day);
  const loanRows: any[] = loans.data?.loans || loans.data?.rows || (Array.isArray(loans.data) ? loans.data : []);

  async function save() {
    const e = edit!;
    const body = { title: e.title, kind: e.kind, starts_at: e.at ? new Date(e.at).toISOString() : undefined, duration_min: e.duration_min, location: e.location, notes: e.notes, loan_id: e.loan_id || null, remind_client: e.remind_client !== 0, user_id: e.user_id };
    try { if (e.id) await api.patch(`/api/appointments/${e.id}`, body); else await api.post('/api/appointments', body); setEdit(null); refetch(); toast('Cita guardada'); } catch (err: any) { toast(err.message, 'error'); }
  }
  const setStatus = async (a: Appt, status: string) => { await api.patch(`/api/appointments/${a.id}`, { status }); refetch(); };
  const newAt = (d: string) => { const x = new Date(d + 'T10:00'); return localInput(x); };

  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader title="Agenda" subtitle="Tus citas y las fechas clave de cada préstamo (cierres, avalúos, locks y contingencias). Al cliente le llega un recordatorio el día antes."
        actions={<>
          <Link to="/settings/calendar"><Button icon={<CalendarDays className="size-4" />}>Sincronizar Google / Outlook</Button></Link>
          <Button icon={<Link2 className="size-4" />} onClick={async () => setCal((await api.get('/api/calendar/link')).url)}>Enlace de solo lectura</Button>
          <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setEdit({ kind: 'call', at: newAt(day), duration_min: 30, remind_client: 1, user_id: user!.id })}>Nueva cita</Button></>} />
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card className="p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <button aria-label="Mes anterior" className="rounded-lg p-1.5 hover:bg-stone-100" onClick={() => { const d = new Date(month); d.setMonth(d.getMonth() - 1); setMonth(d); }}><ChevronLeft className="size-5" /></button>
            <div className="min-w-[150px] text-center font-bold first-letter:uppercase">{month.toLocaleDateString('es-US', { month: 'long', year: 'numeric' }).replace(' de ', ' ')}</div>
            <button aria-label="Mes siguiente" className="rounded-lg p-1.5 hover:bg-stone-100" onClick={() => { const d = new Date(month); d.setMonth(d.getMonth() + 1); setMonth(d); }}><ChevronRight className="size-5" /></button>
            <Button size="sm" onClick={() => { const d = new Date(); d.setDate(1); setMonth(d); setDay(today); }}>Hoy</Button>
            <div className="flex-1" />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#03002e]" checked={mine} onChange={(e) => setMine(e.target.checked)} />Solo lo mío</label>
          </div>
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg bg-stone-200 text-xs ring-1 ring-stone-200">
            {WD.map((w) => <div key={w} className="bg-stone-50 py-1.5 text-center font-semibold text-stone-500">{w}</div>)}
            {grid.map((d) => {
              const k = ymd(d), a = byDay(k), kd = datesOn(k);
              return (
                <button key={k} onClick={() => setDay(k)} className={clsx('min-h-[64px] bg-white p-1 text-left align-top transition-colors hover:bg-gold-50 sm:min-h-[92px]', d.getMonth() !== month.getMonth() && 'bg-stone-50/70 text-stone-400', day === k && 'ring-2 ring-inset ring-brand-gold')}>
                  <div className={clsx('mb-0.5 inline-grid size-6 place-items-center rounded-full font-semibold', k === today && 'bg-brand-navy text-white')}>{d.getDate()}</div>
                  <div className="space-y-0.5">
                    {a.slice(0, 2).map((x) => <div key={x.id} className={clsx('truncate rounded px-1 py-0.5', x.status === 'cancelled' ? 'bg-stone-100 text-stone-400 line-through' : 'bg-brand-navy/90 text-white')}>{timeOf(x.starts_at)} {x.title}</div>)}
                    {kd.slice(0, 2).map((x) => <div key={x.kind + x.loan_id} className={clsx('hidden truncate rounded px-1 py-0.5 sm:block', DATE_TONE[x.kind])}>{x.label}: {x.name.split(' ')[0]}</div>)}
                    {busyOn(k).length > 0 && <div className="hidden truncate rounded border border-dashed border-stone-300 px-1 py-0.5 text-stone-500 sm:block">{busyOn(k).length} ocupado{busyOn(k).length > 1 ? 's' : ''}</div>}
                    {a.length + kd.length > 4 && <div className="text-[10px] text-stone-500">+{a.length + kd.length - 4} más</div>}
                    {kd.length > 0 && <div className="flex gap-0.5 sm:hidden">{kd.map((x) => <span key={x.kind + x.loan_id} className={clsx('size-1.5 rounded-full', DATE_TONE[x.kind].split(' ')[0])} />)}</div>}
                  </div>
                </button>);
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-stone-600">{[['closing_date', 'Cierre'], ['appraisal_due', 'Avalúo'], ['lock_expires', 'Vence lock'], ['contingency_date', 'Contingencia']].map(([k, l]) => <span key={k} className="inline-flex items-center gap-1"><span className={clsx('size-2.5 rounded-full', DATE_TONE[k].split(' ')[0])} />{l}</span>)}</div>
        </Card>
        <Card>
          <CardHeader title={new Date(day + 'T12:00').toLocaleDateString('es-US', { weekday: 'long', day: 'numeric', month: 'long' })} action={<Button size="sm" icon={<Plus className="size-4" />} onClick={() => setEdit({ kind: 'call', at: newAt(day), duration_min: 30, remind_client: 1, user_id: user!.id })}>Cita</Button>} />
          <div className="space-y-2 px-5 pb-5">
            {datesOn(day).map((x) => <Link key={x.kind + x.loan_id} to={`/loans/${x.loan_id}`} className={clsx('block rounded-lg px-3 py-2 text-sm', DATE_TONE[x.kind])}><strong>{x.label}</strong> · {x.name} <span className="opacity-70">({x.number})</span></Link>)}
            {list.map((a) => (
              <div key={a.id} className={clsx('rounded-lg p-3 ring-1 ring-stone-200', a.status !== 'scheduled' && 'opacity-60')}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <button className="text-left font-semibold hover:underline" onClick={() => setEdit({ ...a, at: localInput(toLocal(a.starts_at)) })}>{a.title}</button>
                    <div className="text-xs text-stone-500">{timeOf(a.starts_at)} · {a.duration_min} min · {a.kind_label}{a.user_name ? ` · ${a.user_name}` : ''}</div>
                    {a.loan_id && <Link to={`/loans/${a.loan_id}`} className="text-xs font-medium text-gold-800 hover:underline">{a.first_name} {a.last_name} · {a.number}</Link>}
                    {a.location && <div className="mt-0.5 flex items-center gap-1 text-xs text-stone-500"><MapPin className="size-3" />{a.location}</div>}
                  </div>
                  {a.status === 'done' ? <Badge tone="green">Hecha</Badge> : a.status === 'cancelled' ? <Badge>Cancelada</Badge> : a.status === 'no_show' ? <Badge tone="red">No llegó</Badge> : null}
                </div>
                {a.status === 'scheduled' && <div className="mt-2 flex flex-wrap gap-1.5">
                  <Button size="sm" icon={<Check className="size-3.5" />} onClick={() => setStatus(a, 'done')}>Hecha</Button>
                  <Button size="sm" icon={<UserX className="size-3.5" />} onClick={() => setStatus(a, 'no_show')}>No llegó</Button>
                  <Button size="sm" icon={<X className="size-3.5" />} onClick={() => setStatus(a, 'cancelled')}>Cancelar</Button>
                </div>}
              </div>))}
            {busyOn(day).map((b) => (
              <div key={'b' + b.id} className="rounded-lg border border-dashed border-stone-300 px-3 py-2 text-sm text-stone-600" title={`Desde ${b.provider === 'google' ? 'Google Calendar' : 'Outlook'}`}>
                <strong>{timeOf(b.starts_at)} – {timeOf(b.ends_at)}</strong> · {b.title || 'Ocupado'}{!mine ? ` · ${b.user_name}` : ''} <span className="text-xs text-stone-400">({b.provider === 'google' ? 'Google' : 'Outlook'})</span>
              </div>
            ))}
            {!list.length && !datesOn(day).length && !busyOn(day).length && <Empty icon={<CalendarDays className="size-6" />} title="Día libre" text="No hay citas ni fechas clave." />}
          </div>
        </Card>
      </div>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar cita' : 'Nueva cita'} footer={<>
        {edit?.id && <Button variant="ghost" className="mr-auto text-red-600" icon={<Trash2 className="size-4" />} onClick={async () => { if (await confirm({ title: '¿Borrar la cita?', danger: true })) { await api.del(`/api/appointments/${edit.id}`); setEdit(null); refetch(); } }}>Borrar</Button>}
        <Button onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}>
        {edit && <div className="space-y-3">
          <Field label="Título"><Input autoFocus value={edit.title || ''} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder="Llamada de pre-aprobación" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tipo"><Select value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value })}>{Object.entries(data.kinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Duración (min)"><Input type="number" min={5} step={5} value={edit.duration_min || 30} onChange={(e) => setEdit({ ...edit, duration_min: Number(e.target.value) })} /></Field>
          </div>
          <Field label="Fecha y hora"><Input type="datetime-local" value={edit.at || ''} onChange={(e) => setEdit({ ...edit, at: e.target.value })} /></Field>
          <Field label="Cliente / préstamo (opcional)" hint={edit.loan_id ? `Seleccionado: ${edit.first_name || ''} ${edit.last_name || ''} ${edit.number || ''}` : 'Escribe el nombre para buscarlo'}>
            <Input value={edit.loan_query ?? ''} onChange={(e) => setEdit({ ...edit, loan_query: e.target.value })} placeholder="Buscar cliente…" />
            {edit.loan_query && loanRows.length > 0 && <ul className="mt-1 max-h-40 overflow-auto rounded-lg ring-1 ring-stone-200">{loanRows.slice(0, 8).map((l: any) => (
              <li key={l.id}><button className="w-full px-3 py-1.5 text-left text-sm hover:bg-stone-50" onClick={() => setEdit({ ...edit, loan_id: l.id, first_name: l.first_name, last_name: l.last_name, number: l.number, loan_query: '' })}>{l.first_name} {l.last_name} · {l.number}</button></li>))}</ul>}
          </Field>
          <Field label="Lugar o enlace"><Input value={edit.location || ''} onChange={(e) => setEdit({ ...edit, location: e.target.value })} placeholder="Oficina, Zoom, teléfono…" /></Field>
          <Field label="Notas"><Textarea rows={3} value={edit.notes || ''} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></Field>
          {edit.loan_id && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#03002e]" checked={edit.remind_client !== 0} onChange={(e) => setEdit({ ...edit, remind_client: e.target.checked ? 1 : 0 })} />Enviar recordatorio al cliente el día antes (SMS o email)</label>}
        </div>}
      </Modal>

      <Modal open={!!cal} onClose={() => setCal(null)} title="Ver tu agenda en Google Calendar o iPhone" size="md">
        {cal && <div className="space-y-3 text-sm">
          <p>Este enlace privado muestra tus citas y las fechas clave de tus préstamos en tu calendario. Se actualiza solo (Google lo revisa cada pocas horas).</p>
          <div className="flex gap-2"><Input readOnly value={cal} onFocus={(e) => e.target.select()} /><Button onClick={() => copyText(cal, toast)}>Copiar</Button></div>
          <ol className="list-decimal space-y-1 pl-5 text-stone-600">
            <li><strong>Google Calendar</strong> (en computadora): Otros calendarios → “+” → <strong>Desde URL</strong> → pega el enlace → Agregar calendario.</li>
            <li><strong>iPhone</strong>: Ajustes → Calendario → Cuentas → Agregar cuenta → Otra → <strong>Agregar calendario suscrito</strong> → pega el enlace.</li>
          </ol>
          <p className="text-xs text-stone-500">No compartas este enlace. Si se filtró, crea uno nuevo y el anterior deja de funcionar.</p>
          <Button size="sm" onClick={async () => setCal((await api.post('/api/calendar/link/reset', {})).url)}>Crear enlace nuevo</Button>
        </div>}
      </Modal>
    </div>
  );
}
