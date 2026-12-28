// Compliance guards shared by every automated sender.
// - Florida Telephone Solicitation Act (FTSA) and TCPA: automated texts only from 8 am to 8 pm in the
//   client's own time zone, and at most 3 automated texts / WhatsApp to the same person in 24 hours.
// - Reg Z / UDAAP: a text written by the AI that quotes rates, payments, money amounts or guarantees is
//   never sent on its own; it goes to a person to review.
import { db, getSettings } from './db.js';

export const SEND_START = 8, SEND_END = 20, MAX_AUTO_24H = 3;

// States that span two time zones list both: the window must be open in all of them.
const STATE_TZ = {
  AL: ['America/Chicago'], AK: ['America/Anchorage'], AZ: ['America/Phoenix'], AR: ['America/Chicago'], CA: ['America/Los_Angeles'],
  CO: ['America/Denver'], CT: ['America/New_York'], DE: ['America/New_York'], DC: ['America/New_York'], FL: ['America/New_York', 'America/Chicago'],
  GA: ['America/New_York'], HI: ['Pacific/Honolulu'], ID: ['America/Boise', 'America/Los_Angeles'], IL: ['America/Chicago'], IN: ['America/Indiana/Indianapolis', 'America/Chicago'],
  IA: ['America/Chicago'], KS: ['America/Chicago', 'America/Denver'], KY: ['America/New_York', 'America/Chicago'], LA: ['America/Chicago'], ME: ['America/New_York'],
  MD: ['America/New_York'], MA: ['America/New_York'], MI: ['America/Detroit', 'America/Chicago'], MN: ['America/Chicago'], MS: ['America/Chicago'],
  MO: ['America/Chicago'], MT: ['America/Denver'], NE: ['America/Chicago', 'America/Denver'], NV: ['America/Los_Angeles'], NH: ['America/New_York'],
  NJ: ['America/New_York'], NM: ['America/Denver'], NY: ['America/New_York'], NC: ['America/New_York'], ND: ['America/Chicago', 'America/Denver'],
  OH: ['America/New_York'], OK: ['America/Chicago'], OR: ['America/Los_Angeles', 'America/Boise'], PA: ['America/New_York'], PR: ['America/Puerto_Rico'],
  RI: ['America/New_York'], SC: ['America/New_York'], SD: ['America/Chicago', 'America/Denver'], TN: ['America/New_York', 'America/Chicago'], TX: ['America/Chicago', 'America/Denver'],
  UT: ['America/Denver'], VT: ['America/New_York'], VA: ['America/New_York'], WA: ['America/Los_Angeles'], WV: ['America/New_York'],
  WI: ['America/Chicago'], WY: ['America/Denver'],
};

const hourIn = (tz, ms) => Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', hour12: false }).format(new Date(ms))) % 24;

/** Time zones to respect for a loan's client: their state, else the property's state, else the office. */
export function clientZones(loanId, s = getSettings()) {
  const r = loanId ? db.prepare('SELECT b.state, l.property_state FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(loanId) : null;
  const st = String(r?.state || r?.property_state || '').trim().toUpperCase().slice(0, 2);
  return STATE_TZ[st] || [s.reminder_tz || 'America/New_York'];
}
export const inSendWindow = (zones, ms = Date.now()) => zones.every((tz) => { const h = hourIn(tz, ms); return h >= SEND_START && h < SEND_END; });
/** First moment (rounded to the hour + 5 min) when the window is open in every zone. */
export function nextSendWindow(zones, ms = Date.now()) {
  if (inSendWindow(zones, ms)) return ms;
  for (let i = 1; i <= 48; i++) { const t = ms - (ms % 36e5) + i * 36e5 + 5 * 6e4; if (inSendWindow(zones, t)) return t; }
  return ms + 12 * 36e5;
}

const digits = (x) => String(x || '').replace(/\D/g, '').slice(-10);
/** The client wrote to us in the last hour: an answer to them is a reply, not a solicitation. */
export function isReply(to) {
  const d = digits(to);
  if (d.length < 10) return false;
  return db.prepare("SELECT sender FROM messages WHERE direction = 'in' AND created_at >= datetime('now', '-60 minutes') AND channel IN ('sms','whatsapp')").all()
    .some((m) => digits(m.sender) === d);
}

/**
 * Decides whether an automated text / WhatsApp may go out now.
 * Returns null when it may, or { until: ms, reason } when it must wait.
 */
export function autoTextHold({ loanId, to, now = Date.now() }) {
  const s = getSettings();
  if (s.ftsa_guard === '0' || isReply(to)) return null;
  const zones = clientZones(loanId, s);
  if (!inSendWindow(zones, now)) return { until: nextSendWindow(zones, now), reason: `Fuera del horario permitido (${SEND_START} am a ${SEND_END - 12} pm hora del cliente)` };
  const d = digits(to);
  const sent = db.prepare(`SELECT recipient, created_at FROM messages WHERE direction = 'out' AND user_id IS NULL AND channel IN ('sms','whatsapp')
    AND status = 'sent' AND created_at >= datetime('now', '-24 hours') ORDER BY id`).all().filter((m) => digits(m.recipient) === d);
  if (sent.length >= MAX_AUTO_24H) {
    const oldest = new Date(sent[sent.length - MAX_AUTO_24H].created_at.replace(' ', 'T') + 'Z').getTime();
    return { until: nextSendWindow(zones, Math.max(now, oldest + 864e5 + 6e4)), reason: `Ya recibió ${MAX_AUTO_24H} mensajes automáticos en 24 horas` };
  }
  return null;
}

// Wording an AI-written text must not contain without a person checking it first.
const RISKY = [
  [/\d\s?(?:[.,]\d+)?\s?%|\bpor ?ciento\b|\bpercent\b/i, 'menciona un porcentaje'],
  [/\$\s?\d|\d[\d,.]*\s?(?:d[oó]lares|dollars|usd)\b/i, 'menciona una cantidad de dinero'],
  [/\bAPR\b|\bTAE\b/, 'menciona APR'],
  [/garantiz|guarantee|100\s?% aprobad|aprobaci[oó]n (segura|asegurada)|pre-?aprobado seguro|approved for sure/i, 'promete aprobación o garantías'],
  [/\b(pago|cuota|payment)s? (mensual(es)?|monthly|de)\b.{0,20}\d/i, 'menciona un pago mensual'],
  [/\b(tasa|rate)s? (de|del|at|of)\s?\d/i, 'menciona una tasa'],
  [/seguro social|social security|\bssn\b|n[uú]mero de cuenta|account number|fecha de nacimiento|date of birth/i, 'pide datos sensibles'],
];
/** Reason the text needs human review (Reg Z / UDAAP / data safety), or null. */
export function riskyText(text) {
  const t = String(text || '');
  for (const [re, why] of RISKY) if (re.test(t)) return why;
  return null;
}

/** Standard consent wording shown by the CRM's own forms (stored with each lead as proof of TCPA consent). */
export const consentText = (company = getSettings().company_name) =>
  `Acepto que ${company} y sus representantes me contacten por llamada, mensaje de texto (SMS), WhatsApp y email, incluso con sistemas automáticos, al teléfono y correo que proporcioné. Mi consentimiento no es condición de compra. Pueden aplicar tarifas de mensajes y datos. Puedo responder STOP para dejar de recibir mensajes.`;

/** Proof of consent: what the person accepted, where, when and from which IP / browser. */
export function recordConsent({ borrowerId, loanId = null, kind = 'tcpa', granted = true, text, page, ip, ua, actor }) {
  if (!borrowerId) return null;
  return db.prepare('INSERT INTO consents (borrower_id, loan_id, kind, granted, text, page, ip, user_agent, actor) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(borrowerId, loanId, kind, granted ? 1 : 0, String(text || '').slice(0, 2000) || null, String(page || '').slice(0, 300) || null,
      ip || null, String(ua || '').slice(0, 300) || null, actor || null).lastInsertRowid;
}
