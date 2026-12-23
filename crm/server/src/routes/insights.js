// Reportes → velocidad de respuesta y retorno por fuente (gasto de marketing).
import { db, audit } from '../db.js';
import { listLicenses, saveLicense, deleteLicense, loanLicenseCheck, expiringLicenses } from '../licenses.js';
import { systemStatus } from '../status.js';
import { requireUser } from '../auth.js';
import { speedReport, roiBySource, spendList, saveSpend, deleteSpend } from '../insights.js';

const STAFF = requireUser();
const MANAGERS = requireUser(['admin', 'lo']);
const ADMIN = requireUser(['admin']);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const range = (q) => {
  const to = DAY.test(q.to || '') ? q.to : new Date().toISOString().slice(0, 10);
  const from = DAY.test(q.from || '') ? q.from : new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  return [from, to];
};

export default async function insightsRoutes(app) {
  // Loan Officers see their own numbers unless they ask for the team (admins and LOs)
  app.get('/api/insights/speed', { preHandler: STAFF }, async (req) => {
    const [from, to] = range(req.query || {});
    const mine = req.query.scope === 'mine' || !['admin', 'lo'].includes(req.user.role);
    return { from, to, ...speedReport(from, to, mine ? req.user.id : null) };
  });
  app.get('/api/insights/roi', { preHandler: MANAGERS }, async (req) => {
    const [from, to] = range(req.query || {});
    return { from, to, ...roiBySource(from, to), spend: spendList(from.slice(0, 7), to.slice(0, 7)) };
  });
  app.put('/api/marketing-spend', { preHandler: MANAGERS }, async (req, reply) => {
    try { saveSpend(req.body || {}, req.user.id); } catch (e) { return reply.code(400).send({ error: e.message }); }
    audit(req, 'update', 'marketing_spend', null, { month: req.body?.month, source: req.body?.source });
    return { ok: true };
  });
  app.delete('/api/marketing-spend/:id', { preHandler: MANAGERS }, async (req) => {
    deleteSpend(req.params.id); audit(req, 'delete', 'marketing_spend', Number(req.params.id));
    return { ok: true };
  });

  // ---------- my devices (new-device alerts)
  app.get('/api/me/devices', { preHandler: STAFF }, async (req) => db.prepare('SELECT id, label, ip, first_seen, last_seen FROM user_devices WHERE user_id = ? ORDER BY last_seen DESC').all(req.user.id));
  app.delete('/api/me/devices/:id', { preHandler: STAFF }, async (req) => {
    db.prepare('DELETE FROM user_devices WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user.id);
    return { ok: true };
  });

  // ---------- licenses per Loan Officer
  const canEdit = (req, userId) => req.user.role === 'admin' || Number(userId) === req.user.id;
  app.get('/api/licenses', { preHandler: STAFF }, async (req) => {
    const mine = req.user.role !== 'admin';
    return { licenses: listLicenses(mine ? req.user.id : null), expiring: expiringLicenses(60, mine ? req.user.id : null) };
  });
  app.post('/api/licenses', { preHandler: STAFF }, async (req, reply) => {
    const b = req.body || {};
    if (!canEdit(req, b.user_id ?? req.user.id)) return reply.code(403).send({ error: 'Solo puedes registrar tus propias licencias.' });
    try { saveLicense({ ...b, user_id: b.user_id ?? req.user.id }); } catch (e) { return reply.code(400).send({ error: e.message }); }
    audit(req, 'create', 'license', null, { user_id: b.user_id ?? req.user.id, state: b.state, kind: b.kind });
    return { ok: true };
  });
  app.put('/api/licenses/:id', { preHandler: STAFF }, async (req, reply) => {
    const row = db.prepare('SELECT user_id FROM user_licenses WHERE id = ?').get(Number(req.params.id));
    if (!row) return reply.code(404).send({ error: 'No existe' });
    if (!canEdit(req, row.user_id)) return reply.code(403).send({ error: 'Sin permiso' });
    try { saveLicense(req.body || {}, Number(req.params.id)); } catch (e) { return reply.code(400).send({ error: e.message }); }
    audit(req, 'update', 'license', Number(req.params.id));
    return { ok: true };
  });
  app.delete('/api/licenses/:id', { preHandler: STAFF }, async (req, reply) => {
    const row = db.prepare('SELECT user_id FROM user_licenses WHERE id = ?').get(Number(req.params.id));
    if (row && !canEdit(req, row.user_id)) return reply.code(403).send({ error: 'Sin permiso' });
    deleteLicense(req.params.id); audit(req, 'delete', 'license', Number(req.params.id));
    return { ok: true };
  });
  app.get('/api/loans/:id/license-check', { preHandler: STAFF }, async (req) => loanLicenseCheck(Number(req.params.id)) || { ok: true });

  // ---------- system status (admins)
  app.get('/api/system/status', { preHandler: ADMIN }, async () => systemStatus());
}
