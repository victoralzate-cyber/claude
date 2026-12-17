// API for Redes sociales: content calendar (Facebook / Instagram through Meta) and the comments inbox.
import { db, audit, getSettings } from '../db.js';
import { requireUser } from '../auth.js';
import { aiStatus, AiError, draftSocialPost, socialIdeas, suggestCommentReply } from '../ai.js';
import { socialStatus, subscribePage, saveMedia, getPost, postProblems, publishPost, deletePost, removeMediaIfUnused, footerText, PLATFORMS, syncComments, replyComment, hideComment, newCommentsCount } from '../social.js';

const STAFF = requireUser();
const MANAGERS = requireUser(['admin', 'lo']);
const fail = (reply, e) => {
  if (e instanceof AiError || (e?.code && Number.isInteger(e.code))) return reply.code(e.code).send({ error: e.message });
  if (/^Meta \d+/.test(e?.message || '')) return reply.code(502).send({ error: e.message.replace(/^Meta (\d+): /, 'Meta respondió: ') });
  throw e;
};
const setSetting = (k, v) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, String(v));
/** ISO date from the browser → SQLite UTC "YYYY-MM-DD HH:MM:SS". */
const toSql = (v) => { if (!v) return null; const d = new Date(v); return isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 19).replace('T', ' '); };

function cleanPost(b, prev = {}) {
  const platforms = (Array.isArray(b.platforms) ? b.platforms : prev.platforms ?? ['facebook', 'instagram']).filter((p) => PLATFORMS.includes(p));
  const media = (Array.isArray(b.media) ? b.media : prev.media?.map((m) => m.id) ?? []).map(Number).filter((n) => n > 0).slice(0, 10);
  const known = media.length ? db.prepare(`SELECT id FROM social_media WHERE id IN (${media.map(() => '?').join(',')})`).all(...media).map((r) => r.id) : [];
  const link = b.link !== undefined ? String(b.link || '').trim().slice(0, 500) : prev.link ?? '';
  if (link && !/^https?:\/\/\S+$/.test(link)) { const e = new Error('El enlace debe empezar por https://'); e.code = 400; throw e; }
  return {
    title: b.title !== undefined ? String(b.title || '').trim().slice(0, 120) : prev.title ?? '',
    caption: b.caption !== undefined ? String(b.caption || '').slice(0, 5000) : prev.caption ?? '',
    platforms: platforms.join(','), media: JSON.stringify(media.filter((id) => known.includes(id))), link: link || null,
    add_footer: b.add_footer !== undefined ? (b.add_footer ? 1 : 0) : prev.add_footer ?? 1,
    notes: b.notes !== undefined ? String(b.notes || '').slice(0, 2000) : prev.notes ?? null,
  };
}

export default async function socialRoutes(app) {
  app.get('/api/social/status', { preHandler: STAFF }, async () => {
    const s = getSettings();
    return { ...(await socialStatus()), ai: aiStatus().enabled, footer: footerText(), settings: { social_footer: s.social_footer ?? '', social_hashtags: s.social_hashtags ?? '', social_default_time: s.social_default_time || '10:00' }, newComments: newCommentsCount() };
  });
  app.get('/api/social/badge', { preHandler: STAFF }, async () => ({ comments: newCommentsCount(), failed: db.prepare("SELECT COUNT(*) n FROM social_posts WHERE status IN ('failed','partial') AND updated_at > datetime('now','-7 days')").get().n }));
  app.put('/api/social/settings', { preHandler: MANAGERS }, async (req) => {
    const b = req.body || {};
    if (b.social_footer !== undefined) setSetting('social_footer', String(b.social_footer).slice(0, 300));
    if (b.social_hashtags !== undefined) setSetting('social_hashtags', String(b.social_hashtags).slice(0, 300));
    if (b.social_default_time !== undefined && /^\d{2}:\d{2}$/.test(b.social_default_time)) setSetting('social_default_time', b.social_default_time);
    audit(req, 'update', 'settings', null, { social: Object.keys(b) });
    return { ok: true, footer: footerText() };
  });
  app.post('/api/social/subscribe', { preHandler: MANAGERS }, async (req, reply) => { try { return await subscribePage(); } catch (e) { return fail(reply, e); } });

  // ---------- media ----------
  app.post('/api/social/media', { preHandler: STAFF }, async (req, reply) => {
    const file = await req.file();
    if (!file) return reply.code(400).send({ error: 'Selecciona una foto o un video' });
    try { const buf = await file.toBuffer(); return saveMedia(buf, file.filename, req.user.id); } catch (e) { return fail(reply, e); }
  });

  // ---------- posts ----------
  app.get('/api/social/posts', { preHandler: STAFF }, async (req) => {
    const from = toSql(req.query.from) || '1970-01-01 00:00:00', to = toSql(req.query.to) || '2999-01-01 00:00:00';
    const rows = db.prepare(`SELECT p.*, u.name AS created_by_name FROM social_posts p LEFT JOIN users u ON u.id = p.created_by
      WHERE (p.scheduled_at BETWEEN ? AND ?) OR (p.published_at BETWEEN ? AND ?) OR (p.scheduled_at IS NULL AND p.status = 'draft') ORDER BY COALESCE(p.scheduled_at, p.created_at)`).all(from, to, from, to);
    return { posts: rows.map((r) => ({ ...getPost(r.id), created_by_name: r.created_by_name })) };
  });
  app.post('/api/social/posts', { preHandler: STAFF }, async (req, reply) => {
    try {
      const b = req.body || {}; const p = cleanPost(b);
      const at = toSql(b.scheduled_at); if (at === undefined) return reply.code(400).send({ error: 'Fecha no válida' });
      const id = db.prepare('INSERT INTO social_posts (title, caption, platforms, media, link, add_footer, notes, scheduled_at, ai, created_by) VALUES (?,?,?,?,?,?,?,?,?,?)')
        .run(p.title, p.caption, p.platforms, p.media, p.link, p.add_footer, p.notes, at, b.ai ? 1 : 0, req.user.id).lastInsertRowid;
      audit(req, 'create', 'social_post', id);
      return getPost(id);
    } catch (e) { return fail(reply, e); }
  });
  app.patch('/api/social/posts/:id', { preHandler: STAFF }, async (req, reply) => {
    const prev = getPost(Number(req.params.id));
    if (!prev) return reply.code(404).send({ error: 'No encontrada' });
    if (['published', 'publishing'].includes(prev.status)) return reply.code(409).send({ error: 'Ya se publicó: los cambios se hacen directo en Facebook o Instagram.' });
    try {
      const b = req.body || {}; const p = cleanPost(b, prev);
      const at = b.scheduled_at !== undefined ? toSql(b.scheduled_at) : prev.scheduled_at; if (at === undefined) return reply.code(400).send({ error: 'Fecha no válida' });
      // An approved post edited by someone who cannot approve goes back to draft for the Loan Officer to review.
      const back = prev.status === 'scheduled' && !['admin', 'lo'].includes(req.user.role) ? 'draft' : prev.status;
      db.prepare("UPDATE social_posts SET title = ?, caption = ?, platforms = ?, media = ?, link = ?, add_footer = ?, notes = ?, scheduled_at = ?, status = ?, updated_at = datetime('now') WHERE id = ?")
        .run(p.title, p.caption, p.platforms, p.media, p.link, p.add_footer, p.notes, at, back, prev.id);
      removeMediaIfUnused(prev.media.map((m) => m.id));
      return getPost(prev.id);
    } catch (e) { return fail(reply, e); }
  });
  /** Approve and schedule (or publish now). Only the Loan Officer / admin approves what goes out. */
  app.post('/api/social/posts/:id/schedule', { preHandler: MANAGERS }, async (req, reply) => {
    const p = getPost(Number(req.params.id));
    if (!p) return reply.code(404).send({ error: 'No encontrada' });
    if (['published', 'publishing'].includes(p.status)) return reply.code(409).send({ error: 'Esta publicación ya salió.' });
    const now = !!req.body?.now;
    const at = now ? toSql(new Date().toISOString()) : toSql(req.body?.scheduled_at) || p.scheduled_at;
    if (!at) return reply.code(400).send({ error: 'Elige fecha y hora.' });
    if (!now && at < toSql(new Date(Date.now() - 60e3).toISOString())) return reply.code(400).send({ error: 'Esa hora ya pasó. Elige una hora futura o usa "Publicar ahora".' });
    const problems = postProblems(p);
    if (problems.length) return reply.code(400).send({ error: problems.join(' ') });
    // A partial post keeps what already went out: only the missing network is published again.
    db.prepare("UPDATE social_posts SET status = 'scheduled', scheduled_at = ?, approved_by = ?, error = NULL, updated_at = datetime('now') WHERE id = ?").run(at, req.user.id, p.id);
    audit(req, now ? 'publish_now' : 'schedule', 'social_post', p.id, { at });
    if (now) { try { return await publishPost(p.id); } catch (e) { return fail(reply, e); } }
    return getPost(p.id);
  });
  app.post('/api/social/posts/:id/unschedule', { preHandler: MANAGERS }, async (req, reply) => {
    const r = db.prepare("UPDATE social_posts SET status = 'draft', updated_at = datetime('now') WHERE id = ? AND status = 'scheduled'").run(req.params.id);
    if (!r.changes) return reply.code(409).send({ error: 'Solo se puede pausar una publicación programada.' });
    return getPost(Number(req.params.id));
  });
  app.post('/api/social/posts/:id/duplicate', { preHandler: STAFF }, async (req, reply) => {
    const p = db.prepare('SELECT * FROM social_posts WHERE id = ?').get(req.params.id);
    if (!p) return reply.code(404).send({ error: 'No encontrada' });
    const id = db.prepare('INSERT INTO social_posts (title, caption, platforms, media, link, add_footer, notes, ai, created_by) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(p.title ? `${p.title} (copia)` : 'Copia', p.caption, p.platforms, p.media, p.link, p.add_footer, p.notes, p.ai, req.user.id).lastInsertRowid;
    return getPost(id);
  });
  app.delete('/api/social/posts/:id', { preHandler: STAFF }, async (req, reply) => {
    const p = getPost(Number(req.params.id));
    if (!p) return reply.code(404).send({ error: 'No encontrada' });
    if (p.status === 'publishing') return reply.code(409).send({ error: 'Se está publicando en este momento.' });
    if (p.status !== 'draft' && !['admin', 'lo'].includes(req.user.role)) return reply.code(403).send({ error: 'Solo el Loan Officer puede borrar una publicación aprobada.' });
    deletePost(p.id);
    audit(req, 'delete', 'social_post', p.id);
    return { ok: true, note: p.status === 'published' ? 'Se borró del calendario. En Facebook/Instagram sigue publicada.' : null };
  });

  // ---------- AI ----------
  app.post('/api/social/ai/post', { preHandler: STAFF, config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req, reply) => {
    const b = req.body || {};
    if (!String(b.topic || '').trim()) return reply.code(400).send({ error: 'Escribe el tema de la publicación.' });
    try { return await draftSocialPost({ topic: b.topic, format: b.format, platforms: (b.platforms || []).filter((p) => PLATFORMS.includes(p)), lang: ['es', 'en', 'bi'].includes(b.lang) ? b.lang : 'es', cta: String(b.cta || '').slice(0, 200) }); }
    catch (e) { return fail(reply, e); }
  });
  app.post('/api/social/ai/ideas', { preHandler: STAFF, config: { rateLimit: { max: 5, timeWindow: '1 minute' } } }, async (req, reply) => {
    const b = req.body || {};
    if (!/^\d{4}-\d{2}$/.test(b.month || '')) return reply.code(400).send({ error: 'Mes no válido' });
    const [y, m] = b.month.split('-').map(Number);
    const label = new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('es-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    try {
      const r = await socialIdeas({ month: label, count: b.count, focus: b.focus, lang: b.lang === 'en' ? 'en' : 'es' });
      const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return { posts: r.posts.filter((p) => p.day >= 1 && p.day <= days).map((p) => ({ ...p, time: /^\d{2}:\d{2}$/.test(p.time) ? p.time : '10:00' })) };
    } catch (e) { return fail(reply, e); }
  });

  // ---------- comments ----------
  app.get('/api/social/comments', { preHandler: STAFF }, async (req) => {
    const st = ['new', 'replied', 'hidden', 'ignored', 'all'].includes(req.query.status) ? req.query.status : 'new';
    const rows = db.prepare(`SELECT c.*, u.name AS replied_by_name FROM social_comments c LEFT JOIN users u ON u.id = c.replied_by
      ${st === 'all' ? '' : 'WHERE c.status = ?'} ORDER BY c.commented_at DESC LIMIT 200`).all(...(st === 'all' ? [] : [st]));
    const counts = Object.fromEntries(db.prepare('SELECT status, COUNT(*) n FROM social_comments GROUP BY status').all().map((r) => [r.status, r.n]));
    return { comments: rows, counts };
  });
  app.post('/api/social/comments/sync', { preHandler: STAFF, config: { rateLimit: { max: 6, timeWindow: '1 minute' } } }, async (req, reply) => { try { return await syncComments(); } catch (e) { return fail(reply, e); } });
  app.post('/api/social/comments/:id/suggest', { preHandler: STAFF, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (req, reply) => {
    const c = db.prepare('SELECT * FROM social_comments WHERE id = ?').get(req.params.id);
    if (!c) return reply.code(404).send({ error: 'No encontrado' });
    try { return await suggestCommentReply({ platform: c.platform, post: c.post_caption, author: c.author_name, text: c.text }); } catch (e) { return fail(reply, e); }
  });
  app.post('/api/social/comments/:id/reply', { preHandler: STAFF }, async (req, reply) => {
    try { const r = await replyComment(Number(req.params.id), { text: req.body?.text, privateText: req.body?.private_text }, req.user.id); audit(req, 'reply', 'social_comment', r.id); return r; }
    catch (e) { return fail(reply, e); }
  });
  app.post('/api/social/comments/:id/hide', { preHandler: STAFF }, async (req, reply) => {
    try { const r = await hideComment(Number(req.params.id), req.body?.hide !== false); audit(req, req.body?.hide === false ? 'unhide' : 'hide', 'social_comment', r.id); return r; }
    catch (e) { return fail(reply, e); }
  });
  app.post('/api/social/comments/:id/status', { preHandler: STAFF }, async (req, reply) => {
    const st = req.body?.status;
    if (!['new', 'ignored'].includes(st)) return reply.code(400).send({ error: 'Estado no válido' });
    db.prepare('UPDATE social_comments SET status = ? WHERE id = ?').run(st, req.params.id);
    return { ok: true };
  });
}
