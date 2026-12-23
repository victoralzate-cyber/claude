// Business configuration: stages, programs, checklists, default automations and templates.
// The web app reads all of this from GET /api/meta, so editing it here updates the whole app.

export const STAGES = [
  { key: 'lead', name: 'Nuevo lead', en: 'New lead', portal: 0 },
  { key: 'contacted', name: 'Contactado', en: 'Contacted', portal: 0 },
  { key: 'prequal', name: 'Pre-calificación', en: 'Pre-qualification', portal: 1 },
  { key: 'application', name: 'Aplicación', en: 'Application', portal: 1 },
  { key: 'preapproved', name: 'Pre-aprobado', en: 'Pre-approved', portal: 2 },
  { key: 'contract', name: 'Bajo contrato', en: 'Under contract', portal: 3 },
  { key: 'processing', name: 'Processing', en: 'Processing', portal: 4 },
  { key: 'underwriting', name: 'Underwriting', en: 'Underwriting', portal: 5 },
  { key: 'conditional', name: 'Aprobación condicional', en: 'Conditional approval', portal: 5 },
  { key: 'ctc', name: 'Clear to Close', en: 'Clear to close', portal: 6 },
  { key: 'closed', name: 'Cerrado / Fondeado', en: 'Closed / Funded', portal: 7 },
];

// The mortgage pipeline can be customized (rename, hide, reorder, add own stages) from
// Pipelines → Crear y configurar. The 11 base stages are never deleted: other parts of the
// app (portal, TRID, reports, messages) rely on their keys. STAGES is rebuilt IN PLACE so every
// module that imported it sees the change without restarting.
export const BASE_STAGES = STAGES.map((s) => ({ ...s, base: true }));
export function applyStageConfig(raw) {
  let cfg = [];
  try { cfg = Array.isArray(raw) ? raw : JSON.parse(raw || '[]'); } catch { cfg = []; }
  const byKey = Object.fromEntries(BASE_STAGES.map((b) => [b.key, b]));
  const out = []; const seen = new Set();
  for (const c of cfg) {
    if (!c || typeof c.key !== 'string' || seen.has(c.key)) continue;
    const base = byKey[c.key];
    if (!base && !/^c_[a-z0-9]{4,16}$/.test(c.key)) continue;
    const name = String(c.name || '').trim().slice(0, 40) || base?.name;
    if (!name) continue;
    seen.add(c.key);
    out.push(base ? { ...base, name, hidden: !!c.hidden && !['lead', 'closed'].includes(c.key) } : { key: c.key, name, en: name, portal: 0, base: false, hidden: !!c.hidden });
  }
  for (const b of BASE_STAGES) if (!seen.has(b.key)) out.splice(b.key === 'lead' ? 0 : out.length, 0, { ...b });
  // "Nuevo lead" always first, "Cerrado" always last
  const lead = out.splice(out.findIndex((x) => x.key === 'lead'), 1)[0];
  const closed = out.splice(out.findIndex((x) => x.key === 'closed'), 1)[0];
  const final = [lead, ...out, closed];
  // own stages show the borrower the same portal step as the stage before them
  for (let i = 1; i < final.length; i++) if (!final[i].base) final[i].portal = final[i - 1].portal;
  STAGES.splice(0, STAGES.length, ...final);
  return STAGES;
}
// Milestones the borrower sees in their portal
export const MILESTONES = [
  { es: 'Inicio', en: 'Started' },
  { es: 'Revisión de perfil', en: 'Profile review' },
  { es: 'Pre-aprobado', en: 'Pre-approved' },
  { es: 'Propiedad bajo contrato', en: 'Under contract' },
  { es: 'Procesando', en: 'Processing' },
  { es: 'Underwriting', en: 'Underwriting' },
  { es: 'Listo para cerrar', en: 'Clear to close' },
  { es: '¡Cerrado!', en: 'Closed!' },
];

import { checklistKeys, docText } from './doclib.js';
import { brand } from './brand.js';

// Each program's checklist comes from the document library (src/doclib.js).
const P = (name, group) => ({ name, group });
export const PROGRAMS = {
  conventional: P('Convencional', 'Residencial'),
  fha: P('FHA', 'Residencial'),
  va: P('VA', 'Residencial'),
  usda: P('USDA', 'Residencial'),
  refi: P('Refinanciamiento / Cash-out', 'Residencial'),
  heloc: P('HELOC / Home equity', 'Residencial'),
  bankstatement: P('Self-employed · Bank Statement', 'Non-QM'),
  p1099: P('1099 Income', 'Non-QM'),
  itin: P('ITIN', 'Non-QM'),
  dscr: P('DSCR · Renta largo plazo', 'Inversión'),
  str: P('DSCR · Short Term Rental', 'Inversión'),
  fixflip: P('Fix & Flip', 'Inversión'),
  construction: P('Nueva construcción', 'Inversión'),
  multifamily: P('Multifamily (5+)', 'Inversión'),
  commercial: P('Comercial / Mixed-use', 'Inversión'),
  bridge: P('Bridge', 'Inversión'),
  foreign_national: P('Foreign National (extranjero)', 'Inversión'),
};
for (const k of Object.keys(PROGRAMS)) PROGRAMS[k].docs = checklistKeys(k).map((d) => docText(d).name);

// Regla Diamond: primary residence → Ruta A (partner lender, agency); any investment / rental → Ruta B (own Non-QM brand). Names come from Ajustes → Marca.
export const ROUTES = { get A() { return brand().routeA; }, get B() { return brand().routeB; } };
export const routeOf = (program, occupancy) => (occupancy === 'investment' || PROGRAMS[program]?.group === 'Inversión' ? 'B' : 'A');
export const CLIENT_TYPES = {
  A: 'TYPE-A · Primer comprador residencial', B: 'TYPE-B · Dueño: refi / HELOC', C: 'TYPE-C · Inversionista doméstico', D: 'TYPE-D · Inversionista extranjero (FN)',
  E: 'TYPE-E · Dueño de negocio residencial', F: 'TYPE-F · Partner / referido', G: 'TYPE-G · En riesgo / escalación', H: 'TYPE-H · Builder / desarrollador',
};
export const ESCALATION = { green: 'Verde', yellow: 'Amarillo', red: 'Rojo' };
/** Suggested client type from the loan, when nobody picked one. */
export function suggestType(l) {
  if (l.program === 'foreign_national') return 'D';
  if (l.program === 'construction' && l.occupancy === 'investment') return 'H';
  if (routeOf(l.program, l.occupancy) === 'B') return 'C';
  if (l.program === 'refi' || l.program === 'heloc' || l.purpose === 'refi') return 'B';
  if (['bankstatement', 'p1099'].includes(l.program)) return 'E';
  return 'A';
}
export const LENDER_CATEGORIES = { nonqm: 'Non-QM DSCR', hard: 'Hard Money (Fix & Flip, construcción, bridge, multifamily)', private: 'Private Money', commercial: 'Commercial', get agency() { return brand().agencyLabel; } };
export const LEAD_SOURCES = ['Facebook / Instagram Ads', 'Google', 'TikTok / YouTube', 'Referido de cliente', 'Realtor', 'Investy360', 'Web / Formulario', 'WhatsApp', 'Redes sociales (mensaje directo)', 'Evento / Seminario', 'Radio / TV', 'Otro'];
export const PARTNER_TYPES = { realtor: 'Realtor', title: 'Title / Escrow', insurance: 'Seguros', cpa: 'CPA / Contador', builder: 'Builder / Contratista', appraiser: 'Appraiser', other: 'Otro' };
export const ROLES = { admin: 'Administrador', lo: 'Loan Officer', processor: 'Processor', assistant: 'Asistente' }; // The website is managed from its own panel (/web/panel) with separate users.
export const LOST_REASONS = ['No califica (crédito)', 'No califica (ingresos)', 'Se fue con otro lender', 'Dejó de responder', 'Decidió esperar', 'No encontró propiedad', 'Otro'];

// Stage update pack: a short message to the client (and the Realtor) at each main stage, so nobody has to ask
// "¿cómo va mi préstamo?". No rates, payments or approval promises (Reg Z / UDAAP). Installed from Ajustes → Automatizaciones.
export const STAGE_PACK_TEMPLATES = [
  { key: 'st_application', name: 'Etapa: aplicación recibida', channel: 'any', subject: 'Recibimos tu aplicación, {nombre}',
    body: '¡Hola {nombre}! Recibimos tu aplicación ✅. Ahora revisamos tu información y te digo qué sigue. Lo que falta por subir:\n{documentos_pendientes}\n\nTu portal seguro: {portal}\n— {lo_nombre}' },
  { key: 'st_contract', name: 'Etapa: bajo contrato (cliente)', channel: 'any', subject: '🎉 ¡Felicidades por tu contrato, {nombre}!',
    body: '¡Felicidades, {nombre}! 🎉 Ya estás bajo contrato en {direccion}. Próximos pasos: abrimos tu expediente, ordenamos el avalúo y el título, y te pido los documentos que falten. Fecha estimada de cierre: {fecha_cierre}.\n\nTu portal: {portal}\n— {lo_nombre}' },
  { key: 'st_processing', name: 'Etapa: en proceso (cliente)', channel: 'any', subject: 'Tu préstamo está en proceso',
    body: 'Hola {nombre}, tu préstamo ya está en proceso 📂. Estamos preparando el expediente para underwriting. Si te pedimos algo, súbelo a tu portal lo antes posible para no retrasar el cierre: {portal}\n— {lo_nombre}' },
  { key: 'st_conditional', name: 'Etapa: aprobación condicional (cliente)', channel: 'any', subject: 'Aprobación condicional: faltan unos detalles',
    body: '¡Buenas noticias, {nombre}! 👏 Tu préstamo tiene aprobación condicional. Faltan estos puntos para el Clear to Close:\n{documentos_pendientes}\n\nSúbelos aquí: {portal}\n— {lo_nombre}' },
  { key: 'st_closed_realtor', name: 'Etapa: cerrado (Realtor)', channel: 'any', subject: '🏡 Cerramos: {nombre_completo}',
    body: '¡Cerramos el préstamo de {nombre_completo} ({direccion})! 🏡 Gracias por el trabajo en equipo, {realtor}. Para tu próximo cliente, aquí estoy. — {lo_nombre} · {lo_telefono}' },
];
export const STAGE_PACK = [
  { stage: 'application', template: 'st_application', to: 'borrower' },
  { stage: 'preapproved', template: 'preapproved', to: 'borrower' },
  { stage: 'contract', template: 'st_contract', to: 'borrower' },
  { stage: 'contract', template: 'milestone', to: 'realtor' },
  { stage: 'processing', template: 'st_processing', to: 'borrower' },
  { stage: 'underwriting', template: 'milestone', to: 'both' },
  { stage: 'conditional', template: 'st_conditional', to: 'borrower' },
  { stage: 'conditional', template: 'milestone', to: 'realtor' },
  { stage: 'ctc', template: 'ctc', to: 'both' },
  { stage: 'closed', template: 'closed', to: 'borrower' },
  { stage: 'closed', template: 'st_closed_realtor', to: 'realtor' },
];

// Default automations: what happens when a loan enters a stage.
export const DEFAULT_AUTOMATIONS = [
  { stage: 'lead', action: 'task', title: 'Contactar al lead (meta: menos de 5 minutos)', days: 0 },
  { stage: 'lead', action: 'message', template: 'welcome', to: 'borrower' },
  { stage: 'contacted', action: 'task', title: 'Agendar llamada de pre-calificación', days: 1 },
  { stage: 'prequal', action: 'task', title: 'Enviar link del portal para subir documentos', days: 0 },
  { stage: 'application', action: 'task', title: 'Revisar crédito, ingresos y DTI', days: 1 },
  { stage: 'preapproved', action: 'task', title: 'Enviar carta de pre-aprobación al cliente y al Realtor', days: 0 },
  { stage: 'preapproved', action: 'message', template: 'preapproved', to: 'borrower' },
  { stage: 'contract', action: 'task', title: 'Abrir loan file, ordenar avalúo y título', days: 1 },
  { stage: 'contract', action: 'task', title: 'Confirmar rate lock con el cliente', days: 1 },
  { stage: 'contract', action: 'message', template: 'milestone', to: 'realtor' },
  { stage: 'processing', action: 'task', title: 'Revisar condiciones con el processor', days: 2 },
  { stage: 'underwriting', action: 'message', template: 'milestone', to: 'both' },
  { stage: 'conditional', action: 'task', title: 'Pedir condiciones pendientes al cliente', days: 0 },
  { stage: 'ctc', action: 'task', title: 'Confirmar fecha, hora y Closing Disclosure', days: 0 },
  { stage: 'ctc', action: 'message', template: 'ctc', to: 'both' },
  { stage: 'closed', action: 'task', title: 'Pedir review en Google y referidos + regalo de cierre', days: 2 },
  { stage: 'closed', action: 'message', template: 'closed', to: 'borrower' },
  { stage: 'closed', action: 'task', title: 'Seguimiento de 6 meses (revisar refi / nueva inversión)', days: 180 },
];

export const DEFAULT_TEMPLATES = [
  { key: 'welcome', name: 'Bienvenida (lead nuevo)', channel: 'any', subject: 'Gracias por contactarnos, {nombre}',
    body: '¡Hola {nombre}! 👋 Soy {lo_nombre} de {empresa}. Recibí tu información sobre {programa}. ¿Tienes 10 minutos hoy para una llamada rápida? Te explico tus opciones sin compromiso.\n\nTu portal seguro: {portal}' },
  { key: 'docs', name: 'Solicitud de documentos', channel: 'any', subject: 'Documentos para tu préstamo',
    body: 'Hola {nombre}, para avanzar con tu {programa} necesito estos documentos:\n\n{documentos_pendientes}\n\nSúbelos de forma segura aquí: {portal}\n\n¡Vamos avanzando! 💪' },
  { key: 'preapproved', name: 'Pre-aprobación lista', channel: 'any', subject: '🎉 ¡Estás pre-aprobado!',
    body: '¡Felicidades {nombre}! 🎉 Ya estás PRE-APROBADO por hasta {monto}. Ya puedes buscar casa con confianza. Cualquier oferta, avísame y preparo tu carta actualizada.\n\nSigue tu proceso aquí: {portal}' },
  { key: 'milestone', name: 'Actualización de etapa', channel: 'any', subject: 'Update: {nombre} · {etapa}',
    body: 'Hola, update del préstamo de {nombre_completo} ({direccion}): ahora está en etapa "{etapa}". Fecha estimada de cierre: {fecha_cierre}. Cualquier duda, aquí estoy. — {lo_nombre}' },
  { key: 'ctc', name: 'Clear to Close', channel: 'any', subject: '✅ ¡Clear to Close!',
    body: '¡{nombre}, tenemos CLEAR TO CLOSE! ✅ Ya casi tienes tus llaves. Cierre programado: {fecha_cierre}. Te confirmo hora y lugar en breve.' },
  { key: 'closed', name: 'Cierre + review', channel: 'any', subject: 'Gracias por confiar en nosotros 🙏',
    body: '{nombre}, ¡felicidades por tu cierre! 🏡 Fue un honor ayudarte. ¿Me regalas 1 minuto para dejar una reseña? Ayuda a otras familias a confiar en el proceso. Y si conoces a alguien que quiera comprar o invertir, ¡aquí estoy!' },
  { key: 'followup', name: 'Seguimiento (sin respuesta)', channel: 'any', subject: '¿Seguimos, {nombre}?',
    body: 'Hola {nombre}, te escribo para dar seguimiento a tu {programa}. ¿Sigues interesado? Si tu situación cambió, también puedo ayudarte a armar un plan para calificar más adelante.' },
];

/** Simple authorizations the borrower can e-sign in the portal. Regulated disclosures (LE, CD, etc.) must go through the lender's LOS. */
export const SIGNATURE_TEMPLATES = [
  { key: 'credit', title: 'Autorización para consultar crédito',
    body: 'Yo, {nombre_completo}, autorizo a {empresa} y a sus socios hipotecarios a obtener mi reporte de crédito de una o más agencias de crédito, y a verificar la información de empleo, ingresos y activos que he proporcionado, con el propósito de evaluar mi solicitud de préstamo hipotecario (préstamo {numero}).\n\nEntiendo que esta autorización permanece vigente durante el proceso de mi solicitud y que una consulta de crédito puede afectar mi puntaje.' },
  { key: 'esign', title: 'Consentimiento para comunicaciones y firmas electrónicas',
    body: 'Yo, {nombre_completo}, acepto recibir comunicaciones, avisos y documentos relacionados con mi préstamo ({numero}) de forma electrónica, y acepto que mi firma electrónica tiene la misma validez que mi firma manuscrita.\n\nPuedo retirar este consentimiento en cualquier momento contactando a {lo_nombre}, y puedo solicitar copias en papel sin costo.' },
  { key: 'thirdparty', title: 'Autorización para compartir información con terceros',
    body: 'Yo, {nombre_completo}, autorizo a {empresa} a compartir el estado de mi solicitud de préstamo ({numero}) con mi agente de bienes raíces ({realtor}), la compañía de título y las demás partes necesarias para completar la transacción de la propiedad en {direccion}.\n\nEsta autorización no incluye compartir mi número de Seguro Social ni mis documentos financieros completos.' },
];

/** Quick replies for the conversations inbox (seeded once, editable in Settings → Plantillas). */
export const QUICK_REPLIES = [
  { key: 'qr_recibido', name: '⚡ Recibido, lo reviso', body: '¡Gracias {nombre}! Ya lo recibí ✅ Lo reviso y te confirmo hoy mismo.' },
  { key: 'qr_llamada', name: '⚡ ¿Hablamos por teléfono?', body: 'Hola {nombre}, ¿tienes 10 minutos para una llamada rápida? Te explico el siguiente paso. ¿Qué hora te queda mejor hoy?' },
  { key: 'qr_estatus', name: '⚡ Estatus del préstamo', body: 'Hola {nombre} 👋 Tu préstamo {numero} está en la etapa: {etapa}. Puedes ver el avance y los documentos pendientes en tu portal: {portal}' },
  { key: 'qr_ilegible', name: '⚡ Documento ilegible', body: 'Hola {nombre}, el documento que enviaste no se ve completo o claro. ¿Me lo puedes enviar de nuevo? Tip: foto con buena luz, las 4 esquinas visibles, o el PDF original. Súbelo aquí: {portal}' },
  { key: 'qr_completo', name: '⚡ Archivo completo', body: '¡Excelente noticia {nombre}! 🎉 Ya tenemos todos tus documentos. Tu archivo pasa a revisión y te aviso en cuanto tengamos respuesta.' },
  { key: 'qr_cierre', name: '⚡ Confirmar cierre', body: 'Hola {nombre} 🏡 Tu cierre está programado para el {fecha_cierre}. Trae tu ID con foto. Antes de enviar cualquier wire, confirma las instrucciones por teléfono con el title: nunca solo por email.' },
  { key: 'qr_gracias', name: '⚡ Gracias / referidos', body: '¡Gracias por tu confianza {nombre}! 🙌 Si conoces a alguien que quiera comprar, invertir o refinanciar, con gusto lo ayudo. — {lo_nombre}' },
];
