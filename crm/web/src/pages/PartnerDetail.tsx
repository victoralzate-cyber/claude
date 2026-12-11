import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Pencil, Link2, ExternalLink, MessageCircle, Phone, Mail, RefreshCw, Trash2, FileBarChart, QrCode } from 'lucide-react';
import { api } from '../lib/api';
import { useMeta, programName } from '../lib/session';
import { money, fdate, formatPhone, waLink } from '../lib/format';
import { Avatar, Button, Card, CardHeader, Empty, PageLoader, Stat, copyText, useConfirm, useToast } from '../components/ui';
import { StageBadge } from '../components/bits';
import { PartnerModal } from './Partners';
import type { Loan, Partner } from '../lib/types';

export default function PartnerDetail() {
  const { id } = useParams();
  const meta = useMeta();
  const toast = useToast();
  const confirm = useConfirm();
  const nav = useNavigate();
  const [edit, setEdit] = useState(false);
  const { data, isLoading, refetch } = useQuery<{ partner: Partner; loans: Loan[] }>({ queryKey: ['partner', id], queryFn: () => api.get(`/api/partners/${id}`) });
  if (isLoading || !data) return <PageLoader />;
  const { partner: p, loans } = data;
  const closed = loans.filter((l) => l.status === 'closed');
  const active = loans.filter((l) => l.status === 'active');
  const conv = loans.length ? Math.round((closed.length / loans.length) * 100) : 0;
  return (
    <div className="mx-auto max-w-[1200px]">
      <Link to="/partners" className="mb-4 inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-ink-900"><ArrowLeft className="size-4" />Aliados</Link>
      <Card className="p-6">
        <div className="flex flex-wrap items-start gap-4">
          <Avatar name={p.name} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="text-[26px] font-extrabold">{p.name}</h1>
            <p className="text-stone-500">{meta?.partnerTypes[p.type]}{p.company ? ` · ${p.company}` : ''}{p.license ? ` · Lic. ${p.license}` : ''}</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-stone-600">
              {p.phone && <a href={`tel:${p.phone}`} className="flex items-center gap-1.5"><Phone className="size-4 text-stone-400" />{formatPhone(p.phone)}</a>}
              {p.email && <a href={`mailto:${p.email}`} className="flex items-center gap-1.5"><Mail className="size-4 text-stone-400" />{p.email}</a>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {waLink(p.phone) && <a href={waLink(p.phone)!} target="_blank" rel="noreferrer"><Button size="sm" icon={<MessageCircle className="size-4" />}>WhatsApp</Button></a>}
            <Button size="sm" icon={<Pencil className="size-4" />} onClick={() => setEdit(true)}>Editar</Button>
            <Link to={`/partners/${p.id}/report`}><Button size="sm" variant="gold" icon={<FileBarChart className="size-4" />}>Reporte PDF</Button></Link>
            <Link to={`/partners/${p.id}/flyer`}><Button size="sm" icon={<QrCode className="size-4" />}>Flyer co-branded</Button></Link>
          </div>
        </div>
        {p.notes && <p className="mt-4 rounded-lg bg-stone-50 p-3 text-sm whitespace-pre-line">{p.notes}</p>}
      </Card>
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Referidos" value={loans.length} /><Stat label="Activos" value={active.length} />
        <Stat label="Volumen cerrado" value={money(closed.reduce((a, l) => a + (l.amount || 0), 0), true)} /><Stat label="Conversión" value={`${conv}%`} />
      </div>
      <Card className="mt-6 border-ink-800 bg-ink-950 p-5 text-white">
        <div className="flex flex-wrap items-center gap-4">
          <div className="min-w-0 flex-1"><div className="font-semibold text-gold-300">Portal del aliado</div><p className="mt-1 text-sm text-stone-400">Comparte este link: ve en tiempo real en qué etapa está cada cliente que te refirió y su fecha de cierre. No incluye datos financieros ni sensibles.</p></div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="gold" icon={<Link2 className="size-4" />} onClick={() => copyText(p.portal_url!, toast)}>Copiar link</Button>
            <a href={p.portal_url} target="_blank" rel="noreferrer"><Button size="sm" className="border-ink-700 bg-ink-800 text-white hover:bg-ink-700" icon={<ExternalLink className="size-4" />}>Abrir</Button></a>
            <Button size="sm" className="border-ink-700 bg-ink-800 text-white hover:bg-ink-700" icon={<RefreshCw className="size-4" />} onClick={async () => { if (await confirm({ title: 'Regenerar link', text: 'El link anterior dejará de funcionar.' })) { await api.post(`/api/partners/${p.id}/portal-token`); refetch(); toast('Nuevo link generado'); } }}>Regenerar</Button>
          </div>
        </div>
      </Card>
      <Card className="mt-6">
        <CardHeader title="Clientes referidos" />
        {!loans.length ? <Empty title="Todavía no hay préstamos de este aliado" /> : (
          <ul className="divide-y divide-stone-100 border-t border-stone-100">
            {loans.map((l) => (
              <li key={l.id}><Link to={`/loans/${l.id}`} className="flex flex-wrap items-center gap-4 px-5 py-3 hover:bg-stone-50">
                <div className="min-w-0 flex-1"><div className="font-semibold">{l.entity_name || `${l.first_name} ${l.last_name}`}</div><div className="text-sm text-stone-500">{programName(meta, l.program)} · {l.property_address || 'Sin propiedad'}{l.closing_date ? ` · Cierre ${fdate(l.closing_date)}` : ''}</div></div>
                <span className="font-semibold tabular">{money(l.amount)}</span><StageBadge stage={l.stage} status={l.status} />
              </Link></li>
            ))}
          </ul>
        )}
      </Card>
      <div className="mt-6 text-right"><Button variant="danger" size="sm" icon={<Trash2 className="size-4" />} onClick={async () => { if (await confirm({ title: 'Eliminar aliado', text: 'Sus préstamos se conservan, solo se quita la relación.', danger: true, confirm: 'Eliminar' })) { await api.del(`/api/partners/${p.id}`); nav('/partners'); } }}>Eliminar aliado</Button></div>
      {edit && <PartnerModal open onClose={() => setEdit(false)} initial={p} />}
    </div>
  );
}
