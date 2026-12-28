// Real-estate WhatsApp assistant (TVRE): one question per message, classifies the client and hands a qualified opportunity to the team.
// The conversation engine (advance) is pure, so the settings page can simulate it without sending anything.
// Nothing is sent to a client until an admin approves every text and turns the assistant on.
import crypto from 'node:crypto';
import { recordConsent } from './compliance.js';
import { db, getSettings } from './db.js';
import { brand } from './brand.js';
import { sendMessage } from './notify.js';
import { notifyUser, assignLead } from './pro.js';
import { logActivity, createLoan } from './loans.js';
import { stopEnrollments, scoreLead } from './funnels.js';
import { dealEvent, enterDealStage } from './flows.js';
import { localNow } from './growth.js';
import { config } from './config.js';

// ---------- texts (numbering follows the TVRE text review document) ----------
// use: 'send' = the assistant sends it · 'ref' = reference only (WhatsApp menu) · 'later' = waits for decision A-16 (ads)
const T = (id, when, es, en, use = 'send') => ({ id, when, es, en, use });
export const TEXTS = [
  T(1, 'Descripción de la opción “compra y venta” en el menú de WhatsApp (solo referencia: se configura en WhatsApp)', 'Comprar, vender o invertir en una propiedad', 'Buy, sell or invest in a property', 'ref'),
  T(2, 'Recordatorio cuando pasan más de 24 horas sin respuesta (en WhatsApp va como plantilla aprobada por Meta)', 'Hola, soy la asistente virtual de {empresa}. Quedó pendiente tu consulta. ¿Quieres continuar?', 'Hi, I’m the virtual assistant of {empresa}. Your inquiry is still pending. Would you like to continue?'),
  T(3, 'Bienvenida (menú general)', '¡Hola! 👋 Soy {asistente}, asistente virtual de {empresa}. ¿Qué te gustaría hacer? 1) Comprar 2) Vender 3) Comprar y vender 4) Préstamo o refinanciamiento 5) Hablar con el equipo', 'Hi! 👋 I’m {asistente}, the virtual assistant of {empresa}. What would you like to do? 1) Buy 2) Sell 3) Buy and sell 4) Loan or refinance 5) Talk to the team'),
  T(4, 'Quiere comprar o vender', 'Perfecto. ¿Es una propiedad para vivir tú o tu familia, o una propiedad de inversión? 1) Vivienda principal 2) Inversión 3) Ambas', 'Great. Is this a property for you or your family to live in, or an investment property? 1) Primary home 2) Investment 3) Both'),
  T(5, 'Quiere comprar y vender', 'Entendido, te ayudamos con ambas. ¿Qué necesitas coordinar primero? 1) Comprar 2) Vender 3) Coordinar ambas', 'Understood, we can help with both. What do you need to coordinate first? 1) Buy 2) Sell 3) Coordinate both'),
  T(6, 'Comprar y vender: empieza por la compra', 'Empecemos por la compra. ¿Es una propiedad para vivir tú o tu familia, o de inversión? 1) Vivienda principal 2) Inversión 3) Ambas', 'Let’s start with the purchase. Is it a property for you or your family to live in, or an investment? 1) Primary home 2) Investment 3) Both'),
  T(7, 'Comprar y vender: empieza por la venta', 'Empecemos por la venta. ¿Es tu vivienda principal o una propiedad de inversión? 1) Vivienda principal 2) Inversión 3) Ambas', 'Let’s start with the sale. Is it your primary home or an investment property? 1) Primary home 2) Investment 3) Both'),
  T(8, 'Comprar y vender: pasa a la compra', 'Ahora hablemos de la compra. ¿Es una propiedad para vivir tú o tu familia, o de inversión? 1) Vivienda principal 2) Inversión 3) Ambas', 'Now let’s talk about the purchase. Is it a property for you or your family to live in, or an investment? 1) Primary home 2) Investment 3) Both'),
  T(9, 'Comprar y vender: pasa a la venta', 'Ahora hablemos de la venta. ¿Es tu vivienda principal o una propiedad de inversión? 1) Vivienda principal 2) Inversión 3) Ambas', 'Now let’s talk about the sale. Is it your primary home or an investment property? 1) Primary home 2) Investment 3) Both'),
  T(10, 'Falta el nombre', '¿Cuál es tu nombre completo?', 'What is your full name?'),
  T(11, 'Falta el teléfono o el email (Messenger e Instagram)', 'Gracias. ¿Cuál es tu mejor teléfono o email para contactarte?', 'Thank you. What is your best phone number or email to reach you?'),
  T(12, 'Falta el idioma', '¿Prefieres que sigamos en español o en English? 1) Español 2) English', 'Would you like to continue in Spanish or English? 1) Español 2) English'),
  T(13, 'Compra para vivir · tipo de comprador', '¿Es tu primera compra, ya has comprado antes o te estás reubicando? 1) Primera compra 2) Recurrente 3) Reubicación', 'Is this your first purchase, have you bought before, or are you relocating? 1) First purchase 2) Repeat buyer 3) Relocation'),
  T(14, 'Compra para vivir · zona', '¿En qué zona quieres comprar? Puedes decirme ciudad, condado o ZIP, y puedes dar varias.', 'Which area do you want to buy in? You can give me a city, county or ZIP, and more than one.'),
  T(15, 'Compra para vivir · presupuesto', '¿Cuál es tu presupuesto aproximado? 1) Menos de 300K 2) 300–500K 3) 500K+ 4) No sé', 'What is your approximate budget? 1) Under 300K 2) 300–500K 3) 500K+ 4) Not sure'),
  T(16, 'Compra para vivir · tipo de propiedad', '¿Qué tipo de propiedad buscas? 1) Casa 2) Townhome 3) Condo 4) Nueva construcción 5) Flexible', 'What type of property are you looking for? 1) House 2) Townhome 3) Condo 4) New construction 5) Flexible'),
  T(17, 'Compra para vivir · habitaciones (sin numeración, para no confundir “3” con la opción 3)', '¿Cuántas habitaciones necesitas? Responde 2, 3, 4, 5 o más, o flexible.', 'How many bedrooms do you need? Reply 2, 3, 4, 5 or more, or flexible.'),
  T(18, 'Compra para vivir · forma de pago', '¿Cómo planeas comprar? 1) Ya tengo preaprobación 2) Efectivo 3) Necesito ayuda / No sé', 'How do you plan to buy? 1) I’m pre-approved 2) Cash 3) I need help / Not sure'),
  T(19, 'Necesita ayuda con el financiamiento (RESPA: no es obligatorio usar nuestro equipo)', 'Si necesitas ayuda con una preaprobación, podemos conectarte con un equipo de financiamiento. No es obligatorio: puedes usar el lender que prefieras. ¿Deseas que te contacten? 1) Sí 2) No', 'If you need help with a pre-approval, we can connect you with a financing team. It’s not required: you can use any lender you prefer. Would you like them to contact you? 1) Yes 2) No'),
  T(20, 'Compra para vivir · plazo', '¿Cuándo planeas comprar? 1) En menos de 30 días 2) En 1–3 meses 3) En 3–6 meses 4) Estoy explorando', 'When do you plan to buy? 1) Within 30 days 2) In 1–3 months 3) In 3–6 months 4) Just exploring'),
  T(21, 'Compra para vivir · requisitos', '¿Hay algún requisito clave? Por ejemplo escuelas, HOA, garaje, accesibilidad u otro.', 'Is there any key requirement? For example schools, HOA, garage, accessibility or something else.'),
  T(22, 'Compra para vivir · consulta', '¿Te gustaría agendar una consulta? 1) Sí 2) Después 3) Hablar con una persona', 'Would you like to schedule a consultation? 1) Yes 2) Later 3) Talk to a person'),
  T(23, 'Inversión · estrategia', '¿Qué estrategia de inversión te interesa? 1) Fix & Flip 2) Alquiler largo plazo / BRRRR 3) Airbnb / STR 4) Nueva construcción 5) Multifamiliar 6) Terreno / Desarrollo 7) Varias', 'Which investment strategy interests you? 1) Fix & Flip 2) Long-term rental / BRRRR 3) Airbnb / STR 4) New construction 5) Multifamily 6) Land / Development 7) Several'),
  T(24, 'Inversión · eligió varias estrategias', 'Entendido. ¿Cuál es tu estrategia principal? 1) Fix & Flip 2) Alquiler largo plazo / BRRRR 3) Airbnb / STR 4) Nueva construcción 5) Multifamiliar 6) Terreno / Desarrollo', 'Understood. Which one is your main strategy? 1) Fix & Flip 2) Long-term rental / BRRRR 3) Airbnb / STR 4) New construction 5) Multifamily 6) Land / Development'),
  T(25, 'Inversión · zona', '¿Dónde quieres invertir? Puedes indicar ciudad, estado o ZIP.', 'Where do you want to invest? You can give me a city, state or ZIP.'),
  T(26, 'Inversión · presupuesto', '¿Cuál es tu presupuesto? 1) Menos de 250K 2) 250–500K 3) 500K–1M 4) 1M+ 5) Flexible', 'What is your budget? 1) Under 250K 2) 250–500K 3) 500K–1M 4) 1M+ 5) Flexible'),
  T(27, 'Inversión · experiencia', '¿Qué experiencia tienes como inversionista? 1) Primera inversión 2) 1–5 inversiones 3) Más de 5', 'What is your experience as an investor? 1) First investment 2) 1–5 investments 3) More than 5'),
  T(28, 'Inversión · forma de pago', '¿Con qué capital o modalidad piensas comprar? 1) Efectivo 2) Financiamiento 3) Evaluando', 'How do you plan to fund the purchase? 1) Cash 2) Financing 3) Still evaluating'),
  T(29, 'Inversión · plazo', '¿Cuándo quieres invertir? 1) En menos de 30 días 2) En 1–3 meses 3) En 3–6 meses 4) Estoy explorando', 'When do you want to invest? 1) Within 30 days 2) In 1–3 months 3) In 3–6 months 4) Just exploring'),
  T(30, 'Inversión · tipo de activo', '¿Qué tipo de activo buscas? 1) Casa unifamiliar 2) 2–4 unidades 3) 5+ unidades 4) Terreno 5) Flexible', 'What type of asset are you looking for? 1) Single-family 2) 2–4 units 3) 5+ units 4) Land 5) Flexible'),
  T(31, 'Inversión · objetivo', '¿Qué rendimiento o condición buscas? Cuéntame tus objetivos o dime si necesitas asesoría.', 'What return or condition are you looking for? Tell me your goals or let me know if you need advice.'),
  T(32, 'Fix & Flip', '¿Ya identificaste un inmueble? 1) Sí 2) Busco 3) Flexible', 'Have you already identified a property? 1) Yes 2) I’m searching 3) Flexible'),
  T(33, 'Fix & Flip · ya tiene inmueble', '¿Cuál es la dirección del inmueble?', 'What is the address of the property?'),
  T(34, 'Fix & Flip · reforma', '¿Qué tipo de reforma aceptas? 1) Cosmética 2) Integral 3) Flexible', 'What kind of renovation would you accept? 1) Cosmetic 2) Full 3) Flexible'),
  T(35, 'Alquiler a largo plazo', '¿Qué objetivo buscas con el alquiler? 1) Flujo mensual 2) BRRRR 3) Apreciación', 'What is your goal with the rental? 1) Monthly cash flow 2) BRRRR 3) Appreciation'),
  T(36, 'Airbnb', '¿Qué zona o destino te interesa?', 'Which area or destination interests you?'),
  T(37, 'Nueva construcción', '¿Ya tienes un terreno? 1) Sí 2) Busco 3) Bajo contrato', 'Do you already have a lot? 1) Yes 2) I’m searching 3) Under contract'),
  T(38, 'Nueva construcción · ya tiene terreno', '¿Cuál es la dirección del terreno?', 'What is the address of the lot?'),
  T(39, 'Nueva construcción · destino', '¿Para qué quieres construir? 1) Vender 2) Alquilar 3) Otro', 'What do you want to build for? 1) Sell 2) Rent 3) Other'),
  T(40, 'Multifamiliar', '¿Cuántas unidades tiene la propiedad? 1) 2–4 2) 5–20 3) 21+', 'How many units does the property have? 1) 2–4 2) 5–20 3) 21+'),
  T(41, 'Terreno', '¿Qué uso le quieres dar al terreno? 1) Casa 2) Varias viviendas 3) Desarrollo', 'What use do you have in mind for the land? 1) A house 2) Several homes 3) Development'),
  T(42, 'Inversión · consulta', '¿Agendamos una consulta? 1) Sí 2) Después', 'Shall we schedule a consultation? 1) Yes 2) Later'),
  T(43, 'Venta · tipo de propiedad', '¿Qué propiedad vendes? 1) Residencia 2) Fix & Flip terminado 3) Alquilada 4) STR / Vacacional 5) Terreno / Construcción 6) Multifamiliar', 'What property are you selling? 1) Residence 2) Finished Fix & Flip 3) Rented 4) STR / Vacation 5) Land / Construction 6) Multifamily'),
  T(44, 'Venta · dirección', '¿Cuál es la dirección completa de la propiedad?', 'What is the full address of the property?'),
  T(45, 'Venta · ocupación', '¿Quién ocupa la propiedad? 1) Propietario 2) Inquilino 3) Vacante', 'Who occupies the property? 1) Owner 2) Tenant 3) Vacant'),
  T(46, 'Venta · condición', '¿En qué condición está? 1) Excelente 2) Buena 3) Necesita reparaciones 4) Necesita renovación', 'What condition is it in? 1) Excellent 2) Good 3) Needs repairs 4) Needs renovation'),
  T(47, 'Venta · precio esperado', '¿Qué precio esperas? Dime un monto o si necesitas una valoración.', 'What price do you expect? Give me an amount or tell me if you need a valuation.'),
  T(48, 'Venta · plazo', '¿Cuándo quieres vender? 1) En menos de 30 días 2) En 1–3 meses 3) Más adelante', 'When do you want to sell? 1) Within 30 days 2) In 1–3 months 3) Later'),
  T(49, 'Venta · motivo', '¿Cuál es el motivo principal? 1) Mudanza 2) Inversión 3) Necesidad 4) Otro', 'What is the main reason? 1) Moving 2) Investment 3) Need 4) Other'),
  T(50, 'Venta · agente actual', '¿Tienes un agente con acuerdo vigente para vender esta propiedad? 1) No 2) Sí 3) No estoy seguro', 'Do you have an agent with a current agreement to sell this property? 1) No 2) Yes 3) Not sure'),
  T(51, 'Venta · consulta', '¿Quieres una valoración y consulta? 1) Sí 2) Después', 'Would you like a valuation and consultation? 1) Yes 2) Later'),
  T(52, 'Terminó las preguntas', '¡Gracias! Ya tenemos la información inicial para ayudarte. Nuestro equipo revisará tus preferencias y te contactará con los próximos pasos.', 'Thank you! We now have the initial information to help you. Our team will review your preferences and contact you with the next steps.'),
  T(53, 'Respondió “Después” a la consulta', 'Sin problema. Guardamos tus preferencias y, cuando quieras retomar, solo escríbenos.', 'No problem. We saved your preferences and, whenever you want to continue, just message us.'),
  T(54, 'Pide hablar con una persona (o no se entendió dos veces)', 'Con gusto. Voy a compartir tu solicitud con nuestro equipo para que puedan ayudarte directamente.', 'Of course. I’ll share your request with our team so they can help you directly.'),
  T(55, 'Vende y ya tiene agente, o no está seguro', 'Gracias por informarnos. Para respetar cualquier acuerdo vigente, un miembro del equipo revisará tu consulta antes de continuar con temas de representación.', 'Thank you for letting us know. To respect any current agreement, a team member will review your request before continuing with any representation matters.'),
  T(56, 'No se entendió su respuesta; después se repite la pregunta', 'Perdón, no te entendí bien. Te repito la pregunta para confirmarlo.', 'Sorry, I didn’t quite understand. I’ll repeat the question to make sure.'),
  T(57, 'Pidió no recibir más mensajes (en SMS no se envía: el operador ya confirma la baja)', 'Hemos registrado tu solicitud. No recibirás más mensajes automáticos de nuestra parte.', 'We have registered your request. You will not receive any more automated messages from us.'),
  T(58, 'Escribe desde el anuncio de una propiedad (pendiente de decisión A-16)', '¡Gracias por escribirnos sobre esta propiedad! ¿Prefieres recibir información, coordinar una visita, ver opciones similares o hablar con un agente?', 'Thanks for writing to us about this property! Would you like to get information, schedule a showing, see similar options or talk to an agent?', 'later'),
  T(59, 'Pide información del anuncio; se añade la ficha de la propiedad (pendiente de decisión A-16)', 'Te comparto la información verificada de esta propiedad:', 'Here is the verified information for this property:', 'later'),
  // ----- TVL: financing (mortgage) intake. Never asks SSN, date of birth, bank data, credit score or immigration status; never quotes rates or payments.
  T(60, 'Préstamos · bienvenida cuando escribe por un préstamo (incluye NMLS)', '¡Hola! 👋 Soy {asistente_tvl}, asistente virtual de {empresa_tvl}{nmls}. Te hago unas preguntas rápidas para orientarte. ¿Para qué es el préstamo? 1) Comprar 2) Refinanciar 3) Sacar efectivo (cash-out) 4) Construcción 5) Fix & Flip 6) Hablar con el equipo', 'Hi! 👋 I’m {asistente_tvl}, the virtual assistant of {empresa_tvl}{nmls}. I’ll ask you a few quick questions to guide you. What is the loan for? 1) Buy 2) Refinance 3) Cash-out 4) Construction 5) Fix & Flip 6) Talk to the team'),
  T(61, 'Préstamos · eligió “Préstamo o refinanciamiento” en el menú', 'Perfecto, te ayudamos con el financiamiento ({empresa_tvl}{nmls}). ¿Para qué es el préstamo? 1) Comprar 2) Refinanciar 3) Sacar efectivo (cash-out) 4) Construcción 5) Fix & Flip 6) Hablar con el equipo', 'Great, we can help with financing ({empresa_tvl}{nmls}). What is the loan for? 1) Buy 2) Refinance 3) Cash-out 4) Construction 5) Fix & Flip 6) Talk to the team'),
  T(62, 'Préstamos · ocupación', '¿Vivirás en la propiedad o es una inversión? 1) Vivienda principal 2) Inversión 3) Segunda vivienda', 'Will you live in the property or is it an investment? 1) Primary home 2) Investment 3) Second home'),
  T(63, 'Préstamos · estado', '¿En qué estado está (o estará) la propiedad?', 'In which state is (or will be) the property?'),
  T(64, 'Préstamos · precio o valor', '¿Cuál es el precio o valor aproximado de la propiedad? 1) Menos de 300K 2) 300–500K 3) 500K–1M 4) 1M+ 5) No sé', 'What is the approximate price or value of the property? 1) Under 300K 2) 300–500K 3) 500K–1M 4) 1M+ 5) Not sure'),
  T(65, 'Préstamos · pago inicial (compra, construcción o flip)', '¿Cuánto tienes aproximadamente para el pago inicial? 1) Menos de 5% 2) 5–10% 3) 10–20% 4) 20% o más 5) No sé', 'About how much do you have for the down payment? 1) Under 5% 2) 5–10% 3) 10–20% 4) 20% or more 5) Not sure'),
  T(66, 'Préstamos · tipo de ingresos', '¿Cómo recibes tus ingresos? 1) W-2 (empleado) 2) Self-employed / 1099 3) Renta de propiedades 4) Otro', 'How do you receive your income? 1) W-2 (employee) 2) Self-employed / 1099 3) Rental income 4) Other'),
  T(67, 'Préstamos · propiedad identificada (compra, construcción o flip)', '¿Ya tienes una propiedad identificada? 1) Sí 2) Estoy buscando 3) Bajo contrato', 'Have you already found a property? 1) Yes 2) Still looking 3) Under contract'),
  T(68, 'Préstamos · agente de bienes raíces (solo compra)', '¿Estás trabajando con un agente de bienes raíces? 1) Sí 2) No', 'Are you working with a real estate agent? 1) Yes 2) No'),
  T(69, 'Préstamos · plazo', '¿Cuándo te gustaría cerrar? 1) En menos de 30 días 2) En 1–3 meses 3) En 3–6 meses 4) Estoy explorando', 'When would you like to close? 1) Within 30 days 2) In 1–3 months 3) In 3–6 months 4) Just exploring'),
  T(70, 'Préstamos · llamada con el Loan Officer', '¿Agendamos una llamada con el Loan Officer? 1) Sí 2) Después 3) Hablar con una persona', 'Shall we schedule a call with the Loan Officer? 1) Yes 2) Later 3) Talk to a person'),
  T(71, 'Préstamos · aceptó la llamada (link para agendar)', '¡Perfecto! Elige el día y la hora que te queden mejor aquí: {agendar}', 'Great! Pick the day and time that work best for you here: {agendar}'),
  T(72, 'Préstamos · no tiene agente: ofrece bienes raíces (RESPA: no es obligatorio)', 'Si quieres, también podemos conectarte con un agente de {empresa} para buscar la propiedad. No es obligatorio: puedes elegir cualquier agente. ¿Te interesa? 1) Sí 2) No', 'If you’d like, we can also connect you with an agent from {empresa} to find the property. It’s not required: you can choose any agent. Are you interested? 1) Yes 2) No'),
  T(73, 'Bienes raíces → préstamos: aceptó ayuda con el financiamiento', 'Gracias. Ahora unas preguntas rápidas sobre el financiamiento ({empresa_tvl}{nmls}).', 'Thank you. Now a few quick questions about the financing ({empresa_tvl}{nmls}).'),
];
const BY_ID = Object.fromEntries(TEXTS.map((t) => [t.id, t]));
export const REQUIRED = TEXTS.filter((t) => t.use === 'send').map((t) => t.id);
// texts used only by the real-estate routes: not required when that module is off (financing-only installs)
const RE_ONLY = new Set([3, 4, 5, 6, 7, 8, 9, ...Array.from({ length: 39 }, (_, i) => 13 + i), 72, 73]);
export const requiredIds = (s = getSettings()) => (brand(s).modules.realestate ? REQUIRED : REQUIRED.filter((id) => !RE_ONLY.has(id)));
// the two businesses: each one has its own switch, assistant name and texts to approve
const LOAN_Q = Array.from({ length: 11 }, (_, i) => 61 + i); // 61–71: the loan questions (also reached from the real-estate menu)
const SHARED = REQUIRED.filter((id) => !RE_ONLY.has(id) && id < 60);
export const BIZ = ['loan', 're'];
const legacyOn = (s) => s.tvre_bot_on === '1';
/** The switch of one business (before the split there was a single switch). */
export const bizOn = (biz, s = getSettings()) => {
  if (biz === 're' && !brand(s).modules.realestate) return false;
  const v = s[`tvre_bot_on_${biz}`];
  return v == null ? legacyOn(s) : v === '1';
};
/** Texts one business sends: its own, the shared ones, and the hand-over to the other business when that one is on. */
export function requiredFor(biz, s = getSettings()) {
  if (biz === 'loan') return [...SHARED, 60, ...LOAN_Q, ...(bizOn('re', s) ? [72] : [])];
  const re = REQUIRED.filter((id) => RE_ONLY.has(id) && id !== 72 && id !== 73);
  return [...SHARED, ...re, ...(bizOn('loan', s) ? [...LOAN_Q, 73] : [])];
}
export function approvedFor(biz, s = getSettings()) {
  const list = textList(s);
  return requiredFor(biz, s).every((id) => list.find((t) => t.id === id).status === 'approved');
}
export const bizActive = (biz, s = getSettings()) => bizOn(biz, s) && approvedFor(biz, s);
export const bizOf = (state) => (state?.entry === 'loan' ? 'loan' : 're');
export const DEFAULT_NAMES = { re: 'Sofía', loan: 'Valeria' };
export const botName = (biz, s = getSettings()) => String(s[`tvre_bot_name_${biz}`] || '').trim() || DEFAULT_NAMES[biz];

const parseJson = (v, d) => { try { return JSON.parse(v || '') ?? d; } catch { return d; } };
const overrides = (s = getSettings()) => parseJson(s.tvre_bot_texts, {});
export const approvals = (s = getSettings()) => parseJson(s.tvre_bot_approved, {});
export const textHash = (es, en) => crypto.createHash('sha256').update(`${es}\u0000${en}`).digest('hex').slice(0, 16);

/** Current wording of every text (default or edited) with its review status. */
export function textList(s = getSettings()) {
  const ov = overrides(s), ap = approvals(s);
  return TEXTS.map((t) => {
    const es = ov[t.id]?.es ?? t.es, en = ov[t.id]?.en ?? t.en;
    const a = ap[t.id];
    const current = a && a.hash === textHash(es, en);
    return { ...t, es, en, edited: !!ov[t.id], status: current ? a.status : 'review', note: current ? a.note || '' : '', by: current ? a.by || null : null, at: current ? a.at || null : null, default_es: t.es, default_en: t.en };
  });
}
/** True when every text the assistant sends is approved with its current wording. */
export function allApproved(s = getSettings()) {
  const list = textList(s);
  return requiredIds(s).every((id) => list.find((t) => t.id === id).status === 'approved');
}

// ---------- questions ----------
// opts: [key, Spanish label, English label, ...extra words that also select it]
const YES = ['YES', 'Sí', 'Yes', 'si', 'claro', 'ok', 'dale', 'por favor', 'yes please', 'sure', 'yep'];
const Q = {
  Q00: { text: 3, opts: [['BUY', 'Comprar', 'Buy', 'compra', 'comprar casa'], ['SELL', 'Vender', 'Sell', 'venta', 'vender casa'], ['BOTH', 'Comprar y vender', 'Buy and sell', 'ambas', 'ambos', 'las dos', 'both'], ['LOAN', 'Préstamo o refinanciamiento', 'Loan or refinance', 'prestamo', 'financiamiento', 'refinanciar', 'refinanciamiento', 'hipoteca', 'loan', 'refinance', 'mortgage'], ['HUMAN', 'Hablar con el equipo', 'Talk to the team', 'equipo', 'team']] },
  Q02: { text: 5, opts: [['BUY', 'Comprar', 'Buy'], ['SELL', 'Vender', 'Sell'], ['COORD', 'Coordinar ambas', 'Coordinate both', 'ambas', 'both']] },
  Q01: { text: 4, opts: [['HOME', 'Vivienda principal', 'Primary home', 'vivienda', 'vivir', 'casa propia', 'home', 'live'], ['INV', 'Inversión', 'Investment', 'inversion', 'invertir', 'invest'], ['MIXED', 'Ambas', 'Both', 'las dos', 'ambos']] },
  N: { text: 10, free: 'name' },
  C: { text: 11, free: 'contact' },
  L: { text: 12, opts: [['es', 'Español', 'Spanish', 'espanol', 'spanish'], ['en', 'English', 'Inglés', 'ingles', 'english']] },
  B01: { text: 13, opts: [['FIRST', 'Primera compra', 'First purchase', 'primera', 'first'], ['REPEAT', 'Recurrente', 'Repeat buyer', 'ya he comprado', 'repeat'], ['RELOC', 'Reubicación', 'Relocation', 'reubicacion', 'me mudo', 'relocating']] },
  B02: { text: 14, free: 'text' },
  B03: { text: 15, opts: [['U300', 'Menos de 300K', 'Under 300K'], ['300_500', '300–500K', '300–500K', '300-500k', '300 500'], ['500P', '500K+', '500K+', 'mas de 500', 'over 500'], ['UNSURE', 'No sé', 'Not sure', 'no se', 'no estoy seguro']] },
  B04: { text: 16, opts: [['HOUSE', 'Casa', 'House'], ['TOWN', 'Townhome', 'Townhome', 'townhouse'], ['CONDO', 'Condo', 'Condo', 'apartamento'], ['NEW', 'Nueva construcción', 'New construction', 'nueva', 'new'], ['FLEX', 'Flexible', 'Flexible']] },
  B05: { text: 17, rooms: true },
  B06: { text: 18, opts: [['PRE', 'Ya tengo preaprobación', 'I’m pre-approved', 'preaprobado', 'preaprobada', 'pre-approved', 'preapproved'], ['CASH', 'Efectivo', 'Cash', 'contado'], ['HELP', 'Necesito ayuda / No sé', 'I need help / Not sure', 'ayuda', 'no se', 'help', 'not sure']] },
  F01: { text: 19, opts: [YES, ['NO', 'No', 'No', 'no gracias', 'no thanks']] },
  B07: { text: 20, opts: [['P1', 'En menos de 30 días', 'Within 30 days', 'ya', 'pronto', 'asap'], ['P2', 'En 1–3 meses', 'In 1–3 months', '1-3 meses', '1-3 months'], ['P3', 'En 3–6 meses', 'In 3–6 months', '3-6 meses', '3-6 months'], ['P4', 'Estoy explorando', 'Just exploring', 'explorando', 'exploring']] },
  B08: { text: 21, free: 'text' },
  B09: { text: 22, opts: [YES, ['LATER', 'Después', 'Later', 'despues', 'luego', 'mas tarde', 'ahora no'], ['HUMAN', 'Hablar con una persona', 'Talk to a person', 'persona', 'person']] },
  I01: { text: 23, opts: [['FLIP', 'Fix & Flip', 'Fix & Flip', 'flip'], ['RENT', 'Alquiler largo plazo / BRRRR', 'Long-term rental / BRRRR', 'alquiler', 'renta', 'brrrr', 'rental'], ['STR', 'Airbnb / STR', 'Airbnb / STR', 'airbnb', 'str', 'vacacional'], ['NEW', 'Nueva construcción', 'New construction', 'construccion', 'construction'], ['MULTI', 'Multifamiliar', 'Multifamily', 'multifamily'], ['LAND', 'Terreno / Desarrollo', 'Land / Development', 'terreno', 'land', 'desarrollo'], ['SEVERAL', 'Varias', 'Several', 'varias', 'todas', 'several']] },
  I01b: { text: 24, opts: null }, // same options as I01 without "Varias" (set below)
  I02: { text: 25, free: 'text' },
  I03: { text: 26, opts: [['U250', 'Menos de 250K', 'Under 250K'], ['250_500', '250–500K', '250–500K', '250-500k'], ['500_1M', '500K–1M', '500K–1M', '500k-1m'], ['1MP', '1M+', '1M+', 'mas de un millon', 'over 1m'], ['FLEX', 'Flexible', 'Flexible']] },
  I04: { text: 27, opts: [['FIRST', 'Primera inversión', 'First investment', 'primera', 'first'], ['1_5', '1–5 inversiones', '1–5 investments', '1-5'], ['5P', 'Más de 5', 'More than 5', 'mas de 5', 'over 5']] },
  I05: { text: 28, opts: [['CASH', 'Efectivo', 'Cash', 'contado'], ['FIN', 'Financiamiento', 'Financing', 'prestamo', 'loan'], ['EVAL', 'Evaluando', 'Still evaluating', 'no se', 'not sure']] },
  I06: { text: 29, opts: null }, // same as B07
  I07: { text: 30, opts: [['SFR', 'Casa unifamiliar', 'Single-family', 'casa', 'house'], ['2_4', '2–4 unidades', '2–4 units', '2-4'], ['5P', '5+ unidades', '5+ units', '5+'], ['LAND', 'Terreno', 'Land', 'lote', 'lot'], ['FLEX', 'Flexible', 'Flexible']] },
  I08: { text: 31, free: 'text' },
  X32: { text: 32, opts: [YES, ['SEARCH', 'Busco', 'I’m searching', 'buscando', 'searching', 'no'], ['FLEX', 'Flexible', 'Flexible']] },
  X33: { text: 33, free: 'text' },
  X34: { text: 34, opts: [['COSM', 'Cosmética', 'Cosmetic', 'cosmetica'], ['FULL', 'Integral', 'Full', 'completa'], ['FLEX', 'Flexible', 'Flexible']] },
  X35: { text: 35, opts: [['FLOW', 'Flujo mensual', 'Monthly cash flow', 'flujo', 'cash flow'], ['BRRRR', 'BRRRR', 'BRRRR'], ['APPR', 'Apreciación', 'Appreciation', 'apreciacion']] },
  X36: { text: 36, free: 'text' },
  X37: { text: 37, opts: [YES, ['SEARCH', 'Busco', 'I’m searching', 'buscando', 'searching', 'no'], ['CONTRACT', 'Bajo contrato', 'Under contract', 'contrato']] },
  X38: { text: 38, free: 'text' },
  X39: { text: 39, opts: [['SELL', 'Vender', 'Sell'], ['RENT', 'Alquilar', 'Rent', 'rentar'], ['OTHER', 'Otro', 'Other']] },
  X40: { text: 40, opts: [['2_4', '2–4', '2–4', '2-4'], ['5_20', '5–20', '5–20', '5-20'], ['21P', '21+', '21+', 'mas de 20']] },
  X41: { text: 41, opts: [['HOUSE', 'Casa', 'A house', 'house'], ['HOMES', 'Varias viviendas', 'Several homes', 'varias'], ['DEV', 'Desarrollo', 'Development']] },
  I09: { text: 42, opts: [YES, ['LATER', 'Después', 'Later', 'despues', 'luego', 'ahora no']] },
  S01: { text: 43, opts: [['RES', 'Residencia', 'Residence', 'casa', 'vivienda'], ['FLIP', 'Fix & Flip terminado', 'Finished Fix & Flip', 'flip'], ['RENTED', 'Alquilada', 'Rented', 'rentada'], ['STR', 'STR / Vacacional', 'STR / Vacation', 'airbnb', 'vacacional'], ['LAND', 'Terreno / Construcción', 'Land / Construction', 'terreno', 'lote'], ['MULTI', 'Multifamiliar', 'Multifamily']] },
  S02: { text: 44, free: 'text' },
  S03: { text: 45, opts: [['OWNER', 'Propietario', 'Owner', 'yo', 'dueño', 'dueno'], ['TENANT', 'Inquilino', 'Tenant', 'inquilinos'], ['VACANT', 'Vacante', 'Vacant', 'vacia', 'empty']] },
  S04: { text: 46, opts: [['EXC', 'Excelente', 'Excellent'], ['GOOD', 'Buena', 'Good', 'bien'], ['REPAIR', 'Necesita reparaciones', 'Needs repairs', 'reparaciones', 'repairs'], ['RENO', 'Necesita renovación', 'Needs renovation', 'renovacion', 'renovation']] },
  S05: { text: 47, free: 'text' },
  S06: { text: 48, opts: [['P1', 'En menos de 30 días', 'Within 30 days', 'ya', 'pronto', 'asap'], ['P2', 'En 1–3 meses', 'In 1–3 months', '1-3 meses', '1-3 months'], ['P3', 'Más adelante', 'Later', 'mas adelante', 'despues']] },
  S07: { text: 49, opts: [['MOVE', 'Mudanza', 'Moving', 'me mudo'], ['INV', 'Inversión', 'Investment', 'inversion'], ['NEED', 'Necesidad', 'Need'], ['OTHER', 'Otro', 'Other']] },
  S08: { text: 50, opts: [['NO', 'No', 'No', 'no tengo', 'ninguno'], ['YES', 'Sí', 'Yes', 'si', 'tengo'], ['UNSURE', 'No estoy seguro', 'Not sure', 'no se', 'no estoy segura']] },
  S09: { text: 51, opts: [YES, ['LATER', 'Después', 'Later', 'despues', 'luego', 'ahora no']] },
  L01: { text: 61, opts: [['PURCHASE', 'Comprar', 'Buy', 'compra', 'purchase'], ['REFI', 'Refinanciar', 'Refinance', 'refinanciamiento', 'refi'], ['CASHOUT', 'Sacar efectivo (cash-out)', 'Cash-out', 'cash out', 'cashout', 'efectivo'], ['CONST', 'Construcción', 'Construction', 'construccion', 'construir'], ['FLIP', 'Fix & Flip', 'Fix & Flip', 'flip'], ['HUMAN', 'Hablar con el equipo', 'Talk to the team', 'equipo', 'team']] },
  L02: { text: 62, opts: [['PRIMARY', 'Vivienda principal', 'Primary home', 'vivir', 'vivienda', 'primary'], ['INV', 'Inversión', 'Investment', 'inversion', 'invest'], ['SECOND', 'Segunda vivienda', 'Second home', 'segunda', 'vacaciones', 'second']] },
  L03: { text: 63, free: 'text' },
  L04: { text: 64, opts: [['U300', 'Menos de 300K', 'Under 300K'], ['300_500', '300–500K', '300–500K', '300-500k'], ['500_1M', '500K–1M', '500K–1M', '500k-1m'], ['1MP', '1M+', '1M+', 'mas de un millon'], ['UNSURE', 'No sé', 'Not sure', 'no se']] },
  L05: { text: 65, opts: [['U5', 'Menos de 5%', 'Under 5%'], ['5_10', '5–10%', '5–10%', '5-10'], ['10_20', '10–20%', '10–20%', '10-20'], ['20P', '20% o más', '20% or more', '20+', 'mas de 20'], ['UNSURE', 'No sé', 'Not sure', 'no se']] },
  L06: { text: 66, opts: [['W2', 'W-2 (empleado)', 'W-2 (employee)', 'w2', 'w-2', 'empleado', 'employee'], ['SELF', 'Self-employed / 1099', 'Self-employed / 1099', '1099', 'independiente', 'negocio propio', 'self employed'], ['RENTAL', 'Renta de propiedades', 'Rental income', 'rentas', 'alquileres', 'rental'], ['OTHER', 'Otro', 'Other']] },
  L07: { text: 67, opts: [YES, ['SEARCH', 'Estoy buscando', 'Still looking', 'buscando', 'looking', 'no'], ['CONTRACT', 'Bajo contrato', 'Under contract', 'contrato']] },
  L08: { text: 68, opts: [YES, ['NO', 'No', 'No', 'no tengo', 'ninguno']] },
  L08b: { text: 72, opts: [YES, ['NO', 'No', 'No', 'no gracias', 'no thanks']] },
  L09: { text: 69, opts: null },
  L10: { text: 70, opts: [YES, ['LATER', 'Después', 'Later', 'despues', 'luego', 'ahora no'], ['HUMAN', 'Hablar con una persona', 'Talk to a person', 'persona', 'person']] },
};
Q.L09.opts = Q.B07.opts;
Q.I01b.opts = Q.I01.opts.slice(0, 6);
Q.I06.opts = Q.B07.opts;
export const QUESTIONS = Q;
/** Numbered options of a question in the client's language (for the test panel's quick replies). */
export const optionsOf = (qid, lang = 'es') => (Q[qid]?.opts || []).map((o, i) => ({ n: i + 1, label: lang === 'en' ? o[2] : o[1] }));

const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[–—]/g, '-').replace(/[^\p{L}\p{N}+&\- ]+/gu, ' ').replace(/\s+/g, ' ').trim();
export const OPT_OUT = /^\s*(stop|stopall|unsubscribe|cancel|end|quit|baja|parar|para|cancelar|no mas|no más)\s*[.!]*\s*$/i;
const HUMAN_ASK = /\b(hablar con (una )?(persona|agente|asesor|alguien|humano)|quiero (una persona|un agente|un asesor|un humano)|talk to (a )?(person|human|agent|someone)|real person|agente humano)\b/i;

/** Reads an answer to an option question: the option number, or words of its label. Returns the option key or null. */
export function readOption(qid, raw) {
  const opts = Q[qid].opts;
  const t = norm(raw);
  if (!t) return null;
  const num = t.match(/^(?:opcion |option |#)?(\d{1,2})\s*[).]?$/);
  if (num) { const i = Number(num[1]) - 1; return opts[i] ? opts[i][0] : null; }
  // exact label first, then the longest matching label or synonym contained in the message
  let best = null, len = 0;
  for (const [key, ...words] of opts) {
    for (const w of words) {
      const n = norm(w);
      if (!n) continue;
      if (t === n) return key;
      if (n.length > 2 && ` ${t} `.includes(` ${n} `) && n.length > len) { best = key; len = n.length; }
    }
  }
  return best;
}
function readRooms(raw) {
  const t = norm(raw);
  if (/flex|cualquier|any|no importa/.test(t)) return 'Flexible';
  const m = t.match(/(\d{1,2})/);
  if (!m) return null;
  const n = Number(m[1]);
  if (n < 1 || n > 20) return null;
  return n >= 5 ? '5 o más' : String(n);
}
const label = (qid, key, lang = 'es') => { const o = (Q[qid].opts || []).find((x) => x[0] === key); return o ? (lang === 'en' ? o[2] : o[1]) : key; };

// ---------- conversation engine (pure) ----------
export const newState = (lang = 'es', entry = null) => entry === 'loan'
  ? { q: null, lang, misses: 0, intent: 'LOAN', entry: 'loan', first: null, ops: [{ kind: 'loan', profile: null, re: false, a: {} }], cur: 0, id: {}, done: false, outcome: null }
  : ({ q: null, lang, misses: 0, intent: null, first: null, ops: [], cur: 0, id: {}, done: false, outcome: null });

function routeOf(op) {
  if (op.kind === 'loan') return 'LOAN';
  if (op.kind === 'sell') return 'SELL';
  return op.profile === 'INV' ? 'BUY_INV' : 'BUY_HOME';
}
function routeQuestions(op) {
  const a = op.a;
  if (routeOf(op) === 'BUY_HOME') return ['B01', 'B02', 'B03', 'B04', 'B05', 'B06', ...(a.B06 === 'HELP' ? ['F01'] : []), 'B07', 'B08', 'B09'];
  if (routeOf(op) === 'BUY_INV') {
    const strat = a.I01 === 'SEVERAL' ? a.I01b : a.I01;
    const mod = { FLIP: ['X32', ...(a.X32 === 'YES' ? ['X33'] : []), 'X34'], RENT: ['X35'], STR: ['X36'], NEW: ['X37', ...(a.X37 === 'YES' ? ['X38'] : []), 'X39'], MULTI: ['X40'], LAND: ['X41'] }[strat] || [];
    return ['I01', ...(a.I01 === 'SEVERAL' ? ['I01b'] : []), 'I02', 'I03', 'I04', 'I05', ...(['FIN', 'EVAL'].includes(a.I05) ? ['F01'] : []), 'I06', 'I07', 'I08', ...mod, 'I09'];
  }
  if (routeOf(op) === 'LOAN') {
    const buying = ['PURCHASE', 'CONST', 'FLIP'].includes(a.L01);
    return ['L02', 'L03', 'L04', ...(buying ? ['L05'] : []), 'L06', ...(buying ? ['L07'] : []),
      ...(a.L01 === 'PURCHASE' && !op.fromRe && op.re ? ['L08', ...(a.L08 === 'NO' ? ['L08b'] : [])] : []), 'L09', 'L10'];
  }
  return ['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08', ...(['YES', 'UNSURE'].includes(a.S08) ? [] : ['S09'])];
}
/** Loan intake that follows a real-estate route when the client accepts help with financing. */
function loanFromRe(op) {
  const strat = op.a.I01 === 'SEVERAL' ? op.a.I01b : op.a.I01;
  const L01 = strat === 'FLIP' ? 'FLIP' : strat === 'NEW' ? 'CONST' : 'PURCHASE';
  return { kind: 'loan', profile: 'LOAN', fromRe: true, re: true, a: { L01, L02: op.profile === 'INV' ? 'INV' : 'PRIMARY' } };
}
/** Text used for the profile question, which depends on the order of operations. */
function profileText(s) {
  if (s.intent !== 'BOTH') return 4;
  const op = s.ops[s.cur];
  if (s.cur === 0) return op.kind === 'buy' ? 6 : 7;
  return op.kind === 'buy' ? 8 : 9;
}
/** Next question to ask, or 'END' when the intake is complete. ctx says which identity data are missing. */
function nextQ(s, ctx) {
  if (!s.intent) return 'Q00';
  if (s.intent === 'BOTH' && !s.first) return 'Q02';
  while (s.cur < s.ops.length) {
    const op = s.ops[s.cur];
    if (!op.profile) return op.kind === 'loan' ? 'L01' : 'Q01';
    if (ctx.needName && !s.id.name) return 'N';
    if (ctx.needContact && !s.id.contact) return 'C';
    if (ctx.askLang && !s.id.lang) return 'L';
    const q = routeQuestions(op).find((x) => !(x in op.a));
    if (q) return q;
    if (op.result === 'handoff') return 'END';
    s.cur += 1;
  }
  return 'END';
}

/**
 * Advances the conversation with the client's message. Returns { state, out: [text ids], events }.
 * Events: op (an opportunity was identified), answer (a question was answered), handoff, finish, optout.
 * input === null starts the conversation.
 */
export function advance(state, input, ctx = {}) {
  const s = structuredClone(state);
  const out = [], events = [];
  const ask = (q) => {
    s.q = q;
    const op = s.ops[s.cur];
    if (op?.fromRe && !op.intro) { op.intro = true; out.push(73); } // moving from real estate to the loan questions
    out.push(q === 'Q01' ? profileText(s) : q === 'L01' && s.entry === 'loan' && !s.welcomed ? 60 : Q[q].text);
    if (q === 'L01') s.welcomed = true;
  };
  const handoff = (reason, text = 54) => { s.done = true; s.outcome = 'handoff'; s.q = null; out.push(text); events.push({ type: 'handoff', reason }); };

  if (input === null) { ask(nextQ(s, ctx)); return { state: s, out, events }; }
  if (OPT_OUT.test(input)) { s.done = true; s.outcome = 'optout'; s.q = null; if (!ctx.sms) out.push(57); events.push({ type: 'optout' }); return { state: s, out, events }; }
  if (s.done) return { state: s, out, events };
  if (HUMAN_ASK.test(input)) { handoff('El cliente pidió hablar con una persona'); return { state: s, out, events }; }

  const q = s.q || nextQ(s, ctx);
  const op = s.ops[s.cur];
  let value = null;
  if (Q[q].free) { const t = String(input).trim(); value = t.length >= 2 ? t.slice(0, 300) : null; }
  else if (Q[q].rooms) value = readRooms(input);
  else value = readOption(q, input);

  if (value == null) {
    if (ctx.resume) { ask(q); return { state: s, out, events }; } // came back after a pause: just ask again
    s.misses += 1;
    if (s.misses >= 2) { handoff(`No se entendió su respuesta dos veces (pregunta ${Q[q].text})`); return { state: s, out, events }; }
    out.push(56); ask(q);
    return { state: s, out, events };
  }
  s.misses = 0;

  // store the answer
  if (q === 'Q00') {
    if (value === 'HUMAN') { handoff('Eligió “Hablar con el equipo” en el menú'); return { state: s, out, events }; }
    s.intent = value;
    if (value === 'LOAN' && ctx.loan === false) { handoff('Eligió “Préstamo o refinanciamiento” y el asistente de préstamos está apagado'); return { state: s, out, events }; }
    if (value === 'LOAN') { s.welcomed = true; s.ops = [{ kind: 'loan', profile: null, re: !!ctx.re, a: {} }]; }
    else if (value !== 'BOTH') s.ops = [{ kind: value === 'BUY' ? 'buy' : 'sell', profile: null, a: {} }];
  } else if (q === 'Q02') {
    s.first = value;
    const order = value === 'SELL' ? ['sell', 'buy'] : ['buy', 'sell'];
    s.ops = order.map((kind) => ({ kind, profile: null, a: {} }));
  } else if (q === 'Q01') {
    if (value === 'MIXED') { handoff('Respondió “Ambas” (vivienda e inversión): hay que aclarar el objetivo'); return { state: s, out, events }; }
    op.profile = value;
    events.push({ type: 'op', index: s.cur, kind: op.kind, profile: value, route: routeOf(op) });
  } else if (q === 'L01') {
    if (value === 'HUMAN') { handoff('Pidió hablar con el equipo (préstamos)'); return { state: s, out, events }; }
    op.a.L01 = value; op.profile = 'LOAN';
    events.push({ type: 'op', index: s.cur, kind: 'loan', profile: 'LOAN', route: 'LOAN' });
  } else if (q === 'N') s.id.name = value;
  else if (q === 'C') s.id.contact = value;
  else if (q === 'L') { s.id.lang = value; s.lang = value; }
  else {
    op.a[q] = value;
    events.push({ type: 'answer', index: s.cur, q, value });
    if (q === 'B09' && value === 'HUMAN') { op.result = 'handoff'; handoff('Pidió hablar con una persona al final de la compra de vivienda'); return { state: s, out, events }; }
    if (q === 'S08' && ['YES', 'UNSURE'].includes(value)) { op.result = 'handoff'; handoff(value === 'YES' ? 'Dice que ya tiene un agente con acuerdo vigente para vender' : 'No está seguro de tener un acuerdo vigente con otro agente', 55); events.at(-1).representation = true; return { state: s, out, events }; }
    if (q === 'L10' && value === 'HUMAN') { op.result = 'handoff'; handoff('Pidió hablar con una persona al final de las preguntas del préstamo'); return { state: s, out, events }; }
    if (['B09', 'I09', 'S09', 'L10'].includes(q)) op.result = value === 'YES' ? 'consult' : 'later';
    if (q === 'L10' && value === 'YES') out.push(71);
    if (q === 'F01' && value === 'YES' && ctx.loan !== false && !s.ops.some((o) => o.kind === 'loan')) s.ops.splice(s.cur + 1, 0, loanFromRe(op));
  }

  const next = nextQ(s, ctx);
  if (next === 'END') {
    s.done = true; s.q = null;
    s.outcome = s.ops.some((o) => o.result === 'consult') ? 'qualified' : 'later';
    out.push(s.outcome === 'qualified' ? 52 : 53);
    events.push({ type: 'finish', outcome: s.outcome });
  } else ask(next);
  return { state: s, out, events };
}

/** Renders a text id in the client's language with the company name. */
export function renderText(id, lang = 'es', s = getSettings(), biz = null) {
  const t = textList(s).find((x) => x.id === id);
  let text = (lang === 'en' ? t.en : t.es) || t.es;
  const b = brand(s);
  if (biz === 'loan' && SHARED.includes(id)) text = text.replace(/\{empresa\}/g, '{empresa_tvl}').replace(/\{asistente\}/g, '{asistente_tvl}'); // shared texts (e.g. the 24 h reminder) speak for the business of the conversation
  const nmls = b.advisorNmls || (s.company_nmls || '').trim();
  return text.replace(/\{asistente\}/g, botName('re', s)).replace(/\{asistente_tvl\}/g, botName('loan', s))
    .replace(/\{empresa\}/g, b.realestate).replace(/\{empresa_tvl\}/g, b.company)
    .replace(/\{nmls\}/g, nmls ? ` · NMLS #${nmls}` : '').replace(/\{agendar\}/g, `${config.publicUrl}/agendar`);
}

// ---------- what goes into the loan (financing intake) ----------
const TIMELINE = { P1: 'Lo antes posible', P2: '1–3 meses', P3: '3–6 meses', P4: 'Explorando' };
const DOWN_PCT = { U5: 3, '5_10': 7, '10_20': 15, '20P': 25 };
/** Loan fields, a readable summary and the lead score from the financing answers. */
export function loanData(op) {
  const a = op.a;
  const L = (q) => (a[q] != null ? (Q[q].opts ? label(q, a[q]) : a[q]) : null);
  const occupancy = a.L02 === 'INV' ? 'investment' : a.L02 === 'SECOND' ? 'second' : 'primary';
  const purpose = a.L01 === 'REFI' ? 'refi' : a.L01 === 'CASHOUT' ? 'cashout' : 'purchase';
  let program = 'conventional';
  if (a.L01 === 'FLIP') program = 'fixflip';
  else if (a.L01 === 'CONST') program = 'construction';
  else if (occupancy === 'investment') program = 'dscr';
  else if (purpose !== 'purchase') program = a.L06 === 'SELF' ? 'bankstatement' : 'refi';
  else if (a.L06 === 'SELF') program = 'bankstatement';
  else if (a.L05 === 'U5') program = 'fha';
  const st = String(a.L03 || '').trim();
  const state = /^[A-Za-z]{2}$/.test(st) ? st.toUpperCase() : null;
  const lines = [['Para qué', L('L01')], ['Ocupación', L('L02')], ['Estado', a.L03], ['Precio o valor', L('L04')], ['Pago inicial', L('L05')], ['Ingresos', L('L06')],
    ['Propiedad identificada', L('L07')], ['Agente de bienes raíces', L('L08')], ['Quiere agente nuestro', L('L08b')], ['Plazo', L('L09')], ['Llamada', L('L10')]].filter(([, v]) => v != null);
  const score = scoreLead({ timeline: TIMELINE[a.L09] || '', purpose, price: DOWN_PCT[a.L05] ? 100 : 0, down_payment: DOWN_PCT[a.L05] || 0, employment: a.L06 ? 'x' : '', phone: 'x', has_realtor: a.L08 === 'YES' ? 'sí' : '' });
  return { program, purpose, occupancy, property_state: state, summary: lines.map(([k, v]) => `${k}: ${v}`).join('\n'), score };
}

// ---------- what goes into the opportunity ----------
const PRIORITY = { P1: 'P1 · menos de 30 días', P2: 'P2 · 1–3 meses', P3: 'P3 · 3–6 meses o más', P4: 'P4 · explorando' };
const OBJ = { FLIP: 'Fix & Flip', RENT: 'Inversión renta largo plazo', STR: 'Renta corto plazo', NEW: 'Nueva construcción' };
const PTYPE = { HOUSE: 'Casa unifamiliar', TOWN: 'Townhouse', CONDO: 'Condo', SFR: 'Casa unifamiliar', '2_4': 'Multifamily 2-4', '5P': 'Multifamily 5+', LAND: 'Terreno' };
const BUDGET = { U300: [null, 300000], '300_500': [300000, 500000], '500P': [500000, null], U250: [null, 250000], '250_500': [250000, 500000], '500_1M': [500000, 1000000], '1MP': [1000000, null] };

/** Deal data (TVRE fields) from one operation's answers. */
export function opData(op) {
  const a = op.a, d = {};
  const L = (q) => (a[q] != null ? (Q[q].opts ? label(q, a[q]) : a[q]) : undefined);
  const set = (k, v) => { if (v != null && v !== '') d[k] = v; };
  const route = routeOf(op);
  set('tipo_operacion', route === 'SELL' ? 'Vendedor' : route === 'BUY_INV' ? 'Inversionista' : 'Comprador');
  set('ruta_asistente', { BUY_HOME: 'Comprador de vivienda', BUY_INV: 'Comprador inversionista', SELL: op.profile === 'INV' ? 'Vendedor inversionista' : 'Vendedor de vivienda' }[route]);
  if (route === 'BUY_HOME') {
    set('objetivo', 'Vivienda principal');
    if (a.B01) set('primer_comprador', a.B01 === 'FIRST' ? 'Sí' : 'No');
    set('tipo_comprador', L('B01'));
    set('zona_interes', a.B02);
    set('rango_presupuesto', L('B03'));
    set('tipo_propiedad', PTYPE[a.B04]); set('tipo_buscado', L('B04'));
    set('habitaciones', a.B05);
    set('forma_pago', L('B06'));
    if (a.B06 === 'CASH') set('financiamiento', 'Cash');
    if (a.B06 === 'PRE') set('preaprobacion_estado', 'Aprobada');
    if (a.B06 === 'HELP') set('preaprobacion_estado', 'No iniciada');
    set('plazo', L('B07')); set('prioridad', PRIORITY[a.B07]);
    set('requisitos', a.B08);
  } else if (route === 'BUY_INV') {
    const strat = a.I01 === 'SEVERAL' ? a.I01b : a.I01;
    set('estrategia', a.I01 === 'SEVERAL' ? `Varias (principal: ${label('I01', strat)})` : L('I01'));
    set('objetivo', OBJ[strat]);
    set('zona_interes', a.I02);
    set('rango_presupuesto', L('I03'));
    set('experiencia', L('I04'));
    set('forma_pago', L('I05'));
    if (a.I05 === 'CASH') set('financiamiento', 'Cash');
    set('plazo', L('I06')); set('prioridad', PRIORITY[a.I06]);
    set('tipo_propiedad', PTYPE[a.I07]); set('tipo_buscado', L('I07'));
    set('rendimiento', a.I08);
    const det = [['X32', 'Inmueble identificado'], ['X33', 'Dirección'], ['X34', 'Reforma'], ['X35', 'Objetivo del alquiler'], ['X36', 'Zona o destino'], ['X37', 'Terreno'], ['X38', 'Dirección del terreno'], ['X39', 'Construye para'], ['X40', 'Unidades'], ['X41', 'Uso del terreno']]
      .filter(([q]) => a[q] != null).map(([q, n]) => `${n}: ${L(q)}`).join(' · ');
    set('detalle_estrategia', det);
    set('direccion_propiedad', a.X33 || a.X38);
  } else {
    set('tipo_venta', L('S01'));
    if (a.S01 === 'LAND') set('tipo_propiedad', 'Terreno');
    set('direccion_propiedad', a.S02);
    set('ocupacion', L('S03'));
    set('condicion', L('S04'));
    set('precio_esperado', a.S05);
    set('plazo', L('S06')); set('prioridad', PRIORITY[a.S06]);
    set('motivo_venta', L('S07'));
    set('agente_actual', L('S08'));
  }
  const bp = BUDGET[a.B03 || a.I03];
  if (bp) { if (bp[0]) d.presupuesto_min = bp[0]; if (bp[1]) d.presupuesto_max = bp[1]; }
  if (a.F01) set('quiere_financiamiento', a.F01 === 'YES' ? 'Sí' : 'No');
  return d;
}

// ---------- live sessions ----------
const PLACEHOLDER = /^(whatsapp|messenger|instagram|sin nombre|lead facebook|cliente)$/i;
export const botSettings = (s = getSettings()) => ({
  on: bizOn('loan', s) || bizOn('re', s),
  onLoan: bizOn('loan', s), onRe: bizOn('re', s),
  nameLoan: botName('loan', s), nameRe: botName('re', s),
  channels: String(s.tvre_bot_channels ?? 'whatsapp,sms,messenger,instagram').split(',').filter(Boolean),
  keywords: String(s.tvre_bot_keywords ?? 'compra y venta, bienes raices, real estate, comprar o vender, vender mi casa, comprar casa, quiero vender, quiero invertir').split(',').map((k) => norm(k)).filter(Boolean),
  loanKeywords: String(s.tvre_bot_loan_keywords ?? 'prestamo, hipoteca, refinanciar, refinanciamiento, preaprobacion, pre aprobacion, precalificar, dscr, cash out, mortgage, loan, refinance, pre-approval').split(',').map((k) => norm(k)).filter(Boolean),
  waitH: Math.min(72, Math.max(1, Number(s.tvre_bot_wait_h) || 4)),
  maxReminders: Math.min(5, Math.max(0, Number(s.tvre_bot_reminders ?? 2))),
  askLang: s.tvre_bot_ask_lang !== '0',
  tplEs: s.tvre_bot_tpl_es || '', tplEn: s.tvre_bot_tpl_en || '',
  tplLoanEs: s.tvre_bot_tpl_loan_es || '', tplLoanEn: s.tvre_bot_tpl_loan_en || '',
});
/** True when at least one of the two businesses is on with all its texts approved. */
export const botActive = (s = getSettings()) => bizActive('loan', s) || bizActive('re', s);
// test numbers: the team's own phones, answered even while a business is off or its texts are pending
const digits = (x) => String(x || '').replace(/\D/g, '').slice(-10);
export const testPhones = (s = getSettings()) => String(s.tvre_bot_test_phones || '').split(',').map(digits).filter((d) => d.length === 10);
export const isTestSender = (sender, s = getSettings()) => { const d = digits(toOf(String(sender || ''))); return d.length === 10 && testPhones(s).includes(d); };
/** Whether a business answers this sender: its switch is on and approved, or the sender is a test number. */
export const activeFor = (biz, sender, s = getSettings()) => bizActive(biz, s) || (isTestSender(sender, s) && (biz === 'loan' || brand(s).modules.realestate));
/** Which business a first message opens by keywords, whether or not it is on. */
export function rawTrigger(body, cfg = botSettings()) {
  if (hasAny(body, cfg.loanKeywords)) return 'loan';
  if (hasAny(body, cfg.keywords)) return brand().modules.realestate ? 're' : 'loan';
  return null;
}

const getSession = (sender) => db.prepare('SELECT * FROM tvre_bot WHERE sender = ?').get(sender);
const saveSession = (id, f) => {
  const keys = Object.keys(f);
  db.prepare(`UPDATE tvre_bot SET ${keys.map((k) => `${k} = @${k}`).join(', ')}, updated_at = datetime('now') WHERE id = @id`).run({ ...f, id });
};
const clientName = (bid) => { const b = bid && db.prepare('SELECT first_name, last_name FROM borrowers WHERE id = ?').get(bid); return b && !PLACEHOLDER.test(b.first_name) ? `${b.first_name} ${b.last_name || ''}`.trim() : null; };

function contextFor(sess) {
  const b = sess.borrower_id ? db.prepare('SELECT first_name, email, phone FROM borrowers WHERE id = ?').get(sess.borrower_id) : null;
  return {
    sms: sess.channel === 'sms',
    needName: !b || PLACEHOLDER.test(b.first_name || ''),
    needContact: ['messenger', 'instagram'].includes(sess.channel) && !(b?.phone || b?.email),
    askLang: botSettings().askLang,
    re: activeFor('re', sess.sender),
    loan: activeFor('loan', sess.sender),
  };
}
const toOf = (sender) => (sender.includes(':') ? sender.split(':').slice(1).join(':') : sender);

async function sendTexts(sess, ids, lang) {
  if (!ids.length) return;
  const b = sess.borrower_id ? db.prepare('SELECT opt_out FROM borrowers WHERE id = ?').get(sess.borrower_id) : null;
  if (b?.opt_out && !ids.every((i) => i === 57)) return;
  const biz = bizOf(parseJson(getSession(sess.sender)?.state, {}));
  const body = ids.map((i) => renderText(i, lang, undefined, biz)).join('\n\n');
  const r = await sendMessage({ loanId: sess.loan_id, channel: sess.channel, to: toOf(sess.sender), body });
  db.prepare('UPDATE messages SET sender = ? WHERE id = ?').run(biz === 'loan' ? 'tvl-bot' : 'tvre-bot', r.id);
  if (sess.loan_id) db.prepare("UPDATE activities SET actor = ? WHERE id = (SELECT MAX(id) FROM activities WHERE loan_id = ? AND actor = 'Automatización')").run(biz === 'loan' ? 'Asistente de préstamos' : 'Asistente de bienes raíces', sess.loan_id);
  saveSession(sess.id, { last_out_at: new Date().toISOString().slice(0, 19).replace('T', ' ') });
  return r;
}

const tvrePipeline = () => db.prepare("SELECT id FROM pipelines WHERE kind = 'tvre' ORDER BY id LIMIT 1").get()?.id;
const stageKey = (pid, key) => db.prepare('SELECT id FROM pipeline_stages WHERE pipeline_id = ? AND key = ?').get(pid, key)?.id
  ?? db.prepare('SELECT id FROM pipeline_stages WHERE pipeline_id = ? ORDER BY position, id LIMIT 1').get(pid)?.id;
const ROUTE_LABEL = { BUY_HOME: 'compra de vivienda', BUY_INV: 'compra de inversión', SELL: 'venta' };

function dealOwner(sess, route) {
  const lo = sess.loan_id ? db.prepare('SELECT lo_id FROM loans WHERE id = ?').get(sess.loan_id)?.lo_id : null;
  return lo || assignLead({ program: route === 'BUY_INV' ? 'dscr' : null }) || db.prepare("SELECT id FROM users WHERE active = 1 AND role = 'admin' ORDER BY id LIMIT 1").get()?.id || null;
}
function addTask(dealId, ownerId, title, priority = 'normal', notes = null) {
  db.prepare("INSERT INTO tasks (deal_id, title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,date('now'),?,?,1)").run(dealId, title.slice(0, 200), notes, priority, ownerId ?? null);
  if (dealId) dealEvent(dealId, 'auto', `Tarea creada: ${title}`);
}

function enterStages(dealIds) {
  for (const id of dealIds.filter(Boolean)) {
    const d = db.prepare('SELECT stage_id, data FROM deals WHERE id = ?').get(id);
    if (!d || parseJson(d.data, {}).etapa_iniciada) continue;
    mergeData(id, { etapa_iniciada: 1 });
    try { enterDealStage(id, d.stage_id, null); } catch (e) { console.error('TVRE stage', e.message); }
  }
}

/** Applies the engine's events to the CRM: opportunities, field values, tasks and notifications. */
function applyEvents(sess, state, events) {
  const pid = tvrePipeline();
  const deals = parseJson(sess.deal_ids, []);
  const name = state.id.name || clientName(sess.borrower_id) || 'Cliente';
  for (const ev of events) {
    if (ev.route === 'LOAN' || (ev.index != null && state.ops[ev.index]?.kind === 'loan')) { applyLoan(sess, state, ev, name, pid, deals); continue; }
    if (ev.type === 'op' && pid && !deals[ev.index]) {
      const op = state.ops[ev.index];
      const owner = dealOwner(sess, ev.route);
      const stage = stageKey(pid, 'nuevo');
      const data = { ...opData(op), fuente_asistente: `Asistente ${sess.channel}`, estado_asistente: 'En calificación' };
      const id = Number(db.prepare('INSERT INTO deals (pipeline_id, stage_id, title, borrower_id, owner_id, data, loan_id) VALUES (?,?,?,?,?,?,?)')
        .run(pid, stage, `${name} · ${ROUTE_LABEL[ev.route]}`, sess.borrower_id, owner, JSON.stringify(data), sess.loan_id).lastInsertRowid);
      dealEvent(id, 'created', `Creada por el asistente de WhatsApp (${ROUTE_LABEL[ev.route]})`);
      // the stage's own automations run when the intake ends (name known, no duplicate "first contact" task meanwhile)
      deals[ev.index] = id;
      if (deals.length === 2 && deals[0] && deals[1]) for (const [x, y] of [[deals[0], deals[1]], [deals[1], deals[0]]]) mergeData(x, { operacion_vinculada: `#${y}` });
    }
    if (ev.type === 'answer' && deals[ev.index]) {
      mergeData(deals[ev.index], opData(state.ops[ev.index]));
      if (ev.q === 'F01' && ev.value === 'YES') {
        const lo = sess.loan_id ? db.prepare('SELECT lo_id FROM loans WHERE id = ?').get(sess.loan_id)?.lo_id : null;
        addTask(deals[ev.index], lo || dealOwner(sess), `💰 ${name} quiere ayuda con la preaprobación`, 'high',
          `Lo pidió en el asistente de WhatsApp. ⚖️ RESPA: entrega la divulgación de Affiliated Business Arrangement (AfBA) antes de referirlo; el cliente puede elegir cualquier lender.`);
      }
    }
  }
  const owner = deals.find(Boolean) ? db.prepare('SELECT owner_id FROM deals WHERE id = ?').get(deals.find(Boolean))?.owner_id : dealOwner(sess);
  for (const ev of events) {
    if (ev.type === 'handoff') {
      const d = deals[state.cur] || deals.find(Boolean) || null;
      if (d) mergeData(d, { estado_asistente: ev.representation ? 'Revisar representación (otro agente)' : 'Atiende una persona' });
      const title = ev.representation ? `⚖️ Revisar representación de ${name} antes de continuar` : `👤 ${name} necesita a una persona`;
      if (d) addTask(d, owner, title, 'high', ev.reason);
      else if (sess.loan_id) db.prepare("INSERT INTO tasks (loan_id, title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,date('now'),'high',?,1)").run(sess.loan_id, title, ev.reason, owner ?? null);
      if (owner) notifyUser(owner, { title, body: ev.reason, url: sess.loan_id ? `/inbox?loan=${sess.loan_id}` : '/pipeline' });
      if (sess.loan_id) logActivity(sess.loan_id, 'note', `🏠 Asistente TVRE: pasó la conversación a una persona. Motivo: ${ev.reason}`, { actor: 'Asistente TVRE' });
    }
    if (ev.type === 'finish') {
      state.ops.forEach((op, i) => {
        if (op.kind === 'loan') return finishLoan(sess, op, name);
        const d = deals[i];
        if (!d) return;
        const route = routeOf(op);
        const p1 = (op.a.B07 || op.a.I06 || op.a.S06) === 'P1';
        if (op.result === 'consult') {
          mergeData(d, { estado_asistente: 'Calificado · quiere consulta' });
          const title = route === 'SELL' ? `🏡 Preparar CMA y agendar consulta con ${name}` : route === 'BUY_INV' ? `📈 Analizar Buy Box y agendar consulta con ${name}` : `📅 Agendar consulta con ${name} (búsqueda de vivienda)`;
          addTask(d, owner, title, p1 ? 'high' : 'normal');
        } else mergeData(d, { estado_asistente: 'Seguimiento · respondió “Después”' });
      });
      if (owner && deals.find(Boolean)) notifyUser(owner, { title: `🏠 ${name} completó el asistente`, body: ev.outcome === 'qualified' ? 'Quiere una consulta: revisa la oportunidad y agenda.' : 'Respondió “Después”: queda en seguimiento.', url: deals.find(Boolean) && pid ? `/pipeline?p=${pid}&deal=${deals.find(Boolean)}` : '/pipeline' });
      if (sess.loan_id) logActivity(sess.loan_id, 'note', `🏠 Asistente TVRE: terminó las preguntas (${ev.outcome === 'qualified' ? 'quiere consulta' : 'seguimiento más adelante'}).`, { actor: 'Asistente TVRE' });
    }
    if (ev.type === 'optout') {
      if (sess.borrower_id) { db.prepare('UPDATE borrowers SET opt_out = 1 WHERE id = ?').run(sess.borrower_id); recordConsent({ borrowerId: sess.borrower_id, granted: false, text: 'El cliente pidió no recibir más mensajes (STOP) al asistente.', actor: 'Cliente' }); }
      for (const d of deals.filter(Boolean)) mergeData(d, { estado_asistente: 'De baja (pidió no recibir mensajes)' });
    }
  }
  if (state.id.name && sess.borrower_id) {
    const b = db.prepare('SELECT first_name FROM borrowers WHERE id = ?').get(sess.borrower_id);
    if (b && PLACEHOLDER.test(b.first_name)) {
      const [first, ...rest] = state.id.name.split(/\s+/);
      db.prepare('UPDATE borrowers SET first_name = ?, last_name = ? WHERE id = ?').run(first.slice(0, 60), rest.join(' ').slice(0, 80), sess.borrower_id);
      for (const d of deals.filter(Boolean)) db.prepare("UPDATE deals SET title = replace(title, 'Cliente · ', ?) WHERE id = ?").run(`${state.id.name} · `, d);
    }
  }
  if (state.id.contact && sess.borrower_id) {
    const c = state.id.contact;
    if (/@/.test(c)) db.prepare('UPDATE borrowers SET email = COALESCE(email, ?) WHERE id = ?').run(c.match(/[^\s@]+@[^\s@]+\.[^\s@]+/)?.[0] || null, sess.borrower_id);
    else if (c.replace(/\D/g, '').length >= 10) db.prepare('UPDATE borrowers SET phone = COALESCE(phone, ?) WHERE id = ?').run(c.replace(/[^\d+]/g, ''), sess.borrower_id);
  }
  if (state.id.lang && sess.borrower_id) db.prepare('UPDATE borrowers SET language = ? WHERE id = ?').run(state.id.lang, sess.borrower_id);
  if (events.some((e) => ['finish', 'handoff', 'optout'].includes(e.type))) enterStages(deals);
  return deals;
}
/** Financing intake: creates or updates the client's loan lead with the answers (only while it is still a lead). */
function ensureLoan(sess, name) {
  if (sess.loan_id) return sess.loan_id;
  let bid = sess.borrower_id;
  if (!bid) {
    const [first, ...rest] = (name === 'Cliente' ? 'WhatsApp' : name).split(/\s+/);
    const phone = ['whatsapp', 'sms'].includes(sess.channel) ? toOf(sess.sender) : null;
    bid = Number(db.prepare('INSERT INTO borrowers (first_name, last_name, phone, source) VALUES (?,?,?,?)').run(first, rest.join(' '), phone, `Asistente ${sess.channel}`).lastInsertRowid);
  }
  const lo = assignLead({ program: 'conventional' }) || db.prepare("SELECT id FROM users WHERE active = 1 AND role IN ('lo','admin') ORDER BY role = 'lo' DESC, id LIMIT 1").get()?.id || null;
  const loanId = createLoan({ borrower_id: bid, program: 'conventional', purpose: 'purchase', lo_id: lo, source: `Asistente ${sess.channel}` }, lo);
  saveSession(sess.id, { loan_id: loanId, borrower_id: bid });
  sess.loan_id = loanId; sess.borrower_id = bid;
  return loanId;
}
function applyLoan(sess, state, ev, name, pid, deals) {
  const op = state.ops[ev.index ?? state.cur];
  if (!op) return;
  if (ev.type === 'op' || ev.type === 'answer') {
    const loanId = ensureLoan(sess, name);
    const l = db.prepare('SELECT stage, status FROM loans WHERE id = ?').get(loanId);
    const d = loanData(op);
    if (l && l.stage === 'lead' && l.status === 'active') {
      db.prepare("UPDATE loans SET program = ?, purpose = ?, occupancy = ?, property_state = COALESCE(?, property_state), lead_score = ?, updated_at = datetime('now') WHERE id = ?")
        .run(d.program, d.purpose, d.occupancy, d.property_state, d.score, loanId);
    }
    if (ev.type === 'answer' && ev.q === 'L08b' && ev.value === 'YES' && pid && brand().modules.realestate) {
      const stage = stageKey(pid, 'nuevo');
      const data = { tipo_operacion: op.a.L02 === 'INV' ? 'Inversionista' : 'Comprador', objetivo: op.a.L02 === 'INV' ? undefined : 'Vivienda principal', fuente: 'Lead to Loan',
        zona_interes: op.a.L03, fuente_asistente: `Asistente ${sess.channel}`, estado_asistente: 'Quiere agente (desde préstamos)' };
      const owner = dealOwner(sess, op.a.L02 === 'INV' ? 'BUY_INV' : 'BUY_HOME');
      const id = Number(db.prepare('INSERT INTO deals (pipeline_id, stage_id, title, borrower_id, owner_id, data, loan_id) VALUES (?,?,?,?,?,?,?)')
        .run(pid, stage, `${name} · compra (desde préstamos)`, sess.borrower_id, owner, JSON.stringify(data), loanId).lastInsertRowid);
      dealEvent(id, 'created', 'Creada por el asistente de WhatsApp: el cliente del préstamo quiere un agente');
      addTask(id, owner, `🏠 Conectar a ${name} con un agente para buscar la propiedad`, 'high',
        '⚖️ RESPA: entrega la divulgación de Affiliated Business Arrangement (AfBA); el cliente puede elegir cualquier agente.');
      deals.push(id);
    }
  }
}
function finishLoan(sess, op, name) {
  if (!sess.loan_id) return;
  const d = loanData(op);
  const l = db.prepare('SELECT lo_id FROM loans WHERE id = ?').get(sess.loan_id);
  logActivity(sess.loan_id, 'note', `💬 Precalificación por WhatsApp (asistente):\n${d.summary}\nPrograma sugerido: ${d.program} · Puntaje ${d.score}/100`, { actor: 'Asistente WhatsApp' });
  if (op.result === 'consult') {
    db.prepare("INSERT INTO tasks (loan_id, title, notes, due_date, priority, assigned_to, automated) VALUES (?,?,?,date('now'),?,?,1)")
      .run(sess.loan_id, `📞 Llamar a ${name}: precalificación por WhatsApp (pidió llamada)`, d.summary, op.a.L09 === 'P1' || d.score >= 65 ? 'high' : 'normal', l?.lo_id ?? null);
  }
  if (l?.lo_id) notifyUser(l.lo_id, { title: `💬 ${name} completó la precalificación por WhatsApp`, body: op.result === 'consult' ? 'Pidió una llamada: el link para agendar ya se le envió.' : 'Respondió “Después”: queda en seguimiento.', url: `/loans/${sess.loan_id}` });
}

function mergeData(dealId, patch) {
  const row = db.prepare('SELECT data FROM deals WHERE id = ?').get(dealId);
  if (!row) return;
  const d = { ...parseJson(row.data, {}), ...patch };
  db.prepare("UPDATE deals SET data = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(d), dealId);
}

const looksEnglish = (t) => /\b(buy|sell|real estate|house|home|invest|hello|hi|want|looking|loan|mortgage|refinance)\b/i.test(t) && !/\b(comprar|vender|casa|hola|quiero|invertir|prestamo|préstamo|hipoteca)\b/i.test(t);
const hasAny = (body, list) => { const t = ` ${norm(body)} `; return list.some((k) => t.includes(` ${k} `)); };
/** Which intake a message opens: 'loan', 're' (general menu) or null. Without the real-estate module every intake is a loan intake. */
function triggerOf(body, cfg, sender) {
  const t = rawTrigger(body, cfg);
  return t && activeFor(t, sender) ? t : null; // each business answers only while its own switch is on (or for a test number)
}
const matchesTrigger = (body, cfg, sender) => !!triggerOf(body, cfg, sender);
const nowSql = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const hoursAgo = (t) => (t ? (Date.now() - new Date(t.replace(' ', 'T') + 'Z').getTime()) / 36e5 : Infinity);

/** A person on the team wrote in this conversation after the assistant started: the assistant steps aside. */
function humanTookOver(sess) {
  if (!sess.loan_id) return false;
  return !!db.prepare("SELECT 1 FROM messages WHERE loan_id = ? AND direction = 'out' AND user_id IS NOT NULL AND created_at >= ?").get(sess.loan_id, sess.created_at);
}

/** Starts the assistant for a conversation (keyword or button in Conversaciones). Returns the session. */
export async function startBot({ loanId = null, channel, sender, lang = null, byUser = null, entry = null }) {
  const b = loanId ? db.prepare('SELECT b.id, b.language FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(loanId) : null;
  const st = newState(lang || b?.language || 'es', entry === 'loan' || !brand().modules.realestate ? 'loan' : null);
  if (st.entry === 'loan') st.ops[0].re = activeFor('re', sender); // can offer an agent while the real-estate assistant is on
  db.prepare(`INSERT INTO tvre_bot (sender, channel, loan_id, borrower_id, status, state, deal_ids, reminders, created_at, updated_at, last_in_at)
    VALUES (?,?,?,?,'active',?, '[]', 0, datetime('now'), datetime('now'), datetime('now'))
    ON CONFLICT(sender) DO UPDATE SET channel = excluded.channel, loan_id = excluded.loan_id, borrower_id = excluded.borrower_id, status = 'active', state = excluded.state,
      deal_ids = '[]', reminders = 0, created_at = datetime('now'), updated_at = datetime('now'), last_in_at = datetime('now'), handoff_reason = NULL`)
    .run(sender, channel, loanId, b?.id ?? null, JSON.stringify(st));
  const sess = getSession(sender);
  if (loanId) try { stopEnrollments(loanId, 'el asistente de bienes raíces atiende la conversación'); } catch { /* ignore */ }
  const r = advance(st, null, contextFor(sess));
  saveSession(sess.id, { state: JSON.stringify(r.state) });
  await sendTexts(sess, r.out, r.state.lang);
  const who = st.entry === 'loan' ? `💰 Asistente de préstamos (${botName('loan')})` : `🏠 Asistente de bienes raíces (${botName('re')})`;
  if (loanId) logActivity(loanId, 'note', `${who} iniciado${byUser ? ' por el equipo' : ''} (${channel}).`, byUser ? { userId: byUser } : { actor: who.slice(3) });
  return getSession(sender);
}

/**
 * Called for every inbound message (before the AI assistant). Returns true when the TVRE assistant handled it,
 * so the AI assistant and the automatic replies stay quiet.
 */
const locks = new Map();
export function botIncoming(args) {
  // one message at a time per conversation, so two quick messages never read the same state
  const prev = locks.get(args.sender) || Promise.resolve();
  const run = prev.catch(() => {}).then(() => handleIncoming(args));
  locks.set(args.sender, run);
  run.finally(() => { if (locks.get(args.sender) === run) locks.delete(args.sender); }).catch(() => {});
  return run;
}
async function handleIncoming({ loanId, channel, sender, body }) {
  if (!sender || !['whatsapp', 'sms', 'messenger', 'instagram'].includes(channel)) return false;
  let sess = getSession(sender);
  if (sess && loanId && !sess.loan_id) {
    const bid = db.prepare('SELECT borrower_id FROM loans WHERE id = ?').get(loanId)?.borrower_id ?? null;
    saveSession(sess.id, { loan_id: loanId, borrower_id: bid }); sess = getSession(sender);
  }
  const live = sess && ['active', 'paused'].includes(sess.status);
  if (live && humanTookOver(sess)) { saveSession(sess.id, { status: 'human', handoff_reason: 'Una persona del equipo respondió' }); return false; }
  if (sess?.status === 'human') return hoursAgo(sess.updated_at) < 72; // a person is handling it: keep the AI quiet for 3 days
  if (live) {
    const state = parseJson(sess.state, newState());
    if (!activeFor(bizOf(state), sender) && !OPT_OUT.test(body)) return false; // that business's switch was turned off
    const r = advance(state, body, { ...contextFor(sess), resume: sess.status === 'paused' });
    const deals = applyEvents(sess, r.state, r.events);
    const status = r.state.done ? ({ handoff: 'human', optout: 'optout' }[r.state.outcome] || 'done') : 'active';
    saveSession(sess.id, { state: JSON.stringify(r.state), deal_ids: JSON.stringify(deals), status, reminders: 0, last_in_at: nowSql(),
      ...(status === 'human' ? { handoff_reason: r.events.find((e) => e.type === 'handoff')?.reason || null } : {}) });
    await sendTexts(getSession(sender), r.out, r.state.lang);
    return true;
  }
  const cfg = botSettings();
  if (!cfg.channels.includes(channel) || OPT_OUT.test(body) || !matchesTrigger(body, cfg, sender)) return false;
  const b = loanId ? db.prepare('SELECT b.opt_out FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(loanId) : null;
  if (b?.opt_out) return false;
  await startBot({ loanId, channel, sender, lang: looksEnglish(body) ? 'en' : null, entry: triggerOf(body, cfg, sender) });
  return true;
}

/** True while the assistant owns this conversation (used to keep the automatic replies quiet). */
export function botOwns(sender, body = '') {
  const sess = sender && getSession(sender);
  if (sess && (['active', 'paused'].includes(sess.status) || (sess.status === 'human' && hoursAgo(sess.updated_at) < 72))) return true;
  const cfg = botSettings();
  return matchesTrigger(body, cfg, sender);
}

// ---------- reminders when the client stops answering ----------
async function sendWaTemplate(sess, lang) {
  const cfg = botSettings();
  const biz = bizOf(parseJson(sess.state, {}));
  const spec = (biz === 'loan' ? (lang === 'en' ? cfg.tplLoanEn : cfg.tplLoanEs) || cfg.tplLoanEs : '') || (lang === 'en' ? cfg.tplEn : cfg.tplEs) || cfg.tplEs;
  if (!spec) return false;
  const [name, code = lang === 'en' ? 'en_US' : 'es'] = spec.split('|').map((x) => x.trim());
  const { sendWhatsappTemplate } = await import('./meta.js');
  const ok = await sendWhatsappTemplate(toOf(sess.sender), name, code).then(() => true).catch((e) => { console.error('TVRE template:', e.message); return false; });
  db.prepare("INSERT INTO messages (loan_id, channel, recipient, body, status, user_id, direction, read_at, sender) VALUES (?,?,?,?,?,NULL,'out',datetime('now'),?)")
    .run(sess.loan_id, 'whatsapp', toOf(sess.sender), renderText(2, lang, undefined, biz), ok ? 'sent' : 'not_sent', biz === 'loan' ? 'tvl-bot' : 'tvre-bot');
  return ok;
}

export async function runBotReminders() {
  const s = getSettings();
  if (!botActive(s) && !testPhones(s).length) return 0;
  const cfg = botSettings();
  const { hour } = localNow(s.reminder_tz || 'America/New_York');
  if (hour < 9 || hour >= 20) return 0; // quiet hours (TCPA: never before 8 am or after 9 pm local)
  let n = 0;
  for (const sess of db.prepare("SELECT * FROM tvre_bot WHERE status = 'active'").all()) {
    if (humanTookOver(sess)) { saveSession(sess.id, { status: 'human', handoff_reason: 'Una persona del equipo respondió' }); continue; }
    if (hoursAgo(sess.last_out_at) < cfg.waitH || hoursAgo(sess.last_in_at) < cfg.waitH) continue;
    const b = sess.borrower_id ? db.prepare('SELECT opt_out FROM borrowers WHERE id = ?').get(sess.borrower_id) : null;
    if (b?.opt_out) { saveSession(sess.id, { status: 'optout' }); continue; }
    const state = parseJson(sess.state, newState());
    if (!activeFor(bizOf(state), sess.sender)) continue; // that business's assistant is off
    if (sess.reminders >= cfg.maxReminders || !state.q) {
      saveSession(sess.id, { status: 'paused' });
      for (const d of parseJson(sess.deal_ids, []).filter(Boolean)) mergeData(d, { estado_asistente: 'En pausa · sin respuesta' });
      enterStages(parseJson(sess.deal_ids, []));
      continue;
    }
    const inWindow = hoursAgo(sess.last_in_at) < 23.5;
    if (sess.channel === 'sms' || inWindow) {
      await sendTexts(sess, [state.q === 'Q01' ? profileText(state) : Q[state.q].text], state.lang); // re-asks the pending question
    } else if (sess.channel === 'whatsapp') {
      if (!(await sendWaTemplate(sess, state.lang))) { saveSession(sess.id, { status: 'paused' }); continue; }
      saveSession(sess.id, { last_out_at: nowSql() });
    } else { saveSession(sess.id, { status: 'paused' }); continue; } // Messenger / Instagram: no free messages after 24 h
    saveSession(sess.id, { reminders: sess.reminders + 1 });
    n += 1;
  }
  return n;
}

export function startBotScheduler() {
  const tick = () => runBotReminders().catch((e) => console.error('TVRE bot', e.message));
  setInterval(tick, 5 * 60e3).unref();
}

/** Assistant state of one conversation, for Conversaciones. */
export function botForLoan(loanId) {
  const sess = db.prepare('SELECT * FROM tvre_bot WHERE loan_id = ? ORDER BY updated_at DESC LIMIT 1').get(loanId);
  if (!sess) return null;
  const st = parseJson(sess.state, newState());
  return { status: sess.status, channel: sess.channel, sender: sess.sender, question: st.q ? (st.q === 'Q01' ? profileText(st) : Q[st.q].text) : null, reminders: sess.reminders, reason: sess.handoff_reason, deals: parseJson(sess.deal_ids, []).filter(Boolean), pipeline: tvrePipeline() || null, updated_at: sess.updated_at };
}
export function setBotStatus(loanId, status) {
  db.prepare('UPDATE tvre_bot SET status = ?, updated_at = datetime(\'now\') WHERE loan_id = ? AND status IN (\'active\',\'paused\',\'human\')').run(status, loanId);
}
