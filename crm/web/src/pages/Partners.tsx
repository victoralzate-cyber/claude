import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Link2, Trophy, Handshake } from 'lucide-react';
import { api } from '../lib/api';
import { useMeta, useSession } from '../lib/session';
import { RealtorRanking } from '../components/Signals';
import { money, formatPhone } from '../lib/format';
import { Avatar, Badge, Button, Card, Empty, Field, Input, Modal, PageLoader, Select, Tabs, Textarea, copyText, useToast } from '../components/ui';
import { PageHeader } from '../components/bits';
import type { Partner } from '../lib/types';

export default function Partners() {
  const meta = useMeta();
  const toast = useToast();
  const nav = useNavigate();
  const { user } = useSession();
  const [type, setType] = useState('realtor');
  const [open, setOpen] = useState(false);
  const { data, isLoading } = useQuery<Partner[]>({ queryKey: ['partners'], queryFn: () => api.get('/api/partners') });
  const list = (data || []).filter((p) => type === 'all' || p.type === type);
  const types = meta ? Object.entries(meta.partnerTypes) : [];
  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader title="Aliados" subtitle="Realtors, title, seguros, CPAs y builders que te refieren negocio" actions={<Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>Nuevo aliado</Button>} />
      <Tabs className="mb-6" value={type} onChange={setType} tabs={[...types.map(([k, v]) => ({ key: k, label: v, count: (data || []).filter((p) => p.type === k).length })), { key: 'all', label: 'Todos' }, { key: 'ranking', label: '🏆 Ranking de Realtors' }]} />
      {type === 'ranking' ? <RealtorRanking canManage={['admin', 'lo'].includes(user!.role)} /> : isLoading ? <PageLoader /> : !list.length ? <Card><Empty icon={<Handshake className="size-5" />} title="Sin aliados en esta categoría" /></Card> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p, i) => (
            <Card key={p.id} className="cursor-pointer p-5 transition hover:border-gold-300 hover:shadow-md" onClick={() => nav(`/partners/${p.id}`)}>
              <div className="flex items-start gap-3">
                <Avatar name={p.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2"><Link to={`/partners/${p.id}`} className="truncate font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>{p.name}</Link>{type === 'realtor' && i < 3 && (p.closed_count ?? 0) > 0 && <Trophy className="size-4 shrink-0 text-gold-500" />}</div>
                  <div className="truncate text-sm text-stone-500">{p.company || meta?.partnerTypes[p.type]}</div>
                  {p.phone && <div className="text-sm text-stone-500">{formatPhone(p.phone)}</div>}
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-stone-50 p-3 text-center">
                <div><div className="font-display text-lg font-bold tabular">{p.active_count}</div><div className="text-[11px] text-stone-500">Activos</div></div>
                <div><div className="font-display text-lg font-bold tabular">{p.closed_count}</div><div className="text-[11px] text-stone-500">Cerrados</div></div>
                <div><div className="font-display text-lg font-bold tabular">{money(p.closed_volume, true)}</div><div className="text-[11px] text-stone-500">Volumen</div></div>
              </div>
              {p.portal_url && <Button size="sm" variant="ghost" className="mt-3 w-full" icon={<Link2 className="size-4" />} onClick={(e) => { e.stopPropagation(); copyText(p.portal_url!, toast); }}>Copiar link de su portal</Button>}
            </Card>
          ))}
        </div>
      )}
      <PartnerModal open={open} onClose={() => setOpen(false)} defaultType={type === 'all' || type === 'ranking' ? 'realtor' : type} />
    </div>
  );
}

export function PartnerModal({ open, onClose, initial, defaultType = 'realtor' }: { open: boolean; onClose: () => void; initial?: Partner; defaultType?: string }) {
  const meta = useMeta();
  const qc = useQueryClient();
  const toast = useToast();
  const [f, setF] = useState<any>(initial || { type: defaultType });
  const [err, setErr] = useState('');
  const s = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  async function save() {
    setErr('');
    try {
      if (initial) await api.patch(`/api/partners/${initial.id}`, f); else await api.post('/api/partners', f);
      qc.invalidateQueries({ queryKey: ['partners'] }); qc.invalidateQueries({ queryKey: ['partner'] }); toast('Aliado guardado'); onClose();
    } catch (e: any) { setErr(e.message); }
  }
  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Editar aliado' : 'Nuevo aliado'} footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tipo"><Select value={f.type} onChange={s('type')}>{meta && Object.entries(meta.partnerTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Nombre" required><Input value={f.name ?? ''} onChange={s('name')} autoFocus /></Field>
        <Field label="Compañía / Brokerage"><Input value={f.company ?? ''} onChange={s('company')} /></Field>
        <Field label="Licencia"><Input value={f.license ?? ''} onChange={s('license')} /></Field>
        <Field label="Teléfono"><Input type="tel" value={f.phone ?? ''} onChange={s('phone')} /></Field>
        <Field label="Email"><Input type="email" value={f.email ?? ''} onChange={s('email')} /></Field>
        <Field label="Notas" className="sm:col-span-2"><Textarea rows={3} value={f.notes ?? ''} onChange={s('notes')} /></Field>
      </div>
      {err && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      {!initial && <p className="mt-3 text-xs text-stone-500">Se genera automáticamente un portal privado donde el aliado ve el estado de sus clientes (sin datos sensibles).</p>}
    </Modal>
  );
}
