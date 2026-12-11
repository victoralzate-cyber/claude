import { useState } from 'react';
import clsx from 'clsx';
import { Copy } from 'lucide-react';
import { money } from '../lib/format';
import { Button, Card, Field, Input, MoneyInput, Tabs, copyText, useToast } from '../components/ui';
import { PageHeader } from '../components/bits';

const pmt = (P: number, ratePct: number, months: number) => { const r = ratePct / 100 / 12; return r ? (P * r) / (1 - Math.pow(1 + r, -months)) : P / months; };
const usePersist = <T,>(key: string, init: T) => {
  const [v, setV] = useState<T>(() => { try { return { ...init, ...JSON.parse(localStorage.getItem('tvl.calc.' + key) || '{}') }; } catch { return init; } });
  return [v, (n: T) => { setV(n); try { localStorage.setItem('tvl.calc.' + key, JSON.stringify(n)); } catch { /* ignore */ } }] as const;
};

export default function Calculators() {
  const [tab, setTab] = useState<'piti' | 'afford' | 'dscr' | 'flip' | 'refi'>('piti');
  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader title="Calculadoras" subtitle="Para llamadas con clientes y análisis de inversiones. Los resultados son estimados." />
      <Tabs className="mb-6" value={tab} onChange={setTab} tabs={[{ key: 'piti', label: 'Pago mensual' }, { key: 'afford', label: '¿Cuánto califico?' }, { key: 'dscr', label: 'DSCR' }, { key: 'flip', label: 'Fix & Flip' }, { key: 'refi', label: 'Refinanciamiento' }]} />
      {tab === 'piti' && <Piti />}{tab === 'afford' && <Afford />}{tab === 'dscr' && <Dscr />}{tab === 'flip' && <Flip />}{tab === 'refi' && <Refi />}
    </div>
  );
}

function Layout({ inputs, result, rows, note, summary }: { inputs: React.ReactNode; result: { label: string; value: string; tone?: 'good' | 'warn' | 'bad' }; rows: [string, string][]; note?: React.ReactNode; summary: string }) {
  const toast = useToast();
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
      <Card className="p-5"><div className="grid gap-4 sm:grid-cols-2">{inputs}</div></Card>
      <Card className="overflow-hidden border-ink-800 bg-ink-950 text-white lg:sticky lg:top-24 lg:self-start">
        <div className="p-6">
          <div className="text-sm text-stone-400">{result.label}</div>
          <div className={clsx('mt-1 font-display text-[44px] leading-none font-extrabold tabular', result.tone === 'bad' ? 'text-red-400' : result.tone === 'warn' ? 'text-amber-300' : 'text-gold-300')}>{result.value}</div>
          <dl className="mt-6 space-y-2.5 text-sm">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-ink-800 pb-2.5 last:border-0"><dt className="text-stone-400">{k}</dt><dd className="font-semibold tabular">{v}</dd></div>)}</dl>
          {note && <div className="mt-4 rounded-lg bg-ink-800 p-3 text-sm text-stone-300">{note}</div>}
          <Button size="sm" className="mt-5 w-full border-ink-700 bg-ink-800 text-white hover:bg-ink-700" icon={<Copy className="size-4" />} onClick={() => copyText(summary, toast)}>Copiar resumen para el cliente</Button>
        </div>
      </Card>
    </div>
  );
}
const NumIn = ({ label, value, onChange, step = '0.01', suffix }: { label: string; value: number; onChange: (n: number) => void; step?: string; suffix?: string }) => (
  <Field label={label}><div className="relative"><Input type="number" step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="tabular" />{suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-stone-400">{suffix}</span>}</div></Field>
);
const M = ({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) => <Field label={label}><MoneyInput value={value} onChange={(v) => onChange(v ?? 0)} /></Field>;

function Piti() {
  const [s, set] = usePersist('piti', { price: 350000, downPct: 3.5, rate: 6.75, years: 30, tax: 4200, ins: 1800, pmi: 0.55, hoa: 0 });
  const loan = s.price * (1 - s.downPct / 100);
  const pi = pmt(loan, s.rate, s.years * 12);
  const mi = s.downPct < 20 ? (loan * s.pmi) / 100 / 12 : 0;
  const total = pi + s.tax / 12 + s.ins / 12 + mi + s.hoa;
  const u = (k: keyof typeof s) => (v: number) => set({ ...s, [k]: v });
  return <Layout
    inputs={<><M label="Precio de la casa" value={s.price} onChange={u('price')} /><NumIn label="Down payment" value={s.downPct} onChange={u('downPct')} suffix="%" />
      <NumIn label="Tasa de interés" value={s.rate} onChange={u('rate')} suffix="%" step="0.125" /><NumIn label="Plazo" value={s.years} onChange={u('years')} suffix="años" step="1" />
      <M label="Impuestos de propiedad (año)" value={s.tax} onChange={u('tax')} /><M label="Seguro (año)" value={s.ins} onChange={u('ins')} />
      <NumIn label="PMI / MIP anual" value={s.pmi} onChange={u('pmi')} suffix="%" /><M label="HOA (mes)" value={s.hoa} onChange={u('hoa')} /></>}
    result={{ label: 'Pago mensual estimado', value: money(total) }}
    rows={[['Monto del préstamo', money(loan)], ['Down payment', money(s.price - loan)], ['Capital + interés', money(pi)], ['Impuestos', money(s.tax / 12)], ['Seguro', money(s.ins / 12)], ['PMI / MIP', money(mi)], ['HOA', money(s.hoa)]]}
    summary={`Casa de ${money(s.price)} con ${s.downPct}% de enganche (${money(s.price - loan)}), tasa ${s.rate}% a ${s.years} años: pago estimado ${money(total)}/mes (capital e interés ${money(pi)}, impuestos ${money(s.tax / 12)}, seguro ${money(s.ins / 12)}${mi ? `, PMI ${money(mi)}` : ''}). Estimado sujeto a aprobación.`}
  />;
}

function Afford() {
  const [s, set] = usePersist('afford', { income: 7500, debts: 600, dti: 45, rate: 6.75, downPct: 3.5, taxIns: 1.6 });
  const maxHousing = (s.income * s.dti) / 100 - s.debts;
  // Solve price where P&I + taxes/insurance (as % of price yearly) = maxHousing
  const r = s.rate / 100 / 12, n = 360;
  const factor = r / (1 - Math.pow(1 + r, -n));
  const price = maxHousing > 0 ? maxHousing / ((1 - s.downPct / 100) * factor + s.taxIns / 100 / 12) : 0;
  const u = (k: keyof typeof s) => (v: number) => set({ ...s, [k]: v });
  return <Layout
    inputs={<><M label="Ingreso bruto mensual" value={s.income} onChange={u('income')} /><M label="Deudas mensuales (carro, tarjetas, préstamos)" value={s.debts} onChange={u('debts')} />
      <NumIn label="DTI máximo del programa" value={s.dti} onChange={u('dti')} suffix="%" step="1" /><NumIn label="Tasa de interés" value={s.rate} onChange={u('rate')} suffix="%" step="0.125" />
      <NumIn label="Down payment" value={s.downPct} onChange={u('downPct')} suffix="%" /><NumIn label="Impuestos + seguro (anual, % del precio)" value={s.taxIns} onChange={u('taxIns')} suffix="%" /></>}
    result={{ label: 'Precio máximo aproximado', value: money(Math.max(price, 0)), tone: price > 0 ? 'good' : 'bad' }}
    rows={[['Pago máximo de vivienda', money(Math.max(maxHousing, 0)) + '/mes'], ['Monto del préstamo', money(price * (1 - s.downPct / 100))], ['Down payment', money(price * s.downPct / 100)], ['DTI usado', s.dti + '%']]}
    note="FHA suele permitir DTI de hasta 50–57% con factores compensatorios; convencional hasta ~50%. Non-QM varía por lender."
    summary={`Con ingreso de ${money(s.income)}/mes y deudas de ${money(s.debts)}/mes podrías calificar para una casa de hasta ~${money(price)} (pago máximo ~${money(maxHousing)}/mes, ${s.downPct}% de enganche). Estimado sujeto a aprobación de crédito.`}
  />;
}

function Dscr() {
  const [s, set] = usePersist('dscr', { price: 320000, downPct: 25, rate: 7.5, rent: 2800, tax: 4000, ins: 2200, hoa: 0, io: 0 });
  const loan = s.price * (1 - s.downPct / 100);
  const pi = s.io ? (loan * s.rate) / 100 / 12 : pmt(loan, s.rate, 360);
  const pitia = pi + s.tax / 12 + s.ins / 12 + s.hoa;
  const d = s.rent / pitia;
  const cash = s.rent - pitia;
  const u = (k: keyof typeof s) => (v: number) => set({ ...s, [k]: v });
  return <Layout
    inputs={<><M label="Precio de compra" value={s.price} onChange={u('price')} /><NumIn label="Down payment" value={s.downPct} onChange={u('downPct')} suffix="%" />
      <NumIn label="Tasa" value={s.rate} onChange={u('rate')} suffix="%" step="0.125" /><M label="Renta mensual de mercado" value={s.rent} onChange={u('rent')} />
      <M label="Impuestos (año)" value={s.tax} onChange={u('tax')} /><M label="Seguro (año)" value={s.ins} onChange={u('ins')} />
      <M label="HOA (mes)" value={s.hoa} onChange={u('hoa')} />
      <Field label="Tipo de pago"><select className="h-10 w-full rounded-lg border border-stone-300 px-3" value={s.io} onChange={(e) => set({ ...s, io: Number(e.target.value) })}><option value={0}>Amortizado 30 años</option><option value={1}>Interest only</option></select></Field></>}
    result={{ label: 'DSCR', value: d.toFixed(2) + 'x', tone: d >= 1.25 ? 'good' : d >= 1 ? 'warn' : 'bad' }}
    rows={[['Préstamo', money(loan)], ['PITIA mensual', money(pitia)], ['Flujo mensual', money(cash)], ['Cash-on-cash (aprox.)', s.price ? ((cash * 12) / (s.price * s.downPct / 100 + s.price * 0.03) * 100).toFixed(1) + '%' : '—']]}
    note={d >= 1.25 ? '✅ Ratio fuerte: mejores tasas y más opciones de lenders.' : d >= 1 ? '🟡 Califica con la mayoría de programas DSCR (≥1.00).' : '🔴 Bajo 1.00: considera más down payment, interest only o un programa "no-ratio".'}
    summary={`Propiedad de ${money(s.price)} con ${s.downPct}% de down, renta de ${money(s.rent)}/mes: DSCR ${d.toFixed(2)}x, PITIA ${money(pitia)}/mes, flujo ${money(cash)}/mes.`}
  />;
}

function Flip() {
  const [s, set] = usePersist('flip', { buy: 200000, rehab: 50000, arv: 340000, ltc: 90, rehabPct: 100, rate: 11, points: 2, months: 6, closeBuy: 2, sell: 8, holding: 600 });
  const loanBuy = Math.min(s.buy * (s.ltc / 100), s.arv * 0.75);
  const loanRehab = s.rehab * (s.rehabPct / 100);
  const loan = loanBuy + loanRehab;
  const interest = (loan * s.rate) / 100 / 12 * s.months;
  const pts = (loan * s.points) / 100;
  const buyCosts = (s.buy * s.closeBuy) / 100;
  const sellCosts = (s.arv * s.sell) / 100;
  const holding = s.holding * s.months;
  const totalCost = s.buy + s.rehab + interest + pts + buyCosts + sellCosts + holding;
  const profit = s.arv - totalCost;
  const cash = s.buy - loanBuy + s.rehab - loanRehab + pts + buyCosts + holding + interest;
  const roi = cash > 0 ? (profit / cash) * 100 : 0;
  const mao = s.arv * 0.7 - s.rehab;
  const u = (k: keyof typeof s) => (v: number) => set({ ...s, [k]: v });
  return <Layout
    inputs={<><M label="Precio de compra" value={s.buy} onChange={u('buy')} /><M label="Remodelación" value={s.rehab} onChange={u('rehab')} />
      <M label="ARV (valor después de remodelar)" value={s.arv} onChange={u('arv')} /><NumIn label="Meses del proyecto" value={s.months} onChange={u('months')} step="1" />
      <NumIn label="LTC compra" value={s.ltc} onChange={u('ltc')} suffix="%" step="1" /><NumIn label="% remodelación financiada" value={s.rehabPct} onChange={u('rehabPct')} suffix="%" step="1" />
      <NumIn label="Tasa" value={s.rate} onChange={u('rate')} suffix="%" step="0.25" /><NumIn label="Puntos" value={s.points} onChange={u('points')} suffix="%" step="0.25" />
      <NumIn label="Costos de cierre compra" value={s.closeBuy} onChange={u('closeBuy')} suffix="%" /><NumIn label="Costos de venta (comisión + cierre)" value={s.sell} onChange={u('sell')} suffix="%" />
      <M label="Costos de tenencia por mes (seguro, utilities, tax)" value={s.holding} onChange={u('holding')} /></>}
    result={{ label: 'Ganancia neta estimada', value: money(profit), tone: profit > s.arv * 0.1 ? 'good' : profit > 0 ? 'warn' : 'bad' }}
    rows={[['Oferta máxima (regla 70%)', money(mao)], ['Préstamo total', money(loan)], ['Cash necesario', money(cash)], ['Intereses', money(interest)], ['Puntos', money(pts)], ['Costos de venta', money(sellCosts)], ['ROI sobre cash', roi.toFixed(1) + '%'], ['Margen sobre ARV', ((profit / s.arv) * 100).toFixed(1) + '%']]}
    note={s.buy > mao ? `⚠️ El precio de compra supera la regla del 70% por ${money(s.buy - mao)}.` : '✅ El precio de compra está dentro de la regla del 70%.'}
    summary={`Fix & Flip: compra ${money(s.buy)}, remodelación ${money(s.rehab)}, ARV ${money(s.arv)}, ${s.months} meses. Préstamo ${money(loan)}, cash necesario ${money(cash)}, ganancia estimada ${money(profit)} (ROI ${roi.toFixed(0)}%).`}
  />;
}

function Refi() {
  const [s, set] = usePersist('refi', { balance: 300000, curRate: 7.75, remaining: 336, newRate: 6.5, term: 30, costs: 6000, cashout: 0 });
  const cur = pmt(s.balance, s.curRate, s.remaining);
  const newLoan = s.balance + s.costs + s.cashout;
  const nw = pmt(newLoan, s.newRate, s.term * 12);
  const save = cur - nw;
  const be = save > 0 ? Math.ceil(s.costs / save) : null;
  const u = (k: keyof typeof s) => (v: number) => set({ ...s, [k]: v });
  return <Layout
    inputs={<><M label="Balance actual" value={s.balance} onChange={u('balance')} /><NumIn label="Tasa actual" value={s.curRate} onChange={u('curRate')} suffix="%" step="0.125" />
      <NumIn label="Meses restantes" value={s.remaining} onChange={u('remaining')} step="1" /><NumIn label="Nueva tasa" value={s.newRate} onChange={u('newRate')} suffix="%" step="0.125" />
      <NumIn label="Nuevo plazo" value={s.term} onChange={u('term')} suffix="años" step="1" /><M label="Costos de cierre (financiados)" value={s.costs} onChange={u('costs')} />
      <M label="Cash-out" value={s.cashout} onChange={u('cashout')} /></>}
    result={{ label: save >= 0 ? 'Ahorro mensual' : 'Aumento mensual', value: money(Math.abs(save)), tone: save > 0 ? 'good' : 'warn' }}
    rows={[['Pago actual (P&I)', money(cur)], ['Pago nuevo (P&I)', money(nw)], ['Nuevo préstamo', money(newLoan)], ['Recuperas costos en', be ? `${be} meses` : '—'], ['Cash-out recibido', money(s.cashout)]]}
    note={be && be <= 36 ? '✅ Recuperas los costos en menos de 3 años.' : save <= 0 && s.cashout ? 'El pago sube, pero recibe cash. Evalúa el uso del dinero (deudas caras, inversión).' : 'Revisa si el cliente planea quedarse en la casa más tiempo que el punto de equilibrio.'}
    summary={`Refinanciando ${money(s.balance)} de ${s.curRate}% a ${s.newRate}%: pago de ${money(cur)} a ${money(nw)} (${save >= 0 ? 'ahorro' : 'aumento'} de ${money(Math.abs(save))}/mes)${be ? `, recuperas costos en ${be} meses` : ''}${s.cashout ? `, con ${money(s.cashout)} de cash-out` : ''}.`}
  />;
}
