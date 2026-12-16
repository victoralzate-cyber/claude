// Monthly equity report for closed clients: estimated home value, balance, equity, HELOC room and refinance savings.
// The value is an estimate (purchase price or appraisal grown by a yearly appreciation the LO sets, or a value the LO
// enters by hand). Emails carry the CAN-SPAM footer and unsubscribe link; a click on "quiero revisarlo" creates a hot task.
import { db, getSettings } from './db.js';
import { config } from './config.js';
import { token } from './crypto.js';
import { payment, localNow } from './growth.js';
import { channelsAvailable, sendBulkEmail } from './notify.js';
import { unsubscribeUrl, campaignFooter, dailyLimit, sentLast24h } from './campaigns.js';
import { logActivity } from './loans.js';
import { notifyUser } from './pro.js';

const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
const usd = (n) => '$' + Math.round(n || 0).toLocaleString('en-US');
const monthsBetween = (d, now = new Date()) => {
  if (!d) return 0;
  const a = new Date(d + 'T12:00:00Z');
  return Math.max(0, (now.getUTCFullYear() - a.getUTCFullYear()) * 12 + now.getUTCMonth() - a.getUTCMonth());
};
function balanceAfter(rate, months, principal, paid) {
  const r = rate / 1200;
  if (!r) return principal * (1 - paid / months);
  return (principal * ((1 + r) ** months - (1 + r) ** paid)) / ((1 + r) ** months - 1);
}

export const equitySettings = () => {
  const s = getSettings();
  return {
    enabled: s.equity_reports === '1', day: Math.min(28, Math.max(1, Number(s.equity_day) || 5)),
    appreciation: num(s.equity_appreciation) ?? 4, maxCltv: Math.min(90, Math.max(50, num(s.equity_max_cltv) ?? 80)),
    market: num(s.market_rate_30y), threshold: num(s.refi_threshold) ?? 0.75,
  };
};

/** Numbers for one closed loan. Returns null when there is not enough data (no amount or no value). */
export function equityOf(l, st = equitySettings()) {
  const base = l.appraised_value || l.purchase_price;
  const since = l.funded_date || l.closing_date;
  if (!l.amount || (!base && !l.home_value)) return null;
  const months = monthsBetween(since);
  const term = l.term_months || 360, paid = Math.min(term - 1, months);
  const value = l.home_value || base * (1 + st.appreciation / 100) ** (months / 12);
  const balance = l.rate ? balanceAfter(l.rate, term, l.amount, paid) : l.amount * (1 - paid / term);
  const equity = value - balance;
  const heloc = Math.max(0, value * (st.maxCltv / 100) - balance);
  let savings = null;
  if (st.market && l.rate && l.rate - st.market >= st.threshold) savings = Math.max(0, payment(l.rate, term - paid, balance) - payment(st.market, term - paid, balance));
  return {
    value: Math.round(value), value_source: l.home_value ? 'manual' : 'estimate', balance: Math.round(balance), equity: Math.round(equity),
    equity_pct: value ? Math.round((equity / value) * 100) : 0, heloc: Math.round(heloc), gained: base ? Math.round(value - base) : null,
    paid_down: Math.round(l.amount - balance), savings: savings != null ? Math.round(savings) : null, months, rate: l.rate, market: st.market,
  };
}

const CLOSED_SQL = `SELECT l.id, l.number, l.amount, l.rate, l.term_months, l.purchase_price, l.appraised_value, l.home_value, l.home_value_at, l.funded_date, l.closing_date,
    l.property_address, l.property_city, l.occupancy, l.lo_id, b.id AS borrower_id, b.first_name, b.last_name, b.email, b.language, b.opt_out, b.equity_off
  FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.status = 'closed'`;

/** Table for Crecimiento → Patrimonio. */
export function equityOverview() {
  const st = equitySettings();
  const month = localNow(getSettings().reminder_tz).date.slice(0, 7);
  const last = db.prepare('SELECT loan_id, month, status, sent_at, opened_at, clicked_at, token FROM equity_reports WHERE id IN (SELECT MAX(id) FROM equity_reports GROUP BY loan_id)').all();
  const lastBy = Object.fromEntries(last.map((r) => [r.loan_id, r]));
  const rows = db.prepare(CLOSED_SQL + ' ORDER BY l.funded_date DESC').all().map((l) => ({
    id: l.id, number: l.number, name: `${l.first_name} ${l.last_name}`.trim(), email: l.email, property: [l.property_address, l.property_city].filter(Boolean).join(', '),
    funded_date: l.funded_date || l.closing_date, home_value: l.home_value, home_value_at: l.home_value_at,
    can_send: !!l.email && !l.opt_out && !l.equity_off, opt_out: !!(l.opt_out || l.equity_off), calc: equityOf(l, st), last: lastBy[l.id] || null,
  }));
  const withCalc = rows.filter((r) => r.calc);
  return {
    settings: st, month, rows,
    totals: { clients: rows.length, equity: withCalc.reduce((a, r) => a + r.calc.equity, 0), heloc: withCalc.reduce((a, r) => a + r.calc.heloc, 0), refi: withCalc.filter((r) => r.calc.savings).length },
    sentThisMonth: db.prepare("SELECT COUNT(*) n FROM equity_reports WHERE month = ? AND status = 'sent'").get(month).n,
  };
}

export const reportUrl = (tok) => `${config.publicUrl}/patrimonio/${tok}`;

function emailBody(l, c, lang, link) {
  const es = lang !== 'en';
  const s = getSettings();
  const inv = l.occupancy === 'investment', casa = inv ? 'propiedad' : 'casa', home = inv ? 'property' : 'home';
  const lines = es ? [
    `Hola ${l.first_name},`, '',
    `Este es tu reporte de patrimonio del mes para ${l.property_address || `tu ${casa}`}:`, '',
    `🏡 Valor estimado de tu ${casa}: ${usd(c.value)}`,
    `💳 Saldo aproximado de tu préstamo: ${usd(c.balance)}`,
    `💰 Tu patrimonio (equity): ${usd(c.equity)} (${c.equity_pct}% de tu ${casa})`,
    c.gained > 0 ? `📈 Tu ${casa} ha ganado unos ${usd(c.gained)} desde que la compraste.` : null,
    c.heloc > 5000 ? `🔑 Podrías tener acceso a unos ${usd(c.heloc)} con un HELOC o cash-out, para remodelar, consolidar deudas o comprar tu próxima propiedad.` : null,
    c.savings ? `📉 Con la tasa de referencia de hoy (${c.market}%) podrías ahorrar unos ${usd(c.savings)} al mes refinanciando.` : null,
    '', `Mira tu reporte completo y dime si quieres revisarlo juntos: ${link}`, '',
    `Valores estimados con fines informativos: no es una tasación, una oferta ni un compromiso de préstamo. Sujeto a aprobación de crédito, tasación y costos de cierre.`, '',
    `Un abrazo,`, `${s.company_name}`,
  ] : [
    `Hi ${l.first_name},`, '',
    `Here is your monthly equity report for ${l.property_address || `your ${home}`}:`, '',
    `🏡 Estimated ${home} value: ${usd(c.value)}`,
    `💳 Approximate loan balance: ${usd(c.balance)}`,
    `💰 Your equity: ${usd(c.equity)} (${c.equity_pct}% of your ${home})`,
    c.gained > 0 ? `📈 Your ${home} has gained about ${usd(c.gained)} since you bought it.` : null,
    c.heloc > 5000 ? `🔑 You may have access to about ${usd(c.heloc)} through a HELOC or cash-out, to remodel, consolidate debt or buy your next property.` : null,
    c.savings ? `📉 With today's reference rate (${c.market}%) you could save about ${usd(c.savings)} a month by refinancing.` : null,
    '', `See your full report and let me know if you want to review it together: ${link}`, '',
    `Estimated values for information only: not an appraisal, an offer or a commitment to lend. Subject to credit approval, appraisal and closing costs.`, '',
    `Best,`, `${s.company_name}`,
  ];
  return lines.filter((x) => x !== null).join('\n');
}

/** Creates this month's pending reports (one per closed client that can receive email). */
export function queueEquityMonth(month, { loanIds = null } = {}) {
  const st = equitySettings();
  let n = 0;
  for (const l of db.prepare(CLOSED_SQL).all()) {
    if (loanIds && !loanIds.includes(l.id)) continue;
    if (!l.email || l.opt_out || l.equity_off) continue;
    const c = equityOf(l, st);
    if (!c) continue;
    const r = db.prepare('INSERT OR IGNORE INTO equity_reports (loan_id, month, token, data) VALUES (?,?,?,?)').run(l.id, month, 'q' + token(18), JSON.stringify(c));
    n += r.changes;
  }
  return n;
}

let sending = false;
/** Sends pending reports within the shared email daily limit. Picks up again on the next tick. */
export async function sendPendingEquity({ pace = Number(process.env.MAIL_PACE_MS) || 1500 } = {}) {
  if (sending || !channelsAvailable().email || !getSettings().company_address?.trim()) return 0;
  sending = true;
  let sent = 0;
  try {
    for (;;) {
      if (sentLast24h() + sent >= dailyLimit()) break;
      const r = db.prepare("SELECT e.*, b.first_name, b.email, b.language, b.opt_out, b.equity_off, b.id AS borrower_id, l.property_address, l.occupancy, l.lo_id FROM equity_reports e JOIN loans l ON l.id = e.loan_id JOIN borrowers b ON b.id = l.borrower_id WHERE e.status = 'pending' ORDER BY e.id LIMIT 1").get();
      if (!r) break;
      if (!r.email || r.opt_out || r.equity_off) { db.prepare("UPDATE equity_reports SET status = 'skipped' WHERE id = ?").run(r.id); continue; }
      const c = JSON.parse(r.data);
      const lang = r.language === 'en' ? 'en' : 'es';
      const unsub = unsubscribeUrl('b', r.borrower_id);
      const subject = lang === 'en' ? `🏡 Your home equity report: ${usd(c.equity)}` : `🏡 Tu reporte de patrimonio: ${usd(c.equity)} en tu ${r.occupancy === 'investment' ? 'propiedad' : 'casa'}`;
      const body = `${emailBody(r, c, lang, reportUrl(r.token))}\n\n—\n${campaignFooter(lang)}\n${lang === 'en' ? 'To stop receiving these emails' : 'Para no recibir más correos'}: ${unsub}`;
      const res = await sendBulkEmail({ to: r.email, subject, body, unsubscribe: unsub, track: { pixel: `${config.publicUrl}/api/public/patrimonio/${r.token}/o.gif`, link: (u) => u } });
      db.prepare("UPDATE equity_reports SET status = ?, error = ?, sent_at = datetime('now') WHERE id = ?").run(res.ok ? 'sent' : 'failed', res.error || null, r.id);
      if (res.ok) { sent++; logActivity(r.loan_id, 'email', `Reporte de patrimonio enviado: equity ${usd(c.equity)}${c.savings ? ` · refi ahorra ~${usd(c.savings)}/mes` : ''}`, { actor: 'Reporte de patrimonio' }); }
      if (pace) await new Promise((ok) => setTimeout(ok, pace));
    }
  } finally { sending = false; }
  return sent;
}

/** Daily: on the chosen day of the month, queue the month's reports; every tick, send what is pending. */
export async function runEquity({ force = false } = {}) {
  const st = equitySettings();
  const { date } = localNow(getSettings().reminder_tz);
  const month = date.slice(0, 7);
  let queued = 0;
  if (st.enabled && (force || Number(date.slice(8, 10)) >= st.day) && getSettings().equity_last_month !== month) {
    db.prepare("INSERT INTO settings (key, value) VALUES ('equity_last_month', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(month);
    queued = queueEquityMonth(month);
  }
  const sent = await sendPendingEquity();
  return { queued, sent };
}

/** Public report page data (by the token in the email). */
export function equityReport(tok) {
  if (!/^q[\w-]{20,40}$/.test(tok || '')) return null;
  const r = db.prepare(`SELECT e.*, b.first_name, b.language, l.property_address, l.property_city, l.occupancy, l.lo_id, u.name AS lo_name, u.phone AS lo_phone, u.email AS lo_email, u.nmls AS lo_nmls
    FROM equity_reports e JOIN loans l ON l.id = e.loan_id JOIN borrowers b ON b.id = l.borrower_id LEFT JOIN users u ON u.id = l.lo_id WHERE e.token = ?`).get(tok);
  if (!r) return null;
  db.prepare("UPDATE equity_reports SET opened_at = COALESCE(opened_at, datetime('now')) WHERE id = ?").run(r.id);
  const s = getSettings();
  return {
    month: r.month, first_name: r.first_name, lang: r.language === 'en' ? 'en' : 'es', property: [r.property_address, r.property_city].filter(Boolean).join(', '), calc: JSON.parse(r.data),
    lo: { name: r.lo_name, phone: r.lo_phone, email: r.lo_email, nmls: r.lo_nmls }, company: { name: s.company_name, phone: s.company_phone, nmls: s.company_nmls, disclaimer: s.disclaimer },
    asked: !!r.clicked_at, investment: r.occupancy === 'investment',
  };
}

const WANTS = { refi: 'revisar un refinanciamiento', heloc: 'sacar dinero de su equity (HELOC / cash-out)', buy: 'comprar su próxima propiedad', value: 'actualizar el valor de su casa' };
export function equityInterest(tok, want) {
  const r = /^q[\w-]{20,40}$/.test(tok || '') && db.prepare('SELECT e.id, e.loan_id, e.clicked_at, l.lo_id, b.first_name, b.last_name FROM equity_reports e JOIN loans l ON l.id = e.loan_id JOIN borrowers b ON b.id = l.borrower_id WHERE e.token = ?').get(tok);
  if (!r) return false;
  const what = WANTS[want] || 'hablar de su reporte';
  db.prepare("UPDATE equity_reports SET clicked_at = COALESCE(clicked_at, datetime('now')) WHERE id = ?").run(r.id);
  db.prepare("INSERT INTO tasks (loan_id, title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,date('now'),'high',?,1)")
    .run(r.loan_id, `🔥 ${r.first_name} quiere ${what} (reporte de patrimonio). Llamar hoy`, 'Lo pidió desde su reporte mensual de patrimonio.', r.lo_id);
  logActivity(r.loan_id, 'portal', `🔥 Desde su reporte de patrimonio: quiere ${what}`, { actor: 'Reporte de patrimonio' });
  notifyUser(r.lo_id, { title: `🔥 ${r.first_name} quiere ${what}`, body: 'Lo pidió desde su reporte de patrimonio', url: `/loans/${r.loan_id}` }).catch(() => {});
  return true;
}
