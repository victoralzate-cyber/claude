// LOS export (MISMO 3.4) and database backups.
import fs from 'node:fs';
import { db, audit, getSettings } from '../db.js';
import { requireUser } from '../auth.js';
import { config } from '../config.js';
import { loanToMismo } from '../mismo.js';
import { listBackups, backupPath, runBackup } from '../backup.js';

const ADMIN = requireUser(['admin']);
const FILE_TEAM = requireUser(['admin', 'lo', 'processor']);

export default async function opsRoutes(app) {
  app.get('/api/loans/:id/mismo.xml', { preHandler: FILE_TEAM }, async (req, reply) => {
    const pii = req.query.pii === '1';
    const xml = loanToMismo(Number(req.params.id), { sensitive: pii });
    if (!xml) return reply.code(404).send({ error: 'No encontrado' });
    const n = db.prepare('SELECT number FROM loans WHERE id = ?').get(req.params.id).number;
    audit(req, pii ? 'export_mismo_pii' : 'export_mismo', 'loan', Number(req.params.id));
    return reply.header('Content-Disposition', `attachment; filename="${n}-MISMO34.xml"`).header('Cache-Control', 'no-store').type('application/xml; charset=utf-8').send(xml);
  });

  app.get('/api/backups', { preHandler: ADMIN }, async () => {
    const last = (() => { try { return JSON.parse(getSettings().backup_last || 'null'); } catch { return null; } })();
    return { backups: listBackups(), last, keepDays: config.backup.keepDays, s3: config.backup.s3 ? { bucket: config.backup.s3.bucket, endpoint: config.backup.s3.endpoint.replace(/^https?:\/\//, '') } : null };
  });
  app.post('/api/backups', { preHandler: ADMIN, config: { rateLimit: { max: 5, timeWindow: '10 minutes' } } }, async (req) => {
    const r = await runBackup({ manual: true });
    audit(req, 'backup', 'database', null, r);
    return r;
  });
  app.get('/api/backups/:name', { preHandler: ADMIN }, async (req, reply) => {
    const f = backupPath(req.params.name);
    if (!f) return reply.code(404).send({ error: 'No encontrado' });
    audit(req, 'download_backup', 'database', null, { name: req.params.name });
    return reply.header('Content-Disposition', `attachment; filename="${req.params.name}"`).header('Cache-Control', 'no-store').type('application/octet-stream').send(fs.createReadStream(f));
  });
}
