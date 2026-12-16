// /cartas — offer-letter requests from Realtors: approve (with the loan amount) or decline with a reason.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FileText, Check, X, ExternalLink, AlertTriangle } from 'lucide-react';
import { api } from '../lib/api';
import { money, relTime } from '../lib/format';
import { useSession } from '../lib/session';
import { Badge, Button, Card, Empty, Field, Input, Modal, MoneyInput, PageLoader, Select, Textarea, useToast, copyText } from '../components/ui';
import { PageHeader } from '../components/bits';

type Req = { id: number; loan_id: number; number: string; first_name: string; last_name: string; partner_name?: string; address: string; price: number; notes?: string; status: 'requested' | 'approved' | 'declined';
  reason?: string; requested_at: string; decided_at?: string; purchase_price?: number; amount?: number; suggested_amount: number; over: boolean; url: string | null };

export function PendingLettersBanner() {
  const { data } = useQuery({ queryKey: ['offer-letters'], queryFn: () => api.get<{ requests: Req[] }>('/api/offer-letters'), refetchInterval: 60e3 });
  const n = data?.requests.filter((r) => r.status === 'requested').length || 0;
  if (!n) return null;
  return (
    <Link to="/cartas" className="mb-5 flex items-center gap-3 rounded-xl bg-gold-50 px-4 py-3 ring-1 ring-gold-300 hover:ring-gold-500">
      <FileText className="size-5 text-gold-700" /><span className="flex-1 text-sm"><b>{n} carta{n > 1 ? 's' : ''} de pre-aprobación</b> pedida{n > 1 ? 's' : ''} por Realtors para ofertas. Revísala{n > 1 ? 's' : ''} rápido: la oferta no espera.</span>
      <span className="text-sm font-semibold text-gold-700">Revisar →</span>
    </Link>
  );
}

export default function OfferLetters() {
  const { user } = useSession();
  const toast = useToast();
  const canDecide = ['admin', 'lo'].includes(user!.role);
  const { data, isLoading, refetch } = useQuery({ queryKey: ['offer-letters'], queryFn: () => api.get<{ requests: Req[] }>('/api/offer-letters') });
  const [approve, setApprove] = useState<Req | null>(null);
  const [decline, setDecline] = useState<Req | null>(null);
  if (isLoading) return <PageLoader />;
  const list = data?.requests || [];
  const STATUS = { requested: ['Pendiente', 'amber'], approved: ['Emitida', 'green'], declined: ['No emitida', 'red'] } as const;
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Cartas para ofertas" subtitle="Los Realtors las piden desde su portal con la dirección y el precio exactos. Tú revisas y apruebas." />
      {!list.length ? <Empty title="Sin solicitudes todavía" text="Cuando un Realtor pida una carta desde su portal, aparecerá aquí y te llegará una alerta." /> : (
        <div className="space-y-3">{list.map((r) => (
          <Card key={r.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><Link to={`/loans/${r.loan_id}`} className="font-bold hover:underline">{r.first_name} {r.last_name}</Link><span className="text-xs text-stone-500">{r.number}</span>
                  <Badge tone={STATUS[r.status][1]}>{STATUS[r.status][0]}</Badge>{r.over && r.status === 'requested' && <Badge tone="red">Supera la pre-aprobación</Badge>}</div>
                <div className="mt-1 text-sm"><b>{money(r.price)}</b> · {r.address}</div>
                <div className="text-xs text-stone-500">{r.partner_name ? `Pedida por ${r.partner_name} · ` : ''}{relTime(r.requested_at)}{r.purchase_price ? ` · Pre-aprobado hasta ${money(r.purchase_price)}` : ''}</div>
                {r.notes && <div className="mt-1 text-sm text-stone-600">“{r.notes}”</div>}
                {r.status === 'declined' && r.reason && <div className="mt-1 text-sm text-red-700">Motivo: {r.reason}</div>}
              </div>
              <div className="flex flex-wrap gap-2">
                {r.status === 'requested' && canDecide && <>
                  <Button size="sm" variant="ghost" icon={<X className="size-4" />} onClick={() => setDecline(r)}>No emitir</Button>
                  <Button size="sm" variant="gold" icon={<Check className="size-4" />} onClick={() => setApprove(r)}>Aprobar carta</Button></>}
                {r.url && <><Button size="sm" onClick={() => copyText(r.url!, toast)}>Copiar link</Button><a href={r.url} target="_blank" rel="noreferrer"><Button size="sm" icon={<ExternalLink className="size-4" />}>Ver</Button></a></>}
              </div>
            </div>
          </Card>))}</div>
      )}
      {approve && <ApproveModal r={approve} onClose={() => setApprove(null)} onDone={() => { setApprove(null); refetch(); }} />}
      {decline && <DeclineModal r={decline} onClose={() => setDecline(null)} onDone={() => { setDecline(null); refetch(); }} />}
    </div>
  );
}

function ApproveModal({ r, onClose, onDone }: { r: Req; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ amount: r.suggested_amount || null as number | null, days: '30', lang: '', notes: '' });
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try { await api.post(`/api/offer-letters/${r.id}`, { action: 'approve', amount: f.amount, days: Number(f.days), lang: f.lang || undefined, notes: f.notes }); toast('Carta emitida y enviada al Realtor'); onDone(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const down = f.amount ? r.price - f.amount : null;
  return (
    <Modal open onClose={onClose} title="Aprobar carta para oferta" footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="gold" loading={busy} onClick={go} disabled={!f.amount}>Emitir y enviar</Button></>}>
      <div className="space-y-3">
        <p className="text-sm"><b>{r.first_name} {r.last_name}</b> · {r.address} · <b>{money(r.price)}</b></p>
        {r.over && <p className="flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800"><AlertTriangle className="size-4 shrink-0" />La oferta supera la pre-aprobación ({money(r.purchase_price)}). Confirma que el cliente califica con este precio antes de emitir.</p>}
        <Field label="Monto del préstamo" hint={down != null ? `Inicial resultante: ${money(down)} (${((down / r.price) * 100).toFixed(1)}%)` : undefined}><MoneyInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Vigencia"><Select value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })}><option value="15">15 días</option><option value="30">30 días</option><option value="60">60 días</option><option value="90">90 días</option></Select></Field>
          <Field label="Idioma"><Select value={f.lang} onChange={(e) => setF({ ...f, lang: e.target.value })}><option value="">Del cliente</option><option value="es">Español</option><option value="en">English</option></Select></Field>
        </div>
        <Field label="Nota en la carta (opcional)"><Textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        <p className="text-xs text-stone-500">El Realtor recibe un correo con el link de la carta (imprimible como PDF). Queda registrado en la actividad del préstamo.</p>
      </div>
    </Modal>
  );
}

function DeclineModal({ r, onClose, onDone }: { r: Req; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try { await api.post(`/api/offer-letters/${r.id}`, { action: 'decline', reason }); toast('Solicitud cerrada; avisamos al Realtor'); onDone(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title="No emitir la carta" footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="danger" loading={busy} onClick={go}>Avisar al Realtor</Button></>}>
      <Field label="Motivo para el Realtor" hint="Sin datos privados del cliente (crédito, ingresos). Ej.: «El precio supera lo aprobado; te llamo para ajustar»."><Input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
    </Modal>
  );
}
