import { onReply } from './funnels.js';
import { handleAutoReply } from './flows.js';
import crypto from 'node:crypto';
import { db, getSettings } from './db.js';
import { config } from './config.js';
import { notifyLoanOwner } from './pro.js';

const digits = (p) => String(p || '').replace(/\D/g, '').slice(-10);

/** Finds the borrower (and their most relevant loan) for a phone number or email address. */
export function matchSender({ phone, email }) {
  let b = null;
  if (email) b = db.prepare('SELECT id FROM borrowers WHERE lower(email) = lower(?) ORDER BY id DESC').get(email.trim());
  if (!b && phone && digits(phone).length === 10) {
    const d = digits(phone);
    b = db.prepare('SELECT id, phone FROM borrowers WHERE phone IS NOT NULL').all().find((x) => digits(x.phone) === d) || null;
  }
  if (!b) return null;
  const loan = db.prepare(`SELECT id FROM loans WHERE borrower_id = ? OR co_borrower_id = ?
    ORDER BY status = 'active' DESC, updated_at DESC, id DESC`).get(b.id, b.id);
  return { borrowerId: b.id, loanId: loan?.id ?? null };
}

/** Stores a message received from a client. Returns the new message id, or null if it was a duplicate. */
export function recordInbound({ channel, sender, body, subject = null, extId = null, loanId = null }) {
  body = String(body || '').trim().slice(0, 10000);
  if (!body) return null;
  if (!loanId) loanId = matchSender(channel === 'email' ? { email: sender } : { phone: sender })?.loanId ?? null;
  try {
    const r = db.prepare(`INSERT INTO messages (loan_id, channel, recipient, subject, body, status, direction, sender, ext_id)
      VALUES (?,?,?,?,?,'received','in',?,?)`).run(loanId, channel, 'equipo', subject, body, sender, extId);
    if (loanId) {
      const label = { sms: 'SMS', whatsapp: 'WhatsApp', email: 'Email', portal: 'Portal' }[channel] || channel;
      db.prepare('INSERT INTO activities (loan_id, type, body, meta, actor) VALUES (?,?,?,?,?)')
        .run(loanId, 'inbound', `Mensaje del cliente (${label}):\n${body}`, JSON.stringify({ channel, sender }), 'Cliente');
      onReply(loanId, body);
      const who = db.prepare('SELECT b.first_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(loanId)?.first_name || 'un cliente';
      notifyLoanOwner(loanId, { title: `💬 ${who} te escribió`, body: `Nuevo mensaje por ${label}`, url: `/inbox?loan=${loanId}` });
    }
    try { handleAutoReply({ channel, sender, body, loanId, messageId: r.lastInsertRowid }); } catch (e) { console.error('auto-reply', e.message); }
    return r.lastInsertRowid;
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) return null;
    throw e;
  }
}

/** Validates Twilio's X-Twilio-Signature header (HMAC-SHA1 of URL + sorted POST params). */
export function validTwilioSignature(url, params, signature) {
  if (!config.twilio?.token || !signature) return false;
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join('');
  const expected = crypto.createHmac('sha1', config.twilio.token).update(data).digest('base64');
  const a = Buffer.from(expected), b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Removes the quoted previous message from an email reply. */
export function stripQuoted(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  const out = [];
  for (const line of lines) {
    if (/^(On .+wrote:|El .+escribi[oó]:|-{2,}\s*Original Message|De:\s|From:\s|_{5,})/i.test(line.trim())) break;
    if (line.startsWith('>')) continue;
    out.push(line);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ---------- Email replies via IMAP (optional) ----------
export const imapConfig = () => (process.env.IMAP_HOST ? {
  host: process.env.IMAP_HOST,
  port: Number(process.env.IMAP_PORT || 993),
  secure: process.env.IMAP_SECURE !== 'false',
  auth: { user: process.env.IMAP_USER || config.smtp?.auth?.user, pass: process.env.IMAP_PASS || config.smtp?.auth?.pass },
  mailbox: process.env.IMAP_MAILBOX || 'INBOX',
} : null);

/** Reads new emails and stores those that come from known clients. Unknown senders are ignored. */
export async function pollImap() {
  const cfg = imapConfig();
  if (!cfg?.auth?.user) return { skipped: true };
  const { ImapFlow } = await import('imapflow');
  const { simpleParser } = await import('mailparser');
  const client = new ImapFlow({ host: cfg.host, port: cfg.port, secure: cfg.secure, auth: cfg.auth, logger: false });
  let stored = 0;
  await client.connect();
  const lock = await client.getMailboxLock(cfg.mailbox);
  try {
    const s = getSettings();
    const box = client.mailbox;
    let last = Number(s.imap_last_uid || 0);
    if (s.imap_uidvalidity !== String(box.uidValidity)) last = Math.max(0, (box.uidNext || 1) - 1); // first run: only new mail from now on
    const upd = db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value");
    let maxUid = last;
    if ((box.uidNext || 0) - 1 > last) {
      for await (const msg of client.fetch(`${last + 1}:*`, { uid: true, source: true }, { uid: true })) {
        if (msg.uid <= last) continue;
        maxUid = Math.max(maxUid, msg.uid);
        const mail = await simpleParser(msg.source);
        const from = mail.from?.value?.[0]?.address;
        if (!from || (config.smtp?.from && from.toLowerCase() === String(config.smtp.from).toLowerCase())) continue;
        const match = matchSender({ email: from });
        if (!match) continue;
        const body = stripQuoted(mail.text || '');
        if (recordInbound({ channel: 'email', sender: from, body, subject: mail.subject || null, extId: mail.messageId ? 'mail:' + mail.messageId : null, loanId: match.loanId })) stored++;
      }
    }
    upd.run('imap_last_uid', String(maxUid));
    upd.run('imap_uidvalidity', String(box.uidValidity));
  } finally {
    lock.release();
    await client.logout().catch(() => {});
  }
  return { stored };
}

export function startImapPoller() {
  if (!imapConfig()) return;
  const run = () => pollImap().catch((e) => console.error('IMAP:', e.message));
  setTimeout(run, 10_000);
  setInterval(run, 2 * 60_000).unref();
}
