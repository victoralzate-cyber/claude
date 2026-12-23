// Demo data for trying the app. Every record is marked "(Demo)". Do NOT run in production with real data.
import { db } from './db.js';
import './funnels.js'; // load first: breaks the loans ⇄ funnels import cycle
import { hashPassword } from './auth.js';
import { createLoan, moveStage } from './loans.js';
import { token } from './crypto.js';
import { STAGES } from './domain.js';

if (db.prepare("SELECT COUNT(*) n FROM borrowers WHERE notes = 'demo'").get().n) { console.log('Los datos demo ya existen.'); process.exit(0); }

const user = (email, name, role) => db.prepare('SELECT id FROM users WHERE email = ?').get(email)?.id
  ?? db.prepare('INSERT INTO users (email, name, role, password_hash, title) VALUES (?,?,?,?,?)').run(email, name, role, hashPassword('DemoTVL2026!'), role === 'processor' ? 'Loan Processor' : 'Loan Officer').lastInsertRowid;
const admin = user('demo@tvl.local', 'Tony Valdes (Demo)', 'admin');
const proc = user('processor@tvl.local', 'Laura Processor (Demo)', 'processor');

const partner = (type, name, company) => db.prepare('INSERT INTO partners (type, name, company, email, phone, portal_token) VALUES (?,?,?,?,?,?)').run(type, name, company, null, null, token(18)).lastInsertRowid;
const r1 = partner('realtor', 'María González (Demo)', 'Keller Williams');
const r2 = partner('realtor', 'Carlos Ramírez (Demo)', 'eXp Realty');
const r3 = partner('realtor', 'Daniela Ruiz (Demo)', 'Coldwell Banker');
const t1 = partner('title', 'Sunshine Title (Demo)', 'Sunshine Title & Escrow');

const people = [
  ['José', 'Hernández', 'conventional', 'contract', 365000, r1, 'Realtor'], ['Ana', 'Torres', 'dscr', 'lead', 300000, null, 'Facebook / Instagram Ads'],
  ['Luis', 'Martínez', 'fha', 'preapproved', 285000, r2, 'Referido de cliente'], ['Carmen', 'Rivera', 'bankstatement', 'processing', 420000, r1, 'Investy360'],
  ['Inversiones JR', 'LLC', 'fixflip', 'underwriting', 260000, r3, 'Investy360'], ['Pedro', 'Sánchez', 'refi', 'conditional', 310000, null, 'Google'],
  ['Sofía', 'Castillo', 'p1099', 'prequal', 350000, r2, 'TikTok / YouTube'], ['Miguel', 'Ortega', 'str', 'ctc', 480000, r3, 'Realtor'],
  ['Valeria', 'Gómez', 'itin', 'contacted', 240000, null, 'WhatsApp'], ['Grupo Andes', 'LLC', 'multifamily', 'application', 1250000, null, 'Evento / Seminario'],
  ['Ricardo', 'Morales', 'conventional', 'lead', 390000, null, 'Web / Formulario'], ['Paola', 'Díaz', 'va', 'processing', 330000, r1, 'Referido de cliente'],
  ['Andrés', 'Vargas', 'construction', 'preapproved', 610000, null, 'Investy360'],
];
const closedPeople = [
  ['Fernando', 'López', 'conventional', 340000, r1, 'Realtor', 10], ['Gabriela', 'Ruiz', 'fha', 275000, r2, 'Facebook / Instagram Ads', 9],
  ['Inversiones Sol', 'LLC', 'dscr', 410000, null, 'Investy360', 8], ['Héctor', 'Medina', 'refi', 295000, null, 'Referido de cliente', 6],
  ['Lucía', 'Navarro', 'bankstatement', 455000, r3, 'Realtor', 5], ['Roberto', 'Silva', 'fixflip', 220000, r3, 'Investy360', 4],
  ['Isabel', 'Cruz', 'conventional', 380000, r1, 'Realtor', 2], ['Diego', 'Peña', 'str', 515000, null, 'TikTok / YouTube', 1],
  ['Natalia', 'Rojas', 'fha', 260000, r2, 'Referido de cliente', 0],
];
const cities = ['Orlando', 'Kissimmee', 'Tampa', 'Miami', 'Houston', 'Dallas'];
const ago = (days) => new Date(Date.now() - days * 864e5).toISOString().replace('T', ' ').slice(0, 19);
const inDays = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);

const mkBorrower = (first, last, source, partnerId) => db.prepare('INSERT INTO borrowers (first_name, last_name, email, phone, source, referred_by_partner_id, owner_id, notes, entity_name) VALUES (?,?,?,?,?,?,?,?,?)')
  .run(first, `${last} (Demo)`, null, null, source, partnerId, admin, 'demo', last === 'LLC' ? `${first} LLC` : null).lastInsertRowid;

db.transaction(() => {
  people.forEach(([f, l, program, stage, amount, realtor, source], i) => {
    const bid = mkBorrower(f, l, source, realtor);
    const id = createLoan({ borrower_id: bid, program, amount, purchase_price: Math.round(amount / 0.85 / 1000) * 1000, realtor_id: realtor, lo_id: admin, processor_id: proc,
      source, purpose: program === 'refi' ? 'refi' : 'purchase', occupancy: ['dscr', 'str', 'fixflip', 'multifamily', 'construction'].includes(program) ? 'investment' : 'primary',
      property_address: `${100 + i * 37} Demo St`, property_city: cities[i % cities.length], property_state: i % 3 ? 'FL' : 'TX', credit_score: 640 + (i * 17) % 140,
      monthly_income: 6000 + i * 650, monthly_rent: ['dscr', 'str'].includes(program) ? 3400 : null }, admin);
    const target = STAGES.findIndex((s) => s.key === stage);
    for (let s = 1; s <= target; s++) moveStage(id, STAGES[s].key, admin);
    const startDaysAgo = 4 + target * 5 + (i % 4);
    db.prepare('UPDATE loans SET created_at = ?, stage_changed_at = ?, rate = ?, comp_bps = 150, title_partner_id = ? WHERE id = ?').run(ago(startDaysAgo), ago(i % 3 === 0 ? 16 : 2 + (i % 5)), 6.5 + (i % 5) * 0.25, target >= 5 ? t1 : null, id);
    const hist = db.prepare('SELECT id FROM stage_history WHERE loan_id = ? ORDER BY id').all(id);
    hist.forEach((h, k) => db.prepare('UPDATE stage_history SET at = ? WHERE id = ?').run(ago(startDaysAgo - k * (startDaysAgo / Math.max(hist.length, 1)) * 0.8), h.id));
    if (target >= 5) db.prepare('UPDATE loans SET contract_date = ?, closing_date = ?, lock_date = ?, lock_expires = ?, lender = ?, appraisal_due = ? WHERE id = ?')
      .run(inDays(-10), inDays(4 + i * 2), inDays(-8), inDays(i % 2 ? 3 : 22), ['UWM', 'Rocket Pro TPO', 'Kiavi', 'Lima One', 'Angel Oak'][i % 5], inDays(5), id);
    const items = db.prepare('SELECT id FROM items WHERE loan_id = ? ORDER BY sort').all(id);
    const done = Math.min(items.length, Math.round(items.length * (target / 9)));
    items.slice(0, done).forEach((it, k) => db.prepare('UPDATE items SET status = ? WHERE id = ?').run(k % 4 === 0 ? 'received' : 'approved', it.id));
    if (target >= 8) db.prepare("INSERT INTO items (loan_id, kind, name, status, sort) VALUES (?, 'condition', 'Carta de explicación por consulta de crédito reciente', 'needed', 99)").run(id);
  });
  closedPeople.forEach(([f, l, program, amount, realtor, source, monthsAgo], i) => {
    const bid = mkBorrower(f, l, source, realtor);
    const id = createLoan({ borrower_id: bid, program, amount, purchase_price: Math.round(amount / 0.85 / 1000) * 1000, realtor_id: realtor, lo_id: admin, processor_id: proc, source,
      property_address: `${500 + i * 41} Closed Ave`, property_city: cities[i % cities.length], property_state: 'FL' }, admin);
    for (let s = 1; s < STAGES.length; s++) moveStage(id, STAGES[s].key, admin);
    const funded = new Date(); funded.setDate(10 + i); funded.setMonth(funded.getMonth() - monthsAgo);
    const fd = funded > new Date() ? new Date().toISOString().slice(0, 10) : funded.toISOString().slice(0, 10);
    db.prepare('UPDATE loans SET funded_date = ?, closing_date = ?, created_at = ?, comp_bps = 150, rate = 6.875 WHERE id = ?').run(fd, fd, ago((Date.now() - new Date(fd)) / 864e5 + 38), id);
    db.prepare("UPDATE items SET status = 'approved' WHERE loan_id = ?").run(id);
    db.prepare('UPDATE tasks SET done_at = ? WHERE loan_id = ?').run(fd, id);
  });
  // two lost leads for reporting
  for (const [f, l, reason] of [['Mario', 'Fuentes', 'Dejó de responder'], ['Elena', 'Campos', 'No califica (crédito)']]) {
    const id = createLoan({ borrower_id: mkBorrower(f, l, 'Facebook / Instagram Ads', null), program: 'fha', amount: 250000, lo_id: admin, source: 'Facebook / Instagram Ads' }, admin);
    db.prepare("UPDATE loans SET status = 'lost', lost_reason = ? WHERE id = ?").run(reason, id);
  }
  db.prepare("UPDATE tasks SET due_date = date('now') WHERE done_at IS NULL AND due_date > date('now','+30 days') = 0 AND automated = 1 AND id % 3 = 0").run();
})();
console.log('✓ Datos demo creados. Login: demo@tvl.local / DemoTVL2026!');
