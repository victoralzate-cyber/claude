import nodemailer from 'nodemailer';
import { db, getSettings } from './db.js';
import { config } from './config.js';
import { PROGRAMS, STAGES } from './domain.js';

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
  };
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}

async function sendSms(to, body) {
  const { sid, token, from } = config.twilio;
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
  });
  if (!res.ok) throw new Error(`Twilio ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

export const channelsAvailable = () => ({ email: !!transport, sms: !!config.twilio });

/**
 * Sends (or logs) a message. Channels: email | sms. If the provider is not configured,
 * the message is stored with status "not_sent" so nothing is ever reported as delivered falsely.
 */
export async function sendMessage({ loanId, channel, to, subject, body, userId }) {
  const info = db.prepare('INSERT INTO messages (loan_id, channel, recipient, subject, body, user_id) VALUES (?,?,?,?,?,?)')
    .run(loanId ?? null, channel, to, subject ?? null, body, userId ?? null);
  const id = info.lastInsertRowid;
  let status = 'sent', error = null;
  try {
    if (channel === 'email') {
      if (!transport) throw new Error('Email (SMTP) no configurado');
      await transport.sendMail({ from: config.smtp.from, to, subject: subject || getSettings().company_name, text: body });
    } else if (channel === 'sms') {
      if (!config.twilio) throw new Error('SMS (Twilio) no configurado');
      await sendSms(to, body);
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
