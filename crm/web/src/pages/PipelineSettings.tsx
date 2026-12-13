import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { ArrowDown, ArrowLeft, ArrowUp, Bell, CheckSquare, MoveRight, Plus, Send, Trash2, Zap } from 'lucide-react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { Button, Card, Empty, Field, Input, Modal, PageLoader, Select, Textarea, useConfirm, useToast } from '../components/ui';
import { PageHeader } from '../components/bits';
import type { Pipe } from './Deals';
import LoanStagesEditor from '../components/LoanStagesEditor';

type Auto = { id: number; stage_id: number; action: 'task' | 'message' | 'notify' | 'move'; days: number; title?: string; channel?: string; subject?: string; body?: string; target_stage_id?: number; active: number };
type Detail = { id: number; name: string; color: string; stages: { id: number; name: string; color: string; automations: Auto[] }[]; actions: Record<string, string> };
const COLORS = ['#03002e', '#b8860b', '#0f766e', '#7c3aed', '#0ea5e9', '#16a34a', '#f59e0b', '#dc2626', '#db2777', '#64748b'];
const ICON = { task: CheckSquare, message: Send, notify: Bell, move: MoveRight };
const VARS = ['{nombre}', '{nombre_completo}', '{lo_nombre}', '{lo_telefono}', '{empresa}', '{etapa}', '{titulo}', '{aplicar}', '{calculadora}', '{review}'];

function Swatches({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return <div className="flex flex-wrap gap-1.5">{COLORS.map((c) => <button key={c} type="button" aria-label={c} onClick={() => onChange(c)} className={clsx('size-6 rounded-full ring-2 ring-offset-1', value === c ? 'ring-ink-950' : 'ring-transparent')} style={{ background: c }} />)}</div>;
}

export default function PipelineSettings() {
  const { user } = useSession();
  const qc = useQueryClient(); const toast = useToast(); const confirm = useConfirm();
  const { data: pipes, refetch: refetchList } = useQuery<Pipe[]>({ queryKey: ['pipelines'], queryFn: () => api.get('/api/pipelines') });
  const [sel, setSel] = useState<number | 'loans' | null>(new URLSearchParams(location.search).get('p') === 'loans' ? 'loans' : null);
  const [creating, setCreating] = useState<{ name: string; color: string; stages: string } | null>(null);
  useEffect(() => { if (!sel) setSel('loans'); }, [sel]);
  const { data: p, refetch } = useQuery<Detail>({ queryKey: ['pipeline', sel], enabled: typeof sel === 'number', queryFn: () => api.get(`/api/pipelines/${sel}`) });
  const [edit, setEdit] = useState<(Partial<Auto> & { stage_id: number }) | null>(null);
  const [newStage, setNewStage] = useState('');
  const canEdit = ['admin', 'lo'].includes(user?.role || '');
  const reload = () => { refetch(); refetchList(); qc.invalidateQueries({ queryKey: ['deals'] }); };
  const run = async (fn: () => Promise<any>, msg?: string) => { try { await fn(); reload(); if (msg) toast(msg); } catch (e: any) { toast(e.message, 'error'); } };

  if (!canEdit) return <Card><Empty title="Solo el administrador o un Loan Officer puede configurar pipelines" /></Card>;
  if (!pipes) return <PageLoader />;
  const stages = p?.stages || [];
  const move = (i: number, dir: -1 | 1) => { const ids = stages.map((s) => s.id); const j = i + dir; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; run(() => api.put(`/api/pipelines/${p!.id}/stage-order`, { ids })); };
  const describe = (a: Auto) => {
    const when = a.days ? `a los ${a.days} día(s)` : 'al entrar';
    if (a.action === 'task') return `${when}: tarea “${a.title}”`;
    if (a.action === 'message') return `${when}: ${a.channel === 'email' ? 'email' : a.channel === 'sms' ? 'SMS' : 'WhatsApp'} al contacto${a.subject ? ` — “${a.subject}”` : ''}`;
    if (a.action === 'notify') return `${when}: aviso al responsable — “${a.title || ''}”`;
    return `si sigue aquí ${a.days} día(s): mover a “${stages.find((s) => s.id === a.target_stage_id)?.name || '—'}”`;
  };
  async function saveAuto() {
    const e = edit!;
    await run(() => (e.id ? api.patch(`/api/deal-automations/${e.id}`, e) : api.post(`/api/stages/${e.stage_id}/automations`, e)), 'Automatización guardada');
    setEdit(null);
  }

  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader title="Pipelines y automatizaciones" subtitle="Crea tus propios pipelines (Realtors, inversionistas, post-cierre…), sus etapas y lo que pasa automáticamente en cada una."
        actions={<><Link to="/pipeline"><Button icon={<ArrowLeft className="size-4" />}>Volver</Button></Link><Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setCreating({ name: '', color: COLORS[1], stages: 'Nuevo\nEn proceso\nGanado' })}>Nuevo pipeline</Button></>} />
      <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          <button onClick={() => setSel('loans')} className={clsx('flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium', sel === 'loans' ? 'bg-white shadow-sm ring-1 ring-stone-200' : 'text-stone-600 hover:bg-stone-100')}>🏠 Hipotecas</button>
          {pipes.map((x) => <button key={x.id} onClick={() => setSel(x.id)} className={clsx('flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium', sel === x.id ? 'bg-white shadow-sm ring-1 ring-stone-200' : 'text-stone-600 hover:bg-stone-100')}><span className="size-2.5 rounded-full" style={{ background: x.color }} />{x.name}</button>)}
        </nav>
        {sel === 'loans' ? <LoanStagesEditor /> : !p ? <PageLoader /> : (
          <div className="min-w-0 space-y-4">
            <Card className="p-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <Field label="Nombre del pipeline"><Input key={p.id} defaultValue={p.name} onBlur={(e) => e.target.value.trim() && e.target.value !== p.name && run(() => api.patch(`/api/pipelines/${p.id}`, { name: e.target.value }), 'Nombre guardado')} /></Field>
                <Button variant="ghost" className="text-red-600" icon={<Trash2 className="size-4" />} onClick={async () => { if (await confirm({ title: `¿Borrar “${p.name}”?`, text: 'Se borran sus etapas, automatizaciones y TODAS sus oportunidades. No se puede deshacer.', danger: true, confirm: 'Borrar pipeline' })) { await run(() => api.del(`/api/pipelines/${p.id}`), 'Pipeline borrado'); setSel(null); } }}>Borrar pipeline</Button>
              </div>
              <div className="mt-3"><div className="mb-1 text-sm font-medium text-stone-700">Color</div><Swatches value={p.color} onChange={(c) => run(() => api.patch(`/api/pipelines/${p.id}`, { color: c }))} /></div>
            </Card>

            {stages.map((s, i) => (
              <Card key={s.id}>
                <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 px-4 py-3" style={{ borderLeft: `4px solid ${s.color}` }}>
                  <span className="text-xs font-semibold text-stone-400">{i + 1}</span>
                  <Input key={s.id + s.name} defaultValue={s.name} className="h-9 max-w-xs font-semibold" onBlur={(e) => e.target.value.trim() && e.target.value !== s.name && run(() => api.patch(`/api/stages/${s.id}`, { name: e.target.value }))} />
                  <Select value={s.color} onChange={(e) => run(() => api.patch(`/api/stages/${s.id}`, { color: e.target.value }))} className="h-9 w-auto" aria-label="Color">{COLORS.map((c, k) => <option key={c} value={c}>Color {k + 1}</option>)}</Select>
                  <div className="flex-1" />
                  <button className="rounded p-1.5 text-stone-400 hover:bg-stone-100 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Subir"><ArrowUp className="size-4" /></button>
                  <button className="rounded p-1.5 text-stone-400 hover:bg-stone-100 disabled:opacity-30" disabled={i === stages.length - 1} onClick={() => move(i, 1)} aria-label="Bajar"><ArrowDown className="size-4" /></button>
                  <button className="rounded p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600" aria-label="Borrar etapa" onClick={async () => { if (await confirm({ title: `¿Borrar la etapa “${s.name}”?`, text: 'Las oportunidades que estén aquí pasan a la primera etapa.', danger: true, confirm: 'Borrar' })) run(() => api.del(`/api/stages/${s.id}`), 'Etapa borrada'); }}><Trash2 className="size-4" /></button>
                </div>
                <div className="space-y-1.5 px-4 py-3">
                  {s.automations.map((a) => { const I = ICON[a.action]; return (
                    <div key={a.id} className={clsx('flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-stone-50', !a.active && 'opacity-50')}>
                      <I className="size-4 shrink-0 text-gold-700" />
                      <button className="min-w-0 flex-1 truncate text-left" onClick={() => setEdit({ ...a })}>{describe(a)}</button>
                      <label className="flex items-center gap-1 text-xs text-stone-500"><input type="checkbox" className="size-4 accent-[#03002e]" checked={!!a.active} onChange={(e) => run(() => api.patch(`/api/deal-automations/${a.id}`, { active: e.target.checked }))} />Activa</label>
                    </div>); })}
                  {!s.automations.length && <p className="text-sm text-stone-400">Sin automatizaciones.</p>}
                  <Button size="sm" variant="ghost" icon={<Zap className="size-4" />} onClick={() => setEdit({ stage_id: s.id, action: 'task', days: 0, channel: 'email', active: 1 })}>Agregar automatización</Button>
                </div>
              </Card>
            ))}
            <Card className="flex flex-wrap gap-2 p-4"><Input placeholder="Nombre de la nueva etapa" value={newStage} onChange={(e) => setNewStage(e.target.value)} className="max-w-xs" /><Button icon={<Plus className="size-4" />} onClick={() => newStage.trim() && run(() => api.post(`/api/pipelines/${p.id}/stages`, { name: newStage }), 'Etapa agregada').then(() => setNewStage(''))}>Agregar etapa</Button></Card>
          </div>
        )}
      </div>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar automatización' : 'Nueva automatización'} size="lg" footer={<>
        {edit?.id && <Button variant="ghost" className="mr-auto text-red-600" icon={<Trash2 className="size-4" />} onClick={async () => { await run(() => api.del(`/api/deal-automations/${edit.id}`), 'Borrada'); setEdit(null); }}>Borrar</Button>}
        <Button onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" onClick={saveAuto}>Guardar</Button></>}>
        {edit && p && <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="¿Qué hacer?"><Select value={edit.action} onChange={(e) => setEdit({ ...edit, action: e.target.value as Auto['action'] })}>{Object.entries(p.actions).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label={edit.action === 'task' ? 'Vence en (días)' : edit.action === 'move' ? 'Si sigue en la etapa después de (días)' : 'Esperar (días)'} hint={edit.action !== 'task' && edit.action !== 'move' ? '0 = al momento de entrar a la etapa. Si sale de la etapa antes, no se hace.' : undefined}><Input type="number" min={0} value={edit.days ?? 0} onChange={(e) => setEdit({ ...edit, days: Number(e.target.value) })} /></Field>
          </div>
          {(edit.action === 'task' || edit.action === 'notify') && <Field label={edit.action === 'task' ? 'Tarea' : 'Texto del aviso'}><Input value={edit.title || ''} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder={edit.action === 'task' ? 'Llamar para agendar reunión' : '🔥 Nueva oportunidad lista'} /></Field>}
          {edit.action === 'move' && <Field label="Mover a"><Select value={edit.target_stage_id || ''} onChange={(e) => setEdit({ ...edit, target_stage_id: Number(e.target.value) })}><option value="">Elige…</option>{stages.filter((s) => s.id !== edit.stage_id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>}
          {edit.action === 'message' && <>
            <Field label="Canal"><Select value={edit.channel} onChange={(e) => setEdit({ ...edit, channel: e.target.value })}><option value="email">Email</option><option value="sms">SMS</option><option value="whatsapp">WhatsApp</option></Select></Field>
            {edit.channel !== 'email' && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">SMS y WhatsApp automáticos: úsalos solo con contactos que te dieron permiso por escrito (TCPA). Si el contacto respondió STOP, no se envía.</p>}
            {edit.channel === 'email' && <Field label="Asunto"><Input value={edit.subject || ''} onChange={(e) => setEdit({ ...edit, subject: e.target.value })} /></Field>}
            <Field label="Mensaje"><Textarea rows={7} value={edit.body || ''} onChange={(e) => setEdit({ ...edit, body: e.target.value })} /></Field>
            <div className="flex flex-wrap gap-1.5">{VARS.map((v) => <button key={v} type="button" onClick={() => setEdit({ ...edit, body: (edit.body || '') + v })} className="rounded-md bg-stone-100 px-2 py-1 font-mono text-xs hover:bg-gold-100">{v}</button>)}</div>
          </>}
          {edit.action === 'notify' && <p className="text-xs text-stone-500">Le llega una notificación al celular o computadora del responsable (si activó las notificaciones en Control → Reparto y avisos).</p>}
        </div>}
      </Modal>

      <Modal open={!!creating} onClose={() => setCreating(null)} title="Nuevo pipeline" footer={<><Button onClick={() => setCreating(null)}>Cancelar</Button><Button variant="primary" onClick={async () => {
        try { const r = await api.post('/api/pipelines', { name: creating!.name, color: creating!.color, stages: creating!.stages.split('\n') }); setCreating(null); setSel(r.id); reload(); toast('Pipeline creado. Ahora agrega sus automatizaciones.'); } catch (e: any) { toast(e.message, 'error'); }
      }}>Crear</Button></>}>
        {creating && <div className="space-y-3">
          <Field label="Nombre"><Input autoFocus value={creating.name} onChange={(e) => setCreating({ ...creating, name: e.target.value })} placeholder="Ej. Clientes de Fix & Flip, Reactivación, Eventos…" /></Field>
          <Field label="Color"><Swatches value={creating.color} onChange={(c) => setCreating({ ...creating, color: c })} /></Field>
          <Field label="Etapas (una por línea)" hint="Después las puedes renombrar, ordenar y agregar más."><Textarea rows={5} value={creating.stages} onChange={(e) => setCreating({ ...creating, stages: e.target.value })} /></Field>
        </div>}
      </Modal>
    </div>
  );
}
