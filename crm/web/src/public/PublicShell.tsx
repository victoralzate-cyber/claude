import { useEffect, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { Loader2, ShieldCheck } from 'lucide-react';
import { Logo } from '../components/Brand';
import { useBrand, brandLine } from '../lib/brand';

export type Lang = 'es' | 'en';
export function useLang(): [Lang, (l: Lang) => void] {
  const [lang, setLang] = useState<Lang>(() => {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'en' || q === 'es') return q;
    try { return localStorage.getItem('tvl-lang') === 'en' ? 'en' : 'es'; } catch { return 'es'; }
  });
  useEffect(() => { try { localStorage.setItem('tvl-lang', lang); } catch { /* ignore */ } document.documentElement.lang = lang; }, [lang]);
  return [lang, setLang];
}

/** Branded public page: navy header with logo, language switch, title, and a white card that overlaps it. */
export function PublicShell({ lang, setLang, badge, title, sub, children, aside, back = '/web' }: { lang: Lang; setLang: (l: Lang) => void; badge?: ReactNode; title: ReactNode; sub?: ReactNode; children: ReactNode; aside?: ReactNode; back?: string }) {
  const brand = useBrand();
  return (
    <div className="min-h-full bg-canvas">
      <header className="border-b-[3px] border-gold-500 bg-brand-navy text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 pt-6">
          <a href={back} aria-label={lang === 'es' ? 'Ir a la página web' : 'Go to the website'}><Logo size="sm" sub={null} /></a>
          <div className="flex rounded-lg bg-ink-800 p-0.5 text-xs">{(['es', 'en'] as const).map((k) => <button key={k} onClick={() => setLang(k)} aria-pressed={lang === k} className={clsx('rounded-md px-2.5 py-1 font-semibold uppercase', lang === k ? 'bg-gold-400 text-ink-950' : 'text-stone-400')}>{k}</button>)}</div>
        </div>
        <div className="mx-auto max-w-5xl px-5 pt-8 pb-24">
          {badge && <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-gold-300 uppercase">{badge}</span>}
          <h1 className="mt-4 text-[30px] leading-tight font-extrabold text-balance sm:text-[40px]">{title}</h1>
          {sub && <p className="mt-3 max-w-2xl text-lg text-stone-300">{sub}</p>}
        </div>
      </header>
      <main className="mx-auto -mt-16 max-w-5xl px-5 pb-14">
        <div className={clsx(aside && 'grid gap-6 lg:grid-cols-[1fr_320px]')}>
          <div className="rounded-2xl bg-white p-6 shadow-lg ring-1 ring-stone-200 sm:p-8">{children}</div>
          {aside}
        </div>
        <p className="mt-8 text-center text-xs text-stone-500">{brandLine(brand)}</p>
      </main>
    </div>
  );
}

export const inputCls = 'h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-[16px] outline-none focus:border-gold-500 focus:ring-3 focus:ring-gold-200/60';
export const CONSENT = {
  es: 'Acepto que {empresa} me contacte por llamada, SMS (pueden ser automatizados), WhatsApp o correo sobre mi consulta. No es condición de compra. Pueden aplicar tarifas de mensajes y datos. Responde STOP para cancelar.',
  en: 'I agree that {empresa} may contact me by call, SMS (may be automated), WhatsApp or email about my inquiry. Not a condition of purchase. Message and data rates may apply. Reply STOP to opt out.',
};
export const utmFromSession = () => { try { return JSON.parse(sessionStorage.getItem('tvl-utm') || '{}'); } catch { return {}; } };

export type ContactValue = { name: string; phone: string; email: string; consent: boolean; website: string };
export const emptyContact: ContactValue = { name: '', phone: '', email: '', consent: false, website: '' };
/** Name / phone / email / TCPA consent, with the honeypot. Extra fields go in `children`. */
export function ContactFields({ lang, v, set, children, err, busy, cta, icon }: { lang: Lang; v: ContactValue; set: (v: ContactValue) => void; children?: ReactNode; err?: string; busy?: boolean; cta: string; icon?: ReactNode }) {
  const brand = useBrand();
  const es = lang === 'es';
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="sm:col-span-2"><span className="mb-1.5 block text-sm font-semibold">{es ? 'Nombre completo' : 'Full name'}</span><input className={inputCls} autoComplete="name" value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} required /></label>
      <label><span className="mb-1.5 block text-sm font-semibold">{es ? 'Teléfono' : 'Phone'}</span><input className={inputCls} type="tel" inputMode="tel" autoComplete="tel" value={v.phone} onChange={(e) => set({ ...v, phone: e.target.value })} /></label>
      <label><span className="mb-1.5 block text-sm font-semibold">{es ? 'Correo' : 'Email'}</span><input className={inputCls} type="email" autoComplete="email" value={v.email} onChange={(e) => set({ ...v, email: e.target.value })} /></label>
      {children}
      <input type="text" tabIndex={-1} autoComplete="off" className="hidden" value={v.website} onChange={(e) => set({ ...v, website: e.target.value })} aria-hidden />
      <label className="flex items-start gap-3 text-[13px] leading-relaxed text-stone-600 sm:col-span-2"><input type="checkbox" checked={v.consent} onChange={(e) => set({ ...v, consent: e.target.checked })} className="mt-1 size-5 shrink-0 accent-[#03002e]" />{CONSENT[lang].replace('{empresa}', brand.company || 'la empresa')}</label>
      {err && <p className="text-sm font-medium text-red-600 sm:col-span-2" role="alert">{err}</p>}
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button disabled={busy} className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-gold px-6 font-bold text-ink-950 hover:brightness-105 disabled:opacity-60">{busy ? <Loader2 className="size-4 animate-spin" /> : icon}{cta}</button>
        <span className="flex items-center gap-1.5 text-xs text-stone-500"><ShieldCheck className="size-4 text-gold-600" />{es ? 'Tu información está protegida y nunca se vende.' : 'Your information is protected and never sold.'}</span>
      </div>
    </div>
  );
}
export function contactError(lang: Lang, v: ContactValue) {
  const digits = v.phone.replace(/\D/g, '');
  if (!v.name.trim()) return lang === 'es' ? 'Escribe tu nombre.' : 'Enter your name.';
  if (digits.length < 10 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) return lang === 'es' ? 'Escribe tu teléfono o tu correo.' : 'Enter your phone or email.';
  if (!v.consent) return lang === 'es' ? 'Marca la casilla de autorización.' : 'Check the authorization box.';
  return '';
}
/** Visit counter for the CRM funnels report (once per browser session). */
export function useVisit(slug: string) {
  useEffect(() => { const k = 'tvl-v-' + slug; if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); fetch(`/api/public/funnel/${slug}/visit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(() => {}); } }, [slug]);
}
