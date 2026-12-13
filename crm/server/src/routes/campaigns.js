// Email campaigns API: newsletter drafts, scheduling, statistics, automatic monthly report, email series,
// and the public open / click tracking endpoints.
import { db, audit, getSettings } from '../db.js';
import { requireUser } from '../auth.js';
import { draftNewsletter, AiError, aiStatus } from '../ai.js';
import {
  SEGMENTS, segmentRecipients, sendCampaign, testCampaign, campaignFooter, campaignBlocker, dailyLimit, sentLast24h, queued,
  checkClick, recordOpen, recordClick, parseSteps, baselineSeries, runSeries, AUTO_KEYS, kickQueue,
} from '../campaigns.js';

const MANAGERS = requireUser(['admin', 'lo']);
const clip = (v, n = 120) => String(v ?? '').trim().slice(0, n);
const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

const STATS_SQL = `
  (SELECT COUNT(*) FROM campaign_recipients r WHERE r.campaign_id = c.id AND r.opened_at IS NOT NULL) AS opened,
  (SELECT COUNT(*) FROM campaign_recipients r WHERE r.campaign_id = c.id AND r.clicked_at IS NOT NULL) AS clicked,
  (SELECT COUNT(*) FROM campaign_recipients r WHERE r.campaign_id = c.id AND r.unsubscribed_at IS NOT NULL) AS unsubscribed`;

function seriesRow(s) {
  const c = db.prepare(`SELECT
    SUM(status = 'active') AS active, SUM(status = 'done') AS done, SUM(status = 'stopped') AS stopped FROM email_series_enroll WHERE series_id = ?`).get(s.id);
  const m = db.prepare(`SELECT SUM(status = 'sent') AS sent, SUM(status = 'pending') AS pending, SUM(opened_at IS NOT NULL) AS opened, SUM(clicked_at IS NOT NULL) AS clicked,
    SUM(unsubscribed_at IS NOT NULL) AS unsubscribed FROM series_sends WHERE series_id = ?`).get(s.id);
  return { ...s, steps: parseSteps(s.steps), active: !!s.active, include_existing: !!s.include_existing, people: { active: c.active || 0, done: c.done || 0, stopped: c.stopped || 0 },
    mail: { sent: m.sent || 0, pending: m.pending || 0, opened: m.opened || 0, clicked: m.clicked || 0, unsubscribed: m.unsubscribed || 0 } };
}
function seriesFields(d) {
  const steps = (Array.isArray(d.steps) ? d.steps : []).slice(0, 12).map((x) => ({
    delay_days: Math.max(0, Math.min(365, Math.round(Number(x?.delay_days) || 0))), subject: clip(x?.subject, 160), body: String(x?.body ?? '').slice(0, 20000),
  }));
  return { name: clip(d.name, 100), segment: SEGMENTS[d.segment] ? d.segment : null, steps, include_existing: d.include_existing ? 1 : 0 };
}
const seriesProblem = (f) => (!f.name ? 'Ponle un nombre a la serie.' : !f.segment ? 'Elige el segmento.' : !f.steps.length ? 'Agrega al menos un correo.'
  : f.steps.some((s) => !s.subject || s.body.trim().length < 20) ? 'Cada correo necesita asunto y un mensaje de al menos 20 caracteres.' : null);

export default async function campaignRoutes(app) {
  // ---------- public tracking (no login) ----------
  app.get('/api/public/m/o/:file', { config: { rateLimit: { max: 300, timeWindow: '1 minute' } } }, async (req, reply) => {
    const tok = String(req.params.file).replace(/\.gif$/, '');
    try { recordOpen(tok); } catch { /* never break the image */ }
    return reply.header('Cache-Control', 'no-store, private').type('image/gif').send(PIXEL);
  });
  app.get('/api/public/m/c/:tok', { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } }, async (req, reply) => {
    const { u, s } = req.query || {};
    // Only links we signed ourselves are followed: this is not an open redirect.
    if (!checkClick(req.params.tok, String(u || ''), s)) return reply.code(400).type('text/plain').send('Enlace no válido');
    try { recordClick(req.params.tok, String(u)); } catch (e) { req.log.error(e); }
    return reply.redirect(String(u), 302);
  });

  // ---------- campaigns ----------
  app.get('/api/campaigns', { preHandler: MANAGERS }, async () => {
    const s = getSettings();
    return {
      segments: Object.entries(SEGMENTS).map(([key, x]) => ({ key, label: x.label, count: segmentRecipients(key).length })),
      campaigns: db.prepare(`SELECT c.*, u.name AS by_name, ${STATS_SQL} FROM campaigns c LEFT JOIN users u ON u.id = c.created_by ORDER BY c.id DESC LIMIT 50`).all(),
      series: db.prepare('SELECT * FROM email_series ORDER BY id DESC').all().map(seriesRow),
      address: s.company_address || '', footer: campaignFooter(), ai: aiStatus().enabled,
      mail: { limit: dailyLimit(), last24h: sentLast24h(), queued: queued(), blocker: campaignBlocker() },
      auto: Object.fromEntries(AUTO_KEYS.map((k) => [k, s[k] ?? ''])),
    };
  });
  app.put('/api/campaigns/settings', { preHandler: MANAGERS }, async (req, reply) => {
    const d = req.body || {};
    const v = {};
    if (d.auto_report_mode !== undefined) { if (!['off', 'draft', 'send'].includes(d.auto_report_mode)) return reply.code(400).send({ error: 'Modo no válido' }); v.auto_report_mode = d.auto_report_mode; }
    if (d.auto_report_day !== undefined) v.auto_report_day = String(Math.min(28, Math.max(1, Math.round(Number(d.auto_report_day) || 1))));
    if (d.auto_report_hour !== undefined) v.auto_report_hour = String(Math.min(20, Math.max(6, Math.round(Number(d.auto_report_hour) || 10))));
    if (d.auto_report_segment !== undefined) { if (!SEGMENTS[d.auto_report_segment]) return reply.code(400).send({ error: 'Segmento no válido' }); v.auto_report_segment = d.auto_report_segment; }
    if (d.auto_report_topic !== undefined) v.auto_report_topic = clip(d.auto_report_topic, 1500);
    if (d.mail_daily_limit !== undefined) {
      const n = Math.round(Number(d.mail_daily_limit));
      if (!(n >= 50 && n <= 2000)) return reply.code(400).send({ error: 'El límite diario debe estar entre 50 y 2,000 (Google Workspace permite unos 2,000 por día).' });
      v.mail_daily_limit = String(n);
    }
    const up = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    db.transaction(() => { for (const [k, x] of Object.entries(v)) up.run(k, x); })();
    audit(req, 'update', 'settings', null, { keys: Object.keys(v) });
    kickQueue();
    return { ok: true };
  });
  app.post('/api/campaigns/draft-ai', { preHandler: MANAGERS, config: { rateLimit: { max: 15, timeWindow: '10 minutes' } }, bodyLimit: 8 * 1024 }, async (req, reply) => {
    const seg = SEGMENTS[req.body?.segment] || SEGMENTS.todos;
    const st = getSettings();
    const month = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: st.reminder_tz || 'America/New_York' }).format(new Date());
    try { return await draftNewsletter({ segmentLabel: seg.label, topic: req.body?.topic, rate: Number(st.market_rate_30y) > 0 ? st.market_rate_30y : null, month, lang: req.body?.lang === 'en' ? 'en' : 'es' }); }
    catch (e) { if (e instanceof AiError) return reply.code(e.code).send({ error: e.message }); throw e; }
  });
  const campaignFields = (d) => ({ subject: clip(d.subject, 160), body: String(d.body ?? '').slice(0, 20000), segment: SEGMENTS[d.segment] ? d.segment : null });
  app.post('/api/campaigns', { preHandler: MANAGERS }, async (req, reply) => {
    const f = campaignFields(req.body || {});
    if (!f.subject || f.body.trim().length < 20 || !f.segment) return reply.code(400).send({ error: 'Completa el asunto, el mensaje y el segmento.' });
    const id = db.prepare('INSERT INTO campaigns (subject, body, segment, created_by) VALUES (?,?,?,?)').run(f.subject, f.body, f.segment, req.user.id).lastInsertRowid;
    return { ok: true, id };
  });
  app.put('/api/campaigns/:id', { preHandler: MANAGERS }, async (req, reply) => {
    const f = campaignFields(req.body || {});
    if (!f.subject || f.body.trim().length < 20 || !f.segment) return reply.code(400).send({ error: 'Completa el asunto, el mensaje y el segmento.' });
    const r = db.prepare("UPDATE campaigns SET subject = ?, body = ?, segment = ? WHERE id = ? AND status = 'draft'").run(f.subject, f.body, f.segment, req.params.id);
    return r.changes ? { ok: true } : reply.code(400).send({ error: 'Solo se pueden editar borradores. Si está programada, cancela la programación primero.' });
  });
  app.post('/api/campaigns/:id/test', { preHandler: MANAGERS }, async (req, reply) => {
    const c = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(req.params.id);
    if (!c) return reply.code(404).send({ error: 'No encontrada' });
    const r = await testCampaign(c, req.user.email);
    return r.ok ? { ok: true, to: req.user.email } : reply.code(400).send({ error: r.error });
  });
  app.post('/api/campaigns/:id/send', { preHandler: MANAGERS }, async (req, reply) => {
    const r = sendCampaign(Number(req.params.id));
    if (r.error) return reply.code(400).send({ error: r.error });
    audit(req, 'send', 'campaign', req.params.id);
    return r;
  });
  app.post('/api/campaigns/:id/schedule', { preHandler: MANAGERS }, async (req, reply) => {
    const at = new Date(String(req.body?.at || ''));
    if (isNaN(at)) return reply.code(400).send({ error: 'Elige la fecha y la hora.' });
    if (at.getTime() < Date.now() + 60e3) return reply.code(400).send({ error: 'La fecha debe ser en el futuro.' });
    if (at.getTime() > Date.now() + 120 * 864e5) return reply.code(400).send({ error: 'Se puede programar hasta 120 días adelante.' });
    const block = campaignBlocker();
    if (block) return reply.code(400).send({ error: block });
    const c = db.prepare('SELECT segment FROM campaigns WHERE id = ?').get(req.params.id);
    if (!c) return reply.code(404).send({ error: 'No encontrada' });
    if (!segmentRecipients(c.segment).length) return reply.code(400).send({ error: 'Este segmento no tiene contactos con email.' });
    const when = at.toISOString().slice(0, 19).replace('T', ' ');
    const r = db.prepare("UPDATE campaigns SET status = 'scheduled', scheduled_at = ? WHERE id = ? AND status IN ('draft','scheduled')").run(when, req.params.id);
    if (!r.changes) return reply.code(400).send({ error: 'Solo se pueden programar borradores.' });
    audit(req, 'schedule', 'campaign', req.params.id, { at: when });
    return { ok: true, scheduled_at: when };
  });
  app.post('/api/campaigns/:id/unschedule', { preHandler: MANAGERS }, async (req, reply) => {
    const r = db.prepare("UPDATE campaigns SET status = 'draft', scheduled_at = NULL WHERE id = ? AND status = 'scheduled'").run(req.params.id);
    return r.changes ? { ok: true } : reply.code(400).send({ error: 'La campaña no está programada.' });
  });
  app.get('/api/campaigns/:id/stats', { preHandler: MANAGERS }, async (req, reply) => {
    const c = db.prepare(`SELECT c.*, ${STATS_SQL} FROM campaigns c WHERE c.id = ?`).get(req.params.id);
    if (!c) return reply.code(404).send({ error: 'No encontrada' });
    const people = db.prepare(`SELECT r.id, r.kind, r.ref_id, r.email, r.status, r.error, r.sent_at, r.opened_at, r.clicked_at, r.clicks, r.unsubscribed_at,
        COALESCE(TRIM(b.first_name || ' ' || COALESCE(b.last_name, '')), p.name) AS name,
        (SELECT l.id FROM loans l WHERE r.kind = 'b' AND l.borrower_id = r.ref_id ORDER BY l.id DESC LIMIT 1) AS loan_id
      FROM campaign_recipients r LEFT JOIN borrowers b ON r.kind = 'b' AND b.id = r.ref_id LEFT JOIN partners p ON r.kind = 'p' AND p.id = r.ref_id
      WHERE r.campaign_id = ? ORDER BY r.clicked_at IS NULL, r.opened_at IS NULL, r.id LIMIT 1000`).all(c.id);
    const links = db.prepare(`SELECT k.url, COUNT(*) AS clicks, COUNT(DISTINCT k.send_id) AS people FROM mail_clicks k JOIN campaign_recipients r ON r.id = k.send_id
      WHERE k.src = 'c' AND r.campaign_id = ? GROUP BY k.url ORDER BY clicks DESC LIMIT 20`).all(c.id);
    const delivered = c.sent;
    return { campaign: c, rates: { opened: pct(c.opened, delivered), clicked: pct(c.clicked, delivered), unsubscribed: pct(c.unsubscribed, delivered) }, links, people };
  });
  app.delete('/api/campaigns/:id', { preHandler: MANAGERS }, async (req, reply) => {
    const r = db.prepare("DELETE FROM campaigns WHERE id = ? AND status = 'draft'").run(req.params.id);
    return r.changes ? { ok: true } : reply.code(400).send({ error: 'Solo se pueden borrar borradores.' });
  });

  // ---------- email series (drip) ----------
  app.post('/api/series', { preHandler: MANAGERS }, async (req, reply) => {
    const f = seriesFields(req.body || {});
    const p = seriesProblem(f);
    if (p) return reply.code(400).send({ error: p });
    const id = db.prepare('INSERT INTO email_series (name, segment, steps, include_existing, created_by) VALUES (?,?,?,?,?)').run(f.name, f.segment, JSON.stringify(f.steps), f.include_existing, req.user.id).lastInsertRowid;
    audit(req, 'create', 'email_series', id);
    return { ok: true, id };
  });
  app.put('/api/series/:id', { preHandler: MANAGERS }, async (req, reply) => {
    const s = db.prepare('SELECT * FROM email_series WHERE id = ?').get(req.params.id);
    if (!s) return reply.code(404).send({ error: 'No encontrada' });
    const d = req.body || {};
    if (d.active !== undefined && Object.keys(d).length === 1) {
      if (d.active && !s.active) {
        const block = campaignBlocker();
        if (block) return reply.code(400).send({ error: block });
        if (!parseSteps(s.steps).length) return reply.code(400).send({ error: 'La serie no tiene correos.' });
        baselineSeries(s.id);
      }
      db.prepare('UPDATE email_series SET active = ? WHERE id = ?').run(d.active ? 1 : 0, s.id);
      audit(req, d.active ? 'activate' : 'pause', 'email_series', s.id);
      if (d.active) runSeries();
      return { ok: true };
    }
    const f = seriesFields({ ...d, include_existing: s.include_existing });
    const p = seriesProblem(f);
    if (p) return reply.code(400).send({ error: p });
    if (f.segment !== s.segment && db.prepare('SELECT 1 FROM email_series_enroll WHERE series_id = ? LIMIT 1').get(s.id)) return reply.code(400).send({ error: 'No se puede cambiar el segmento de una serie que ya tiene personas. Crea una serie nueva.' });
    db.prepare('UPDATE email_series SET name = ?, segment = ?, steps = ? WHERE id = ?').run(f.name, f.segment, JSON.stringify(f.steps), s.id);
    audit(req, 'update', 'email_series', s.id);
    return { ok: true };
  });
  app.get('/api/series/:id', { preHandler: MANAGERS }, async (req, reply) => {
    const s = db.prepare('SELECT * FROM email_series WHERE id = ?').get(req.params.id);
    if (!s) return reply.code(404).send({ error: 'No encontrada' });
    const steps = db.prepare(`SELECT step, COUNT(*) AS queued, SUM(status = 'sent') AS sent, SUM(opened_at IS NOT NULL) AS opened, SUM(clicked_at IS NOT NULL) AS clicked,
      SUM(unsubscribed_at IS NOT NULL) AS unsubscribed FROM series_sends WHERE series_id = ? GROUP BY step ORDER BY step`).all(s.id);
    const people = db.prepare(`SELECT e.kind, e.ref_id, e.step, e.next_at, e.status, e.reason, e.enrolled_at,
        COALESCE(TRIM(b.first_name || ' ' || COALESCE(b.last_name, '')), p.name) AS name, COALESCE(b.email, p.email) AS email
      FROM email_series_enroll e LEFT JOIN borrowers b ON e.kind = 'b' AND b.id = e.ref_id LEFT JOIN partners p ON e.kind = 'p' AND p.id = e.ref_id
      WHERE e.series_id = ? AND e.status <> 'excluded' ORDER BY e.status = 'active' DESC, e.id DESC LIMIT 500`).all(s.id);
    return { series: seriesRow(s), steps, people };
  });
  app.delete('/api/series/:id', { preHandler: MANAGERS }, async (req, reply) => {
    const s = db.prepare('SELECT active FROM email_series WHERE id = ?').get(req.params.id);
    if (!s) return reply.code(404).send({ error: 'No encontrada' });
    if (s.active) return reply.code(400).send({ error: 'Pausa la serie antes de borrarla.' });
    db.prepare('DELETE FROM email_series WHERE id = ?').run(req.params.id);
    audit(req, 'delete', 'email_series', req.params.id);
    return { ok: true };
  });
}
