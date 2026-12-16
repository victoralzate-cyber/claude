// Crecimiento → Patrimonio (monthly equity report), Ruta de crédito (overview) and Reactivar (AI drafts a person approves).
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Home, Send, Eye, Pencil, Sparkles, RefreshCw, Trash2, MessageCircle, Mail, Smartphone, TrendingUp, Info, Check } from 'lucide-react';
import { api } from '../lib/api';
import { money, fdate, relTime, waLink } from '../lib/format';
import { Badge, Button, Card, CardHeader, Empty, Field, Input, Modal, MoneyInput, PageLoader, Progress, Select, Switch, Textarea, useConfirm, useToast } from '../components/ui';

const Note = ({ children }: { children: React.ReactNode }) => <div className="mb-4 flex gap-2.5 rounded-xl bg-gold-50 px-4 py-3 text-sm text-gold-900 ring-1 ring-gold-200"><Info className="mt-0.5 size-4 shrink-0" /><div>{children}</div></div>;

// ===================================================================== Patrimonio
type Calc = { value: number; value_source: 'manual' | 'estimate'; balance: number; equity: number; equity_pct: number; heloc: number; gained: number | null; savings: number | null; months: number; rate: number | null; market: number | null };
type EqRow = { id: number; number: string; name: string; email?: string; property: string; funded_date?: string; home_value?: number; home_value_at?: string; can_send: boolean; opt_out: boolean; calc: Calc | null;
  last: { month: string; status: string; sent_at?: string; opened_at?: string; clicked_at?: string } | null };
type EqData = { settings: { enabled: boolean; day: number; appreciation: number; maxCltv: number; market: number | null }; month: string; rows: EqRow[]; totals: { clients: number; equity: number; heloc: number; refi: number }; sentThisMonth: number };

export function EquityTab({ canEdit }: { canEdit: boolean }) {
  const toast = useToast();
  const confirm = useConfirm();
  const { data, refetch } = useQuery({ queryKey: ['equity'], queryFn: () => api.get<EqData>('/api/equity') });
  const [cfg, setCfg] = useState<{ day: string; appreciation: string; maxCltv: string } | null>(null);
  const [edit, setEdit] = useState<EqRow | null>(null);
  useEffect(() => { if (data && !cfg) setCfg({ day: String(data.settings.day), appreciation: String(data.settings.appreciation), maxCltv: String(data.settings.maxCltv) }); }, [data, cfg]);
  if (!data || !cfg) return <PageLoader />;
  const st = data.settings;
  async function save(patch: Record<string, unknown>, msg = 'Guardado') { try { await api.put('/api/equity/settings', patch); toast(msg); refetch(); } catch (e: any) { toast(e.message, 'error'); } }
  async function preview(id: number) { const w = window.open('about:blank', '_blank'); try { const r = await api.post<{ url: string }>(`/api/equity/preview/${id}`, {}); if (w) w.location.href = r.url; } catch (e: any) { w?.close(); toast(e.message, 'error'); } }
  async function send(ids?: number[]) {
    const n = ids ? ids.length : data!.rows.filter((r) => r.can_send && r.calc && r.last?.month !== data!.month).length;
    if (!ids && !(await confirm({ title: `¿Enviar el reporte de este mes a ${n} clientes?`, text: 'Cada uno recibe por correo su valor estimado, saldo, equity y opciones (HELOC / refi). Lleva tu dirección y el enlace para darse de baja (CAN-SPAM).', confirm: 'Enviar' }))) return;
    try { const r = await api.post('/api/equity/send', ids ? { loan_ids: ids } : {}); toast(r.queued ? `Enviando ${r.queued} reportes…` : 'No hay reportes nuevos para enviar este mes'); setTimeout(refetch, 2500); } catch (e: any) { toast(e.message, 'error'); }
  }
  const sendable = data.rows.filter((r) => r.can_send && r.calc);
  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <div className="space-y-5">
        <Card className="p-5">
          <CardHeader title="Reporte mensual automático" subtitle="Cada mes tus clientes cerrados reciben cuánto vale su casa, su equity y si les conviene un refi o un HELOC." className="mb-4 p-0" />
          <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2.5 ring-1 ring-stone-200"><span className="text-sm font-semibold">Envío automático</span><Switch on={st.enabled} disabled={!canEdit} onChange={(v) => save({ equity_reports: v }, v ? 'Reporte mensual activado' : 'Reporte mensual apagado')} /></div>
          <div className="mt-4 space-y-3">
            <Field label="Día del mes para enviarlo"><Input type="number" min={1} max={28} value={cfg.day} disabled={!canEdit} onChange={(e) => setCfg({ ...cfg, day: e.target.value })} /></Field>
            <Field label="Apreciación anual estimada (%)" hint="Cuánto sube el valor de las casas por año en tu zona (FHFA / Zillow). Se usa cuando no escribes el valor real."><Input inputMode="decimal" value={cfg.appreciation} disabled={!canEdit} onChange={(e) => setCfg({ ...cfg, appreciation: e.target.value })} /></Field>
            <Field label="CLTV máximo para HELOC / cash-out (%)" hint="Normalmente 80%. Con esto se calcula cuánto dinero podría sacar."><Input inputMode="decimal" value={cfg.maxCltv} disabled={!canEdit} onChange={(e) => setCfg({ ...cfg, maxCltv: e.target.value })} /></Field>
            {canEdit && <Button variant="primary" className="w-full" onClick={() => save({ equity_day: Number(cfg.day), equity_appreciation: Number(cfg.appreciation), equity_max_cltv: Number(cfg.maxCltv) })}>Guardar</Button>}
          </div>
          {!st.market && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Escribe la tasa de mercado en la pestaña Refinanciamiento para que el reporte calcule el ahorro con un refi.</p>}
        </Card>
        <Card className="p-5 text-sm text-stone-600">
          <p className="font-semibold text-ink-950">¿Cómo funciona?</p>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>El valor es <b>estimado</b>: precio de compra (o avalúo) + apreciación anual. Si sabes el valor real, escríbelo con el lápiz.</li>
            <li>El saldo se calcula con el monto, la tasa y los meses pagados.</li>
            <li>El cliente ve su reporte en una página con tu foto y botones: <b>“Quiero revisar un refi / HELOC / comprar otra”</b>. Cada clic te crea una tarea 🔥 y te avisa al celular.</li>
            <li>Solo a quien tiene email y no pidió la baja. Lleva tu dirección y el enlace de baja (CAN-SPAM).</li>
          </ul>
        </Card>
      </div>
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {([['Clientes cerrados', data.totals.clients], ['Equity total estimado', money(data.totals.equity, true)], ['Disponible para HELOC', money(data.totals.heloc, true)], ['Les conviene refi', data.totals.refi]] as const).map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200"><div className="font-display text-2xl font-extrabold tabular">{v}</div><div className="text-xs text-stone-500">{k}</div></div>))}
        </div>
        <Card>
          <CardHeader title={`Reporte de ${new Date(data.month + '-15').toLocaleDateString('es-US', { month: 'long', year: 'numeric' })}`} subtitle={`${data.sentThisMonth} enviados este mes · ${sendable.length} pueden recibirlo`}
            action={canEdit && <Button variant="primary" size="sm" icon={<Send className="size-4" />} onClick={() => send()} disabled={!sendable.length}>Enviar a todos ahora</Button>} />
          {data.rows.length ? (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs text-stone-500"><tr><th className="px-4 py-2.5">Cliente</th><th className="px-4 py-2.5 text-right">Valor</th><th className="px-4 py-2.5 text-right">Saldo</th><th className="px-4 py-2.5 text-right">Equity</th><th className="px-4 py-2.5 text-right">HELOC</th><th className="px-4 py-2.5 text-right">Refi</th><th className="px-4 py-2.5">Este mes</th><th /></tr></thead>
              <tbody>{data.rows.map((r) => (
                <tr key={r.id} className="border-t border-stone-100 align-top">
                  <td className="px-4 py-2.5"><Link to={`/loans/${r.id}`} className="font-semibold hover:text-gold-700">{r.name}</Link><div className="max-w-[220px] truncate text-xs text-stone-500">{r.property || r.number}</div></td>
                  {r.calc ? <>
                    <td className="px-4 py-2.5 text-right tabular">{money(r.calc.value)}<div className="text-[11px] text-stone-400">{r.calc.value_source === 'manual' ? `real · ${fdate(r.home_value_at)}` : 'estimado'}</div></td>
                    <td className="px-4 py-2.5 text-right tabular">{money(r.calc.balance)}</td>
                    <td className="px-4 py-2.5 text-right font-bold text-emerald-700 tabular">{money(r.calc.equity)}<div className="text-[11px] font-normal text-stone-400">{r.calc.equity_pct}%</div></td>
                    <td className="px-4 py-2.5 text-right tabular">{r.calc.heloc > 0 ? money(r.calc.heloc) : '—'}</td>
                    <td className="px-4 py-2.5 text-right tabular">{r.calc.savings ? <span className="font-semibold text-emerald-700">{money(r.calc.savings)}/mes</span> : '—'}</td>
                  </> : <td colSpan={5} className="px-4 py-2.5 text-xs text-stone-500">Faltan datos: monto del préstamo y precio de compra (o el valor actual).</td>}
                  <td className="px-4 py-2.5">{r.opt_out ? <Badge>Se dio de baja</Badge> : !r.email ? <Badge>Sin email</Badge> : r.last?.month === data.month
                    ? <div className="space-y-0.5">{r.last.status === 'sent' ? <Badge tone="green">Enviado</Badge> : r.last.status === 'failed' ? <Badge tone="red">Falló</Badge> : <Badge tone="gold">En cola</Badge>}{r.last.opened_at && <div className="text-[11px] text-stone-500">Abierto {relTime(r.last.opened_at)}</div>}{r.last.clicked_at && <div className="text-[11px] font-semibold text-emerald-700">🔥 Pidió revisarlo</div>}</div>
                    : <Badge>Pendiente</Badge>}</td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-right">
                    <button title="Escribir el valor real de la casa" aria-label="Editar valor" className="rounded p-1.5 text-stone-400 hover:bg-stone-100 hover:text-ink-900" onClick={() => setEdit(r)}><Pencil className="size-4" /></button>
                    {r.calc && <button title="Ver el reporte como lo ve el cliente" aria-label="Ver reporte" className="rounded p-1.5 text-stone-400 hover:bg-stone-100 hover:text-ink-900" onClick={() => preview(r.id)}><Eye className="size-4" /></button>}
                    {canEdit && r.can_send && r.calc && <button title="Enviar ahora a este cliente" aria-label="Enviar" className="rounded p-1.5 text-stone-400 hover:bg-stone-100 hover:text-ink-900" onClick={() => send([r.id])}><Send className="size-4" /></button>}
                  </td>
                </tr>))}</tbody>
            </table></div>
          ) : <Empty icon={<Home className="size-6" />} title="Todavía no hay clientes cerrados" text="Cuando cierres préstamos aparecerán aquí con su equity estimado." />}
        </Card>
      </div>
      {edit && <HomeValueModal row={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); refetch(); }} />}
    </div>
  );
}

function HomeValueModal({ row, onClose, onSaved }: { row: EqRow; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [v, setV] = useState<number | null>(row.home_value ?? null);
  async function save(value: number | null) { try { await api.put(`/api/loans/${row.id}/home-value`, { value }); toast('Valor guardado'); onSaved(); } catch (e: any) { toast(e.message, 'error'); } }
  return (
    <Modal open onClose={onClose} title={`Valor de la casa de ${row.name}`} footer={<>{row.home_value && <Button onClick={() => save(null)}>Usar el estimado</Button>}<Button variant="primary" onClick={() => save(v)} disabled={!v}>Guardar</Button></>}>
      <p className="mb-3 text-sm text-stone-600">Si tienes un valor más real (avalúo nuevo, CMA de un Realtor, comparables), escríbelo. Se usa en el próximo reporte en lugar del estimado{row.calc ? ` (${money(row.calc.value)})` : ''}.</p>
      <Field label="Valor actual"><MoneyInput value={v} onChange={setV} /></Field>
    </Modal>
  );
}

// ===================================================================== Ruta de crédito (overview)
type PlanRow = { id: number; loan_id: number; number: string; first_name: string; last_name: string; start_score?: number; goal_score: number; current_score?: number; months: number; status: 'active' | 'ready' | 'stopped'; next_check?: string; last_check?: string; steps_done: number; steps_total: number; created_at: string };
export function CreditTab() {
  const { data } = useQuery({ queryKey: ['credit-plans'], queryFn: () => api.get<{ plans: PlanRow[] }>('/api/credit-plans') });
  if (!data) return <PageLoader />;
  const active = data.plans.filter((p) => p.status === 'active'), ready = data.plans.filter((p) => p.status === 'ready');
  return (
    <div className="space-y-5">
      <Note>Para empezar una ruta abre el préstamo del lead que no califica todavía → <b>Ruta de crédito</b>. El lead sale del Pipeline activo (queda “en pausa”, no perdido), ve sus pasos en su portal, recibe un mensaje cada 30 días y tú una tarea para pedirle el puntaje. Cuando llega a la meta vuelve solo al Pipeline como 🎉 listo para pre-aprobar.</Note>
      <div className="grid grid-cols-3 gap-3">
        {([['En ruta', active.length], ['🎉 Listos para pre-aprobar', ready.length], ['Puntos ganados en total', data.plans.reduce((a, p) => a + Math.max(0, (p.current_score || 0) - (p.start_score || p.current_score || 0)), 0)]] as const).map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200"><div className="font-display text-2xl font-extrabold tabular">{v}</div><div className="text-xs text-stone-500">{k}</div></div>))}
      </div>
      <Card>
        <CardHeader title="Clientes en ruta de crédito" />
        {data.plans.length ? <div className="divide-y divide-stone-100">{data.plans.map((p) => {
          const from = p.start_score ?? p.current_score ?? 0, now = p.current_score ?? from;
          const pct = p.goal_score > from ? Math.round(Math.max(0, Math.min(1, (now - from) / (p.goal_score - from))) * 100) : 100;
          return (
            <Link key={p.id} to={`/loans/${p.loan_id}`} className="flex flex-wrap items-center gap-4 px-5 py-3.5 hover:bg-stone-50">
              <div className="min-w-[180px] flex-1"><div className="font-semibold">{p.first_name} {p.last_name}</div><div className="text-xs text-stone-500">{p.number} · {p.steps_done}/{p.steps_total} pasos · desde {fdate(p.created_at.slice(0, 10))}</div></div>
              <div className="w-56"><div className="mb-1 flex justify-between text-xs"><span className="tabular">{from || '¿?'} → <b>{now || '¿?'}</b></span><span className="text-stone-500">meta {p.goal_score}</span></div><Progress value={pct} tone={p.status === 'ready' ? 'green' : 'gold'} /></div>
              <div className="w-40 text-right">{p.status === 'ready' ? <Badge tone="green">🎉 Llegó a la meta</Badge> : p.status === 'stopped' ? <Badge>Detenida</Badge> : <span className="text-xs text-stone-500">Chequeo {p.next_check ? fdate(p.next_check, { day: 'numeric', month: 'short' }) : '—'}</span>}</div>
            </Link>);
        })}</div> : <Empty icon={<TrendingUp className="size-6" />} title="Nadie en ruta de crédito todavía" text="Ábrela desde el préstamo de un lead con crédito bajo." />}
      </Card>
    </div>
  );
}

// ===================================================================== Reactivar
type Draft = { id: number; loan_id: number; number: string; first_name: string; last_name: string; email?: string; phone?: string; sms_consent: number; channel: 'email' | 'sms'; subject?: string; body: string; reason?: string; ai: number; loan_status: string; stage: string; lost_reason?: string; last_activity_at?: string };
type RData = { pending: Draft[]; recent: { id: number; loan_id: number; first_name: string; last_name: string; channel: string; result: string; decided_at: string; replies: number }[]; waiting: number; ai: boolean; settings: { enabled: boolean; days: number; weekly: number } };
export function ReactivateTab({ canEdit }: { canEdit: boolean }) {
  const toast = useToast();
  const { data, refetch } = useQuery({ queryKey: ['reactivations'], queryFn: () => api.get<RData>('/api/reactivations') });
  const [busy, setBusy] = useState(false);
  const [cfg, setCfg] = useState<{ days: string; weekly: string } | null>(null);
  useEffect(() => { if (data && !cfg) setCfg({ days: String(data.settings.days), weekly: String(data.settings.weekly) }); }, [data, cfg]);
  if (!data || !cfg) return <PageLoader />;
  async function scan() { setBusy(true); try { const r = await api.post('/api/reactivations/scan', {}); toast(r.made ? `${r.made} mensajes listos para revisar` : 'No hay leads dormidos nuevos para reactivar'); refetch(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); } }
  async function saveCfg(patch: Record<string, unknown>) { try { await api.put('/api/reactivations/settings', patch); toast('Guardado'); refetch(); } catch (e: any) { toast(e.message, 'error'); } }
  const replied = data.recent.filter((r) => r.replies > 0).length;
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <Note>Cada lunes el CRM busca leads sin contacto en {data.settings.days}+ días y {data.ai ? <b>la IA escribe un mensaje personal</b> : 'prepara un mensaje'} para cada uno. <b>Nada se envía hasta que tú lo apruebes.</b> SMS solo a quien dio consentimiento escrito en un formulario (TCPA); a nadie que pidió STOP.</Note>
        {data.pending.length ? data.pending.map((d) => <DraftCard key={d.id} d={d} onDone={refetch} />) : (
          <Card><Empty icon={<RefreshCw className="size-6" />} title="No hay mensajes por aprobar" text={`${data.waiting} leads dormidos esperan. Se preparan solos cada lunes o pulsa “Buscar ahora”.`} action={canEdit && <Button variant="primary" icon={<Sparkles className="size-4" />} loading={busy} onClick={scan}>Buscar ahora</Button>} /></Card>
        )}
      </div>
      <div className="space-y-4">
        <Card className="p-5">
          <CardHeader title="Reactivación semanal" className="mb-3 p-0" />
          <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2.5 ring-1 ring-stone-200"><span className="text-sm font-semibold">Preparar cada lunes</span><Switch on={data.settings.enabled} disabled={!canEdit} onChange={(v) => saveCfg({ enabled: v })} /></div>
          <div className="mt-3 space-y-3">
            <Field label="Días sin contacto"><Input type="number" min={30} max={365} value={cfg.days} disabled={!canEdit} onChange={(e) => setCfg({ ...cfg, days: e.target.value })} /></Field>
            <Field label="Máximo por semana"><Input type="number" min={1} max={50} value={cfg.weekly} disabled={!canEdit} onChange={(e) => setCfg({ ...cfg, weekly: e.target.value })} /></Field>
            {canEdit && <div className="flex gap-2"><Button className="flex-1" onClick={() => saveCfg({ days: Number(cfg.days), weekly: Number(cfg.weekly) })}>Guardar</Button><Button variant="primary" className="flex-1" icon={<Sparkles className="size-4" />} loading={busy} onClick={scan}>Buscar ahora</Button></div>}
          </div>
          <p className="mt-3 text-xs text-stone-500">{data.ai ? 'IA activada: los mensajes se escriben según el historial de cada lead.' : 'IA apagada: se usa una plantilla. Agrega ANTHROPIC_API_KEY en Entorno para mensajes personalizados.'}</p>
        </Card>
        <Card className="p-5">
          <CardHeader title="Resultados recientes" subtitle={`${data.recent.length} enviados · ${replied} respondieron`} className="mb-2 p-0" />
          {data.recent.length ? <ul className="divide-y divide-stone-100 text-sm">{data.recent.slice(0, 12).map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-2 py-2"><Link to={`/loans/${r.loan_id}`} className="font-medium hover:text-gold-700">{r.first_name} {r.last_name}</Link>{r.replies ? <Badge tone="green">Respondió</Badge> : <span className="text-xs text-stone-500">{relTime(r.decided_at)}</span>}</li>))}</ul>
            : <p className="text-sm text-stone-500">Todavía no hay envíos.</p>}
        </Card>
      </div>
    </div>
  );
}

function DraftCard({ d, onDone }: { d: Draft; onDone: () => void }) {
  const toast = useToast();
  const [body, setBody] = useState(d.body);
  const [subject, setSubject] = useState(d.subject || '');
  const [channel, setChannel] = useState<'email' | 'sms'>(d.channel);
  const [busy, setBusy] = useState('');
  async function act(action: 'send' | 'manual' | 'discard') {
    setBusy(action);
    try { await api.post(`/api/reactivations/${d.id}`, { action, body, subject, channel }); toast(action === 'send' ? 'Enviado ✓ Te dejé una tarea de seguimiento en 3 días' : action === 'manual' ? 'Marcado como enviado' : 'Descartado'); onDone(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(''); }
  }
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><Link to={`/loans/${d.loan_id}`} className="font-bold hover:text-gold-700">{d.first_name} {d.last_name}</Link><div className="text-xs text-stone-500">{d.number} · último contacto {relTime(d.last_activity_at)}{d.loan_status === 'lost' ? ` · perdido${d.lost_reason ? `: ${d.lost_reason}` : ''}` : ''}</div></div>
        {d.ai ? <Badge tone="violet"><Sparkles className="mr-1 inline size-3" />Escrito por IA</Badge> : <Badge>Plantilla</Badge>}
      </div>
      {d.reason && <p className="mt-2 text-xs italic text-stone-500">💡 {d.reason}</p>}
      <div className="mt-3 flex gap-2">
        <button onClick={() => setChannel('email')} disabled={!d.email} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ring-1 ${channel === 'email' ? 'bg-ink-950 text-white ring-ink-950' : 'ring-stone-200 disabled:opacity-40'}`}><Mail className="size-3.5" />Email</button>
        <button onClick={() => setChannel('sms')} disabled={!d.phone || !d.sms_consent} title={!d.sms_consent ? 'Sin consentimiento escrito para SMS (TCPA)' : ''} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ring-1 ${channel === 'sms' ? 'bg-ink-950 text-white ring-ink-950' : 'ring-stone-200 disabled:opacity-40'}`}><Smartphone className="size-3.5" />SMS</button>
      </div>
      {channel === 'email' && <Input className="mt-3" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Asunto" />}
      <Textarea className="mt-2" rows={6} value={body} onChange={(e) => setBody(e.target.value)} />
      <p className="mt-1 text-xs text-stone-500">Se agrega tu firma y la opción de responder STOP. {channel === 'sms' && `${body.length} caracteres`}</p>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" size="sm" icon={<Trash2 className="size-4" />} loading={busy === 'discard'} onClick={() => act('discard')}>Descartar</Button>
        {d.phone && <a href={waLink(d.phone, body) ?? undefined} target="_blank" rel="noreferrer" onClick={() => act('manual')}><Button size="sm" icon={<MessageCircle className="size-4" />}>Enviar por WhatsApp</Button></a>}
        <Button variant="primary" size="sm" icon={<Check className="size-4" />} loading={busy === 'send'} onClick={() => act('send')}>Aprobar y enviar</Button>
      </div>
    </Card>
  );
}

// ===================================================================== Ruta de crédito (inside the loan)
type Plan = { id: number; start_score?: number; goal_score: number; current_score?: number; months: number; savings_goal?: number; steps: { text: string; done: boolean }[]; status: 'active' | 'ready' | 'stopped'; next_check?: string; last_check?: string; notify_client: number; checks: { id: number; score?: number; note?: string; by_name?: string; at: string }[] };
export function CreditPlanCard({ loanId }: { loanId: number }) {
  const toast = useToast();
  const confirm = useConfirm();
  const { data, refetch } = useQuery({ queryKey: ['credit-plan', loanId], queryFn: () => api.get<{ plan: Plan | null; suggestion: { goal_score: number; start_score: number | null; steps: string[] } }>(`/api/loans/${loanId}/credit-plan`) });
  const [start, setStart] = useState(false);
  const [check, setCheck] = useState(false);
  const [newStep, setNewStep] = useState('');
  if (!data) return null;
  const p = data.plan;
  async function put(patch: Record<string, unknown>) { try { await api.put(`/api/loans/${loanId}/credit-plan`, patch); refetch(); } catch (e: any) { toast(e.message, 'error'); } }
  if (!p || p.status === 'stopped') return (
    <Card className="p-5">
      <CardHeader title="📈 Ruta de crédito" subtitle="¿No califica todavía? Dale un plan de 3 a 12 meses con pasos claros, en vez de perderlo." className="mb-3 p-0" />
      <Button className="w-full" icon={<TrendingUp className="size-4" />} onClick={() => setStart(true)}>{p ? 'Reiniciar ruta de crédito' : 'Crear ruta de crédito'}</Button>
      {start && <StartPlanModal loanId={loanId} s={data.suggestion} onClose={() => setStart(false)} onDone={() => { setStart(false); refetch(); }} />}
    </Card>
  );
  const from = p.start_score ?? p.current_score ?? 0, now = p.current_score ?? from;
  const pct = p.goal_score > from ? Math.round(Math.max(0, Math.min(1, (now - from) / (p.goal_score - from))) * 100) : 100;
  return (
    <Card className="p-5">
      <CardHeader title="📈 Ruta de crédito" subtitle={p.status === 'ready' ? '🎉 Llegó a la meta: listo para pre-aprobar' : `Próximo chequeo: ${p.next_check ? fdate(p.next_check) : '—'}`} className="mb-3 p-0"
        action={<Button size="sm" variant="primary" onClick={() => setCheck(true)}>Registrar puntaje</Button>} />
      <div className="mb-1 flex justify-between text-sm"><span className="tabular">{from || '¿?'} → <b className="text-lg">{now || '¿?'}</b></span><span className="text-stone-500">meta <b>{p.goal_score}</b></span></div>
      <Progress value={pct} tone={p.status === 'ready' ? 'green' : 'gold'} />
      <ul className="mt-4 space-y-1.5">{p.steps.map((s, i) => (
        <li key={i} className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 size-4 accent-[#03002e]" checked={s.done} onChange={() => put({ steps: p.steps.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) })} /><span className={s.done ? 'text-stone-400 line-through' : ''}>{s.text}</span>
          <button className="ml-auto text-stone-300 hover:text-red-600" aria-label="Quitar paso" onClick={() => put({ steps: p.steps.filter((_, j) => j !== i) })}><Trash2 className="size-3.5" /></button></li>))}</ul>
      <div className="mt-2 flex gap-2"><Input value={newStep} onChange={(e) => setNewStep(e.target.value)} placeholder="Agregar un paso…" onKeyDown={(e) => { if (e.key === 'Enter' && newStep.trim()) { put({ steps: [...p.steps, { text: newStep.trim(), done: false }] }); setNewStep(''); } }} /></div>
      {p.savings_goal ? <p className="mt-3 text-sm text-stone-600">💵 Meta de ahorro: <b>{money(p.savings_goal)}</b></p> : null}
      <label className="mt-3 flex items-center gap-2 text-xs text-stone-600"><input type="checkbox" className="size-4 accent-[#03002e]" checked={!!p.notify_client} onChange={(e) => put({ notify_client: e.target.checked })} />Enviarle un mensaje de ánimo cada 30 días (email, o SMS solo con consentimiento)</label>
      {p.checks.length > 0 && <div className="mt-4 border-t border-stone-100 pt-3"><p className="mb-1 text-xs font-semibold text-stone-500">Historial</p>
        <ul className="space-y-1 text-xs text-stone-600">{p.checks.slice(0, 6).map((c) => <li key={c.id}><b className="tabular">{c.score ?? '—'}</b> · {fdate(c.at.slice(0, 10))}{c.note ? ` · ${c.note}` : ''}</li>)}</ul></div>}
      <div className="mt-4 flex justify-end"><Button size="sm" variant="ghost" onClick={async () => { if (await confirm({ title: '¿Detener la ruta de crédito?', text: 'Se dejan de enviar los chequeos mensuales.', confirm: 'Detener', danger: true })) { await api.del(`/api/loans/${loanId}/credit-plan`); refetch(); } }}>Detener ruta</Button></div>
      {check && <CheckModal loanId={loanId} goal={p.goal_score} onClose={() => setCheck(false)} onDone={(reached) => { setCheck(false); refetch(); toast(reached ? '🎉 ¡Llegó a la meta! Volvió al Pipeline listo para pre-aprobar' : 'Chequeo registrado'); }} />}
    </Card>
  );
}

function StartPlanModal({ loanId, s, onClose, onDone }: { loanId: number; s: { goal_score: number; start_score: number | null; steps: string[] }; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ start_score: s.start_score ? String(s.start_score) : '', goal_score: String(s.goal_score), months: '6', savings_goal: null as number | null, steps: s.steps.join('\n'), notify_client: true });
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try { await api.post(`/api/loans/${loanId}/credit-plan`, { ...f, start_score: Number(f.start_score) || null, goal_score: Number(f.goal_score), months: Number(f.months), steps: f.steps.split('\n').map((t) => t.trim()).filter(Boolean).map((text) => ({ text })) }); toast('Ruta de crédito creada ✓ El cliente la ve en su portal'); onDone(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title="Crear ruta de crédito" size="lg" footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" loading={busy} onClick={go}>Crear ruta</Button></>}>
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <Field label="Puntaje actual"><Input inputMode="numeric" value={f.start_score} onChange={(e) => setF({ ...f, start_score: e.target.value })} placeholder="560" /></Field>
          <Field label="Meta" hint="Mínimo del programa"><Input inputMode="numeric" value={f.goal_score} onChange={(e) => setF({ ...f, goal_score: e.target.value })} /></Field>
          <Field label="Plazo"><Select value={f.months} onChange={(e) => setF({ ...f, months: e.target.value })}>{[3, 4, 6, 9, 12].map((m) => <option key={m} value={m}>{m} meses</option>)}</Select></Field>
        </div>
        <Field label="Meta de ahorro (opcional)" hint="Pago inicial + costos de cierre."><MoneyInput value={f.savings_goal} onChange={(v) => setF({ ...f, savings_goal: v })} /></Field>
        <Field label="Pasos (uno por línea)" hint="El cliente los ve en su portal y los vas marcando."><Textarea rows={7} value={f.steps} onChange={(e) => setF({ ...f, steps: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#03002e]" checked={f.notify_client} onChange={(e) => setF({ ...f, notify_client: e.target.checked })} />Enviarle un mensaje de ánimo cada 30 días</label>
        <p className="text-xs text-stone-500">No damos “reparación de crédito” pagada ni prometemos resultados: son buenas prácticas generales. El lead queda “en pausa” (no perdido) mientras trabaja en su plan.</p>
      </div>
    </Modal>
  );
}

function CheckModal({ loanId, goal, onClose, onDone }: { loanId: number; goal: number; onClose: () => void; onDone: (reached: boolean) => void }) {
  const toast = useToast();
  const [score, setScore] = useState('');
  const [note, setNote] = useState('');
  async function go() { try { const r = await api.post(`/api/loans/${loanId}/credit-plan/check`, { score: score ? Number(score) : null, note }); onDone(r.plan.status === 'ready'); } catch (e: any) { toast(e.message, 'error'); } }
  return (
    <Modal open onClose={onClose} title="Registrar chequeo de crédito" footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={go}>Guardar</Button></>}>
      <div className="space-y-3">
        <Field label="Puntaje actual" hint={`Meta: ${goal}. Si llega, el préstamo vuelve solo al Pipeline.`}><Input inputMode="numeric" value={score} onChange={(e) => setScore(e.target.value)} placeholder="600" /></Field>
        <Field label="Nota (opcional)"><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Bajó el uso de la tarjeta al 25%…" /></Field>
      </div>
    </Modal>
  );
}
