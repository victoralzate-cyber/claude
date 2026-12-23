import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck, Lock, Mail, KeyRound } from 'lucide-react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { Button, Input, Field } from '../components/ui';
import { Logo } from '../components/Brand';
import { ForgotForm } from '../public/ResetPassword';

export default function Login() {
  const { setUser } = useSession();
  const [step, setStep] = useState<'login' | 'mfa' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [idleNote] = useState(() => { const v = sessionStorage.getItem('tvl_idle'); sessionStorage.removeItem('tvl_idle'); return !!v; });
  const [busy, setBusy] = useState(false);
  const { data: rec } = useQuery({ queryKey: ['recovery'], queryFn: () => api.get<{ email: boolean; problem: string | null }>('/api/auth/recovery') });

  async function submit(e: FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      if (step === 'login') {
        const r = await api.post('/api/auth/login', { email, password });
        if (r.mfa) setStep('mfa'); else setUser(r.user);
      } else {
        const r = await api.post('/api/auth/mfa', { code });
        setUser(r.user);
      }
    } catch (err: any) { setError(err.message); if (step === 'mfa' && err.status === 401 && /expir/i.test(err.message)) setStep('login'); }
    finally { setBusy(false); }
  }

  return (
    <div className="grid min-h-full lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-brand-navy p-12 text-white lg:flex lg:flex-col">
        <img src="/brand/mark.png" alt="" aria-hidden className="pointer-events-none absolute -right-28 -bottom-24 w-[620px] opacity-[0.07]" />
        <Logo size="xl" className="relative z-10 mt-6" />
        <div className="relative z-10 mt-auto max-w-lg">
          <div className="mb-5 h-[3px] w-20 bg-brand-gold" />
          <h1 className="text-[42px] leading-[1.08] font-extrabold text-balance">Cada préstamo, cada cliente, cada fecha. <span className="text-brand-gold">Bajo control.</span></h1>
          <p className="mt-5 text-lg text-indigo-100/70">Pipeline, documentos cifrados, portal del cliente, Realtors y reportes en un solo lugar.</p>
        </div>
        <div className="relative z-10 mt-10 flex gap-6 text-sm text-indigo-100/70">
          <span className="flex items-center gap-2"><ShieldCheck className="size-4 text-gold-300" /> Cifrado AES-256</span>
          <span className="flex items-center gap-2"><KeyRound className="size-4 text-gold-300" /> Verificación en 2 pasos</span>
        </div>
      </section>
      <section className="flex items-center justify-center p-6 sm:p-12">
        {step === 'forgot' ? <div className="w-full max-w-sm"><div className="mb-8 lg:hidden"><Logo size="lg" light={false} /></div><ForgotForm kind="crm" onBack={() => setStep('login')} /></div> :
        <form onSubmit={submit} className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Logo size="lg" light={false} /></div>
          <h2 className="text-[28px] font-extrabold">{step === 'login' ? 'Iniciar sesión' : 'Verificación en 2 pasos'}</h2>
          <p className="mt-1.5 text-stone-500">{step === 'login' ? 'Accede al centro de operaciones.' : 'Escribe el código de 6 dígitos de tu app autenticadora.'}</p>
          <div className="mt-8 space-y-4">
            {step === 'login' ? (
              <>
                <Field label="Email">
                  <div className="relative"><Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
                    <Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className="pl-9" autoFocus /></div>
                </Field>
                <Field label="Contraseña">
                  <div className="relative"><Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
                    <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="pl-9" /></div>
                </Field>
              </>
            ) : (
              <Field label="Código">
                <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  className="h-14 text-center font-display text-2xl tracking-[0.5em]" autoFocus />
              </Field>
            )}
            {rec?.problem && step === 'login' && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800"><strong>Revisa Easypanel → Entorno:</strong> {rec.problem} Corrígelo, guarda y dale Implementar.</p>}
            {idleNote && !error && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Tu sesión se cerró por inactividad para proteger la información de tus clientes. Vuelve a entrar.</p>}
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>{step === 'login' ? 'Entrar' : 'Verificar'}</Button>
            {step === 'mfa' && <button type="button" className="w-full text-sm text-stone-500 hover:text-ink-900" onClick={() => { setStep('login'); setCode(''); }}>← Volver</button>}
            {step === 'login' && <button type="button" className="w-full text-sm font-medium text-gold-700 hover:underline" onClick={() => { setError(''); setStep('forgot'); }}>¿Olvidaste tu contraseña?</button>}
          </div>
          <p className="mt-10 text-xs text-stone-400">Acceso exclusivo para el equipo. Toda actividad queda registrada.</p>
        </form>}
      </section>
    </div>
  );
}
