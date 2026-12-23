// Speed to lead (minutes until a person on the team first contacts a new lead) and return on marketing spend by lead source.
import { db } from './db.js';

const ms = (t) => (t ? new Date(String(t).replace(' ', 'T') + (String(t).includes('Z') ? '' : 'Z')).getTime() : null);

/**
 * One row per loan created in the range, with the minutes until the first human contact:
 * a message sent by a user, a call / WhatsApp / email / meeting logged by a user, a click-to-call, or moving the lead out of "lead".
 * Automatic replies (sequences, AI, WhatsApp assistant) do not count: they are measured apart as "auto".
 */
export function speedRows(from, to, loId = null) {
  const rows = db.prepare(`SELECT l.id, l.number, l.created_at, l.source, l.lo_id, l.stage, l.status, u.name AS lo_name, b.first_name, b.last_name,
      (SELECT MIN(m.created_at) FROM messages m WHERE m.loan_id = l.id AND m.direction = 'out' AND m.user_id IS NOT NULL AND m.created_at >= l.created_at) AS m1,
      (SELECT MIN(a.created_at) FROM activities a WHERE a.loan_id = l.id AND a.user_id IS NOT NULL AND a.type IN ('call','whatsapp','email','meeting','sms') AND a.created_at >= l.created_at) AS a1,
      (SELECT MIN(c.created_at) FROM calls c WHERE c.loan_id = l.id AND c.created_at >= l.created_at) AS c1,
      (SELECT MIN(h.at) FROM stage_history h WHERE h.loan_id = l.id AND h.from_stage = 'lead' AND h.user_id IS NOT NULL AND h.at >= l.created_at) AS h1,
      (SELECT MIN(m.created_at) FROM messages m WHERE m.loan_id = l.id AND m.direction = 'out' AND m.user_id IS NULL AND m.created_at >= l.created_at) AS auto1
    FROM loans l JOIN borrowers b ON b.id = l.borrower_id LEFT JOIN users u ON u.id = l.lo_id
    WHERE date(l.created_at) BETWEEN ? AND ? ${loId ? 'AND l.lo_id = ' + Number(loId) : ''} ORDER BY l.id DESC`).all(from, to);
  return rows.map((r) => {
    const first = [r.m1, r.a1, r.c1, r.h1].map(ms).filter(Boolean).sort((a, b) => a - b)[0] || null;
    const created = ms(r.created_at);
    return {
      id: r.id, number: r.number, name: `${r.first_name} ${r.last_name || ''}`.trim(), source: r.source || 'Sin dato', lo_id: r.lo_id, lo_name: r.lo_name || 'Sin asignar',
      created_at: r.created_at, minutes: first ? Math.max(0, Math.round((first - created) / 6e4)) : null,
      waiting: first ? null : Math.round((Date.now() - created) / 6e4), auto_minutes: r.auto1 ? Math.max(0, Math.round((ms(r.auto1) - created) / 6e4)) : null,
    };
  });
}

const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
function summarize(rows) {
  const done = rows.filter((r) => r.minutes != null).map((r) => r.minutes);
  const pct = (n) => (rows.length ? Math.round((n / rows.length) * 100) : null);
  return {
    leads: rows.length, contacted: done.length, median: median(done),
    avg: done.length ? Math.round(done.reduce((a, b) => a + b, 0) / done.length) : null,
    in5: pct(done.filter((m) => m <= 5).length), in60: pct(done.filter((m) => m <= 60).length), never: rows.length - done.length,
    auto: rows.filter((r) => r.auto_minutes != null).length,
  };
}

/** Speed-to-lead report: totals, ranking by Loan Officer, by source and the slowest / still waiting leads. */
export function speedReport(from, to, loId = null) {
  const rows = speedRows(from, to, loId);
  const group = (key) => Object.entries(rows.reduce((m, r) => { (m[r[key]] ??= []).push(r); return m; }, {}))
    .map(([k, rs]) => ({ key: k, ...summarize(rs) }));
  const byLo = group('lo_name').sort((a, b) => (a.median ?? 1e9) - (b.median ?? 1e9));
  return {
    totals: summarize(rows), byLo, bySource: group('source').sort((a, b) => b.leads - a.leads),
    waiting: rows.filter((r) => r.minutes == null).sort((a, b) => b.waiting - a.waiting).slice(0, 10),
    slowest: rows.filter((r) => r.minutes != null).sort((a, b) => b.minutes - a.minutes).slice(0, 10),
  };
}

// ---------------------------------------------------------------- marketing spend
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
export const spendList = (from = '0000-01', to = '9999-12') => db.prepare('SELECT * FROM marketing_spend WHERE month BETWEEN ? AND ? ORDER BY month DESC, source').all(from, to);
export function saveSpend({ month, source, amount, notes = null }, userId = null) {
  const src = String(source || '').trim().slice(0, 80);
  if (!MONTH.test(String(month || '')) || !src) throw new Error('Mes (AAAA-MM) y fuente son obligatorios');
  const amt = Math.max(0, Math.round(Number(amount) * 100) / 100 || 0);
  db.prepare(`INSERT INTO marketing_spend (month, source, amount, notes, created_by) VALUES (?,?,?,?,?)
    ON CONFLICT(month, source) DO UPDATE SET amount = excluded.amount, notes = excluded.notes`).run(month, src, amt, notes ? String(notes).slice(0, 300) : null, userId);
}
export const deleteSpend = (id) => db.prepare('DELETE FROM marketing_spend WHERE id = ?').run(Number(id));

/**
 * Return by source for a date range: leads, funded loans, volume, revenue, spend, cost per lead, cost per funded loan and ROI.
 * Spend counts every month that touches the range; sources match case-insensitively.
 */
export function roiBySource(from, to) {
  const loans = db.prepare(`SELECT COALESCE(NULLIF(TRIM(source), ''), 'Sin dato') AS source, status, amount, comp_bps, funded_date, created_at FROM loans WHERE date(created_at) BETWEEN ? AND ?`).all(from, to);
  const funded = db.prepare(`SELECT COALESCE(NULLIF(TRIM(source), ''), 'Sin dato') AS source, amount, comp_bps FROM loans WHERE status = 'closed' AND funded_date BETWEEN ? AND ?`).all(from, to);
  const spend = db.prepare('SELECT source, SUM(amount) amount FROM marketing_spend WHERE month BETWEEN ? AND ? GROUP BY lower(source)').all(from.slice(0, 7), to.slice(0, 7));
  const map = {};
  const row = (k) => (map[k.toLowerCase()] ??= { source: k, leads: 0, funded: 0, volume: 0, revenue: 0, spend: 0 });
  for (const l of loans) row(l.source).leads++;
  for (const l of funded) { const r = row(l.source); r.funded++; r.volume += l.amount || 0; r.revenue += l.amount && l.comp_bps ? (l.amount * l.comp_bps) / 1e4 : 0; }
  for (const s of spend) row(s.source).spend += s.amount || 0;
  const out = Object.values(map).map((r) => ({
    ...r, cpl: r.spend && r.leads ? r.spend / r.leads : null, cpf: r.spend && r.funded ? r.spend / r.funded : null,
    roi: r.spend ? Math.round(((r.revenue - r.spend) / r.spend) * 100) : null,
  })).sort((a, b) => b.spend - a.spend || b.leads - a.leads);
  const tot = out.reduce((t, r) => ({ leads: t.leads + r.leads, funded: t.funded + r.funded, volume: t.volume + r.volume, revenue: t.revenue + r.revenue, spend: t.spend + r.spend }), { leads: 0, funded: 0, volume: 0, revenue: 0, spend: 0 });
  return { rows: out, totals: { ...tot, cpl: tot.spend && tot.leads ? tot.spend / tot.leads : null, cpf: tot.spend && tot.funded ? tot.spend / tot.funded : null, roi: tot.spend ? Math.round(((tot.revenue - tot.spend) / tot.spend) * 100) : null } };
}
