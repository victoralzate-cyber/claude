// Realtor tools: Open House kit (QR per property → "how much do I need for THIS home?" + sign-in that creates the lead
// for the LO and tells the Realtor) and pre-approval letters per offer (the Realtor asks from their portal, the LO
// approves with one tap, the Realtor gets a printable letter link). Realtors only ever see first name + last initial
// in lists; the letter itself carries the buyers' names because it goes to the seller.
import QRCode from 'qrcode';
import { db, getSettings } from './db.js';
import { config } from './config.js';
import { token } from './crypto.js';
import { logActivity } from './loans.js';
import { sendNotice } from './notify.js';
import { notifyUser } from './pro.js';
import { PROGRAMS } from './domain.js';

const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
const clip = (v, n = 120) => String(v ?? '').trim().slice(0, n);
const usd = (x) => '$' + Math.round(x || 0).toLocaleString('en-US');
const firstLo = () => db.prepare("SELECT id, name, phone, email, nmls, title FROM users WHERE active = 1 AND role IN ('lo','admin') ORDER BY role = 'lo' DESC, id LIMIT 1").get();
export const partnerByToken = (t) => (/^[\w-]{20,40}$/.test(t || '') ? db.prepare('SELECT * FROM partners WHERE portal_token = ?').get(t) : null);
const initial = (b) => `${b.first_name} ${b.last_name ? b.last_name[0] + '.' : ''}`.trim();

// ============ Open House ============
export const ohUrl = (code) => `${config.publicUrl}/oh/${code}`;
export async function createOpenHouse(partnerId, d) {
  const address = clip(d.address, 160), price = num(d.price);
  if (!address) throw Object.assign(new Error('Escribe la dirección de la propiedad.'), { code: 400 });
  if (!(price >= 10000 && price <= 50e6)) throw Object.assign(new Error('Escribe el precio de la propiedad.'), { code: 400 });
  const date = /^\d{4}-\d{2}-\d{2}$/.test(d.event_date || '') ? d.event_date : null;
  const code = token(6).replace(/[-_]/g, 'x').slice(0, 8);
  const id = db.prepare('INSERT INTO open_houses (code, partner_id, address, city, state, price, taxes, insurance, hoa, event_date, event_time) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
    .run(code, partnerId, address, clip(d.city, 80) || null, clip(d.state, 2).toUpperCase() || null, price, num(d.taxes), num(d.insurance), num(d.hoa), date, clip(d.event_time, 40) || null).lastInsertRowid;
  return openHouse(id);
}
export async function openHouse(id) {
  const o = db.prepare('SELECT * FROM open_houses WHERE id = ?').get(id);
  if (!o) return null;
  const visitors = db.prepare('SELECT b.first_name, b.last_name, l.created_at, l.stage FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.open_house_id = ? ORDER BY l.id DESC').all(id);
  return { ...o, url: ohUrl(o.code), qr: await QRCode.toDataURL(ohUrl(o.code), { margin: 1, width: 600, color: { dark: '#03002e', light: '#ffffff' } }), visitors: visitors.map((v) => ({ name: initial(v), at: v.created_at })) };
}
export async function partnerOpenHouses(partnerId) {
  const ids = db.prepare('SELECT id FROM open_houses WHERE partner_id = ? ORDER BY id DESC LIMIT 30').all(partnerId).map((r) => r.id);
  return Promise.all(ids.map(openHouse));
}

/** Public page data: property, the LO's example rate/APR (Reg Z) and down payment scenarios. */
export function publicOpenHouse(code) {
  const o = /^[\w]{4,12}$/.test(code || '') ? db.prepare('SELECT o.*, p.name AS partner_name, p.company AS partner_company, p.phone AS partner_phone, p.license AS partner_license FROM open_houses o JOIN partners p ON p.id = o.partner_id WHERE o.code = ? AND o.active = 1').get(code) : null;
  if (!o) return null;
  db.prepare('UPDATE open_houses SET visits = visits + 1 WHERE id = ?').run(o.id);
  const s = getSettings();
  const rate = Number(s.market_rate_30y), apr = Number(s.flyer_apr);
  const lo = firstLo();
  return {
    code: o.code, address: o.address, city: o.city, state: o.state, price: o.price, taxes: o.taxes, insurance: o.insurance, hoa: o.hoa, event_date: o.event_date, event_time: o.event_time,
    realtor: { name: o.partner_name, company: o.partner_company, phone: o.partner_phone, license: o.partner_license },
    lo: lo && { name: lo.name, phone: lo.phone, nmls: lo.nmls, title: lo.title },
    rate: rate > 0 && apr >= rate ? { rate, apr } : null,
    company: { name: s.company_name, nmls: s.company_nmls, phone: s.company_phone, disclaimer: s.disclaimer },
  };
}

// ============ Offer letters ============
export const letterUrl = (tok) => `${config.publicUrl}/carta/${tok}`;
const LETTER_LOANS = "l.status IN ('active','on_hold') AND l.stage IN ('preapproved','contract','processing','underwriting','conditional','ctc')";

/** Loans the Realtor can ask a letter for: their clients, already pre-approved. */
export function letterLoans(partnerId) {
  return db.prepare(`SELECT l.number, l.purchase_price, l.program, b.first_name, b.last_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id
    WHERE l.realtor_id = ? AND l.realtor_share = 1 AND ${LETTER_LOANS} ORDER BY b.first_name`).all(partnerId)
    .map((l) => ({ number: l.number, client: initial(l), max_price: l.purchase_price, program: PROGRAMS[l.program]?.name }));
}
export function partnerLetters(partnerId) {
  return db.prepare(`SELECT o.token, o.address, o.price, o.status, o.reason, o.requested_at, o.decided_at, b.first_name, b.last_name FROM offer_letters o JOIN loans l ON l.id = o.loan_id JOIN borrowers b ON b.id = l.borrower_id
    WHERE o.partner_id = ? ORDER BY o.id DESC LIMIT 30`).all(partnerId)
    .map((o) => ({ client: initial(o), address: o.address, price: o.price, status: o.status, reason: o.reason, requested_at: o.requested_at, decided_at: o.decided_at, url: o.status === 'approved' ? letterUrl(o.token) : null }));
}

export function requestLetter(partner, d) {
  const loan = db.prepare(`SELECT l.*, b.first_name, b.last_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.number = ? AND l.realtor_id = ? AND l.realtor_share = 1 AND ${LETTER_LOANS}`).get(clip(d.number, 30), partner.id);
  if (!loan) throw Object.assign(new Error('Ese cliente todavía no está pre-aprobado o no es tu cliente.'), { code: 400 });
  const address = clip(d.address, 200), price = num(d.price);
  if (address.length < 5) throw Object.assign(new Error('Escribe la dirección de la propiedad de la oferta.'), { code: 400 });
  if (!(price >= 10000 && price <= 50e6)) throw Object.assign(new Error('Escribe el precio de la oferta.'), { code: 400 });
  if (db.prepare("SELECT COUNT(*) n FROM offer_letters WHERE partner_id = ? AND requested_at > datetime('now','-1 day')").get(partner.id).n >= 15) throw Object.assign(new Error('Pediste muchas cartas hoy. Escríbele a tu Loan Officer.'), { code: 429 });
  const over = loan.purchase_price && price > loan.purchase_price;
  const tok = 'o' + token(18);
  const id = db.prepare('INSERT INTO offer_letters (token, loan_id, partner_id, address, price, notes) VALUES (?,?,?,?,?,?)').run(tok, loan.id, partner.id, address, price, clip(d.notes, 400) || null).lastInsertRowid;
  const who = initial(loan);
  db.prepare("INSERT INTO tasks (loan_id, title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,date('now'),'high',?,1)")
    .run(loan.id, `✉️ ${partner.name} pide carta de pre-aprobación para ${who}: ${usd(price)} · ${address}`, `${over ? `⚠️ La oferta supera la pre-aprobación (${usd(loan.purchase_price)}). ` : ''}Apruébala en ${config.publicUrl}/cartas`, loan.lo_id);
  logActivity(loan.id, 'note', `✉️ ${partner.name} (Realtor) pidió carta de pre-aprobación para una oferta: ${usd(price)} · ${address}${over ? ` ⚠️ supera la pre-aprobación (${usd(loan.purchase_price)})` : ''}`, { actor: 'Portal de aliados' });
  notifyUser(loan.lo_id || firstLo()?.id, { title: `✉️ Carta pedida: ${who} · ${usd(price)}`, body: `${partner.name} la necesita para una oferta${over ? ' (supera la pre-aprobación)' : ''}`, url: '/cartas' }).catch(() => {});
  return { id, over };
}

export function letterRequests() {
  return db.prepare(`SELECT o.id, o.loan_id, o.address, o.price, o.notes, o.status, o.reason, o.requested_at, o.decided_at, o.token, l.number, l.purchase_price, l.amount, l.down_payment, l.program, l.occupancy,
      b.first_name, b.last_name, p.name AS partner_name FROM offer_letters o JOIN loans l ON l.id = o.loan_id JOIN borrowers b ON b.id = l.borrower_id LEFT JOIN partners p ON p.id = o.partner_id
    ORDER BY o.status = 'requested' DESC, o.id DESC LIMIT 60`).all()
    .map((o) => {
      const ltv = o.purchase_price && o.amount ? o.amount / o.purchase_price : null;
      return { ...o, suggested_amount: Math.round(ltv ? o.price * ltv : o.amount || 0), over: !!(o.purchase_price && o.price > o.purchase_price), url: o.status === 'approved' ? letterUrl(o.token) : null };
    });
}

export function decideLetter(id, d, user) {
  const o = db.prepare("SELECT o.*, p.email AS partner_email, p.name AS partner_name FROM offer_letters o LEFT JOIN partners p ON p.id = o.partner_id WHERE o.id = ? AND o.status = 'requested'").get(id);
  if (!o) throw Object.assign(new Error('Esta solicitud ya fue atendida.'), { code: 404 });
  const loan = db.prepare('SELECT * FROM loans WHERE id = ?').get(o.loan_id);
  if (d.action === 'decline') {
    const reason = clip(d.reason, 300) || 'Tu Loan Officer te contacta para revisarla.';
    db.prepare("UPDATE offer_letters SET status = 'declined', reason = ?, decided_at = datetime('now'), decided_by = ? WHERE id = ?").run(reason, user.id, id);
    logActivity(o.loan_id, 'note', `✉️ Carta para oferta NO emitida (${usd(o.price)} · ${o.address}): ${reason}`, { userId: user.id });
    if (o.partner_email) sendNotice('email', o.partner_email, 'Sobre tu carta de pre-aprobación', `Hola ${o.partner_name?.split(' ')[0] || ''},\n\nRevisamos la carta para ${o.address} (${usd(o.price)}) y por ahora no la podemos emitir así: ${reason}\n\n${user.name}\n${getSettings().company_name}`);
    return { ok: true };
  }
  const amount = num(d.amount) || Math.round(loan.purchase_price && loan.amount ? o.price * (loan.amount / loan.purchase_price) : loan.amount || 0);
  if (!(amount > 0 && amount <= o.price)) throw Object.assign(new Error('El monto del préstamo debe ser mayor que 0 y no mayor que el precio.'), { code: 400 });
  const people = [loan.borrower_id, loan.co_borrower_id].filter(Boolean).map((bid) => db.prepare('SELECT first_name, last_name, language FROM borrowers WHERE id = ?').get(bid)).filter(Boolean);
  const lang = d.lang === 'en' || (!d.lang && people[0]?.language === 'en') ? 'en' : 'es';
  const lo = db.prepare('SELECT name, phone, email, nmls, title FROM users WHERE id = ?').get(loan.lo_id || user.id) || user;
  const today = new Date().toISOString().slice(0, 10);
  const expires = new Date(Date.now() + (Number(d.days) > 0 ? Math.min(90, Number(d.days)) : 30) * 864e5).toISOString().slice(0, 10);
  const letter = {
    lang, names: people.map((b) => `${b.first_name} ${b.last_name}`.trim()).join(lang === 'es' ? ' y ' : ' and '), price: o.price, amount,
    program: PROGRAMS[loan.program]?.name || loan.program, occupancy: loan.occupancy || 'primary', property: o.address, date: today, expires, notes: clip(d.notes, 400),
    lo: { name: lo.name, phone: lo.phone, email: lo.email, nmls: lo.nmls, title: lo.title },
  };
  db.prepare("UPDATE offer_letters SET status = 'approved', amount = ?, letter = ?, decided_at = datetime('now'), decided_by = ? WHERE id = ?").run(amount, JSON.stringify(letter), user.id, id);
  logActivity(o.loan_id, 'note', `✉️ Carta de pre-aprobación para oferta emitida: ${usd(o.price)} · préstamo ${usd(amount)} · ${o.address} · vence ${expires}`, { userId: user.id });
  db.prepare("UPDATE tasks SET done_at = datetime('now') WHERE loan_id = ? AND done_at IS NULL AND title LIKE '✉️ %pide carta%' AND title LIKE ?").run(o.loan_id, `%${o.address.slice(0, 40)}%`);
  if (o.partner_email) sendNotice('email', o.partner_email, `✅ Carta lista: ${o.address}`, `Hola ${o.partner_name?.split(' ')[0] || ''},\n\nYa está lista la carta de pre-aprobación para la oferta de ${o.address} (${usd(o.price)}). Descárgala o imprímela aquí:\n${letterUrl(o.token)}\n\n¡Éxitos con la oferta!\n${lo.name}\n${getSettings().company_name}`);
  return { ok: true, url: letterUrl(o.token) };
}

export function publicLetter(tok) {
  const o = /^o[\w-]{20,40}$/.test(tok || '') ? db.prepare("SELECT letter FROM offer_letters WHERE token = ? AND status = 'approved'").get(tok) : null;
  if (!o) return null;
  const s = getSettings();
  return { ...JSON.parse(o.letter), company: { name: s.company_name, phone: s.company_phone, email: s.company_email, website: s.company_website, nmls: s.company_nmls, disclaimer: s.disclaimer } };
}
