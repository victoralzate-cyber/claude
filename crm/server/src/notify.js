import { sendSocial, sendWhatsappCloud } from './meta.js';
import nodemailer from 'nodemailer';
import { db, getSettings } from './db.js';
import { config } from './config.js';
import { PROGRAMS, STAGES } from './domain.js';
import { autoTextHold } from './compliance.js';

const transport = config.smtp ? nodemailer.createTransport(config.smtp) : null;

const money = (n) => (n ? '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 }) : '—');
const fdate = (d) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('es-US', { day: 'numeric', month: 'long', year: 'numeric' }) : 'por confirmar');

export function loanContext(loanId) {
  const loan = db.prepare('SELECT * FROM loans WHERE id = ?').get(loanId);
  if (!loan) return null;
  const borrower = db.prepare('SELECT * FROM borrowers WHERE id = ?').get(loan.borrower_id);
  const realtor = loan.realtor_id ? db.prepare('SELECT * FROM partners WHERE id = ?').get(loan.realtor_id) : null;
  const lo = loan.lo_id ? db.prepare('SELECT name, email, phone, nmls FROM users WHERE id = ?').get(loan.lo_id) : null;
  return { loan, borrower, realtor, lo };
}

export function renderTemplate(text, ctx) {
  if (!ctx) return text;
  const { loan, borrower, realtor, lo } = ctx;
  const pending = db.prepare("SELECT name FROM items WHERE loan_id = ? AND borrower_visible = 1 AND status IN ('needed','rejected') ORDER BY sort").all(loan.id);
  const s = getSettings();
  const vars = {
    nombre: borrower.first_name,
    nombre_completo: `${borrower.first_name} ${borrower.last_name}`.trim(),
    programa: PROGRAMS[loan.program]?.name || loan.program,
    monto: money(loan.amount),
    precio: money(loan.purchase_price),
    etapa: STAGES.find((x) => x.key === loan.stage)?.name || loan.stage,
    direccion: loan.property_address || 'propiedad por definir',
    fecha_cierre: fdate(loan.closing_date),
    realtor: realtor?.name || 'tu Realtor',
    lo_nombre: lo?.name || s.company_name,
    lo_telefono: lo?.phone || s.company_phone,
    numero: loan.number,
    portal: `${config.publicUrl}/p/${loan.portal_token}`,
    documentos_pendientes: pending.length ? pending.map((p) => '• ' + p.name).join('\n') : '¡Ya tenemos todo lo necesario! ✅',
    empresa: s.company_name,
    calculadora: `${config.publicUrl}/calculadora`,
    aplicar: `${config.publicUrl}/apply`,
    agendar: `${config.publicUrl}/agendar`,
    alerta: `${config.publicUrl}/alerta-tasa`,
    guias: `${config.publicUrl}/guia`,
    review: s.review_url || `${config.publicUrl}/p/${loan.portal_token}`,
  };
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}

async function sendSms(to, body, whatsapp = false) {
  const { sid, token } = config.twilio;
  const from = whatsapp ? `whatsapp:${config.twilio.whatsappFrom}` : config.twilio.from;
  if (whatsapp) to = `whatsapp:${to}`;
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
  });
  if (!res.ok) throw new Error(`Twilio ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Branded HTML version of a plain-text message (navy header, gold rule, logo, footer with disclaimer). */
/** `track` (campaigns only): { link(url) → tracked url, pixel: open-tracking image url }. The unsubscribe link is never tracked. */
export function brandedEmail(subject, body, track = null) {
  const s = getSettings();
  const logo = `${config.publicUrl}/brand/logo.png`;
  const href = (u) => (track?.link && !u.includes('/api/public/unsubscribe') ? esc(track.link(u.replace(/&amp;/g, '&'))) : u);
  const html = esc(body)
    .replace(/(https?:\/\/[^\s<]+)/g, (u) => u.includes('/p/') || u.includes('/r/')
      ? `<a href="${href(u)}" style="display:inline-block;margin:6px 0;padding:12px 22px;border-radius:8px;background:#b07908;background-image:linear-gradient(100deg,#b07908,#f4e478);color:#03002e;font-weight:700;text-decoration:none">Abrir mi portal seguro →</a>`
      : `<a href="${href(u)}" style="color:#8a5f06">${u}</a>`)
    .split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, '<br>')}</p>`).join('');
  const contact = [s.company_phone, s.company_email, s.company_website, s.company_nmls && `NMLS #${esc(s.company_nmls)}`].filter(Boolean).map(esc).join(' &nbsp;·&nbsp; ');
  return `<!doctype html><html><body style="margin:0;background:#f5f5f9;font-family:Montserrat,Segoe UI,Arial,sans-serif;color:#0c0a2e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f9;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="background:#03002e;padding:26px 32px" align="left"><img src="${logo}" width="150" alt="${esc(s.company_name)}" style="display:block;border:0;width:150px;height:auto"></td></tr>
<tr><td style="height:4px;background:#b07908;background-image:linear-gradient(90deg,#b07908,#f4e478);font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:30px 32px 10px;font-size:15px;line-height:1.6">${subject ? `<h1 style="margin:0 0 18px;font-size:20px;color:#03002e">${esc(subject)}</h1>` : ''}${html}</td></tr>
<tr><td style="padding:18px 32px 26px;border-top:1px solid #ececf2;font-size:12px;line-height:1.5;color:#6b6a80">
<strong style="color:#03002e">${esc(s.company_name)}</strong>${s.company_tagline ? ` — ${esc(s.company_tagline)}` : ''}<br>${contact}
<p style="margin:10px 0 0;font-size:11px;color:#8b8aa0">${esc(s.disclaimer)}</p></td></tr>
</table></td></tr></table>${track?.pixel ? `<img src="${esc(track.pixel)}" width="1" height="1" alt="" style="display:block;border:0;width:1px;height:1px">` : ''}</body></html>`;
}

export const channelsAvailable = () => ({ email: !!transport, sms: !!config.twilio, whatsapp: !!config.twilio?.whatsappFrom || !!(config.meta.waToken && config.meta.waPhoneId), messenger: !!config.meta.pageToken, instagram: !!config.meta.pageToken });

/**
 * Sends (or logs) a message. Channels: email | sms. If the provider is not configured,
 * the message is stored with status "not_sent" so nothing is ever reported as delivered falsely.
 */
export async function sendMessage({ loanId, channel, to, subject, body, userId }) {
  // FTSA / TCPA: an automated text outside 8 am – 8 pm (client's time) or past 3 in 24 h waits in the scheduled queue.
  if (!userId && loanId && (channel === 'sms' || channel === 'whatsapp')) {
    const hold = autoTextHold({ loanId, to });
    if (hold) {
      const at = new Date(hold.until).toISOString().slice(0, 19).replace('T', ' ');
      db.prepare("INSERT INTO scheduled_messages (loan_id, channel, subject, body, send_at) VALUES (?,?,?,?,?)").run(loanId, channel, subject ?? null, body, at);
      db.prepare("INSERT INTO activities (loan_id, type, body, actor) VALUES (?, 'system', ?, 'Cumplimiento')")
        .run(loanId, `⏸️ Mensaje automático por ${channel === 'sms' ? 'SMS' : 'WhatsApp'} reprogramado para ${at} UTC. ${hold.reason}.`);
      return { id: null, status: 'scheduled', error: hold.reason };
    }
  }
  const info = db.prepare("INSERT INTO messages (loan_id, channel, recipient, subject, body, user_id, direction, read_at) VALUES (?,?,?,?,?,?,'out',datetime('now'))")
    .run(loanId ?? null, channel, to, subject ?? null, body, userId ?? null);
  const id = info.lastInsertRowid;
  let status = 'sent', error = null;
  try {
    if (channel === 'email') {
      if (!transport) throw new Error('Email (SMTP) no configurado');
      await transport.sendMail({ from: config.smtp.from, to, subject: subject || getSettings().company_name, text: body, html: brandedEmail(subject, body) });
    } else if (channel === 'sms') {
      if (!config.twilio) throw new Error('SMS (Twilio) no configurado');
      await sendSms(to, body);
    } else if (channel === 'whatsapp') {
      if (config.meta.waToken && config.meta.waPhoneId) await sendWhatsappCloud(to, body);
      else if (config.twilio?.whatsappFrom) await sendSms(to, body, true);
      else throw new Error('WhatsApp automático no configurado');
    } else if (channel === 'messenger' || channel === 'instagram') {
      await sendSocial(channel, to, body);
    } else if (channel === 'portal') {
      // Stored only: the client reads it in their secure portal.
    } else throw new Error('Canal no soportado');
  } catch (e) { status = 'not_sent'; error = e.message; }
  db.prepare('UPDATE messages SET status = ?, error = ? WHERE id = ?').run(status, error, id);
  if (loanId) {
    db.prepare('INSERT INTO activities (loan_id, type, body, meta, user_id, actor) VALUES (?,?,?,?,?,?)').run(
      loanId, channel, (subject ? subject + '\n\n' : '') + body,
      JSON.stringify({ to, status, error }), userId ?? null, userId ? null : 'Automatización');
  }
  return { id, status, error };
}

/** Sends a short notice without adding it to the conversation (e.g. "you have a new message in your portal"). */
export async function sendNotice(channel, to, subject, body) {
  try {
    if (!to) return false;
    if (channel === 'email' && transport) { await transport.sendMail({ from: config.smtp.from, to, subject, text: body, html: brandedEmail(subject, body) }); return true; }
    if (channel === 'sms' && config.twilio?.from) { await sendSms(to, body); return true; }
    if (channel === 'whatsapp' && config.twilio?.whatsappFrom) { await sendSms(to, body, true); return true; }
  } catch (e) { console.error('notice:', e.message); }
  return false;
}

/** Newsletter email: branded, with List-Unsubscribe headers (one-click). Never stored in a client's conversation. */
export async function sendBulkEmail({ to, subject, body, unsubscribe, track = null }) {
  if (!transport) return { ok: false, error: 'Email (SMTP) no configurado' };
  try {
    const headers = unsubscribe ? { 'List-Unsubscribe': `<${unsubscribe}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : {};
    await transport.sendMail({ from: config.smtp.from, to, subject, text: body, html: brandedEmail(subject, body, track), headers });
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message.slice(0, 300) }; }
}
