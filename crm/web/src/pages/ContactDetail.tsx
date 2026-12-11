import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Phone, Mail, MessageCircle, Pencil, Plus, Trash2, Cake, MapPin, Gift, Copy } from 'lucide-react';
import { api } from '../lib/api';
import { useMeta, programName, useSession } from '../lib/session';
import { money, fdate, formatPhone, waLink } from '../lib/format';
import { Avatar, Badge, Button, Card, CardHeader, Empty, PageLoader, Stat, copyText, useConfirm, useToast } from '../components/ui';
import { StageBadge } from '../components/bits';
import { BorrowerModal } from './Contacts';
import NewLoanModal from '../components/NewLoanModal';
import type { Borrower, Loan } from '../lib/types';

export default function ContactDetail() {
  const { id } = useParams();
  const meta = useMeta();
  const { user } = useSession();
  const nav = useNavigate();
  const confirm = useConfirm();
  const toast = useToast();
  const [edit, setEdit] = useState(false);
  const [newLoan, setNewLoan] = useState(false);
  const { data, isLoading } = useQuery<{ borrower: Borrower; loans: Loan[] }>({ queryKey: ['borrower', id], queryFn: () => api.get(`/api/borrowers/${id}`) });
  if (isLoading || !data) return <PageLoader />;
  const { borrower: b, loans } = data;
  const closed = loans.filter((l) => l.status === 'closed');
  return (
    <div className="mx-auto max-w-[1200px]">
      <Link to="/contacts" className="mb-4 inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-ink-900"><ArrowLeft className="size-4" />Clientes</Link>
      <Card className="p-6">
        <div className="flex flex-wrap items-start gap-4">
          <Avatar name={`${b.first_name} ${b.last_name}`} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="text-[26px] font-extrabold">{b.first_name} {b.last_name}</h1>
            {b.entity_name && <p className="text-stone-500">{b.entity_name}</p>}
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-stone-600">
              {b.phone && <a href={`tel:${b.phone}`} className="flex items-center gap-1.5 hover:text-ink-900"><Phone className="size-4 text-stone-400" />{formatPhone(b.phone)}</a>}
              {b.email && <a href={`mailto:${b.email}`} className="flex items-center gap-1.5 hover:text-ink-900"><Mail className="size-4 text-stone-400" />{b.email}</a>}
              {b.address && <span className="flex items-center gap-1.5"><MapPin className="size-4 text-stone-400" />{b.address}{b.city ? `, ${b.city}` : ''} {b.state}</span>}
              {b.birthday && <span className="flex items-center gap-1.5"><Cake className="size-4 text-stone-400" />{fdate(b.birthday, { day: 'numeric', month: 'long' })}</span>}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">{b.source && <Badge>{b.source}</Badge>}{(b.tags || '').split(',').filter((t) => t.trim()).map((t) => <Badge key={t} tone="gold">{t.trim()}</Badge>)}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            {waLink(b.phone) && <a href={waLink(b.phone)!} target="_blank" rel="noreferrer"><Button size="sm" icon={<MessageCircle className="size-4" />}>WhatsApp</Button></a>}
            <Button size="sm" icon={<Pencil className="size-4" />} onClick={() => setEdit(true)}>Editar</Button>
            <Button size="sm" variant="primary" icon={<Plus className="size-4" />} onClick={() => setNewLoan(true)}>Nuevo préstamo</Button>
          </div>
        </div>
        {b.notes && b.notes !== 'demo' && <p className="mt-4 rounded-lg bg-stone-50 p-3 text-sm whitespace-pre-line text-stone-700">{b.notes}</p>}
      </Card>
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Préstamos" value={loans.length} />
        <Stat label="Cerrados" value={closed.length} />
        <Stat label="Volumen cerrado" value={money(closed.reduce((a, l) => a + (l.amount || 0), 0), true)} />
        <Stat label="Cliente desde" value={<span className="text-lg">{fdate(b.created_at, { month: 'short', year: 'numeric' })}</span>} />
      </div>
      <ReferralCard id={Number(id)} />
      <Card className="mt-6">
        <CardHeader title="Préstamos" />
        {!loans.length ? <Empty title="Sin préstamos" /> : (
          <ul className="divide-y divide-stone-100 border-t border-stone-100">
            {loans.map((l) => (
              <li key={l.id}><Link to={`/loans/${l.id}`} className="flex flex-wrap items-center gap-4 px-5 py-3 hover:bg-stone-50">
                <div className="min-w-0 flex-1"><div className="font-semibold">{l.number} · {programName(meta, l.program)}</div><div className="text-sm text-stone-500">{l.property_address || 'Sin propiedad'} · creado {fdate(l.created_at)}</div></div>
                <span className="font-semibold tabular">{money(l.amount)}</span><StageBadge stage={l.stage} status={l.status} />
              </Link></li>
            ))}
          </ul>
        )}
      </Card>
      {user!.role === 'admin' && (
        <div className="mt-6 text-right">
          <Button variant="danger" size="sm" icon={<Trash2 className="size-4" />} onClick={async () => {
            if (await confirm({ title: 'Eliminar cliente', text: 'Se eliminarán el cliente, sus préstamos y todos sus documentos. No se puede deshacer.', danger: true, confirm: 'Eliminar todo' })) {
              await api.del(`/api/borrowers/${b.id}`); toast('Cliente eliminado'); nav('/contacts');
            }
          }}>Eliminar cliente</Button>
        </div>
      )}
      {edit && <BorrowerModal open onClose={() => setEdit(false)} initial={b} />}
      <NewLoanModal open={newLoan} onClose={() => setNewLoan(false)} borrowerId={b.id} />
    </div>
  );
}

function ReferralCard({ id }: { id: number }) {
  const { data } = useQuery({ queryKey: ['referral', id], queryFn: () => api.get<{ url: string; referred: { id: number; first_name: string; last_name: string; loan_id?: number; status?: string }[] }>(`/api/borrowers/${id}/referral`) });
  const toast = useToast();
  if (!data) return null;
  const msg = `Gracias por confiar en nosotros 🙏 Si conoces a alguien que quiera comprar, refinanciar o invertir, compártele tu link personal: ${data.url}`;
  return (
    <Card className="mt-6 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-gold-50 text-gold-700"><Gift className="size-5" /></span>
        <div className="min-w-0 flex-1"><div className="font-bold">Link de referidos</div><code className="block truncate text-sm text-stone-600">{data.url}</code></div>
        <Button size="sm" icon={<Copy className="size-3.5" />} onClick={() => copyText(data.url, toast)}>Copiar link</Button>
        <Button size="sm" icon={<Copy className="size-3.5" />} onClick={() => copyText(msg, toast)}>Copiar mensaje</Button>
      </div>
      {data.referred.length > 0 && <div className="mt-3 flex flex-wrap gap-2 text-sm"><span className="text-stone-500">Ha referido a:</span>{data.referred.map((r) => <Link key={r.id} to={r.loan_id ? `/loans/${r.loan_id}` : `/contacts/${r.id}`} className="rounded-full bg-stone-100 px-2.5 py-0.5 font-medium hover:bg-gold-50">{r.first_name} {r.last_name}{r.status === 'closed' ? ' ✅' : ''}</Link>)}</div>}
    </Card>
  );
}
