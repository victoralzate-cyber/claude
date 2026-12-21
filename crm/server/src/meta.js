// Meta integration: Facebook Messenger, Instagram DMs, WhatsApp Cloud API and Facebook Lead Ads.
// All credentials come from environment variables; nothing is stored in the database.
import crypto from 'node:crypto';
import { db, getSettings, audit } from './db.js';
import { config } from './config.js';
import { PROGRAMS } from './domain.js';
import { createLoan, logActivity } from './loans.js';
import { recordInbound } from './inbox.js';
import { sendNotice } from './notify.js';
import { queueAiReply } from './aiagent.js';
import { assignLead, announceLead } from './pro.js';
import { handleSocialComment } from './social.js';

const M = config.meta;
export const metaStatus = () => ({
  webhook: !!(M.appSecret && M.verifyToken),
  messenger: !!(M.appSecret && M.pageToken),
  instagram: !!(M.appSecret && M.pageToken),
  whatsappCloud: !!(M.waToken && M.waPhoneId),
  leadAds: !!(M.appSecret && M.pageToken),
});

/** Validates X-Hub-Signature-256 (HMAC-SHA256 of the raw body with the app secret). */
export function validMetaSignature(raw, header) {
  if (!M.appSecret || !header || !String(header).startsWith('sha256=')) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', M.appSecret).update(raw).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(String(header));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function graph(path, { method = 'GET', body, token = M.pageToken } = {}) {
  const url = `${M.graph}/${path}${path.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(token || '')}`;
  const res = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new Error(`Meta ${res.status}: ${data.error?.message || 'error'}`);
  return data;
}

const defaultLo = () => db.prepare("SELECT id FROM users WHERE active = 1 AND role IN ('lo','admin') ORDER BY role = 'lo' DESC, id LIMIT 1").get();

export function newLead({ first, last = '', email = null, phone = null, source, note, program = 'conventional', purpose = 'purchase', actor }) {
  const lo = { id: assignLead({ program }) ?? defaultLo()?.id };
  const out = db.transaction(() => {
    const bid = db.prepare('INSERT INTO borrowers (first_name, last_name, email, phone, source, owner_id) VALUES (?,?,?,?,?,?)')
      .run(first || 'Sin nombre', last, email, phone, source, lo?.id ?? null).lastInsertRowid;
    const loanId = createLoan({ borrower_id: bid, program, purpose, source, lo_id: lo?.id ?? null }, null);
    if (note) logActivity(loanId, 'portal', note, { actor });
    return { borrowerId: Number(bid), loanId };
  })();
  announceLead(out.loanId);
  return out;
}

/** Finds or creates the CRM contact for a Messenger/Instagram user. */
async function socialContact(platform, psid) {
  let c = db.prepare('SELECT * FROM social_contacts WHERE platform = ? AND psid = ?').get(platform, psid);
  if (c) return c;
  let name = null, username = null;
  try {
    const p = platform === 'instagram' ? await graph(`${psid}?fields=name,username`) : await graph(`${psid}?fields=first_name,last_name`);
    name = platform === 'instagram' ? (p.name || p.username) : `${p.first_name || ''} ${p.last_name || ''}`.trim();
    username = p.username || null;
  } catch (e) { console.error('Meta profile:', e.message); }
  let ids = { borrowerId: null, loanId: null };
  if (getSettings().social_autolead !== '0') {
    const [first, ...rest] = (name || (platform === 'instagram' ? 'Instagram' : 'Messenger')).split(' ');
    ids = newLead({ first, last: rest.join(' '), source: 'Redes sociales (mensaje directo)', actor: platform === 'instagram' ? 'Instagram' : 'Messenger',
      note: `Nuevo lead que escribió por ${platform === 'instagram' ? 'Instagram' : 'Facebook Messenger'}${username ? ` (@${username})` : ''}` });
  }
  db.prepare('INSERT INTO social_contacts (platform, psid, name, username, borrower_id, loan_id) VALUES (?,?,?,?,?,?)').run(platform, psid, name, username, ids.borrowerId, ids.loanId);
  return db.prepare('SELECT * FROM social_contacts WHERE platform = ? AND psid = ?').get(platform, psid);
}

function notifyLo(loanId, title, body) {
  if (getSettings().inbox_notify_lo === '0' || !loanId) return;
  const r = db.prepare('SELECT u.email FROM loans l JOIN users u ON u.id = l.lo_id WHERE l.id = ?').get(loanId);
  if (r?.email) sendNotice('email', r.email, title, `${body}\n\nResponder: ${config.publicUrl}/inbox?loan=${loanId}`);
}

async function handleMessaging(platform, ev) {
  const msg = ev.message;
  if (!msg || msg.is_echo || !ev.sender?.id) return;
  const psid = String(ev.sender.id);
  if (M.pageId && psid === String(M.pageId)) return;
  let body = msg.text || '';
  const att = (msg.attachments || []).length;
  if (att) body += `${body ? '\n\n' : ''}📎 Envió ${att} archivo(s). Pídele que lo suba a su portal para guardarlo cifrado.`;
  const c = await socialContact(platform, psid);
  db.prepare("UPDATE social_contacts SET last_in_at = datetime('now') WHERE id = ?").run(c.id);
  const id = recordInbound({ channel: platform, sender: `${platform}:${psid}`, body, extId: msg.mid ? 'meta:' + msg.mid : null, loanId: c.loan_id });
  if (id) queueAiReply(c.loan_id, platform, psid);
  if (id) notifyLo(c.loan_id, `Nuevo mensaje de ${c.name || 'un cliente'} por ${platform === 'instagram' ? 'Instagram' : 'Messenger'}`, body);
}

async function handleWhatsappCloud(value) {
  const names = Object.fromEntries((value.contacts || []).map((c) => [c.wa_id, c.profile?.name]));
  for (const m of value.messages || []) {
    let body = m.text?.body || m.button?.text || m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || '';
    if (['image', 'document', 'video', 'audio'].includes(m.type)) body += `${body ? '\n\n' : ''}📎 Envió un archivo (${m.type}) por WhatsApp. Pídele que lo suba a su portal para guardarlo cifrado.`;
    const phone = '+' + String(m.from).replace(/\D/g, '');
    let id = recordInbound({ channel: 'whatsapp', sender: phone, body, extId: 'wa:' + m.id });
    if (!id) continue;
    let loanId = db.prepare('SELECT loan_id FROM messages WHERE id = ?').get(id).loan_id;
    if (!loanId && getSettings().social_autolead !== '0') {
      const [first, ...rest] = (names[m.from] || 'WhatsApp').split(' ');
      loanId = newLead({ first, last: rest.join(' '), phone, source: 'WhatsApp', actor: 'WhatsApp', note: 'Nuevo lead que escribió por WhatsApp' }).loanId;
      db.prepare('UPDATE messages SET loan_id = ? WHERE loan_id IS NULL AND sender = ?').run(loanId, phone);
    }
    queueAiReply(loanId, 'whatsapp', phone);
    notifyLo(loanId, `Nuevo WhatsApp de ${names[m.from] || phone}`, body);
  }
}

async function handleLeadgen(value) {
  if (!value?.leadgen_id) return;
  const lead = await graph(`${value.leadgen_id}?fields=field_data,created_time,ad_name,form_id,campaign_name`);
  const f = Object.fromEntries((lead.field_data || []).map((x) => [x.name, (x.values || []).join(', ')]));
  const full = f.full_name || [f.first_name, f.last_name].filter(Boolean).join(' ') || 'Lead Facebook';
  const [first, ...rest] = full.split(' ');
  const phone = (f.phone_number || f.phone || '').replace(/[^\d+]/g, '') || null;
  const email = f.email || null;
  const known = ['full_name', 'first_name', 'last_name', 'phone_number', 'phone', 'email'];
  const answers = Object.entries(f).filter(([k]) => !known.includes(k)).map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`).join('\n');
  const program = Object.keys(PROGRAMS).find((p) => (answers + ' ' + (lead.ad_name || '')).toLowerCase().includes(p)) || 'conventional';
  const { loanId } = newLead({ first: f.first_name || first, last: f.last_name || rest.join(' '), email, phone, program, source: 'Facebook / Instagram Ads', actor: 'Lead Ads',
    note: `Nuevo lead de anuncio de Facebook/Instagram${lead.campaign_name ? `\nCampaña: ${lead.campaign_name}` : ''}${lead.ad_name ? `\nAnuncio: ${lead.ad_name}` : ''}${answers ? `\n${answers}` : ''}` });
  audit({ actor: 'meta-leadads' }, 'lead_created', 'loan', loanId);
  notifyLo(loanId, `Nuevo lead de Facebook: ${full}`, `${full}\n${[phone, email].filter(Boolean).join(' · ')}\n${answers}`);
}

/** Processes one webhook delivery from Meta. */
export async function handleMetaWebhook(payload) {
  for (const entry of payload.entry || []) {
    if (payload.object === 'page' || payload.object === 'instagram') {
      const platform = payload.object === 'instagram' ? 'instagram' : 'messenger';
      for (const ev of entry.messaging || []) await handleMessaging(platform, ev).catch((e) => console.error('Meta msg:', e.message));
      for (const ch of entry.changes || []) {
        if (ch.field === 'leadgen') await handleLeadgen(ch.value).catch((e) => console.error('Lead Ads:', e.message));
        else if (ch.field === 'feed' || ch.field === 'comments') await handleSocialComment(platform === 'instagram' ? 'instagram' : 'facebook', ch.value).catch((e) => console.error('Comentario:', e.message));
      }
    } else if (payload.object === 'whatsapp_business_account') {
      for (const ch of entry.changes || []) if (ch.field === 'messages') await handleWhatsappCloud(ch.value).catch((e) => console.error('WA Cloud:', e.message));
    }
  }
}

const hoursSince = (t) => (t ? (Date.now() - new Date(t.replace(' ', 'T') + 'Z').getTime()) / 36e5 : Infinity);

/** Sends a Messenger / Instagram reply. Meta allows free replies for 24 h after the client's last message, and 7 days with the HUMAN_AGENT tag. */
export async function sendSocial(platform, psid, text) {
  if (!M.pageToken) throw new Error(`${platform === 'instagram' ? 'Instagram' : 'Messenger'} no configurado (Meta)`);
  const c = db.prepare('SELECT last_in_at FROM social_contacts WHERE platform = ? AND psid = ?').get(platform, psid);
  const h = hoursSince(c?.last_in_at);
  if (h > 24 * 7) throw new Error('Pasaron más de 7 días desde su último mensaje: Meta no permite escribirle. Usa otro canal.');
  const body = { recipient: { id: psid }, message: { text: text.slice(0, 2000) }, ...(h <= 24 ? { messaging_type: 'RESPONSE' } : { messaging_type: 'MESSAGE_TAG', tag: 'HUMAN_AGENT' }) };
  await graph(`${M.pageId || 'me'}/messages`, { method: 'POST', body });
}

/** Sends a WhatsApp message with the Cloud API (free-form text only within 24 h of the client's last message). */
export async function sendWhatsappCloud(to, text) {
  const d = String(to).replace(/\D/g, '');
  const digits10 = d.slice(-10);
  const last = db.prepare("SELECT MAX(created_at) t FROM messages WHERE channel = 'whatsapp' AND direction = 'in' AND substr(replace(replace(replace(replace(sender,'+',''),'-',''),' ',''),'(',''), -10) = ?").get(digits10)?.t;
  if (hoursSince(last) > 24) throw new Error('WhatsApp solo permite texto libre dentro de 24 h desde el último mensaje del cliente. Usa WhatsApp (app), SMS o el portal.');
  await graph(`${M.waPhoneId}/messages`, { method: 'POST', token: M.waToken, body: { messaging_product: 'whatsapp', to: d.length === 10 ? '1' + d : d, type: 'text', text: { body: text.slice(0, 4096), preview_url: true } } });
}

/** Sends an approved WhatsApp template (needed to write after the 24 h window). code: template language, e.g. es or en_US. */
export async function sendWhatsappTemplate(to, name, code = 'es') {
  if (!(M.waToken && M.waPhoneId)) throw new Error('WhatsApp Cloud API no configurado');
  const d = String(to).replace(/\D/g, '');
  await graph(`${M.waPhoneId}/messages`, { method: 'POST', token: M.waToken, body: { messaging_product: 'whatsapp', to: d.length === 10 ? '1' + d : d, type: 'template', template: { name, language: { code } } } });
}

/** Quick connectivity check for the settings page. */
export async function testMeta() {
  const out = {};
  if (M.pageToken) { try { const me = await graph('me?fields=id,name'); out.page = me.name; } catch (e) { out.pageError = e.message; } }
  if (M.waToken && M.waPhoneId) { try { const p = await graph(`${M.waPhoneId}?fields=display_phone_number,verified_name`, { token: M.waToken }); out.whatsapp = `${p.verified_name || ''} ${p.display_phone_number || ''}`.trim() || 'conectado'; } catch (e) { out.whatsappError = e.message; } }
  return out;
}
