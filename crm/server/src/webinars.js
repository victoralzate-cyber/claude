// Webinars of the website landings (/web/webinar-compradores, /web/masterclass): date and links from the
// website panel, registrations with a personal link, reminders 24 h / 1 h / 10 min before, attendance and follow-up.
// The Zoom link never goes in the public page: the "sala" asks for it with the registrant's personal link.
import crypto from 'node:crypto';
import { db, getSettings } from './db.js';
import { logActivity } from './loans.js';
import { config } from './config.js';
import { loanContext, sendMessage, channelsAvailable } from './notify.js';

const BUILTIN = {
  compradores: {
    name: 'Webinar Primeros Compradores', title: { es: 'Tu primera casa en USA', en: 'Your first home in the USA' },
    pages: { registro: 'webinar-compradores', confirmado: 'webinar-compradores-confirmado', sala: 'webinar-compradores-sala' },
    next: 'test-compradores', defaults: { start: '2026-11-05T19:00', tz: 'America/New_York', minutes: 60 },
  },
  masterclass: {
    name: 'Masterclass Inversionistas y Empresarios', title: { es: 'Masterclass Inversionistas y Empresarios', en: 'Investors & Business Owners Masterclass' },
    pages: { registro: 'masterclass', confirmado: 'masterclass-confirmado', sala: 'masterclass-sala' },
    next: 'inversion-diagnostico', defaults: { start: '2026-11-05T19:30', tz: 'America/New_York', minutes: 75 },
  },
};
export const WEBINAR_TZ = { 'America/New_York': 'hora del Este (Atlanta, Miami)', 'America/Chicago': 'hora del Centro', 'America/Denver': 'hora de la Montaña', 'America/Los_Angeles': 'hora del Pacífico' };
// Copies of a webinar landing ("Duplicar embudo") are webinars of their own: own date, Zoom, registrants and follow-up.
const WEBINAR_LANDING = { masterclass: 'masterclass', 'webinar-compradores': 'compradores' };
export function allWebinars() {
  const out = { ...BUILTIN };
  for (const c of db.prepare('SELECT key, name, base FROM site_clones').all()) {
    const b = BUILTIN[WEBINAR_LANDING[c.base]]; if (!b) continue;
    out[c.key] = { ...b, name: c.name, title: { es: c.name, en: c.name }, pages: { registro: c.key, confirmado: `${c.key}-confirmado`, sala: `${c.key}-sala` }, clone: true };
  }
  return out;
}
export const getWebinar = (key) => (Object.hasOwn(BUILTIN, key) ? BUILTIN[key] : allWebinars()[key]) || null;
export const webinarOfPage = (page) => { const all = allWebinars(); return Object.keys(all).find((k) => Object.values(all[k].pages).includes(page)) || null; };

// ---------- configuration (settings key webinar_<key>) ----------
const json = (v) => { try { return v ? JSON.parse(v) : {}; } catch { return {}; } };
export function webinarConfig(key) {
  const w = getWebinar(key);
  return { ...w.defaults, zoom: '', replay: '', whatsapp_group: '', ...json(getSettings()['webinar_' + key]) };
}
function tzOffsetMin(tz, ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - ms) / 6e4;
}
/** Start time in ms from the local date/time ("2026-11-05T19:00") in the event's time zone. */
export function startMs(cfg) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(cfg.start || '');
  if (!m || !WEBINAR_TZ[cfg.tz]) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const g = new Date(guess);
  if (g.getUTCMonth() !== +m[2] - 1 || g.getUTCDate() !== +m[3] || g.getUTCHours() !== +m[4]) return null; // 2026-13-01, 31 Feb, 25:00…
  const first = guess - tzOffsetMin(cfg.tz, guess) * 6e4;
  return guess - tzOffsetMin(cfg.tz, first) * 6e4;
}
const pad = (n) => String(n).padStart(2, '0');
/** "2026-11-05T19:00:00-05:00": what the pages use and what identifies one edition of the event. */
export function startIso(cfg) {
  const ms = startMs(cfg); if (ms == null) return '';
  const off = tzOffsetMin(cfg.tz, ms); const a = Math.abs(off);
  return `${cfg.start}:00${off < 0 ? '-' : '+'}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
}
/** What the public pages get: no Zoom link. */
export function publicEvent(key) {
  const c = webinarConfig(key);
  return { start: startIso(c), tz: c.tz, minutes: Number(c.minutes) || 60, zoom: '', replay: c.replay || '', whatsapp_group: c.whatsapp_group || '' };
}

const ok = (v, re) => !v || re.test(v);
/** Validates and stores the panel's changes. Registrations of an edition not yet held follow a new date. */
export function saveWebinar(key, body) {
  if (!getWebinar(key)) return { error: 'Webinar no existe' };
  const cur = webinarConfig(key);
  const c = {
    start: String(body.start ?? cur.start).trim(), tz: String(body.tz ?? cur.tz), minutes: Math.round(Number(body.minutes ?? cur.minutes)),
    zoom: String(body.zoom ?? cur.zoom).trim(), replay: String(body.replay ?? cur.replay).trim(), whatsapp_group: String(body.whatsapp_group ?? cur.whatsapp_group).trim(),
  };
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(c.start) || startMs({ ...c }) == null) return { error: 'Fecha u hora inválida.' };
  if (!WEBINAR_TZ[c.tz]) return { error: 'Zona horaria inválida.' };
  if (!(c.minutes >= 15 && c.minutes <= 240)) return { error: 'La duración debe estar entre 15 y 240 minutos.' };
  if (!ok(c.zoom, /^https:\/\/[\w.-]+\/\S{3,300}$/)) return { error: 'El enlace de Zoom debe empezar con https://' };
  if (!ok(c.replay, /^https:\/\/[\w.-]+\/\S{3,300}$/)) return { error: 'El enlace de la repetición debe empezar con https:// (YouTube, Vimeo o un video .mp4).' };
  if (!ok(c.whatsapp_group, /^https:\/\/(chat\.whatsapp\.com|wa\.me|whatsapp\.com\/channel)\/\S{3,200}$/)) return { error: 'El grupo de WhatsApp debe ser un enlace de chat.whatsapp.com o wa.me.' };
  const oldIso = startIso(cur), newIso = startIso(c);
  db.transaction(() => {
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run('webinar_' + key, JSON.stringify(c));
    // Rescheduled before it happened: the same people keep their seat and get the reminders for the new date.
    if (oldIso && oldIso !== newIso && startMs(cur) > Date.now()) {
      db.prepare("UPDATE OR IGNORE webinar_regs SET event_start = ?, reminders = '' WHERE webinar = ? AND event_start = ?").run(newIso, key, oldIso);
    }
  })();
  return { ok: true, config: c };
}

// ---------- registrations ----------
const T = {
  es: {
    when: (d, h, tz) => `📅 ${d} · ${h} (${tz})`,
    confirmS: (t) => `✅ Tu lugar está reservado: ${t}`,
    confirm: (n, t, when, link, wa) => `Hola ${n},\n\nTu lugar en "${t}" está reservado.\n\n${when}\n🔗 Tu enlace personal para entrar: ${link}\n\nGuárdalo: el día del evento ese enlace te lleva directo a la sala. Te recordaremos 1 día, 1 hora y 10 minutos antes.${wa ? `\n\nÚnete al grupo de avisos: ${wa}` : ''}\n\nSi no puedes asistir, te enviaremos la repetición.`,
    confirmSms: (n, t, when, link) => `Hola ${n}, tu lugar en "${t}" está reservado. ${when}. Tu enlace personal: ${link}`,
    r24S: (t) => `Mañana: ${t}`, r24: (n, t, h, link) => `Hola ${n}, mañana es "${t}" a las ${h}. Tu enlace para entrar: ${link}`,
    r1hS: (t) => `En 1 hora: ${t}`, r1h: (n, t, link) => `${n}, en 1 hora empieza "${t}". Ten a la mano tus preguntas. Entra aquí: ${link}`,
    r10S: (t) => `¡Estamos empezando! ${t}`, r10: (n, t, link) => `${n}, ¡"${t}" empieza en 10 minutos! Entra ya: ${link}`,
    thanksS: (t) => `Gracias por asistir a ${t}`,
    thanks: (n, t, next, book) => `Hola ${n},\n\nGracias por acompañarnos en "${t}". El siguiente paso es ver tu caso con números reales:\n\n• Haz el test (2 minutos): ${next}\n• O agenda tu llamada de 15 minutos: ${book}\n\nResponde este mensaje con cualquier pregunta.`,
    missedS: (t) => `Te perdiste ${t}: aquí está la repetición`,
    missed: (n, t, link, replay) => `Hola ${n},\n\nTe extrañamos en "${t}". ${replay ? `Ya puedes ver la repetición aquí: ${link}` : 'Muy pronto te enviamos la repetición.'}\n\nSi prefieres, agenda una llamada de 15 minutos y vemos tu caso directamente.`,
    replayS: (t) => `Ya está la repetición: ${t}`, replay: (n, t, link) => `Hola ${n}, ya puedes ver la repetición de "${t}" aquí: ${link}`,
  },
  en: {
    when: (d, h, tz) => `📅 ${d} · ${h} (${tz})`,
    confirmS: (t) => `✅ Your seat is reserved: ${t}`,
    confirm: (n, t, when, link, wa) => `Hi ${n},\n\nYour seat for "${t}" is reserved.\n\n${when}\n🔗 Your personal link to join: ${link}\n\nKeep it: on the day of the event it takes you straight to the room. We will remind you 1 day, 1 hour and 10 minutes before.${wa ? `\n\nJoin the updates group: ${wa}` : ''}\n\nIf you can't make it, we will send you the replay.`,
    confirmSms: (n, t, when, link) => `Hi ${n}, your seat for "${t}" is reserved. ${when}. Your personal link: ${link}`,
    r24S: (t) => `Tomorrow: ${t}`, r24: (n, t, h, link) => `Hi ${n}, "${t}" is tomorrow at ${h}. Your link to join: ${link}`,
    r1hS: (t) => `In 1 hour: ${t}`, r1h: (n, t, link) => `${n}, "${t}" starts in 1 hour. Have your questions ready. Join here: ${link}`,
    r10S: (t) => `We're starting! ${t}`, r10: (n, t, link) => `${n}, "${t}" starts in 10 minutes! Join now: ${link}`,
    thanksS: (t) => `Thanks for joining ${t}`,
    thanks: (n, t, next, book) => `Hi ${n},\n\nThank you for joining "${t}". The next step is to look at your case with real numbers:\n\n• Take the quiz (2 minutes): ${next}\n• Or book your 15-minute call: ${book}\n\nReply to this message with any question.`,
    missedS: (t) => `You missed ${t}: here is the replay`,
    missed: (n, t, link, replay) => `Hi ${n},\n\nWe missed you at "${t}". ${replay ? `You can watch the replay here: ${link}` : 'We will send you the replay very soon.'}\n\nIf you prefer, book a 15-minute call and we will look at your case directly.`,
    replayS: (t) => `The replay is ready: ${t}`, replay: (n, t, link) => `Hi ${n}, you can watch the replay of "${t}" here: ${link}`,
  },
};
const tr = (lang) => (lang === 'en' ? T.en : T.es);
const salaLink = (key, token) => `${config.publicUrl}/web/${getWebinar(key).pages.sala}?t=${token}`;
function whenText(key, lang) {
  const c = webinarConfig(key); const ms = startMs(c); if (ms == null) return '';
  const loc = lang === 'en' ? 'en-US' : 'es-US';
  const d = new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'long', timeZone: c.tz }).format(new Date(ms));
  const h = new Intl.DateTimeFormat(loc, { hour: 'numeric', minute: '2-digit', timeZone: c.tz }).format(new Date(ms));
  return { d: d.charAt(0).toUpperCase() + d.slice(1), h, tz: lang === 'en' ? c.tz.replace('America/', '').replace('_', ' ') + ' time' : WEBINAR_TZ[c.tz] };
}

/** Sends by email always (if there is one) and by SMS only with consent. Logged in the client's conversation. */
async function deliver(reg, { subject, body, sms }) {
  if (!reg.loan_id) return 'sin préstamo';
  const ctx = loanContext(reg.loan_id); if (!ctx) return 'sin préstamo';
  const b = ctx.borrower; const avail = channelsAvailable(); const out = [];
  if (b.opt_out) return 'pidió no recibir mensajes';
  if (b.email && avail.email) out.push((await sendMessage({ loanId: reg.loan_id, channel: 'email', to: b.email, subject, body })).status);
  if (sms && reg.consent && b.phone && avail.sms) {
    const stop = reg.lang === 'en' ? ' Reply STOP to opt out.' : ' Responde STOP para no recibir mensajes.';
    out.push((await sendMessage({ loanId: reg.loan_id, channel: 'sms', to: b.phone, body: sms + stop })).status);
  }
  return out.join(',') || 'sin canal';
}

/** A registration from the webinar form: one per person and edition; returns the personal token. */
export function registerWebinar(key, loanId, { firstName, consent, lang, question }) {
  const iso = startIso(webinarConfig(key));
  if (!getWebinar(key) || !iso || !loanId) return null;
  const had = db.prepare('SELECT * FROM webinar_regs WHERE webinar = ? AND event_start = ? AND loan_id = ?').get(key, iso, loanId);
  if (had) return had.token;
  const token = crypto.randomBytes(16).toString('base64url');
  const lng = lang === 'en' ? 'en' : lang === 'pt' ? 'pt' : 'es';
  db.prepare('INSERT INTO webinar_regs (webinar, event_start, loan_id, first_name, token, consent, lang, question) VALUES (?,?,?,?,?,?,?,?)')
    .run(key, iso, loanId, String(firstName || '').slice(0, 80), token, consent ? 1 : 0, lng, question ? String(question).slice(0, 500) : null);
  const w = getWebinar(key); const t = tr(lng); const title = w.title[lng === 'en' ? 'en' : 'es'];
  const wt = whenText(key, lng); const when = t.when(wt.d, wt.h, wt.tz); const link = salaLink(key, token);
  logActivity(loanId, 'portal', `🎟️ Se registró al webinar "${w.name}" (${wt.d} · ${wt.h})${question ? `\nPregunta para el webinar: ${String(question).slice(0, 300)}` : ''}`, { actor: 'Webinar' });
  const reg = db.prepare('SELECT * FROM webinar_regs WHERE token = ?').get(token);
  deliver(reg, { subject: t.confirmS(title), body: t.confirm(firstName || '', title, when, link, webinarConfig(key).whatsapp_group), sms: t.confirmSms(firstName || '', title, when, link) })
    .catch((e) => console.error('webinar confirm', e.message));
  return token;
}

/** The "sala" asks for the Zoom link: only registrants of this edition, from 15 minutes before until 30 after it ends. */
export function joinWebinar(key, token) {
  if (!getWebinar(key) || !/^[\w-]{10,60}$/.test(String(token || ''))) return { zoom: null };
  const reg = db.prepare('SELECT * FROM webinar_regs WHERE webinar = ? AND token = ?').get(key, token);
  if (!reg) return { zoom: null };
  const c = webinarConfig(key); const ms = startMs(c);
  if (reg.event_start !== startIso(c) || ms == null) return { zoom: null, status: 'otra-fecha' };
  const now = Date.now(); const end = ms + (Number(c.minutes) || 60) * 6e4;
  if (now < ms - 15 * 6e4 || now > end + 30 * 6e4) return { zoom: null, status: now < ms ? 'antes' : 'terminado' };
  if (!reg.joined_at) {
    db.prepare("UPDATE webinar_regs SET joined_at = datetime('now') WHERE id = ?").run(reg.id);
    if (reg.loan_id) logActivity(reg.loan_id, 'portal', `🎓 Entró en vivo al webinar "${getWebinar(key).name}"`, { actor: 'Webinar' });
  }
  return { zoom: c.zoom || null, status: 'vivo' };
}

/** Panel summary: per webinar, its configuration and how the current edition is going (no personal data beyond first names). */
export function webinarsOverview() {
  return Object.entries(allWebinars()).map(([key, w]) => {
    const c = webinarConfig(key); const iso = startIso(c); const ms = startMs(c);
    const regs = db.prepare('SELECT r.id, r.first_name, r.joined_at, r.created_at, r.consent, r.reminders, b.last_name FROM webinar_regs r LEFT JOIN loans l ON l.id = r.loan_id LEFT JOIN borrowers b ON b.id = l.borrower_id WHERE r.webinar = ? AND r.event_start = ? ORDER BY r.id DESC').all(key, iso);
    const past = db.prepare('SELECT event_start, COUNT(*) regs, SUM(joined_at IS NOT NULL) joined FROM webinar_regs WHERE webinar = ? AND event_start <> ? GROUP BY event_start ORDER BY event_start DESC LIMIT 6').all(key, iso);
    return {
      key, name: w.name, pages: w.pages, config: c, start_iso: iso, past_date: ms != null && ms + (Number(c.minutes) || 60) * 6e4 < Date.now(),
      registered: regs.length, joined: regs.filter((r) => r.joined_at).length, with_sms: regs.filter((r) => r.consent).length,
      people: regs.slice(0, 200).map((r) => ({ id: r.id, name: `${r.first_name || ''} ${r.last_name ? r.last_name[0] + '.' : ''}`.trim(), at: r.created_at, joined: !!r.joined_at, reminders: r.reminders })),
      past,
    };
  });
}

// ---------- reminders and follow-up ----------
const QUIET = (tz) => { const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(new Date())); return h < 8 || h >= 21; };
const sqlMs = (t) => new Date(String(t).replace(' ', 'T') + 'Z').getTime();
export async function runWebinars(now = Date.now()) {
  const done = [];
  for (const [key, w] of Object.entries(allWebinars())) {
    const c = webinarConfig(key); const ms = startMs(c); if (ms == null) continue;
    const iso = startIso(c); const end = ms + (Number(c.minutes) || 60) * 6e4;
    const regs = db.prepare('SELECT * FROM webinar_regs WHERE webinar = ? AND event_start = ?').all(key, iso);
    for (const reg of regs) {
      const t = tr(reg.lang); const title = w.title[reg.lang === 'en' ? 'en' : 'es']; const n = reg.first_name || '';
      const link = salaLink(key, reg.token); const fresh = now - sqlMs(reg.created_at) < 30 * 6e4;
      const slots = [['24h', ms - 24 * 36e5, ms - 2 * 36e5], ['1h', ms - 60 * 6e4, ms - 20 * 6e4], ['10m', ms - 12 * 6e4, ms + 5 * 6e4]];
      for (const [slot, from, to] of slots) {
        if (now < from || now >= to || reg.reminders.split(',').includes(slot) || (fresh && slot !== '10m')) continue;
        db.prepare("UPDATE webinar_regs SET reminders = trim(reminders || ',' || ?, ',') WHERE id = ?").run(slot, reg.id);
        const h = whenText(key, reg.lang).h;
        const msg = slot === '24h' ? { subject: t.r24S(title), body: t.r24(n, title, h, link), sms: t.r24(n, title, h, link) }
          : slot === '1h' ? { subject: t.r1hS(title), body: t.r1h(n, title, link), sms: t.r1h(n, title, link) }
            : { subject: t.r10S(title), body: t.r10(n, title, link), sms: t.r10(n, title, link) };
        done.push({ key, reg: reg.id, slot, result: await deliver(reg, msg) });
      }
      // After the event: thank attendees and send the replay to the rest; a person calls both.
      if (!reg.followup_at && now >= end + 60 * 6e4 && now < end + 7 * 864e5 && !QUIET(c.tz)) {
        db.prepare("UPDATE webinar_regs SET followup_at = datetime('now'), replay_sent = ? WHERE id = ?").run(!reg.joined_at && c.replay ? 1 : 0, reg.id);
        const lo = reg.loan_id ? db.prepare('SELECT lo_id FROM loans WHERE id = ?').get(reg.loan_id) : null;
        const task = db.prepare("INSERT INTO tasks (loan_id, title, due_date, priority, assigned_to, automated) VALUES (?,?,date('now'),?,?,1)");
        if (reg.joined_at) {
          const next = `${config.publicUrl}/web/${w.next}?lang=${reg.lang}`; const book = `${config.publicUrl}/agendar?from=web-${w.pages.sala}`;
          if (reg.loan_id) task.run(reg.loan_id, `🎓 ${n} asistió al webinar "${w.name}": llamar hoy`, 'high', lo?.lo_id ?? null);
          done.push({ key, reg: reg.id, slot: 'gracias', result: await deliver(reg, { subject: t.thanksS(title), body: t.thanks(n, title, next, book) }) });
        } else {
          if (reg.loan_id) task.run(reg.loan_id, `📞 ${n} se registró al webinar "${w.name}" y no entró: llamar y ofrecer la repetición`, 'normal', lo?.lo_id ?? null);
          const body = t.missed(n, title, link, !!c.replay);
          done.push({ key, reg: reg.id, slot: 'no-asistio', result: await deliver(reg, { subject: t.missedS(title), body, sms: c.replay ? t.replay(n, title, link) : null }) });
        }
      } else if (reg.followup_at && !reg.joined_at && !reg.replay_sent && c.replay && now < end + 14 * 864e5 && !QUIET(c.tz)) {
        // The replay was added after the follow-up went out.
        db.prepare('UPDATE webinar_regs SET replay_sent = 1 WHERE id = ?').run(reg.id);
        done.push({ key, reg: reg.id, slot: 'repeticion', result: await deliver(reg, { subject: t.replayS(title), body: t.replay(n, title, link), sms: t.replay(n, title, link) }) });
      }
    }
  }
  return done;
}

export function startWebinarScheduler() {
  const tick = () => runWebinars().catch((e) => console.error('webinars', e));
  setTimeout(tick, 30e3).unref();
  setInterval(tick, 60e3).unref();
}
