// Email campaigns over the company's own SMTP (Google Workspace): segments, a throttled sending queue
// that respects the daily limit, scheduled campaigns, the automatic monthly market report, email series
// (drip) per segment, and open / click / unsubscribe statistics. Every email carries the CAN-SPAM footer.
import crypto from 'node:crypto';
import { db, getSettings } from './db.js';
import { config } from './config.js';
import { token, signRef } from './crypto.js';
import { channelsAvailable, sendBulkEmail } from './notify.js';
import { logActivity } from './loans.js';
import { aiStatus, draftNewsletter } from './ai.js';
import { localNow } from './growth.js';
import { notifyUser } from './pro.js';
import { brand } from './brand.js';

// ---------- segments ----------
export const SEGMENTS = {
  clientes: { label: 'Clientes que ya cerraron', sql: "SELECT DISTINCT b.id, b.first_name, b.email FROM borrowers b JOIN loans l ON l.borrower_id = b.id WHERE l.status = 'closed'" },
  activos: { label: 'Clientes en proceso', sql: "SELECT DISTINCT b.id, b.first_name, b.email FROM borrowers b JOIN loans l ON l.borrower_id = b.id WHERE l.status IN ('active','on_hold') AND l.stage NOT IN ('lead','contacted')" },
  leads: { label: 'Leads y prospectos', sql: "SELECT DISTINCT b.id, b.first_name, b.email FROM borrowers b JOIN loans l ON l.borrower_id = b.id WHERE l.status IN ('active','on_hold','lost') AND l.stage IN ('lead','contacted','prequal')" },
  todos: { label: 'Todos los contactos', sql: 'SELECT b.id, b.first_name, b.email FROM borrowers b' },
  compradores: { label: 'Compradores (vivienda propia)', sql: "SELECT DISTINCT b.id, b.first_name, b.email FROM borrowers b JOIN loans l ON l.borrower_id = b.id WHERE l.purpose = 'purchase' AND l.occupancy <> 'investment' AND l.program NOT IN ('dscr','str','fixflip','construction','multifamily','commercial','bridge','foreign_national') AND l.status IN ('active','on_hold','lost')" },
  inversionistas: { label: 'Inversionistas', sql: "SELECT DISTINCT b.id, b.first_name, b.email FROM borrowers b JOIN loans l ON l.borrower_id = b.id WHERE l.occupancy = 'investment' OR l.program IN ('dscr','str','fixflip','construction','multifamily','commercial','bridge','foreign_national')" },
  realtors: { label: 'Realtors y aliados', partner: true, sql: "SELECT p.id, p.name AS first_name, p.email FROM partners p WHERE p.type = 'realtor'" },
};
export function segmentRecipients(key) {
  const seg = SEGMENTS[key];
  if (!seg) return [];
  const t = seg.partner ? 'p' : 'b';
  const rows = db.prepare(`SELECT * FROM (${seg.sql}) x WHERE x.email IS NOT NULL AND x.email LIKE '%@%.%' AND NOT EXISTS (SELECT 1 FROM ${seg.partner ? 'partners' : 'borrowers'} o WHERE o.id = x.id AND o.opt_out = 1)`).all();
  const seen = new Set();
  return rows.filter((r) => { const e = r.email.toLowerCase(); if (seen.has(e)) return false; seen.add(e); return true; }).map((r) => ({ ...r, kind: t }));
}

// ---------- body, footer and tracking ----------
export const unsubscribeUrl = (kind, id, rtoken) => `${config.publicUrl}/api/public/unsubscribe?k=${kind}&t=${signRef('unsub-' + kind, id)}${rtoken ? `&r=${rtoken}` : ''}`;
export function campaignFooter(lang = 'es') {
  const s = getSettings();
  return lang === 'en'
    ? `You receive this email because you are a client or partner of ${s.company_name}.\n${s.company_address}`
    : `Recibes este correo porque eres cliente o aliado de ${s.company_name}.\n${s.company_address}`;
}
function personalize(body, who, unsub) {
  const s = getSettings();
  const text = body.replace(/\{nombre\}/g, who.first_name || '').replace(/\{empresa\}/g, s.company_name).replace(/\{asesor\}/g, brand(s).advisor)
    .replace(/\{aplicar\}/g, `${config.publicUrl}/apply?from=newsletter`).replace(/\{calculadora\}/g, `${config.publicUrl}/calculadora`);
  return `${text}\n\n—\n${campaignFooter()}\nPara no recibir más correos: ${unsub}`;
}
const clickSig = (tok, url) => crypto.createHmac('sha256', config.key).update(`mclick:${tok}:${url}`).digest('base64url').slice(0, 16);
const trackFor = (tok) => ({
  pixel: `${config.publicUrl}/api/public/m/o/${tok}.gif`,
  link: (url) => `${config.publicUrl}/api/public/m/c/${tok}?u=${encodeURIComponent(url)}&s=${clickSig(tok, url)}`,
});
export const checkClick = (tok, url, sig) => {
  if (!/^[cs][\w-]{20,40}$/.test(tok || '') || !/^https?:\/\//.test(url || '') || typeof sig !== 'string') return false;
  const want = clickSig(tok, url);
  return sig.length === want.length && crypto.timingSafeEqual(Buffer.from(want), Buffer.from(sig));
};
const sendTable = (tok) => (tok?.[0] === 's' ? 'series_sends' : 'campaign_recipients');
export const findSend = (tok) => (/^[cs][\w-]{20,40}$/.test(tok || '') ? db.prepare(`SELECT * FROM ${sendTable(tok)} WHERE token = ?`).get(tok) : null);

export function recordOpen(tok) {
  if (!findSend(tok)) return;
  db.prepare(`UPDATE ${sendTable(tok)} SET opened_at = COALESCE(opened_at, datetime('now')) WHERE token = ?`).run(tok);
}
export function recordUnsubscribe(tok, kind, id) {
  const row = findSend(tok);
  if (row && row.kind === kind && row.ref_id === id) db.prepare(`UPDATE ${sendTable(tok)} SET unsubscribed_at = COALESCE(unsubscribed_at, datetime('now')) WHERE token = ?`).run(tok);
}
const firstLo = () => db.prepare("SELECT id FROM users WHERE active = 1 AND role IN ('lo','admin') ORDER BY role = 'lo' DESC, id LIMIT 1").get()?.id ?? null;
/** A click marks the person as interested: activity on their file and a call task for the LO (once per email). */
export function recordClick(tok, url) {
  const row = findSend(tok);
  if (!row) return;
  const src = tok[0];
  db.prepare('INSERT INTO mail_clicks (src, send_id, url) VALUES (?,?,?)').run(src, row.id, url.slice(0, 1000));
  db.prepare(`UPDATE ${sendTable(tok)} SET clicks = clicks + 1, clicked_at = COALESCE(clicked_at, datetime('now')), opened_at = COALESCE(opened_at, datetime('now')) WHERE id = ?`).run(row.id);
  if (row.clicked_at) return;
  const subject = src === 's' ? row.subject : db.prepare('SELECT subject FROM campaigns WHERE id = ?').get(row.campaign_id)?.subject;
  const where = (() => { try { const u = new URL(url); return u.pathname.length > 1 ? u.pathname : u.hostname; } catch { return url.slice(0, 60); } })();
  if (row.kind === 'b') {
    const b = db.prepare('SELECT first_name, last_name FROM borrowers WHERE id = ?').get(row.ref_id);
    const loan = db.prepare("SELECT id, lo_id FROM loans WHERE borrower_id = ? ORDER BY status IN ('active','on_hold') DESC, id DESC LIMIT 1").get(row.ref_id);
    const name = [b?.first_name, b?.last_name].filter(Boolean).join(' ') || row.email;
    db.prepare("INSERT INTO tasks (loan_id, title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,date('now'),'high',?,1)")
      .run(loan?.id ?? null, `🔥 Interesado: ${name} hizo clic en el correo “${subject}”. Llamar hoy`, `Abrió el enlace ${where}. Es un buen momento para llamar o escribir por WhatsApp.`, loan?.lo_id ?? firstLo());
    notifyUser(loan?.lo_id ?? firstLo(), { title: `🔥 ${name} hizo clic en tu correo`, body: 'Buen momento para llamarlo', url: loan ? `/loans/${loan.id}` : '/tasks' }).catch(() => {});
    if (loan) logActivity(loan.id, 'note', `🔥 Interesado: hizo clic en el correo “${subject}” (${where})`, { actor: 'Campañas de email' });
  } else {
    const p = db.prepare('SELECT name FROM partners WHERE id = ?').get(row.ref_id);
    db.prepare("INSERT INTO tasks (title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,date('now'),'normal',?,1)")
      .run(`🔥 ${p?.name || row.email} (aliado) hizo clic en el correo “${subject}”. Darle seguimiento`, `Abrió el enlace ${where}.`, firstLo());
  }
}

// ---------- sending queue (Google Workspace friendly) ----------
// Gmail / Workspace allows about 2,000 emails per user in a rolling 24 hours. We stay under a configurable limit
// (default 1,500), send one email every ~1.5 s, and pick the queue up again when the window frees up.
export const dailyLimit = () => Math.min(2000, Math.max(50, Number(getSettings().mail_daily_limit) || 1500));
export const sentLast24h = () =>
  db.prepare("SELECT (SELECT COUNT(*) FROM campaign_recipients WHERE status IN ('sent','failed') AND sent_at > datetime('now','-1 day')) + (SELECT COUNT(*) FROM series_sends WHERE status IN ('sent','failed') AND sent_at > datetime('now','-1 day')) AS n").get().n;
export const queued = () =>
  db.prepare("SELECT (SELECT COUNT(*) FROM campaign_recipients cr JOIN campaigns c ON c.id = cr.campaign_id WHERE cr.status = 'pending' AND c.status = 'sending') + (SELECT COUNT(*) FROM series_sends WHERE status = 'pending') AS n").get().n;
const PACE_MS = Number(process.env.MAIL_PACE_MS) || 1500;
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const person = (kind, id) => (kind === 'p' ? db.prepare('SELECT id, name AS first_name, opt_out FROM partners WHERE id = ?').get(id) : db.prepare('SELECT id, first_name, opt_out FROM borrowers WHERE id = ?').get(id));

let working = false;
export function kickQueue() { if (!working) work().catch((e) => console.error('mail queue', e)); }
async function work() {
  working = true;
  try {
    for (;;) {
      if (!channelsAvailable().email) break;
      if (sentLast24h() >= dailyLimit()) break; // resumes on a later tick, when the 24 h window frees up
      const c = db.prepare("SELECT cr.*, c.subject, c.body FROM campaign_recipients cr JOIN campaigns c ON c.id = cr.campaign_id WHERE cr.status = 'pending' AND c.status = 'sending' ORDER BY cr.id LIMIT 1").get();
      const job = c ? { ...c, table: 'campaign_recipients', prefix: 'c' } : (() => { const s = db.prepare("SELECT * FROM series_sends WHERE status = 'pending' ORDER BY id LIMIT 1").get(); return s && { ...s, table: 'series_sends', prefix: 's' }; })();
      if (!job) break;
      const who = person(job.kind, job.ref_id);
      if (!who || who.opt_out) { db.prepare(`UPDATE ${job.table} SET status = 'skipped' WHERE id = ?`).run(job.id); continue; }
      const tok = job.token || `${job.prefix}${token(18)}`;
      if (!job.token) db.prepare(`UPDATE ${job.table} SET token = ? WHERE id = ?`).run(tok, job.id);
      const unsub = unsubscribeUrl(job.kind, job.ref_id, tok);
      const res = await sendBulkEmail({ to: job.email, subject: job.subject, body: personalize(job.body, who, unsub), unsubscribe: unsub, track: trackFor(tok) });
      db.prepare(`UPDATE ${job.table} SET status = ?, error = ?, sent_at = datetime('now') WHERE id = ?`).run(res.ok ? 'sent' : 'failed', res.error || null, job.id);
      if (job.campaign_id) db.prepare(`UPDATE campaigns SET ${res.ok ? 'sent = sent + 1' : 'failed = failed + 1'} WHERE id = ?`).run(job.campaign_id);
      await sleep(PACE_MS);
    }
    db.prepare("UPDATE campaigns SET status = 'sent' WHERE status = 'sending' AND NOT EXISTS (SELECT 1 FROM campaign_recipients r WHERE r.campaign_id = campaigns.id AND r.status = 'pending')").run();
  } finally { working = false; }
}

export function campaignBlocker() {
  if (!getSettings().company_address?.trim()) return 'Falta la dirección física de la empresa (Ajustes → Empresa). La ley CAN-SPAM la exige en cada correo.';
  if (!channelsAvailable().email) return 'El correo (SMTP) no está configurado en Easypanel → Entorno.';
  return null;
}
/** Puts a campaign in the queue (now). Recipients are taken from the segment at this moment. */
export function sendCampaign(id) {
  const c = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(id);
  if (!c || !['draft', 'scheduled', 'sending'].includes(c.status)) return { error: 'La campaña ya fue enviada' };
  const block = campaignBlocker();
  if (block) return { error: block };
  if (c.status !== 'sending') {
    const list = segmentRecipients(c.segment);
    if (!list.length) return { error: 'Este segmento no tiene contactos con email.' };
    db.transaction(() => {
      const ins = db.prepare('INSERT INTO campaign_recipients (campaign_id, kind, ref_id, email, token) VALUES (?,?,?,?,?)');
      for (const r of list) ins.run(id, r.kind, r.id, r.email, `c${token(18)}`);
      db.prepare("UPDATE campaigns SET status = 'sending', total = ?, sent_at = datetime('now') WHERE id = ?").run(list.length, id);
    })();
  }
  kickQueue();
  return { ok: true };
}
export async function testCampaign(c, email) {
  return sendBulkEmail({ to: email, subject: `[Prueba] ${c.subject}`, body: personalize(c.body, { first_name: 'Nombre' }, unsubscribeUrl('b', 0)), unsubscribe: null });
}

// ---------- email series (drip) ----------
export const parseSteps = (json) => { try { const a = JSON.parse(json || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
const plusDays = (d) => `datetime('now', '+${Math.max(0, Math.min(365, Math.round(Number(d) || 0)))} days')`;
/** Turning a series on with "only new contacts": everyone currently in the segment is marked as excluded. */
export function baselineSeries(seriesId) {
  const s = db.prepare('SELECT * FROM email_series WHERE id = ?').get(seriesId);
  if (!s || s.include_existing) return;
  const ins = db.prepare("INSERT OR IGNORE INTO email_series_enroll (series_id, kind, ref_id, status, reason) VALUES (?,?,?,'excluded','ya estaba en el segmento')");
  db.transaction(() => { for (const r of segmentRecipients(s.segment)) ins.run(s.id, r.kind, r.id); })();
}
export function runSeries() {
  let queuedN = 0;
  for (const s of db.prepare('SELECT * FROM email_series WHERE active = 1').all()) {
    const steps = parseSteps(s.steps);
    if (!steps.length) continue;
    const members = new Map(segmentRecipients(s.segment).map((r) => [`${r.kind}:${r.id}`, r]));
    const enrolled = new Set(db.prepare('SELECT kind, ref_id FROM email_series_enroll WHERE series_id = ?').all(s.id).map((e) => `${e.kind}:${e.ref_id}`));
    const ins = db.prepare(`INSERT OR IGNORE INTO email_series_enroll (series_id, kind, ref_id, step, next_at) VALUES (?,?,?,0,${plusDays(steps[0].delay_days)})`);
    for (const [k, r] of members) if (!enrolled.has(k)) ins.run(s.id, r.kind, r.id);
    const due = db.prepare("SELECT * FROM email_series_enroll WHERE series_id = ? AND status = 'active' AND next_at <= datetime('now')").all(s.id);
    for (const e of due) {
      const m = members.get(`${e.kind}:${e.ref_id}`);
      if (!m) {
        const who = person(e.kind, e.ref_id);
        db.prepare("UPDATE email_series_enroll SET status = 'stopped', reason = ? WHERE id = ?").run(who?.opt_out ? 'se dio de baja' : 'ya no está en el segmento', e.id);
        continue;
      }
      if (e.step >= steps.length) { db.prepare("UPDATE email_series_enroll SET status = 'done' WHERE id = ?").run(e.id); continue; }
      const st = steps[e.step];
      db.transaction(() => {
        db.prepare('INSERT INTO series_sends (series_id, step, kind, ref_id, email, subject, body, token) VALUES (?,?,?,?,?,?,?,?)').run(s.id, e.step, e.kind, e.ref_id, m.email, st.subject, st.body, `s${token(18)}`);
        const next = steps[e.step + 1];
        if (next) db.prepare(`UPDATE email_series_enroll SET step = step + 1, next_at = ${plusDays(next.delay_days)} WHERE id = ?`).run(e.id);
        else db.prepare("UPDATE email_series_enroll SET step = step + 1, status = 'done', next_at = NULL WHERE id = ?").run(e.id);
      })();
      queuedN++;
    }
  }
  if (queuedN) kickQueue();
  return queuedN;
}

// ---------- automatic monthly market report ----------
export const AUTO_KEYS = ['auto_report_mode', 'auto_report_day', 'auto_report_hour', 'auto_report_segment', 'auto_report_topic', 'mail_daily_limit'];
export async function runAutoReport({ force = false } = {}) {
  const s = getSettings();
  const mode = s.auto_report_mode || 'off';
  if (mode === 'off') return null;
  const { date, hour } = localNow(s.reminder_tz);
  const month = date.slice(0, 7);
  const day = Math.min(28, Math.max(1, Number(s.auto_report_day) || 1));
  const at = Math.min(20, Math.max(6, Number(s.auto_report_hour) || 10));
  if (!force && (s.auto_report_done === month || Number(date.slice(8)) < day || hour < at)) return null;
  db.prepare("INSERT INTO settings (key, value) VALUES ('auto_report_done', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(month);
  const segment = SEGMENTS[s.auto_report_segment] ? s.auto_report_segment : 'todos';
  const monthLabel = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z'));
  let draft = null;
  if (aiStatus().enabled) {
    try { draft = await draftNewsletter({ segmentLabel: SEGMENTS[segment].label, topic: s.auto_report_topic, rate: Number(s.market_rate_30y) > 0 ? s.market_rate_30y : null, month: monthLabel }); }
    catch (e) { console.error('auto report', e.message); }
  }
  const subject = draft?.subject || `Reporte del mercado · ${monthLabel} 🏡`;
  const body = draft?.body || MARKET_TEMPLATE(monthLabel, s.market_rate_30y);
  const id = db.prepare('INSERT INTO campaigns (subject, body, segment, auto) VALUES (?,?,?,1)').run(subject, body, segment).lastInsertRowid;
  // Auto-send only a complete AI draft; the template has blanks to fill, so it always waits for review.
  if (mode === 'send' && draft && !campaignBlocker()) { const r = sendCampaign(id); if (!r.error) return { id, sent: true }; }
  db.prepare("INSERT INTO tasks (title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,date('now'),'normal',?,1)")
    .run(`📰 El Reporte del mercado de ${monthLabel} está listo para revisar y enviar`, `Crecimiento → Newsletter: revisa el borrador${draft ? '' : ' (llena los espacios entre corchetes)'} y pulsa Enviar o Programar.${mode === 'send' && !draft ? ' No se envió solo porque la IA no está activa.' : ''}`, firstLo());
  return { id, sent: false };
}
export const MARKET_TEMPLATE = (month, rate) => `Hola {nombre},

Este es tu Reporte del mercado de ${month} 🏡

• Tasas: este mes las tasas a 30 años para un buen perfil rondan ${Number(rate) > 0 ? rate + '%' : '[tasa]'} (promedio aproximado; no es una oferta y depende de cada caso).
• Qué significa para ti: [si conviene comprar ahora, esperar o revisar un refinanciamiento].
• Consejo del mes: [por ejemplo, no abras tarjetas nuevas antes de comprar casa].
• Oportunidad: [un programa de ayuda para la inicial, una casa o un deal para inversionistas].

¿Quieres saber cuánto puedes comprar o si te conviene refinanciar? Pre-califícate en 2 minutos: {aplicar}

Un abrazo,
${brand().advisor}`;

// ---------- scheduler ----------
let ticking = false;
export async function mailTick() {
  if (ticking) return;
  ticking = true;
  try { await tickOnce(); } finally { ticking = false; }
}
async function tickOnce() {
  for (const c of db.prepare("SELECT id FROM campaigns WHERE status = 'scheduled' AND scheduled_at <= datetime('now')").all()) {
    const r = sendCampaign(c.id);
    if (r.error) {
      db.prepare("UPDATE campaigns SET status = 'draft', scheduled_at = NULL WHERE id = ?").run(c.id);
      db.prepare("INSERT INTO tasks (title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,date('now'),'high',?,1)").run('⚠️ Una campaña programada no se pudo enviar', r.error, firstLo());
    }
  }
  await runAutoReport().catch((e) => console.error('auto report', e));
  runSeries();
  kickQueue();
}
export function startMailScheduler() {
  const tick = () => mailTick().catch((e) => console.error('mail tick', e));
  setTimeout(tick, 15e3).unref();
  setInterval(tick, 60e3).unref();
}
