// Ten complete example clients for presentations. They use fictional contact data
// (example.com emails and 555-01xx phones), never trigger real messages, and can be removed in one click.
import zlib from 'node:zlib';
import { db, getSettings } from './db.js';
import { createLoan, moveStage, logActivity, automationGuard } from './loans.js';
import { storeFile, deleteFile, token, encryptText, sha256 } from './crypto.js';
import { STAGES, SIGNATURE_TEMPLATES } from './domain.js';
import { loanContext, renderTemplate } from './notify.js';
import { docText } from './doclib.js';

const KEY = 'demo_showcase';
const ago = (days, hour = 10) => {
  const now = Date.now(); const d = new Date(now - days * 864e5); d.setUTCHours(hour + 4, Math.round(days * 37) % 60, 0, 0);
  const t = d.getTime() > now - 6e5 ? new Date(now - Math.max(days * 864e5, 6e5)) : d; // never in the future
  return t.toISOString().replace('T', ' ').slice(0, 19);
};
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

// ---- tiny PDF and PNG generators for sample files / signatures ----
function samplePdf(title, lines) {
  const esc = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\\()]/g, (c) => '\\' + c);
  const text = [`BT /F1 18 Tf 60 740 Td (${esc(title)}) Tj ET`, `BT /F1 10 Tf 60 720 Td (DOCUMENTO DE EJEMPLO - datos ficticios para demostracion) Tj ET`,
    ...lines.map((l, i) => `BT /F1 12 Tf 60 ${690 - i * 20} Td (${esc(l)}) Tj ET`)].join('\n');
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  let out = '%PDF-1.4\n'; const offs = [];
  objs.forEach((o, i) => { offs.push(Buffer.byteLength(out)); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out);
}
function crc32(buf) { let c, crc = 0xffffffff; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }
/** Draws a handwritten-looking signature stroke and returns a PNG data URL. */
function signaturePng(seed) {
  const W = 420, H = 130, px = Buffer.alloc(W * H * 4);
  const dot = (x, y) => { for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const X = Math.round(x + dx), Y = Math.round(y + dy); if (X >= 0 && Y >= 0 && X < W && Y < H) { const i = (Y * W + X) * 4; px[i] = 3; px[i + 1] = 0; px[i + 2] = 46; px[i + 3] = 255; } } };
  let px0 = 30, py0 = 80;
  for (let t = 0; t <= 1; t += 0.0008) {
    const x = 30 + t * 360, y = 72 + Math.sin(t * (14 + seed)) * 26 * (1 - t * 0.5) + Math.cos(t * (5 + seed) * 3) * 10 - (t < 0.12 ? (0.12 - t) * 180 : 0);
    const steps = Math.ceil(Math.hypot(x - px0, y - py0)); for (let s = 0; s <= steps; s++) dot(px0 + ((x - px0) * s) / steps, py0 + ((y - py0) * s) / steps); px0 = x; py0 = y;
  }
  for (let x = 250; x < 400; x++) dot(x, 104 - (x - 250) * 0.06);
  const raw = Buffer.alloc((W * 4 + 1) * H); for (let y = 0; y < H; y++) { raw[y * (W * 4 + 1)] = 0; px.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  return 'data:image/png;base64,' + png.toString('base64');
}

// ---- the ten examples ----
const EXAMPLES = [
  { first: 'Daniela', last: 'Pérez', phone: '(407) 555-0101', program: 'fha', stage: 'lead', price: 315000, down: 3.5, score: 655, income: 5200, city: 'Kissimmee', state: 'FL', source: 'Redes sociales (mensaje directo)', daysAgo: 0.3,
    social: { platform: 'instagram', psid: 'demo-ig-1', username: 'dani.perez.fl' },
    chat: [['in', 'instagram', 0.2, 'Hola! vi tu video de FHA 🙌 ¿con 650 de crédito puedo comprar casa?'], ['out', 'instagram', 0.15, '¡Hola Daniela! Sí, con FHA se puede desde 580. ¿Cuánto ganas al mes más o menos y en qué área buscas?'], ['in', 'instagram', 0.05, 'Unos 5,200 al mes, buscando en Kissimmee. Tengo como 12 mil ahorrados']],
    unread: 1, note: 'Escribió por Instagram después del reel de FHA. Primeriza, crédito ~650.' },
  { first: 'Jorge', last: 'Ramírez', phone: '(813) 555-0102', email: 'jorge.ramirez@example.com', program: 'conventional', stage: 'contacted', price: 380000, down: 5, score: 712, income: 7800, city: 'Tampa', state: 'FL', source: 'Facebook / Instagram Ads', daysAgo: 2,
    leadAd: 'Campaña: Compra tu casa 2027 · Anuncio: Primer hogar con 3% down\n¿Cuándo quieres comprar?: 1–3 meses\n¿Tienes Realtor?: No',
    chat: [['out', 'email', 1.8, '¡Hola Jorge! 👋 Soy Tony Valdes. Recibí tu información sobre Convencional. ¿Tienes 10 minutos hoy para una llamada rápida?'], ['in', 'email', 1.5, 'Hola Tony, sí, después de las 5 pm me puedes llamar.']],
    calls: [[1.2, 'Llamada de 18 min. Primer hogar, trabaja en Amazon (W-2, 4 años). Quiere 3 habitaciones en Brandon. Le explico 5% down vs FHA.']] },
  { first: 'María', last: 'Rodríguez', co: ['Juan', 'Rodríguez'], phone: '(305) 555-0103', email: 'maria.rodriguez@example.com', program: 'fha', stage: 'prequal', price: 345000, down: 3.5, score: 668, income: 8900, city: 'Hialeah', state: 'FL', source: 'Referido de cliente', daysAgo: 6,
    received: 3, chat: [['out', 'portal', 4, 'Hola María y Juan 👋 Ya pueden subir sus documentos aquí en el portal. Empiecen por los IDs y los paystubs.'], ['in', 'portal', 3.2, '¡Gracias Tony! Ya subimos los IDs. Juan cobra por cheque, ¿sirven igual sus paystubs?'], ['out', 'portal', 3.1, 'Sí, perfecto. Que sean los últimos 30 días y que se vea el YTD. 👍']],
    note: 'Pareja, ambos aplican. Juan es W-2 en construcción, María recepcionista.' },
  { first: 'Luis', last: 'Herrera', phone: '(904) 555-0104', email: 'luis.herrera@example.com', program: 'va', stage: 'preapproved', price: 410000, down: 0, score: 731, income: 9400, city: 'Jacksonville', state: 'FL', source: 'Realtor', realtor: 0, daysAgo: 12,
    received: 6, signed: ['credit', 'esign'], letter: true,
    chat: [['out', 'whatsapp', 2, '¡Felicidades Luis! 🎉 Ya estás PRE-APROBADO por hasta $410,000 con VA, 0% down. Le envié la carta a Mariela.'], ['in', 'whatsapp', 1.9, '¡Excelente noticia! Gracias por la rapidez 🇺🇸🏡']],
    note: 'Veterano Army, COE recibido. Sin funding fee por discapacidad 30%.' },
  { first: 'Carolina', last: 'Méndez', phone: '(689) 555-0105', email: 'carolina.mendez@example.com', program: 'conventional', stage: 'contract', price: 365000, down: 5, score: 702, income: 7100, city: 'Orlando', state: 'FL', source: 'Realtor', realtor: 1, daysAgo: 20, closeIn: 27, lender: 'UWM',
    received: 7, extraKeys: ['gift_letter', 'gift_donor_bank', 'gift_transfer'], signed: ['credit'],
    chat: [['in', 'whatsapp', 1.1, 'Tony, mi mamá me va a regalar 10 mil para el down. ¿Qué necesitas?'], ['out', 'whatsapp', 1.0, 'Hola Carolina, ¡qué bueno! Necesitamos:\n• Carta de regalo firmada por tu mamá\n• Su estado bancario mostrando el dinero\n• Comprobante de la transferencia\n\nYa te los agregué en tu portal.'], ['in', 'whatsapp', 0.4, 'Perfecto, este fin de semana lo hacemos 🙏']],
    unread: 1, note: 'Contrato firmado. Inspección OK. Regalo de la mamá por $10,000.' },
  { first: 'Roberto', last: 'Castillo', phone: '(214) 555-0106', email: 'roberto.castillo@example.com', program: 'bankstatement', stage: 'processing', price: 520000, down: 10, score: 724, income: 16500, city: 'Dallas', state: 'TX', source: 'Investy360', realtor: 1, daysAgo: 28, closeIn: 19, lender: 'Angel Oak',
    received: 5, extraKeys: ['cpa_letter'], rejected: 'Estados bancarios 12–24 meses',
    chat: [['out', 'sms', 2.2, 'Hola Roberto, el estado de cuenta de marzo salió incompleto (faltan las páginas 3 y 4). ¿Me lo puedes volver a subir completo?'], ['in', 'sms', 2.0, 'Listo, lo subo hoy en la noche']],
    note: 'Dueño de empresa de remodelación (LLC 6 años). Califica con 24 meses de estados de negocio.' },
  { first: 'Andrés', last: 'Molina', entity: 'Inversiones Caribe LLC', phone: '(407) 555-0107', email: 'andres.molina@example.com', program: 'dscr', stage: 'underwriting', occupancy: 'investment', price: 335000, down: 25, score: 745, rent: 2850, city: 'Orlando', state: 'FL', source: 'Redes sociales (mensaje directo)', daysAgo: 35, closeIn: 12, lender: 'Kiavi',
    received: 9, social: { platform: 'messenger', psid: 'demo-fb-1' },
    chat: [['in', 'messenger', 5, 'Tony, ¿ya salió el avalúo de la casa de Pine Hills?'], ['out', 'messenger', 4.9, 'Sí Andrés: avalúo en $340,000 ✅ y el rent schedule en $2,850. DSCR 1.18, estamos bien. Ya está en underwriting.'], ['in', 'messenger', 4.8, '🔥🔥 vamos!']],
    note: 'Inversionista con 3 propiedades. Compra con LLC, renta largo plazo.' },
  { first: 'Patricia', last: 'Gómez', phone: '(713) 555-0108', email: 'patricia.gomez@example.com', program: 'itin', stage: 'conditional', price: 289000, down: 15, score: 690, income: 6300, city: 'Houston', state: 'TX', source: 'WhatsApp', realtor: 0, daysAgo: 42, closeIn: 9, lender: 'Lima One',
    received: 9, conditions: ['Carta de explicación por depósito de $4,500 del 12 de octubre', 'Estado bancario de noviembre (todas las páginas)'],
    chat: [['out', 'email', 1.3, 'Hola Patricia, ¡buenas noticias! Tenemos aprobación condicional. Solo faltan 2 cosas que te dejé en el portal.'], ['in', 'email', 0.3, 'Hola Tony, el depósito fue de la venta de mi carro. ¿Te mando la factura de venta?']],
    unread: 1, note: 'ITIN, trabaja por su cuenta limpiando casas. 2 años de impuestos con ITIN.' },
  { first: 'Ernesto', last: 'Torres', co: ['Gloria', 'Torres'], phone: '(954) 555-0109', email: 'ernesto.torres@example.com', program: 'refi', stage: 'ctc', purpose: 'refi', price: 480000, loan: 312000, score: 758, income: 11200, city: 'Pembroke Pines', state: 'FL', source: 'Referido de cliente', daysAgo: 30, closeIn: 3, lender: 'Rocket Pro TPO',
    received: 10, signed: ['credit', 'thirdparty'],
    chat: [['out', 'whatsapp', 0.5, '¡Ernesto y Gloria, tenemos CLEAR TO CLOSE! ✅ Firma el jueves a las 10 am con Sunshine Title. Lleven sus IDs. Antes de cualquier wire, confirmen por teléfono con el title.'], ['in', 'whatsapp', 0.45, '¡Gracias Tony! Ahí estaremos 🙏']],
    note: 'Cash-out de $60,000 para pagar tarjetas y remodelar la cocina. Baja su pago total $640/mes.' },
  { first: 'Miguel Ángel', last: 'Ruiz', entity: 'MR Flips LLC', phone: '(321) 555-0110', email: 'miguel.ruiz@example.com', program: 'fixflip', stage: 'closed', occupancy: 'investment', price: 210000, down: 10, score: 702, arv: 325000, rehab: 45000, city: 'Kissimmee', state: 'FL', source: 'Investy360', realtor: 1, daysAgo: 62, fundedAgo: 18, lender: 'Kiavi',
    received: 11, signed: ['credit'],
    chat: [['out', 'email', 17, '¡Felicidades Miguel por el cierre! 🏡 ¿Me regalas 1 minuto para dejar una reseña en Google? Y si tienes otro flip en mente, aquí estoy.'], ['in', 'email', 16, '¡Hecho! Ya te dejé 5 estrellas. Tengo otra casa en la mira en St. Cloud, te escribo la otra semana.']],
    note: 'Tercer flip con nosotros. Rehab de $45k, ARV $325k.' },
];

export function demoLoaded() {
  try { return JSON.parse(getSettings()[KEY] || 'null'); } catch { return null; }
}

/** Creates the ten examples. The logged-in user becomes their Loan Officer. */
export function loadDemo(userId) {
  if (demoLoaded()) throw new Error('Los ejemplos ya están cargados. Bórralos primero si quieres volver a crearlos.');
  const lo = db.prepare('SELECT id, name FROM users WHERE id = ?').get(userId);
  const proc = db.prepare("SELECT id FROM users WHERE active = 1 AND role = 'processor' ORDER BY id LIMIT 1").get()?.id ?? userId;
  const made = { borrowers: [], partners: [], loans: [], files: [] };
  const started = db.prepare("SELECT datetime('now', '-5 seconds') t").get().t;
  const P = db.prepare('INSERT INTO partners (type, name, company, email, phone, notes, portal_token) VALUES (?,?,?,?,?,?,?)');
  const partner = (...a) => { const id = Number(P.run(...a, 'Ejemplo de demostración', token(18)).lastInsertRowid); made.partners.push(id); return id; };
  automationGuard.muted = true;
  try {
    db.transaction(() => {
      const realtors = [partner('realtor', 'Mariela Santos', 'Keller Williams', 'mariela.santos@example.com', '(407) 555-0150'), partner('realtor', 'Ricardo Fuentes', 'eXp Realty', 'ricardo.fuentes@example.com', '(689) 555-0151')];
      const title = partner('title', 'Sunshine Title & Escrow', 'Sunshine Title & Escrow', 'closings@example.com', '(407) 555-0152');
      partner('insurance', 'Seguros Valencia', 'Valencia Insurance Group', 'seguros@example.com', '(407) 555-0153');

      EXAMPLES.forEach((x, i) => {
        const B = db.prepare('INSERT INTO borrowers (first_name, last_name, email, phone, language, entity_name, city, state, source, referred_by_partner_id, owner_id, notes, tags, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
        const bid = Number(B.run(x.first, x.last, x.email || null, x.phone, 'es', x.entity || null, x.city, x.state, x.source, x.realtor != null ? realtors[x.realtor] : null, userId, x.note || null, 'ejemplo', ago(x.daysAgo)).lastInsertRowid);
        made.borrowers.push(bid);
        let cob = null;
        if (x.co) { cob = Number(B.run(x.co[0], x.co[1], null, null, 'es', null, x.city, x.state, x.source, null, userId, null, 'ejemplo', ago(x.daysAgo)).lastInsertRowid); made.borrowers.push(cob); }
        const amount = x.loan ?? Math.round(x.price * (1 - x.down / 100));
        const id = createLoan({ borrower_id: bid, co_borrower_id: cob, program: x.program, purpose: x.purpose || 'purchase', occupancy: x.occupancy || 'primary', amount,
          purchase_price: x.purpose === 'refi' ? null : x.price, down_payment: x.purpose === 'refi' ? null : Math.round(x.price * x.down / 100), credit_score: x.score, monthly_income: x.income ?? null,
          monthly_rent: x.rent ?? null, arv: x.arv ?? null, rehab_budget: x.rehab ?? null, realtor_id: x.realtor != null ? realtors[x.realtor] : null, lo_id: userId, processor_id: proc,
          property_address: x.stage === 'lead' || x.stage === 'contacted' || x.stage === 'prequal' || x.stage === 'preapproved' ? null : `${1200 + i * 113} ${['Palm Bay Dr', 'Oak Hollow Ln', 'Pine Hills Rd', 'Magnolia Ct', 'Sunset Blvd', 'Cypress Way'][i % 6]}`,
          property_city: x.city, property_state: x.state, source: x.source }, userId);
        made.loans.push(id);
        const target = STAGES.findIndex((s) => s.key === x.stage);
        let lastTask = 0;
        for (let s = 1; s <= target; s++) { if (s === target) lastTask = db.prepare('SELECT COALESCE(MAX(id),0) m FROM tasks').get().m; moveStage(id, STAGES[s].key, userId); }
        // earlier-stage tasks were already done; only the current stage's tasks stay open
        if (target > 0) db.prepare('UPDATE tasks SET done_at = ? WHERE loan_id = ? AND id <= ? AND done_at IS NULL').run(ago(Math.max(1, x.daysAgo * 0.4), 15), id, lastTask);
        // timeline
        const hist = db.prepare('SELECT id FROM stage_history WHERE loan_id = ? ORDER BY id').all(id);
        const when = hist.map((h, k) => ago(x.daysAgo - (k * x.daysAgo) / Math.max(hist.length, 1) * 0.9));
        hist.forEach((h, k) => db.prepare('UPDATE stage_history SET at = ? WHERE id = ?').run(when[k], h.id));
        db.prepare("UPDATE activities SET created_at = ? WHERE loan_id = ? AND type = 'system'").run(ago(x.daysAgo), id);
        // each stage-change entry gets the date of the stage it records (history row 0 is the creation)
        db.prepare("SELECT id FROM activities WHERE loan_id = ? AND type = 'stage' ORDER BY id").all(id)
          .forEach((a, k) => db.prepare('UPDATE activities SET created_at = ? WHERE id = ?').run(when[Math.min(k + 1, when.length - 1)] || ago(x.daysAgo), a.id));
        db.prepare("UPDATE activities SET created_at = ? WHERE loan_id = ? AND type = 'sequence'").run(when[when.length - 1] || ago(x.daysAgo), id);
        db.prepare('UPDATE loans SET created_at = ?, stage_changed_at = ?, last_activity_at = ?, rate = ?, comp_bps = ?, lender = ?, title_partner_id = ? WHERE id = ?')
          .run(ago(x.daysAgo), ago(Math.min(x.daysAgo, 2 + (i % 4))), ago(0.2 * (i % 5)), [6.5, 6.75, 6.875, 6.25, 6.99, 7.5, 7.625, 7.875, 6.625, 9.99][i], 150, x.lender || null, target >= 5 ? title : null, id);
        if (x.closeIn != null) db.prepare('UPDATE loans SET contract_date = ?, closing_date = ?, lock_date = ?, lock_expires = ?, appraisal_due = ? WHERE id = ?')
          .run(day(-12), day(x.closeIn), day(-10), day(x.closeIn + 8), day(Math.min(5, x.closeIn)), id);
        if (x.stage === 'closed') db.prepare("UPDATE loans SET contract_date = ?, closing_date = ?, funded_date = ?, status = 'closed' WHERE id = ?").run(day(-x.fundedAgo - 30), day(-x.fundedAgo), day(-x.fundedAgo), id);

        // documents: extra requested docs, received/approved files, rejected and conditions
        if (x.extraKeys) { const ins = db.prepare("INSERT INTO items (loan_id, kind, name, description, status, sort) VALUES (?, 'doc', ?, ?, 'needed', ?)"); x.extraKeys.forEach((k, j) => { const d = docText(k); ins.run(id, d.name, d.description, 50 + j); }); }
        const items = db.prepare("SELECT id, name FROM items WHERE loan_id = ? AND kind = 'doc' ORDER BY sort, id").all(id);
        const n = x.stage === 'closed' ? items.length : Math.min(items.length, x.received || 0);
        items.slice(0, n).forEach((it, k) => {
          const status = x.stage === 'closed' || k < n - 2 ? 'approved' : 'received';
          db.prepare('UPDATE items SET status = ? WHERE id = ?').run(status, it.id);
          const pdf = samplePdf(it.name, [`Cliente: ${x.first} ${x.last}`, `Prestamo: ejemplo #${i + 1}`, 'Archivo de muestra para demostrar el portal y la carpeta cifrada.']);
          const key = storeFile(pdf); made.files.push(key);
          db.prepare("INSERT INTO files (loan_id, item_id, name, mime, size, storage_key, uploaded_by, uploader_name, created_at) VALUES (?,?,?,?,?,?,'borrower',?,?)")
            .run(id, it.id, `${it.name.replace(/[^\w\sáéíóúñ()-]/gi, '').slice(0, 50)}.pdf`, 'application/pdf', pdf.length, key, `${x.first} ${x.last}`, ago(Math.max(0, x.daysAgo - 2 - k * 0.5)));
        });
        if (x.rejected) db.prepare("UPDATE items SET status = 'rejected' WHERE loan_id = ? AND name LIKE ?").run(id, x.rejected.slice(0, 20) + '%');
        (x.conditions || []).forEach((c, j) => db.prepare("INSERT INTO items (loan_id, kind, name, status, sort) VALUES (?, 'condition', ?, 'needed', ?)").run(id, c, 90 + j));

        // conversation
        for (const [dir, ch, d, body] of x.chat || []) {
          const at = ago(d, 15);
          db.prepare(`INSERT INTO messages (loan_id, channel, recipient, subject, body, status, user_id, direction, read_at, sender, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
            .run(id, ch, dir === 'out' ? (ch === 'email' ? x.email : ch === 'portal' ? 'portal' : x.phone) : 'equipo', ch === 'email' && dir === 'out' ? `Tu préstamo · ${x.first}` : null, body,
              dir === 'out' ? 'sent' : 'received', dir === 'out' ? userId : null, dir, at, dir === 'in' ? (x.social ? `${x.social.platform}:${x.social.psid}` : ch === 'email' ? x.email : x.phone) : null, at);
        }
        if (x.unread) db.prepare("UPDATE messages SET read_at = NULL WHERE id IN (SELECT id FROM messages WHERE loan_id = ? AND direction = 'in' ORDER BY id DESC LIMIT ?)").run(id, x.unread);
        if (x.social) db.prepare("INSERT INTO social_contacts (platform, psid, name, username, borrower_id, loan_id, last_in_at) VALUES (?,?,?,?,?,?,datetime('now','-2 hours'))").run(x.social.platform, x.social.psid, `${x.first} ${x.last}`, x.social.username || null, bid, id);

        // signatures
        for (const [j, key] of (x.signed || []).entries()) {
          const ctx = loanContext(id); const t = SIGNATURE_TEMPLATES.find((s) => s.key === key);
          const body = renderTemplate(t.body, ctx);
          db.prepare(`INSERT INTO signatures (loan_id, title, body, doc_hash, status, signer_name, signature, signed_at, ip, user_agent, created_by, created_at) VALUES (?,?,?,?, 'signed', ?,?,?,?,?,?,?)`)
            .run(id, t.title, body, sha256(t.title + '\n' + body), `${x.first} ${x.last}`, encryptText(signaturePng(i + j)), ago(x.daysAgo - 2 - j), '73.42.18.' + (20 + i), 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Mobile/15E148 Safari/604.1', userId, ago(x.daysAgo - 1));
        }
        if (x.stage === 'preapproved' || x.stage === 'prequal') {
          const t = SIGNATURE_TEMPLATES[0]; const body = renderTemplate(t.body, loanContext(id));
          if (!(x.signed || []).includes(t.key)) db.prepare("INSERT INTO signatures (loan_id, title, body, doc_hash, status, created_by) VALUES (?,?,?,?, 'pending', ?)").run(id, t.title, body, sha256(t.title + '\n' + body), userId);
        }

        // activities
        if (x.leadAd) logActivity(id, 'portal', `Nuevo lead de anuncio de Facebook/Instagram\n${x.leadAd}`, { actor: 'Lead Ads' });
        if (x.note) logActivity(id, 'note', x.note, { userId });
        for (const [d, text] of x.calls || []) logActivity(id, 'call', text, { userId });
        if (x.letter) logActivity(id, 'note', 'Carta de pre-aprobación generada e impresa (ES) por $410,000', { userId });
        db.prepare("UPDATE activities SET created_at = ? WHERE loan_id = ? AND type IN ('note','call','portal') AND created_at >= ?").run(ago(Math.max(0.1, x.daysAgo * (1 - 0.9 * (target) / (target + 1)) - 0.5), 11), id, started);
        if (x.stage === 'closed') db.prepare("UPDATE tasks SET done_at = ? WHERE loan_id = ? AND done_at IS NULL AND title NOT LIKE '%6 meses%'").run(ago(x.fundedAgo - 2), id);
      });
    })();
  } finally { automationGuard.muted = false; }
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(KEY, JSON.stringify({ ...made, at: new Date().toISOString(), by: lo?.name }));
  return { loans: made.loans.length, partners: made.partners.length };
}

/** Removes everything the examples created (clients, loans, files, messages, partners). */
export function removeDemo() {
  const d = demoLoaded();
  if (!d) return { removed: 0 };
  db.transaction(() => {
    for (const id of d.loans) {
      db.prepare('DELETE FROM social_contacts WHERE loan_id = ?').run(id);
      db.prepare('DELETE FROM messages WHERE loan_id = ?').run(id);
      db.prepare('DELETE FROM signatures WHERE loan_id = ?').run(id);
      db.prepare('DELETE FROM reminder_log WHERE loan_id = ?').run(id);
      for (const f of db.prepare('SELECT storage_key FROM files WHERE loan_id = ?').all(id)) deleteFile(f.storage_key);
      db.prepare('DELETE FROM loans WHERE id = ?').run(id);
    }
    for (const id of d.borrowers) db.prepare('DELETE FROM borrowers WHERE id = ?').run(id);
    for (const id of d.partners) db.prepare('DELETE FROM partners WHERE id = ?').run(id);
    for (const k of d.files || []) deleteFile(k);
    db.prepare('DELETE FROM settings WHERE key = ?').run(KEY);
  })();
  return { removed: d.loans.length };
}
