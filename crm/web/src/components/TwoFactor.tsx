import { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { Button, Input, useToast } from './ui';
import { Logo } from './Brand';

/** QR + code confirmation to turn on two-step verification for the signed-in user. */
export function TwoFactorSetup({ onDone }: { onDone?: () => void }) {
  const { setUser } = useSession();
  const toast = useToast();
  const [setup, setSetup] = useState<{ qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  async function confirm() {
    try { await api.post('/api/me/2fa/enable', { code }); setSetup(null); setCode(''); setUser((await api.get('/api/auth/me')).user); toast('2FA activada ✓'); onDone?.(); }
    catch (e: any) { toast(e.message, 'error'); }
  }
  if (!setup) return <Button variant="primary" icon={<KeyRound className="size-4" />} onClick={async () => setSetup(await api.post('/api/me/2fa/setup'))}>Activar 2FA</Button>;
  return (
    <div className="flex flex-wrap gap-6">
      <img src={setup.qr} alt="Código QR para tu app autenticadora" className="size-44 rounded-lg border border-stone-200" />
      <div className="min-w-0 flex-1 space-y-3 text-sm">
        <p>1. Abre Google Authenticator, Microsoft Authenticator o 1Password y escanea el código.</p>
        <p className="text-stone-500">¿No puedes escanear? Escribe esta clave: <code className="rounded bg-stone-100 px-1.5 py-0.5 break-all">{setup.secret}</code></p>
        <p>2. Escribe el código de 6 dígitos que aparece:</p>
        <div className="flex gap-2"><Input className="w-40 text-center tracking-[0.3em]" maxLength={6} inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          <Button variant="primary" onClick={confirm}>Confirmar</Button></div>
      </div>
    </div>
  );
}

/** Admins and LOs land here until they turn on 2FA (FTC Safeguards Rule). */
export function MfaRequired() {
  const { user, logout } = useSession();
  return (
    <div className="flex min-h-full items-center justify-center bg-stone-50 p-6">
      <div className="w-full max-w-xl rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-5 flex justify-center"><Logo light={false} sub={null} /></div>
        <div className="mb-4 flex items-start gap-3">
          <ShieldCheck className="mt-0.5 size-6 shrink-0 text-emerald-600" />
          <div>
            <h1 className="text-lg font-extrabold">Activa la verificación en 2 pasos</h1>
            <p className="mt-1 text-sm text-stone-600">Hola {user?.name?.split(' ')[0]}. Para proteger los datos de los clientes (FTC Safeguards Rule), los administradores y Loan Officers necesitan un código de tu teléfono además de la contraseña. Toma 1 minuto y solo se pide al entrar.</p>
          </div>
        </div>
        <TwoFactorSetup />
        <div className="mt-6"><button onClick={logout} className="text-sm text-stone-500 underline">Cerrar sesión</button></div>
      </div>
    </div>
  );
}
