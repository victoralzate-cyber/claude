// Social media: content calendar that publishes to the Facebook Page and Instagram (Meta Graph API),
// public media links Meta downloads from, and the comments inbox (reply in public, reply by DM, hide).
// Credentials come only from the environment (META_PAGE_TOKEN, META_PAGE_ID, META_IG_ID); nothing secret is stored here.
import fs from 'node:fs';
import path from 'node:path';
import { db, getSettings, audit } from './db.js';
import { config } from './config.js';
import { token } from './crypto.js';
import { graph } from './meta.js';

const M = config.meta;
export const MEDIA_DIR = path.join(config.dataDir, 'social');
export const PLATFORMS = ['facebook', 'instagram'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sqlNow = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

// ---------------------------------------------------------------- connection
let igCache = { id: M.igId || null, username: null, at: 0 };
/** The Instagram professional account linked to the Facebook Page (META_IG_ID, or found from the Page). */
export async function igAccount() {
  if (!M.pageToken) return null;
  if (igCache.id && igCache.username && Date.now() - igCache.at < 6 * 3600e3) return igCache;
  try {
    if (!igCache.id) {
      const p = await graph(`${M.pageId || 'me'}?fields=instagram_business_account`);
      igCache.id = p.instagram_business_account?.id || null;
    }
    if (igCache.id) { const u = await graph(`${igCache.id}?fields=username`); igCache.username = u.username || null; }
    igCache.at = Date.now();
  } catch (e) { console.error('Instagram account:', e.message); }
  return igCache.id ? igCache : null;
}
let pageIdCache = null;
const pageId = async () => M.pageId || pageIdCache || (pageIdCache = (await graph('me?fields=id')).id);

export async function socialStatus() {
  const out = { configured: !!M.pageToken, webhook: !!(M.appSecret && M.verifyToken), page: null, instagram: null, error: null, webhookUrl: `${config.publicUrl}/api/webhooks/meta`, publicUrl: config.publicUrl };
  if (!M.pageToken) return out;
  try { const me = await graph(`${M.pageId || 'me'}?fields=id,name`); out.page = { id: me.id, name: me.name }; } catch (e) { out.error = e.message; }
  const ig = await igAccount();
  if (ig) out.instagram = { id: ig.id, username: ig.username };
  return out;
}

/** Subscribes the Page to messages, comments (feed) and Lead Ads events for this app. */
export async function subscribePage() {
  const id = await pageId();
  await graph(`${id}/subscribed_apps`, { method: 'POST', body: { subscribed_fields: ['messages', 'feed', 'leadgen'] } });
  return { ok: true };
}

// ---------------------------------------------------------------- media (public links Meta downloads)
const MAX_IMAGE = 8 * 1024 * 1024; // Instagram's limit for photos
export function sniffMedia(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg', kind: 'image' };
  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: 'png', kind: 'image' };
  if (buf.length > 12 && buf.slice(4, 8).toString() === 'ftyp') {
    const brand = buf.slice(8, 12).toString();
    return brand.startsWith('qt') ? { mime: 'video/quicktime', ext: 'mov', kind: 'video' } : { mime: 'video/mp4', ext: 'mp4', kind: 'video' };
  }
  return null;
}
export function saveMedia(buf, name, userId) {
  const t = sniffMedia(buf);
  if (!t) { const e = new Error('Formato no válido: usa JPG o PNG para fotos y MP4 o MOV para video.'); e.code = 400; throw e; }
  if (t.kind === 'image' && buf.length > MAX_IMAGE) { const e = new Error('La foto pesa más de 8 MB (límite de Instagram). Comprímela antes de subirla.'); e.code = 400; throw e; }
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  const file = `${token(18)}.${t.ext}`;
  fs.writeFileSync(path.join(MEDIA_DIR, file), buf);
  const id = db.prepare('INSERT INTO social_media (file, mime, kind, size, name, created_by) VALUES (?,?,?,?,?,?)').run(file, t.mime, t.kind, buf.length, String(name || '').slice(0, 120), userId ?? null).lastInsertRowid;
  return mediaRow(id);
}
const mediaRow = (id) => { const r = db.prepare('SELECT id, file, mime, kind, size, name FROM social_media WHERE id = ?').get(id); return r ? { ...r, url: mediaUrl(r.file), path: `/m/${r.file}` } : null; };
export const mediaUrl = (file) => `${config.publicUrl}/m/${file}`;
export function mediaFile(file) {
  if (!/^[A-Za-z0-9_-]+\.(jpg|png|mp4|mov)$/.test(file)) return null;
  const r = db.prepare('SELECT file, mime FROM social_media WHERE file = ?').get(file);
  const f = r && path.join(MEDIA_DIR, r.file);
  return f && fs.existsSync(f) ? { file: f, mime: r.mime } : null;
}
function removeMediaIfUnused(ids) {
  for (const id of ids) {
    const inUse = db.prepare("SELECT 1 FROM social_posts, json_each(social_posts.media) j WHERE j.value = ? LIMIT 1").get(id);
    if (inUse) continue;
    const r = db.prepare('SELECT file FROM social_media WHERE id = ?').get(id);
    if (!r) continue;
    db.prepare('DELETE FROM social_media WHERE id = ?').run(id);
    try { fs.unlinkSync(path.join(MEDIA_DIR, r.file)); } catch { /* gone */ }
  }
}

// ---------------------------------------------------------------- posts
const parse = (s, d) => { try { return JSON.parse(s); } catch { return d; } };
export function footerText() {
  const s = getSettings();
  const tpl = s.social_footer ?? '';
  if (!tpl.trim()) return '';
  if (tpl.includes('{nmls}') && !s.company_nmls) return tpl.replace(/\s*·?\s*NMLS\s*#?\s*\{nmls\}/i, '').replace('{empresa}', s.company_name || '').trim();
  return tpl.replace('{empresa}', s.company_name || '').replace('{nmls}', s.company_nmls || '').trim();
}
export function finalText(p) {
  const f = p.add_footer ? footerText() : '';
  return [String(p.caption || '').trim(), f].filter(Boolean).join('\n\n');
}
export function postOut(p) {
  if (!p) return null;
  const ids = parse(p.media, []);
  const media = ids.map(mediaRow).filter(Boolean);
  return { ...p, platforms: String(p.platforms || '').split(',').filter(Boolean), media, results: parse(p.results, {}), final_text: finalText(p) };
}
export const getPost = (id) => postOut(db.prepare('SELECT * FROM social_posts WHERE id = ?').get(id));

/** Problems that stop a post from being published (empty list = ready). */
export function postProblems(p) {
  const out = [];
  const plats = p.platforms;
  const text = finalText({ ...p, platforms: plats.join(',') });
  if (!plats.length) out.push('Elige al menos una red (Facebook o Instagram).');
  if (!String(p.caption || '').trim() && !p.media.length) out.push('Escribe el texto o agrega una foto o video.');
  const videos = p.media.filter((m) => m.kind === 'video');
  if (videos.length && p.media.length > 1) out.push('Un video se publica solo (sin fotos en la misma publicación).');
  if (p.media.length > 10) out.push('Máximo 10 fotos por publicación.');
  if (plats.includes('instagram')) {
    if (!p.media.length) out.push('Instagram necesita al menos una foto o un video.');
    if (p.media.some((m) => m.kind === 'image' && m.mime !== 'image/jpeg')) out.push('Instagram solo acepta fotos JPG. Vuelve a subir la imagen en JPG.');
    if (text.length > 2200) out.push(`El texto tiene ${text.length} caracteres; Instagram permite 2,200 (incluye el pie legal).`);
    if ((text.match(/#[\p{L}\p{N}_]+/gu) || []).length > 30) out.push('Instagram permite máximo 30 hashtags.');
  }
  if (!/^https:\/\//.test(config.publicUrl) && p.media.length) out.push('Para publicar fotos o videos el CRM debe tener una dirección pública https (PUBLIC_URL).');
  return out;
}

async function waitIgContainer(id, maxMs) {
  const end = Date.now() + maxMs;
  for (;;) {
    const s = await graph(`${id}?fields=status_code,status`);
    if (s.status_code === 'FINISHED' || !s.status_code) return;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`Instagram no pudo procesar el archivo (${s.status || s.status_code}). Revisa formato y medidas.`);
    if (Date.now() > end) throw new Error('Instagram tardó demasiado procesando el video. Intenta de nuevo.');
    await sleep(5000);
  }
}

async function publishFacebook(p, text) {
  const page = await pageId();
  const imgs = p.media.filter((m) => m.kind === 'image'), vid = p.media.find((m) => m.kind === 'video');
  let id;
  if (vid) id = (await graph(`${page}/videos`, { method: 'POST', body: { file_url: vid.url, description: text } })).id;
  else if (imgs.length === 1) { const r = await graph(`${page}/photos`, { method: 'POST', body: { url: imgs[0].url, message: text } }); id = r.post_id || r.id; }
  else if (imgs.length > 1) {
    const att = [];
    for (const m of imgs) att.push({ media_fbid: (await graph(`${page}/photos`, { method: 'POST', body: { url: m.url, published: false } })).id });
    id = (await graph(`${page}/feed`, { method: 'POST', body: { message: text, attached_media: att } })).id;
  } else id = (await graph(`${page}/feed`, { method: 'POST', body: { message: text, ...(p.link ? { link: p.link } : {}) } })).id;
  let url = null;
  try { url = (await graph(`${id}?fields=permalink_url`)).permalink_url || null; } catch { /* videos answer later */ }
  return { id, url };
}

async function publishInstagram(p, text) {
  const ig = await igAccount();
  if (!ig) throw new Error('No hay una cuenta de Instagram profesional conectada a la página de Facebook.');
  const imgs = p.media.filter((m) => m.kind === 'image'), vid = p.media.find((m) => m.kind === 'video');
  let creation;
  if (vid) {
    creation = (await graph(`${ig.id}/media`, { method: 'POST', body: { media_type: 'REELS', video_url: vid.url, caption: text, share_to_feed: true } })).id;
    await waitIgContainer(creation, 8 * 60e3);
  } else if (imgs.length === 1) {
    creation = (await graph(`${ig.id}/media`, { method: 'POST', body: { image_url: imgs[0].url, caption: text } })).id;
    await waitIgContainer(creation, 60e3);
  } else {
    const kids = [];
    for (const m of imgs) kids.push((await graph(`${ig.id}/media`, { method: 'POST', body: { image_url: m.url, is_carousel_item: true } })).id);
    for (const k of kids) await waitIgContainer(k, 60e3);
    creation = (await graph(`${ig.id}/media`, { method: 'POST', body: { media_type: 'CAROUSEL', children: kids.join(','), caption: text } })).id;
    await waitIgContainer(creation, 60e3);
  }
  const id = (await graph(`${ig.id}/media_publish`, { method: 'POST', body: { creation_id: creation } })).id;
  let url = null;
  try { url = (await graph(`${id}?fields=permalink`)).permalink || null; } catch { /* optional */ }
  return { id, url };
}

const running = new Set();
/** Publishes one post on every chosen network that has not published it yet. */
export async function publishPost(id) {
  if (running.has(id)) return getPost(id);
  running.add(id);
  try {
    const claimed = db.prepare("UPDATE social_posts SET status = 'publishing', updated_at = datetime('now') WHERE id = ? AND status IN ('scheduled','failed','partial')").run(id).changes;
    if (!claimed) return getPost(id);
    const p = getPost(id);
    const results = { ...p.results };
    const problems = M.pageToken ? postProblems(p) : ['Meta no está configurado: faltan las variables de la página en Easypanel → Entorno.'];
    if (problems.length) {
      db.prepare("UPDATE social_posts SET status = 'failed', error = ?, updated_at = datetime('now') WHERE id = ?").run(problems.join(' '), id);
      return getPost(id);
    }
    const text = finalText(p);
    for (const plat of p.platforms) {
      if (results[plat]?.id) continue;
      try { results[plat] = { ...(plat === 'facebook' ? await publishFacebook(p, text) : await publishInstagram(p, text)), at: sqlNow() }; }
      catch (e) { results[plat] = { error: e.message, at: sqlNow() }; }
      db.prepare('UPDATE social_posts SET results = ? WHERE id = ?').run(JSON.stringify(results), id);
    }
    const ok = p.platforms.filter((x) => results[x]?.id).length;
    const status = ok === p.platforms.length ? 'published' : ok ? 'partial' : 'failed';
    const err = p.platforms.filter((x) => results[x]?.error).map((x) => `${x === 'facebook' ? 'Facebook' : 'Instagram'}: ${results[x].error}`).join(' · ') || null;
    db.prepare(`UPDATE social_posts SET status = ?, error = ?, results = ?, published_at = CASE WHEN ? > 0 THEN COALESCE(published_at, datetime('now')) ELSE published_at END, updated_at = datetime('now') WHERE id = ?`)
      .run(status, err, JSON.stringify(results), ok, id);
    audit({ actor: 'social' }, 'publish', 'social_post', id, { status });
    return getPost(id);
  } finally { running.delete(id); }
}

export function startSocialScheduler() {
  // A post cut off by a restart is not retried blindly (it could duplicate): it is marked for review.
  db.prepare("UPDATE social_posts SET status = 'failed', error = 'Se interrumpió mientras se publicaba. Revisa en Facebook/Instagram si salió antes de reintentar.' WHERE status = 'publishing'").run();
  const tick = async () => {
    if (!M.pageToken) return;
    const due = db.prepare("SELECT id FROM social_posts WHERE status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= datetime('now') ORDER BY scheduled_at LIMIT 5").all();
    for (const r of due) await publishPost(r.id).catch((e) => console.error('social publish', e.message));
  };
  setTimeout(tick, 30e3).unref();
  setInterval(tick, 60e3).unref();
}

export function deletePost(id) {
  const p = db.prepare('SELECT media FROM social_posts WHERE id = ?').get(id);
  if (!p) return false;
  db.prepare('DELETE FROM social_posts WHERE id = ?').run(id);
  removeMediaIfUnused(parse(p.media, []));
  return true;
}
export { removeMediaIfUnused };

// ---------------------------------------------------------------- comments
function linkPost(platform, postExt) {
  if (!postExt) return null;
  const rows = db.prepare("SELECT id, results FROM social_posts WHERE status IN ('published','partial') AND published_at > datetime('now','-180 days')").all();
  for (const r of rows) {
    const id = parse(r.results, {})[platform]?.id;
    if (id && (id === postExt || (platform === 'facebook' && String(postExt).endsWith('_' + String(id).split('_').pop())))) return r.id;
  }
  return null;
}
function storeComment(c) {
  const post = linkPost(c.platform, c.post_ext_id);
  const caption = c.post_caption ?? (post ? db.prepare('SELECT caption FROM social_posts WHERE id = ?').get(post)?.caption : null);
  const r = db.prepare(`INSERT OR IGNORE INTO social_comments (platform, ext_id, post_ext_id, post_id, post_caption, post_link, parent_ext_id, author_id, author_name, text, commented_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(c.platform, c.ext_id, c.post_ext_id || null, post, caption ? String(caption).slice(0, 300) : null, c.post_link || null, c.parent_ext_id || null,
    c.author_id || null, c.author_name || null, String(c.text || '').slice(0, 4000), c.at || sqlNow());
  return r.changes > 0;
}
const isOwn = async (platform, authorId) => {
  if (!authorId) return false;
  if (platform === 'facebook') return String(authorId) === String(await pageId().catch(() => ''));
  const ig = await igAccount(); return !!ig && String(authorId) === String(ig.id);
};
const metaTime = (t) => (t ? new Date(typeof t === 'number' ? t * 1000 : t).toISOString().slice(0, 19).replace('T', ' ') : null);

/** Webhook: a new comment on the Facebook Page (field "feed") or on Instagram (field "comments"). */
export async function handleSocialComment(platform, v) {
  if (!v) return;
  if (platform === 'facebook') {
    if (v.item !== 'comment' || v.verb !== 'add' || !v.comment_id) return;
    if (await isOwn('facebook', v.from?.id)) return;
    storeComment({ platform, ext_id: v.comment_id, post_ext_id: v.post_id, parent_ext_id: v.parent_id !== v.post_id ? v.parent_id : null, author_id: v.from?.id, author_name: v.from?.name, text: v.message, at: metaTime(v.created_time) });
  } else {
    if (!v.id) return;
    if (await isOwn('instagram', v.from?.id)) return;
    storeComment({ platform, ext_id: v.id, post_ext_id: v.media?.id, parent_ext_id: v.parent_id || null, author_id: v.from?.id, author_name: v.from?.username ? '@' + v.from.username : null, text: v.text });
  }
}

/** Pulls the comments of the latest posts on both networks (also posts made outside the CRM). */
export async function syncComments() {
  if (!M.pageToken) { const e = new Error('Meta no está configurado.'); e.code = 400; throw e; }
  let added = 0; const errors = [];
  try {
    const page = await pageId();
    const posts = (await graph(`${page}/posts?fields=id,message,permalink_url&limit=12`)).data || [];
    for (const p of posts) {
      const cs = (await graph(`${p.id}/comments?fields=id,message,from,created_time,parent{id}&filter=stream&limit=100`)).data || [];
      for (const c of cs) {
        if (await isOwn('facebook', c.from?.id)) continue;
        if (storeComment({ platform: 'facebook', ext_id: c.id, post_ext_id: p.id, post_caption: p.message, post_link: p.permalink_url, parent_ext_id: c.parent?.id, author_id: c.from?.id, author_name: c.from?.name, text: c.message, at: metaTime(c.created_time) })) added++;
      }
    }
  } catch (e) { errors.push('Facebook: ' + e.message); }
  try {
    const ig = await igAccount();
    if (ig) {
      const media = (await graph(`${ig.id}/media?fields=id,caption,permalink&limit=12`)).data || [];
      for (const m of media) {
        const cs = (await graph(`${m.id}/comments?fields=id,text,username,timestamp,from,replies{id,text,username,timestamp,from}&limit=50`)).data || [];
        for (const c of cs) {
          for (const x of [c, ...(c.replies?.data || []).map((r) => ({ ...r, parent: c.id }))]) {
            const author = x.from?.id;
            if (await isOwn('instagram', author) || (ig.username && x.username === ig.username)) continue;
            if (storeComment({ platform: 'instagram', ext_id: x.id, post_ext_id: m.id, post_caption: m.caption, post_link: m.permalink, parent_ext_id: x.parent || null, author_id: author, author_name: x.username ? '@' + x.username : null, text: x.text, at: metaTime(x.timestamp) })) added++;
          }
        }
      }
    }
  } catch (e) { errors.push('Instagram: ' + e.message); }
  return { added, errors };
}

const getComment = (id) => db.prepare('SELECT * FROM social_comments WHERE id = ?').get(id);

/** Replies in public under the comment, and/or privately by DM (once, within 7 days). */
export async function replyComment(id, { text, privateText }, userId) {
  const c = getComment(id);
  if (!c) { const e = new Error('Comentario no encontrado'); e.code = 404; throw e; }
  const pub = String(text || '').trim().slice(0, 2000), priv = String(privateText || '').trim().slice(0, 1000);
  if (!pub && !priv) { const e = new Error('Escribe la respuesta.'); e.code = 400; throw e; }
  if (pub) {
    if (c.platform === 'facebook') await graph(`${c.ext_id}/comments`, { method: 'POST', body: { message: pub } });
    else await graph(`${c.ext_id}/replies`, { method: 'POST', body: { message: pub } });
  }
  if (priv) {
    if (c.private_text) { const e = new Error('Ya se le envió un mensaje privado por este comentario (Meta permite uno).'); e.code = 400; throw e; }
    const ageDays = (Date.now() - new Date(c.commented_at.replace(' ', 'T') + 'Z').getTime()) / 864e5;
    if (ageDays > 7) { const e = new Error('Pasaron más de 7 días: Meta ya no permite el mensaje privado por este comentario.'); e.code = 400; throw e; }
    await graph(`${await pageId()}/messages`, { method: 'POST', body: { recipient: { comment_id: c.ext_id }, message: { text: priv } } });
  }
  db.prepare(`UPDATE social_comments SET status = 'replied', reply_text = COALESCE(?, reply_text), private_text = COALESCE(?, private_text), replied_by = ?, replied_at = datetime('now'), error = NULL WHERE id = ?`)
    .run(pub || null, priv || null, userId ?? null, id);
  return getComment(id);
}

export async function hideComment(id, hide = true) {
  const c = getComment(id);
  if (!c) { const e = new Error('Comentario no encontrado'); e.code = 404; throw e; }
  if (c.platform === 'facebook') await graph(c.ext_id, { method: 'POST', body: { is_hidden: !!hide } });
  else await graph(c.ext_id, { method: 'POST', body: { hide: !!hide } });
  db.prepare('UPDATE social_comments SET status = ? WHERE id = ?').run(hide ? 'hidden' : 'new', id);
  return getComment(id);
}

export const newCommentsCount = () => db.prepare("SELECT COUNT(*) n FROM social_comments WHERE status = 'new' AND commented_at > datetime('now','-14 days')").get().n;
