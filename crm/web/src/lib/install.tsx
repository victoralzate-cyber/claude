import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

// "Install app" (PWA). Chrome / Edge / Android fire beforeinstallprompt; iPhone needs Share → Add to Home Screen.
let deferred: any = null;
const subs = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; subs.forEach((f) => f()); });
  window.addEventListener('appinstalled', () => { deferred = null; subs.forEach((f) => f()); });
}
const standalone = () => typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true);
const ios = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);

export function useInstall() {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return {
    canPrompt: !!deferred && !standalone(),
    iosHint: ios() && !standalone(),
    installed: standalone(),
    prompt: async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice.catch(() => null); deferred = null; tick((n) => n + 1); },
  };
}

/** Small "Instalar app" button (staff sidebar / client portal). Renders nothing when already installed or not installable. */
export function InstallButton({ className = '', label = 'Instalar app', dark = false }: { className?: string; label?: string; dark?: boolean }) {
  const i = useInstall();
  const [help, setHelp] = useState(false);
  if (i.installed || (!i.canPrompt && !i.iosHint)) return null;
  return (
    <>
      <button type="button" onClick={() => (i.canPrompt ? i.prompt() : setHelp(true))}
        className={`flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium ${dark ? 'border border-white/10 text-indigo-100/80 hover:bg-white/[0.05] hover:text-white' : 'border border-stone-200 bg-white text-ink-900 hover:bg-stone-50'} ${className}`}>
        <Download className="size-4" />{label}
      </button>
      {help && (
        <div className="fixed inset-x-3 bottom-3 z-50 rounded-xl bg-white p-4 text-sm text-ink-900 shadow-xl ring-1 ring-stone-200" role="dialog">
          <button type="button" aria-label="Cerrar" className="absolute right-2 top-2 p-1 text-stone-400" onClick={() => setHelp(false)}><X className="size-4" /></button>
          <p className="font-semibold">Instalar en tu iPhone</p>
          <p className="mt-1 text-stone-600">1. Toca <Share className="inline size-4" /> <b>Compartir</b> abajo en Safari. 2. Elige <b>“Agregar a inicio”</b>. 3. Ábrela desde el ícono: así también recibes notificaciones.</p>
        </div>
      )}
    </>
  );
}

/** Client / Realtor portals install as their own app that opens straight on their page. */
export function usePortalManifest(start: string) {
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!link) return;
    const prev = link.href;
    link.href = `/manifest.webmanifest?start=${encodeURIComponent(start)}`;
    return () => { link.href = prev; };
  }, [start]);
}
