// Custom pipelines (Realtor recruiting, investors, post-closing…) with their own stage automations,
// automatic replies to incoming messages, and messages scheduled for later.
import { db, getSettings } from './db.js';
import { config } from './config.js';
import { loanContext, renderTemplate, sendMessage, sendNotice, channelsAvailable } from './notify.js';
import { notifyUser } from './pro.js';
import { inboxAiActive } from './aiagent.js';
import { localNow } from './growth.js';
import { brand } from './brand.js';
import { botOwns } from './tvrebot.js';

const sqlNow = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const sqlAt = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const OPT_OUT = /^\s*(stop|stopall|unsubscribe|cancel|end|quit|baja|parar|para|cancelar|no mas|no más)\s*[.!]*\s*$/i;
const tidy = (t) => t.replace(/[ \t]+([,.!?])/g, '$1').replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+/gm, '');

// ---------------------------------------------------------------- pipelines
export const DEAL_ACTIONS = { task: 'Crear tarea', message: 'Enviar mensaje al contacto', notify: 'Avisar al responsable (notificación)', move: 'Mover a otra etapa (si sigue aquí)' };

/** Ready-made pipelines, created once. Automated messages go by email; turn on SMS only for contacts who gave consent. */
const STARTERS = [
  { name: 'Reclutamiento de Realtors', color: '#b8860b', stages: [
    { name: 'Prospecto', color: '#64748b', auto: [{ action: 'task', title: 'Investigar al Realtor (ventas recientes, zona, idioma) y hacer primer contacto' }] },
    { name: 'Contactado', color: '#0ea5e9', auto: [
      { action: 'message', channel: 'email', subject: 'Encantado de conectar, {nombre}', body: 'Hola {nombre}, gracias por tu tiempo. Soy {lo_nombre} de {empresa}. Ayudo a compradores latinos con FHA, convencional, ITIN, DSCR y programas para self-employed, con pre-aprobaciones rápidas y comunicación en español e inglés.\n\n¿Te parece si tomamos un café de 20 minutos esta semana para ver cómo apoyar a tus clientes?\n\n{lo_nombre} · {lo_telefono}' },
      { action: 'move', days: 10, target: 'Prospecto' }] },
    { name: 'Reunión agendada', color: '#8b5cf6', auto: [{ action: 'task', title: 'Preparar presentación: programas, tiempos de cierre y material co-brandeado' }] },
    { name: 'Primer referido', color: '#f59e0b', auto: [{ action: 'task', title: 'Dar seguimiento VIP al primer cliente referido y actualizar al Realtor cada semana' }, { action: 'notify', title: '🤝 Un Realtor te envió su primer referido' }] },
    { name: 'Socio activo', color: '#16a34a', auto: [{ action: 'task', title: 'Agregar al newsletter de Realtors y activar su portal de aliado' }, { action: 'task', title: 'Llamada de seguimiento con el Realtor', days: 30 }] },
  ] },
  { name: 'Inversionistas', color: '#0f766e', stages: [
    { name: 'Nuevo inversionista', color: '#64748b', auto: [{ action: 'task', title: 'Llamada de descubrimiento: estrategia (Fix & Flip, DSCR, rentas), capital y experiencia' }] },
    { name: 'Estrategia / análisis', color: '#0ea5e9', auto: [{ action: 'message', channel: 'email', subject: 'Tu plan de inversión, {nombre}', body: 'Hola {nombre}, gracias por la llamada. Con lo que me contaste preparo tus números (Fix & Flip, DSCR o renta a largo plazo) y te digo qué programa te conviene.\n\nMientras tanto, puedes jugar con la calculadora: {calculadora}\n\n{lo_nombre}' }] },
    { name: 'Buscando propiedad', color: '#8b5cf6', auto: [{ action: 'task', title: 'Enviar pre-aprobación / term sheet para hacer ofertas', days: 1 }, { action: 'task', title: 'Seguimiento: ¿ya encontró propiedad?', days: 14 }] },
    { name: 'Oferta presentada', color: '#f59e0b', auto: [{ action: 'notify', title: '🏠 Un inversionista presentó oferta' }, { action: 'task', title: 'Crear el préstamo en el pipeline de Hipotecas' }] },
    { name: 'Pasó a préstamo', color: '#16a34a', auto: [] },
  ] },
  { name: 'Post-cierre y Refi', color: '#7c3aed', stages: [
    { name: 'Cerrado reciente', color: '#16a34a', auto: [{ action: 'task', title: 'Pedir reseña y referidos + regalo de cierre', days: 3 }, { action: 'move', days: 180, target: 'Revisión 6 meses' }] },
    { name: 'Revisión 6 meses', color: '#0ea5e9', auto: [{ action: 'message', channel: 'email', subject: '¿Cómo va todo con tu casa, {nombre}?', body: 'Hola {nombre}, ya pasaron unos meses desde tu cierre. ¿Cómo va todo? Si las tasas bajan o quieres invertir en otra propiedad, te aviso con números reales. Y si conoces a alguien que quiera comprar, con gusto lo ayudo.\n\n{lo_nombre}' }, { action: 'task', title: 'Revisar si le conviene refi o una nueva inversión', days: 1 }] },
    { name: 'Oportunidad de refi', color: '#f59e0b', auto: [{ action: 'task', title: 'Preparar comparación: pago actual vs nuevo y costos de cierre' }] },
    { name: 'Nuevo préstamo', color: '#7c3aed', auto: [{ action: 'task', title: 'Crear el préstamo en el pipeline de Hipotecas' }] },
  ] },
];

export function seedPipelines() {
  if (getSettings().pipelines_seeded) return;
  db.transaction(() => {
    STARTERS.forEach((p, pi) => {
      const pid = db.prepare('INSERT INTO pipelines (name, color, position) VALUES (?,?,?)').run(p.name, p.color, pi).lastInsertRowid;
      const ids = {};
      p.stages.forEach((s, si) => { ids[s.name] = db.prepare('INSERT INTO pipeline_stages (pipeline_id, name, color, position) VALUES (?,?,?,?)').run(pid, s.name, s.color, si).lastInsertRowid; });
      for (const s of p.stages) for (const a of s.auto) {
        db.prepare('INSERT INTO deal_automations (stage_id, action, days, title, channel, subject, body, target_stage_id) VALUES (?,?,?,?,?,?,?,?)')
          .run(ids[s.name], a.action, a.days || 0, a.title || null, a.channel || null, a.subject || null, a.body || null, a.target ? ids[a.target] : null);
      }
    });
    db.prepare("INSERT INTO settings (key, value) VALUES ('pipelines_seeded', '1') ON CONFLICT(key) DO UPDATE SET value = '1'").run();
  })();
}

export const dealEvent = (dealId, type, body, userId = null) => db.prepare('INSERT INTO deal_events (deal_id, type, body, user_id) VALUES (?,?,?,?)').run(dealId, type, body, userId);

/** Contact behind a deal: a client (borrower) or a partner (Realtor, title…). */
export function dealContact(deal) {
  if (deal.borrower_id) {
    const b = db.prepare('SELECT id, first_name, last_name, email, phone, language, opt_out FROM borrowers WHERE id = ?').get(deal.borrower_id);
    if (b) return { kind: 'borrower', id: b.id, first: b.first_name, name: `${b.first_name} ${b.last_name}`.trim(), email: b.email, phone: b.phone, language: b.language, opt_out: !!b.opt_out };
  }
  if (deal.partner_id) {
    const p = db.prepare('SELECT id, name, company, email, phone, opt_out FROM partners WHERE id = ?').get(deal.partner_id);
    if (p) return { kind: 'partner', id: p.id, first: p.name.split(' ')[0], name: p.name, company: p.company, email: p.email, phone: p.phone, language: 'es', opt_out: !!p.opt_out };
  }
  return null;
}

export function renderDeal(text, deal) {
  const s = getSettings();
  const c = dealContact(deal);
  const owner = deal.owner_id ? db.prepare('SELECT name, phone FROM users WHERE id = ?').get(deal.owner_id) : null;
  const stage = deal.stage_id ? db.prepare('SELECT name FROM pipeline_stages WHERE id = ?').get(deal.stage_id)?.name : '';
  const vars = {
    nombre: c?.first || '', nombre_completo: c?.name || '', empresa: brand(s).company,
    lo_nombre: owner?.name || s.company_name, lo_telefono: owner?.phone || s.company_phone || '', etapa: stage || '', titulo: deal.title,
    calculadora: `${config.publicUrl}/calculadora`, aplicar: `${config.publicUrl}/apply`, agendar: `${config.publicUrl}/agendar`, alerta: `${config.publicUrl}/alerta-tasa`, guias: `${config.publicUrl}/guia`, review: s.review_url || config.publicUrl,
  };
  return tidy(String(text || '').replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)));
}

/** Called when a deal enters a stage: tasks are created now (due in N days); the rest is queued and only runs if it is still there. */
export function enterDealStage(dealId, stageId, userId = null) {
  const deal = db.prepare('SELECT * FROM deals WHERE id = ?').get(dealId);
  if (!deal || !stageId) return;
  db.prepare("UPDATE deal_jobs SET done_at = datetime('now'), result = 'cancelada: cambió de etapa' WHERE deal_id = ? AND done_at IS NULL AND stage_id != ?").run(dealId, stageId);
  const rules = db.prepare('SELECT * FROM deal_automations WHERE stage_id = ? AND active = 1').all(stageId);
  for (const r of rules) {
    if (r.action === 'task') {
      const due = new Date(Date.now() + (r.days || 0) * 864e5).toISOString().slice(0, 10);
      db.prepare('INSERT INTO tasks (deal_id, title, due_date, assigned_to, created_by, automated) VALUES (?,?,?,?,?,1)')
        .run(dealId, renderDeal(r.title || 'Tarea', deal), due, deal.owner_id ?? userId, userId);
      dealEvent(dealId, 'auto', `Tarea creada: ${renderDeal(r.title || 'Tarea', deal)}`);
    } else {
      db.prepare('INSERT INTO deal_jobs (deal_id, automation_id, stage_id, run_at) VALUES (?,?,?,?)').run(dealId, r.id, stageId, sqlAt(Date.now() + (r.days || 0) * 864e5));
    }
  }
}

export function moveDeal(dealId, stageId, userId = null, reason = null) {
  const deal = db.prepare('SELECT d.*, s.name AS stage_name FROM deals d LEFT JOIN pipeline_stages s ON s.id = d.stage_id WHERE d.id = ?').get(dealId);
  const stage = db.prepare('SELECT * FROM pipeline_stages WHERE id = ? AND pipeline_id = ?').get(stageId, deal?.pipeline_id);
  if (!deal || !stage) throw new Error('Etapa inválida');
  if (deal.stage_id === stage.id) return;
  db.prepare("UPDATE deals SET stage_id = ?, stage_changed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(stage.id, dealId);
  dealEvent(dealId, 'stage', `${deal.stage_name || '—'} → ${stage.name}${reason ? ` (${reason})` : ''}`, userId);
  enterDealStage(dealId, stage.id, userId);
}

async function runJob(job) {
  const rule = db.prepare('SELECT * FROM deal_automations WHERE id = ?').get(job.automation_id);
  const deal = db.prepare('SELECT * FROM deals WHERE id = ?').get(job.deal_id);
  if (!rule || !deal) return 'sin regla';
  if (deal.status !== 'open' || deal.stage_id !== job.stage_id) return 'cancelada: ya no está en la etapa';
  if (!rule.active) return 'regla apagada';
  if (rule.action === 'notify') {
    if (deal.owner_id) await notifyUser(deal.owner_id, { title: renderDeal(rule.title || 'Aviso del pipeline', deal), body: deal.title, url: `/pipeline?p=${deal.pipeline_id}&deal=${deal.id}` });
    dealEvent(deal.id, 'auto', `Aviso enviado al responsable: ${renderDeal(rule.title || '', deal)}`);
    return 'ok';
  }
  if (rule.action === 'move') {
    if (!rule.target_stage_id) return 'sin etapa destino';
    moveDeal(deal.id, rule.target_stage_id, null, `automático después de ${rule.days} día(s)`);
    return 'ok';
  }
  if (rule.action === 'message') {
    const c = dealContact(deal);
    if (!c) return 'sin contacto';
    if (c.opt_out) { dealEvent(deal.id, 'auto', 'Mensaje automático NO enviado: el contacto pidió no recibir mensajes'); return 'opt-out'; }
    const ch = ['email', 'sms', 'whatsapp'].includes(rule.channel) ? rule.channel : 'email';
    const to = ch === 'email' ? c.email : c.phone;
    if (!to) { dealEvent(deal.id, 'auto', `Mensaje automático NO enviado: el contacto no tiene ${ch === 'email' ? 'email' : 'teléfono'}`); return 'sin destino'; }
    const body = renderDeal(rule.body || '', deal);
    const subject = ch === 'email' ? renderDeal(rule.subject || getSettings().company_name || '', deal) : null;
    const loanId = c.kind === 'borrower' ? db.prepare("SELECT id FROM loans WHERE borrower_id = ? ORDER BY status = 'active' DESC, id DESC LIMIT 1").get(c.id)?.id ?? null : null;
    const r = await sendMessage({ loanId, channel: ch, to, subject, body });
    dealEvent(deal.id, ch, `${r.status === 'sent' ? 'Mensaje automático enviado' : 'Mensaje automático NO enviado'} (${ch}) a ${to}${r.error ? ': ' + r.error : ''}\n\n${subject ? subject + '\n\n' : ''}${body}`);
    return r.status === 'sent' ? 'ok' : r.error;
  }
  return 'acción desconocida';
}

export async function runDealJobs() {
  const due = db.prepare('SELECT * FROM deal_jobs WHERE done_at IS NULL AND run_at <= ? ORDER BY run_at LIMIT 100').all(sqlNow());
  for (const j of due) {
    db.prepare("UPDATE deal_jobs SET done_at = datetime('now') WHERE id = ?").run(j.id); // claim first: never run twice
    let result;
    try { result = await runJob(j); } catch (e) { result = 'error: ' + e.message; }
    db.prepare('UPDATE deal_jobs SET result = ? WHERE id = ?').run(String(result).slice(0, 300), j.id);
  }
  return due.length;
}

// ---------------------------------------------------------------- chat sending (shared by the inbox and scheduled messages)
export async function sendChat(loanId, { channel, subject, body, notify = true }, userId = null) {
  const ctx = loanContext(loanId);
  if (!ctx) throw new Error('El préstamo no existe');
  if (!['portal', 'whatsapp', 'sms', 'email', 'messenger', 'instagram'].includes(channel)) throw new Error('Canal inválido');
  if (!String(body || '').trim()) throw new Error('Escribe un mensaje');
  if (String(body).length > 5000) throw new Error('El mensaje es demasiado largo');
  const b = ctx.borrower;
  const social = ['messenger', 'instagram'].includes(channel) ? db.prepare('SELECT psid FROM social_contacts WHERE loan_id = ? AND platform = ? ORDER BY id DESC').get(loanId, channel) : null;
  const to = channel === 'email' ? b.email : channel === 'portal' ? 'portal' : social ? social.psid : ['messenger', 'instagram'].includes(channel) ? null : b.phone;
  if (!to) throw new Error(channel === 'email' ? 'El cliente no tiene email' : ['messenger', 'instagram'].includes(channel) ? 'Este cliente no ha escrito por ese canal' : 'El cliente no tiene teléfono');
  const text = renderTemplate(String(body), ctx);
  const subj = channel === 'email' ? renderTemplate(subject || `Tu préstamo ${ctx.loan.number}`, ctx) : null;
  const r = await sendMessage({ loanId, channel, to, subject: subj, body: text, userId });
  let notified = null;
  if (channel === 'portal' && notify) {
    const link = `${config.publicUrl}/p/${ctx.loan.portal_token}`;
    const notice = `Hola ${b.first_name}, tienes un mensaje nuevo de ${ctx.lo?.name || getSettings().company_name} en tu portal seguro: ${link}`;
    const av = channelsAvailable();
    notified = (b.email && av.email && await sendNotice('email', b.email, 'Tienes un mensaje nuevo', notice)) ? 'email'
      : (b.phone && av.sms && await sendNotice('sms', b.phone, null, notice)) ? 'sms' : null;
  }
  db.prepare("UPDATE loans SET last_activity_at = datetime('now') WHERE id = ?").run(loanId);
  return { ...r, notified };
}

export async function runScheduled() {
  const due = db.prepare("SELECT * FROM scheduled_messages WHERE status = 'pending' AND send_at <= ? ORDER BY send_at LIMIT 50").all(sqlNow());
  for (const m of due) {
    if (!db.prepare("UPDATE scheduled_messages SET status = 'sending' WHERE id = ? AND status = 'pending'").run(m.id).changes) continue;
    let status = 'sent', error = null;
    try {
      const optOut = db.prepare('SELECT b.opt_out FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(m.loan_id)?.opt_out;
      if (optOut && m.channel !== 'portal') throw new Error('El cliente pidió no recibir mensajes');
      const r = await sendChat(m.loan_id, { channel: m.channel, subject: m.subject, body: m.body }, m.user_id);
      if (r.status === 'scheduled') { status = 'rescheduled'; error = r.error; }
      else if (r.status !== 'sent') { status = 'failed'; error = r.error; }
    } catch (e) { status = 'failed'; error = e.message; }
    db.prepare('UPDATE scheduled_messages SET status = ?, error = ? WHERE id = ?').run(status, error, m.id);
    if (status === 'failed' && m.user_id) notifyUser(m.user_id, { title: '⚠️ Mensaje programado no enviado', body: error || '', url: `/inbox?loan=${m.loan_id}` }).catch(() => {});
  }
  return due.length;
}

// ---------------------------------------------------------------- automatic replies
export const AUTO_KINDS = { keyword: 'Palabra clave', welcome: 'Primer mensaje de un contacto', away: 'Fuera de horario' };
const AUTO_STARTERS = [
  { name: 'Fuera de horario', kind: 'away', body: 'Hola {nombre} 👋 Gracias por escribir a {empresa}. En este momento estamos fuera de horario; te respondemos a primera hora del siguiente día hábil. Si quieres avanzar ya, puedes empezar aquí: {aplicar}', body_en: 'Hi {nombre} 👋 Thanks for contacting {empresa}. We are out of the office right now and will reply first thing next business day. To get started now: {aplicar}' },
  { name: 'Bienvenida (primer mensaje)', kind: 'welcome', body: '¡Hola {nombre}! 👋 Gracias por escribir a {empresa}. Ya recibimos tu mensaje y en breve te atiende una persona del equipo. ¿Me cuentas si buscas comprar, refinanciar o invertir?', body_en: 'Hi {nombre}! 👋 Thanks for reaching out to {empresa}. A member of our team will be with you shortly. Are you looking to buy, refinance or invest?' },
  { name: 'Pregunta por tasas', kind: 'keyword', keywords: 'tasa, tasas, interes, interés, rate, rates', body: 'Hola {nombre}, las tasas cambian todos los días y dependen de tu crédito, enganche y tipo de propiedad. Para darte una tasa real te hago 3 preguntas rápidas, o puedes llenar esto en 2 minutos: {aplicar}' },
  { name: 'Agendar cita', kind: 'keyword', keywords: 'cita, llamada, agendar, appointment, call', body: '¡Claro {nombre}! Escoge el horario que mejor te quede aquí: {agendar} y te llamo puntual.' },
];
export function seedAutoReplies() {
  if (getSettings().auto_replies_seeded) return;
  AUTO_STARTERS.forEach((a, i) => db.prepare('INSERT INTO auto_replies (name, kind, keywords, body, body_en, position, active) VALUES (?,?,?,?,?,?,0)').run(a.name, a.kind, a.keywords || null, a.body, a.body_en || null, i));
  db.prepare("INSERT INTO settings (key, value) VALUES ('auto_replies_seeded', '1') ON CONFLICT(key) DO UPDATE SET value = '1'").run();
}

export function inOfficeHours(s = getSettings()) {
  const tz = s.reminder_tz || 'America/New_York';
  const { hour } = localNow(tz);
  const dow = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(new Date())];
  const days = String(s.auto_days || '1,2,3,4,5').split(',').map(Number);
  const start = Number(s.auto_hours_start ?? 9), end = Number(s.auto_hours_end ?? 18);
  return days.includes(dow) && hour >= start && hour < end;
}
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Picks the rule for an incoming message: keyword first, then welcome (first message ever), then out-of-hours. */
export function pickAutoReply({ channel, sender, body, firstMessage }) {
  const rules = db.prepare('SELECT * FROM auto_replies WHERE active = 1 ORDER BY position, id').all()
    .filter((r) => String(r.channels || '').split(',').includes(channel));
  const text = ` ${norm(body).replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  const kw = rules.find((r) => r.kind === 'keyword' && String(r.keywords || '').split(',').map((k) => norm(k).trim()).filter(Boolean).some((k) => text.includes(` ${k} `)));
  const pick = kw || (firstMessage && rules.find((r) => r.kind === 'welcome')) || (!inOfficeHours() && rules.find((r) => r.kind === 'away'));
  if (!pick) return null;
  const recent = db.prepare('SELECT 1 FROM auto_reply_log WHERE sender = ? AND rule_id = ? AND at > ?').get(sender, pick.id, sqlAt(Date.now() - (pick.cooldown_h || 12) * 3600e3));
  return recent ? null : pick;
}

function renderAuto(rule, { loanId, name, english }) {
  const text = (english && rule.body_en) || rule.body;
  const s = getSettings();
  const withName = text.replace(/\{nombre\}/g, name || '');
  const out = loanId ? renderTemplate(withName, loanContext(loanId)) : withName;
  const vars = { nombre: name || '', empresa: brand(s).company, lo_nombre: brand(s).advisor, lo_telefono: s.company_phone || '', portal: `${config.publicUrl}/apply`, aplicar: `${config.publicUrl}/apply`, calculadora: `${config.publicUrl}/calculadora`, agendar: `${config.publicUrl}/agendar` };
  return tidy(out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)));
}

/** Runs after an incoming message is stored. Never replies to opt-outs, email, the portal, or while the AI assistant covers that channel. */
export function handleAutoReply({ channel, sender, body, loanId, messageId }) {
  if (!['sms', 'whatsapp', 'messenger', 'instagram'].includes(channel) || !sender || OPT_OUT.test(body)) return;
  if (inboxAiActive(channel)) return;
  if (botOwns(sender, body)) return; // the real-estate assistant handles this conversation
  let borrower = null;
  if (loanId) borrower = db.prepare('SELECT b.first_name, b.language, b.opt_out FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(loanId);
  if (borrower?.opt_out) return;
  const earlier = db.prepare("SELECT body FROM messages WHERE sender = ? AND direction = 'in' AND id != ? ORDER BY id DESC LIMIT 50").all(sender, messageId ?? -1);
  if (earlier.some((m) => OPT_OUT.test(m.body))) return;
  const rule = pickAutoReply({ channel, sender, body, firstMessage: earlier.length === 0 });
  if (!rule) return;
  db.prepare('INSERT INTO auto_reply_log (sender, rule_id) VALUES (?,?)').run(sender, rule.id);
  const to = sender.includes(':') ? sender.split(':').slice(1).join(':') : sender;
  // Short pause: the reply lands after their message, and a lead created from this message (WhatsApp) already exists.
  setTimeout(async () => {
    try {
      const lid = (messageId && db.prepare('SELECT loan_id FROM messages WHERE id = ?').get(messageId)?.loan_id) || loanId || null;
      const b = lid ? db.prepare('SELECT b.first_name, b.language, b.opt_out FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(lid) : null;
      if (b?.opt_out) return;
      const social = sender.includes(':') ? db.prepare("SELECT name FROM social_contacts WHERE platform || ':' || psid = ?").get(sender) : null;
      const name = (b && !/^(whatsapp|messenger|instagram|sin nombre)$/i.test(b.first_name) ? b.first_name : '') || (social?.name || '').split(' ')[0] || '';
      const text = renderAuto(rule, { loanId: lid, name, english: b?.language === 'en' });
      const r = await sendMessage({ loanId: lid, channel, to, body: text });
      db.prepare('UPDATE messages SET sender = ? WHERE id = ?').run(lid ? 'auto' : sender, r.id);
    } catch (e) { console.error('auto-reply', e.message); }
  }, Number(process.env.AUTO_REPLY_DELAY_MS ?? 3000)).unref?.();
}

export function startFlowScheduler() {
  seedPipelines(); seedAutoReplies();
  const tick = async () => {
    await runDealJobs().catch((e) => console.error('deal jobs', e));
    await runScheduled().catch((e) => console.error('scheduled', e));
  };
  setTimeout(tick, 15e3).unref();
  setInterval(tick, 60e3).unref();
}
