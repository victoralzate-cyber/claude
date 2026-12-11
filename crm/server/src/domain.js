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

const ID = 'ID vigente (licencia o pasaporte)';
const CREDIT = 'Autorización para revisar crédito';
const LLC = ['Articles of Organization (LLC)', 'EIN de la LLC', 'Operating Agreement', 'Certificate of Good Standing'];

export const PROGRAMS = {
  conventional: { name: 'Convencional', group: 'Residencial', docs: [ID, CREDIT, 'Paystubs últimos 30 días', 'W-2 últimos 2 años', 'Declaraciones de impuestos 2 años', 'Estados bancarios 2 meses (todas las páginas)', 'Fuente del down payment / carta de regalo', 'Contrato de compra firmado'] },
  fha: { name: 'FHA', group: 'Residencial', docs: [ID, CREDIT, 'Paystubs últimos 30 días', 'W-2 últimos 2 años', 'Declaraciones de impuestos 2 años', 'Estados bancarios 2 meses', 'Fuente del down payment / carta de regalo', 'Contrato de compra firmado'] },
  va: { name: 'VA', group: 'Residencial', docs: [ID, CREDIT, 'DD-214 o Statement of Service', 'Certificate of Eligibility (COE)', 'Paystubs últimos 30 días', 'W-2 últimos 2 años', 'Estados bancarios 2 meses', 'Contrato de compra firmado'] },
  refi: { name: 'Refinanciamiento / Cash-out', group: 'Residencial', docs: [ID, CREDIT, 'Estado de cuenta de la hipoteca actual', 'Declaración del seguro de la propiedad', 'Recibo de impuestos de propiedad', 'Comprobante de ingresos (paystubs / W-2)', 'Estados bancarios 2 meses', 'Estado de HOA (si aplica)'] },
  bankstatement: { name: 'Self-employed · Bank Statement', group: 'Non-QM', docs: [ID, CREDIT, 'Estados bancarios 12–24 meses (negocio o personales)', 'Licencia o registro del negocio (2+ años)', 'Carta de CPA o P&L preparado', 'Estados bancarios para reservas', 'Contrato de compra firmado'] },
  p1099: { name: '1099 Income', group: 'Non-QM', docs: [ID, CREDIT, 'Formularios 1099 últimos 1–2 años', 'Estados bancarios 2 meses', 'Carta de CPA (si aplica)', 'Contrato de compra firmado'] },
  itin: { name: 'ITIN', group: 'Non-QM', docs: [ID, CREDIT, 'Carta de asignación ITIN (IRS)', 'Declaraciones de impuestos 2 años', 'Comprobante de ingresos', 'Estados bancarios 2–12 meses', 'Contrato de compra firmado'] },
  dscr: { name: 'DSCR · Renta largo plazo', group: 'Inversión', docs: [ID, CREDIT, ...LLC, 'Contrato de arrendamiento o rent schedule (1007)', 'Estados bancarios para reservas', 'Cotización de seguro', 'Contrato de compra firmado'] },
  str: { name: 'DSCR · Short Term Rental', group: 'Inversión', docs: [ID, CREDIT, ...LLC, 'Historial de ingresos STR (Airbnb / VRBO) o AirDNA', 'Estados bancarios para reservas', 'Cotización de seguro STR', 'Contrato de compra firmado'] },
  fixflip: { name: 'Fix & Flip', group: 'Inversión', docs: [ID, CREDIT, ...LLC, 'Contrato de compra firmado', 'Scope of Work / presupuesto de remodelación', 'ARV con comparables', 'Track record (propiedades anteriores)', 'Comprobante de fondos para down y reservas'] },
  construction: { name: 'Nueva construcción', group: 'Inversión', docs: [ID, CREDIT, ...LLC, 'Escritura / título del terreno', 'Planos aprobados', 'Presupuesto detallado de construcción', 'Contrato y licencia del builder', 'Permisos de construcción', 'Comprobante de fondos'] },
  multifamily: { name: 'Multifamily (5+)', group: 'Inversión', docs: [ID, CREDIT, ...LLC, 'Rent roll actual', 'T-12 (ingresos y gastos 12 meses)', 'Contratos de arrendamiento', 'Personal Financial Statement', 'Schedule of Real Estate Owned', 'Contrato de compra firmado'] },
  commercial: { name: 'Comercial / Mixed-use', group: 'Inversión', docs: [ID, CREDIT, ...LLC, 'Rent roll y leases', 'T-12 / estados financieros de la propiedad', 'Declaraciones de impuestos del negocio 2 años', 'Personal Financial Statement', 'Contrato de compra firmado'] },
};

export const LEAD_SOURCES = ['Facebook / Instagram Ads', 'Google', 'TikTok / YouTube', 'Referido de cliente', 'Realtor', 'Investy360', 'Web / Formulario', 'WhatsApp', 'Evento / Seminario', 'Radio / TV', 'Otro'];
export const PARTNER_TYPES = { realtor: 'Realtor', title: 'Title / Escrow', insurance: 'Seguros', cpa: 'CPA / Contador', builder: 'Builder / Contratista', appraiser: 'Appraiser', other: 'Otro' };
export const ROLES = { admin: 'Administrador', lo: 'Loan Officer', processor: 'Processor', assistant: 'Asistente' };
export const LOST_REASONS = ['No califica (crédito)', 'No califica (ingresos)', 'Se fue con otro lender', 'Dejó de responder', 'Decidió esperar', 'No encontró propiedad', 'Otro'];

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
    body: '¡Hola {nombre}! 👋 Soy {lo_nombre} de Tony Valdes Loans. Recibí tu información sobre {programa}. ¿Tienes 10 minutos hoy para una llamada rápida? Te explico tus opciones sin compromiso.\n\nTu portal seguro: {portal}' },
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
