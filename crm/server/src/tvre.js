// TVRE (real-estate pipeline; name from Ajustes → Marca): one pipeline for buyers, sellers and investors. The type of client is a field.
// Opportunity data lives in deals.data (JSON); the engine below runs the 9 automations of the TVRE spec.
import { db, getSettings } from './db.js';
import { notifyUser, assignLead } from './pro.js';
import { createLoan, logActivity } from './loans.js';
import { enroll } from './funnels.js';
import { ROUTES, routeOf } from './domain.js';
import { dealEvent, moveDeal, enterDealStage } from './flows.js';
import { brand } from './brand.js';

const O = (...xs) => xs;
export const TVRE_FIELDS = [
  // client and operation
  { key: 'tipo_operacion', label: 'Tipo de operación', group: 'Cliente y operación', type: 'select', options: O('Comprador', 'Vendedor', 'Inversionista', 'Comprador + Vendedor') },
  { key: 'objetivo', label: 'Objetivo', group: 'Cliente y operación', type: 'select', options: O('Vivienda principal', 'Inversión renta largo plazo', 'Renta corto plazo', 'Fix & Flip', 'Nueva construcción') },
  { key: 'primer_comprador', label: 'Primer comprador', group: 'Cliente y operación', type: 'select', options: O('Sí', 'No') },
  { key: 'fuente', label: 'Fuente', group: 'Cliente y operación', type: 'select', options: O('Ads', 'Referido', 'Realtor partner', 'Lead to Loan', 'Orgánico', 'Evento/Masterclass') },
  { key: 'referido_por', label: 'Referido por', group: 'Cliente y operación', type: 'text' },
  // property
  { key: 'tipo_propiedad', label: 'Tipo de propiedad', group: 'Propiedad', type: 'select', options: O('Casa unifamiliar', 'Townhouse', 'Condo', 'Multifamily 2-4', 'Multifamily 5+', 'Terreno') },
  { key: 'zona_interes', label: 'Zona de interés (ciudades / condados)', group: 'Propiedad', type: 'text' },
  { key: 'presupuesto_min', label: 'Presupuesto mínimo', group: 'Propiedad', type: 'money' },
  { key: 'presupuesto_max', label: 'Presupuesto máximo', group: 'Propiedad', type: 'money' },
  { key: 'direccion_propiedad', label: 'Dirección de la propiedad', group: 'Propiedad', type: 'text' },
  { key: 'mls_numero', label: 'MLS #', group: 'Propiedad', type: 'text' },
  { key: 'precio_lista', label: 'Precio de lista', group: 'Propiedad', type: 'money' },
  { key: 'precio_oferta', label: 'Precio de oferta', group: 'Propiedad', type: 'money' },
  { key: 'precio_final', label: 'Precio final', group: 'Propiedad', type: 'money' },
  // financing (bridge with TVL)
  { key: 'financiamiento', label: 'Financiamiento', group: 'Financiamiento', type: 'select', get options() { const b = brand(); return O(b.nonqmOption, b.agencyOption, 'Otro lender', 'Cash'); } },
  { key: 'preaprobacion_estado', label: 'Pre-aprobación', group: 'Financiamiento', type: 'select', options: O('No iniciada', 'En proceso', 'Aprobada', 'Vencida') },
  { key: 'preaprobacion_vence', label: 'Pre-aprobación vence', group: 'Financiamiento', type: 'date' },
  // key dates
  { key: 'fecha_acuerdo', label: 'Fecha del acuerdo', group: 'Fechas clave', type: 'date' },
  { key: 'fecha_vence_acuerdo', label: 'Vence el acuerdo', group: 'Fechas clave', type: 'date' },
  { key: 'fecha_contrato', label: 'Fecha de contrato', group: 'Fechas clave', type: 'date' },
  { key: 'fecha_fin_due_diligence', label: 'Fin de due diligence', group: 'Fechas clave', type: 'date' },
  { key: 'fecha_cierre_estimada', label: 'Cierre estimado', group: 'Fechas clave', type: 'date' },
  { key: 'fecha_cierre_real', label: 'Cierre real', group: 'Fechas clave', type: 'date' },
  // commission
  { key: 'comision_porcentaje', label: 'Comisión (%)', group: 'Comisión', type: 'pct' },
  { key: 'comision_monto', label: 'Comisión ($)', group: 'Comisión', type: 'money', hint: 'Se calcula con el % y el precio final si lo dejas vacío' },
  { key: 'split_broker', label: 'Split del broker (%)', group: 'Comisión', type: 'pct' },
  { key: 'comision_neta', label: 'Comisión neta', group: 'Comisión', type: 'money', readonly: true },
  { key: 'estado_asistente', label: 'Estado en el asistente', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'ruta_asistente', label: 'Ruta', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'prioridad', label: 'Prioridad', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'plazo', label: 'Plazo', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'rango_presupuesto', label: 'Rango de presupuesto', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'tipo_buscado', label: 'Tipo de propiedad que busca', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'habitaciones', label: 'Habitaciones', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'forma_pago', label: 'Forma de pago', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'quiere_financiamiento', label: 'Quiere ayuda con financiamiento', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'tipo_comprador', label: 'Tipo de comprador', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'requisitos', label: 'Requisitos clave', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'estrategia', label: 'Estrategia de inversión', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'experiencia', label: 'Experiencia como inversionista', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'rendimiento', label: 'Rendimiento u objetivo', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'detalle_estrategia', label: 'Detalle de la estrategia', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'tipo_venta', label: 'Propiedad que vende', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'ocupacion', label: 'Ocupación', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'condicion', label: 'Condición', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'precio_esperado', label: 'Precio esperado', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'motivo_venta', label: 'Motivo de la venta', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'agente_actual', label: '¿Tiene agente con acuerdo vigente?', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'operacion_vinculada', label: 'Operación vinculada (compra y venta)', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
  { key: 'fuente_asistente', label: 'Entró por', group: 'Calificación (asistente de WhatsApp)', type: 'text' },
];
export const TVRE_LOST = ['Sin financiamiento', 'Eligió otro agente', 'Precio', 'Cambió de planes', 'Sin respuesta', 'Otro'];
const STAGES = [
  ['nuevo', 'Nuevo Lead RE', '#64748b', 'Primer contacto con {nombre}: ¿comprar, vender o invertir?'],
  ['consulta', 'Consulta Agendada', '#0ea5e9', 'Preparar la consulta de {nombre}: necesidades, zona, presupuesto y financiamiento'],
  ['calificacion', 'Calificación', '#6366f1', 'Comprador: confirmar pre-aprobación o prueba de fondos · Vendedor: preparar el CMA'],
  ['acuerdo', 'Acuerdo Firmado', '#8b5cf6', 'Guardar el acuerdo firmado (Buyer Brokerage o Listing) y anotar sus fechas'],
  ['mercado', 'Activo en Mercado', '#d946ef', 'Comprador: agendar visitas · Vendedor: publicar en MLS y agendar showings'],
  ['oferta', 'Oferta / Negociación', '#f59e0b', 'Registrar precio de oferta y fechas en la ficha'],
  ['contrato', 'Bajo Contrato', '#f97316', 'Anotar fecha de contrato y fin de due diligence; agendar inspección y tasación'],
  ['financiamiento', 'Financiamiento / Clear to Close', '#14b8a6', 'Confirmar Clear to Close y la fecha de cierre con title'],
  ['cerrado', 'Cerrado', '#16a34a', 'Registrar precio final y comisión'],
];
const EARLY = ['nuevo', 'consulta', 'calificacion', 'acuerdo', 'mercado'];
const BUYERS = ['Comprador', 'Inversionista', 'Comprador + Vendedor'];

const today = () => new Date().toISOString().slice(0, 10);
const days = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5);
const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
export const parseData = (d) => { try { return JSON.parse(d.data || '{}') || {}; } catch { return {}; } };

/** Creates the TVRE pipeline once and marks the existing post-closing pipeline as the shared Client Success exit. */
export function seedTvre() {
  db.prepare("UPDATE pipelines SET kind = 'client_success' WHERE kind IS NULL AND name = 'Post-cierre y Refi'").run();
  if (db.prepare("SELECT 1 FROM pipelines WHERE kind = 'tvre'").get() || getSettings().tvre_seeded) return;
  db.transaction(() => {
    const pos = (db.prepare('SELECT MAX(position) m FROM pipelines').get().m ?? -1) + 1;
    const pid = db.prepare("INSERT INTO pipelines (name, color, position, kind) VALUES ('TVRE · Real Estate', '#0f766e', ?, 'tvre')").run(pos).lastInsertRowid;
    STAGES.forEach(([key, name, color, task], i) => {
      const sid = db.prepare('INSERT INTO pipeline_stages (pipeline_id, name, color, position, key) VALUES (?,?,?,?,?)').run(pid, name, color, i, key).lastInsertRowid;
      db.prepare("INSERT INTO deal_automations (stage_id, action, days, title) VALUES (?, 'task', 0, ?)").run(sid, task);
    });
    db.prepare("INSERT INTO settings (key, value) VALUES ('tvre_seeded', '1') ON CONFLICT(key) DO UPDATE SET value = '1'").run();
  })();
}

const tvrePipelines = () => db.prepare("SELECT id FROM pipelines WHERE kind = 'tvre'").all().map((r) => r.id);
export const isTvre = (pipelineId) => !!db.prepare("SELECT 1 FROM pipelines WHERE id = ? AND kind = 'tvre'").get(pipelineId);
const stageByKey = (pid, key) => db.prepare('SELECT * FROM pipeline_stages WHERE pipeline_id = ? AND key = ?').get(pid, key);
const flag = (dealId, kind, ref = '') => db.prepare('INSERT OR IGNORE INTO deal_flags (deal_id, kind, ref) VALUES (?,?,?)').run(dealId, kind, String(ref)).changes > 0;
const admins = () => db.prepare("SELECT id FROM users WHERE active = 1 AND role = 'admin'").all().map((u) => u.id);
function task(deal, title, assignee = deal.owner_id, priority = 'normal') {
  db.prepare("INSERT INTO tasks (deal_id, title, due_date, priority, assigned_to, automated) VALUES (?,?,date('now'),?,?,1)").run(deal.id, title.slice(0, 200), priority, assignee ?? null);
  dealEvent(deal.id, 'auto', `Tarea creada: ${title}`);
}
const saveData = (id, data) => db.prepare("UPDATE deals SET data = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(data), id);
const who = (deal) => db.prepare("SELECT first_name || ' ' || COALESCE(last_name, '') n FROM borrowers WHERE id = ?").get(deal.borrower_id)?.n?.trim() || deal.title;

/** Program and occupancy for the cross-sell loan (Regla Diamond: primary residence → Ruta A, investment → Ruta B). */
function loanShape(d) {
  const o = d.objetivo || '';
  if (o === 'Inversión renta largo plazo') return { program: 'dscr', occupancy: 'investment' };
  if (o === 'Renta corto plazo') return { program: 'str', occupancy: 'investment' };
  if (o === 'Fix & Flip') return { program: 'fixflip', occupancy: 'investment' };
  if (o === 'Nueva construcción') return { program: 'construction', occupancy: d.tipo_operacion === 'Inversionista' ? 'investment' : 'primary' };
  if (d.tipo_operacion === 'Inversionista') return { program: 'dscr', occupancy: 'investment' };
  return { program: d.primer_comprador === 'Sí' ? 'fha' : 'conventional', occupancy: 'primary' };
}

/** Finds the client's open loan or creates a lead for it (shared Lead to Loan entry). */
function loanFor(deal, d, { stage = 'lead', source = 'TVRE · Real Estate' } = {}) {
  if (!deal.borrower_id) return null;
  const open = db.prepare("SELECT id FROM loans WHERE borrower_id = ? AND status IN ('active','on_hold') ORDER BY id DESC").get(deal.borrower_id);
  if (open) return open.id;
  const shape = loanShape(d);
  const lo = assignLead({ program: shape.program }) || admins()[0] || null;
  // created on behalf of the LO (not as a web lead): no automatic "we got your request" sequence for someone already working with us
  const id = createLoan({ borrower_id: deal.borrower_id, ...shape, purpose: 'purchase', lo_id: lo, source, purchase_price: num(d.presupuesto_max) || num(d.precio_oferta) || undefined, stage }, lo);
  db.prepare("UPDATE loans SET funnel = 'tvre' WHERE id = ?").run(id);
  logActivity(id, 'note', `Creado desde TVRE (oportunidad “${deal.title}”)`, { actor: 'TVRE' });
  return id;
}

/** Runs the TVRE automations for one deal or for every TVRE deal. Safe to call often: each step happens once. */
export function runTvre({ dealId = null } = {}) {
  if (!brand().modules.realestate) return 0;
  const pids = tvrePipelines();
  if (!pids.length) return 0;
  const rows = db.prepare(`SELECT d.*, s.key AS stage_key FROM deals d LEFT JOIN pipeline_stages s ON s.id = d.stage_id
    WHERE d.pipeline_id IN (${pids.map(() => '?').join(',')}) AND d.status IN ('open','won') ${dealId ? 'AND d.id = ?' : ''}`).all(...pids, ...(dealId ? [dealId] : []));
  const t = today();
  let n = 0;
  for (const deal of rows) {
    const d = parseData(deal);
    const inDays = (k) => (d[k] ? days(t, d[k]) : null);
    const stageDays = days(deal.stage_changed_at.slice(0, 10), t);
    try {
      // 6) sync with TVL: the linked loan reached Clear to Close → Financiamiento; pre-approved → Aprobada
      if (deal.loan_id && deal.status === 'open') {
        const l = db.prepare('SELECT number, stage, status, stage_changed_at FROM loans WHERE id = ?').get(deal.loan_id);
        if (l) {
          if (!d.vos_id) { d.vos_id = l.number; saveData(deal.id, d); }
          if (l.stage === 'preapproved' && d.preaprobacion_estado !== 'Aprobada' && flag(deal.id, 'preapproved_sync', l.stage_changed_at)) {
            d.preaprobacion_estado = 'Aprobada';
            if (!d.preaprobacion_vence) d.preaprobacion_vence = new Date(new Date(l.stage_changed_at.replace(' ', 'T') + 'Z').getTime() + 90 * 864e5).toISOString().slice(0, 10);
            saveData(deal.id, d); dealEvent(deal.id, 'auto', `Pre-aprobación del préstamo ${l.number}: Aprobada (vence ${d.preaprobacion_vence})`); n++;
          }
          const fin = stageByKey(deal.pipeline_id, 'financiamiento');
          const cur = db.prepare('SELECT position FROM pipeline_stages WHERE id = ?').get(deal.stage_id)?.position ?? 0;
          if (fin && (['ctc', 'closed'].includes(l.stage) || l.status === 'closed') && cur < fin.position) {
            moveDeal(deal.id, fin.id, null, `el préstamo ${l.number} llegó a Clear to Close`); n++;
          }
        }
      }
      // 1) cross-sell: buyer in Calificación without pre-approval → Lead to Loan + Tony
      if (deal.status === 'open' && deal.stage_key === 'calificacion' && BUYERS.includes(d.tipo_operacion) && !['Cash', 'Otro lender'].includes(d.financiamiento)
        && d.preaprobacion_estado !== 'Aprobada' && !deal.loan_id && deal.borrower_id && flag(deal.id, 'crosssell')) {
        const loanId = loanFor(deal, d);
        if (loanId) {
          db.prepare('UPDATE deals SET loan_id = ? WHERE id = ?').run(loanId, deal.id);
          const l = db.prepare('SELECT number, program, occupancy, lo_id FROM loans WHERE id = ?').get(loanId);
          d.vos_id = l.number; if (!d.preaprobacion_estado || d.preaprobacion_estado === 'No iniciada') d.preaprobacion_estado = 'En proceso'; saveData(deal.id, d);
          const route = ROUTES[routeOf(l.program, l.occupancy)];
          dealEvent(deal.id, 'auto', `Cross-sell a ${brand().company}: préstamo ${l.number} (${route})`);
          for (const u of new Set([l.lo_id, ...admins()].filter(Boolean))) notifyUser(u, { title: `🏠→💰 Cross-sell TVRE: ${who(deal)}`, body: `Comprador sin pre-aprobación · ${route}`, url: `/loans/${loanId}` }).catch(() => 0);
          db.prepare("INSERT INTO tasks (loan_id, title, due_date, priority, assigned_to, automated) VALUES (?,?,date('now'),'high',?,1)")
            .run(loanId, `📞 Cross-sell TVRE: llamar a ${who(deal)} para su pre-aprobación (${route})`, l.lo_id);
          db.prepare("INSERT INTO tasks (loan_id, title, due_date, priority, assigned_to, automated) VALUES (?,?,date('now'),'high',?,1)")
            .run(loanId, `⚖️ Entregar la divulgación de Affiliated Business Arrangement (AfBA): ${brand().short} es agente y loan officer en la misma transacción`, l.lo_id);
          n++;
        }
      }
      // 2) Calificación > 7 days without a signed agreement
      if (deal.status === 'open' && deal.stage_key === 'calificacion' && stageDays > 7 && !d.fecha_acuerdo && flag(deal.id, 'acuerdo7', deal.stage_changed_at)) {
        task(deal, `✍️ ${who(deal)}: más de 7 días en Calificación sin acuerdo firmado`); n++;
      }
      // 3) agreement expires in 15 days
      const va = inDays('fecha_vence_acuerdo');
      if (deal.status === 'open' && va != null && va >= 0 && va <= 15 && flag(deal.id, 'acuerdo_vence', d.fecha_vence_acuerdo)) {
        task(deal, `📄 El acuerdo de ${who(deal)} vence el ${d.fecha_vence_acuerdo}: renovar o cerrar`); n++;
      }
      // 4) due diligence: 5, 2 and 1 days before → owner and Tony
      const dd = inDays('fecha_fin_due_diligence');
      if (deal.status === 'open' && dd != null && [5, 2, 1].some((x) => dd <= x && dd >= 0)) {
        const step = [1, 2, 5].find((x) => dd <= x);
        if (flag(deal.id, `dd${step}`, d.fecha_fin_due_diligence)) {
          for (const u of new Set([deal.owner_id, ...admins()].filter(Boolean))) notifyUser(u, { title: `⏳ Due diligence vence en ${dd} día(s): ${who(deal)}`, body: d.direccion_propiedad || deal.title, url: `/pipeline?p=${deal.pipeline_id}&deal=${deal.id}` }).catch(() => 0);
          dealEvent(deal.id, 'auto', `Aviso: due diligence vence en ${dd} día(s)`); n++;
        }
      }
      // 5) pre-approval expires in 10 days → processor / LO of the linked loan, or Tony
      const pv = inDays('preaprobacion_vence');
      if (deal.status === 'open' && pv != null && pv <= 10 && flag(deal.id, 'preap_vence', d.preaprobacion_vence)) {
        const l = deal.loan_id ? db.prepare('SELECT processor_id, lo_id FROM loans WHERE id = ?').get(deal.loan_id) : null;
        const to = l?.processor_id || l?.lo_id || admins()[0] || deal.owner_id;
        task(deal, `📄 La pre-aprobación de ${who(deal)} ${pv < 0 ? 'ya venció' : `vence el ${d.preaprobacion_vence}`}: pedir documentos actualizados`, to, 'high');
        if (pv < 0 && d.preaprobacion_estado === 'Aprobada') { d.preaprobacion_estado = 'Vencida'; saveData(deal.id, d); }
        n++;
      }
      // 9) 14 days without activity in stages 1–5
      if (deal.status === 'open' && EARLY.includes(deal.stage_key)) {
        const last = db.prepare('SELECT MAX(at) at FROM deal_events WHERE deal_id = ? AND user_id IS NOT NULL').get(deal.id)?.at || deal.created_at;
        const ref = [deal.stage_changed_at, last].sort().pop();
        const idle = days(ref.slice(0, 10), t);
        if (idle >= 14 && flag(deal.id, 'idle', `${ref}#${Math.floor(idle / 14)}`)) { task(deal, `👋 ${who(deal)}: ${idle} días sin actividad. Dar seguimiento`); n++; }
      }
      // 7) closing: net commission + Client Success
      if (deal.stage_key === 'cerrado' || deal.status === 'won') n += closeDeal(deal, d);
    } catch (e) { console.error('tvre', deal.id, e); }
  }
  return n;
}

function closeDeal(deal, d) {
  if (!flag(deal.id, 'closed')) return 0;
  const price = num(d.precio_final) ?? num(d.precio_oferta);
  if (num(d.comision_monto) == null && price != null && num(d.comision_porcentaje) != null) d.comision_monto = Math.round(price * num(d.comision_porcentaje)) / 100;
  if (num(d.comision_monto) != null) d.comision_neta = Math.round(num(d.comision_monto) * (1 - (num(d.split_broker) || 0) / 100) * 100) / 100;
  if (!d.fecha_cierre_real) d.fecha_cierre_real = today();
  saveData(deal.id, d);
  if (deal.status !== 'won') db.prepare("UPDATE deals SET status = 'won', updated_at = datetime('now') WHERE id = ?").run(deal.id);
  dealEvent(deal.id, 'status', `🏆 Cerrado${d.comision_neta != null ? ` · comisión neta $${Number(d.comision_neta).toLocaleString('en-US')}` : ''}`);
  // Client Success (shared exit): a financed loan already runs the post-closing plan; otherwise open it in the post-closing pipeline.
  const loanClosed = deal.loan_id && db.prepare("SELECT 1 FROM loans WHERE id = ? AND (status = 'closed' OR stage = 'closed')").get(deal.loan_id);
  if (loanClosed) { dealEvent(deal.id, 'auto', 'Client Success: el préstamo cerrado ya tiene su seguimiento post-cierre'); return 1; }
  const cs = db.prepare("SELECT id FROM pipelines WHERE kind = 'client_success' ORDER BY id LIMIT 1").get();
  const first = cs && db.prepare('SELECT id FROM pipeline_stages WHERE pipeline_id = ? ORDER BY position, id LIMIT 1').get(cs.id);
  if (first && !db.prepare("SELECT 1 FROM deals WHERE pipeline_id = ? AND status = 'open' AND ((borrower_id IS NOT NULL AND borrower_id = ?) OR title = ?)").get(cs.id, deal.borrower_id, deal.title)) {
    const id = db.prepare('INSERT INTO deals (pipeline_id, stage_id, title, borrower_id, partner_id, value, owner_id, notes) VALUES (?,?,?,?,?,?,?,?)')
      .run(cs.id, first.id, deal.title, deal.borrower_id, deal.partner_id, price, deal.owner_id, `Cerrado en TVRE (${d.tipo_operacion || 'operación'})`).lastInsertRowid;
    dealEvent(Number(id), 'created', 'Creada desde TVRE al cerrar');
    enterDealStage(Number(id), first.id, null);
    dealEvent(deal.id, 'auto', 'Client Success: creada la oportunidad post-cierre');
  }
  return 1;
}

/** 8) Lost with “Sin financiamiento” → Loan Recovery (90-day credit plan). */
export function tvreLost(dealId, reason) {
  if (reason !== 'Sin financiamiento') return;
  const deal = db.prepare('SELECT * FROM deals WHERE id = ?').get(dealId);
  if (!deal?.borrower_id) return;
  const loanId = deal.loan_id || loanFor(deal, parseData(deal), { source: 'TVRE · Loan Recovery' });
  if (!loanId) return;
  enroll(loanId, 'credito', { force: true });
  dealEvent(deal.id, 'auto', 'Enviado a Loan Recovery: plan de crédito de 90 días');
}

/** Board metrics for the TVRE view. */
export function tvreSummary(pid) {
  const all = db.prepare('SELECT d.*, s.key AS stage_key, s.name AS stage FROM deals d LEFT JOIN pipeline_stages s ON s.id = d.stage_id WHERE d.pipeline_id = ?').all(pid).map((x) => ({ ...x, d: parseData(x) }));
  const t = today(), month = t.slice(0, 7), year = t.slice(0, 4);
  const open = all.filter((x) => x.status === 'open');
  const won = all.filter((x) => x.status === 'won');
  const count = (xs, f) => xs.reduce((a, x) => { const k = f(x) || 'Sin dato'; a[k] = (a[k] || 0) + 1; return a; }, {});
  const sum = (xs) => Math.round(xs.reduce((a, x) => a + (num(x.d.comision_neta) || 0), 0));
  const closedIn = (p) => won.filter((x) => (x.d.fecha_cierre_real || x.updated_at).startsWith(p));
  const buyersWon = won.filter((x) => BUYERS.includes(x.d.tipo_operacion));
  const financed = buyersWon.filter((x) => (x.d.financiamiento && !['Otro lender', 'Cash'].includes(x.d.financiamiento)) || x.loan_id);
  const bySourceWon = count(won, (x) => x.d.fuente);
  return {
    byType: count(open, (x) => x.d.tipo_operacion),
    month: { closed: closedIn(month).length, net: sum(closedIn(month)) },
    year: { closed: closedIn(year).length, net: sum(closedIn(year)) },
    upcoming: open.filter((x) => x.d.fecha_cierre_estimada && days(t, x.d.fecha_cierre_estimada) >= 0 && days(t, x.d.fecha_cierre_estimada) <= 30)
      .map((x) => ({ id: x.id, title: x.title, date: x.d.fecha_cierre_estimada, stage: x.stage })).sort((a, b) => a.date.localeCompare(b.date)),
    dueDiligence: open.filter((x) => x.d.fecha_fin_due_diligence && days(t, x.d.fecha_fin_due_diligence) >= 0 && days(t, x.d.fecha_fin_due_diligence) <= 7)
      .map((x) => ({ id: x.id, title: x.title, date: x.d.fecha_fin_due_diligence })).sort((a, b) => a.date.localeCompare(b.date)),
    crossSell: { buyers: buyersWon.length, financed: financed.length, pct: buyersWon.length ? Math.round((financed.length / buyersWon.length) * 100) : null },
    sources: Object.entries(bySourceWon).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ source: k, closed: v })),
  };
}

/** Bell items for the owner (and admins): due diligence ≤ 5 days, agreements ≤ 15 days, closings ≤ 3 days. */
export function tvreAlerts(userId, isAdmin) {
  const pids = tvrePipelines();
  if (!pids.length) return [];
  const t = today(), out = [];
  for (const x of db.prepare(`SELECT * FROM deals WHERE status = 'open' AND pipeline_id IN (${pids.map(() => '?').join(',')}) AND (owner_id = ? OR ?)`).all(...pids, userId, isAdmin ? 1 : 0)) {
    const d = parseData(x), url = `/pipeline?p=${x.pipeline_id}&deal=${x.id}`;
    const dd = d.fecha_fin_due_diligence ? days(t, d.fecha_fin_due_diligence) : null;
    if (dd != null && dd >= 0 && dd <= 5) out.push({ level: dd <= 1 ? 'danger' : 'warn', kind: 'tvre', title: `Due diligence ${dd === 0 ? 'vence HOY' : `vence en ${dd} día(s)`}: ${x.title}`, body: d.direccion_propiedad || 'TVRE', url, at: d.fecha_fin_due_diligence });
    const va = d.fecha_vence_acuerdo ? days(t, d.fecha_vence_acuerdo) : null;
    if (va != null && va >= 0 && va <= 15) out.push({ level: 'info', kind: 'tvre', title: `Acuerdo vence en ${va} día(s): ${x.title}`, body: 'Renovar o cerrar', url, at: d.fecha_vence_acuerdo });
    const ce = d.fecha_cierre_estimada ? days(t, d.fecha_cierre_estimada) : null;
    if (ce != null && ce >= 0 && ce <= 3) out.push({ level: 'info', kind: 'tvre', title: `Cierre TVRE ${ce === 0 ? 'HOY' : `en ${ce} día(s)`}: ${x.title}`, body: 'Confirma con title', url, at: d.fecha_cierre_estimada });
  }
  return out;
}

export function startTvreScheduler() {
  seedTvre();
  const tick = () => { try { runTvre(); } catch (e) { console.error('tvre', e); } };
  setTimeout(tick, 25e3).unref();
  setInterval(tick, 10 * 60e3).unref();
}
