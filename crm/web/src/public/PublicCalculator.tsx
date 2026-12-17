import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { ArrowRight, Calculator, Home, Phone, Share2, Wallet } from 'lucide-react';
import { api } from '../lib/api';
import { Logo } from '../components/Brand';
import { useBrand, brandLine } from '../lib/brand';

const pmt = (P: number, ratePct: number, months: number) => { const r = ratePct / 100 / 12; return r ? (P * r) / (1 - Math.pow(1 + r, -months)) : P / months; };
const money = (n: number) => (isFinite(n) ? n : 0).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const INP = 'h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-[16px] tabular outline-none focus:border-gold-500 focus:ring-3 focus:ring-gold-200/60';
function Num({ label, value, onChange, suffix, prefix, step = 1, hint }: { label: string; value: number; onChange: (n: number) => void; suffix?: string; prefix?: string; step?: number; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink-900">{label}</span>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-stone-400">{prefix}</span>}
        <input type="number" inputMode="decimal" step={step} min={0} value={value} onChange={(e) => onChange(Number(e.target.value))} className={clsx(INP, prefix && 'pl-8', suffix && 'pr-12')} />
        {suffix && <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-stone-400">{suffix}</span>}
      </div>
      {hint && <span className="mt-1 block text-xs text-stone-500">{hint}</span>}
    </label>
  );
}

const PROG = [
  { key: 'fha', es: 'FHA', en: 'FHA', down: 3.5, mi: 0.55, dti: 50 },
  { key: 'conv', es: 'Convencional', en: 'Conventional', down: 5, mi: 0.5, dti: 45 },
  { key: 'va', es: 'VA', en: 'VA', down: 0, mi: 0, dti: 50 },
  { key: 'inv', es: 'Inversión (DSCR)', en: 'Investment (DSCR)', down: 25, mi: 0, dti: 0 },
];
const T = {
  es: { title: 'Calculadora de hipoteca', sub: 'Descubre tu pago mensual y cuánto podrías comprar — en segundos.', pay: 'Pago mensual', afford: '¿Cuánto puedo comprar?', price: 'Precio de la casa', down: 'Enganche (down payment)', rate: 'Tasa estimada', program: 'Tipo de préstamo', taxes: 'Impuestos de propiedad (anual %)', ins: 'Seguro de la casa (año)', hoa: 'HOA (mes)', income: 'Ingreso bruto mensual del hogar', debts: 'Pagos mensuales de deudas', debtsHint: 'Carro, tarjetas, préstamos estudiantiles', est: 'Pago mensual estimado', max: 'Podrías comprar hasta', pi: 'Capital + interés', mi: 'Seguro hipotecario', ti: 'Impuestos + seguro', loan: 'Monto del préstamo', cash: 'Enganche', maxPay: 'Pago máximo recomendado', cta: 'Quiero mi pre-aprobación', ctaSub: 'Sin costo · Sin afectar tu crédito para empezar', share: 'Compartir resultado', copied: '¡Enlace copiado!', call: 'Llámanos', disc: 'Resultados estimados con fines educativos. No es una oferta de crédito ni un Loan Estimate. La tasa, el seguro hipotecario y la aprobación dependen de tu crédito, ingresos, la propiedad y el mercado.' },
  en: { title: 'Mortgage calculator', sub: 'See your monthly payment and how much home you could buy — in seconds.', pay: 'Monthly payment', afford: 'How much can I afford?', price: 'Home price', down: 'Down payment', rate: 'Estimated rate', program: 'Loan type', taxes: 'Property taxes (annual %)', ins: 'Home insurance (year)', hoa: 'HOA (month)', income: 'Gross monthly household income', debts: 'Monthly debt payments', debtsHint: 'Car, cards, student loans', est: 'Estimated monthly payment', max: 'You could buy up to', pi: 'Principal + interest', mi: 'Mortgage insurance', ti: 'Taxes + insurance', loan: 'Loan amount', cash: 'Down payment', maxPay: 'Max recommended payment', cta: 'Get pre-approved', ctaSub: 'Free · No credit impact to start', share: 'Share result', copied: 'Link copied!', call: 'Call us', disc: 'Estimates for educational purposes only. Not an offer of credit or a Loan Estimate. Rate, mortgage insurance and approval depend on your credit, income, property and market conditions.' },
};

export default function PublicCalculator() {
  const brand = useBrand();
  const q = new URLSearchParams(location.search);
  const embed = q.get('embed') === '1';
  const n = (k: string, d: number) => (q.has(k) && !isNaN(Number(q.get(k))) ? Number(q.get(k)) : d);
  const { data: info } = useQuery({ queryKey: ['public-info'], queryFn: () => api.get('/api/public/info') });
  const [lang, setLang] = useState<'es' | 'en'>(q.get('lang') === 'en' ? 'en' : 'es');
  const [mode, setMode] = useState<'pay' | 'afford'>(q.get('mode') === 'afford' ? 'afford' : 'pay');
  const [prog, setProg] = useState(PROG.find((p) => p.key === q.get('p'))?.key || 'fha');
  const P = PROG.find((p) => p.key === prog)!;
  const [v, setV] = useState({ price: n('price', 350000), down: n('down', P.down), rate: n('rate', 6.75), tax: n('tax', 1.2), ins: n('ins', 1800), hoa: n('hoa', 0), income: n('income', 7000), debts: n('debts', 500) });
  const [copied, setCopied] = useState(false);
  const t = T[lang];
  const set = (k: keyof typeof v) => (x: number) => setV({ ...v, [k]: x });
  useEffect(() => { document.title = `${t.title}${brand.company ? ' · ' + brand.company : ''}`; }, [t.title, brand.company]);

  const r = useMemo(() => {
    const loanFor = (price: number) => price * (1 - v.down / 100);
    if (mode === 'pay') {
      const loan = loanFor(v.price);
      const pi = pmt(loan, v.rate, 360);
      const mi = v.down < 20 ? loan * P.mi / 100 / 12 : 0;
      const ti = (v.price * v.tax / 100 + v.ins) / 12;
      return { headline: pi + mi + ti + v.hoa, loan, pi, mi, ti, price: v.price };
    }
    const dti = P.dti || 45;
    const maxPay = v.income * dti / 100 - v.debts;
    const r_ = v.rate / 100 / 12, f = r_ / (1 - Math.pow(1 + r_, -360));
    const perDollar = (1 - v.down / 100) * (f + (v.down < 20 ? P.mi / 100 / 12 : 0)) + v.tax / 100 / 12;
    const price = Math.max(0, (maxPay - v.ins / 12 - v.hoa) / perDollar);
    const loan = loanFor(price);
    return { headline: price, loan, pi: pmt(loan, v.rate, 360), mi: v.down < 20 ? loan * P.mi / 100 / 12 : 0, ti: (price * v.tax / 100 + v.ins) / 12, price, maxPay };
  }, [v, mode, P]);

  const shareUrl = () => {
    const u = new URL(location.origin + '/calculadora');
    Object.entries({ mode, p: prog, lang, ...v }).forEach(([k, x]) => u.searchParams.set(k, String(x)));
    return u.toString();
  };
  async function share() {
    const url = shareUrl();
    try {
      if (navigator.share) await navigator.share({ title: t.title, url });
      else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch { /* cancelled */ }
  }
  { const rp = new URLSearchParams(location.search).get('rp'); if (rp && /^\d+\.[\w-]{16}$/.test(rp)) sessionStorage.setItem('tvl-rp', rp); }
  const applyHref = `/apply?source=calculadora&lang=${lang}&goal=${prog === 'inv' ? 'invest' : 'buy'}&price=${Math.round(r.price)}&down=${Math.round(r.price * v.down / 100)}${mode === 'afford' ? `&income=${v.income}` : ''}${/^web-[a-z-]{2,30}$/.test(new URLSearchParams(location.search).get('from') || '') ? `&from=${new URLSearchParams(location.search).get('from')}` : ''}`;
  const company = info?.company;

  return (
    <div className={clsx('min-h-full', embed ? 'bg-white' : 'bg-canvas')}>
      {!embed && (
        <header className="relative overflow-hidden border-b-[3px] border-gold-500 bg-brand-navy text-white">
          <img src="/brand/mark.png" alt="" aria-hidden className="pointer-events-none absolute -right-16 -bottom-24 w-[380px] opacity-[0.05]" />
          <div className="relative mx-auto flex max-w-5xl items-center justify-center px-5 pt-7 pb-4"><Logo size="md" sub={null} />
            <div className="absolute top-5 right-5 flex rounded-lg bg-ink-800 p-0.5 text-xs">{(['es', 'en'] as const).map((k) => <button key={k} onClick={() => setLang(k)} className={clsx('rounded-md px-2.5 py-1 font-semibold uppercase', lang === k ? 'bg-gold-400 text-ink-950' : 'text-stone-400')}>{k}</button>)}</div>
          </div>
          <div className="relative mx-auto max-w-2xl px-5 pt-3 pb-20 text-center">
            <h1 className="text-[32px] leading-tight font-extrabold text-balance">{t.title}</h1>
            <p className="mt-2 text-stone-400">{t.sub}</p>
          </div>
        </header>
      )}
      <main className={clsx('relative z-10 mx-auto max-w-5xl px-5 pb-12', !embed && '-mt-12')}>
        <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
          <section className="rounded-2xl bg-white p-6 shadow-lg ring-1 ring-stone-200 sm:p-8">
            <div className="mb-6 grid grid-cols-2 rounded-xl bg-stone-100 p-1">
              {([['pay', t.pay, Calculator], ['afford', t.afford, Wallet]] as const).map(([k, l, I]) => (
                <button key={k} onClick={() => setMode(k)} className={clsx('flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition', mode === k ? 'bg-ink-950 text-white shadow' : 'text-stone-600 hover:text-ink-950')}><I className="size-4" />{l}</button>
              ))}
            </div>
            <div className="mb-5">
              <span className="mb-1.5 block text-sm font-semibold text-ink-900">{t.program}</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PROG.map((p) => <button key={p.key} onClick={() => { setProg(p.key); setV({ ...v, down: p.down }); }} className={clsx('h-11 rounded-xl border-2 text-sm font-semibold transition', prog === p.key ? 'border-gold-500 bg-gold-50 text-ink-950' : 'border-stone-200 text-stone-600 hover:border-stone-300')}>{p[lang]}</button>)}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {mode === 'pay' ? <Num label={t.price} value={v.price} onChange={set("price")} prefix="$" step={1000} /> : <><Num label={t.income} value={v.income} onChange={set("income")} prefix="$" step={100} /><Num label={t.debts} value={v.debts} onChange={set("debts")} prefix="$" step={50} hint={t.debtsHint} /></>}
              <Num label={t.down} value={v.down} onChange={set("down")} suffix="%" step={0.5} />
              <Num label={t.rate} value={v.rate} onChange={set("rate")} suffix="%" step={0.125} />
              <Num label={t.taxes} value={v.tax} onChange={set("tax")} suffix="%" step={0.1} />
              <Num label={t.ins} value={v.ins} onChange={set("ins")} prefix="$" step={100} />
              <Num label={t.hoa} value={v.hoa} onChange={set("hoa")} prefix="$" step={25} />
            </div>
          </section>

          <aside className="lg:sticky lg:top-6 lg:self-start">
            <div className="overflow-hidden rounded-2xl bg-brand-navy text-white shadow-xl">
              <div className="p-6">
                <div className="flex items-center gap-2 text-sm text-indigo-100/70">{mode === 'pay' ? <Calculator className="size-4" /> : <Home className="size-4" />}{mode === 'pay' ? t.est : t.max}</div>
                <div className="mt-1 font-display text-[46px] leading-none font-extrabold text-brand-gold tabular">{money(r.headline)}</div>
                {mode === 'pay' && <div className="mt-1 text-sm text-indigo-100/70">/ {lang === 'es' ? 'mes' : 'month'}</div>}
                <dl className="mt-6 space-y-2.5 text-sm">
                  {([mode === 'afford' ? [t.maxPay, money(r.maxPay || 0)] : null, [t.loan, money(r.loan)], [t.cash, money(r.price * v.down / 100)], [t.pi, money(r.pi)], [t.mi, r.mi ? money(r.mi) : '—'], [t.ti, money(r.ti)]].filter(Boolean) as [string, string][]).map(([k, x]) => (
                    <div key={k} className="flex justify-between gap-4 border-b border-white/10 pb-2.5 last:border-0"><dt className="text-indigo-100/70">{k}</dt><dd className="font-semibold tabular">{x}</dd></div>
                  ))}
                </dl>
              </div>
              <div className="border-t border-white/10 bg-ink-950/40 p-5">
                <a href={applyHref} className="flex h-13 items-center justify-center gap-2 rounded-xl bg-brand-gold px-5 py-3.5 text-[15px] font-bold text-ink-950 shadow-lg transition hover:brightness-105">{t.cta}<ArrowRight className="size-4" /></a>
                <div className="mt-2 text-center text-xs text-indigo-100/60">{t.ctaSub}</div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button onClick={share} className="flex h-10 items-center justify-center gap-1.5 rounded-lg bg-white/10 text-sm font-medium hover:bg-white/15"><Share2 className="size-4" />{copied ? t.copied : t.share}</button>
                  {company?.phone ? <a href={`tel:${company.phone.replace(/[^\d+]/g, '')}`} className="flex h-10 items-center justify-center gap-1.5 rounded-lg bg-white/10 text-sm font-medium hover:bg-white/15"><Phone className="size-4" />{t.call}</a> : <span />}
                </div>
              </div>
            </div>
          </aside>
        </div>
        <footer className="mx-auto mt-8 max-w-3xl text-center text-xs leading-relaxed text-stone-500">
          <p>{t.disc}</p>
          {company && <p className="mt-2">{[company.name, company.nmls && `NMLS #${company.nmls}`, company.phone, company.website].filter(Boolean).join(' · ')}</p>}
          {company?.disclaimer && <p className="mt-2">{company.disclaimer}</p>}
        </footer>
      </main>
    </div>
  );
}
