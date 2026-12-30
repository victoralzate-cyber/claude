// Signals that tell the team where to spend the day:
//  1. Lead heat (1–100): the intake profile plus what the client actually does (replies, documents, portal, calls).
//  2. Realtor ranking: who refers, who closes, who went quiet (with a reminder task to call them).
//  3. Monitor: checks the system every 5 minutes and alerts the admins when something breaks or recovers;
//     MONITOR_PING_URL (Entorno) pings an outside service so a full outage is caught too.
import { db, getSettings } from './db.js';
import { config } from './config.js';
import { scoreLead } from './funnels.js';
import { notifyUser } from './pro.js';
import { sendNotice } from './notify.js';
import { systemStatus } from './status.js';
import { beat, beatError } from './heartbeat.js';

const EARLY = ['lead', 'contacted', 'prequal', 'application', 'preapproved'];
const STAGE_PTS = { lead: 0, contacted: 4, prequal: 8, application: 12, preapproved: 15 };
const hoursSince = (iso) => (iso ? (Date.now() - new Date(String(iso).replace(' ', 'T') + 'Z').getTime()) / 36e5 : Infinity);
const when = (h) => (h < 1 ? 'hace menos de 1 h' : h < 24 ? `hace ${Math.round(h)} h` : `hace ${Math.round(h / 24)} días`);

// ------------------------------------------------------------------ 1. lead heat
/** Score and reasons for one loan. Reasons are short, positive first, so the LO knows why to call. */
export function heatOf(loanId) {
  const l = db.prepare(`SELECT l.*, b.phone, b.email, b.opt_out, b.source AS b_source, b.referred_by_partner_id FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?`).get(loanId);
  if (!l) return null;
  const plus = [], minus = [];
  let s = 0;
  // profile from the intake (timeline, credit, down payment, contact data)
  const intake = l.lead_score ?? scoreLead({ credit_score: l.credit_score, price: l.purchase_price, down_payment: l.down_payment, purpose: l.purpose, phone: l.phone, email: l.email });
  s += Math.round(intake * 0.4);
  if (intake >= 65) plus.push(`Perfil fuerte al llegar (${intake}/100)`);

  const msgs = db.prepare(`SELECT SUM(direction = 'in') inb, SUM(direction = 'in' AND created_at >= datetime('now','-14 days')) in14,
      MAX(CASE WHEN direction = 'in' THEN created_at END) last_in,
      SUM(direction = 'out' AND created_at >= datetime('now','-30 days')) out30 FROM messages WHERE loan_id = ?`).get(l.id);
  const in14 = msgs.in14 || 0, hIn = hoursSince(msgs.last_in);
  s += Math.min(3, in14) * 6;
  if (hIn <= 48) { s += 12; plus.push(`Respondió ${when(hIn)}`); } else if (in14) plus.push(`${in14} mensaje(s) suyos en 2 semanas`);

  const docs = db.prepare("SELECT COUNT(*) n, SUM(created_at >= datetime('now','-14 days')) n14 FROM files WHERE loan_id = ? AND uploaded_by = 'borrower'").get(l.id);
  if (docs.n14) { s += 10; plus.push(`Subió ${docs.n14} documento(s) recientemente`); } else if (docs.n) s += 5;

  const hPortal = hoursSince(l.portal_seen_at);
  if (hPortal <= 7 * 24) { s += (l.portal_views || 0) >= 3 ? 10 : 6; plus.push(`Abrió su portal ${when(hPortal)}${l.portal_views > 1 ? ` (${l.portal_views} veces)` : ''}`); }

  const talk = db.prepare("SELECT COUNT(*) n FROM calls WHERE loan_id = ? AND duration >= 60 AND created_at >= datetime('now','-30 days')").get(l.id).n;
  if (talk) { s += 5; plus.push('Habló contigo por teléfono este mes'); }

  s += STAGE_PTS[l.stage] ?? 0;
  if ((STAGE_PTS[l.stage] ?? 0) >= 8) plus.push(`Etapa: ${{ prequal: 'pre-calificación', application: 'aplicación', preapproved: 'pre-aprobado' }[l.stage]}`);

  if (l.realtor_id || l.referred_by_partner_id) { s += 8; plus.push('Lo refirió un Realtor'); } else if (/refer|referid/i.test(`${l.source || ''} ${l.b_source || ''}`)) { s += 8; plus.push('Viene referido'); } else if (/web|apply|funnel|landing/i.test(`${l.source || ''} ${l.funnel || ''}`)) s += 3;

  const hAge = hoursSince(l.created_at);
  if (hAge <= 24) { s += 10; plus.push('Lead nuevo de hoy: llámalo en menos de 5 minutos'); } else if (hAge <= 72) s += 5;

  if ((msgs.out30 || 0) >= 4 && !msgs.inb) { s -= 12; minus.push(`No ha respondido a ${msgs.out30} mensajes`); }
  const hTouch = Math.min(hIn, hPortal, docs.n ? hoursSince(db.prepare("SELECT MAX(created_at) at FROM files WHERE loan_id = ? AND uploaded_by = 'borrower'").get(l.id).at) : Infinity);
  if (hAge > 45 * 24 && hTouch > 45 * 24) { s -= 10; minus.push('Sin señales del cliente en más de 45 días'); }
  if (l.opt_out) minus.push('Pidió no recibir mensajes (STOP): solo llamada si te autorizó');

  return { score: Math.max(1, Math.min(100, Math.round(s))), reasons: [...plus.slice(0, 4), ...minus.slice(0, 2)] };
}
export const heatLabel = (n) => (n == null ? null : n >= 50 ? 'hot' : n >= 30 ? 'warm' : 'cold');

/** Recomputes every active early-stage loan (cheap: a few indexed queries each). */
export function refreshHeat({ olderThanMin = 0 } = {}) {
  const ids = db.prepare(`SELECT id FROM loans WHERE status = 'active' AND stage IN (${EARLY.map(() => '?').join(',')})
    AND (heat_at IS NULL OR heat_at < datetime('now', ?))`).all(...EARLY, `-${olderThanMin} minutes`).map((r) => r.id);
  const up = db.prepare("UPDATE loans SET heat = ?, heat_reasons = ?, heat_at = datetime('now') WHERE id = ?");
  db.transaction(() => { for (const id of ids) { const h = heatOf(id); if (h) up.run(h.score, JSON.stringify(h.reasons), id); } })();
  return ids.length;
}

/** "Llamar primero": the hottest open leads, mine first for an LO. Leads already called today go to the end. */
export function callFirst(user, limit = 10) {
  refreshHeat({ olderThanMin: 30 });
  const mine = user.role === 'lo' ? 'AND l.lo_id = ?' : '';
  const rows = db.prepare(`SELECT l.id, l.number, l.stage, l.program, l.heat, l.heat_reasons, l.created_at, b.first_name, b.last_name, b.phone, b.opt_out,
      (SELECT MAX(created_at) FROM calls c WHERE c.loan_id = l.id) AS last_call,
      (SELECT MAX(created_at) FROM messages m WHERE m.loan_id = l.id AND m.direction = 'out' AND m.user_id IS NOT NULL) AS last_out,
      (SELECT MAX(created_at) FROM messages m WHERE m.loan_id = l.id AND m.direction = 'in') AS last_in
    FROM loans l JOIN borrowers b ON b.id = l.borrower_id
    WHERE l.status = 'active' AND l.stage IN (${EARLY.map(() => '?').join(',')}) ${mine}
    ORDER BY l.heat DESC, last_in DESC LIMIT 60`).all(...EARLY, ...(mine ? [user.id] : []));
  const today = new Date().toISOString().slice(0, 10);
  const list = rows.map((r) => {
    const touched = [r.last_call, r.last_out].filter(Boolean).sort().pop() || null;
    return { ...r, heat_reasons: JSON.parse(r.heat_reasons || '[]'), label: heatLabel(r.heat), last_touch: touched, done_today: !!touched && touched.slice(0, 10) === today && !(r.last_in && r.last_in > touched) };
  });
  list.sort((a, b) => Number(a.done_today) - Number(b.done_today) || b.heat - a.heat);
  return { leads: list.slice(0, limit), total: rows.length, hot: rows.filter((r) => r.heat >= 50).length };
}

// ------------------------------------------------------------------ 2. Realtor ranking
/** Every Realtor with referrals, closings, volume, conversion and days since the last referral. */
export function realtorRanking() {
  const days = Number(getSettings().realtor_nudge_days || 45);
  const rows = db.prepare(`SELECT p.id, p.name, p.company, p.phone, p.email, p.created_at, p.nudged_at,
      COUNT(l.id) AS referred,
      SUM(l.created_at >= datetime('now','-365 days')) AS referred_12m,
      SUM(l.status = 'closed') AS closed,
      SUM(l.status = 'closed' AND COALESCE(l.funded_date, l.updated_at) >= date('now','-365 days')) AS closed_12m,
      COALESCE(SUM(CASE WHEN l.status = 'closed' THEN l.amount END), 0) AS volume,
      COALESCE(SUM(CASE WHEN l.status = 'closed' AND COALESCE(l.funded_date, l.updated_at) >= date('now','-365 days') THEN l.amount END), 0) AS volume_12m,
      SUM(l.status = 'active') AS active,
      MAX(l.created_at) AS last_referral
    FROM partners p LEFT JOIN loans l ON l.realtor_id = p.id
    WHERE p.type = 'realtor' GROUP BY p.id`).all();
  const out = rows.map((r) => {
    const quiet = r.last_referral ? Math.floor(hoursSince(r.last_referral) / 24) : null;
    const conv = r.referred ? Math.round((r.closed / r.referred) * 100) : 0;
    // points: recent closings weigh most, then recent referrals, then lifetime volume
    const points = r.closed_12m * 30 + r.referred_12m * 10 + Math.min(30, r.volume / 100000) + (r.active || 0) * 5;
    const status = !r.referred ? 'new' : quiet != null && quiet > days ? 'quiet' : r.closed_12m >= 3 || r.referred_12m >= 6 ? 'top' : 'active';
    return { ...r, conversion: conv, days_quiet: quiet, points: Math.round(points), status };
  }).sort((a, b) => b.points - a.points || b.volume - a.volume);
  out.forEach((r, i) => { r.rank = i + 1; });
  const sum = (k) => out.reduce((a, r) => a + (r[k] || 0), 0);
  return {
    realtors: out, nudge_days: days,
    totals: { realtors: out.length, referred_12m: sum('referred_12m'), closed_12m: sum('closed_12m'), volume_12m: sum('volume_12m'), quiet: out.filter((r) => r.status === 'quiet').length },
  };
}

/** Daily: a task to call each Realtor who used to refer and went quiet (once per quiet period, at most every 30 days). */
export function nudgeQuietRealtors() {
  const s = getSettings();
  if (s.realtor_nudge === '0') return 0;
  const days = Number(s.realtor_nudge_days || 45);
  const lo = db.prepare("SELECT id FROM users WHERE active = 1 AND role IN ('lo','admin') ORDER BY role = 'lo' DESC, id LIMIT 1").get();
  let n = 0;
  for (const r of realtorRanking().realtors) {
    if (r.status !== 'quiet' || (r.nudged_at && hoursSince(r.nudged_at) < 30 * 24)) continue;
    const owner = db.prepare('SELECT lo_id FROM loans WHERE realtor_id = ? AND lo_id IS NOT NULL ORDER BY id DESC LIMIT 1').get(r.id)?.lo_id ?? lo?.id ?? null;
    const notes = `Te refirió ${r.referred} cliente(s)${r.closed ? ` y cerraron ${r.closed}` : ''}. Su último referido fue hace ${r.days_quiet} días.\nIdeas: invítalo a un café, ofrécele un flyer con tu logo y el suyo, o un taller para sus compradores.`;
    db.prepare("INSERT INTO tasks (title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,date('now'),'normal',?,1)").run(`🤝 Llamar a ${r.name}: lleva ${r.days_quiet} días sin referirte`, notes, owner);
    db.prepare("UPDATE partners SET nudged_at = datetime('now') WHERE id = ?").run(r.id);
    if (owner) notifyUser(owner, { title: `🤝 ${r.name} lleva ${r.days_quiet} días sin referirte`, body: 'Te dejé una tarea para llamarle hoy.', url: `/partners/${r.id}` });
    n++;
  }
  return n;
}

// ------------------------------------------------------------------ 3. monitor
const MON_KEYS = ['https', 'key', 'disk', 'db', 'scheduler', 'backup', 'email', 'sms', 'whatsapp', 'wa_webhook'];
const monState = () => { try { return JSON.parse(getSettings().monitor_state || '{}'); } catch { return {}; } };
const saveSetting = (k, v) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, v);

/** Who gets the alerts: the admins (push) plus the email / phone set in Ajustes → Estado del sistema. */
async function alertAdmins(title, body) {
  const s = getSettings();
  for (const u of db.prepare("SELECT id FROM users WHERE active = 1 AND role = 'admin'").all()) notifyUser(u.id, { title, body, url: '/settings/status' });
  const sent = [];
  if (s.monitor_email && await sendNotice('email', s.monitor_email, title, body)) sent.push('email');
  if (s.monitor_phone) {
    if (await sendNotice('whatsapp', s.monitor_phone, title, `${title}\n${body}`)) sent.push('whatsapp');
    else if (await sendNotice('sms', s.monitor_phone, title, `${title}\n${body}`.slice(0, 300))) sent.push('sms');
  }
  return sent;
}

/** Compares the system checks with the last run: alerts on new errors and on recoveries (never twice for the same error). */
export async function runMonitor({ force = false } = {}) {
  const s = getSettings();
  if (s.monitor_enabled === '0' && !force) return { skipped: true };
  const st = systemStatus();
  const prev = monState();
  const now = {}; const broke = []; const fixed = [];
  for (const c of st.checks.filter((x) => MON_KEYS.includes(x.key))) {
    now[c.key] = c.state;
    if (c.state === 'error' && prev[c.key] !== 'error') broke.push(c);
    if (prev[c.key] === 'error' && c.state !== 'error') fixed.push(c);
  }
  saveSetting('monitor_state', JSON.stringify(now));
  const company = s.company_name || 'CRM';
  const events = [];
  if (broke.length) {
    const body = broke.map((c) => `• ${c.label}: ${c.detail}${c.fix ? `\n  Solución: ${c.fix}` : ''}`).join('\n');
    const via = await alertAdmins(`🚨 ${company}: ${broke.length === 1 ? broke[0].label + ' falló' : broke.length + ' problemas en el CRM'}`, body);
    for (const c of broke) events.push(['error', c.label, c.detail, via.join(',')]);
  }
  if (fixed.length) {
    const via = await alertAdmins(`✅ ${company}: ${fixed.map((c) => c.label).join(', ')} ya funciona`, 'Se resolvió solo o con tu cambio. No necesitas hacer nada más.');
    for (const c of fixed) events.push(['ok', c.label, 'Recuperado', via.join(',')]);
  }
  const ins = db.prepare('INSERT INTO monitor_events (state, label, detail, sent_via) VALUES (?,?,?,?)');
  for (const e of events) ins.run(...e);
  saveSetting('monitor_last', new Date().toISOString());
  return { broke: broke.length, fixed: fixed.length };
}

/** Outside watchdog: pings MONITOR_PING_URL (Healthchecks.io, Better Stack, Cronitor…). If the pings stop, that service alerts you. */
async function pingOutside() {
  const url = config.monitorPingUrl;
  if (!url) return;
  try { await fetch(url, { method: 'GET', signal: AbortSignal.timeout(10e3) }); saveSetting('monitor_ping_last', new Date().toISOString()); }
  catch (e) { saveSetting('monitor_ping_error', `${new Date().toISOString()} ${String(e.message).slice(0, 120)}`); }
}

export function monitorInfo() {
  const s = getSettings();
  return {
    enabled: s.monitor_enabled !== '0', email: s.monitor_email || '', phone: s.monitor_phone || '', last: s.monitor_last || null,
    ping: { configured: !!config.monitorPingUrl, last: s.monitor_ping_last || null, error: s.monitor_ping_error || null },
    health_url: `${config.publicUrl}/api/health`,
    events: db.prepare('SELECT * FROM monitor_events ORDER BY id DESC LIMIT 20').all(),
    state: monState(),
  };
}

export function startSignalsScheduler() {
  const five = async () => {
    beat('signals');
    try { await runMonitor(); await pingOutside(); } catch (e) { beatError('signals', e); console.error('monitor', e); }
  };
  const hourly = () => {
    try {
      refreshHeat({ olderThanMin: 50 });
      const h = new Date().getUTCHours();
      const today = new Date().toISOString().slice(0, 10);
      if (h >= 13 && getSettings().realtor_nudge_last !== today) { nudgeQuietRealtors(); saveSetting('realtor_nudge_last', today); }
      db.prepare("DELETE FROM monitor_events WHERE at < datetime('now','-90 days')").run();
    } catch (e) { console.error('signals hourly', e); }
  };
  setTimeout(five, 90e3).unref();
  setInterval(five, 5 * 60e3).unref();
  setTimeout(hourly, 40e3).unref();
  setInterval(hourly, 60 * 60e3).unref();
}
