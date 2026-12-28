// Inbox assistant: answers WhatsApp / SMS / Messenger / Instagram messages with Claude when nobody on the team is available.
// Off by default (setting ai_inbox_mode). It steps aside as soon as a person on the team writes, and hands off to the loan officer when asked.
import { db, getSettings } from './db.js';
import { inboxTurn, aiStatus, analyzeDocument, AiError, AI_DOC_MIME } from './ai.js';
import { readFile } from './crypto.js';
import { sendMessage } from './notify.js';
import { riskyText } from './compliance.js';
import { logActivity } from './loans.js';
import { localNow } from './growth.js';
import { PROGRAMS, STAGES } from './domain.js';
import { brand } from './brand.js';
import { botIncoming, botOwns } from './tvrebot.js';

const DEBOUNCE_MS = Number(process.env.AI_INBOX_DELAY_MS || 8000); // waits so several quick messages get one answer
const MAX_PER_DAY = 12;          // AI replies per conversation per day
const HUMAN_QUIET_H = 12;        // after a person on the team writes, the AI stays quiet this many hours
const HANDOFF_PAUSE_H = 24;
const PLACEHOLDER = /^(whatsapp|messenger|instagram|sin nombre|lead facebook)$/i;
const OPT_OUT = /^\s*(stop|stopall|unsubscribe|cancel|end|quit|baja|parar|para|cancelar|no mas|no más)\s*[.!]*\s*$/i;
const timers = new Map();

export function inboxAiActive(channel) {
  const s = getSettings();
  if (!aiStatus().enabled || !['after_hours', 'always'].includes(s.ai_inbox_mode)) return false;
  if (!String(s.ai_inbox_channels || '').split(',').includes(channel)) return false;
  if (s.ai_inbox_mode === 'always') return true;
  const tz = s.reminder_tz || 'America/New_York';
  const { hour } = localNow(tz);
  const dow = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(new Date());
  const start = Number(s.ai_inbox_start || 9), end = Number(s.ai_inbox_end || 18);
  return dow === 'Sat' || dow === 'Sun' || hour < start || hour >= end;
}

const hoursAgo = (t) => (t ? (Date.now() - new Date(t.replace(' ', 'T') + 'Z').getTime()) / 36e5 : Infinity);

/** Called after an inbound message is stored. Schedules one AI answer for the conversation. */
export function queueAiReply(loanId, channel, sender) {
  if (sender) {
    // the real-estate assistant answers first when it owns (or opens) this conversation
    const key = channel === 'messenger' || channel === 'instagram' ? `${channel}:${sender}` : sender;
    const last = db.prepare("SELECT body FROM messages WHERE sender = ? AND direction = 'in' ORDER BY id DESC LIMIT 1").get(key)?.body || '';
    if (botOwns(key, last)) {
      botIncoming({ loanId, channel, sender: key, body: last }).then((handled) => { if (!handled) queueAi(loanId, channel, sender); }).catch((e) => console.error('TVRE bot:', e.message));
      return;
    }
  }
  queueAi(loanId, channel, sender);
}
function queueAi(loanId, channel, sender) {
  if (!loanId || !inboxAiActive(channel)) return;
  clearTimeout(timers.get(loanId));
  timers.set(loanId, setTimeout(() => {
    timers.delete(loanId);
    aiReply(loanId, channel, sender).catch((e) => console.error('AI inbox:', e.message));
  }, DEBOUNCE_MS));
}

export async function aiReply(loanId, channel, sender) {
  if (!inboxAiActive(channel)) return { skipped: 'inactive' };
  const l = db.prepare('SELECT l.*, b.id AS bid, b.first_name, b.opt_out FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(loanId);
  if (!l || l.opt_out) return { skipped: 'opt_out' };
  const last = db.prepare("SELECT direction, body FROM messages WHERE loan_id = ? AND channel = ? ORDER BY id DESC LIMIT 1").get(loanId, channel);
  if (!last || last.direction !== 'in' || OPT_OUT.test(last.body)) return { skipped: 'nothing_to_answer' };
  const human = db.prepare("SELECT created_at FROM messages WHERE loan_id = ? AND direction = 'out' AND user_id IS NOT NULL ORDER BY id DESC LIMIT 1").get(loanId);
  if (hoursAgo(human?.created_at) < HUMAN_QUIET_H) return { skipped: 'human_active' };
  const t = db.prepare('SELECT * FROM ai_threads WHERE loan_id = ?').get(loanId);
  const today = localNow(getSettings().reminder_tz).date;
  if (t?.paused_until && hoursAgo(t.paused_until) < 0) return { skipped: 'paused' };
  if (t?.day === today && t.replies >= MAX_PER_DAY) return { skipped: 'limit' };

  const history = db.prepare('SELECT direction, body FROM messages WHERE loan_id = ? AND channel = ? ORDER BY id DESC LIMIT 16').all(loanId, channel).reverse();
  const isClient = l.stage !== 'lead' || l.status !== 'active';
  const context = `canal ${channel}; nombre en el CRM: ${PLACEHOLDER.test(l.first_name) ? 'desconocido' : l.first_name}; ${isClient ? `ya es cliente (préstamo ${PROGRAMS[l.program]?.name || l.program}, etapa ${STAGES.find((x) => x.key === l.stage)?.name || l.stage})` : 'lead nuevo'}; ${t?.total ? 'ya le respondiste antes como IA' : 'primera respuesta de la IA en esta conversación'}`;
  const out = await inboxTurn({ history, context });

  let body = out.reply.trim().slice(0, 600);
  // Reg Z / UDAAP: rates, payments, amounts or guarantees written by the AI wait for a person instead of going out.
  const risk = riskyText(body);
  if (risk) {
    db.prepare("INSERT INTO tasks (loan_id, title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,date('now'),'high',?,1)")
      .run(loanId, `🤖 Revisar respuesta de la IA antes de enviarla (${risk})`, `Canal: ${channel}\nBorrador de la IA (no se envió):\n\n${body}`, l.lo_id ?? null);
    logActivity(loanId, 'note', `🤖 La IA preparó una respuesta pero no la envió porque ${risk}. Revísala en Tareas y envíala tú si está bien.`, { actor: 'Asistente IA' });
    db.prepare("INSERT INTO ai_threads (loan_id, paused_until) VALUES (?, datetime('now', '+2 hours')) ON CONFLICT(loan_id) DO UPDATE SET paused_until = excluded.paused_until").run(loanId);
    return { skipped: 'needs_review', reason: risk };
  }
  if (channel === 'sms' && !t?.total) body += out.language === 'en' ? ' Reply STOP to opt out.' : ' Responde STOP para salir.';
  const r = await sendMessage({ loanId, channel, to: sender, body });
  if (r.id) db.prepare("UPDATE messages SET sender = 'ai' WHERE id = ?").run(r.id);
  db.prepare(`INSERT INTO ai_threads (loan_id, day, replies, total, last_at) VALUES (?, ?, 1, 1, datetime('now'))
    ON CONFLICT(loan_id) DO UPDATE SET replies = CASE WHEN day = excluded.day THEN replies + 1 ELSE 1 END, day = excluded.day, total = total + 1, last_at = excluded.last_at`).run(loanId, today);
  db.prepare("UPDATE activities SET actor = 'Asistente IA' WHERE id = (SELECT MAX(id) FROM activities WHERE loan_id = ? AND actor = 'Automatización')").run(loanId);

  if (out.name?.trim() && PLACEHOLDER.test(l.first_name)) {
    const [first, ...rest] = out.name.trim().slice(0, 80).split(/\s+/);
    db.prepare('UPDATE borrowers SET first_name = ?, last_name = CASE WHEN last_name = \'\' OR last_name IS NULL THEN ? ELSE last_name END WHERE id = ?').run(first, rest.join(' '), l.bid);
  }
  if (out.language === 'en') db.prepare("UPDATE borrowers SET language = 'en' WHERE id = ? AND (language IS NULL OR language = 'es')").run(l.bid);
  if (out.handoff) {
    db.prepare("UPDATE ai_threads SET paused_until = datetime('now', ?) WHERE loan_id = ?").run(`+${HANDOFF_PAUSE_H} hours`, loanId);
    db.prepare("INSERT INTO tasks (loan_id, title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,date('now'),'high',?,1)")
      .run(loanId, `🤖→👤 ${PLACEHOLDER.test(l.first_name) ? 'Cliente' : l.first_name} necesita a ${brand().short} (${channel})`, out.handoff_reason || null, l.lo_id ?? null);
    logActivity(loanId, 'note', `🤖 La IA pasó la conversación a ${brand().short}: ${out.handoff_reason || 'lo pidió el cliente'}. La IA no responderá en ${HANDOFF_PAUSE_H} h.`, { actor: 'Asistente IA' });
  }
  return { ok: true, status: r.status, handoff: out.handoff };
}

/** Lets the team pause or resume the assistant for one conversation. */
export function setAiPause(loanId, hours) {
  db.prepare(`INSERT INTO ai_threads (loan_id, paused_until) VALUES (?, ${hours ? "datetime('now', ?)" : 'NULL'})
    ON CONFLICT(loan_id) DO UPDATE SET paused_until = excluded.paused_until`).run(...(hours ? [loanId, `+${hours} hours`] : [loanId]));
}
export const aiThread = (loanId) => db.prepare('SELECT * FROM ai_threads WHERE loan_id = ?').get(loanId) || null;

/** Reads one stored file with the AI and saves the result on the file. Used by the "Analizar con IA" button and by auto-analysis of portal uploads. */
export async function analyzeFile(fileId, { userId = null } = {}) {
  const f = db.prepare('SELECT * FROM files WHERE id = ?').get(fileId);
  if (!f) throw new AiError('Archivo no encontrado', 404);
  if (!AI_DOC_MIME.test(f.mime || '')) throw new AiError('Solo se pueden analizar PDF o fotos (JPG, PNG, WEBP).', 400);
  const loan = db.prepare('SELECT b.first_name, b.last_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(f.loan_id);
  const item = f.item_id ? db.prepare('SELECT name FROM items WHERE id = ?').get(f.item_id) : null;
  const out = await analyzeDocument({ buffer: readFile(f.storage_key), mime: f.mime, name: f.name, loanHint: `Cliente del préstamo: ${loan.first_name} ${loan.last_name}.${item ? ` Se subió para: ${item.name}.` : ''}` });
  db.prepare("UPDATE files SET ai_json = ?, ai_at = datetime('now') WHERE id = ?").run(JSON.stringify(out), f.id);
  const money = (n) => (n ? '$' + Math.round(n).toLocaleString('en-US') : null);
  logActivity(f.loan_id, 'note', [`🤖 Análisis con IA de "${f.name}" (${out.doc_type_label}, confianza ${out.confidence})`, out.summary,
    out.gross_monthly_income ? `Ingreso bruto mensual estimado: ${money(out.gross_monthly_income)} — ${out.monthly_income_method}` : null,
    out.red_flags.length ? `Revisar: ${out.red_flags.join('; ')}` : null].filter(Boolean).join('\n'), userId ? { userId } : { actor: 'Asistente IA' });
  return out;
}

/** Portal uploads: analyze in the background when the "auto" setting is on. */
export function autoAnalyze(fileIds) {
  if (!aiStatus().enabled || getSettings().ai_auto_analyze !== '1') return;
  (async () => {
    for (const id of fileIds) {
      const f = db.prepare('SELECT mime FROM files WHERE id = ?').get(id);
      if (!f || !AI_DOC_MIME.test(f.mime || '')) continue;
      try { await analyzeFile(id); } catch (e) { console.error('AI auto-analyze:', e.message); }
    }
  })();
}
