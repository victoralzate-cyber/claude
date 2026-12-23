import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, Navigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { User, Shield, Building2, Users, MessageSquareText, Zap, Globe, ScrollText, Plus, Trash2, Copy, KeyRound, CheckCircle2, Sparkles, DatabaseBackup, Download, Bot, Reply, Landmark, Pencil, Home } from 'lucide-react';
import { api } from '../lib/api';
import { useMeta, useSession, stageName } from '../lib/session';
import { fdatetime, relTime } from '../lib/format';
import { Badge, Button, Card, CardHeader, Field, Input, Modal, PageLoader, Select, Switch, Textarea, copyText, useConfirm, useToast } from '../components/ui';
import { PageHeader } from '../components/bits';
import BrandSettings from './BrandSettings';
import TvreBotSettings from '../components/TvreBot';
import { DevicesCard, SecurityPolicyCard, LicensesPanel, SystemStatus, CalendarSync, StagePackCard } from '../components/Ops';
import { BadgeCheck, Activity, CalendarDays } from 'lucide-react';
import { useAi, AiInboxSettings } from '../components/ai';
import type { Automation, Template, User as U } from '../lib/types';

export default function Settings() {
  const { user } = useSession();
  const admin = user!.role === 'admin';
  const manager = ['admin', 'lo'].includes(user!.role);
  const staff = user!.role !== 'web';
  const nav = [
    { to: 'profile', label: 'Mi perfil', icon: User, show: true },
    { to: 'security', label: 'Seguridad', icon: Shield, show: true },
    { to: 'calendar', label: 'Calendario', icon: CalendarDays, show: staff },
    { to: 'marca', label: 'Marca', icon: Sparkles, show: admin },
    { to: 'company', label: 'Empresa', icon: Building2, show: admin },
    { to: 'licenses', label: 'Licencias', icon: BadgeCheck, show: manager },
    { to: 'users', label: 'Usuarios', icon: Users, show: admin },
    { to: 'templates', label: 'Plantillas', icon: MessageSquareText, show: staff },
    { to: 'automations', label: 'Automatizaciones', icon: Zap, show: staff },
    { to: 'autoreplies', label: 'Respuestas automáticas', icon: Reply, show: staff },
    { to: 'tvre-bot', label: 'Asistente WhatsApp', icon: Home, show: admin },
    { to: 'leadform', label: 'Formulario web', icon: Globe, show: staff },
    { to: 'lenders', label: 'Lenders', icon: Landmark, show: staff },
    { to: 'system', label: 'IA y respaldos', icon: DatabaseBackup, show: admin },
    { to: 'status', label: 'Estado del sistema', icon: Activity, show: admin },
    { to: 'audit', label: 'Auditoría', icon: ScrollText, show: admin },
  ].filter((n) => n.show);
  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader title="Ajustes" />
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {nav.map((n) => (
            <NavLink key={n.to} to={`/settings/${n.to}`} className={({ isActive }) => clsx('flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium', isActive ? 'bg-white text-ink-900 shadow-sm ring-1 ring-stone-200' : 'text-stone-600 hover:bg-stone-100')}>
              <n.icon className="size-4" />{n.label}
            </NavLink>
          ))}
        </nav>
        <div className="min-w-0">
          <Routes>
            <Route index element={<Navigate to="profile" replace />} />
            <Route path="profile" element={<Profile />} />
            <Route path="security" element={<Security />} />
            {staff && <Route path="calendar" element={<CalendarSync />} />}
            {admin && <Route path="marca" element={<BrandSettings />} />}
            {admin && <Route path="company" element={<Company />} />}
            {admin && <Route path="users" element={<UsersAdmin />} />}
            {manager && <Route path="licenses" element={<LicensesPanel />} />}
            {admin && <Route path="status" element={<SystemStatus />} />}
            {staff && <Route path="templates" element={<Templates canEdit={manager} />} />}
            {staff && <Route path="automations" element={<Automations canEdit={manager} />} />}
            {staff && <Route path="autoreplies" element={<AutoReplies canEdit={manager} />} />}
            {admin && <Route path="tvre-bot" element={<TvreBotSettings />} />}
            {staff && <Route path="leadform" element={<LeadForm />} />}
            {staff && <Route path="lenders" element={<Lenders canEdit={manager} />} />}
            {admin && <Route path="system" element={<SystemTab />} />}
            {admin && <Route path="audit" element={<Audit />} />}
            <Route path="*" element={<Navigate to="profile" replace />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}

function Profile() {
  const { user, setUser } = useSession();
  const toast = useToast();
  const [f, setF] = useState({ name: user!.name, phone: user!.phone || '', nmls: user!.nmls || '', title: user!.title || '' });
  async function save() { await api.patch('/api/me', f); const r = await api.get('/api/auth/me'); setUser(r.user); toast('Perfil actualizado'); }
  return (
    <Card><CardHeader title="Mi perfil" subtitle="Estos datos aparecen en el portal del cliente y en los mensajes" />
      <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
        <Field label="Nombre"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Título"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Loan Officer" /></Field>
        <Field label="Teléfono"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="NMLS #"><Input value={f.nmls} onChange={(e) => setF({ ...f, nmls: e.target.value })} /></Field>
        <Field label="Email" hint="Para cambiarlo, pídelo al administrador"><Input value={user!.email} disabled /></Field>
        <div className="flex items-end justify-end sm:col-span-2"><Button variant="primary" onClick={save}>Guardar</Button></div>
      </div>
    </Card>
  );
}

function Security() {
  const { user, setUser } = useSession();
  const toast = useToast();
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' });
  const [setup, setSetup] = useState<{ qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [disablePw, setDisablePw] = useState('');
  const { data: sessions, refetch } = useQuery<any[]>({ queryKey: ['sessions'], queryFn: () => api.get('/api/me/sessions') });
  const reloadMe = async () => setUser((await api.get('/api/auth/me')).user);
  async function changePw() {
    if (pw.new_password !== pw.confirm) return toast('Las contraseñas no coinciden', 'error');
    try { await api.patch('/api/me', { current_password: pw.current_password, new_password: pw.new_password }); setPw({ current_password: '', new_password: '', confirm: '' }); toast('Contraseña actualizada. Se cerraron tus otras sesiones.'); refetch(); } catch (e: any) { toast(e.message, 'error'); }
  }
  return (
    <div className="space-y-6">
      <Card><CardHeader title="Verificación en 2 pasos" subtitle="Requerida por la FTC Safeguards Rule para quien accede a datos de clientes" action={user!.totp_enabled ? <Badge tone="green"><CheckCircle2 className="size-3" />Activa</Badge> : <Badge tone="amber">Inactiva</Badge>} />
        <div className="px-5 pb-5">
          {user!.totp_enabled ? (
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Contraseña para desactivar" className="w-64"><Input type="password" value={disablePw} onChange={(e) => setDisablePw(e.target.value)} /></Field>
              <Button variant="danger" onClick={async () => { try { await api.post('/api/me/2fa/disable', { password: disablePw }); setDisablePw(''); await reloadMe(); toast('2FA desactivada'); } catch (e: any) { toast(e.message, 'error'); } }}>Desactivar</Button>
            </div>
          ) : !setup ? (
            <Button variant="primary" icon={<KeyRound className="size-4" />} onClick={async () => setSetup(await api.post('/api/me/2fa/setup'))}>Activar 2FA</Button>
          ) : (
            <div className="flex flex-wrap gap-6">
              <img src={setup.qr} alt="Código QR para tu app autenticadora" className="size-44 rounded-lg border border-stone-200" />
              <div className="min-w-0 flex-1 space-y-3 text-sm">
                <p>1. Abre Google Authenticator, Microsoft Authenticator o 1Password y escanea el código.</p>
                <p className="text-stone-500">¿No puedes escanear? Escribe esta clave: <code className="rounded bg-stone-100 px-1.5 py-0.5 break-all">{setup.secret}</code></p>
                <p>2. Escribe el código de 6 dígitos que aparece:</p>
                <div className="flex gap-2"><Input className="w-40 text-center tracking-[0.3em]" maxLength={6} inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
                  <Button variant="primary" onClick={async () => { try { await api.post('/api/me/2fa/enable', { code }); setSetup(null); setCode(''); await reloadMe(); toast('2FA activada ✓'); } catch (e: any) { toast(e.message, 'error'); } }}>Confirmar</Button></div>
              </div>
            </div>
          )}
        </div>
      </Card>
      <Card><CardHeader title="Cambiar contraseña" subtitle="Mínimo 10 caracteres con letras y números" />
        <div className="grid gap-4 px-5 pb-5 sm:grid-cols-3">
          <Field label="Actual"><Input type="password" autoComplete="current-password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} /></Field>
          <Field label="Nueva"><Input type="password" autoComplete="new-password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} /></Field>
          <Field label="Confirmar"><Input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
          <div className="text-right sm:col-span-3"><Button variant="primary" onClick={changePw}>Actualizar contraseña</Button></div>
        </div>
      </Card>
      <Card><CardHeader title="Sesiones activas" action={<Button size="sm" onClick={async () => { await api.post('/api/me/sessions/revoke-others'); refetch(); toast('Otras sesiones cerradas'); }}>Cerrar las demás</Button>} />
        <ul className="divide-y divide-stone-100 border-t border-stone-100">
          {sessions?.map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-5 py-3 text-sm">
              <div className="min-w-0 flex-1"><div className="truncate font-medium">{s.user_agent?.match(/(Chrome|Firefox|Safari|Edg)[^ ]*/)?.[0] || 'Navegador'} · {s.ip}</div><div className="text-xs text-stone-500">Inició {relTime(s.created_at)}</div></div>
              {s.current && <Badge tone="green">Esta sesión</Badge>}
            </li>
          ))}
        </ul>
      </Card>
      <DevicesCard />
      {user!.role === 'admin' && <SecurityPolicyCard />}
    </div>
  );
}

function Company() {
  const meta = useMeta();
  const qc = useQueryClient();
  const toast = useToast();
  const [f, setF] = useState<Record<string, string>>({});
  useEffect(() => { if (meta) setF(meta.settings); }, [meta]);
  const s = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  async function save() { await api.put('/api/settings', f); qc.invalidateQueries({ queryKey: ['meta'] }); toast('Configuración guardada'); }
  if (!meta) return <PageLoader />;
  return (
    <div className="space-y-6">
      <DemoData />
      <Card><CardHeader title="Empresa" subtitle="Aparece en el portal del cliente, portal de aliados y formulario web" />
        <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
          <Field label="Nombre comercial"><Input value={f.company_name ?? ''} onChange={s('company_name')} /></Field>
          <Field label="Slogan"><Input value={f.company_tagline ?? ''} onChange={s('company_tagline')} /></Field>
          <Field label="Teléfono"><Input value={f.company_phone ?? ''} onChange={s('company_phone')} /></Field>
          <Field label="Email"><Input value={f.company_email ?? ''} onChange={s('company_email')} /></Field>
          <Field label="NMLS de la empresa"><Input value={f.company_nmls ?? ''} onChange={s('company_nmls')} /></Field>
          <Field label="Sitio web"><Input value={f.company_website ?? ''} onChange={s('company_website')} /></Field>
          <Field label="Dirección" className="sm:col-span-2"><Input value={f.company_address ?? ''} onChange={s('company_address')} /></Field>
          <Field label="Estados con licencia" className="sm:col-span-2" hint="Separados por coma (ej. GA, FL, NC, TN). Si un préstamo tiene la propiedad en otro estado, sale una alarma roja."><Input value={f.licensed_states ?? 'GA,FL,NC,TN'} onChange={(e) => setF({ ...f, licensed_states: e.target.value.toUpperCase() })} /></Field>
          <Field label="Aviso legal (disclaimer)" className="sm:col-span-2" hint="Revísalo con compliance de tu compañía. Incluye NMLS y Equal Housing Opportunity."><Textarea rows={3} value={f.disclaimer ?? ''} onChange={s('disclaimer')} /></Field>
        </div>
      </Card>
      <Card><CardHeader title="Metas mensuales" subtitle="Se muestran en el Dashboard con tu avance del mes" />
        <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
          <Field label="Meta de volumen fondeado al mes (USD)"><Input type="number" min={0} value={f.goal_monthly_volume ?? ''} onChange={s('goal_monthly_volume')} placeholder="Ej. 2000000" /></Field>
          <Field label="Meta de préstamos cerrados al mes"><Input type="number" min={0} value={f.goal_monthly_units ?? ''} onChange={s('goal_monthly_units')} placeholder="Ej. 6" /></Field>
        </div>
      </Card>
      <Card><CardHeader title="Alertas" />
        <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
          <Field label="Días sin avanzar para alerta de estancado"><Input type="number" value={f.stale_days ?? ''} onChange={s('stale_days')} /></Field>
          <Field label="Avisar cuando el rate lock venza en (días)"><Input type="number" value={f.lock_warning_days ?? ''} onChange={s('lock_warning_days')} /></Field>
        </div>
      </Card>
      <Reminders f={f} setF={setF} />
      <SocialMeta f={f} setF={setF} />
      <Card><CardHeader title="Canales de envío" subtitle="Se configuran en el servidor (archivo .env)" />
        <div className="flex flex-wrap gap-3 px-5 pb-5 text-sm">
          <Badge tone={meta.channels.email ? 'green' : 'gray'}>Email (SMTP): {meta.channels.email ? 'configurado' : 'no configurado'}</Badge>
          <Badge tone={meta.channels.sms ? 'green' : 'gray'}>SMS (Twilio): {meta.channels.sms ? 'configurado' : 'no configurado'}</Badge>
          <Badge tone={meta.channels.whatsapp ? 'green' : 'gray'}>WhatsApp automático: {meta.channels.whatsapp ? 'configurado' : 'no configurado'}</Badge>
          <Badge tone="green">WhatsApp manual: click-to-chat</Badge>
        </div>
      </Card>
      <div className="text-right"><Button variant="primary" onClick={save}>Guardar cambios</Button></div>
    </div>
  );
}

function DemoData() {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const { data, refetch } = useQuery({ queryKey: ['demo'], queryFn: () => api.get<{ loaded: boolean }>('/api/demo') });
  async function run(load: boolean) {
    const ok = await confirm(load
      ? { title: 'Cargar 10 ejemplos', text: 'Se crearán 10 clientes de ejemplo en todas las etapas, con documentos, conversaciones, firmas y 4 aliados. Los datos son ficticios y no se envía ningún mensaje real. Tú quedas como Loan Officer.', confirm: 'Cargar ejemplos' }
      : { title: 'Borrar ejemplos', text: 'Se eliminarán solo los 10 clientes de ejemplo, sus préstamos, documentos, mensajes, firmas y los 4 aliados de ejemplo. Tus clientes reales no se tocan.', confirm: 'Borrar ejemplos', danger: true });
    if (!ok) return;
    setBusy(true);
    try {
      if (load) { await api.post('/api/demo', {}); toast('10 ejemplos cargados'); } else { await api.del('/api/demo'); toast('Ejemplos eliminados'); }
      await refetch(); qc.invalidateQueries();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Card><CardHeader title="Ejemplos de demostración" subtitle="10 casos completos para mostrar el CRM: lead de Instagram, FHA, VA, DSCR, ITIN, Fix & Flip, refinanciamiento y más" />
      <div className="flex flex-wrap items-center gap-3 px-5 pb-5">
        <Badge tone={data?.loaded ? 'green' : 'gray'}>{data?.loaded ? 'Ejemplos cargados' : 'Sin ejemplos'}</Badge>
        {!data?.loaded && <Button variant="primary" disabled={busy} onClick={() => run(true)}><Sparkles className="size-4" />Cargar 10 ejemplos</Button>}
        {data?.loaded && <Button variant="danger" disabled={busy} onClick={() => run(false)}><Trash2 className="size-4" />Borrar ejemplos</Button>}
        <span className="text-xs text-stone-500">Bórralos antes de trabajar con clientes reales.</span>
      </div>
    </Card>
  );
}

function Reminders({ f, setF }: { f: Record<string, string>; setF: (v: Record<string, string>) => void }) {
  const meta = useMeta()!;
  const toast = useToast();
  const [plan, setPlan] = useState<any[] | null>(null);
  const [busy, setBusy] = useState(false);
  const chans = (f.reminder_channels || '').split(',').filter(Boolean);
  const toggle = (c: string) => setF({ ...f, reminder_channels: (chans.includes(c) ? chans.filter((x) => x !== c) : [...chans, c]).join(',') });
  const on = f.reminders_enabled === '1';
  async function run(dryRun: boolean) {
    setBusy(true);
    try {
      const r = await api.post('/api/reminders/run', { dryRun });
      setPlan(r.plan || []);
      toast(dryRun ? `Vista previa: ${(r.plan || []).length} recordatorios` : `Enviados: ${(r.sent || []).filter((x: any) => x.status !== "failed").length} mensajes`);
      if (!dryRun) setPlan(null);
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const avail: Record<string, boolean> = { email: !!meta.channels.email, sms: !!meta.channels.sms, whatsapp: !!meta.channels.whatsapp };
  return (
    <Card><CardHeader title="Recordatorios automáticos" subtitle="Documentos pendientes y fecha de cierre. Se envían una vez al día al cliente." action={
      <button type="button" onClick={() => setF({ ...f, reminders_enabled: on ? '0' : '1' })} className={clsx('relative h-6 w-11 rounded-full transition', on ? 'bg-gold-600' : 'bg-stone-300')} aria-pressed={on} aria-label="Activar recordatorios">
        <span className={clsx('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', on ? 'left-[22px]' : 'left-0.5')} />
      </button>} />
      <div className="space-y-4 px-5 pb-5">
        <div className="flex flex-wrap gap-2">
          {['email', 'sms', 'whatsapp'].map((c) => (
            <label key={c} className={clsx('flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm ring-1', chans.includes(c) ? 'bg-gold-50 ring-gold-500' : 'ring-stone-200')}>
              <input type="checkbox" checked={chans.includes(c)} onChange={() => toggle(c)} className="accent-gold-600" />
              {c === 'email' ? 'Email' : c === 'sms' ? 'SMS' : 'WhatsApp'}
              {!avail[c] && <span className="text-xs text-amber-600">(falta configurar)</span>}
            </label>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Docs pendientes: cada (días)"><Input type="number" min={1} value={f.reminder_docs_days ?? ''} onChange={(e) => setF({ ...f, reminder_docs_days: e.target.value })} /></Field>
          <Field label="Avisar cierre (días antes)"><Input type="number" min={1} value={f.reminder_closing_days ?? ''} onChange={(e) => setF({ ...f, reminder_closing_days: e.target.value })} /></Field>
          <Field label="Hora de envío"><Select value={f.reminder_hour ?? '10'} onChange={(e) => setF({ ...f, reminder_hour: e.target.value })}>{Array.from({ length: 13 }, (_, i) => i + 8).map((h) => <option key={h} value={h}>{h > 12 ? `${h - 12}:00 pm` : `${h}:00 ${h === 12 ? 'pm' : 'am'}`}</option>)}</Select></Field>
          <Field label="Zona horaria"><Select value={f.reminder_tz ?? 'America/New_York'} onChange={(e) => setF({ ...f, reminder_tz: e.target.value })}>{[['America/New_York', 'Este (Miami, NY)'], ['America/Chicago', 'Centro (Houston)'], ['America/Denver', 'Montaña'], ['America/Phoenix', 'Arizona'], ['America/Los_Angeles', 'Pacífico (LA)'], ['America/Puerto_Rico', 'Puerto Rico']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
        </div>
        <p className="text-xs text-stone-500">El aviso de cierre incluye alerta de fraude de wire. Recuerda pulsar "Guardar cambios" abajo.{meta.settings.reminders_last_run ? ` Última ejecución: ${fdatetime(meta.settings.reminders_last_run)}.` : ''}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" loading={busy} onClick={() => run(true)}>Vista previa</Button>
          <Button size="sm" variant="gold" loading={busy} onClick={() => run(false)}>Enviar ahora</Button>
        </div>
        {plan && (plan.length ? (
          <ul className="max-h-60 divide-y divide-stone-100 overflow-auto rounded-lg ring-1 ring-stone-200 text-sm">
            {plan.map((p: any, i: number) => <li key={i} className="flex justify-between gap-3 px-3 py-2"><span><b>{p.name}</b> · {p.kind === 'closing' ? 'Cierre próximo' : 'Documentos pendientes'}</span><span className="text-stone-500">{(p.channels || []).join(', ')}</span></li>)}
          </ul>) : <p className="text-sm text-stone-500">No hay recordatorios para enviar hoy.</p>)}
      </div>
    </Card>
  );
}

function SocialMeta({ f, setF }: { f: Record<string, string>; setF: (v: Record<string, string>) => void }) {
  const meta = useMeta()!;
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Record<string, string> | null>(null);
  const so = meta.social;
  const on = f.social_autolead !== '0';
  const row = (label: string, ok?: boolean, hint?: string) => (
    <div className="flex items-center justify-between gap-3 py-2 text-sm"><span>{label}{hint && <span className="block text-xs text-stone-500">{hint}</span>}</span>
      <Badge tone={ok ? 'green' : 'gray'}>{ok ? 'Conectado' : 'Por configurar'}</Badge></div>
  );
  async function test() {
    setBusy(true);
    try { setRes(await api.post('/api/meta/test', {})); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Card><CardHeader title="Redes sociales (Meta)" subtitle="Messenger, Instagram, WhatsApp Business y Lead Ads llegan a Conversaciones y al Pipeline" />
      <div className="space-y-4 px-5 pb-5">
        <div className="divide-y divide-stone-100 rounded-lg px-3 ring-1 ring-stone-200">
          {row('Facebook Messenger', so?.messenger)}
          {row('Instagram (mensajes directos)', so?.instagram)}
          {row('WhatsApp Business (Cloud API de Meta)', so?.whatsappCloud, 'Alternativa a Twilio. Si están los dos, se usa Meta.')}
          {row('Facebook / Instagram Lead Ads', so?.leadAds, 'Cada formulario de anuncio crea un lead en el Pipeline')}
        </div>
        <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" className="size-4 accent-gold-600" checked={on} onChange={() => setF({ ...f, social_autolead: on ? '0' : '1' })} />Crear un lead automáticamente cuando alguien nuevo escribe por redes o WhatsApp</label>
        <div>
          <div className="mb-1 text-xs font-semibold tracking-wide text-stone-400 uppercase">URL del webhook (Callback URL en Meta)</div>
          <div className="flex gap-2"><code className="flex-1 rounded-lg bg-stone-50 px-3 py-2 text-xs break-all ring-1 ring-stone-200">{so?.webhook}</code><Button size="sm" icon={<Copy className="size-4" />} onClick={() => copyText(so?.webhook || '', toast)}>Copiar</Button></div>
        </div>
        <details className="rounded-lg bg-stone-50 p-3 text-sm">
          <summary className="cursor-pointer font-semibold">Pasos para conectar (una sola vez)</summary>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-stone-600">
            <li>Conecta tu Instagram profesional a tu página de Facebook y verifica tu negocio en Meta Business.</li>
            <li>En developers.facebook.com crea una app tipo <b>Business</b> y agrega los productos <b>Messenger</b>, <b>Instagram</b>, <b>WhatsApp</b> y <b>Webhooks</b>.</li>
            <li>En Webhooks pega la URL de arriba y un <b>Verify Token</b> que tú inventes. Suscribe: Page → <i>messages</i> y <i>leadgen</i>; Instagram → <i>messages</i>; WhatsApp → <i>messages</i>.</li>
            <li>En Easypanel → Entorno agrega: <code>META_APP_SECRET</code>, <code>META_VERIFY_TOKEN</code>, <code>META_PAGE_TOKEN</code>, <code>META_PAGE_ID</code> y, para WhatsApp, <code>WHATSAPP_CLOUD_TOKEN</code> y <code>WHATSAPP_PHONE_ID</code>. Pulsa Implementar.</li>
            <li>Pide en App Review los permisos <i>pages_messaging</i>, <i>instagram_manage_messages</i>, <i>leads_retrieval</i> y <i>whatsapp_business_messaging</i> (y <i>Human Agent</i> para responder hasta 7 días).</li>
          </ol>
          <p className="mt-2 text-xs text-stone-500">Los tokens van solo en Entorno, nunca en el chat ni en un documento.</p>
        </details>
        <div className="flex items-center gap-3">
          <Button size="sm" loading={busy} onClick={test} disabled={!so?.messenger && !so?.whatsappCloud}>Probar conexión</Button>
          {res && <span className="text-sm">{[res.page && `✅ Página: ${res.page}`, res.pageError && `❌ ${res.pageError}`, res.whatsapp && `✅ WhatsApp: ${res.whatsapp}`, res.whatsappError && `❌ ${res.whatsappError}`].filter(Boolean).join(' · ') || 'Sin datos'}</span>}
        </div>
      </div>
    </Card>
  );
}

function UsersAdmin() {
  const meta = useMeta();
  const qc = useQueryClient();
  const toast = useToast();
  const { user } = useSession();
  const { data, refetch } = useQuery<U[]>({ queryKey: ['users'], queryFn: () => api.get('/api/users') });
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<any>({ role: 'lo' });
  const [err, setErr] = useState('');
  const [reset, setReset] = useState<{ u: U; pw: string } | null>(null);
  async function create() {
    setErr('');
    try { await api.post('/api/users', f); setOpen(false); setF({ role: 'lo' }); refetch(); qc.invalidateQueries({ queryKey: ['meta'] }); toast('Usuario creado'); } catch (e: any) { setErr(e.message); }
  }
  async function patch(u: U, body: any, msg: string) { try { await api.patch(`/api/users/${u.id}`, body); refetch(); qc.invalidateQueries({ queryKey: ['meta'] }); toast(msg); } catch (e: any) { toast(e.message, 'error'); } }
  return (
    <Card><CardHeader title="Usuarios del equipo" subtitle="Cada persona con su propio acceso. Nunca compartan contraseñas." action={<Button size="sm" variant="primary" icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>Invitar</Button>} />
      <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm">
        <thead className="border-y border-stone-200 bg-stone-50 text-left text-xs text-stone-500"><tr><th className="px-5 py-2 font-medium">Usuario</th><th className="px-3 py-2 font-medium">Rol</th><th className="px-3 py-2 font-medium">2FA</th><th className="px-3 py-2 font-medium">Último acceso</th><th className="px-5 py-2"></th></tr></thead>
        <tbody className="divide-y divide-stone-100">
          {data?.map((u) => (
            <tr key={u.id} className={clsx(!u.active && 'opacity-50')}>
              <td className="px-5 py-3"><div className="font-medium">{u.name}</div><div className="text-xs text-stone-500">{u.email}</div></td>
              <td className="px-3 py-3"><Select className="h-8 w-36 text-sm" value={u.role} disabled={u.id === user!.id} onChange={(e) => patch(u, { role: e.target.value }, 'Rol actualizado')}>{meta && Object.entries(meta.roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></td>
              <td className="px-3 py-3">{u.totp_enabled ? <Badge tone="green">Activa</Badge> : <Badge tone="amber">No</Badge>}</td>
              <td className="px-3 py-3 text-stone-500">{u.last_login_at ? relTime(u.last_login_at) : 'Nunca'}</td>
              <td className="px-5 py-3 text-right whitespace-nowrap">
                {u.id !== user!.id && <>
                  {u.totp_enabled && <Button size="sm" variant="ghost" onClick={() => patch(u, { reset_2fa: true }, '2FA reiniciada')}>Reiniciar 2FA</Button>}
                  <Button size="sm" variant="ghost" onClick={() => setReset({ u, pw: '' })}>Restablecer clave</Button>
                  <Button size="sm" variant={u.active ? 'danger' : 'secondary'} onClick={() => patch(u, { active: !u.active }, u.active ? 'Usuario desactivado' : 'Usuario activado')}>{u.active ? 'Desactivar' : 'Activar'}</Button>
                </>}
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <Modal open={open} onClose={() => setOpen(false)} title="Nuevo usuario" footer={<><Button onClick={() => setOpen(false)}>Cancelar</Button><Button variant="primary" onClick={create}>Crear</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nombre"><Input value={f.name ?? ''} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Email"><Input type="email" value={f.email ?? ''} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Rol"><Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{meta && Object.entries(meta.roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label="Contraseña temporal" hint="Pídele que la cambie y active 2FA al entrar"><Input type="text" value={f.password ?? ''} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        </div>
        <div className="mt-4 rounded-lg bg-stone-50 p-3 text-xs text-stone-600"><b>Permisos:</b> Administrador = todo. Loan Officer = préstamos, plantillas, automatizaciones, eliminar préstamos. Processor = préstamos, documentos y datos sensibles. Asistente = préstamos y tareas, sin datos sensibles ni eliminar.</div>
        {err && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      </Modal>
      <Modal open={!!reset} onClose={() => setReset(null)} title={`Restablecer clave · ${reset?.u.name ?? ''}`} size="sm"
        footer={<><Button onClick={() => setReset(null)}>Cancelar</Button><Button variant="primary" onClick={async () => { await patch(reset!.u, { password: reset!.pw }, 'Contraseña restablecida. Se cerraron sus sesiones.'); setReset(null); }}>Guardar</Button></>}>
        <Field label="Nueva contraseña temporal" hint="Mínimo 10 caracteres con letras y números. Compártela por un canal seguro."><Input value={reset?.pw ?? ''} onChange={(e) => setReset({ ...reset!, pw: e.target.value })} autoFocus /></Field>
      </Modal>
    </Card>
  );
}

const VARS = ['{nombre}', '{nombre_completo}', '{programa}', '{monto}', '{precio}', '{etapa}', '{direccion}', '{fecha_cierre}', '{realtor}', '{lo_nombre}', '{lo_telefono}', '{numero}', '{portal}', '{documentos_pendientes}', '{empresa}'];
function Templates({ canEdit }: { canEdit: boolean }) {
  const toast = useToast();
  const confirm = useConfirm();
  const { data, refetch } = useQuery<Template[]>({ queryKey: ['templates'], queryFn: () => api.get('/api/templates') });
  const [edit, setEdit] = useState<(Partial<Template> & { personal?: boolean }) | null>(null);
  async function save() {
    if (!edit) return;
    try {
      if (edit.id) await api.patch(`/api/templates/${edit.id}`, edit); else await api.post('/api/templates', edit);
      setEdit(null); refetch(); toast('Plantilla guardada');
    } catch (e: any) { toast(e.message, 'error'); }
  }
  const mine = (data || []).filter((t) => t.mine);
  const team = (data || []).filter((t) => !t.mine);
  const row = (t: Template) => (
    <li key={t.id} className="flex items-start gap-4 px-5 py-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 font-semibold">{t.name}{t.shortcut && <code className="rounded bg-gold-50 px-1.5 py-0.5 text-xs text-gold-800 ring-1 ring-gold-200">/{t.shortcut}</code>}{t.key && !t.key.startsWith('qr_') && <Badge tone="gold">automatización</Badge>}</div>
        <p className="mt-1 line-clamp-2 text-sm whitespace-pre-line text-stone-500">{t.body}</p>
      </div>
      {t.can_edit && <div className="flex gap-1"><Button size="sm" variant="ghost" onClick={() => setEdit(t)}>Editar</Button>{!t.key && <Button size="sm" variant="ghost" aria-label="Eliminar" onClick={async () => { if (await confirm({ title: 'Eliminar plantilla', text: t.name, danger: true, confirm: 'Eliminar' })) { await api.del(`/api/templates/${t.id}`); refetch(); } }}><Trash2 className="size-4" /></Button>}</div>}
    </li>
  );
  return (
    <div className="space-y-5">
      <Card><CardHeader title="Mis plantillas" subtitle="Solo tú las ves. Escribe / en cualquier conversación y el atajo para insertarla (ej. /saludo)." action={<Button size="sm" variant="primary" icon={<Plus className="size-4" />} onClick={() => setEdit({ name: '', subject: '', body: '', shortcut: '', personal: true })}>Nueva</Button>} />
        {mine.length ? <ul className="divide-y divide-stone-100 border-t border-stone-100">{mine.map(row)}</ul> : <p className="border-t border-stone-100 px-5 py-4 text-sm text-stone-500">Aún no tienes plantillas propias. Crea las que más usas: saludo, seguimiento, pedir documentos, felicitación de cierre…</p>}
      </Card>
      <Card><CardHeader title="Plantillas del equipo" subtitle="Las ve todo el equipo. Las que dicen “automatización” las usan los mensajes automáticos de Hipotecas." action={canEdit && <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setEdit({ name: '', subject: '', body: '', shortcut: '', personal: false })}>Nueva del equipo</Button>} />
        <ul className="divide-y divide-stone-100 border-t border-stone-100">{team.map(row)}</ul>
      </Card>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar plantilla' : edit?.personal ? 'Nueva plantilla personal' : 'Nueva plantilla del equipo'} size="lg" footer={<><Button onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}>
        {edit && <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
            <Field label="Nombre"><Input value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Saludo inicial" /></Field>
            <Field label="Atajo" hint="Escribe /atajo al chatear"><div className="flex items-center"><span className="mr-1 text-stone-400">/</span><Input value={edit.shortcut ?? ''} onChange={(e) => setEdit({ ...edit, shortcut: e.target.value.toLowerCase().replace(/[^a-z0-9ñ_-]/g, '') })} placeholder="saludo" /></div></Field>
          </div>
          <Field label="Asunto (solo email)"><Input value={edit.subject ?? ''} onChange={(e) => setEdit({ ...edit, subject: e.target.value })} /></Field>
          <Field label="Mensaje"><Textarea rows={8} value={edit.body ?? ''} onChange={(e) => setEdit({ ...edit, body: e.target.value })} /></Field>
          <div className="flex flex-wrap gap-1.5">{VARS.map((v) => <button key={v} type="button" onClick={() => setEdit({ ...edit, body: (edit.body ?? '') + v })} className="rounded-md bg-stone-100 px-2 py-1 font-mono text-xs hover:bg-gold-100">{v}</button>)}</div>
        </div>}
      </Modal>
    </div>
  );
}

const DAYS = [[1, 'Lun'], [2, 'Mar'], [3, 'Mié'], [4, 'Jue'], [5, 'Vie'], [6, 'Sáb'], [7, 'Dom']] as const;
const AR_CH = [['sms', 'SMS'], ['whatsapp', 'WhatsApp'], ['messenger', 'Messenger'], ['instagram', 'Instagram']] as const;
type AutoReply = { id: number; name: string; kind: 'keyword' | 'welcome' | 'away'; keywords?: string; channels: string; body: string; body_en?: string; cooldown_h: number; active: number };
function AutoReplies({ canEdit }: { canEdit: boolean }) {
  const toast = useToast(); const confirm = useConfirm();
  const { data, refetch } = useQuery<{ rules: AutoReply[]; kinds: Record<string, string>; hours: { days: string; start: number; end: number; tz: string }; open_now: boolean; sent_7d: number }>({ queryKey: ['auto-replies'], queryFn: () => api.get('/api/auto-replies') });
  const [edit, setEdit] = useState<Partial<AutoReply> | null>(null);
  const [hours, setHours] = useState<{ days: number[]; start: number; end: number } | null>(null);
  useEffect(() => { if (data && !hours) setHours({ days: data.hours.days.split(',').map(Number), start: data.hours.start, end: data.hours.end }); }, [data, hours]);
  if (!data || !hours) return <PageLoader />;
  const run = async (fn: () => Promise<any>, msg: string) => { try { await fn(); refetch(); toast(msg); } catch (e: any) { toast(e.message, 'error'); } };
  const KIND_HELP: Record<string, string> = { keyword: 'Responde cuando el mensaje contiene alguna de estas palabras.', welcome: 'Responde al primer mensaje que te escribe un número o perfil nuevo.', away: 'Responde cuando escriben fuera de tu horario de atención.' };
  return (
    <div className="space-y-5">
      <Card><CardHeader title="Respuestas automáticas" subtitle="Contestan solas cuando un cliente escribe por SMS, WhatsApp, Messenger o Instagram. Primero revisa palabras clave, luego bienvenida y luego fuera de horario: solo se envía una." />
        <div className="space-y-2 border-t border-stone-100 px-5 py-4 text-sm text-stone-600">
          <p>Ahora mismo estás <strong>{data.open_now ? 'en horario de atención' : 'fuera de horario'}</strong> · {data.sent_7d} respuesta(s) automática(s) en los últimos 7 días.</p>
          <p className="text-xs text-stone-500">Nunca responden a quien escribió STOP / BAJA, a emails ni al portal. Si tienes el asistente de IA activo en un canal, la IA contesta y estas reglas se apagan en ese canal. A la misma persona no se le repite la misma respuesta antes de las horas de espera.</p>
        </div>
        <ul className="divide-y divide-stone-100 border-t border-stone-100">
          {data.rules.map((r) => (
            <li key={r.id} className={clsx('flex items-start gap-3 px-5 py-4', !r.active && 'opacity-60')}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 font-semibold">{r.name}<Badge tone={r.kind === 'keyword' ? 'gold' : r.kind === 'away' ? 'dark' : 'green'}>{data.kinds[r.kind]}</Badge></div>
                {r.kind === 'keyword' && <div className="mt-0.5 text-xs text-stone-500">Palabras: {r.keywords}</div>}
                <p className="mt-1 line-clamp-2 text-sm whitespace-pre-line text-stone-500">{r.body}</p>
                <div className="mt-1 text-xs text-stone-400">{r.channels.split(',').map((c) => AR_CH.find((x) => x[0] === c)?.[1]).join(' · ')}</div>
              </div>
              {canEdit && <div className="flex shrink-0 items-center gap-1">
                <label className="flex items-center gap-1.5 text-xs text-stone-500"><input type="checkbox" className="size-4 accent-[#03002e]" checked={!!r.active} onChange={(e) => run(() => api.patch(`/api/auto-replies/${r.id}`, { active: e.target.checked }), e.target.checked ? 'Activada' : 'Apagada')} />Activa</label>
                <Button size="sm" variant="ghost" onClick={() => setEdit(r)}>Editar</Button>
              </div>}
            </li>))}
        </ul>
        {canEdit && <div className="border-t border-stone-100 px-5 py-3"><Button size="sm" variant="primary" icon={<Plus className="size-4" />} onClick={() => setEdit({ kind: 'keyword', channels: 'sms,whatsapp,messenger,instagram', cooldown_h: 12, active: 1, body: '' })}>Nueva respuesta</Button></div>}
      </Card>
      <Card><CardHeader title="Horario de atención" subtitle={`Zona horaria: ${data.hours.tz} (se cambia en Ajustes → Empresa)`} />
        <div className="space-y-3 border-t border-stone-100 px-5 py-4">
          <div className="flex flex-wrap gap-1.5">{DAYS.map(([n, l]) => <button key={n} type="button" disabled={!canEdit} onClick={() => setHours({ ...hours, days: hours.days.includes(n) ? hours.days.filter((d) => d !== n) : [...hours.days, n] })} className={clsx('rounded-full px-3 py-1.5 text-xs font-semibold ring-1', hours.days.includes(n) ? 'bg-ink-950 text-white ring-ink-950' : 'text-stone-500 ring-stone-300')}>{l}</button>)}</div>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Desde"><Select value={hours.start} disabled={!canEdit} onChange={(e) => setHours({ ...hours, start: Number(e.target.value) })}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{`${h}:00`}</option>)}</Select></Field>
            <Field label="Hasta"><Select value={hours.end} disabled={!canEdit} onChange={(e) => setHours({ ...hours, end: Number(e.target.value) })}>{Array.from({ length: 24 }, (_, h) => h + 1).map((h) => <option key={h} value={h}>{`${h}:00`}</option>)}</Select></Field>
            {canEdit && <Button variant="primary" onClick={() => run(() => api.put('/api/auto-replies/hours', { days: hours.days.join(','), start: hours.start, end: hours.end }), 'Horario guardado')}>Guardar horario</Button>}
          </div>
        </div>
      </Card>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar respuesta automática' : 'Nueva respuesta automática'} size="lg" footer={<>
        {edit?.id && <Button variant="ghost" className="mr-auto text-red-600" icon={<Trash2 className="size-4" />} onClick={async () => { if (await confirm({ title: '¿Borrar esta respuesta?', danger: true, confirm: 'Borrar' })) { await run(() => api.del(`/api/auto-replies/${edit.id}`), 'Borrada'); setEdit(null); } }}>Borrar</Button>}
        <Button onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" onClick={async () => { await run(() => (edit!.id ? api.patch(`/api/auto-replies/${edit!.id}`, edit) : api.post('/api/auto-replies', edit)), 'Guardada'); setEdit(null); }}>Guardar</Button></>}>
        {edit && <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nombre"><Input value={edit.name || ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Cuándo responde" hint={KIND_HELP[edit.kind || 'keyword']}><Select value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value as AutoReply['kind'] })}>{Object.entries(data.kinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          </div>
          {edit.kind === 'keyword' && <Field label="Palabras clave (separadas por coma)" hint="No importan mayúsculas ni acentos"><Input value={edit.keywords || ''} onChange={(e) => setEdit({ ...edit, keywords: e.target.value })} placeholder="tasa, tasas, rate" /></Field>}
          <div><div className="mb-1.5 text-sm font-medium text-stone-700">Canales</div><div className="flex flex-wrap gap-3">{AR_CH.map(([k, l]) => { const on = (edit.channels || '').split(',').includes(k); return <label key={k} className="flex items-center gap-1.5 text-sm"><input type="checkbox" className="size-4 accent-[#03002e]" checked={on} onChange={() => setEdit({ ...edit, channels: (on ? (edit.channels || '').split(',').filter((c) => c !== k) : [...(edit.channels || '').split(',').filter(Boolean), k]).join(',') })} />{l}</label>; })}</div></div>
          <Field label="Respuesta (español)"><Textarea rows={5} value={edit.body || ''} onChange={(e) => setEdit({ ...edit, body: e.target.value })} /></Field>
          <Field label="Respuesta en inglés (opcional)" hint="Se usa con clientes marcados en inglés"><Textarea rows={3} value={edit.body_en || ''} onChange={(e) => setEdit({ ...edit, body_en: e.target.value })} /></Field>
          <div className="flex flex-wrap gap-1.5">{['{nombre}', '{empresa}', '{aplicar}', '{calculadora}', '{agendar}', '{lo_nombre}', '{portal}'].map((v) => <button key={v} type="button" onClick={() => setEdit({ ...edit, body: (edit.body || '') + v })} className="rounded-md bg-stone-100 px-2 py-1 font-mono text-xs hover:bg-gold-100">{v}</button>)}</div>
          <p className="text-xs text-stone-500">Si quien escribe todavía no es cliente, {'{lo_nombre}'} usa el nombre de la empresa y {'{portal}'} manda el enlace para aplicar.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="No repetir a la misma persona antes de (horas)"><Input type="number" min={1} value={edit.cooldown_h ?? 12} onChange={(e) => setEdit({ ...edit, cooldown_h: Number(e.target.value) })} /></Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" className="size-4 accent-[#03002e]" checked={!!edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked ? 1 : 0 })} />Activa</label>
          </div>
        </div>}
      </Modal>
    </div>
  );
}

export function Automations({ canEdit }: { canEdit: boolean }) {
  const meta = useMeta();
  const { data, refetch } = useQuery<Automation[]>({ queryKey: ['automations'], queryFn: () => api.get('/api/automations') });
  const { data: templates } = useQuery<Template[]>({ queryKey: ['templates'], queryFn: () => api.get('/api/templates') });
  const [f, setF] = useState<any>(null);
  async function save() { await api.post('/api/automations', f); setF(null); refetch(); }
  if (!meta || !data) return <PageLoader />;
  return (
    <>{canEdit && <StagePackCard />}
    <Card><CardHeader title="Automatizaciones" subtitle={<>Lo que pasa automáticamente cuando un préstamo entra a cada etapa del pipeline de Hipotecas. Los demás pipelines se configuran en <a href="/pipelines/ajustes" className="font-semibold text-gold-700 underline">Pipelines → Crear y configurar</a>.</>} action={canEdit && <Button size="sm" variant="primary" icon={<Plus className="size-4" />} onClick={() => setF({ stage: 'lead', action: 'task', days: 0, recipient: 'borrower' })}>Nueva regla</Button>} />
      <div className="divide-y divide-stone-100 border-t border-stone-100">
        {meta.stages.map((s) => {
          const rules = data.filter((a) => a.stage === s.key);
          if (!rules.length) return null;
          return (
            <div key={s.key} className="px-5 py-4">
              <div className="mb-2 text-sm font-bold">Al entrar a “{s.name}”</div>
              <ul className="space-y-1.5">
                {rules.map((r) => (
                  <li key={r.id} className={clsx('flex items-center gap-3 rounded-lg bg-stone-50 px-3 py-2 text-sm', !r.active && 'opacity-50')}>
                    <Zap className="size-4 shrink-0 text-gold-600" />
                    <span className="flex-1">{r.action === 'task' ? <>Crear tarea: <b>{r.title}</b> {r.days ? `(vence en ${r.days} días)` : '(hoy)'}</> : <>Enviar email “<b>{templates?.find((t) => t.key === r.template)?.name ?? r.template}</b>” a {({ borrower: 'cliente', realtor: 'Realtor', both: 'cliente y Realtor' } as any)[r.recipient!]}</>}</span>
                    {canEdit && <>
                      <label className="flex items-center gap-1.5 text-xs text-stone-500"><input type="checkbox" className="accent-gold-500" checked={!!r.active} onChange={async () => { await api.patch(`/api/automations/${r.id}`, { active: r.active ? 0 : 1 }); refetch(); }} />Activa</label>
                      <button onClick={async () => { await api.del(`/api/automations/${r.id}`); refetch(); }} className="rounded p-1 text-stone-400 hover:text-red-600" aria-label="Eliminar"><Trash2 className="size-4" /></button>
                    </>}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <p className="border-t border-stone-100 px-5 py-3 text-xs text-stone-500">Los emails automáticos solo salen si el servidor tiene SMTP configurado y el contacto tiene email. Si no, quedan en el historial como “no enviado”.</p>
      <Modal open={!!f} onClose={() => setF(null)} title="Nueva automatización" footer={<><Button onClick={() => setF(null)}>Cancelar</Button><Button variant="primary" onClick={save}>Crear</Button></>}>
        {f && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Cuando entre a la etapa"><Select value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value })}>{meta.stages.filter((s) => !s.hidden).map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}</Select></Field>
          <Field label="Acción"><Select value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })}><option value="task">Crear tarea</option><option value="message">Enviar email con plantilla</option></Select></Field>
          {f.action === 'task' ? <>
            <Field label="Tarea" className="sm:col-span-2"><Input value={f.title ?? ''} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
            <Field label="Vence en (días)"><Input type="number" value={f.days} onChange={(e) => setF({ ...f, days: Number(e.target.value) })} /></Field>
          </> : <>
            <Field label="Plantilla"><Select value={f.template ?? ''} onChange={(e) => setF({ ...f, template: e.target.value })}><option value="">—</option>{templates?.filter((t) => t.key).map((t) => <option key={t.id} value={t.key}>{t.name}</option>)}</Select></Field>
            <Field label="Para"><Select value={f.recipient} onChange={(e) => setF({ ...f, recipient: e.target.value })}><option value="borrower">Cliente</option><option value="realtor">Realtor</option><option value="both">Ambos</option></Select></Field>
          </>}
        </div>}
      </Modal>
    </Card></>
  );
}

function LeadForm() {
  const meta = useMeta();
  const toast = useToast();
  const url = `${meta?.publicUrl ?? location.origin}/apply`;
  const embed = `<iframe src="${url}?embed=1" style="width:100%;min-height:760px;border:0" title="Pre-calificación"></iframe>`;
  return (
    <div className="space-y-6">
      <Card><CardHeader title="Formulario de pre-calificación" subtitle="Cada envío crea el cliente, el préstamo en “Nuevo lead”, el checklist y la tarea de contacto inmediato" />
        <div className="space-y-4 px-5 pb-5">
          <Field label="Link directo (para Instagram, Facebook, TikTok, WhatsApp)"><div className="flex gap-2"><Input readOnly value={url} /><Button icon={<Copy className="size-4" />} onClick={() => copyText(url, toast)}>Copiar</Button><a href="/apply" target="_blank" rel="noreferrer"><Button>Abrir</Button></a></div></Field>
          <Field label="Con origen (para saber qué campaña funciona)"><div className="flex flex-wrap gap-2">{['Facebook / Instagram Ads', 'TikTok / YouTube', 'Investy360', 'Google'].map((s) => <Button key={s} size="sm" variant="subtle" onClick={() => copyText(`${url}?source=${encodeURIComponent(s)}`, toast)}>{s}</Button>)}</div></Field>
          <Field label="Código para incrustar en tu sitio web"><div className="flex gap-2"><Textarea readOnly rows={3} value={embed} className="font-mono text-xs" /><Button icon={<Copy className="size-4" />} onClick={() => copyText(embed, toast)}>Copiar</Button></div></Field>
        </div>
      </Card>
    </div>
  );
}

function Audit() {
  const { data } = useQuery<any[]>({ queryKey: ['audit'], queryFn: () => api.get('/api/audit?limit=500') });
  const LABEL: Record<string, string> = { login: 'Inició sesión', login_failed: 'Login fallido', mfa_failed: '2FA fallido', view: 'Vio', create: 'Creó', update: 'Editó', delete: 'Eliminó', stage: 'Cambió etapa', status: 'Cambió estado', upload: 'Subió archivo', download: 'Descargó archivo', reveal_pii: 'Vio datos sensibles', update_pii: 'Editó datos sensibles', export: 'Exportó', portal_upload: 'Cliente subió archivo', lead_created: 'Lead web', enable_2fa: 'Activó 2FA', disable_2fa: 'Desactivó 2FA', change_password: 'Cambió contraseña', rotate_portal: 'Regeneró link portal' };
  if (!data) return <PageLoader />;
  return (
    <Card><CardHeader title="Registro de auditoría" subtitle="Quién hizo qué y cuándo. Requerido para cumplimiento (GLBA)." />
      <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm">
        <thead className="border-y border-stone-200 bg-stone-50 text-left text-xs text-stone-500"><tr><th className="px-5 py-2 font-medium">Fecha</th><th className="px-3 py-2 font-medium">Usuario</th><th className="px-3 py-2 font-medium">Acción</th><th className="px-3 py-2 font-medium">Registro</th><th className="px-5 py-2 font-medium">IP</th></tr></thead>
        <tbody className="divide-y divide-stone-100">
          {data.map((a) => (
            <tr key={a.id} className={clsx(['login_failed', 'mfa_failed', 'reveal_pii', 'delete', 'export'].includes(a.action) && 'bg-amber-50/50')}>
              <td className="px-5 py-2 whitespace-nowrap text-stone-500">{fdatetime(a.created_at)}</td>
              <td className="px-3 py-2">{a.user_name || a.actor || '—'}</td>
              <td className="px-3 py-2 font-medium">{LABEL[a.action] ?? a.action}</td>
              <td className="px-3 py-2 text-stone-500">{a.entity}{a.entity_id ? ` #${a.entity_id}` : ''}</td>
              <td className="px-5 py-2 font-mono text-xs text-stone-500">{a.ip}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </Card>
  );
}

type Backups = { backups: { name: string; size: number; at: string }[]; last: { name: string; at: string; remote: string | null } | null; keepDays: number; s3: { bucket: string; endpoint: string } | null };
function SystemTab() {
  const { data, refetch } = useQuery({ queryKey: ['backups'], queryFn: () => api.get<Backups>('/api/backups') });
  const ai = useAi();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!data) return <PageLoader />;
  const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title={<span className="flex items-center gap-2"><Bot className="size-5 text-gold-600" />Inteligencia artificial</span>} />
        <div className="space-y-2 px-5 pb-5 text-sm text-stone-600">
          {ai?.enabled
            ? <p className="flex items-center gap-2 font-semibold text-emerald-700"><CheckCircle2 className="size-4" />Conectada (Claude · {ai.model})</p>
            : <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">No conectada. Agrega <code>ANTHROPIC_API_KEY</code> en Easypanel → servicio tvl-crm → Entorno y dale Implementar. La clave se crea en console.anthropic.com → API Keys. Nunca la pegues en un chat.</p>}
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Chat de la web</strong>: responde 24/7 y crea el lead solo si el visitante acepta ser contactado (se activa en el panel de la página web → Contacto y conexiones).</li>
            <li><strong>Analizar con IA</strong>: en los documentos del préstamo (PDF o foto) extrae ingreso, periodo y depósitos grandes.</li>
            <li><strong>Sugerir con IA</strong>: en Conversaciones te deja un borrador.</li>
            <li><strong>Revisar con IA</strong>: en cada préstamo suma el ingreso de todos los documentos, dice qué falta y lo pasa al préstamo o a tareas.</li>
          </ul>
          <p className="text-xs text-stone-500">Si el modelo principal rechaza una solicitud, la API la reintenta con un modelo de respaldo automáticamente.</p>
        </div>
      </Card>
      <AiInboxSettings />
      <Card>
        <CardHeader title={<span className="flex items-center gap-2"><DatabaseBackup className="size-5 text-gold-600" />Respaldos de la base de datos</span>}
          subtitle={`Copia diaria automática; se guardan ${data.keepDays} días.`}
          action={<Button size="sm" variant="primary" loading={busy} onClick={async () => { setBusy(true); try { const r = await api.post('/api/backups', {}); toast(`Respaldo creado: ${r.name}${r.remote === 'ok' ? ' · subido a la nube ✓' : ''}`); refetch(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); } }}>Respaldar ahora</Button>} />
        <div className="space-y-3 px-5 pb-5 text-sm text-stone-600">
          {data.s3
            ? <p className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-600" />Copia fuera del servidor: <strong className="text-ink-900">{data.s3.bucket}</strong> en {data.s3.endpoint}{data.last?.remote && data.last.remote !== 'ok' ? <Badge tone="red" className="ml-2">Último envío falló</Badge> : null}</p>
            : <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Los respaldos están en el mismo servidor (volumen <code>/data/backups</code>). Para tener una copia fuera del VPS, agrega en Entorno: <code>BACKUP_S3_BUCKET</code>, <code>BACKUP_S3_KEY</code>, <code>BACKUP_S3_SECRET</code>, <code>BACKUP_S3_REGION</code> y, si no es AWS, <code>BACKUP_S3_ENDPOINT</code> (Backblaze B2, Cloudflare R2, Wasabi).</p>}
          <p className="text-xs text-stone-500">El respaldo incluye clientes, préstamos, mensajes y ajustes (los datos sensibles van cifrados). Los documentos subidos ya están cifrados en el volumen <code>/data/files</code>: inclúyelo en los respaldos del VPS de Easypanel. Descargar un respaldo queda registrado en la auditoría.</p>
          {data.backups.length ? <ul className="divide-y divide-stone-100 rounded-xl ring-1 ring-stone-200">{data.backups.map((b) => (
            <li key={b.name} className="flex items-center gap-3 px-4 py-2.5"><span className="flex-1 font-medium">{b.name}</span><span className="text-xs text-stone-500">{mb(b.size)} · {fdatetime(b.at)}</span><a href={`/api/backups/${b.name}`}><Button size="sm" variant="ghost" icon={<Download className="size-4" />}>Descargar</Button></a></li>
          ))}</ul> : <p>Aún no hay respaldos: el primero se crea unos minutos después de arrancar.</p>}
        </div>
      </Card>
    </div>
  );
}

type Lender = { id: number; name: string; category: string; programs?: string; notes?: string; restrictions?: string; foreign_national: number; website?: string; contact?: string; active: number; active_loans: number };
function Lenders({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient(); const toast = useToast(); const confirm = useConfirm();
  const { data, refetch } = useQuery<{ lenders: Lender[]; categories: Record<string, string> }>({ queryKey: ['lenders-all'], queryFn: () => api.get('/api/lenders?all=1') });
  const [edit, setEdit] = useState<Partial<Lender> | null>(null);
  const [q, setQ] = useState('');
  const done = () => { refetch(); qc.invalidateQueries({ queryKey: ['meta'] }); };
  async function save() {
    try {
      if (edit?.id) await api.patch(`/api/lenders/${edit.id}`, edit); else await api.post('/api/lenders', edit);
      toast('Lender guardado'); setEdit(null); done();
    } catch (e: any) { toast(e.message, 'error'); }
  }
  if (!data) return <PageLoader />;
  const s = q.trim().toLowerCase();
  const rows = data.lenders.filter((l) => !s || `${l.name} ${l.programs ?? ''} ${l.notes ?? ''} ${l.restrictions ?? ''}`.toLowerCase().includes(s));
  return (
    <Card>
      <CardHeader title="Catálogo de lenders" subtitle="Qué lender toma cada escenario. Aparece como sugerencia al escribir el lender en un préstamo." action={canEdit && <Button size="sm" variant="primary" icon={<Plus className="size-4" />} onClick={() => setEdit({ category: 'nonqm', active: 1, foreign_national: 0 })}>Agregar</Button>} />
      <div className="px-5 pb-5">
        <Input placeholder="Buscar por nombre, programa o restricción (ej. Foreign National, STR, NV)…" value={q} onChange={(e) => setQ(e.target.value)} className="mb-4" />
        {Object.entries(data.categories).map(([cat, label]) => {
          const list = rows.filter((l) => l.category === cat);
          if (!list.length) return null;
          return (
            <div key={cat} className="mb-5">
              <div className="mb-2 text-xs font-bold tracking-wide text-stone-500 uppercase">{label}</div>
              <div className="space-y-2">{list.map((l) => (
                <div key={l.id} className={clsx('rounded-xl p-3 ring-1 ring-stone-200', !l.active && 'opacity-50')}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{l.name}</span>
                    {!!l.foreign_national && <Badge tone="blue">Foreign National</Badge>}
                    {!l.active && <Badge>Inactivo</Badge>}
                    {l.active_loans > 0 && <span className="text-xs text-stone-500">{l.active_loans} préstamo(s) activos</span>}
                    {l.website && <a href={l.website} target="_blank" rel="noreferrer" className="text-xs text-gold-700 hover:underline">Sitio</a>}
                    {canEdit && <span className="ml-auto flex gap-1">
                      <Button size="sm" variant="ghost" icon={<Pencil className="size-3.5" />} onClick={() => setEdit(l)}>Editar</Button>
                      <Button size="sm" variant="ghost" className="text-red-600" icon={<Trash2 className="size-3.5" />} onClick={async () => { if (await confirm({ title: `¿Borrar ${l.name}?`, text: 'Los préstamos que lo usan conservan el nombre.', danger: true, confirm: 'Borrar' })) { await api.del(`/api/lenders/${l.id}`); done(); } }} />
                    </span>}
                  </div>
                  {l.programs && <p className="mt-1 text-sm text-stone-700"><b>Programas:</b> {l.programs}</p>}
                  {l.notes && <p className="mt-1 text-sm text-stone-600">{l.notes}</p>}
                  {l.restrictions && <p className="mt-1 text-sm text-red-700">⚠️ {l.restrictions}</p>}
                </div>))}</div>
            </div>);
        })}
        <p className="text-xs text-stone-500">Las guías de cada lender cambian seguido: confirma siempre con el Account Executive antes de presentar un préstamo.</p>
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar lender' : 'Nuevo lender'} size="lg" footer={<><Button onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}>
        {edit && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nombre"><Input value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <Field label="Categoría"><Select value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>{Object.entries(data.categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label="Programas" className="sm:col-span-2"><Input value={edit.programs ?? ''} onChange={(e) => setEdit({ ...edit, programs: e.target.value })} /></Field>
          <Field label="Notas (montos, DSCR, LTV…)" className="sm:col-span-2"><Textarea rows={3} value={edit.notes ?? ''} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></Field>
          <Field label="Restricciones (estados, perfiles que no acepta)" className="sm:col-span-2"><Textarea rows={2} value={edit.restrictions ?? ''} onChange={(e) => setEdit({ ...edit, restrictions: e.target.value })} /></Field>
          <Field label="Sitio web"><Input value={edit.website ?? ''} placeholder="https://" onChange={(e) => setEdit({ ...edit, website: e.target.value })} /></Field>
          <Field label="Contacto (Account Executive)" hint="Nombre o canal; no guardes contraseñas"><Input value={edit.contact ?? ''} onChange={(e) => setEdit({ ...edit, contact: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm"><Switch on={!!edit.foreign_national} onChange={(v) => setEdit({ ...edit, foreign_national: v ? 1 : 0 })} label={false} />Acepta Foreign National</label>
          <label className="flex items-center gap-2 text-sm"><Switch on={edit.active !== 0} onChange={(v) => setEdit({ ...edit, active: v ? 1 : 0 })} label={false} />Activo</label>
        </div>}
      </Modal>
    </Card>
  );
}
