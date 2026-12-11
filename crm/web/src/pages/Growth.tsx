import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { TrendingDown, Gift, BookOpen, Star, Cake, Mail, Copy, ExternalLink, Play, Trash2, Pencil, Plus, Send, FlaskConical, Info, BellRing, Eye, EyeOff, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { money, fdate } from '../lib/format';
import { Badge, Button, Card, CardHeader, Empty, Field, Input, Modal, PageLoader, Select, Stat, Tabs, Textarea, copyText, useConfirm, useToast } from '../components/ui';
import { PageHeader } from '../components/bits';

type Refi = { id: number; number: string; first_name: string; last_name: string; rate: number; balance: number; months_left: number; savings: number; diff: number; flagged_at?: string; opt_out: number };
type Watcher = { id: number; loan_id: number; number?: string; name: string; email?: string; phone?: string; current_rate?: number; target_rate?: number; balance?: number; ready: boolean; last_alert_at?: string; created_at: string };
type Review = { id: number; name: string; city?: string; rating: number; body: string; lang: string; source: string; published: number; sort: number };
type Overview = {
  settings: Record<string, string>;
  refi: { market: number | null; threshold: number; rows: Refi[] };
  watchers: Watcher[];
  alertLeads: { n: number; n30: number; closed: number };
  referrals: { top: { id: number; first_name: string; last_name: string; referred: number; closed: number }[]; leads: { n: number; n30: number; closed: number }; total: number };
  guides: { slug: string; icon: string; title: string; url: string; leads: number; closed: number }[];
  reviews: Review[];
  celebrations: { date: string; kind: 'birthday' | 'anniversary'; name: string; borrower_id: number; loan_id: number; years?: number; opt_out: boolean }[];
  links: { alert: string; guides: string };
};
type TabKey = 'refi' | 'referrals' | 'guides' | 'reviews' | 'dates' | 'campaigns';

export default function Growth() {
  const [tab, setTab] = useState<TabKey>('refi');
  const { data, refetch } = useQuery({ queryKey: ['growth'], queryFn: () => api.get<Overview>('/api/growth') });
  const { user } = useSession();
  const toast = useToast();
  const canEdit = ['admin', 'lo'].includes(user!.role);
  if (!data) return <PageLoader />;
  async function save(patch: Record<string, string>, msg = 'Guardado') {
    try { await api.put('/api/growth/settings', patch); toast(msg); refetch(); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function runNow() { const r = await api.post('/api/growth/run', {}); refetch(); toast(`Listo: ${r.refi} oportunidades de refi, ${r.alerts} alertas, ${r.celebrations?.length || 0} felicitaciones`); }
  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader title="Crecimiento" subtitle="Refinanciamientos, referidos, guías, reseñas, fechas especiales y newsletter: más negocio de los clientes que ya tienes."
        actions={canEdit && <Button icon={<Play className="size-4" />} onClick={runNow}>Revisar ahora</Button>} />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Oportunidades de refi" value={data.refi.rows.length} sub={data.refi.market ? `Mercado ${data.refi.market}%` : 'Falta la tasa de mercado'} icon={<TrendingDown className="size-5" />} />
        <Stat label="Alertas de tasa activas" value={data.watchers.length} sub={`${data.alertLeads.n30 || 0} nuevas en 30 días`} icon={<BellRing className="size-5" />} />
        <Stat label="Clientes referidos" value={data.referrals.total} sub={`${data.referrals.leads.n30 || 0} por link en 30 días`} icon={<Gift className="size-5" />} />
        <Stat label="Leads por guías" value={data.guides.reduce((a, g) => a + g.leads, 0)} sub={`${data.guides.reduce((a, g) => a + g.closed, 0)} cerrados`} icon={<BookOpen className="size-5" />} />
      </div>
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[
        { key: 'refi', label: 'Refinanciamiento', count: data.refi.rows.length },
        { key: 'referrals', label: 'Referidos' },
        { key: 'guides', label: 'Guías' },
        { key: 'reviews', label: 'Reseñas', count: data.reviews.length },
        { key: 'dates', label: 'Fechas especiales', count: data.celebrations.length },
        ...(canEdit ? [{ key: 'campaigns' as const, label: 'Newsletter' }] : []),
      ]} />
      {tab === 'refi' && <RefiTab data={data} save={save} canEdit={canEdit} refetch={refetch} />}
      {tab === 'referrals' && <ReferralsTab data={data} save={save} canEdit={canEdit} />}
      {tab === 'guides' && <GuidesTab data={data} />}
      {tab === 'reviews' && <ReviewsTab data={data} save={save} canEdit={canEdit} refetch={refetch} />}
      {tab === 'dates' && <DatesTab data={data} save={save} canEdit={canEdit} />}
      {tab === 'campaigns' && canEdit && <CampaignsTab settings={data.settings} save={save} />}
    </div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return <div className="mb-4 flex gap-2.5 rounded-xl bg-gold-50 px-4 py-3 text-sm text-gold-900 ring-1 ring-gold-200"><Info className="mt-0.5 size-4 shrink-0" /><div>{children}</div></div>;
}
function LinkRow({ label, url }: { label: string; url: string }) {
  const toast = useToast();
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-stone-50 px-3 py-2 text-sm ring-1 ring-stone-200">
      <span className="font-semibold">{label}</span><code className="min-w-0 flex-1 truncate text-stone-600">{url}</code>
      <Button size="sm" icon={<Copy className="size-3.5" />} onClick={() => copyText(url, toast)}>Copiar</Button>
      <a href={url} target="_blank" rel="noreferrer"><Button size="sm" icon={<ExternalLink className="size-3.5" />}>Abrir</Button></a>
    </div>
  );
}

function RefiTab({ data, save, canEdit, refetch }: { data: Overview; save: (p: Record<string, string>, m?: string) => void; canEdit: boolean; refetch: () => void }) {
  const [rate, setRate] = useState(data.settings.market_rate_30y || '');
  const [th, setTh] = useState(data.settings.refi_threshold || '0.75');
  const [apr, setApr] = useState(data.settings.flyer_apr || '');
  const confirm = useConfirm();
  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <div className="space-y-5">
        <Card className="p-5">
          <CardHeader title="Tasa de mercado" subtitle="Actualízala cuando cambien las tasas (por ejemplo, cada semana)." className="mb-4 p-0" />
          <div className="space-y-3">
            <Field label="Tasa de referencia 30 años (%)" hint="La que ofrecerías hoy a un buen perfil."><Input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="6.25" disabled={!canEdit} /></Field>
            <Field label="Diferencia mínima para avisar (%)" hint="0.75 = el cliente paga al menos 0.75% más que el mercado."><Input inputMode="decimal" value={th} onChange={(e) => setTh(e.target.value)} disabled={!canEdit} /></Field>
            <Field label="APR de ejemplo para flyers (%)" hint="Con la tasa de arriba, permite mostrar el pago estimado en los flyers de Realtors. Déjalo vacío para no mostrar pagos."><Input inputMode="decimal" value={apr} onChange={(e) => setApr(e.target.value)} placeholder="6.41" disabled={!canEdit} /></Field>
            {canEdit && <Button variant="primary" className="w-full" onClick={() => { if (apr && Number(apr) < Number(rate)) return save({ market_rate_30y: rate, refi_threshold: th }, 'Tasa actualizada · el APR no puede ser menor que la tasa'); save({ market_rate_30y: rate, refi_threshold: th, flyer_apr: apr }, 'Tasa actualizada'); }}>Guardar tasa</Button>}
          </div>
        </Card>
        <Card className="p-5">
          <CardHeader title="Alertas a los clientes" className="mb-3 p-0" />
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 size-4 accent-[#03002e]" checked={data.settings.refi_alerts_auto === '1'} disabled={!canEdit} onChange={(e) => save({ refi_alerts_auto: e.target.checked ? '1' : '0' })} />
            <span><strong>Enviar el aviso automático</strong> a quien activó su alerta de tasa cuando el mercado llegue a su objetivo (máx. 1 cada 30 días). Si está apagado, solo se crea la tarea para que llames tú.</span></label>
          <div className="mt-4"><LinkRow label="Página" url={data.links.alert} /></div>
          <label className="mt-4 flex items-start gap-3 border-t border-stone-100 pt-4 text-sm"><input type="checkbox" className="mt-1 size-4 accent-[#03002e]" checked={data.settings.notify_realtor_leads !== '0'} disabled={!canEdit} onChange={(e) => save({ notify_realtor_leads: e.target.checked ? '1' : '0' })} />
            <span><strong>Avisar al Realtor</strong> por email cuando entra un lead de su flyer o su link (solo nombre e inicial; el resto lo ve el avance en su portal).</span></label>
        </Card>
      </div>
      <div className="space-y-5">
        {!data.refi.market && <Note>Escribe la tasa de mercado para que el sistema revise tus clientes cerrados y te diga a quién le conviene refinanciar.</Note>}
        <Card>
          <CardHeader title="Clientes cerrados que podrían refinanciar" subtitle="Se crea una tarea por cliente (máximo una cada 120 días). El ahorro es estimado con el saldo aproximado." />
          {data.refi.rows.length ? (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs text-stone-500"><tr><th className="px-4 py-2.5">Cliente</th><th className="px-4 py-2.5 text-right">Su tasa</th><th className="px-4 py-2.5 text-right">Saldo aprox.</th><th className="px-4 py-2.5 text-right">Ahorro/mes</th><th className="px-4 py-2.5">Estado</th></tr></thead>
              <tbody>{data.refi.rows.map((r) => (
                <tr key={r.id} className="border-t border-stone-100">
                  <td className="px-4 py-2.5"><Link to={`/loans/${r.id}`} className="font-semibold hover:text-gold-700">{r.first_name} {r.last_name}</Link><div className="text-xs text-stone-500">{r.number}</div></td>
                  <td className="px-4 py-2.5 text-right tabular">{r.rate}% <span className="text-xs text-red-600">+{r.diff}</span></td>
                  <td className="px-4 py-2.5 text-right tabular">{money(r.balance)}</td>
                  <td className="px-4 py-2.5 text-right font-bold text-emerald-700 tabular">{money(r.savings)}</td>
                  <td className="px-4 py-2.5">{r.flagged_at ? <Badge tone="green">Tarea creada</Badge> : <Badge tone="gold">Nuevo</Badge>}{r.opt_out ? <Badge className="ml-1">No contactar</Badge> : null}</td>
                </tr>))}</tbody>
            </table></div>
          ) : <Empty icon={<TrendingDown className="size-6" />} title="Sin oportunidades por ahora" text={data.refi.market ? 'Ningún cliente cerrado paga lo suficiente por encima del mercado.' : 'Primero escribe la tasa de mercado.'} />}
        </Card>
        <Card>
          <CardHeader title="Alertas de tasa activas" subtitle="Personas que pidieron que les avisemos. “Listo” = el mercado ya llegó a su objetivo." />
          {data.watchers.length ? (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs text-stone-500"><tr><th className="px-4 py-2.5">Nombre</th><th className="px-4 py-2.5 text-right">Paga</th><th className="px-4 py-2.5 text-right">Quiere</th><th className="px-4 py-2.5 text-right">Saldo</th><th className="px-4 py-2.5">Estado</th><th /></tr></thead>
              <tbody>{data.watchers.map((w) => (
                <tr key={w.id} className="border-t border-stone-100">
                  <td className="px-4 py-2.5">{w.loan_id ? <Link to={`/loans/${w.loan_id}`} className="font-semibold hover:text-gold-700">{w.name}</Link> : w.name}<div className="text-xs text-stone-500">{fdate(w.created_at.slice(0, 10))}</div></td>
                  <td className="px-4 py-2.5 text-right tabular">{w.current_rate ? `${w.current_rate}%` : '—'}</td>
                  <td className="px-4 py-2.5 text-right tabular">{w.target_rate ? `${w.target_rate}%` : '—'}</td>
                  <td className="px-4 py-2.5 text-right tabular">{w.balance ? money(w.balance) : '—'}</td>
                  <td className="px-4 py-2.5">{w.ready ? <Badge tone="green" dot>Listo para llamar</Badge> : <Badge>Esperando</Badge>}{w.last_alert_at && <div className="mt-0.5 text-xs text-stone-500">Avisado {fdate(w.last_alert_at.slice(0, 10))}</div>}</td>
                  <td className="px-2 py-2.5 text-right">{canEdit && <button aria-label="Quitar alerta" className="rounded p-1.5 text-stone-400 hover:bg-stone-100 hover:text-red-600" onClick={async () => { if (await confirm({ title: '¿Quitar esta alerta?', danger: true })) { await api.del(`/api/rate-watch/${w.id}`); refetch(); } }}><Trash2 className="size-4" /></button>}</td>
                </tr>))}</tbody>
            </table></div>
          ) : <Empty icon={<BellRing className="size-6" />} title="Aún no hay alertas" text="Comparte la página de alerta de tasa en redes y en tu newsletter." />}
        </Card>
      </div>
    </div>
  );
}

function ReferralsTab({ data, save, canEdit }: { data: Overview; save: (p: Record<string, string>, m?: string) => void; canEdit: boolean }) {
  const [reward, setReward] = useState(data.settings.referral_reward || '');
  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <Card className="p-5">
        <CardHeader title="Cómo funciona" className="mb-3 p-0" />
        <ol className="list-decimal space-y-2 pl-5 text-sm text-stone-700">
          <li>Cada cliente tiene su <strong>link personal</strong> en su portal (y en su ficha del CRM).</li>
          <li>El amigo llena el formulario él mismo → entra como lead con su propio consentimiento y el referido queda acreditado.</li>
          <li>Si el cliente deja los datos de su amigo, solo se crea una <strong>tarea para llamarlo tú</strong>: no se le envía nada automático (no dio su consentimiento).</li>
          <li>Te llega una tarea para agradecer al cliente que refirió.</li>
        </ol>
        <div className="mt-4 space-y-2">
          <Field label="Agradecimiento o premio (opcional)" hint="Se muestra en el portal. Revisa con tu compliance las reglas de RESPA antes de ofrecer premios."><Input value={reward} onChange={(e) => setReward(e.target.value)} placeholder="Ej.: Te enviamos una tarjeta de regalo de agradecimiento" disabled={!canEdit} /></Field>
          {canEdit && <Button variant="primary" className="w-full" onClick={() => save({ referral_reward: reward })}>Guardar</Button>}
        </div>
      </Card>
      <Card>
        <CardHeader title="Clientes que más refieren" subtitle={`${data.referrals.total} clientes llegaron referidos · ${data.referrals.leads.n || 0} por link`} />
        {data.referrals.top.length ? (
          <table className="w-full text-sm"><thead className="bg-stone-50 text-left text-xs text-stone-500"><tr><th className="px-4 py-2.5">Cliente</th><th className="px-4 py-2.5 text-right">Referidos</th><th className="px-4 py-2.5 text-right">Cerrados</th></tr></thead>
            <tbody>{data.referrals.top.map((r, i) => (
              <tr key={r.id} className="border-t border-stone-100"><td className="px-4 py-2.5"><span className="mr-2 text-stone-400">{i + 1}.</span><Link to={`/contacts/${r.id}`} className="font-semibold hover:text-gold-700">{r.first_name} {r.last_name}</Link></td><td className="px-4 py-2.5 text-right font-bold tabular">{r.referred}</td><td className="px-4 py-2.5 text-right tabular">{r.closed}</td></tr>))}</tbody></table>
        ) : <Empty icon={<Gift className="size-6" />} title="Todavía no hay referidos" text="El paso de post-cierre (día 30) ya les pide referidos. Comparte su link desde la ficha del cliente." />}
      </Card>
    </div>
  );
}

function GuidesTab({ data }: { data: Overview }) {
  return (
    <div className="space-y-4">
      <Note>Cada guía pide nombre, teléfono o correo y consentimiento antes de mostrarse. El lead entra al CRM con el embudo de la guía y recibe la nutrición de largo plazo (o el plan de crédito). Comparte los links en tus anuncios, bio de Instagram y videos.</Note>
      <LinkRow label="Todas las guías" url={data.links.guides} />
      <div className="grid gap-4 sm:grid-cols-2">
        {data.guides.map((g) => (
          <Card key={g.slug} className="p-5">
            <div className="flex items-start gap-3"><span className="text-3xl">{g.icon}</span><div className="flex-1"><h3 className="font-bold">{g.title}</h3><p className="text-sm text-stone-500">{g.leads} leads · {g.closed} cerrados</p></div></div>
            <div className="mt-3"><LinkRow label="Link" url={g.url} /></div>
          </Card>
        ))}
      </div>
    </div>
  );
}

const emptyReview = { name: '', city: '', rating: 5, body: '', lang: 'es', source: 'Google', published: 1, sort: 0 };
function ReviewsTab({ data, save, canEdit, refetch }: { data: Overview; save: (p: Record<string, string>, m?: string) => void; canEdit: boolean; refetch: () => void }) {
  const [edit, setEdit] = useState<(typeof emptyReview & { id?: number }) | null>(null);
  const [url, setUrl] = useState(data.settings.review_url || '');
  const toast = useToast(); const confirm = useConfirm();
  async function submit() {
    try { if (edit!.id) await api.put(`/api/reviews/${edit!.id}`, edit); else await api.post('/api/reviews', edit); setEdit(null); refetch(); toast('Reseña guardada'); }
    catch (e: any) { toast(e.message, 'error'); }
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <Card className="p-5">
        <CardHeader title="En la página web" className="mb-3 p-0" />
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="size-4 accent-[#03002e]" checked={data.settings.site_reviews !== '0'} disabled={!canEdit} onChange={(e) => save({ site_reviews: e.target.checked ? '1' : '0' })} />Mostrar las reseñas publicadas en la web (hasta 6)</label>
        <div className="mt-4 space-y-2">
          <Field label="Link de reseñas de Google" hint="Google Business → “Pedir reseñas”. Se usa en la web y en el mensaje de post-cierre."><Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://g.page/r/…" disabled={!canEdit} /></Field>
          {canEdit && <Button variant="primary" className="w-full" onClick={() => save({ review_url: url })}>Guardar link</Button>}
        </div>
        <p className="mt-4 text-xs text-stone-500">Copia aquí reseñas reales de tus clientes (Google, Zillow, Facebook). Las reseñas deben ser auténticas y con permiso del cliente.</p>
      </Card>
      <Card>
        <CardHeader title="Reseñas" action={canEdit && <Button size="sm" variant="primary" icon={<Plus className="size-4" />} onClick={() => setEdit({ ...emptyReview })}>Agregar</Button>} />
        {data.reviews.length ? <ul className="divide-y divide-stone-100">{data.reviews.map((r) => (
          <li key={r.id} className="flex gap-3 px-5 py-4">
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2"><strong>{r.name}</strong>{r.city && <span className="text-sm text-stone-500">· {r.city}</span>}<span className="text-gold-600">{'★'.repeat(r.rating)}</span><Badge>{r.source}</Badge>{!r.published && <Badge tone="gray">Oculta</Badge>}</div>
              <p className="mt-1 text-sm text-stone-700">{r.body}</p>
            </div>
            {canEdit && <div className="flex shrink-0 gap-1">
              <button aria-label={r.published ? 'Ocultar' : 'Publicar'} className="rounded p-1.5 text-stone-400 hover:bg-stone-100" onClick={async () => { await api.put(`/api/reviews/${r.id}`, { ...r, published: r.published ? 0 : 1 }); refetch(); }}>{r.published ? <Eye className="size-4" /> : <EyeOff className="size-4" />}</button>
              <button aria-label="Editar" className="rounded p-1.5 text-stone-400 hover:bg-stone-100" onClick={() => setEdit({ ...r, city: r.city || '' })}><Pencil className="size-4" /></button>
              <button aria-label="Borrar" className="rounded p-1.5 text-stone-400 hover:bg-stone-100 hover:text-red-600" onClick={async () => { if (await confirm({ title: '¿Borrar esta reseña?', danger: true })) { await api.del(`/api/reviews/${r.id}`); refetch(); } }}><Trash2 className="size-4" /></button>
            </div>}
          </li>))}</ul> : <Empty icon={<Star className="size-6" />} title="Aún no hay reseñas" text="Agrega las reseñas de tus clientes para mostrarlas en la web." />}
      </Card>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar reseña' : 'Nueva reseña'} footer={<><Button onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" onClick={submit}>Guardar</Button></>}>
        {edit && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nombre del cliente"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="María G." /></Field>
          <Field label="Ciudad (opcional)"><Input value={edit.city} onChange={(e) => setEdit({ ...edit, city: e.target.value })} placeholder="Orlando, FL" /></Field>
          <Field label="Estrellas"><Select value={edit.rating} onChange={(e) => setEdit({ ...edit, rating: Number(e.target.value) })}>{[5, 4, 3].map((n) => <option key={n} value={n}>{'★'.repeat(n)}</option>)}</Select></Field>
          <Field label="Fuente"><Select value={edit.source} onChange={(e) => setEdit({ ...edit, source: e.target.value })}>{['Google', 'Zillow', 'Facebook', 'Yelp', 'Cliente'].map((s) => <option key={s}>{s}</option>)}</Select></Field>
          <Field label="Reseña" className="sm:col-span-2"><Textarea rows={5} value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} /></Field>
        </div>}
      </Modal>
    </div>
  );
}

function DatesTab({ data, save, canEdit }: { data: Overview; save: (p: Record<string, string>, m?: string) => void; canEdit: boolean }) {
  const chans = (data.settings.celebration_channels || 'email').split(',');
  const toggleCh = (c: string) => save({ celebration_channels: (chans.includes(c) ? chans.filter((x) => x !== c) : [...chans, c]).filter(Boolean).join(',') });
  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <Card className="p-5">
        <CardHeader title="Felicitaciones automáticas" className="mb-3 p-0" />
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 size-4 accent-[#03002e]" checked={data.settings.celebrations_enabled === '1'} disabled={!canEdit} onChange={(e) => save({ celebrations_enabled: e.target.checked ? '1' : '0' })} />
          <span><strong>Enviar felicitación</strong> de cumpleaños y de aniversario de su casa (compra cerrada), a partir de las 10 a. m. Respeta a quien pidió no ser contactado.</span></label>
        <p className="mt-4 mb-2 text-sm font-semibold">Canales (se usa el primero que funcione)</p>
        <div className="flex gap-2">{['email', 'sms', 'whatsapp'].map((c) => <button key={c} disabled={!canEdit} onClick={() => toggleCh(c)} className={clsx('rounded-lg px-3 py-1.5 text-sm font-semibold ring-1', chans.includes(c) ? 'bg-ink-950 text-white ring-ink-950' : 'ring-stone-300')}>{c === 'email' ? 'Email' : c === 'sms' ? 'SMS' : 'WhatsApp'}</button>)}</div>
        <p className="mt-4 text-xs text-stone-500">Si no se puede enviar, te queda una tarea para felicitarlo por teléfono. El cumpleaños se toma de la ficha del cliente.</p>
      </Card>
      <Card>
        <CardHeader title="Próximos 30 días" />
        {data.celebrations.length ? <ul className="divide-y divide-stone-100">{data.celebrations.map((c) => (
          <li key={c.kind + c.borrower_id + c.date} className="flex items-center gap-3 px-5 py-3 text-sm">
            <span className="flex size-9 items-center justify-center rounded-full bg-gold-50 text-lg">{c.kind === 'birthday' ? '🎂' : '🏡'}</span>
            <div className="flex-1"><Link to={`/loans/${c.loan_id}`} className="font-semibold hover:text-gold-700">{c.name}</Link><div className="text-xs text-stone-500">{c.kind === 'birthday' ? 'Cumpleaños' : `Aniversario de su casa · ${c.years} año${c.years === 1 ? '' : 's'}`}</div></div>
            {c.opt_out && <Badge>No contactar</Badge>}
            <span className="font-medium tabular text-stone-600">{fdate(c.date, { day: 'numeric', month: 'short' })}</span>
          </li>))}</ul> : <Empty icon={<Cake className="size-6" />} title="Nada en los próximos 30 días" text="Agrega la fecha de cumpleaños en la ficha de tus clientes." />}
      </Card>
    </div>
  );
}

type Campaign = { id: number; subject: string; body: string; segment: string; status: 'draft' | 'sending' | 'sent'; total: number; sent: number; failed: number; created_at: string; sent_at?: string; by_name?: string };
const STARTER = `Hola {nombre},

Este mes te comparto 3 cosas que te pueden ayudar:

1. Tasas: [escribe aquí cómo están las tasas y qué significa para comprar o refinanciar].
2. Consejo del mes: [por ejemplo, cómo subir tu crédito antes de aplicar].
3. Oportunidad: [un programa, un evento o una casa/deal destacado].

¿Quieres saber cuánto puedes comprar o si te conviene refinanciar? Pre-califícate en 2 minutos: {aplicar}

Un abrazo,
Tony Valdes`;
const monthName = () => new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' }).format(new Date());
const MARKET = (rate: string) => `Hola {nombre},

Este es tu Reporte del mercado de ${monthName()} 🏡

• Tasas: este mes las tasas a 30 años para un buen perfil rondan ${rate ? rate + '%' : '[tasa]'} (promedio aproximado; no es una oferta y depende de cada caso).
• Qué significa para ti: [si conviene comprar ahora, esperar o revisar un refinanciamiento].
• Consejo del mes: [por ejemplo, no abras tarjetas nuevas antes de comprar casa].
• Oportunidad: [un programa de ayuda para la inicial, una casa o un deal para inversionistas].

¿Quieres saber cuánto puedes comprar o si te conviene refinanciar? Pre-califícate en 2 minutos: {aplicar}

Un abrazo,
Tony Valdes`;

function CampaignsTab({ settings, save }: { settings: Record<string, string>; save: (p: Record<string, string>, m?: string) => void }) {
  const { data, refetch } = useQuery({ queryKey: ['campaigns'], queryFn: () => api.get<{ segments: { key: string; label: string; count: number }[]; campaigns: Campaign[]; address: string; footer: string }>('/api/campaigns'), refetchInterval: (q) => (q.state.data?.campaigns.some((c) => c.status === 'sending') ? 4000 : false) });
  const [edit, setEdit] = useState<Partial<Campaign> | null>(null);
  const [topic, setTopic] = useState('');
  const [drafting, setDrafting] = useState(false);
  const toast = useToast(); const confirm = useConfirm(); const qc = useQueryClient();
  async function aiDraft() {
    setDrafting(true);
    try { const r = await api.post('/api/campaigns/draft-ai', { segment: edit!.segment, topic }); setEdit({ ...edit!, subject: r.subject, body: r.body }); toast('Borrador listo: revísalo antes de guardar'); }
    catch (e: any) { toast(e.message, 'error'); } finally { setDrafting(false); }
  }
  if (!data) return <PageLoader />;
  const segLabel = (k: string) => data.segments.find((s) => s.key === k)?.label || k;
  async function submit() {
    try { if (edit!.id) await api.put(`/api/campaigns/${edit!.id}`, edit); else await api.post('/api/campaigns', edit); setEdit(null); refetch(); toast('Borrador guardado'); }
    catch (e: any) { toast(e.message, 'error'); }
  }
  async function test(c: Campaign) { try { const r = await api.post(`/api/campaigns/${c.id}/test`, {}); toast(`Prueba enviada a ${r.to}`); } catch (e: any) { toast(e.message, 'error'); } }
  async function send(c: Campaign) {
    const n = data!.segments.find((s) => s.key === c.segment)?.count || 0;
    if (!(await confirm({ title: `¿Enviar a ${n} contactos?`, text: `“${c.subject}” · ${segLabel(c.segment)}. Se envía poco a poco (1 correo cada ~1 segundo) y no se puede deshacer.` }))) return;
    try { await api.post(`/api/campaigns/${c.id}/send`, {}); toast('Enviando…'); refetch(); qc.invalidateQueries({ queryKey: ['campaigns'] }); } catch (e: any) { toast(e.message, 'error'); }
  }
  return (
    <div className="space-y-5">
      {!data.address && <Note>Antes de enviar, agrega la <strong>dirección física</strong> de tu oficina en Ajustes → Empresa. La ley CAN-SPAM la exige en cada correo.</Note>}
      <label className="flex items-start gap-3 rounded-xl bg-white p-4 text-sm ring-1 ring-stone-200"><input type="checkbox" className="mt-1 size-4 accent-[#03002e]" checked={settings.newsletter_reminder !== '0'} onChange={(e) => save({ newsletter_reminder: e.target.checked ? '1' : '0' })} />
        <span><strong>Recordatorio mensual:</strong> el día 1 de cada mes te creamos la tarea “Enviar el Reporte del mercado”.</span></label>
      <Note>Cada correo lleva tu marca, la dirección física y un enlace para darse de baja (también el botón “Cancelar suscripción” de Gmail). Quien se da de baja deja de recibir correos informativos y mensajes automáticos. Variables: <code>{'{nombre}'}</code>, <code>{'{aplicar}'}</code>, <code>{'{calculadora}'}</code>.</Note>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">{data.segments.map((s) => <Stat key={s.key} label={s.label} value={s.count} sub="con email, sin baja" />)}</div>
      <Card>
        <CardHeader title="Campañas" action={<div className="flex gap-2">
          <Button size="sm" icon={<TrendingDown className="size-4" />} onClick={() => setEdit({ subject: `Reporte del mercado · ${monthName()} 🏡`, body: MARKET(settings.market_rate_30y), segment: 'todos' })}>Reporte del mercado</Button>
          <Button size="sm" variant="primary" icon={<Plus className="size-4" />} onClick={() => setEdit({ subject: '', body: STARTER, segment: 'clientes' })}>Nueva campaña</Button></div>} />
        {data.campaigns.length ? <ul className="divide-y divide-stone-100">{data.campaigns.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
            <Mail className="size-5 text-stone-400" />
            <div className="min-w-0 flex-1"><div className="font-semibold">{c.subject}</div><div className="text-xs text-stone-500">{segLabel(c.segment)} · {c.by_name || '—'} · {fdate(c.created_at.slice(0, 10))}</div></div>
            {c.status === 'draft' ? <Badge>Borrador</Badge> : c.status === 'sending' ? <Badge tone="gold" dot>Enviando {c.sent}/{c.total}</Badge> : <Badge tone="green">Enviada · {c.sent}/{c.total}{c.failed ? ` · ${c.failed} fallaron` : ''}</Badge>}
            {c.status === 'draft' && <div className="flex gap-1.5">
              <Button size="sm" icon={<Pencil className="size-3.5" />} onClick={() => setEdit(c)}>Editar</Button>
              <Button size="sm" icon={<FlaskConical className="size-3.5" />} onClick={() => test(c)}>Prueba</Button>
              <Button size="sm" variant="primary" icon={<Send className="size-3.5" />} onClick={() => send(c)}>Enviar</Button>
              <button aria-label="Borrar" className="rounded p-1.5 text-stone-400 hover:bg-stone-100 hover:text-red-600" onClick={async () => { if (await confirm({ title: '¿Borrar el borrador?', danger: true })) { await api.del(`/api/campaigns/${c.id}`); refetch(); } }}><Trash2 className="size-4" /></button>
            </div>}
          </li>))}</ul> : <Empty icon={<Mail className="size-6" />} title="Aún no hay campañas" text="Un newsletter mensual mantiene tu nombre presente para la próxima compra, refi o referido." />}
      </Card>
      <Modal size="lg" open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar campaña' : 'Nueva campaña'} footer={<><Button onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" onClick={submit}>Guardar borrador</Button></>}>
        {edit && <div className="space-y-3">
          <Field label="Asunto"><Input value={edit.subject} onChange={(e) => setEdit({ ...edit, subject: e.target.value })} placeholder="Tasas de este mes + 1 consejo para tu casa 🏡" /></Field>
          <Field label="Enviar a"><Select value={edit.segment} onChange={(e) => setEdit({ ...edit, segment: e.target.value })}>{data.segments.map((s) => <option key={s.key} value={s.key}>{s.label} ({s.count})</option>)}</Select></Field>
          <div className="rounded-xl bg-gold-50/60 p-3 ring-1 ring-gold-200">
            <Field label="Redactar con IA (opcional)" hint="Escribe el tema o ideas y la IA arma el asunto y el mensaje para el público elegido. Reemplaza lo que hay abajo."><Textarea rows={2} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Ej.: bajaron un poco las tasas; consejo para subir el crédito; recordar el programa de ayuda para la inicial en Florida" /></Field>
            <Button size="sm" className="mt-2" loading={drafting} icon={<Sparkles className="size-4" />} onClick={aiDraft}>Redactar con IA</Button>
          </div>
          <Field label="Mensaje"><Textarea rows={14} value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} /></Field>
          <pre className="rounded-lg bg-stone-50 p-3 text-xs whitespace-pre-wrap text-stone-500">{`—\n${data.footer}\nPara no recibir más correos: [enlace de baja]`}</pre>
        </div>}
      </Modal>
    </div>
  );
}
