// Lead heat ("Llamar primero"), Realtor ranking and the system monitor.
import { db, audit, getSettings } from '../db.js';
import { requireUser } from '../auth.js';
import { callFirst, heatOf, realtorRanking, monitorInfo, runMonitor, nudgeQuietRealtors } from '../signals.js';
import { sendNotice } from '../notify.js';

const STAFF = requireUser();
const MANAGERS = requireUser(['admin', 'lo']);
const ADMIN = requireUser(['admin']);
const up = (k, v) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, v);

export default async function signalsRoutes(app) {
  app.get('/api/call-first', { preHandler: STAFF }, async (req) => callFirst(req.user, Math.min(30, Number(req.query.limit) || 10)));
  app.get('/api/loans/:id/heat', { preHandler: STAFF }, async (req, reply) => {
    const h = heatOf(Number(req.params.id));
    if (!h) return reply.code(404).send({ error: 'No encontrado' });
    db.prepare("UPDATE loans SET heat = ?, heat_reasons = ?, heat_at = datetime('now') WHERE id = ?").run(h.score, JSON.stringify(h.reasons), req.params.id);
    return h;
  });

  app.get('/api/realtors/ranking', { preHandler: STAFF }, async () => ({ ...realtorRanking(), nudge: getSettings().realtor_nudge !== '0' }));
  app.put('/api/realtors/ranking/settings', { preHandler: MANAGERS }, async (req, reply) => {
    const d = Number(req.body?.days);
    if (!Number.isInteger(d) || d < 14 || d > 365) return reply.code(400).send({ error: 'Los días deben estar entre 14 y 365.' });
    up('realtor_nudge_days', String(d)); up('realtor_nudge', req.body?.on === false ? '0' : '1');
    audit(req, 'update', 'settings', null, { keys: ['realtor_nudge', 'realtor_nudge_days'] });
    return { ok: true };
  });
  app.post('/api/realtors/ranking/nudge', { preHandler: MANAGERS }, async (req) => { const n = nudgeQuietRealtors(); audit(req, 'realtor_nudge', 'partner', null, { n }); return { ok: true, created: n }; });

  app.get('/api/monitor', { preHandler: ADMIN }, async () => monitorInfo());
  app.put('/api/monitor', { preHandler: ADMIN }, async (req, reply) => {
    const b = req.body || {};
    const email = String(b.email || '').trim().slice(0, 120), phone = String(b.phone || '').replace(/[^\d+]/g, '').slice(0, 16);
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return reply.code(400).send({ error: 'Email inválido.' });
    if (phone && phone.replace(/\D/g, '').length < 10) return reply.code(400).send({ error: 'Teléfono inválido: incluye código de área.' });
    up('monitor_enabled', b.enabled === false ? '0' : '1'); up('monitor_email', email); up('monitor_phone', phone);
    audit(req, 'update', 'settings', null, { keys: ['monitor_enabled', 'monitor_email', 'monitor_phone'] });
    return { ok: true };
  });
  app.post('/api/monitor/test', { preHandler: ADMIN, config: { rateLimit: { max: 5, timeWindow: '10 minutes' } } }, async () => {
    const s = getSettings();
    const t = `🔔 Prueba del monitoreo de ${s.company_name || 'tu CRM'}`, body = 'Si te llegó este mensaje, las alertas funcionan. No necesitas hacer nada.';
    const sent = [];
    if (s.monitor_email && await sendNotice('email', s.monitor_email, t, body)) sent.push('email');
    if (s.monitor_phone) { if (await sendNotice('whatsapp', s.monitor_phone, t, `${t}\n${body}`)) sent.push('WhatsApp'); else if (await sendNotice('sms', s.monitor_phone, t, `${t}\n${body}`)) sent.push('SMS'); }
    await runMonitor({ force: true });
    return { ok: true, sent };
  });
}
