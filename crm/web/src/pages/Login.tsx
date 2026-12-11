import { useState, type FormEvent } from 'react';
import { ShieldCheck, Lock, Mail, KeyRound } from 'lucide-react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { Button, Input, Field } from '../components/ui';
import { Logo } from '../components/Brand';

export default function Login() {
  const { setUser } = useSession();
  const [step, setStep] = useState<'login' | 'mfa'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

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
      <section className="relative hidden overflow-hidden bg-ink-950 p-12 text-white lg:flex lg:flex-col">
        <Logo />
        <div className="relative z-10 mt-auto max-w-lg">
          <h1 className="text-[44px] leading-[1.05] font-extrabold text-balance">Cada préstamo, cada cliente, cada fecha. <span className="text-gold-400">Bajo control.</span></h1>
          <p className="mt-5 text-lg text-stone-400">Pipeline, documentos cifrados, portal del cliente, Realtors y reportes en un solo lugar.</p>
        </div>
        <svg className="absolute -right-24 top-24 h-[560px] w-[560px] opacity-90" viewBox="0 0 400 400" aria-hidden>
          <defs>
            <linearGradient id="g1" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#EBC972" /><stop offset="1" stopColor="#9E732A" /></linearGradient>
            <linearGradient id="g2" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2a2c33" /><stop offset="1" stopColor="#121317" /></linearGradient>
          </defs>
          {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={70 + i * 46} y={300 - (i + 1) * 36} width="34" height={(i + 1) * 36} rx="6" fill={i === 5 ? 'url(#g1)' : 'url(#g2)'} stroke="#3d4049" />)}
          <path d="M60 250 C140 230 190 170 250 120 S340 50 360 40" stroke="#D4AC57" strokeWidth="3" fill="none" strokeDasharray="6 8" />
          <circle cx="360" cy="40" r="8" fill="#EBC972" />
          <path d="M150 330 l60 -45 l60 45 v50 h-120z" fill="#1b1d22" stroke="#D4AC57" strokeWidth="2" />
          <rect x="196" y="345" width="28" height="35" fill="#D4AC57" />
        </svg>
        <div className="relative z-10 mt-10 flex gap-6 text-sm text-stone-400">
          <span className="flex items-center gap-2"><ShieldCheck className="size-4 text-gold-400" /> Cifrado AES-256</span>
          <span className="flex items-center gap-2"><KeyRound className="size-4 text-gold-400" /> Verificación en 2 pasos</span>
        </div>
      </section>
      <section className="flex items-center justify-center p-6 sm:p-12">
        <form onSubmit={submit} className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Logo light={false} /></div>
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
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>{step === 'login' ? 'Entrar' : 'Verificar'}</Button>
            {step === 'mfa' && <button type="button" className="w-full text-sm text-stone-500 hover:text-ink-900" onClick={() => { setStep('login'); setCode(''); }}>← Volver</button>}
          </div>
          <p className="mt-10 text-xs text-stone-400">Acceso exclusivo para el equipo. Toda actividad queda registrada.</p>
        </form>
      </section>
    </div>
  );
}
