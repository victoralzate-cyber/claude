// Forgot / reset password screens shared by the CRM (/restablecer) and the website panel (/web/panel/restablecer).
import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Lock, Mail, CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api';
import { Button, Field, Input } from '../components/ui';
import { Logo } from '../components/Brand';

type Kind = 'crm' | 'panel';
const LOGIN = { crm: '/', panel: '/web/panel' };

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full items-center justify-center bg-canvas p-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center"><Logo size="lg" light={false} /></div>
        <div className="rounded-2xl bg-white p-7 shadow-sm ring-1 ring-stone-200">{children}</div>
      </div>
    </div>
  );
}

/** "¿Olvidaste tu contraseña?" form (rendered inside each login screen). */
export function ForgotForm({ kind, onBack }: { kind: Kind; onBack: () => void }) {
  const [v, setV] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { data: info } = useQuery({ queryKey: ['recovery'], queryFn: () => api.get<{ email: boolean; problem: string | null }>('/api/auth/recovery') });
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try { const r = await api.post(kind === 'crm' ? '/api/auth/forgot' : '/api/panel/forgot', kind === 'crm' ? { email: v } : { user: v }); setMsg(r.message); } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  }
  return (
    <div>
      <h2 className="text-[28px] font-extrabold">Recuperar contraseña</h2>
      {msg ? <p className="mt-4 flex gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900"><CheckCircle2 className="mt-0.5 size-4 shrink-0" />{msg}</p> : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <p className="text-sm text-stone-500">{kind === 'crm' ? 'Escribe tu correo del CRM y te enviamos un enlace para crear una contraseña nueva.' : 'Escribe tu usuario o tu correo del panel y te enviamos un enlace para crear una contraseña nueva.'}</p>
          <Field label={kind === 'crm' ? 'Email' : 'Usuario o correo'}>
            <div className="relative"><Mail className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" /><Input required autoCapitalize="none" type={kind === 'crm' ? 'email' : 'text'} value={v} onChange={(e) => setV(e.target.value)} className="pl-9" autoFocus /></div>
          </Field>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
          <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>Enviar enlace</Button>
        </form>
      )}
      <div className="mt-5 rounded-lg bg-stone-50 px-3 py-2.5 text-xs leading-relaxed text-stone-600 ring-1 ring-stone-200">
        {kind === 'crm' && info?.problem && <p className="mb-1.5 font-semibold text-red-700">Revisa Easypanel → Entorno: {info.problem}</p>}
        {info && !info.email && <p className="mb-1.5 font-semibold text-amber-800">El correo de salida todavía no está configurado, así que el enlace no puede llegar.</p>}
        {kind === 'crm'
          ? <><strong>Sin acceso al correo?</strong> Otro administrador puede ponerte una contraseña nueva en Ajustes → Usuarios. Si nadie puede entrar: en Easypanel → Entorno agrega <code>ADMIN_EMAIL</code> (tu correo) y <code>ADMIN_PASSWORD</code> (la nueva, mínimo 10 con letras y números) y dale Implementar.</>
          : <><strong>Sin correo en tu usuario?</strong> El administrador del panel te pone una contraseña nueva en Mi cuenta → Usuarios del panel. Si eres el administrador: cambia <code>PANEL_PASSWORD</code> en Easypanel → Entorno y dale Implementar.</>}
      </div>
      <button type="button" className="mt-5 w-full text-sm text-stone-500 hover:text-ink-900" onClick={onBack}>← Volver a iniciar sesión</button>
    </div>
  );
}

/** Page opened from the email link. */
export default function ResetPassword({ kind = 'crm' }: { kind?: Kind }) {
  const t = new URLSearchParams(window.location.search).get('t') || '';
  const [p, setP] = useState({ a: '', b: '' });
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setError('');
    if (p.a !== p.b) return setError('Las contraseñas no coinciden.');
    setBusy(true);
    try { await api.post(kind === 'crm' ? '/api/auth/reset' : '/api/panel/reset', { token: t, password: p.a }); setDone(true); } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  }
  return (
    <Frame>
      <div className="text-xs font-bold tracking-[0.16em] text-gold-700 uppercase">{kind === 'crm' ? 'CRM' : 'Panel de la página web'}</div>
      <h1 className="mt-1 text-2xl font-extrabold">Nueva contraseña</h1>
      {done ? (
        <div className="mt-5 space-y-4"><p className="flex gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900"><CheckCircle2 className="mt-0.5 size-4 shrink-0" />Listo, tu contraseña se cambió. Ya puedes iniciar sesión.</p>
          <a href={LOGIN[kind]}><Button variant="primary" size="lg" className="w-full">Iniciar sesión</Button></a></div>
      ) : !t ? <p className="mt-4 text-sm text-red-700">Este enlace no es válido. Pide uno nuevo con “¿Olvidaste tu contraseña?”.</p> : (
        <form onSubmit={submit} className="mt-5 space-y-4">
          <p className="text-sm text-stone-500">Mínimo 10 caracteres, con letras y números.</p>
          {(['a', 'b'] as const).map((k) => (
            <Field key={k} label={k === 'a' ? 'Contraseña nueva' : 'Repite la contraseña'}>
              <div className="relative"><Lock className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" /><Input type="password" autoComplete="new-password" required value={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.value })} className="pl-9" autoFocus={k === 'a'} /></div>
            </Field>
          ))}
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
          <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>Guardar contraseña</Button>
        </form>
      )}
    </Frame>
  );
}
