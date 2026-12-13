import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useMeta, useSession } from '../lib/session';
import { Button, Field, Input, Modal, MoneyInput, Select, useToast } from './ui';
import type { Partner, Borrower } from '../lib/types';

const empty = { first_name: '', last_name: '', email: '', phone: '', language: 'es', entity_name: '' };

export default function NewLoanModal({ open, onClose, borrowerId }: { open: boolean; onClose: () => void; borrowerId?: number }) {
  const meta = useMeta();
  const { user } = useSession();
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [b, setB] = useState({ ...empty });
  const [existing, setExisting] = useState<number | ''>('');
  const [l, setL] = useState<any>({ program: 'conventional', purpose: 'purchase', occupancy: 'primary', stage: 'lead' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { data: partners } = useQuery<Partner[]>({ queryKey: ['partners'], queryFn: () => api.get('/api/partners'), enabled: open });
  const { data: borrowers } = useQuery<Borrower[]>({ queryKey: ['borrowers', ''], queryFn: () => api.get('/api/borrowers'), enabled: open });

  useEffect(() => { if (open) { setB({ ...empty }); setExisting(borrowerId ?? ''); setL({ program: 'conventional', purpose: 'purchase', occupancy: 'primary', stage: 'lead', lo_id: user?.id }); setError(''); } }, [open, borrowerId, user?.id]);
  // Duplicate check: warn if the phone or email already belongs to a client
  const [dq, setDq] = useState({ email: '', phone: '' });
  useEffect(() => { const h = setTimeout(() => setDq({ email: b.email.trim(), phone: b.phone.replace(/\D/g, '') }), 500); return () => clearTimeout(h); }, [b.email, b.phone]);
  const { data: dup } = useQuery<{ matches: { id: number; first_name: string; last_name?: string; email?: string; phone?: string }[] }>({
    queryKey: ['dup-check', dq], queryFn: () => api.get(`/api/borrowers-matches?email=${encodeURIComponent(dq.email)}&phone=${encodeURIComponent(dq.phone)}`),
    enabled: open && !existing && (dq.email.includes('@') || dq.phone.length >= 10),
  });
  const matches = !existing ? dup?.matches || [] : [];
  const isInvestor = meta?.programs[l.program]?.group === 'Inversión';
  useEffect(() => { if (isInvestor) setL((x: any) => ({ ...x, occupancy: 'investment' })); }, [isInvestor]);

  async function save() {
    setError('');
    if (!existing && !b.first_name.trim()) return setError('Escribe el nombre del cliente.');
    setBusy(true);
    try {
      const amount = l.amount ?? (l.purchase_price && l.down_payment != null ? l.purchase_price - l.down_payment : null);
      const r = await api.post('/api/loans', { ...l, amount, borrower_id: existing || undefined, borrower: existing ? undefined : b });
      qc.invalidateQueries();
      toast('Préstamo creado · tareas y checklist listos');
      onClose();
      nav(`/loans/${r.id}`);
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  }
  const set = (k: string) => (e: any) => setL((x: any) => ({ ...x, [k]: e.target.value }));
  const programs = meta ? Object.entries(meta.programs) : [];
  const groups = [...new Set(programs.map(([, p]) => p.group))];

  return (
    <Modal open={open} onClose={onClose} title="Nuevo préstamo" size="lg"
      footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" loading={busy} onClick={save}>Crear préstamo</Button></>}>
      <div className="space-y-6">
        <section>
          <h4 className="mb-3 text-sm font-bold text-ink-900">Cliente</h4>
          <Field label="Cliente existente (opcional)" className="mb-3">
            <Select value={existing} onChange={(e) => setExisting(e.target.value ? Number(e.target.value) : '')}>
              <option value="">— Nuevo cliente —</option>
              {(borrowers || []).map((x) => <option key={x.id} value={x.id}>{x.first_name} {x.last_name}{x.entity_name ? ` · ${x.entity_name}` : ''}</option>)}
            </Select>
          </Field>
          {!existing && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nombre" required><Input value={b.first_name} onChange={(e) => setB({ ...b, first_name: e.target.value })} autoFocus /></Field>
              <Field label="Apellido"><Input value={b.last_name} onChange={(e) => setB({ ...b, last_name: e.target.value })} /></Field>
              <Field label="Teléfono"><Input type="tel" value={b.phone} onChange={(e) => setB({ ...b, phone: e.target.value })} placeholder="(407) 555-0123" /></Field>
              <Field label="Email"><Input type="email" value={b.email} onChange={(e) => setB({ ...b, email: e.target.value })} /></Field>
              <Field label="Idioma preferido"><Select value={b.language} onChange={(e) => setB({ ...b, language: e.target.value })}><option value="es">Español</option><option value="en">English</option></Select></Field>
              {matches.length > 0 && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 sm:col-span-2">
                <div className="font-semibold">⚠️ Este cliente ya existe en el CRM</div>
                {matches.map((m) => <div key={m.id} className="mt-1 flex flex-wrap items-center justify-between gap-2"><span>{m.first_name} {m.last_name || ''} · {m.phone || m.email}</span><Button size="sm" onClick={() => setExisting(m.id)}>Usar este cliente</Button></div>)}
                <div className="mt-1 text-xs">Así no se duplica la ficha. Si es otra persona, sigue normal.</div>
              </div>}
              {isInvestor && <Field label="LLC / Entidad"><Input value={b.entity_name} onChange={(e) => setB({ ...b, entity_name: e.target.value })} placeholder="Ej. Inversiones JR LLC" /></Field>}
            </div>
          )}
        </section>
        <section>
          <h4 className="mb-3 text-sm font-bold text-ink-900">Préstamo</h4>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Programa" required>
              <Select value={l.program} onChange={set('program')}>
                {groups.map((g) => <optgroup key={g} label={g}>{programs.filter(([, p]) => p.group === g).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}</optgroup>)}
              </Select>
            </Field>
            <Field label="Propósito"><Select value={l.purpose} onChange={set('purpose')}><option value="purchase">Compra</option><option value="refi">Refinanciamiento</option><option value="cashout">Cash-out refi</option><option value="construction">Construcción</option></Select></Field>
            <Field label={l.purpose === 'purchase' ? 'Precio de compra' : 'Valor estimado'}><MoneyInput value={l.purchase_price} onChange={(v) => setL({ ...l, purchase_price: v })} /></Field>
            <Field label="Monto del préstamo" hint={!l.amount && l.purchase_price && l.down_payment != null ? `Se calculará: $${(l.purchase_price - l.down_payment).toLocaleString()}` : undefined}><MoneyInput value={l.amount} onChange={(v) => setL({ ...l, amount: v })} /></Field>
            {l.purpose === 'purchase' && <Field label="Down payment"><MoneyInput value={l.down_payment} onChange={(v) => setL({ ...l, down_payment: v })} /></Field>}
            <Field label="Ocupación"><Select value={l.occupancy} onChange={set('occupancy')}><option value="primary">Residencia principal</option><option value="second">Segunda casa</option><option value="investment">Inversión</option></Select></Field>
            <Field label="Origen del lead"><Select value={l.source || ''} onChange={set('source')}><option value="">—</option>{meta?.sources.map((s) => <option key={s}>{s}</option>)}</Select></Field>
            <Field label="Realtor"><Select value={l.realtor_id || ''} onChange={set('realtor_id')}><option value="">—</option>{(partners || []).filter((p) => p.type === 'realtor').map((p) => <option key={p.id} value={p.id}>{p.name}{p.company ? ` · ${p.company}` : ''}</option>)}</Select></Field>
            <Field label="Etapa inicial"><Select value={l.stage} onChange={set('stage')}>{meta?.stages.filter((s) => s.key !== 'closed' && !s.hidden).map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}</Select></Field>
            <Field label="Loan Officer"><Select value={l.lo_id || ''} onChange={set('lo_id')}>{meta?.users.filter((u) => ['lo', 'admin'].includes(u.role)).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
          </div>
        </section>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <p className="text-xs text-stone-500">Al crear el préstamo se genera el checklist de documentos del programa, el portal seguro del cliente y las tareas automáticas de la etapa.</p>
      </div>
    </Modal>
  );
}
