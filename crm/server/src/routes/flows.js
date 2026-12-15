// Custom pipelines + their automations, deals, and automatic replies.
import { db, audit, getSettings } from '../db.js';
import { requireUser } from '../auth.js';
import { token } from '../crypto.js';
import { findMatches } from '../pro.js';
import { alertsFor, alertSettings, ALERT_DEFAULTS, ALERT_GROUPS, runAlerts } from '../alerts.js';
import { DEAL_ACTIONS, AUTO_KINDS, dealEvent, dealContact, enterDealStage, moveDeal, inOfficeHours } from '../flows.js';

import { randomBytes } from 'node:crypto';
import { STAGES, BASE_STAGES, applyStageConfig } from '../domain.js';

const STAFF = requireUser();
const MANAGERS = requireUser(['admin', 'lo']);
const COLOR = /^#[0-9a-f]{6}$/i;
const str = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const setSetting = (k, v) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, String(v));

function autoFields(b, pipelineId) {
  const action = Object.keys(DEAL_ACTIONS).includes(b.action) ? b.action : null;
  if (!action) throw new Error('Acción inválida');
  const days = Math.max(0, Math.min(3650, Math.round(Number(b.days) || 0)));
  if (action === 'message') {
    if (!str(b.body, 4000)) throw new Error('Escribe el mensaje');
    if (!['email', 'sms', 'whatsapp'].includes(b.channel)) throw new Error('Canal inválido');
  }
  if (action === 'task' && !str(b.title)) throw new Error('Escribe el nombre de la tarea');
  let target = null;
  if (action === 'move') {
    target = db.prepare('SELECT id FROM pipeline_stages WHERE id = ? AND pipeline_id = ?').get(b.target_stage_id, pipelineId)?.id;
    if (!target) throw new Error('Elige la etapa destino');
  }
  return [action, days, str(b.title) || null, action === 'message' ? b.channel : null, action === 'message' ? str(b.subject) || null : null, action === 'message' ? str(b.body, 4000) : null, target];
}

function dealRow(id) {
  return db.prepare(`SELECT d.*, s.name AS stage_name, s.color AS stage_color, u.name AS owner_name,
      COALESCE(b.first_name || ' ' || b.last_name, p.name) AS contact_name, COALESCE(b.phone, p.phone) AS contact_phone, COALESCE(b.email, p.email) AS contact_email,
      CASE WHEN d.borrower_id IS NOT NULL THEN 'borrower' WHEN d.partner_id IS NOT NULL THEN 'partner' END AS contact_kind,
      (SELECT COUNT(*) FROM tasks t WHERE t.deal_id = d.id AND t.done_at IS NULL) AS open_tasks
    FROM deals d LEFT JOIN pipeline_stages s ON s.id = d.stage_id LEFT JOIN users u ON u.id = d.owner_id
    LEFT JOIN borrowers b ON b.id = d.borrower_id LEFT JOIN partners p ON p.id = d.partner_id WHERE d.id = ?`).get(id);
}

export default async function flowRoutes(app) {
  // ---------- pipelines ----------
  app.get('/api/pipelines', { preHandler: STAFF }, async () => {
    const pipes = db.prepare('SELECT * FROM pipelines ORDER BY position, id').all();
    const stages = db.prepare(`SELECT s.*, (SELECT COUNT(*) FROM deals d WHERE d.stage_id = s.id AND d.status = 'open') AS open_count,
      (SELECT COUNT(*) FROM deal_automations a WHERE a.stage_id = s.id AND a.active = 1) AS auto_count FROM pipeline_stages s ORDER BY position, id`).all();
    return pipes.map((p) => ({ ...p, stages: stages.filter((s) => s.pipeline_id === p.id),
      open: db.prepare("SELECT COUNT(*) n, COALESCE(SUM(value),0) v FROM deals WHERE pipeline_id = ? AND status = 'open'").get(p.id) }));
  });
  app.get('/api/pipelines/:id', { preHandler: STAFF }, async (req, reply) => {
    const p = db.prepare('SELECT * FROM pipelines WHERE id = ?').get(req.params.id);
    if (!p) return reply.code(404).send({ error: 'No existe' });
    const stages = db.prepare('SELECT * FROM pipeline_stages WHERE pipeline_id = ? ORDER BY position, id').all(p.id);
    const autos = db.prepare(`SELECT a.* FROM deal_automations a JOIN pipeline_stages s ON s.id = a.stage_id WHERE s.pipeline_id = ? ORDER BY a.days, a.id`).all(p.id);
    return { ...p, stages: stages.map((s) => ({ ...s, automations: autos.filter((a) => a.stage_id === s.id) })), actions: DEAL_ACTIONS };
  });
  app.post('/api/pipelines', { preHandler: MANAGERS }, async (req, reply) => {
    const name = str(req.body?.name, 80);
    if (!name) return reply.code(400).send({ error: 'Ponle nombre al pipeline' });
    const stages = (Array.isArray(req.body?.stages) ? req.body.stages : ['Nuevo', 'En proceso', 'Ganado']).map((x) => str(x, 60)).filter(Boolean).slice(0, 20);
    const id = db.transaction(() => {
      const pos = (db.prepare('SELECT MAX(position) m FROM pipelines').get().m ?? -1) + 1;
      const pid = db.prepare('INSERT INTO pipelines (name, color, position) VALUES (?,?,?)').run(name, COLOR.test(req.body?.color) ? req.body.color : '#03002e', pos).lastInsertRowid;
      stages.forEach((s, i) => db.prepare('INSERT INTO pipeline_stages (pipeline_id, name, position) VALUES (?,?,?)').run(pid, s, i));
      return pid;
    })();
    audit(req, 'create', 'pipeline', Number(id));
    return { id };
  });
  app.patch('/api/pipelines/:id', { preHandler: MANAGERS }, async (req) => {
    const b = req.body || {};
    if (str(b.name, 80)) db.prepare('UPDATE pipelines SET name = ? WHERE id = ?').run(str(b.name, 80), req.params.id);
    if (COLOR.test(b.color || '')) db.prepare('UPDATE pipelines SET color = ? WHERE id = ?').run(b.color, req.params.id);
    return { ok: true };
  });
  app.delete('/api/pipelines/:id', { preHandler: MANAGERS }, async (req) => {
    db.prepare('DELETE FROM pipelines WHERE id = ?').run(req.params.id);
    audit(req, 'delete', 'pipeline', Number(req.params.id));
    return { ok: true };
  });
  app.post('/api/pipelines/:id/stages', { preHandler: MANAGERS }, async (req, reply) => {
    const name = str(req.body?.name, 60);
    if (!name || !db.prepare('SELECT 1 FROM pipelines WHERE id = ?').get(req.params.id)) return reply.code(400).send({ error: 'Escribe el nombre de la etapa' });
    const pos = (db.prepare('SELECT MAX(position) m FROM pipeline_stages WHERE pipeline_id = ?').get(req.params.id).m ?? -1) + 1;
    return { id: db.prepare('INSERT INTO pipeline_stages (pipeline_id, name, color, position) VALUES (?,?,?,?)').run(req.params.id, name, COLOR.test(req.body?.color || '') ? req.body.color : '#64748b', pos).lastInsertRowid };
  });
  app.put('/api/pipelines/:id/stage-order', { preHandler: MANAGERS }, async (req) => {
    const ids = (req.body?.ids || []).map(Number);
    db.transaction(() => ids.forEach((sid, i) => db.prepare('UPDATE pipeline_stages SET position = ? WHERE id = ? AND pipeline_id = ?').run(i, sid, req.params.id)))();
    return { ok: true };
  });
  app.patch('/api/stages/:id', { preHandler: MANAGERS }, async (req) => {
    const b = req.body || {};
    if (str(b.name, 60)) db.prepare('UPDATE pipeline_stages SET name = ? WHERE id = ?').run(str(b.name, 60), req.params.id);
    if (COLOR.test(b.color || '')) db.prepare('UPDATE pipeline_stages SET color = ? WHERE id = ?').run(b.color, req.params.id);
    return { ok: true };
  });
  app.delete('/api/stages/:id', { preHandler: MANAGERS }, async (req, reply) => {
    const s = db.prepare('SELECT * FROM pipeline_stages WHERE id = ?').get(req.params.id);
    if (!s) return { ok: true };
    const other = db.prepare('SELECT id FROM pipeline_stages WHERE pipeline_id = ? AND id != ? ORDER BY position LIMIT 1').get(s.pipeline_id, s.id);
    if (!other) return reply.code(400).send({ error: 'El pipeline necesita al menos una etapa' });
    const to = db.prepare('SELECT id FROM pipeline_stages WHERE id = ? AND pipeline_id = ?').get(req.body?.move_to, s.pipeline_id)?.id || other.id;
    db.transaction(() => {
      db.prepare("UPDATE deals SET stage_id = ?, stage_changed_at = datetime('now') WHERE stage_id = ?").run(to, s.id);
      db.prepare('UPDATE deal_automations SET target_stage_id = NULL, active = 0 WHERE target_stage_id = ?').run(s.id);
      db.prepare('DELETE FROM pipeline_stages WHERE id = ?').run(s.id);
    })();
    return { ok: true };
  });
  app.post('/api/stages/:id/automations', { preHandler: MANAGERS }, async (req, reply) => {
    const s = db.prepare('SELECT * FROM pipeline_stages WHERE id = ?').get(req.params.id);
    if (!s) return reply.code(404).send({ error: 'No existe' });
    try {
      return { id: db.prepare('INSERT INTO deal_automations (stage_id, action, days, title, channel, subject, body, target_stage_id) VALUES (?,?,?,?,?,?,?,?)').run(s.id, ...autoFields(req.body || {}, s.pipeline_id)).lastInsertRowid };
    } catch (e) { return reply.code(400).send({ error: e.message }); }
  });
  app.patch('/api/deal-automations/:id', { preHandler: MANAGERS }, async (req, reply) => {
    const a = db.prepare('SELECT a.*, s.pipeline_id FROM deal_automations a JOIN pipeline_stages s ON s.id = a.stage_id WHERE a.id = ?').get(req.params.id);
    if (!a) return reply.code(404).send({ error: 'No existe' });
    if (Object.keys(req.body || {}).length === 1 && 'active' in req.body) {
      db.prepare('UPDATE deal_automations SET active = ? WHERE id = ?').run(req.body.active ? 1 : 0, a.id); return { ok: true };
    }
    try {
      db.prepare('UPDATE deal_automations SET action = ?, days = ?, title = ?, channel = ?, subject = ?, body = ?, target_stage_id = ? WHERE id = ?').run(...autoFields({ ...a, ...req.body }, a.pipeline_id), a.id);
      return { ok: true };
    } catch (e) { return reply.code(400).send({ error: e.message }); }
  });
  app.delete('/api/deal-automations/:id', { preHandler: MANAGERS }, async (req) => { db.prepare('DELETE FROM deal_automations WHERE id = ?').run(req.params.id); return { ok: true }; });

  // ---------- deals ----------
  app.get('/api/deals', { preHandler: STAFF }, async (req) => {
    const { pipeline, status = 'open', q, mine } = req.query;
    const where = ['d.pipeline_id = @pipeline'];
    if (status !== 'all') where.push('d.status = @status');
    if (mine) where.push('d.owner_id = @uid');
    if (q) where.push("lower(d.title || ' ' || COALESCE(b.first_name || ' ' || b.last_name, p.name, '') || ' ' || COALESCE(b.phone, p.phone, '')) LIKE @q");
    const ids = db.prepare(`SELECT d.id FROM deals d LEFT JOIN borrowers b ON b.id = d.borrower_id LEFT JOIN partners p ON p.id = d.partner_id
      WHERE ${where.join(' AND ')} ORDER BY d.updated_at DESC LIMIT 1000`).all({ pipeline: Number(pipeline), status, uid: req.user.id, q: `%${String(q || '').toLowerCase()}%` });
    return ids.map((r) => dealRow(r.id));
  });
  app.post('/api/deals', { preHandler: STAFF }, async (req, reply) => {
    const b = req.body || {};
    const pipe = db.prepare('SELECT * FROM pipelines WHERE id = ?').get(b.pipeline_id);
    if (!pipe) return reply.code(400).send({ error: 'Elige el pipeline' });
    const stage = db.prepare('SELECT id FROM pipeline_stages WHERE id = ? AND pipeline_id = ?').get(b.stage_id, pipe.id)
      || db.prepare('SELECT id FROM pipeline_stages WHERE pipeline_id = ? ORDER BY position, id LIMIT 1').get(pipe.id);
    let borrowerId = Number(b.borrower_id) || null, partnerId = Number(b.partner_id) || null;
    const nc = b.new_contact;
    if (nc && str(nc.first_name || nc.name)) {
      if (nc.kind === 'partner') {
        partnerId = db.prepare('INSERT INTO partners (type, name, company, email, phone, portal_token) VALUES (?,?,?,?,?,?)')
          .run('realtor', str(nc.name || `${nc.first_name} ${nc.last_name || ''}`, 120), str(nc.company) || null, str(nc.email) || null, str(nc.phone, 40) || null, token(16)).lastInsertRowid;
      } else {
        const match = findMatches({ email: nc.email, phone: nc.phone })[0];
        borrowerId = match?.id || db.prepare('INSERT INTO borrowers (first_name, last_name, email, phone, source, owner_id) VALUES (?,?,?,?,?,?)')
          .run(str(nc.first_name, 80), str(nc.last_name, 80), str(nc.email) || null, str(nc.phone, 40) || null, `Pipeline: ${pipe.name}`, req.user.id).lastInsertRowid;
      }
    }
    const contactName = borrowerId ? db.prepare("SELECT first_name || ' ' || last_name n FROM borrowers WHERE id = ?").get(borrowerId)?.n
      : partnerId ? db.prepare('SELECT name n FROM partners WHERE id = ?').get(partnerId)?.n : null;
    const title = str(b.title, 120) || contactName?.trim() || 'Nueva oportunidad';
    const owner = Number(b.owner_id) || req.user.id;
    const id = db.prepare('INSERT INTO deals (pipeline_id, stage_id, title, borrower_id, partner_id, value, owner_id, notes) VALUES (?,?,?,?,?,?,?,?)')
      .run(pipe.id, stage?.id ?? null, title, borrowerId, partnerId, Number(b.value) || null, owner, str(b.notes, 4000) || null).lastInsertRowid;
    dealEvent(id, 'created', `Creada en ${pipe.name}`, req.user.id);
    enterDealStage(Number(id), stage?.id, req.user.id);
    audit(req, 'create', 'deal', Number(id));
    return { id };
  });
  app.get('/api/deals/:id', { preHandler: STAFF }, async (req, reply) => {
    const d = dealRow(req.params.id);
    if (!d) return reply.code(404).send({ error: 'No existe' });
    const raw = db.prepare('SELECT * FROM deals WHERE id = ?').get(d.id);
    return {
      deal: d, contact: dealContact(raw),
      loans: raw.borrower_id ? db.prepare('SELECT id, number, stage, status, amount FROM loans WHERE borrower_id = ? ORDER BY id DESC').all(raw.borrower_id) : [],
      events: db.prepare('SELECT e.*, u.name AS author FROM deal_events e LEFT JOIN users u ON u.id = e.user_id WHERE e.deal_id = ? ORDER BY e.id DESC LIMIT 200').all(d.id),
      tasks: db.prepare('SELECT t.*, u.name AS assignee FROM tasks t LEFT JOIN users u ON u.id = t.assigned_to WHERE t.deal_id = ? ORDER BY t.done_at IS NOT NULL, t.due_date').all(d.id),
      pending: db.prepare(`SELECT j.run_at, a.action, a.title, a.channel, a.subject FROM deal_jobs j JOIN deal_automations a ON a.id = j.automation_id WHERE j.deal_id = ? AND j.done_at IS NULL ORDER BY j.run_at`).all(d.id),
    };
  });
  app.patch('/api/deals/:id', { preHandler: STAFF }, async (req, reply) => {
    const d = db.prepare('SELECT * FROM deals WHERE id = ?').get(req.params.id);
    if (!d) return reply.code(404).send({ error: 'No existe' });
    const b = req.body || {};
    try {
      if (b.stage_id && Number(b.stage_id) !== d.stage_id) moveDeal(d.id, Number(b.stage_id), req.user.id);
    } catch (e) { return reply.code(400).send({ error: e.message }); }
    const f = {};
    if ('title' in b && str(b.title, 120)) f.title = str(b.title, 120);
    if ('value' in b) f.value = b.value === '' || b.value == null ? null : Number(b.value) || null;
    if ('notes' in b) f.notes = str(b.notes, 4000) || null;
    if ('owner_id' in b) f.owner_id = Number(b.owner_id) || null;
    if ('borrower_id' in b) { f.borrower_id = Number(b.borrower_id) || null; if (f.borrower_id) f.partner_id = null; }
    if ('partner_id' in b && !f.borrower_id) { f.partner_id = Number(b.partner_id) || null; if (f.partner_id) f.borrower_id = null; }
    if ('status' in b && ['open', 'won', 'lost'].includes(b.status) && b.status !== d.status) {
      f.status = b.status; f.lost_reason = b.status === 'lost' ? str(b.lost_reason) || null : null;
      dealEvent(d.id, 'status', b.status === 'won' ? '🏆 Marcada como ganada' : b.status === 'lost' ? `Marcada como perdida${f.lost_reason ? ': ' + f.lost_reason : ''}` : 'Reabierta', req.user.id);
      if (b.status !== 'open') db.prepare("UPDATE deal_jobs SET done_at = datetime('now'), result = 'cancelada: cerrada' WHERE deal_id = ? AND done_at IS NULL").run(d.id);
      else enterDealStage(d.id, d.stage_id, req.user.id);
    }
    if (Object.keys(f).length) {
      const keys = Object.keys(f);
      db.prepare(`UPDATE deals SET ${keys.map((k) => `${k} = @${k}`).join(', ')}, updated_at = datetime('now') WHERE id = @id`).run({ ...f, id: d.id });
      if (f.owner_id && f.owner_id !== d.owner_id) dealEvent(d.id, 'owner', 'Cambió el responsable', req.user.id);
    }
    return { ok: true };
  });
  app.post('/api/deals/:id/notes', { preHandler: STAFF }, async (req, reply) => {
    const body = str(req.body?.body, 4000);
    if (!body) return reply.code(400).send({ error: 'Escribe la nota' });
    const type = ['note', 'call', 'meeting', 'whatsapp'].includes(req.body?.type) ? req.body.type : 'note';
    dealEvent(Number(req.params.id), type, body, req.user.id);
    db.prepare("UPDATE deals SET updated_at = datetime('now') WHERE id = ?").run(req.params.id);
    return { ok: true };
  });
  app.post('/api/deals/:id/tasks', { preHandler: STAFF }, async (req, reply) => {
    const d = db.prepare('SELECT * FROM deals WHERE id = ?').get(req.params.id);
    if (!d || !str(req.body?.title)) return reply.code(400).send({ error: 'Escribe la tarea' });
    const due_time = /^([01]\d|2[0-3]):[0-5]\d$/.test(req.body?.due_time || '') ? req.body.due_time : null;
    db.prepare('INSERT INTO tasks (deal_id, title, due_date, due_time, kind, assigned_to, created_by) VALUES (?,?,?,?,?,?,?)').run(d.id, str(req.body.title), req.body.due_date || null, due_time, req.body?.kind === 'call' ? 'call' : 'todo', Number(req.body.assigned_to) || d.owner_id || req.user.id, req.user.id);
    return { ok: true };
  });
  app.delete('/api/deals/:id', { preHandler: STAFF }, async (req) => {
    db.prepare('DELETE FROM deals WHERE id = ?').run(req.params.id);
    audit(req, 'delete', 'deal', Number(req.params.id));
    return { ok: true };
  });
  app.get('/api/deals-for-contact', { preHandler: STAFF }, async (req) => {
    const col = req.query.partner ? 'partner_id' : 'borrower_id';
    return db.prepare(`SELECT d.id, d.title, d.status, d.pipeline_id, p.name AS pipeline, s.name AS stage FROM deals d JOIN pipelines p ON p.id = d.pipeline_id
      LEFT JOIN pipeline_stages s ON s.id = d.stage_id WHERE d.${col} = ? ORDER BY d.id DESC`).all(Number(req.query.partner || req.query.borrower));
  });

  // ---------- automatic replies ----------
  app.get('/api/auto-replies', { preHandler: STAFF }, async () => {
    const s = getSettings();
    return {
      rules: db.prepare('SELECT * FROM auto_replies ORDER BY position, id').all(), kinds: AUTO_KINDS,
      hours: { days: s.auto_days || '1,2,3,4,5', start: Number(s.auto_hours_start ?? 9), end: Number(s.auto_hours_end ?? 18), tz: s.reminder_tz || 'America/New_York' },
      open_now: inOfficeHours(s),
      sent_7d: db.prepare("SELECT COUNT(*) n FROM auto_reply_log WHERE at > datetime('now','-7 days')").get().n,
    };
  });
  const arFields = (b) => {
    const kind = Object.keys(AUTO_KINDS).includes(b.kind) ? b.kind : null;
    if (!kind) throw new Error('Tipo inválido');
    if (!str(b.body, 1500)) throw new Error('Escribe la respuesta');
    const keywords = kind === 'keyword' ? str(b.keywords, 500) : null;
    if (kind === 'keyword' && !keywords) throw new Error('Escribe al menos una palabra clave');
    const channels = String(b.channels || '').split(',').filter((c) => ['sms', 'whatsapp', 'messenger', 'instagram'].includes(c)).join(',');
    if (!channels) throw new Error('Elige al menos un canal');
    return [str(b.name, 80) || AUTO_KINDS[kind], kind, keywords, channels, str(b.body, 1500), str(b.body_en, 1500) || null, Math.max(1, Math.min(720, Number(b.cooldown_h) || 12)), b.active ? 1 : 0];
  };
  app.post('/api/auto-replies', { preHandler: MANAGERS }, async (req, reply) => {
    try {
      const pos = (db.prepare('SELECT MAX(position) m FROM auto_replies').get().m ?? -1) + 1;
      return { id: db.prepare('INSERT INTO auto_replies (name, kind, keywords, channels, body, body_en, cooldown_h, active, position) VALUES (?,?,?,?,?,?,?,?,?)').run(...arFields(req.body || {}), pos).lastInsertRowid };
    } catch (e) { return reply.code(400).send({ error: e.message }); }
  });
  app.patch('/api/auto-replies/:id', { preHandler: MANAGERS }, async (req, reply) => {
    const r = db.prepare('SELECT * FROM auto_replies WHERE id = ?').get(req.params.id);
    if (!r) return reply.code(404).send({ error: 'No existe' });
    if (Object.keys(req.body || {}).length === 1 && 'active' in req.body) { db.prepare('UPDATE auto_replies SET active = ? WHERE id = ?').run(req.body.active ? 1 : 0, r.id); return { ok: true }; }
    try {
      db.prepare('UPDATE auto_replies SET name = ?, kind = ?, keywords = ?, channels = ?, body = ?, body_en = ?, cooldown_h = ?, active = ? WHERE id = ?').run(...arFields({ ...r, ...req.body }), r.id);
      return { ok: true };
    } catch (e) { return reply.code(400).send({ error: e.message }); }
  });
  app.delete('/api/auto-replies/:id', { preHandler: MANAGERS }, async (req) => { db.prepare('DELETE FROM auto_replies WHERE id = ?').run(req.params.id); return { ok: true }; });
  app.put('/api/auto-replies/hours', { preHandler: MANAGERS }, async (req, reply) => {
    const b = req.body || {};
    const days = String(b.days || '').split(',').map(Number).filter((d) => d >= 1 && d <= 7);
    const start = Number(b.start), end = Number(b.end);
    if (!(start >= 0 && start < 24 && end > start && end <= 24)) return reply.code(400).send({ error: 'Horario inválido' });
    setSetting('auto_days', [...new Set(days)].sort().join(',')); setSetting('auto_hours_start', start); setSetting('auto_hours_end', end);
    return { ok: true };
  });

  // ---------- alarms ----------
  app.get('/api/alerts', { preHandler: STAFF }, async (req) => {
    const items = alertsFor(req.user.id);
    return { items, urgent: items.filter((i) => i.level === 'danger').length, total: items.length };
  });
  app.get('/api/alerts/settings', { preHandler: STAFF }, async () => ({ ...alertSettings(), groups: ALERT_GROUPS }));
  app.put('/api/alerts/settings', { preHandler: MANAGERS }, async (req) => {
    const b = req.body || {};
    for (const k of Object.keys(ALERT_DEFAULTS)) {
      if (!(k in b)) continue;
      let v = String(b[k] ?? '').trim();
      if (k === 'alert_off') v = v.split(',').filter((x) => ALERT_GROUPS.some((g) => g.key === x)).join(',');
      else if (['alert_appt_minutes', 'alert_lead_minutes'].includes(k)) v = v.split(',').map((x) => Math.round(Number(x))).filter((x) => x > 0 && x <= 1440).join(',');
      else if (['alert_digest_email', 'alert_afternoon'].includes(k)) v = b[k] === true || v === '1' ? '1' : '0';
      else v = String(Math.max(0, Math.min(k === 'alert_digest_hour' ? 23 : 720, Math.round(Number(v) || 0))));
      setSetting(k, v);
    }
    return { ...alertSettings(), groups: ALERT_GROUPS };
  });
  app.post('/api/alerts/run', { preHandler: MANAGERS }, async () => ({ sent: await runAlerts() }));

  // ---------- mortgage (Hipotecas) pipeline stages ----------
  const stageInfo = () => {
    const counts = Object.fromEntries(db.prepare("SELECT stage, COUNT(*) n FROM loans WHERE status IN ('active','on_hold') GROUP BY stage").all().map((r) => [r.stage, r.n]));
    const autos = Object.fromEntries(db.prepare('SELECT stage, COUNT(*) n FROM automations GROUP BY stage').all().map((r) => [r.stage, r.n]));
    return { stages: STAGES.map((s) => ({ ...s, loans: counts[s.key] || 0, automations: autos[s.key] || 0, original: BASE_STAGES.find((b) => b.key === s.key)?.name || null })) };
  };
  const saveStages = (list) => {
    const cfg = list.map((s) => ({ key: s.key, name: s.name, hidden: !!s.hidden }));
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run('loan_stages', JSON.stringify(cfg));
    applyStageConfig(cfg);
  };
  app.get('/api/loan-stages', { preHandler: STAFF }, async () => stageInfo());
  // Full list in the new order: [{ key, name, hidden }]. A new own stage comes with key "new".
  app.put('/api/loan-stages', { preHandler: MANAGERS }, async (req, reply) => {
    const list = Array.isArray(req.body?.stages) ? req.body.stages : null;
    if (!list) return reply.code(400).send({ error: 'Lista inválida' });
    const out = [];
    for (const x of list) {
      const name = String(x?.name || '').trim().slice(0, 40);
      let key = String(x?.key || '');
      if (key === 'new') { if (!name) continue; key = 'c_' + randomBytes(4).toString('hex'); }
      if (!BASE_STAGES.some((b) => b.key === key) && !STAGES.some((s) => s.key === key) && !key.startsWith('c_')) continue;
      if (!name) return reply.code(400).send({ error: 'Cada etapa necesita un nombre' });
      if (x.hidden && (db.prepare("SELECT COUNT(*) n FROM loans WHERE stage = ? AND status IN ('active','on_hold')").get(key).n)) return reply.code(400).send({ error: `Antes de ocultar “${name}”, mueve sus préstamos activos a otra etapa.` });
      out.push({ key, name, hidden: !!x.hidden });
    }
    // base stages can't be removed: if missing from the list, keep them
    for (const b of BASE_STAGES) if (!out.some((o) => o.key === b.key)) out.push({ key: b.key, name: STAGES.find((s) => s.key === b.key)?.name || b.name, hidden: !!STAGES.find((s) => s.key === b.key)?.hidden });
    saveStages(out);
    audit(req, 'update', 'loan_stages', 0, { stages: out.length });
    return stageInfo();
  });
  // Delete an own stage (base stages can only be hidden). Its active loans move to move_to.
  app.post('/api/loan-stages/:key/delete', { preHandler: MANAGERS }, async (req, reply) => {
    const key = req.params.key;
    if (!key.startsWith('c_') || !STAGES.some((s) => s.key === key)) return reply.code(400).send({ error: 'Las etapas base no se borran: se pueden ocultar.' });
    const to = String(req.body?.move_to || '');
    const n = db.prepare('SELECT COUNT(*) n FROM loans WHERE stage = ?').get(key).n;
    if (n && (!STAGES.some((s) => s.key === to) || to === key)) return reply.code(400).send({ error: 'Elige a qué etapa pasan sus préstamos.' });
    db.transaction(() => {
      if (n) {
        for (const l of db.prepare('SELECT id FROM loans WHERE stage = ?').all(key)) {
          db.prepare("UPDATE loans SET stage = ?, stage_changed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(to, l.id);
          db.prepare('INSERT INTO stage_history (loan_id, from_stage, to_stage, user_id) VALUES (?,?,?,?)').run(l.id, key, to, req.user.id);
        }
      }
      db.prepare('DELETE FROM automations WHERE stage = ?').run(key);
      saveStages(STAGES.filter((s) => s.key !== key));
    })();
    audit(req, 'delete', 'loan_stage', 0, { key, moved: n, to });
    return stageInfo();
  });
}
