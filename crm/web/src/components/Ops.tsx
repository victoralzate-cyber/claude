import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, CircleSlash, Laptop, RefreshCw, ShieldAlert, Trash2, XCircle } from 'lucide-react';
import { api } from '../lib/api';
import { fdate, fdatetime, relTime } from '../lib/format';
import { useMeta, useSession } from '../lib/session';
import { Badge, Button, Card, CardHeader, Empty, Field, Input, PageLoader, Select, Switch, useConfirm, useToast } from './ui';

// ---------------------------------------------------------------- security (devices + company policy)
export function DevicesCard() {
  const { data, refetch } = useQuery<any[]>({ queryKey: ['devices'], queryFn: () => api.get('/api/me/devices') });
  return (
    <Card>
      <CardHeader title="Mis dispositivos" subtitle="Si alguien entra a tu cuenta desde un dispositivo nuevo, te avisamos por notificación y email." />
      <ul className="divide-y divide-stone-100 border-t border-stone-100">
        {!data?.length ? <li className="px-5 py-3 text-sm text-stone-500">Aún no hay dispositivos registrados.</li> : data.map((d) => (
          <li key={d.id} className="flex items-center gap-3 px-5 py-3 text-sm">
            <Laptop className="size-4 text-stone-400" />
            <div className="min-w-0 flex-1"><div className="font-medium">{d.label}</div><div className="text-xs text-stone-500">Primera vez {fdate(d.first_seen)} · último uso {relTime(d.last_seen)} · IP {d.ip}</div></div>
            <button type="button" title="Olvidar este dispositivo (se volverá a avisar si entra)" className="text-stone-400 hover:text-red-600"
              onClick={async () => { await api.del(`/api/me/devices/${d.id}`); refetch(); }}><Trash2 className="size-4" /></button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function SecurityPolicyCard() {
  const meta = useMeta();
  const qc = useQueryClient();
  const toast = useToast();
  const [idle, setIdle] = useState('60');
  const [alert, setAlert] = useState(true);
  const [mfa, setMfa] = useState(true);
  const [ftsa, setFtsa] = useState(true);
  useEffect(() => { if (meta) { setIdle(meta.settings.idle_logout_minutes ?? '60'); setAlert(meta.settings.new_device_alert !== '0'); setMfa(meta.settings.mfa_required !== '0'); setFtsa(meta.settings.ftsa_guard !== '0'); } }, [meta]);
  async function save(patch: Record<string, string>) { await api.put('/api/settings', patch); qc.invalidateQueries({ queryKey: ['meta'] }); toast('Guardado'); }
  return (
    <Card>
      <CardHeader title="Políticas de la empresa" subtitle="Aplican a todo el equipo. Ayudan con GLBA / FTC Safeguards: proteger los datos de los clientes." />
      <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
        <Field label="Cerrar sesión tras inactividad" hint="Si nadie usa el CRM ese tiempo, pide entrar de nuevo. 0 = nunca (no recomendado).">
          <Select value={idle} onChange={(e) => { setIdle(e.target.value); save({ idle_logout_minutes: e.target.value }); }}>
            {[['15', '15 minutos'], ['30', '30 minutos'], ['60', '1 hora (recomendado)'], ['120', '2 horas'], ['240', '4 horas'], ['480', '8 horas'], ['0', 'Nunca']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </Field>
        <div>
          <p className="mb-1.5 text-sm font-medium text-stone-700">Aviso de nuevo dispositivo</p>
          <div className="flex items-center gap-3 text-sm text-stone-600"><Switch on={alert} onChange={(v) => { setAlert(v); save({ new_device_alert: v ? '1' : '0' }); }} />
            Avisar al usuario cuando su cuenta se abre en un navegador o equipo nuevo</div>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-stone-700">2FA obligatoria</p>
          <div className="flex items-center gap-3 text-sm text-stone-600"><Switch on={mfa} onChange={(v) => { setMfa(v); save({ mfa_required: v ? '1' : '0' }); }} />
            Administradores y Loan Officers deben usar verificación en 2 pasos (FTC Safeguards Rule)</div>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-stone-700">Horario legal de mensajes automáticos</p>
          <div className="flex items-center gap-3 text-sm text-stone-600"><Switch on={ftsa} onChange={(v) => { setFtsa(v); save({ ftsa_guard: v ? '1' : '0' }); }} />
            SMS y WhatsApp automáticos solo de 8 am a 8 pm, hora del cliente, y máximo 3 en 24 horas (ley de Florida FTSA). Lo que llegue fuera de horario se reprograma solo.</div>
        </div>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- licenses
type Lic = { id: number; user_id: number; user_name: string; kind: 'nmls' | 'state'; state: string | null; number: string | null; expires: string | null; notes: string | null; days?: number };
const daysTo = (d: string | null) => (d ? Math.round((new Date(d + 'T12:00:00').getTime() - new Date(new Date().toDateString()).getTime()) / 864e5) : null);
function ExpBadge({ expires }: { expires: string | null }) {
  const d = daysTo(expires);
  if (d == null) return <Badge>Sin fecha</Badge>;
  if (d < 0) return <Badge tone="red" dot>Vencida</Badge>;
  if (d <= 30) return <Badge tone="amber" dot>Vence en {d} días</Badge>;
  if (d <= 60) return <Badge tone="gold">Vence en {d} días</Badge>;
  return <Badge tone="green">Vigente</Badge>;
}

export function LicensesPanel() {
  const { user } = useSession();
  const admin = user!.role === 'admin';
  const meta = useMeta();
  const toast = useToast();
  const confirm = useConfirm();
  const { data, refetch } = useQuery<{ licenses: Lic[]; expiring: Lic[] }>({ queryKey: ['licenses'], queryFn: () => api.get('/api/licenses') });
  const blank = { user_id: String(user!.id), kind: 'state', state: '', number: '', expires: '', notes: '' };
  const [f, setF] = useState(blank);
  if (!data || !meta) return <PageLoader />;
  const people = admin ? meta.users.filter((u: any) => ['admin', 'lo'].includes(u.role)) : meta.users.filter((u: any) => u.id === user!.id);
  async function add() {
    try { await api.post('/api/licenses', { ...f, user_id: Number(f.user_id) }); setF({ ...blank, user_id: f.user_id }); refetch(); toast('Licencia guardada'); }
    catch (e: any) { toast(e.message, 'error'); }
  }
  const byUser = people.map((u: any) => ({ u, rows: data.licenses.filter((l) => l.user_id === u.id) }));
  const company = String(meta.settings.licensed_states || 'FL');
  return (
    <div className="space-y-6">
      {data.expiring.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/60 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-900"><ShieldAlert className="size-4" />Licencias por vencer o vencidas</p>
          <ul className="mt-2 space-y-1 text-sm text-amber-900">
            {data.expiring.map((l) => <li key={l.id}>{l.user_name}: {l.kind === 'nmls' ? 'NMLS' : `Licencia ${l.state}`}{l.number ? ` #${l.number}` : ''} — {l.days! < 0 ? `venció el ${l.expires}` : `vence el ${l.expires} (${l.days} días)`}</li>)}
          </ul>
        </Card>
      )}
      <Card>
        <CardHeader title="Licencias por Loan Officer" subtitle={`El CRM avisa si un préstamo está en un estado donde su Loan Officer no tiene licencia vigente, y 60, 30 y 7 días antes de cada vencimiento. Quien no tenga licencias registradas usa la lista de la empresa (${company}).`} />
        <div className="space-y-5 px-5 pb-5">
          {byUser.map(({ u, rows }: any) => (
            <div key={u.id}>
              <p className="mb-2 text-sm font-semibold text-ink-900">{u.name}{u.nmls ? <span className="font-normal text-stone-500"> · NMLS #{u.nmls}</span> : null}</p>
              {!rows.length ? <p className="text-sm text-stone-500">Sin licencias registradas: usa los estados de la empresa ({company}).</p> : (
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-stone-500"><th className="py-1">Tipo</th><th>Estado</th><th>Número</th><th>Vence</th><th></th><th></th></tr></thead>
                  <tbody>{rows.map((l: Lic) => (
                    <tr key={l.id} className="border-t border-stone-100">
                      <td className="py-1.5">{l.kind === 'nmls' ? 'NMLS' : 'Estatal'}</td><td className="font-medium">{l.state || '—'}</td><td className="tabular">{l.number || '—'}</td>
                      <td>{l.expires ? fdate(l.expires) : '—'}</td><td><ExpBadge expires={l.expires} /></td>
                      <td className="text-right"><button type="button" className="text-stone-400 hover:text-red-600" title="Borrar"
                        onClick={async () => { if (await confirm({ title: 'Borrar esta licencia', danger: true, confirm: 'Borrar' })) { await api.del(`/api/licenses/${l.id}`); refetch(); } }}><Trash2 className="size-4" /></button></td>
                    </tr>
                  ))}</tbody>
                </table>
              )}
            </div>
          ))}
        </div>
        <div className="border-t border-stone-100 p-5">
          <p className="mb-3 text-sm font-semibold text-stone-700">Agregar licencia</p>
          <div className="grid gap-3 md:grid-cols-6 md:items-end">
            <Field label="Persona" className="md:col-span-2"><Select value={f.user_id} onChange={(e) => setF({ ...f, user_id: e.target.value })} disabled={!admin}>
              {people.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
            <Field label="Tipo"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="state">Licencia estatal</option><option value="nmls">NMLS</option></Select></Field>
            <Field label="Estado"><Input value={f.state} maxLength={2} placeholder="FL" disabled={f.kind === 'nmls'} onChange={(e) => setF({ ...f, state: e.target.value.toUpperCase() })} /></Field>
            <Field label="Número"><Input value={f.number} onChange={(e) => setF({ ...f, number: e.target.value })} /></Field>
            <Field label="Vence"><Input type="date" value={f.expires} onChange={(e) => setF({ ...f, expires: e.target.value })} /></Field>
          </div>
          <div className="mt-3 text-right"><Button variant="primary" onClick={add} disabled={f.kind === 'state' && f.state.length !== 2}>Guardar licencia</Button></div>
        </div>
      </Card>
    </div>
  );
}

/** Loan page banner when the property state is outside the Loan Officer's active licenses. */
export function LicenseBanner({ loanId }: { loanId: number }) {
  const { data } = useQuery<any>({ queryKey: ['license-check', loanId], queryFn: () => api.get(`/api/loans/${loanId}/license-check`) });
  if (!data || data.ok) return null;
  return (
    <div className="mb-4 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
      <ShieldAlert className="mt-0.5 size-4 shrink-0" />
      <div><b>Propiedad en {data.state}: {data.lo_name || 'el Loan Officer'} no tiene licencia {data.expired ? 'vigente (está vencida)' : ''} en ese estado.</b> Licencias vigentes: {data.states.join(', ') || 'ninguna'}.
        {' '}Refiere el préstamo o confirma con compliance antes de avanzar. <Link to="/settings/licenses" className="font-medium underline">Ver licencias</Link></div>
    </div>
  );
}

// ---------------------------------------------------------------- system status
type Check = { group: string; key: string; label: string; state: 'ok' | 'warn' | 'error' | 'off'; detail: string; fix: string | null };
const ICON = { ok: <CheckCircle2 className="size-4 text-teal-600" />, warn: <AlertTriangle className="size-4 text-amber-600" />, error: <XCircle className="size-4 text-red-600" />, off: <CircleSlash className="size-4 text-stone-400" /> };
const LABEL = { ok: 'Funcionando', warn: 'Revisar', error: 'Falla', off: 'No configurado' };

export function SystemStatus() {
  const { data, refetch, isFetching } = useQuery<{ checks: Check[]; summary: Record<string, number>; worst: string; health_url: string; at: string }>({
    queryKey: ['system-status'], queryFn: () => api.get('/api/system/status'), refetchInterval: 60e3 });
  const toast = useToast();
  if (!data) return <PageLoader />;
  const groups = Array.from(new Set(data.checks.map((c) => c.group)));
  const head = data.worst === 'error' ? ['bg-red-50 text-red-800 border-red-200', 'Hay fallas que atender'] : data.worst === 'warn' ? ['bg-amber-50 text-amber-900 border-amber-200', 'Funcionando, con puntos por revisar'] : ['bg-teal-50 text-teal-900 border-teal-200', 'Todo funcionando'];
  return (
    <div className="space-y-6">
      <Card className={`flex flex-wrap items-center gap-4 border p-4 ${head[0]}`}>
        <div className="flex-1"><p className="font-semibold">{head[1]}</p>
          <p className="text-sm opacity-80">{data.summary.ok} bien · {data.summary.warn} por revisar · {data.summary.error} fallas · {data.summary.off} sin configurar · revisado {fdatetime(data.at)}</p></div>
        <Button size="sm" icon={<RefreshCw className={`size-4 ${isFetching ? 'animate-spin' : ''}`} />} onClick={() => refetch()}>Revisar ahora</Button>
      </Card>
      {groups.map((g) => (
        <Card key={g}>
          <CardHeader title={g} />
          <ul className="divide-y divide-stone-100 border-t border-stone-100">
            {data.checks.filter((c) => c.group === g).map((c) => (
              <li key={c.key} className="flex gap-3 px-5 py-3 text-sm">
                <span className="mt-0.5">{ICON[c.state]}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{c.label}</span><span className="text-xs text-stone-500">{LABEL[c.state]}</span></div>
                  <div className="text-stone-600">{c.detail}</div>
                  {c.state !== 'ok' && c.fix && <div className="mt-1 text-xs text-stone-500">Cómo arreglarlo: {c.fix}</div>}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ))}
      <Card>
        <CardHeader title="Aviso si el CRM se cae" subtitle="Este panel solo se ve si el CRM está encendido. Para enterarte si se cae, usa un monitor externo gratuito." />
        <div className="space-y-2 px-5 pb-5 text-sm text-stone-700">
          <p>1. Crea una cuenta gratis en un servicio de monitoreo (por ejemplo UptimeRobot o Better Stack).</p>
          <p>2. Agrega un monitor HTTP(S) cada 5 minutos a esta dirección:</p>
          <div className="flex items-center gap-2"><code className="flex-1 truncate rounded bg-stone-100 px-2 py-1 text-xs">{data.health_url}</code>
            <Button size="sm" onClick={() => { navigator.clipboard.writeText(data.health_url); toast('Copiado'); }}>Copiar</Button></div>
          <p>3. Pon tu email y celular para alertas. Si el CRM no responde, te avisa en minutos.</p>
        </div>
      </Card>
      {!groups.length && <Empty title="Sin datos" />}
    </div>
  );
}

// ---------------------------------------------------------------- calendar sync (Google / Outlook)
type CalLink = { id: number; provider: string; email: string | null; last_sync_at: string | null; error: string | null };
type CalData = { providers: Record<string, { label: string; configured: boolean; redirect: string }>; links: CalLink[] };
export function CalendarSync() {
  const { user } = useSession();
  const toast = useToast();
  const { data, refetch } = useQuery<CalData>({ queryKey: ['cal-links'], queryFn: () => api.get('/api/calendar/links') });
  const [busy, setBusy] = useState(false);
  const [msg] = useState(() => { const p = new URLSearchParams(location.search); return { ok: p.get('ok'), error: p.get('error') }; });
  useEffect(() => { if (msg.ok || msg.error) history.replaceState(null, '', location.pathname); }, [msg]);
  if (!data) return <PageLoader />;
  async function sync() {
    setBusy(true);
    try { const r = await api.post('/api/calendar/sync'); const bad = r.results.filter((x: any) => !x.ok); bad.length ? toast(bad[0].error, 'error') : toast('Calendario sincronizado'); refetch(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const none = !Object.values(data.providers).some((p) => p.configured);
  return (
    <div className="space-y-6">
      {msg.ok && <p className="rounded-lg bg-teal-50 px-4 py-3 text-sm text-teal-800">✅ {data.providers[msg.ok]?.label} conectado. Tus citas del CRM ya se están copiando.</p>}
      {msg.error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{msg.error}</p>}
      <Card>
        <CardHeader title="Sincronizar tu calendario" subtitle="Las citas que creas en el CRM aparecen en tu Google Calendar u Outlook (y se mueven o cancelan solas). Tus compromisos personales aparecen en Agenda como “Ocupado”, para no agendar encima. Se actualiza cada 10 minutos." />
        <ul className="divide-y divide-stone-100 border-t border-stone-100">
          {Object.entries(data.providers).map(([key, p]) => {
            const link = data.links.find((l) => l.provider === key);
            return (
              <li key={key} className="flex flex-wrap items-center gap-3 px-5 py-4 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{p.label}</div>
                  <div className="text-xs text-stone-500">{!p.configured ? 'El administrador debe activarlo (ver abajo).' : link ? `Conectado${link.email ? ` como ${link.email}` : ''} · última sincronización ${link.last_sync_at ? relTime(link.last_sync_at) : 'pendiente'}` : 'No conectado'}</div>
                  {link?.error && <div className="mt-1 text-xs text-red-600">Error: {link.error}. Si sigue, desconecta y vuelve a conectar.</div>}
                </div>
                {p.configured && (link
                  ? <><Button size="sm" disabled={busy} icon={<RefreshCw className={`size-4 ${busy ? 'animate-spin' : ''}`} />} onClick={sync}>Sincronizar ahora</Button>
                    <Button size="sm" variant="subtle" onClick={async () => { await api.del(`/api/calendar/links/${key}`); refetch(); toast('Desconectado'); }}>Desconectar</Button></>
                  : <a href={`/api/calendar/connect/${key}`}><Button size="sm" variant="primary">Conectar</Button></a>)}
              </li>
            );
          })}
        </ul>
      </Card>
      {user!.role === 'admin' && (
        <Card>
          <CardHeader title="Activación (solo administrador, una vez)" subtitle={none ? 'Ninguno está activo todavía.' : 'Para activar el que falta:'} />
          <div className="space-y-3 px-5 pb-5 text-sm text-stone-700">
            <p><b>Google:</b> en Google Cloud Console crea un proyecto, activa “Google Calendar API”, configura la pantalla de consentimiento y crea un “ID de cliente OAuth” tipo <i>Aplicación web</i> con este URI de redirección:</p>
            <code className="block truncate rounded bg-stone-100 px-2 py-1 text-xs">{data.providers.google.redirect}</code>
            <p>Luego en Easypanel → Entorno agrega <b>GOOGLE_CLIENT_ID</b> y <b>GOOGLE_CLIENT_SECRET</b> e Implementar.</p>
            <p><b>Outlook / Microsoft 365:</b> en portal.azure.com → App registrations → New registration (cuentas de cualquier organización y personales), con este URI de redirección (Web):</p>
            <code className="block truncate rounded bg-stone-100 px-2 py-1 text-xs">{data.providers.microsoft.redirect}</code>
            <p>En “Certificates &amp; secrets” crea un secreto. En Entorno agrega <b>MS_CLIENT_ID</b> y <b>MS_CLIENT_SECRET</b> e Implementar.</p>
            <p className="text-xs text-stone-500">Los secretos van solo en Entorno, nunca en un chat ni en una captura.</p>
          </div>
        </Card>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- stage update pack
export function StagePackCard() {
  const toast = useToast();
  const qc = useQueryClient();
  const { data, refetch } = useQuery<{ missing: { stage: string; stage_name: string; template_name: string; to: string }[]; total: number }>({ queryKey: ['stage-pack'], queryFn: () => api.get('/api/automations/stage-pack') });
  if (!data || !data.missing.length) return null;
  const TO: Record<string, string> = { borrower: 'cliente', realtor: 'Realtor', both: 'cliente y Realtor' };
  return (
    <Card className="mb-6 border-gold-200 bg-gold-50/60 p-4">
      <p className="font-semibold text-ink-900">Paquete de actualizaciones por etapa</p>
      <p className="mt-1 text-sm text-stone-600">Un mensaje corto al cliente y al Realtor en cada etapa importante, para que nadie tenga que preguntar “¿cómo va?”. Sin tasas ni pagos (Reg Z). Faltan {data.missing.length} de {data.total}:</p>
      <ul className="mt-2 grid gap-1 text-sm text-stone-700 sm:grid-cols-2">{data.missing.map((m) => <li key={m.stage + m.template_name + m.to}>• {m.stage_name} → {m.template_name} ({TO[m.to]})</li>)}</ul>
      <div className="mt-3 text-right"><Button variant="primary" onClick={async () => {
        const r = await api.post('/api/automations/stage-pack'); toast(`${r.added} actualizaciones agregadas. Puedes editar cada texto en Plantillas.`); refetch(); qc.invalidateQueries({ queryKey: ['automations'] }); qc.invalidateQueries({ queryKey: ['templates'] });
      }}>Agregar las que faltan</Button></div>
    </Card>
  );
}

// ---------------------------------------------------------------- trash and data retention
type TrashRow = { id: number; loan_id: number; name: string; deleted_by: string; deleted_at: string; number?: string; first_name?: string; last_name?: string };
export function DataCare() {
  const { user } = useSession();
  const admin = user?.role === 'admin';
  const toast = useToast();
  const qc = useQueryClient();
  const { data: trash, isLoading } = useQuery<TrashRow[]>({ queryKey: ['trash'], queryFn: () => api.get('/api/trash') });
  const { data: ret } = useQuery<{ lead_months: number; closed_years: number; count: number; sample: { id: number; first_name: string; last_name: string; last_date: string; closed: number }[] }>({
    queryKey: ['retention'], queryFn: () => api.get('/api/retention'), enabled: admin,
  });
  const [word, setWord] = useState('');
  async function restore(t: TrashRow) {
    try { await api.post(`/api/trash/${t.id}/restore`); toast('Archivo restaurado'); qc.invalidateQueries({ queryKey: ['trash'] }); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function purge() {
    try { const r = await api.post('/api/retention/purge', { confirm: word }); setWord(''); toast(`${r.deleted} cliente(s) eliminados`); qc.invalidateQueries({ queryKey: ['retention'] }); } catch (e: any) { toast(e.message, 'error'); }
  }
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Papelera de documentos" subtitle="Los documentos borrados se guardan 30 días y luego se eliminan para siempre. Solo administradores y Loan Officers pueden borrar o restaurar." />
        <div className="px-5 pb-5">
          {isLoading ? <PageLoader /> : !trash?.length ? <Empty title="La papelera está vacía" /> : (
            <ul className="divide-y divide-stone-100 text-sm">
              {trash.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <Trash2 className="size-4 text-stone-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{t.name}</p>
                    <p className="text-xs text-stone-500">{t.number ? <Link className="hover:underline" to={`/loans/${t.loan_id}`}>{t.number} · {t.first_name} {t.last_name}</Link> : 'Préstamo eliminado'} · borrado por {t.deleted_by || '—'} {relTime(t.deleted_at)}</p>
                  </div>
                  {t.number && <Button size="sm" variant="ghost" icon={<RefreshCw className="size-4" />} onClick={() => restore(t)}>Restaurar</Button>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
      {admin && ret && (
        <Card>
          <CardHeader title="Retención de datos" subtitle={`FTC Safeguards Rule: no guardar datos de clientes más tiempo del necesario. Aquí aparecen clientes sin préstamos abiertos: leads o solicitudes sin cerrar con más de ${ret.lead_months} meses sin movimiento (ECOA pide guardarlos 25 meses) y préstamos cerrados hace más de ${ret.closed_years} años.`} />
          <div className="space-y-4 px-5 pb-5 text-sm">
            {!ret.count ? <p className="flex items-center gap-2 text-emerald-700"><CheckCircle2 className="size-4" />No hay clientes que hayan pasado el periodo de retención.</p> : (
              <>
                <p className="flex items-center gap-2 text-amber-700"><AlertTriangle className="size-4" />{ret.count} cliente(s) pasaron el periodo de retención.</p>
                <ul className="max-h-60 overflow-auto rounded-lg border border-stone-200 text-xs">
                  {ret.sample.map((r) => <li key={r.id} className="flex justify-between border-b border-stone-100 px-3 py-1.5 last:border-0"><span>{r.first_name} {r.last_name}</span><span className="text-stone-500">{r.closed ? 'Cerrado' : 'Lead / no cerró'} · último movimiento {fdate(r.last_date)}</span></li>)}
                </ul>
                <p className="text-stone-600">Antes de eliminar, confirma con tu compañía (Loan Factory) si alguno debe conservarse por una auditoría o un caso legal. Se borran el cliente, sus préstamos y sus documentos. Esta acción no se puede deshacer.</p>
                <div className="flex flex-wrap items-end gap-2">
                  <Field label="Escribe ELIMINAR para confirmar" className="w-56"><Input value={word} onChange={(e) => setWord(e.target.value)} /></Field>
                  <Button variant="danger" disabled={word !== 'ELIMINAR'} onClick={purge}>Eliminar {ret.count} cliente(s)</Button>
                </div>
              </>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
