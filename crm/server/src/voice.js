// Click-to-call with Twilio Voice: Twilio first rings the Loan Officer's phone; when they answer it dials the client
// with the company number as caller ID. Optional recording + live transcription, always announced to the client first
// (Florida and other states require consent of everyone on the call).
import { db, getSettings } from './db.js';
import { config } from './config.js';
import { token } from './crypto.js';
import { logActivity } from './loans.js';

const E164 = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.length === 10 ? `+1${d}` : d.length === 11 && d.startsWith('1') ? `+${d}` : d.length > 10 ? `+${d}` : null; };
const xml = (t) => String(t ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);
const auth = () => 'Basic ' + Buffer.from(`${config.twilio.sid}:${config.twilio.token}`).toString('base64');
const base = () => `https://api.twilio.com/2010-04-01/Accounts/${config.twilio.sid}`;
export const voiceReady = () => !!(config.voice && config.twilio?.token);
const hook = (path, call) => `${config.publicUrl}/api/voice/${path}/${call.id}/${call.secret}`;

/** Starts a bridged call. Returns the call row. */
export async function startCall({ loanId, userId, record = false }) {
  if (!voiceReady()) throw Object.assign(new Error('Las llamadas no están configuradas: agrega TWILIO_SID, TWILIO_TOKEN y TWILIO_FROM (o TWILIO_VOICE_FROM) en Entorno.'), { status: 400 });
  const l = db.prepare('SELECT l.id, b.phone, b.first_name, b.opt_out FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(loanId);
  if (!l) throw Object.assign(new Error('Préstamo no encontrado'), { status: 404 });
  const to = E164(l.phone);
  if (!to) throw Object.assign(new Error('El cliente no tiene un teléfono válido.'), { status: 400 });
  const u = db.prepare('SELECT phone FROM users WHERE id = ?').get(userId);
  const agent = E164(u?.phone);
  if (!agent) throw Object.assign(new Error('Agrega tu celular en Ajustes → Mi perfil: el CRM te llama primero a ese número y luego conecta al cliente.'), { status: 400 });
  const secret = token(16);
  const id = db.prepare('INSERT INTO calls (loan_id, user_id, to_number, agent_number, record, status, secret) VALUES (?,?,?,?,?,?,?)').run(loanId, userId, to, agent, record ? 1 : 0, 'queued', secret).lastInsertRowid;
  const call = { id, secret };
  const res = await fetch(`${base()}/Calls.json`, {
    method: 'POST', headers: { Authorization: auth(), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: agent, From: config.voice.from, Url: hook('bridge', call), StatusCallback: hook('status', call), StatusCallbackEvent: 'completed', Timeout: '25' }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    db.prepare("UPDATE calls SET status = 'failed', error = ?, updated_at = datetime('now') WHERE id = ?").run(String(data.message || res.status).slice(0, 300), id);
    throw Object.assign(new Error(`Twilio no pudo iniciar la llamada: ${data.message || res.status}`), { status: 502 });
  }
  db.prepare("UPDATE calls SET sid = ?, status = 'ringing_agent', updated_at = datetime('now') WHERE id = ?").run(data.sid, id);
  logActivity(loanId, 'call', `📞 Llamada iniciada desde el CRM a ${l.first_name}${record ? ' (grabada, con aviso al cliente)' : ''}`, { userId });
  return db.prepare('SELECT * FROM calls WHERE id = ?').get(id);
}

/** A call by id, only with the per-call secret that goes in each webhook URL (Twilio's signature is checked too). */
export function callFor(id, secret) {
  const c = db.prepare('SELECT * FROM calls WHERE id = ?').get(Number(id));
  return c && c.secret && c.secret === String(secret || '') ? c : null;
}

/** TwiML for the Loan Officer's leg: whisper, optional transcription, then dial the client. */
export function bridgeTwiml(c) {
  const lang = db.prepare('SELECT b.language, b.first_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(c.loan_id) || {};
  const call = { id: c.id, secret: c.secret };
  const rec = c.record ? ` record="record-from-answer-dual" recordingStatusCallback="${xml(hook('recording', call))}" recordingStatusCallbackEvent="completed"` : '';
  const tr = c.record ? `<Start><Transcription statusCallbackUrl="${xml(hook('transcript', call))}" languageCode="${lang.language === 'en' ? 'en-US' : 'es-US'}" track="both_tracks" inboundTrackLabel="Loan Officer" outboundTrackLabel="Cliente"/></Start>` : '';
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="es-MX">Conectando con ${xml(lang.first_name || 'el cliente')}.</Say>${tr}<Dial callerId="${xml(config.voice.from)}" timeout="25"${rec} action="${xml(hook('dialed', call))}"><Number${c.record ? ` url="${xml(hook('notice', call))}"` : ''}>${xml(c.to_number)}</Number></Dial></Response>`;
}

/** Played to the client before connecting when the call is recorded. */
export function noticeTwiml(c) {
  const b = db.prepare('SELECT b.language FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(c.loan_id) || {};
  const company = getSettings().company_name || 'nuestra oficina';
  return b.language === 'en'
    ? `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="en-US">This call from ${xml(company)} may be recorded and transcribed for quality and to keep notes of your loan. By staying on the line you agree. You may ask us to stop at any time.</Say></Response>`
    : `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="es-MX">Esta llamada de ${xml(company)} puede ser grabada y transcrita para calidad y para tomar notas de su préstamo. Si continúa en la línea, nos da su permiso. Puede pedirnos que paremos en cualquier momento.</Say></Response>`;
}

export function onStatus(c, p) {
  const st = String(p.CallStatus || '');
  const dur = Number(p.CallDuration || 0) || null;
  const map = { completed: 'completed', busy: 'agent_busy', 'no-answer': 'agent_no_answer', failed: 'failed', canceled: 'canceled' };
  db.prepare("UPDATE calls SET status = CASE WHEN status IN ('client_no_answer','client_busy') THEN status ELSE ? END, duration = COALESCE(?, duration), updated_at = datetime('now') WHERE id = ?").run(map[st] || st, dur, c.id);
  if (st === 'completed') finish(c.id).catch((e) => console.error('call finish', e.message));
}
export function onDialed(c, p) {
  const st = String(p.DialCallStatus || '');
  const s = st === 'completed' || st === 'answered' ? 'connected' : st === 'no-answer' ? 'client_no_answer' : st === 'busy' ? 'client_busy' : st || 'failed';
  db.prepare("UPDATE calls SET status = ?, duration = COALESCE(?, duration), updated_at = datetime('now') WHERE id = ?").run(s, Number(p.DialCallDuration || 0) || null, c.id);
}
export function onRecording(c, p) {
  if (!p.RecordingSid) return;
  db.prepare("UPDATE calls SET recording_sid = ?, recording_url = ?, updated_at = datetime('now') WHERE id = ?").run(String(p.RecordingSid), String(p.RecordingUrl || ''), c.id);
}
/** Real-time transcription events: keep the final sentences in order. */
export function onTranscript(c, p) {
  if (p.TranscriptionEvent !== 'transcription-content' || String(p.Final) !== 'true') return;
  let text = ''; try { text = JSON.parse(p.TranscriptionData || '{}').transcript || ''; } catch { return; }
  if (!text.trim()) return;
  const who = p.Track === 'inbound_track' ? 'Loan Officer' : 'Cliente';
  db.prepare("UPDATE calls SET transcript = COALESCE(transcript, '') || ?, updated_at = datetime('now') WHERE id = ?").run(`${who}: ${text.trim()}\n`, c.id);
}

/** After the call: log it on the loan and, with AI on and a transcript, prepare a summary for the LO to review. */
async function finish(id) {
  const c = db.prepare('SELECT * FROM calls WHERE id = ?').get(id);
  if (!c?.loan_id) return;
  const mins = c.duration ? `${Math.floor(c.duration / 60)}:${String(c.duration % 60).padStart(2, '0')}` : null;
  const label = { connected: 'conectada', completed: 'terminada', client_no_answer: 'el cliente no contestó', client_busy: 'el cliente estaba ocupado', agent_no_answer: 'no contestaste tu teléfono', agent_busy: 'tu línea estaba ocupada' }[c.status] || c.status;
  logActivity(c.loan_id, 'call', `📞 Llamada ${label}${mins ? ` · ${mins} min` : ''}${c.record ? ' · grabada' : ''}`, { userId: c.user_id });
  if (c.transcript && c.transcript.length > 80 && config.ai.enabled) {
    try {
      const { analyzeCall } = await import('./ai.js');
      const r = await analyzeCall(c.loan_id, c.transcript);
      db.prepare("UPDATE calls SET summary = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(r), id);
    } catch (e) { db.prepare('UPDATE calls SET error = ? WHERE id = ?').run(`Resumen IA: ${String(e.message).slice(0, 200)}`, id); }
  }
}

export const loanCalls = (loanId) => db.prepare('SELECT c.*, u.name AS user_name FROM calls c LEFT JOIN users u ON u.id = c.user_id WHERE c.loan_id = ? ORDER BY c.id DESC LIMIT 20').all(loanId)
  .map(({ recording_url, secret, ...c }) => ({ ...c, has_recording: !!c.recording_sid, summary: c.summary ? JSON.parse(c.summary) : null }));

/** Streams a recording from Twilio (the URL needs the account credentials). */
export async function fetchRecording(c) {
  if (!c.recording_sid) return null;
  const res = await fetch(`${base()}/Recordings/${encodeURIComponent(c.recording_sid)}.mp3`, { headers: { Authorization: auth() } });
  return res.ok ? res : null;
}
