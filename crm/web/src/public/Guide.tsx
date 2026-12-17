import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, Download, Printer, CalendarDays, ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import { api } from '../lib/api';
import { PublicShell, ContactFields, contactError, emptyContact, useLang, useVisit, utmFromSession, type Lang } from './PublicShell';
import { useBrand, brandLine } from '../lib/brand';

type Section = { h: string; items: string[] };
type Full = { title: string; subtitle: string; sections: Section[]; cta: string };
type Teaser = { title: string; subtitle: string; headings: string[] };
type Unlocked = { slug: string; icon: string; es: Full; en: Full };

export default function Guide() {
  const { slug } = useParams();
  return slug ? <GuidePage slug={slug} /> : <GuideList />;
}

function GuideList() {
  const [lang, setLang] = useLang();
  type G = { slug: string; icon: string; cat?: string; es: Teaser; en: Teaser };
  const { data } = useQuery({ queryKey: ['guides'], queryFn: () => api.get<{ guides: G[]; categories?: { key: string; es: string; en: string }[] }>('/api/public/guides') });
  const [cat, setCat] = useState(() => new URLSearchParams(location.search).get('tema') || '');
  const es = lang === 'es';
  const cats = (data?.categories || []).filter((c) => data?.guides.some((g) => g.cat === c.key));
  const shown = cats.filter((c) => !cat || c.key === cat);
  const card = (g: G) => (
    <a key={g.slug} href={`/guia/${g.slug}${location.search}`} className="group flex flex-col gap-2 rounded-xl border border-stone-200 p-5 transition hover:border-gold-400 hover:shadow-md">
      <span className="text-3xl" aria-hidden>{g.icon}</span>
      <strong className="text-lg">{g[lang].title}</strong>
      <span className="flex-1 text-sm text-stone-600">{g[lang].subtitle}</span>
      <span className="inline-flex items-center gap-1 text-sm font-bold text-gold-700">{es ? 'Descargar gratis' : 'Download free'}<ArrowRight className="size-4 transition group-hover:translate-x-0.5" /></span>
    </a>
  );
  const chip = (key: string, label: string) => <button key={key || 'all'} onClick={() => setCat(key)} className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${cat === key ? 'bg-brand-navy text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'}`}>{label}</button>;
  return (
    <PublicShell lang={lang} setLang={setLang} badge={<><BookOpen className="size-4" />{es ? 'Guías gratis' : 'Free guides'}</>} title={es ? 'Aprende antes de dar el paso' : 'Learn before you take the step'} sub={es ? 'Guías claras, en tu idioma, para comprar, invertir, refinanciar y mejorar tu crédito.' : 'Clear guides to buy, invest, refinance and improve your credit.'}>
      {cats.length > 0 && <div className="mb-6 flex flex-wrap gap-2">{chip('', es ? `Todas (${data!.guides.length})` : `All (${data!.guides.length})`)}{cats.map((c) => chip(c.key, c[lang]))}</div>}
      {cats.length ? shown.map((c) => (
        <section key={c.key} className="mb-8">
          <h2 className="mb-3 text-lg font-extrabold text-ink-950">{c[lang]}</h2>
          <div className="grid gap-4 sm:grid-cols-2">{data!.guides.filter((g) => g.cat === c.key).map(card)}</div>
        </section>
      )) : <div className="grid gap-4 sm:grid-cols-2">{data?.guides.map(card)}</div>}
    </PublicShell>
  );
}

function GuidePage({ slug }: { slug: string }) {
  const brand = useBrand();
  const [lang, setLang] = useLang();
  const es = lang === 'es';
  useVisit(`guia-${slug}`);
  const { data, error } = useQuery({ queryKey: ['guide', slug], queryFn: () => api.get<{ icon: string; es: Teaser; en: Teaser }>(`/api/public/guides/${slug}`), retry: false });
  const [v, setV] = useState(emptyContact);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [unlocked, setUnlocked] = useState<{ guide: Unlocked; disclaimer: Record<Lang, string>; ref?: string } | null>(null);
  const from = new URLSearchParams(location.search).get('from') || undefined;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = contactError(lang, v); if (problem) { setErr(problem); return; }
    setBusy(true); setErr('');
    try {
      const r = await api.post(`/api/public/guides/${slug}`, { ...utmFromSession(), ...v, lang, from });
      if (r.ref) try { sessionStorage.setItem('tvl-ref', JSON.stringify({ ref: r.ref, name: v.name, email: v.email, phone: v.phone })); } catch { /* ignore */ }
      setUnlocked(r);
      if (from) api.post('/api/public/web-event', { page: from, type: 'guide' }).catch(() => {});
      window.scrollTo({ top: 0 });
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  if (error) return <PublicShell lang={lang} setLang={setLang} title={es ? 'Guía no encontrada' : 'Guide not found'}><a href="/guia" className="font-semibold text-gold-700">{es ? 'Ver todas las guías' : 'See all guides'} →</a></PublicShell>;
  if (!data) return null;
  if (unlocked) {
    const g = unlocked.guide[lang];
    return (
      <PublicShell lang={lang} setLang={setLang} badge={<><CheckCircle2 className="size-4" />{es ? 'Tu guía está lista' : 'Your guide is ready'}</>} title={g.title} sub={g.subtitle}>
        <div className="mb-6 flex flex-wrap gap-3 print:hidden">
          <button onClick={() => window.print()} className="inline-flex h-11 items-center gap-2 rounded-xl bg-ink-950 px-5 font-semibold text-white hover:bg-ink-800"><Printer className="size-4" />{es ? 'Imprimir o guardar en PDF' : 'Print or save as PDF'}</button>
          <a href={`/agendar?from=guia-${slug}`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand-gold px-5 font-bold text-ink-950"><CalendarDays className="size-4" />{es ? 'Agendar asesoría gratis' : 'Book a free consultation'}</a>
        </div>
        <article className="space-y-7">
          {g.sections.map((s) => (
            <section key={s.h} className="break-inside-avoid">
              <h2 className="mb-3 border-l-4 border-gold-500 pl-3 text-xl font-extrabold">{s.h}</h2>
              <ul className="space-y-2">{s.items.map((it) => <li key={it} className="flex gap-2.5 text-[15.5px] leading-relaxed text-stone-700"><CheckCircle2 className="mt-1 size-4 shrink-0 text-gold-600" />{it}</li>)}</ul>
            </section>
          ))}
        </article>
        <div className="mt-8 rounded-xl bg-brand-navy p-6 text-white">
          <p className="text-lg font-bold">{g.cta}</p>
          <div className="mt-4 flex flex-wrap gap-3 print:hidden">
            <a href={`/apply?from=guia-${slug}`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand-gold px-5 font-bold text-ink-950">{es ? 'Pre-calificar ahora' : 'Pre-qualify now'}<ArrowRight className="size-4" /></a>
            <a href="/calculadora" className="inline-flex h-11 items-center gap-2 rounded-xl bg-white/10 px-5 font-semibold">{es ? 'Calculadora de pagos' : 'Payment calculator'}</a>
          </div>
          <p className="mt-4 hidden text-sm print:block">{brandLine(brand, false)}</p>
        </div>
        <p className="mt-6 text-xs leading-relaxed text-stone-500">{unlocked.disclaimer[lang]}</p>
      </PublicShell>
    );
  }
  const t = data[lang];
  return (
    <PublicShell lang={lang} setLang={setLang} badge={<><BookOpen className="size-4" />{es ? 'Guía gratis' : 'Free guide'}</>} title={<><span aria-hidden>{data.icon} </span>{t.title}</>} sub={t.subtitle}
      aside={<div className="rounded-2xl bg-white p-6 shadow-lg ring-1 ring-stone-200">
        <p className="mb-3 flex items-center gap-2 text-sm font-bold tracking-wide text-gold-700 uppercase"><Lock className="size-4" />{es ? 'Lo que vas a aprender' : 'What you will learn'}</p>
        <ul className="space-y-2.5">{t.headings.map((h) => <li key={h} className="flex gap-2 text-[15px] font-semibold text-stone-700"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-gold-600" />{h.replace(/^\d+\.\s*/, '')}</li>)}</ul>
      </div>}>
      <form onSubmit={submit} noValidate>
        <h2 className="mb-1 text-xl font-extrabold">{es ? '¿A dónde te la enviamos?' : 'Where should we send it?'}</h2>
        <p className="mb-5 text-sm text-stone-600">{es ? 'La ves al instante en esta página y te queda una copia para imprimir o guardar en PDF.' : 'You will see it right away on this page, ready to print or save as PDF.'}</p>
        <ContactFields lang={lang} v={v} set={setV} err={err} busy={busy} cta={es ? 'Ver mi guía gratis' : 'Get my free guide'} icon={<Download className="size-4" />} />
      </form>
    </PublicShell>
  );
}
