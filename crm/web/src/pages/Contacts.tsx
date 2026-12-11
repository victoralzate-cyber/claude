import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, Plus, Users } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useMeta } from '../lib/session';
import { money, fdate, formatPhone } from '../lib/format';
import { Avatar, Button, Card, Empty, Field, Input, Modal, PageLoader, Select, Badge, useToast } from '../components/ui';
import { PageHeader } from '../components/bits';
import type { Borrower } from '../lib/types';

export default function Contacts() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const { data, isLoading } = useQuery<Borrower[]>({ queryKey: ['borrowers', q], queryFn: () => api.get('/api/borrowers' + qs({ q })) });
  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader title="Clientes" subtitle="Compradores, inversionistas y sus entidades" actions={<Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>Nuevo cliente</Button>} />
      <div className="relative mb-4 w-full sm:w-80"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" /><Input placeholder="Buscar por nombre, email, teléfono, LLC…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" /></div>
      {isLoading ? <PageLoader /> : !data?.length ? <Card><Empty icon={<Users className="size-5" />} title="Sin clientes" text="Crea un cliente o un préstamo para empezar." /></Card> : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-left text-xs text-stone-500"><tr><th className="px-4 py-3 font-medium">Cliente</th><th className="px-4 py-3 font-medium">Contacto</th><th className="px-4 py-3 font-medium">Origen</th><th className="px-4 py-3 text-right font-medium">Préstamos</th><th className="px-4 py-3 text-right font-medium">Volumen cerrado</th><th className="px-4 py-3 font-medium">Último préstamo</th></tr></thead>
            <tbody className="divide-y divide-stone-100">
              {data.map((b) => (
                <tr key={b.id} className="cursor-pointer hover:bg-gold-50/40" onClick={() => nav(`/contacts/${b.id}`)}>
                  <td className="px-4 py-3"><div className="flex items-center gap-3"><Avatar name={`${b.first_name} ${b.last_name}`} size="sm" /><div><Link to={`/contacts/${b.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold hover:underline">{b.first_name} {b.last_name}</Link>{b.entity_name && <div className="text-xs text-stone-500">{b.entity_name}</div>}</div></div></td>
                  <td className="px-4 py-3 text-stone-600"><div>{formatPhone(b.phone)}</div><div className="text-xs">{b.email}</div></td>
                  <td className="px-4 py-3 text-stone-600">{b.source || '—'}</td>
                  <td className="px-4 py-3 text-right tabular">{b.loans_count}{(b.closed_count ?? 0) > 1 && <Badge tone="gold" className="ml-2">Recurrente</Badge>}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular">{money(b.closed_volume)}</td>
                  <td className="px-4 py-3 text-stone-600">{fdate(b.last_loan_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <BorrowerModal open={open} onClose={() => setOpen(false)} onSaved={(id) => nav(`/contacts/${id}`)} />
    </div>
  );
}

export function BorrowerModal({ open, onClose, initial, onSaved }: { open: boolean; onClose: () => void; initial?: Borrower; onSaved?: (id: number) => void }) {
  const meta = useMeta();
  const qc = useQueryClient();
  const toast = useToast();
  const [f, setF] = useState<any>(initial || { language: 'es' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const s = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  async function save() {
    setErr(''); setBusy(true);
    try {
      let id = initial?.id;
      if (id) await api.patch(`/api/borrowers/${id}`, f); else id = (await api.post('/api/borrowers', f)).id;
      qc.invalidateQueries(); toast('Cliente guardado'); onClose(); onSaved?.(id!);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Editar cliente' : 'Nuevo cliente'} size="lg" footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" loading={busy} onClick={save}>Guardar</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nombre" required><Input value={f.first_name ?? ''} onChange={s('first_name')} autoFocus /></Field>
        <Field label="Apellido"><Input value={f.last_name ?? ''} onChange={s('last_name')} /></Field>
        <Field label="Teléfono"><Input type="tel" value={f.phone ?? ''} onChange={s('phone')} /></Field>
        <Field label="Email"><Input type="email" value={f.email ?? ''} onChange={s('email')} /></Field>
        <Field label="Idioma"><Select value={f.language} onChange={s('language')}><option value="es">Español</option><option value="en">English</option></Select></Field>
        <Field label="LLC / Entidad"><Input value={f.entity_name ?? ''} onChange={s('entity_name')} /></Field>
        <Field label="Dirección actual" className="sm:col-span-2"><Input value={f.address ?? ''} onChange={s('address')} /></Field>
        <Field label="Ciudad"><Input value={f.city ?? ''} onChange={s('city')} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Estado"><Input maxLength={2} value={f.state ?? ''} onChange={(e) => setF({ ...f, state: e.target.value.toUpperCase() })} /></Field><Field label="ZIP"><Input value={f.zip ?? ''} onChange={s('zip')} /></Field></div>
        <Field label="Cumpleaños" hint="Para felicitarlo cada año"><Input type="date" value={f.birthday ?? ''} onChange={s('birthday')} /></Field>
        <Field label="Origen"><Select value={f.source ?? ''} onChange={s('source')}><option value="">—</option>{meta?.sources.map((x) => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Etiquetas" hint="Separadas por coma: inversionista, primerizo, VIP" className="sm:col-span-2"><Input value={f.tags ?? ''} onChange={s('tags')} /></Field>
        <Field label="Notas" className="sm:col-span-2"><textarea className="w-full rounded-lg border border-stone-300 px-3 py-2" rows={3} value={f.notes === 'demo' ? '' : f.notes ?? ''} onChange={s('notes')} /></Field>
      </div>
      {err && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
    </Modal>
  );
}
