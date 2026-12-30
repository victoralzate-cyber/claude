// Lead funnels: niche landing pages that capture leads, plus automatic follow-up sequences
// that cover every lead from the first minute until years after closing.
import { db, getSettings } from './db.js';
import { recordConsent } from './compliance.js';
import { config } from './config.js';
import { STAGES } from './domain.js';
import { loanContext, renderTemplate, sendMessage, channelsAvailable } from './notify.js';
import { logActivity, loanHooks } from './loans.js';
import { sitePages, PAGE_LABELS } from './site.js';
import { PROGRAMS } from './domain.js';

const M = 1, H = 60, D = 1440;

// ---------------------------------------------------------------- landing pages
export const FUNNELS = [
  { slug: 'primera-casa', icon: 'home', goal: 'buy', program: 'fha', name: 'Primera casa',
    es: { title: 'Compra tu primera casa, aunque creas que todavía no puedes', sub: 'Programas desde 3.5% de down payment, ayuda para el pago inicial y crédito desde 580.', bullets: ['Descubre cuánto calificas en 2 minutos', 'Programas FHA, convencional 3% y ayudas de tu estado', 'Te acompañamos en español de principio a fin'],
      faq: [['¿Necesito 20% de down payment?', 'No. Hay programas desde 0% (VA/USDA), 3% y 3.5%, y ayudas que cubren parte del pago inicial.'], ['¿Esto afecta mi crédito?', 'No. La pre-calificación inicial no hace consulta de crédito.'], ['¿Qué documentos necesito?', 'Normalmente ID, 2 últimos talones de pago, W-2 de 2 años y estados de cuenta. Te damos la lista exacta.']] },
    en: { title: 'Buy your first home, even if you think you can’t yet', sub: 'Programs from 3.5% down, down payment assistance and credit from 580.', bullets: ['See how much you qualify for in 2 minutes', 'FHA, 3% conventional and state assistance programs', 'We guide you step by step'],
      faq: [['Do I need 20% down?', 'No. There are programs from 0% (VA/USDA), 3% and 3.5%, plus assistance for the down payment.'], ['Will this affect my credit?', 'No. The initial pre-qualification does not pull credit.'], ['What documents do I need?', 'Usually ID, last 2 pay stubs, 2 years of W-2s and bank statements. We send you the exact list.']] } },
  { slug: 'self-employed', icon: 'briefcase', goal: 'buy', program: 'bankstatement', employment: 'Self-employed / negocio propio', name: 'Self-employed / 1099',
    es: { title: '¿Trabajas por tu cuenta? Califica con tus estados de cuenta', sub: 'Sin taxes ni W-2: usamos 12 o 24 meses de depósitos bancarios o tus 1099.', bullets: ['Programas Bank Statement y 1099', 'Ideal para dueños de negocio, contratistas y choferes', 'Aprobación basada en tu flujo real de dinero'],
      faq: [['¿Necesito mis taxes?', 'No para Bank Statement: usamos 12–24 meses de estados de cuenta personales o del negocio.'], ['¿Cuánto down payment necesito?', 'Normalmente desde 10%, según tu crédito.'], ['¿Sirve si cobro en 1099?', 'Sí, hay un programa que usa solo tus 1099 de 1 o 2 años.']] },
    en: { title: 'Self-employed? Qualify with your bank statements', sub: 'No tax returns or W-2s: we use 12 or 24 months of deposits or your 1099s.', bullets: ['Bank Statement and 1099 programs', 'Great for business owners, contractors and drivers', 'Approval based on your real cash flow'],
      faq: [['Do I need tax returns?', 'Not for Bank Statement loans: we use 12–24 months of personal or business statements.'], ['How much down?', 'Usually from 10%, depending on credit.'], ['I’m paid on 1099, does it work?', 'Yes, there is a program that uses only your 1 or 2 years of 1099s.']] } },
  { slug: 'itin', icon: 'idcard', goal: 'buy', program: 'itin', employment: 'ITIN', name: 'Compra con ITIN',
    es: { title: 'Sí puedes comprar casa con tu número ITIN', sub: 'Préstamos para personas sin Social Security, con ingresos verificables.', bullets: ['No necesitas Social Security', 'Ingresos de trabajo propio o empleo', 'Proceso confidencial y en español'],
      faq: [['¿Mi información es confidencial?', 'Sí. Tus documentos se guardan cifrados y solo se usan para tu préstamo.'], ['¿Cuánto down payment necesito?', 'Normalmente desde 10–15%, según tu perfil.'], ['¿Necesito historial de crédito?', 'Ayuda tenerlo, pero hay opciones con crédito alternativo (renta, servicios).']] },
    en: { title: 'Yes, you can buy a home with your ITIN', sub: 'Home loans for borrowers without a Social Security number, with verifiable income.', bullets: ['No Social Security number needed', 'Self-employed or employee income', 'Confidential, bilingual process'],
      faq: [['Is my information confidential?', 'Yes. Your documents are stored encrypted and used only for your loan.'], ['How much down?', 'Usually from 10–15% depending on your profile.'], ['Do I need credit history?', 'It helps, but there are options with alternative credit (rent, utilities).']] } },
  { slug: 'veteranos', icon: 'shield', goal: 'buy', program: 'va', name: 'Veteranos (VA)',
    es: { title: 'Veterano: compra tu casa con 0% de down payment', sub: 'Tu beneficio VA: sin pago inicial, sin seguro hipotecario mensual y tasas competitivas.', bullets: ['0% de down payment', 'Sin PMI mensual', 'Te ayudamos a obtener tu COE'],
      faq: [['¿Quién califica?', 'Veteranos, militares activos, Guardia Nacional/Reserva y algunos cónyuges sobrevivientes.'], ['¿Qué es el COE?', 'Tu certificado de elegibilidad. Lo podemos pedir por ti.'], ['¿Puedo usarlo más de una vez?', 'Sí, el beneficio VA se puede reutilizar.']] },
    en: { title: 'Veterans: buy your home with 0% down', sub: 'Your VA benefit: no down payment, no monthly mortgage insurance and competitive rates.', bullets: ['0% down payment', 'No monthly PMI', 'We help you get your COE'],
      faq: [['Who qualifies?', 'Veterans, active duty, National Guard/Reserve and some surviving spouses.'], ['What is the COE?', 'Your Certificate of Eligibility. We can request it for you.'], ['Can I use it more than once?', 'Yes, the VA benefit can be reused.']] } },
  { slug: 'inversionistas', icon: 'trending', goal: 'invest', program: 'dscr', name: 'Inversionistas DSCR / Airbnb',
    es: { title: 'Financia tu próxima propiedad de renta con la renta, no con tus taxes', sub: 'Préstamos DSCR para renta a largo plazo y Airbnb, a tu nombre o a nombre de tu LLC.', bullets: ['Califica con el ingreso de la propiedad', 'Cierra a nombre de tu LLC', 'Short-term y long-term rental, 1–4 unidades y multifamily'],
      faq: [['¿Qué es DSCR?', 'La relación entre la renta y el pago. Si la renta cubre el pago, la propiedad se “paga sola”.'], ['¿Cuánto down payment?', 'Normalmente desde 20–25%.'], ['¿Sirve para Airbnb?', 'Sí, hay programas que usan proyecciones de renta a corto plazo.']] },
    en: { title: 'Finance your next rental with the rent, not your tax returns', sub: 'DSCR loans for long-term and Airbnb rentals, in your name or your LLC.', bullets: ['Qualify with the property’s income', 'Close in your LLC', 'Short- and long-term rentals, 1–4 units and multifamily'],
      faq: [['What is DSCR?', 'The ratio of rent to payment. If rent covers the payment, the property “pays for itself”.'], ['How much down?', 'Usually from 20–25%.'], ['Does it work for Airbnb?', 'Yes, some programs use short-term rental projections.']] } },
  { slug: 'fix-flip', icon: 'hammer', goal: 'flip', program: 'fixflip', name: 'Fix & Flip / Construcción',
    es: { title: 'Capital rápido para Fix & Flip y construcción', sub: 'Financiamos compra + remodelación, y nueva construcción, con cierres rápidos.', bullets: ['Hasta 90% de compra y 100% de rehab*', 'Basado en el ARV de la propiedad', 'Para principiantes e inversionistas con experiencia'],
      faq: [['¿Necesito experiencia?', 'Ayuda, pero hay programas para tu primer flip.'], ['¿Qué tan rápido cierran?', 'Normalmente entre 10 y 21 días.'], ['¿Financian la remodelación?', 'Sí, en desembolsos (draws) a medida que avanza la obra.']] },
    en: { title: 'Fast capital for Fix & Flip and construction', sub: 'We finance purchase + rehab and ground-up construction, with fast closings.', bullets: ['Up to 90% of purchase and 100% of rehab*', 'Based on the property’s ARV', 'For first-time and experienced investors'],
      faq: [['Do I need experience?', 'It helps, but there are programs for your first flip.'], ['How fast can you close?', 'Usually 10 to 21 days.'], ['Do you finance the rehab?', 'Yes, through draws as the work progresses.']] } },
  { slug: 'refinanciamiento', icon: 'refresh', goal: 'refi', program: 'refi', name: 'Refinanciamiento / Cash-out',
    es: { title: 'Baja tu pago o convierte tu equity en efectivo', sub: 'Refinancia para bajar tasa, quitar el PMI, pagar deudas o invertir en tu próxima propiedad.', bullets: ['Cash-out para deudas, remodelación o inversión', 'Rate & term para bajar tu pago', 'Te mostramos el número real antes de decidir'],
      faq: [['¿Cuánto equity puedo sacar?', 'Normalmente hasta 80% del valor de la casa, menos lo que debes.'], ['¿Cuándo conviene refinanciar?', 'Cuando el ahorro mensual recupera los costos en un tiempo razonable. Te hacemos el cálculo.'], ['¿Sirve para propiedades de inversión?', 'Sí, incluso con DSCR a nombre de tu LLC.']] },
    en: { title: 'Lower your payment or turn your equity into cash', sub: 'Refinance to lower your rate, remove PMI, pay off debt or invest in your next property.', bullets: ['Cash-out for debt, remodeling or investing', 'Rate & term to lower your payment', 'See the real numbers before you decide'],
      faq: [['How much equity can I take?', 'Usually up to 80% of the home’s value minus what you owe.'], ['When does refinancing make sense?', 'When the monthly savings recover the costs in a reasonable time. We run the numbers for you.'], ['Does it work for investment properties?', 'Yes, including DSCR in your LLC.']] } },
  { slug: 'credito', icon: 'gauge', goal: 'buy', program: 'fha', sequence: 'credito', name: 'Plan de crédito',
    es: { title: '¿Tu crédito no está listo? Te damos un plan gratis para comprar en 90 días', sub: 'Te decimos qué mejorar, en qué orden y cuándo vas a estar listo para comprar.', bullets: ['Plan personalizado de 90 días', 'Tips semanales para subir tu puntaje', 'Te avisamos cuando ya calificas'],
      faq: [['¿Cuesta algo?', 'No. Es parte de nuestra asesoría.'], ['¿Desde qué puntaje se puede comprar?', 'Con FHA, desde 580 con 3.5% de down (y en algunos casos 500 con 10%).'], ['¿Esto afecta mi crédito?', 'No hacemos consulta de crédito sin tu autorización.']] },
    en: { title: 'Credit not ready? Get a free plan to buy in 90 days', sub: 'We tell you what to fix, in what order, and when you’ll be ready to buy.', bullets: ['Personalized 90-day plan', 'Weekly tips to raise your score', 'We let you know when you qualify'],
      faq: [['Does it cost anything?', 'No. It is part of our service.'], ['What score do I need?', 'With FHA, from 580 with 3.5% down (and sometimes 500 with 10%).'], ['Will this affect my credit?', 'We never pull credit without your authorization.']] } },
  { slug: 'realtors', icon: 'handshake', partner: true, name: 'Alianza con Realtors',
    es: { title: 'Realtor: cierra más rápido con un Loan Officer que sí responde', sub: 'Pre-aprobaciones el mismo día, actualizaciones automáticas de cada etapa y programas para todo tipo de cliente.', bullets: ['Pre-aprobación y carta el mismo día', 'Portal de aliado con el estado de cada cliente', 'Programas para ITIN, self-employed, inversionistas y primerizos'],
      faq: [['¿Cómo me entero del avance?', 'Recibes updates automáticos en cada etapa y tienes un portal con todos tus clientes.'], ['¿Atienden en español?', 'Sí, a tus clientes y a ti, en español o inglés.'], ['¿Hacen co-marketing?', 'Sí: talleres para compradores, open houses y contenido para redes.']] },
    en: { title: 'Realtor: close faster with a Loan Officer who actually answers', sub: 'Same-day pre-approvals, automatic stage updates and programs for every type of buyer.', bullets: ['Same-day pre-approval letters', 'Partner portal with every client’s status', 'ITIN, self-employed, investor and first-time buyer programs'],
      faq: [['How do I get updates?', 'Automatic updates at every stage plus a portal with all your clients.'], ['Do you work in Spanish?', 'Yes, with you and your clients, in Spanish or English.'], ['Do you co-market?', 'Yes: homebuyer workshops, open houses and social content.']] } },
];
const BUILTIN = new Set(FUNNELS.map((f) => f.slug));
export const FUNNEL_ICONS = ['home', 'briefcase', 'idcard', 'shield', 'trending', 'hammer', 'refresh', 'gauge', 'handshake'];
export const FUNNEL_GOALS = { buy: 'Comprar casa', invest: 'Invertir / renta', flip: 'Fix & Flip / construcción', refi: 'Refinanciar' };
const clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const clipLong = (v, n) => String(v ?? '').trim().slice(0, n);
function normCopy(c = {}, base = {}) {
  const list = (v, fb) => (Array.isArray(v) ? v : fb || []);
  return {
    title: clip(c.title ?? base.title, 140), sub: clipLong(c.sub ?? base.sub, 320), cta: clip(c.cta ?? base.cta, 40),
    bullets: list(c.bullets, base.bullets).map((b) => clip(b, 140)).filter(Boolean).slice(0, 6),
    faq: list(c.faq, base.faq).map((x) => [clip(x?.[0], 160), clipLong(x?.[1], 700)]).filter((x) => x[0] && x[1]).slice(0, 10),
  };
}
/** Clean what the CRM sends for a funnel page; `base` is the built-in page (or the current one) it starts from. */
export function normFunnel(d = {}, base = {}) {
  const partner = !!base.partner;
  return {
    name: clip(d.name ?? base.name, 80) || 'Embudo nuevo',
    icon: FUNNEL_ICONS.includes(d.icon) ? d.icon : base.icon || 'home',
    goal: partner ? undefined : FUNNEL_GOALS[d.goal] ? d.goal : base.goal || 'buy',
    program: partner ? undefined : PROGRAMS[d.program] ? d.program : base.program || 'conventional',
    employment: partner ? undefined : clip(d.employment ?? base.employment, 60) || undefined,
    sequence: partner ? undefined : d.sequence === '' ? undefined : seqByKey(d.sequence) ? d.sequence : base.sequence,
    image: typeof d.image === 'string' && /^\/web\/assets\/img\/funnel-[a-z0-9-]+\.(jpg|png|webp)$/.test(d.image) ? d.image : d.image === '' ? '' : base.image || '',
    partner: partner || undefined,
    es: normCopy(d.es, base.es), en: normCopy(d.en, base.en),
  };
}
const pageRows = () => db.prepare('SELECT * FROM funnel_pages ORDER BY created_at, slug').all();
/** Every landing funnel: the built-in ones (with the team's edits) and the team's own. */
export function allFunnels() {
  const rows = pageRows();
  const edits = Object.fromEntries(rows.filter((r) => r.builtin).map((r) => [r.slug, r]));
  const built = FUNNELS.map((f) => {
    const r = edits[f.slug];
    return r ? { ...f, ...normFunnel(JSON.parse(r.data || '{}'), f), slug: f.slug, builtin: true, edited: true, updated_at: r.updated_at } : { ...f, builtin: true, edited: false };
  });
  const own = rows.filter((r) => !r.builtin).map((r) => ({ ...normFunnel(JSON.parse(r.data || '{}')), slug: r.slug, builtin: false, edited: true, created_by: r.created_by_name, updated_at: r.updated_at }));
  return [...built, ...own];
}
export const funnelBySlug = (s) => allFunnels().find((f) => f.slug === s);
export const builtinFunnel = (s) => FUNNELS.find((f) => f.slug === s);
export const isBuiltinFunnel = (s) => BUILTIN.has(s);
export const slugOk = (s) => /^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(s);
export function freeFunnelSlug(name) {
  const base = String(name || 'embudo').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'embudo';
  let s = base.length >= 3 ? base : `embudo-${base}`, i = 2;
  while (BUILTIN.has(s) || db.prepare('SELECT 1 FROM funnel_pages WHERE slug = ?').get(s)) s = `${base}-${i++}`;
  return s;
}
export function saveFunnelPage(slug, data, byName) {
  db.prepare(`INSERT INTO funnel_pages (slug, builtin, data, created_by_name) VALUES (?,?,?,?)
    ON CONFLICT(slug) DO UPDATE SET data = excluded.data, updated_at = datetime('now')`).run(slug, BUILTIN.has(slug) ? 1 : 0, JSON.stringify(data), byName || null);
}

/** Switched-off landing pages and guides live in settings as comma lists (funnels_off, guides_off). */
export const offList = (key) => String(db.prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value || '').split(',').filter(Boolean);
export const isOff = (key, slug) => offList(key).includes(slug);
export function setOff(key, slug, active) {
  const list = new Set(offList(key));
  if (active) list.delete(slug); else list.add(slug);
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, [...list].join(','));
}

// ---------------------------------------------------------------- follow-up sequences
// keep: stages in which the sequence keeps running (it stops when the loan moves elsewhere).
// stopOnReply: stops as soon as the client answers (a person takes over). next: sequence that follows when it ends.
export const SEQUENCES = [
  { key: 'nuevo_lead', name: 'Respuesta inmediata + 14 días', icon: 'zap', trigger: 'Lead nuevo (formularios, embudos, Facebook/Instagram, mensajes directos)', keep: ['lead'], stopOnReply: true, next: 'nutricion',
    goal: 'Contactar al lead en menos de 5 minutos y hacer 12 toques en 14 días hasta lograr la primera conversación.' },
  { key: 'nutricion', name: 'Nutrición de largo plazo (12 meses)', icon: 'sprout', trigger: 'Lead que no respondió en 14 días, puesto en pausa o perdido por “decidió esperar / no respondió / no encontró propiedad”', keep: ['lead', 'contacted'], stopOnReply: true,
    goal: 'Mantenerte presente con educación de valor hasta que el cliente esté listo.' },
  { key: 'credito', name: 'Plan de crédito (90 días)', icon: 'gauge', trigger: 'Embudo “Plan de crédito” o lead perdido por crédito', keep: ['lead', 'contacted', 'prequal'], stopOnReply: false, next: 'nutricion',
    goal: 'Convertir un “todavía no califico” en un comprador en 90 días.' },
  { key: 'preaprobado', name: 'Pre-aprobado buscando casa', icon: 'search', trigger: 'Préstamo pasa a Pre-aprobado', keep: ['preapproved'], stopOnReply: false,
    goal: 'Que no se enfríe ni se vaya con otro lender mientras busca casa.' },
  { key: 'contrato', name: 'Bajo contrato hasta el cierre', icon: 'filecheck', trigger: 'Préstamo pasa a Bajo contrato', keep: ['contract', 'processing', 'underwriting', 'conditional', 'ctc'], stopOnReply: false,
    goal: 'Proteger la aprobación (sin cambios de crédito ni empleo) y preparar el cierre.' },
  { key: 'post_cierre', name: 'Post-cierre y referidos (2 años)', icon: 'gift', trigger: 'Préstamo cerrado', keep: ['closed'], stopOnReply: false, next: 'cliente_vida',
    goal: 'Conseguir review, referidos y la siguiente operación (refi o inversión).' },
  { key: 'documentos', name: 'Documentos pendientes (aplicación)', icon: 'filecheck', trigger: 'Préstamo pasa a Pre-calificación o Aplicación', keep: ['prequal', 'application'], stopOnReply: false,
    goal: 'Que el cliente suba sus documentos rápido para llegar a la pre-aprobación sin que se enfríe.' },
  { key: 'inversionista', name: 'Nutrición para inversionistas (12 meses)', icon: 'trending', trigger: 'Lead inversionista (DSCR, Airbnb, Fix & Flip, multifamily, construcción, comercial) que no respondió, en pausa o perdido', keep: ['lead', 'contacted'], stopOnReply: true,
    goal: 'Mantenerte como el lender del inversionista con contenido de inversión hasta que tenga su próximo deal.' },
  { key: 'refi_watch', name: 'Refinanciamiento: esperando la tasa (12 meses)', icon: 'refresh', trigger: 'Lead de refinanciamiento que no respondió, en pausa o perdido', keep: ['lead', 'contacted'], stopOnReply: true,
    goal: 'Estar presente cuando baje la tasa o necesite su equity.' },
  { key: 'cliente_vida', name: 'Cliente para siempre (años 3 a 10)', icon: 'gift', trigger: 'Termina el post-cierre de 2 años', keep: ['closed'], stopOnReply: false,
    goal: 'Revisión anual de hipoteca: refi, equity, siguiente compra y referidos, cada año.' },
  { key: 'reactivacion', name: 'Reactivación de perdidos', icon: 'rotate', trigger: 'Préstamo marcado como perdido (se fue con otro lender, ingresos u otro)', keep: ['lead', 'contacted'], stopOnReply: true,
    goal: 'Recuperar clientes cuando su situación o el mercado cambian.' },
];
const customSeqs = () => db.prepare('SELECT * FROM sequence_defs ORDER BY created_at, key').all().map((r) => ({
  key: r.key, name: r.name, icon: 'zap', trigger: 'Embudo propio (lo eliges en cada embudo)', keep: ['lead', 'contacted'], stopOnReply: !!r.stop_on_reply, next: r.next || undefined, goal: r.goal || '', custom: true }));
/** Built-in follow-up sequences plus the team's own. */
export const allSequences = () => [...SEQUENCES, ...customSeqs()];
export const seqByKey = (k) => SEQUENCES.find((s) => s.key === k) || customSeqs().find((s) => s.key === k);

const S = (delay, channel, body, body_en, subject, subject_en) => ({ delay, channel, body, body_en, subject, subject_en });
export const DEFAULT_STEPS = {
  nuevo_lead: [
    S(1 * M, 'sms', 'Hola {nombre}, soy {lo_nombre} de {empresa} 👋 Recibí tu solicitud para {programa}. ¿Te llamo ahora o prefieres otra hora? Respóndeme aquí.', 'Hi {nombre}, this is {lo_nombre} with {empresa} 👋 I got your request about {programa}. Can I call you now or is another time better? Just reply here.'),
    S(2 * H, 'task', '📞 2º intento de llamada a {nombre} + dejar voicemail'),
    S(1 * D, 'sms', '{nombre}, ¿pudiste ver mi mensaje? Con 3 preguntas rápidas te digo para cuánto calificas, sin afectar tu crédito. ¿A qué hora te queda bien?', '{nombre}, did you see my message? With 3 quick questions I can tell you how much you qualify for, with no credit impact. What time works for you?'),
    S(1 * D + 2 * H, 'email', 'Hola {nombre},\n\nGracias por tu interés en {programa}. Para darte números reales solo necesito confirmar 3 cosas:\n\n1. Tu ingreso mensual aproximado y cómo lo recibes (W-2, 1099, negocio propio).\n2. Tu crédito aproximado.\n3. Cuánto tienes ahorrado para el down payment y los costos de cierre.\n\nPuedes responder este correo o llamarme al {lo_telefono}. Mientras tanto, aquí puedes calcular tu pago estimado: {calculadora}\n\n{lo_nombre}\n{empresa}', 'Hi {nombre},\n\nThanks for your interest in {programa}. To give you real numbers I only need to confirm 3 things:\n\n1. Your approximate monthly income and how you are paid (W-2, 1099, business).\n2. Your approximate credit score.\n3. How much you have saved for down payment and closing costs.\n\nReply to this email or call me at {lo_telefono}. Meanwhile, estimate your payment here: {calculadora}\n\n{lo_nombre}\n{empresa}', '3 preguntas para saber cuánto calificas', '3 questions to see how much you qualify for'),
    S(2 * D, 'task', '📞 3er intento de llamada a {nombre} (cambia el horario: tarde/noche) + WhatsApp personal'),
    S(3 * D, 'sms', '{nombre}, muchas familias creen que necesitan 20% de down payment. Hay programas desde 0%–3.5% y opciones para self-employed e ITIN. ¿Te muestro cuál te conviene?', '{nombre}, many families think they need 20% down. There are programs from 0%–3.5% plus options for self-employed and ITIN buyers. Want me to show you which one fits you?'),
    S(5 * D, 'email', 'Hola {nombre},\n\nEstos son los 5 errores que más frenan una aprobación (y cómo evitarlos):\n\n1. Abrir tarjetas o financiar un carro antes de comprar.\n2. Depósitos grandes en efectivo sin explicación.\n3. Cambiar de trabajo durante el proceso.\n4. Pagar tarde una cuenta, aunque sea pequeña.\n5. Buscar casa sin estar pre-aprobado.\n\nSi quieres, revisamos tu caso en 10 minutos. Llámame o responde este correo.\n\n{lo_nombre} · {lo_telefono}', 'Hi {nombre},\n\nHere are the 5 mistakes that most often block a mortgage approval (and how to avoid them):\n\n1. Opening cards or financing a car before buying.\n2. Large unexplained cash deposits.\n3. Changing jobs during the process.\n4. A late payment, even a small one.\n5. House hunting before getting pre-approved.\n\nIf you want, we can review your case in 10 minutes. Call me or reply to this email.\n\n{lo_nombre} · {lo_telefono}', '5 errores que frenan tu aprobación', '5 mistakes that block your approval'),
    S(7 * D, 'sms', '¿Sigues pensando en comprar, {nombre}? Te preparo una pre-calificación gratis y sin compromiso. Solo responde SÍ.', 'Still thinking about buying, {nombre}? I can prepare a free, no-obligation pre-qualification. Just reply YES.'),
    S(7 * D + 1 * H, 'task', '📞 Último intento de llamada a {nombre} + nota de voz por WhatsApp'),
    S(10 * D, 'email', 'Hola {nombre},\n\n¿Sabías que en muchos casos el pago de una casa es parecido a lo que ya pagas de renta? Haz la prueba con nuestra calculadora (2 minutos): {calculadora}\n\nSi te gusta el número, el siguiente paso es tu pre-aprobación: {aplicar}\n\n{lo_nombre}', 'Hi {nombre},\n\nDid you know your mortgage payment could be close to what you already pay in rent? Try our calculator (2 minutes): {calculadora}\n\nIf you like the number, the next step is your pre-approval: {aplicar}\n\n{lo_nombre}', '¿Cuánto pagarías al mes por tu casa?', 'What would your monthly payment be?'),
    S(14 * D, 'sms', '{nombre}, no quiero molestarte 🙂 ¿Sigues interesado o lo dejamos para más adelante? Responde 1 = sigo interesado, 2 = más adelante.', '{nombre}, I don’t want to bother you 🙂 Are you still interested or should we leave it for later? Reply 1 = still interested, 2 = later.'),
  ],
  nutricion: [
    S(7 * D, 'email', 'Hola {nombre},\n\nSi tu meta es comprar este año, este es el plan de 90 días que recomiendo:\n\n• Mes 1: revisa tu crédito y paga a tiempo todo.\n• Mes 2: baja el uso de tus tarjetas a menos de 30%.\n• Mes 3: junta tus documentos (talones, taxes, estados de cuenta) y pre-apruébate.\n\nCuando quieras, lo revisamos juntos.\n\n{lo_nombre} · {lo_telefono}', 'Hi {nombre},\n\nIf your goal is to buy this year, here is the 90-day plan I recommend:\n\n• Month 1: check your credit and pay everything on time.\n• Month 2: get card usage under 30%.\n• Month 3: gather your documents and get pre-approved.\n\nWhenever you want, we can review it together.\n\n{lo_nombre} · {lo_telefono}', 'Tu plan de 90 días para comprar casa', 'Your 90-day home buying plan'),
    S(21 * D, 'email', 'Hola {nombre},\n\nMuchos compradores no saben que existen programas de ayuda para el down payment y los costos de cierre, algunos sin necesidad de devolverlos. Dependen del estado, el condado y tus ingresos.\n\n¿Quieres que revise cuáles aplican para ti? Responde este correo.\n\n{lo_nombre}', 'Hi {nombre},\n\nMany buyers don’t know there are down payment and closing cost assistance programs, some of them forgivable. They depend on your state, county and income.\n\nWant me to check which ones apply to you? Just reply.\n\n{lo_nombre}', 'Ayuda para tu down payment', 'Down payment assistance'),
    S(35 * D, 'sms', 'Hola {nombre}, ¿cómo van tus planes de comprar casa? Si algo cambió, aquí estoy para ayudarte. — {lo_nombre}', 'Hi {nombre}, how are your home buying plans going? If anything changed, I’m here to help. — {lo_nombre}'),
    S(50 * D, 'email', 'Hola {nombre},\n\nSi trabajas por tu cuenta, cobras en 1099 o tienes ITIN, también puedes comprar casa. Hay programas que usan tus estados de cuenta en lugar de los taxes.\n\nSi quieres saber cuál te conviene, llámame al {lo_telefono}.\n\n{lo_nombre}', 'Hi {nombre},\n\nIf you are self-employed, paid on 1099 or have an ITIN, you can buy a home too. Some programs use bank statements instead of tax returns.\n\nCall me at {lo_telefono} to see which one fits you.\n\n{lo_nombre}', 'Self-employed, 1099 o ITIN: sí puedes comprar', 'Self-employed, 1099 or ITIN: you can buy'),
    S(65 * D, 'email', 'Hola {nombre},\n\nRentar vs. comprar: cada mes de renta es dinero que no regresa; con una casa, parte de tu pago construye patrimonio y la propiedad normalmente sube de valor.\n\nCompara tu caso aquí: {calculadora}\n\n{lo_nombre}', 'Hi {nombre},\n\nRenting vs. buying: rent is money you never get back; with a home, part of each payment builds equity and the property usually appreciates.\n\nCompare your case here: {calculadora}\n\n{lo_nombre}', 'Rentar vs. comprar: el número real', 'Rent vs. buy: the real numbers'),
    S(90 * D, 'sms', '{nombre}, han cambiado las tasas y los programas en los últimos meses. ¿Quieres que revise de nuevo para cuánto calificas? Responde SÍ.', '{nombre}, rates and programs have changed in recent months. Want me to check again how much you qualify for? Reply YES.'),
    S(90 * D + 1 * H, 'task', '📞 Llamada de seguimiento a {nombre} (nutrición 3 meses)'),
    S(120 * D, 'email', 'Hola {nombre},\n\n3 acciones que pueden subir tu crédito en pocas semanas:\n\n1. Paga tus tarjetas antes de la fecha de corte.\n2. Pide un aumento de límite (sin usarlo).\n3. Revisa tu reporte y disputa errores.\n\nSi quieres, te digo cuánto te falta para calificar.\n\n{lo_nombre}', 'Hi {nombre},\n\n3 actions that can raise your credit within weeks:\n\n1. Pay cards before the statement date.\n2. Ask for a limit increase (without using it).\n3. Check your report and dispute errors.\n\nI can tell you how close you are to qualifying.\n\n{lo_nombre}', 'Sube tu crédito en pocas semanas', 'Raise your credit in a few weeks'),
    S(150 * D, 'email', 'Hola {nombre},\n\n¿Sabías que también puedes empezar a invertir en bienes raíces con una propiedad de renta? Con préstamos DSCR la renta paga la hipoteca y puedes comprar a nombre de una LLC.\n\nSi te interesa, te explico cómo funciona.\n\n{lo_nombre}', 'Hi {nombre},\n\nDid you know you can start investing in real estate with a rental property? With DSCR loans the rent pays the mortgage and you can buy in an LLC.\n\nIf you’re interested, I’ll explain how it works.\n\n{lo_nombre}', 'Tu primera propiedad de inversión', 'Your first investment property'),
    S(180 * D, 'task', '📞 Revisión semestral con {nombre}: ¿ya está listo para comprar?'),
    S(240 * D, 'email', 'Hola {nombre},\n\nSolo para recordarte que sigo aquí para ayudarte cuando estés listo. Tu pre-calificación es gratis y sin compromiso: {aplicar}\n\n{lo_nombre} · {lo_telefono}', 'Hi {nombre},\n\nJust a reminder that I’m here whenever you’re ready. Your pre-qualification is free and with no obligation: {aplicar}\n\n{lo_nombre} · {lo_telefono}', 'Aquí sigo para ayudarte', 'Still here to help'),
    S(365 * D, 'sms', 'Hola {nombre} 👋 Hace un año hablamos de comprar casa. ¿Lo retomamos este año? Responde SÍ y te llamo.', 'Hi {nombre} 👋 We talked about buying a home a year ago. Shall we pick it up this year? Reply YES and I’ll call you.'),
  ],
  credito: [
    S(5 * M, 'email', 'Hola {nombre},\n\nGracias por pedir tu plan de crédito. Estos son los pasos, en orden:\n\n1. Saca tu reporte gratis en annualcreditreport.com y revisa errores.\n2. Pon todo al día: un solo pago tarde pesa más que una deuda alta.\n3. Baja el uso de cada tarjeta a menos de 30% (ideal 10%).\n4. No abras ni cierres cuentas en estos 90 días.\n5. Si no tienes historial, abre una tarjeta asegurada y úsala poco.\n\nEn 2 semanas te escribo para ver tu avance.\n\n{lo_nombre} · {lo_telefono}', 'Hi {nombre},\n\nThanks for requesting your credit plan. Here are the steps, in order:\n\n1. Get your free report at annualcreditreport.com and check for errors.\n2. Get current: one late payment weighs more than a high balance.\n3. Get each card under 30% usage (ideally 10%).\n4. Don’t open or close accounts in these 90 days.\n5. No history? Open a secured card and use it lightly.\n\nI’ll check on your progress in 2 weeks.\n\n{lo_nombre} · {lo_telefono}', 'Tu plan de crédito de 90 días', 'Your 90-day credit plan'),
    S(10 * M, 'task', '📞 Llamar a {nombre}: revisar su crédito y armar el plan de 90 días'),
    S(14 * D, 'sms', '{nombre}, ¿cómo vas con tu plan de crédito? ¿Pudiste revisar tu reporte? Si tienes dudas con algo, escríbeme.', '{nombre}, how is your credit plan going? Were you able to check your report? If anything is unclear, text me.'),
    S(30 * D, 'email', 'Hola {nombre},\n\nMes 1 listo 💪 Ahora el paso que más rápido sube el puntaje: el uso de tus tarjetas.\n\nSi tienes una tarjeta de $1,000, intenta que el balance que se reporta sea menor a $300 (mejor $100). Paga antes de la fecha de corte, no solo antes del vencimiento.\n\n{lo_nombre}', 'Hi {nombre},\n\nMonth 1 done 💪 Now the step that raises your score fastest: card usage.\n\nOn a $1,000 card, keep the reported balance under $300 (better $100). Pay before the statement date, not just the due date.\n\n{lo_nombre}', 'Mes 2: el truco de las tarjetas', 'Month 2: the credit card trick'),
    S(45 * D, 'task', '📊 Revisar el avance de crédito de {nombre}'),
    S(60 * D, 'email', 'Hola {nombre},\n\nÚltimo mes del plan. Mientras sigue subiendo tu puntaje, empieza a juntar tus documentos: talones de pago, W-2 o taxes de 2 años y estados de cuenta de 2 meses. Así, cuando califiques, avanzamos rápido.\n\n{lo_nombre}', 'Hi {nombre},\n\nLast month of the plan. While your score keeps rising, start gathering your documents: pay stubs, 2 years of W-2s or tax returns and 2 months of bank statements. That way we move fast once you qualify.\n\n{lo_nombre}', 'Mes 3: prepárate para comprar', 'Month 3: get ready to buy'),
    S(90 * D, 'sms', '¡{nombre}, ya pasaron 90 días! 🎉 ¿Revisamos si ya calificas para comprar? Responde SÍ y te llamo.', '{nombre}, 90 days are up! 🎉 Shall we check if you qualify now? Reply YES and I’ll call you.'),
    S(90 * D + 1 * H, 'task', '📞 Llamar a {nombre}: ¿ya califica? Revisar crédito con su autorización'),
  ],
  preaprobado: [
    S(3 * D, 'sms', '{nombre}, ¿ya empezaste a ver casas? 🏡 Antes de hacer una oferta escríbeme para ajustar tu carta al precio exacto.', '{nombre}, have you started touring homes? 🏡 Before making an offer, text me so I can match your letter to the exact price.'),
    S(7 * D, 'task', '📞 Llamar a {nombre} y a {realtor}: ¿cómo va la búsqueda?'),
    S(14 * D, 'email', 'Hola {nombre},\n\nCómo hacer una oferta ganadora:\n\n• Envía tu carta de pre-aprobación ajustada al precio de la oferta.\n• Pide a tu Realtor que me presente con el agente vendedor: una llamada del lender da confianza.\n• Ten listo tu depósito (earnest money).\n\nY mientras buscas: no abras crédito nuevo ni cambies de trabajo.\n\n{lo_nombre} · {lo_telefono}', 'Hi {nombre},\n\nHow to make a winning offer:\n\n• Send a pre-approval letter matched to your offer price.\n• Ask your Realtor to connect me with the listing agent: a call from the lender builds confidence.\n• Have your earnest money ready.\n\nAnd while you search: no new credit and no job changes.\n\n{lo_nombre} · {lo_telefono}', 'Cómo hacer una oferta ganadora', 'How to make a winning offer'),
    S(21 * D, 'sms', '¿Encontraste algo que te guste, {nombre}? Si quieres ver cuánto pagarías por una casa en específico, mándame el link y te hago los números.', 'Found anything you like, {nombre}? Send me the listing and I’ll run the numbers for that home.'),
    S(30 * D, 'task', '🔁 Revisar tasas y actualizar la carta de pre-aprobación de {nombre}'),
    S(45 * D, 'email', 'Hola {nombre},\n\nRecuerda que tu pre-aprobación normalmente vale 90 días. Si sigues buscando, en unas semanas actualizamos tus documentos (talones y estados de cuenta) para mantenerla vigente.\n\n¿Cómo va la búsqueda?\n\n{lo_nombre}', 'Hi {nombre},\n\nRemember your pre-approval is usually valid for 90 days. If you are still searching, in a few weeks we’ll refresh your documents (pay stubs and bank statements) to keep it current.\n\nHow is the search going?\n\n{lo_nombre}', 'Tu pre-aprobación sigue activa', 'Your pre-approval is still active'),
    S(60 * D, 'sms', '{nombre}, ¿sigues buscando casa? Si el mercado o tu presupuesto cambió, podemos revisar otras opciones. Aquí estoy.', '{nombre}, still house hunting? If the market or your budget changed, we can look at other options. I’m here.'),
    S(80 * D, 'task', '📄 La pre-aprobación de {nombre} vence pronto: pedir documentos actualizados'),
  ],
  contrato: [
    S(1 * H, 'email', '¡Felicidades {nombre}! 🎉\n\nYa estás bajo contrato. Hasta el día del cierre, por favor:\n\n• NO abras tarjetas ni financies nada (carro, muebles).\n• NO cambies de trabajo sin avisarme.\n• NO hagas depósitos grandes en efectivo sin consultarme.\n• SÍ responde rápido cuando te pida documentos.\n\nSigue todo el proceso en tu portal: {portal}\n\n{lo_nombre} · {lo_telefono}', 'Congratulations {nombre}! 🎉\n\nYou are under contract. Until closing day, please:\n\n• DON’T open cards or finance anything (car, furniture).\n• DON’T change jobs without telling me.\n• DON’T make large cash deposits without asking me.\n• DO answer quickly when I request documents.\n\nFollow the whole process in your portal: {portal}\n\n{lo_nombre} · {lo_telefono}', 'Bajo contrato: lo que NO debes hacer hasta el cierre', 'Under contract: what NOT to do until closing'),
    S(3 * D, 'sms', '{nombre}, ¿ya tienes la cotización del seguro de la casa (homeowners insurance)? La necesitamos para el préstamo. Si quieres te recomiendo a alguien.', '{nombre}, do you have your homeowners insurance quote yet? We need it for the loan. I can recommend someone if you want.'),
    S(10 * D, 'sms', 'Update rápido, {nombre}: tu préstamo sigue avanzando ✅ Revisa si hay algo pendiente en tu portal: {portal}', 'Quick update, {nombre}: your loan keeps moving ✅ Check your portal for anything pending: {portal}'),
  ],
  post_cierre: [
    S(1 * D, 'sms', '¡Felicidades por tu nueva casa, {nombre}! 🏡🎉 Fue un honor acompañarte. Cualquier cosa que necesites, aquí estoy.', 'Congratulations on your new home, {nombre}! 🏡🎉 It was an honor to help you. Anything you need, I’m here.'),
    S(3 * D, 'sms', '{nombre}, ¿me ayudas con algo? Si te gustó el servicio, una reseña me ayuda muchísimo a ayudar a más familias 🙏 {review}', '{nombre}, could you do me a favor? If you liked the service, a review helps me help more families 🙏 {review}'),
    S(14 * D, 'email', 'Hola {nombre},\n\nTips para tu primer año como dueño de casa:\n\n• Homestead exemption: en muchos estados puedes reducir tus impuestos si es tu residencia principal. ¡Revisa la fecha límite de tu condado!\n• Guarda tu Closing Disclosure: lo necesitarás para tus taxes.\n• Cuidado con cartas que parecen oficiales pidiendo dinero para “copias de tu escritura”.\n\n{lo_nombre}', 'Hi {nombre},\n\nTips for your first year as a homeowner:\n\n• Homestead exemption: in many states you can lower your property taxes if it’s your primary home. Check your county’s deadline!\n• Keep your Closing Disclosure: you’ll need it for taxes.\n• Watch out for official-looking letters asking for money for “copies of your deed”.\n\n{lo_nombre}', 'Tu primer año como dueño de casa', 'Your first year as a homeowner'),
    S(30 * D, 'sms', '{nombre}, ¿conoces a alguien que quiera comprar casa o invertir? Con gusto lo atiendo igual que a ti. Solo pásame su nombre y número 🙌', '{nombre}, do you know anyone who wants to buy a home or invest? I’d love to help them just like you. Just send me their name and number 🙌'),
    S(90 * D, 'email', 'Hola {nombre},\n\nYa van 3 meses en tu casa 🏡 Recuerda revisar tu escrow: si suben los impuestos o el seguro, tu pago puede cambiar. Si tienes dudas con cualquier carta del banco, mándamela y te explico.\n\n{lo_nombre}', 'Hi {nombre},\n\nThree months in your home 🏡 Remember to keep an eye on your escrow: if taxes or insurance go up, your payment can change. Send me any letter from the servicer and I’ll explain it.\n\n{lo_nombre}', '3 meses en tu casa', '3 months in your home'),
    S(180 * D, 'email', 'Hola {nombre},\n\nTu casa ya está generando equity. Ese equity puede ayudarte a pagar deudas, remodelar o comprar tu próxima propiedad de inversión.\n\n¿Te hago un análisis gratis de tus opciones?\n\n{lo_nombre} · {lo_telefono}', 'Hi {nombre},\n\nYour home is already building equity. That equity can help you pay off debt, remodel or buy your next investment property.\n\nWant a free analysis of your options?\n\n{lo_nombre} · {lo_telefono}', 'Tu equity puede trabajar para ti', 'Your equity can work for you'),
    S(365 * D, 'sms', '¡Feliz aniversario de casa, {nombre}! 🎉🏡 Un año ya. Si quieres, reviso si te conviene refinanciar o invertir. — {lo_nombre}', 'Happy home anniversary, {nombre}! 🎉🏡 One year already. I can check if refinancing or investing makes sense for you. — {lo_nombre}'),
    S(365 * D + 1 * H, 'task', '🎂 Aniversario de {nombre}: revisar tasa/refi, equity y pedir referidos'),
    S(730 * D, 'sms', '¡2 años en tu casa, {nombre}! 🎉 Gracias por confiar en nosotros. Si tú o alguien que conoces necesita algo, aquí estoy.', '2 years in your home, {nombre}! 🎉 Thanks for trusting us. If you or someone you know needs anything, I’m here.'),
  ],
  documentos: [
    S(30 * M, 'sms', 'Hola {nombre}, para avanzar con tu pre-aprobación necesito unos documentos. Súbelos aquí de forma segura, toma 5 minutos: {portal}', 'Hi {nombre}, to move forward with your pre-approval I need a few documents. Upload them securely here, it takes 5 minutes: {portal}'),
    S(1 * D, 'email', 'Hola {nombre},\n\nEsta es la lista que normalmente pedimos (puede variar según tu caso):\n\n• Identificación (ID o pasaporte)\n• Talones de pago de los últimos 30 días o, si eres self-employed, 12–24 meses de estados de cuenta\n• W-2 o 1099 de los últimos 2 años\n• Estados de cuenta del banco de los últimos 2 meses (todas las páginas)\n\nSúbelos en tu portal: {portal}\n\nSi tienes dudas con alguno, llámame al {lo_telefono}.\n\n{lo_nombre}', 'Hi {nombre},\n\nHere is the list we usually request (it may vary by case):\n\n• ID or passport\n• Pay stubs for the last 30 days or, if self-employed, 12–24 months of bank statements\n• W-2s or 1099s for the last 2 years\n• Bank statements for the last 2 months (all pages)\n\nUpload them in your portal: {portal}\n\nQuestions? Call me at {lo_telefono}.\n\n{lo_nombre}', 'Tu lista de documentos', 'Your document checklist'),
    S(2 * D, 'task', '📄 Revisar qué documentos subió {nombre} y llamar para lo que falte'),
    S(4 * D, 'sms', '{nombre}, ¿necesitas ayuda con los documentos? Si alguno se te complica, mándame foto por aquí y yo te ayudo. {portal}', '{nombre}, need help with the documents? If one is tricky, send me a photo here and I will help. {portal}'),
    S(7 * D, 'task', '📞 {nombre} lleva una semana con documentos pendientes: llamar y resolver'),
    S(10 * D, 'email', 'Hola {nombre},\n\nTu pre-aprobación está casi lista: solo faltan unos documentos. Con la carta de pre-aprobación tu oferta tiene más fuerza frente al vendedor.\n\nPortal: {portal}\n\n{lo_nombre} · {lo_telefono}', 'Hi {nombre},\n\nYour pre-approval is almost ready: we just need a few documents. With a pre-approval letter your offer is much stronger.\n\nPortal: {portal}\n\n{lo_nombre} · {lo_telefono}', 'Tu pre-aprobación está casi lista', 'Your pre-approval is almost ready'),
    S(14 * D, 'task', '❓ {nombre}: 2 semanas sin completar documentos. ¿Sigue interesado? Decidir: seguir, pausar o marcar perdido'),
  ],
  inversionista: [
    S(1 * D, 'email', 'Hola {nombre},\n\nGracias por tu interés en invertir. Así califican normalmente los préstamos DSCR: se usa la renta de la propiedad, no tus taxes. Muchos programas piden que la renta cubra el pago (DSCR de 1.0 o más), entre 20% y 25% de inicial y reservas.\n\n¿Tienes una propiedad en la mira? Mándame la dirección y te hago el análisis.\n\n{lo_nombre} · {lo_telefono}', 'Hi {nombre},\n\nThanks for your interest in investing. DSCR loans usually qualify on the property rent, not your tax returns. Many programs ask for rent covering the payment (DSCR 1.0+), 20–25% down and reserves.\n\nGot a property in mind? Send me the address and I will run the numbers.\n\n{lo_nombre} · {lo_telefono}', 'Cómo califica un préstamo de inversión', 'How investment loans qualify'),
    S(10 * D, 'sms', '{nombre}, si encuentras un deal, mándame la dirección y el precio: te digo en 24 h si los números funcionan. — {lo_nombre}', '{nombre}, if you find a deal, send me the address and price: I will tell you within 24 h if the numbers work. — {lo_nombre}'),
    S(30 * D, 'email', 'Hola {nombre},\n\n3 formas en que mis clientes inversionistas compran su siguiente propiedad:\n\n1. DSCR: califica con la renta, ideal para self-employed.\n2. Cash-out de una propiedad que ya tienes para la inicial de la siguiente.\n3. Fix & Flip: financiamos compra y remodelación.\n\n¿Cuál te interesa? Te armo un escenario.\n\n{lo_nombre}', 'Hi {nombre},\n\n3 ways my investor clients buy their next property:\n\n1. DSCR: qualify on the rent, great for self-employed.\n2. Cash-out from a property you own for the next down payment.\n3. Fix & Flip: we finance purchase and rehab.\n\nWhich one interests you? I will put a scenario together.\n\n{lo_nombre}', '3 formas de comprar tu siguiente inversión', '3 ways to buy your next investment'),
    S(45 * D, 'task', '📞 Inversionista {nombre}: llamar, preguntar si está viendo propiedades y ofrecer análisis'),
    S(75 * D, 'email', 'Hola {nombre},\n\n¿Has pensado en renta corta (Airbnb)? Algunos programas permiten calificar con el ingreso proyectado de la propiedad. Si quieres, te digo qué zonas y números suelen funcionar.\n\n{lo_nombre}', 'Hi {nombre},\n\nHave you considered short-term rentals (Airbnb)? Some programs let you qualify with the projected income. I can tell you which numbers usually work.\n\n{lo_nombre}', 'Airbnb: cómo se financia', 'Financing an Airbnb'),
    S(120 * D, 'sms', '{nombre}, ¿cómo va tu búsqueda de inversión? Los programas cambian seguido; te actualizo sin compromiso. Responde SÍ.', '{nombre}, how is your investment search going? Programs change often; happy to update you. Reply YES.'),
    S(180 * D, 'task', '📞 Inversionista {nombre}: revisión de 6 meses — ¿compró? ¿tiene equity para cash-out?'),
    S(270 * D, 'email', 'Hola {nombre},\n\nSi ya tienes propiedades, el equity puede ser la inicial de la siguiente. Te hago un análisis gratis de tu portafolio.\n\n{lo_nombre} · {lo_telefono}', 'Hi {nombre},\n\nIf you already own property, your equity can be the down payment for the next one. I will review your portfolio for free.\n\n{lo_nombre} · {lo_telefono}', 'Tu equity puede ser tu próxima inicial', 'Your equity can be your next down payment'),
    S(365 * D, 'task', '📞 Inversionista {nombre}: 1 año en seguimiento. Llamar y decidir si sigue'),
  ],
  refi_watch: [
    S(1 * D, 'email', 'Hola {nombre},\n\nGracias por tu interés en refinanciar. Para saber si te conviene normalmente miramos 3 cosas: tu tasa actual vs. la del mercado, cuánto tiempo piensas quedarte en la casa y los costos del refi.\n\nSi me compartes tu tasa y saldo actual, vigilo el mercado por ti y te aviso cuando los números funcionen. También puedes activar tu alerta de tasa aquí: {alerta}\n\n{lo_nombre}', 'Hi {nombre},\n\nThanks for your interest in refinancing. To know if it makes sense we usually look at 3 things: your current rate vs. the market, how long you plan to stay and the refi costs.\n\nShare your current rate and balance and I will watch the market for you. You can also set a rate alert here: {alerta}\n\n{lo_nombre}', 'Te aviso cuando te convenga refinanciar', 'I will tell you when a refi makes sense'),
    S(30 * D, 'sms', '{nombre}, sigo vigilando las tasas por ti 📉 Si necesitas efectivo para deudas o remodelar, también podemos revisar tu equity. — {lo_nombre}', '{nombre}, I am still watching rates for you 📉 If you need cash for debts or remodeling, we can also look at your equity. — {lo_nombre}'),
    S(60 * D, 'task', '📉 Revisar tasa de mercado vs. la de {nombre} y llamar si ya conviene'),
    S(120 * D, 'email', 'Hola {nombre},\n\n¿Sabías que también puedes refinanciar para quitar el seguro hipotecario (PMI/MIP) o pasar de FHA a convencional? Dependiendo de tu equity, tu pago podría bajar aunque la tasa no cambie mucho.\n\n¿Lo revisamos?\n\n{lo_nombre}', 'Hi {nombre},\n\nDid you know you can also refinance to drop mortgage insurance (PMI/MIP) or move from FHA to conventional? Depending on your equity, your payment could drop even if rates do not move much.\n\nWant me to check?\n\n{lo_nombre}', 'Otra forma de bajar tu pago', 'Another way to lower your payment'),
    S(180 * D, 'task', '📉 Revisión de 6 meses de refi para {nombre}'),
    S(270 * D, 'sms', '{nombre}, ¿sigues pensando en refinanciar o sacar equity? Te hago números gratis. Responde SÍ.', '{nombre}, still thinking about refinancing or taking out equity? Free numbers. Reply YES.'),
    S(365 * D, 'task', '📉 {nombre}: 1 año esperando la tasa. Llamar y revisar'),
  ],
  cliente_vida: [
    S(365 * D, 'email', 'Hola {nombre},\n\nYa son 3 años en tu casa 🏡 Es buen momento para tu revisión anual de hipoteca: tasa, equity, seguro hipotecario y metas (remodelar, invertir, comprar otra).\n\n¿Agendamos 15 minutos? {agendar}\n\n{lo_nombre}', 'Hi {nombre},\n\nThree years in your home 🏡 It is a great time for your annual mortgage review: rate, equity, mortgage insurance and goals (remodel, invest, buy another).\n\nBook 15 minutes? {agendar}\n\n{lo_nombre}', 'Tu revisión anual de hipoteca', 'Your annual mortgage review'),
    S(365 * D + 1 * H, 'task', '📅 Revisión anual (año 3) de {nombre}: tasa, equity, refi y referidos'),
    S(730 * D, 'email', 'Hola {nombre},\n\n4 años en tu casa. Tu equity probablemente ha crecido: puede servir para tu próxima propiedad o para pagar deudas caras. Te hago el análisis gratis.\n\n{lo_nombre} · {lo_telefono}', 'Hi {nombre},\n\n4 years in your home. Your equity has probably grown: it can fund your next property or pay off expensive debt. Free analysis.\n\n{lo_nombre} · {lo_telefono}', 'Tu equity sigue creciendo', 'Your equity keeps growing'),
    S(730 * D + 1 * H, 'task', '📅 Revisión anual (año 4) de {nombre}'),
    S(1095 * D, 'task', '📅 Revisión anual (año 5) de {nombre}: ¿casa más grande, inversión o refi?'),
    S(1460 * D, 'task', '📅 Revisión anual (año 6) de {nombre}'),
    S(1825 * D, 'task', '📅 Revisión anual (año 7) de {nombre}: muchos clientes se mudan entre los años 7 y 10'),
    S(2190 * D, 'task', '📅 Revisión anual (año 8) de {nombre}'),
    S(2555 * D, 'task', '📅 Revisión anual (año 9) de {nombre}'),
    S(2920 * D, 'task', '📅 Revisión anual (año 10) de {nombre}'),
  ],
  reactivacion: [
    S(30 * D, 'sms', 'Hola {nombre}, ¿cómo te fue con tus planes de casa? Si algo cambió o necesitas una segunda opinión, aquí estoy. — {lo_nombre}', 'Hi {nombre}, how did your home plans go? If anything changed or you need a second opinion, I’m here. — {lo_nombre}'),
    S(60 * D, 'email', 'Hola {nombre},\n\nTenemos programas nuevos y las condiciones del mercado cambiaron. Si la primera vez no se dio, puede que hoy sí: self-employed, ITIN, crédito desde 580, inversionistas y más.\n\n¿Lo revisamos sin compromiso? {aplicar}\n\n{lo_nombre}', 'Hi {nombre},\n\nWe have new programs and market conditions have changed. If it didn’t work out the first time, it might today: self-employed, ITIN, credit from 580, investors and more.\n\nShall we take a look, no obligation? {aplicar}\n\n{lo_nombre}', 'Puede que hoy sí califiques', 'You might qualify today'),
    S(90 * D, 'task', '📞 Reactivación: llamar a {nombre} — ¿cambió su situación?'),
    S(180 * D, 'sms', '{nombre}, ¿todavía piensas en comprar o refinanciar? Te hago una revisión gratis. Responde SÍ.', '{nombre}, still thinking about buying or refinancing? I’ll do a free review. Reply YES.'),
  ],
};

export function seedSequences({ reset = null } = {}) {
  const insSeq = db.prepare('INSERT OR IGNORE INTO sequences (key, active) VALUES (?, 1)');
  const insStep = db.prepare('INSERT INTO sequence_steps (seq_key, ord, delay_minutes, channel, subject, body, subject_en, body_en) VALUES (?,?,?,?,?,?,?,?)');
  db.transaction(() => {
    for (const s of SEQUENCES) {
      insSeq.run(s.key);
      if (reset === s.key) db.prepare('DELETE FROM sequence_steps WHERE seq_key = ?').run(s.key);
      if (db.prepare('SELECT 1 FROM sequence_steps WHERE seq_key = ? LIMIT 1').get(s.key)) continue;
      DEFAULT_STEPS[s.key].forEach((st, i) => insStep.run(s.key, i, st.delay, st.channel, st.subject || null, st.body, st.subject_en || null, st.body_en || null));
    }
  })();
}
seedSequences();

// ---------------------------------------------------------------- enrollment
const sqlTime = (ms) => new Date(ms).toISOString().replace('T', ' ').slice(0, 19);
const parseSql = (t) => new Date(t.replace(' ', 'T') + 'Z').getTime();
const stepsOf = (key) => db.prepare('SELECT * FROM sequence_steps WHERE seq_key = ? ORDER BY delay_minutes, ord, id').all(key);

const INVESTOR = ['dscr', 'str', 'fixflip', 'construction', 'multifamily', 'commercial', 'bridge', 'foreign_national'];
/** Long-term nurture fits the client: investors and refinances get their own content. */
function routeKey(loanId, key) {
  if (!['nutricion', 'reactivacion'].includes(key)) return key;
  const l = db.prepare('SELECT program, purpose FROM loans WHERE id = ?').get(loanId);
  const alt = !l ? null : INVESTOR.includes(l.program) ? 'inversionista' : (l.program === 'refi' || l.purpose === 'refi' || l.purpose === 'cashout') && key === 'nutricion' ? 'refi_watch' : null;
  return alt && seqActive(alt) ? alt : key;
}
export const seqActive = (key) => (db.prepare('SELECT active FROM sequences WHERE key = ?').get(key)?.active ?? 1) === 1;

export function enroll(loanId, key, { userId = null, force = false } = {}) {
  if (!userId) key = routeKey(loanId, key);
  const def = seqByKey(key);
  if (!def) throw new Error('Secuencia no existe');
  const has = db.prepare("SELECT status FROM enrollments WHERE loan_id = ? AND seq_key = ? AND status IN ('active','completed')").all(loanId, key);
  if (has.some((h) => h.status === 'active')) return null;
  if (has.length && !force) return null; // a sequence runs once per loan unless enrolled by hand
  if (!userId && !seqActive(key)) return null; // switched off: automatic enrollments skip it
  const first = stepsOf(key)[0];
  const now = Date.now();
  const id = db.prepare('INSERT INTO enrollments (loan_id, seq_key, step, next_at, started_at) VALUES (?,?,0,?,?)')
    .run(loanId, key, sqlTime(now + (first?.delay_minutes ?? 0) * 6e4), sqlTime(now)).lastInsertRowid;
  logActivity(loanId, 'sequence', `Inscrito en seguimiento automático: ${def.name}`, { userId, actor: userId ? null : 'Embudos' });
  return Number(id);
}

export function stopEnrollments(loanId, reason, filter = () => true) {
  const rows = db.prepare("SELECT id, seq_key FROM enrollments WHERE loan_id = ? AND status = 'active'").all(loanId).filter((r) => filter(seqByKey(r.seq_key) || {}));
  for (const r of rows) {
    db.prepare("UPDATE enrollments SET status = 'stopped', stop_reason = ?, ended_at = datetime('now') WHERE id = ?").run(reason, r.id);
    logActivity(loanId, 'sequence', `Seguimiento detenido: ${seqByKey(r.seq_key)?.name || r.seq_key} (${reason})`, { actor: 'Embudos' });
  }
  return rows.length;
}

const STAGE_START = { prequal: 'documentos', application: 'documentos', preapproved: 'preaprobado', contract: 'contrato', closed: 'post_cierre' };
const LOST_TO = { 'No califica (crédito)': 'credito', 'Decidió esperar': 'nutricion', 'Dejó de responder': 'nutricion', 'No encontró propiedad': 'nutricion' };
const stageName = (k) => STAGES.find((s) => s.key === k)?.name || k;

/** Stage changes: stop what no longer applies, start what the new stage needs. `userId` null means the lead came in by itself. */
export function onStage(loanId, stage, userId, { isNew = false } = {}) {
  if (!isNew) stopEnrollments(loanId, `pasó a ${stageName(stage)}`, (d) => d.keep && !d.keep.includes(stage));
  const key = isNew ? (userId ? null : 'nuevo_lead') : STAGE_START[stage];
  if (key) enroll(loanId, key, { userId });
}

export function onStatus(loanId, status, reason, userId) {
  if (status === 'lost') {
    stopEnrollments(loanId, 'marcado como perdido');
    enroll(loanId, LOST_TO[reason] || 'reactivacion', { userId, force: true });
    return true;
  }
  if (status === 'on_hold') { stopEnrollments(loanId, 'puesto en pausa'); enroll(loanId, 'nutricion', { userId, force: true }); return true; }
  if (status === 'active') stopEnrollments(loanId, 'reactivado por el equipo', (d) => ['nutricion', 'reactivacion', 'credito'].includes(d.key));
  return false;
}

const OPT_OUT = /^\s*(stop|stopall|unsubscribe|cancel|end|quit|baja|parar|para|cancelar|no mas|no más)\s*[.!]*\s*$/i;
/** A client replied: stop the chase and hand the conversation to a person. */
export function onReply(loanId, body) {
  if (!loanId) return;
  if (OPT_OUT.test(body || '')) {
    db.prepare('UPDATE borrowers SET opt_out = 1 WHERE id = (SELECT borrower_id FROM loans WHERE id = ?)').run(loanId);
    recordConsent({ borrowerId: db.prepare('SELECT borrower_id FROM loans WHERE id = ?').get(loanId)?.borrower_id, loanId, granted: false, text: 'El cliente pidió no recibir más mensajes (STOP / baja).', actor: 'Cliente' });
    stopEnrollments(loanId, 'el cliente pidió no recibir mensajes');
    return;
  }
  const n = stopEnrollments(loanId, 'el cliente respondió', (d) => d.stopOnReply);
  if (n) {
    const l = db.prepare('SELECT l.lo_id, b.first_name FROM loans l JOIN borrowers b ON b.id = l.borrower_id WHERE l.id = ?').get(loanId);
    db.prepare("INSERT INTO tasks (loan_id, title, due_date, priority, assigned_to, automated) VALUES (?,?,date('now'),'high',?,1)")
      .run(loanId, `💬 ${l?.first_name || 'El cliente'} respondió al seguimiento: contestar hoy`, l?.lo_id ?? null);
  }
}

loanHooks.onStage.push(onStage);
loanHooks.onStatus.push(onStatus);

// ---------------------------------------------------------------- engine
const QUIET_START = 8, QUIET_END = 20; // messages only between 8 am and 8 pm (Florida FTSA); notify.js also checks the client's own time zone
function localHour(tz, ms = Date.now()) {
  return Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', hour12: false }).format(new Date(ms))) % 24;
}
/** Next moment inside the sending window, searching hour by hour. */
function nextWindow(tz, ms) {
  for (let i = 0; i < 30; i++) { const t = ms + i * 36e5; const h = localHour(tz, t); if (h >= QUIET_START && h < QUIET_END) return i === 0 ? t : t - (t % 36e5) + 5 * 6e4; }
  return ms;
}

export async function runSequences({ limit = 100 } = {}) {
  const s = getSettings();
  if (s.sequences_enabled === '0') return { skipped: 'disabled', done: [] };
  const tz = s.reminder_tz || 'America/New_York';
  const avail = channelsAvailable();
  const due = db.prepare("SELECT * FROM enrollments WHERE status = 'active' AND next_at <= datetime('now') ORDER BY next_at LIMIT ?").all(limit);
  const done = [];
  for (const e of due) {
    const active = db.prepare('SELECT active FROM sequences WHERE key = ?').get(e.seq_key)?.active;
    if (!active) { db.prepare("UPDATE enrollments SET next_at = datetime('now', '+1 hour') WHERE id = ?").run(e.id); continue; }
    const steps = stepsOf(e.seq_key);
    const st = steps[e.step];
    const finish = () => {
      db.prepare("UPDATE enrollments SET status = 'completed', ended_at = datetime('now'), next_at = NULL WHERE id = ?").run(e.id);
      const nxt = seqByKey(e.seq_key)?.next;
      if (nxt) enroll(e.loan_id, nxt);
    };
    if (!st) { finish(); continue; }
    const ctx = loanContext(e.loan_id);
    if (!ctx) { db.prepare("UPDATE enrollments SET status = 'stopped', stop_reason = 'préstamo eliminado' WHERE id = ?").run(e.id); continue; }
    const b = ctx.borrower;
    if (b.opt_out) { stopEnrollments(e.loan_id, 'el cliente pidió no recibir mensajes'); continue; }
    const isMsg = st.channel !== 'task';
    const now = Date.now();
    // respect quiet hours, except the very first instant reply to someone who just wrote to us
    if (isMsg && st.delay_minutes > 10) {
      const w = nextWindow(tz, now);
      if (w > now) { db.prepare('UPDATE enrollments SET next_at = ? WHERE id = ?').run(sqlTime(w), e.id); continue; }
    }
    const late = now - parseSql(e.next_at) > 2 * 864e5; // paused for days: skip stale messages instead of sending a burst
    const en = b.language === 'en';
    const body = renderTemplate((en && st.body_en) || st.body, ctx);
    const subject = renderTemplate((en && st.subject_en) || st.subject || seqByKey(e.seq_key)?.name || '', ctx);
    let result = 'ok';
    const sample = String(b.tags || '').includes('ejemplo');
    if (st.channel === 'task') {
      db.prepare("INSERT INTO tasks (loan_id, title, due_date, assigned_to, automated) VALUES (?,?,date('now'),?,1)").run(e.loan_id, body.slice(0, 200), ctx.loan.lo_id ?? null);
    } else if (late) {
      result = 'omitido (atrasado)';
    } else if (sample) {
      result = 'ejemplo (no enviado)';
    } else {
      let channel = st.channel, to = null, text = body;
      if (channel === 'sms') {
        if (avail.sms && b.phone) { to = b.phone; text = `${body}${en ? ' Reply STOP to opt out.' : ' Responde STOP para no recibir mensajes.'}`; }
        else if (avail.email && b.email) { channel = 'email'; to = b.email; }
      } else if (channel === 'email' && avail.email && b.email) to = b.email;
      if (to) {
        const r = await sendMessage({ loanId: e.loan_id, channel, to, subject: channel === 'email' ? subject : null, body: text });
        result = r.status === 'sent' ? `enviado por ${channel}` : r.status === 'scheduled' ? `reprogramado: ${r.error}` : `no enviado: ${r.error}`;
      } else result = 'sin canal o sin contacto';
    }
    const next = steps[e.step + 1];
    if (next) {
      const at = Math.max(parseSql(e.started_at) + next.delay_minutes * 6e4, Date.now() + 6e4);
      db.prepare('UPDATE enrollments SET step = step + 1, next_at = ? WHERE id = ?').run(sqlTime(at), e.id);
    } else { db.prepare('UPDATE enrollments SET step = step + 1 WHERE id = ?').run(e.id); finish(); }
    done.push({ enrollment: e.id, loanId: e.loan_id, seq: e.seq_key, step: e.step, channel: st.channel, result });
  }
  return { done };
}

export function startSequenceScheduler() {
  const tick = () => runSequences().catch((e) => console.error('sequences', e));
  setTimeout(tick, 20e3).unref();
  setInterval(tick, 2 * 60e3).unref();
}

// ---------------------------------------------------------------- lead scoring
/** 0–100 from the quiz answers: timeline, credit, money down and income type. */
export function scoreLead(d) {
  let s = 0;
  const tl = String(d.timeline || '');
  s += /antes posible|ASAP/i.test(tl) ? 30 : /1–3|1-3/.test(tl) ? 22 : /3–6|3-6/.test(tl) ? 12 : tl ? 4 : 10;
  const c = Number(d.credit_score) || parseInt(d.credit_range) || 0;
  s += c >= 700 ? 25 : c >= 660 ? 20 : c >= 620 ? 15 : c >= 580 ? 9 : d.credit_range ? 3 : 8;
  const price = Number(d.price) || 0, down = Number(d.down_payment) || 0;
  s += d.purpose === 'refi' ? 15 : price && down / price >= 0.1 ? 20 : price && down / price >= 0.035 ? 14 : down ? 8 : 4;
  if (d.employment) s += 8;
  if (d.phone) s += 9;
  if (d.email) s += 3;
  if (/s[ií]|yes/i.test(String(d.has_realtor || ''))) s += 5;
  return Math.max(0, Math.min(100, s));
}
export const scoreLabel = (n) => (n == null ? null : n >= 65 ? 'hot' : n >= 40 ? 'warm' : 'cold');

// ---------------------------------------------------------------- stats
export function funnelOverview() {
  const since = sqlTime(Date.now() - 30 * 864e5).slice(0, 10);
  const visits = Object.fromEntries(db.prepare('SELECT funnel, SUM(visits) v FROM funnel_stats WHERE day >= ? GROUP BY funnel').all(since).map((r) => [r.funnel, r.v]));
  const leads = db.prepare(`SELECT funnel, COUNT(*) n, SUM(created_at >= ?) n30, SUM(stage NOT IN ('lead','contacted')) apps, SUM(status = 'closed') closed, SUM(CASE WHEN status = 'closed' THEN amount ELSE 0 END) volume
    FROM loans WHERE funnel IS NOT NULL GROUP BY funnel`).all(since);
  const partners = db.prepare("SELECT COUNT(*) n, SUM(created_at >= ?) n30 FROM partners WHERE notes LIKE 'Embudo Realtors%'").get(since);
  const L = Object.fromEntries(leads.map((r) => [r.funnel, r]));
  const funnels = allFunnels().map((f) => {
    const r = f.partner ? { n: partners.n, n30: partners.n30, apps: 0, closed: 0, volume: 0 } : L[f.slug] || { n: 0, n30: 0, apps: 0, closed: 0, volume: 0 };
    return { slug: f.slug, name: f.name, icon: f.icon, partner: !!f.partner, active: !isOff('funnels_off', f.slug), title: f.es.title, url: `${config.publicUrl}/f/${f.slug}`,
      builtin: f.builtin, edited: f.edited, sequence: f.sequence || '', page: { name: f.name, icon: f.icon, goal: f.goal, program: f.program, employment: f.employment || '', sequence: f.sequence || '', image: f.image || '', partner: !!f.partner, es: f.es, en: f.en },
      visits30: visits[f.slug] || 0, leads30: r.n30 || 0, leads: r.n || 0, apps: r.apps || 0, closed: r.closed || 0, volume: r.volume || 0 };
  });
  const counts = Object.fromEntries(db.prepare("SELECT seq_key, COUNT(*) n FROM enrollments WHERE status = 'active' GROUP BY seq_key").all().map((r) => [r.seq_key, r.n]));
  const totals = Object.fromEntries(db.prepare('SELECT seq_key, COUNT(*) n FROM enrollments GROUP BY seq_key').all().map((r) => [r.seq_key, r.n]));
  const activeMap = Object.fromEntries(db.prepare('SELECT key, active FROM sequences').all().map((r) => [r.key, !!r.active]));
  const sequences = allSequences().map((s) => ({ ...s, active: activeMap[s.key] ?? true, enrolled: counts[s.key] || 0, total: totals[s.key] || 0, steps: stepsOf(s.key) }));
  const clicks = {};
  for (const r of db.prepare('SELECT page, type, SUM(n) n FROM site_events WHERE day >= ? GROUP BY page, type').all(since)) (clicks[r.page] ||= {})[r.type] = r.n;
  const web = [...sitePages().filter((p) => !['terminos', 'privacidad'].includes(p)), 'agendar'].map((p) => {
    const k = 'web-' + p; const r = L[k] || {};
    return { key: k, label: p === 'agendar' ? 'Agenda de citas' : PAGE_LABELS[p] || p, url: p === 'agendar' ? '/agendar' : p === 'inicio' ? '/web' : `/web/${p}`,
      visits30: visits[k] || 0, leads30: r.n30 || 0, leads: r.n || 0, apps: r.apps || 0, closed: r.closed || 0, volume: r.volume || 0, clicks: clicks[k] || {} };
  });
  const st = getSettings();
  const byStage = Object.fromEntries(db.prepare("SELECT stage, COUNT(*) n FROM loans WHERE status = 'active' GROUP BY stage").all().map((r) => [r.stage, r.n]));
  const lost = db.prepare("SELECT COUNT(*) n FROM loans WHERE status IN ('lost','on_hold')").get().n;
  const closed = db.prepare("SELECT COUNT(*) n FROM loans WHERE status = 'closed'").get().n;
  return { goals: FUNNEL_GOALS, icons: FUNNEL_ICONS, programs: Object.fromEntries(Object.entries(PROGRAMS).map(([k, v]) => [k, v.name])),
    enabled: st.sequences_enabled !== '0', reviewUrl: st.review_url || '', channels: channelsAvailable(), funnels, web, sequences, byStage, lost, closed,
    quiet: { start: QUIET_START, end: QUIET_END, tz: st.reminder_tz || 'America/New_York' } };
}

export function trackVisit(slug) {
  if (!funnelBySlug(slug) && slug !== 'apply' && slug !== 'calculadora' && !/^(web|guia)-[a-z-]{2,30}$|^(alerta-tasa|referido|analizador|open-house)$/.test(slug)) return;
  db.prepare("INSERT INTO funnel_stats (funnel, day, visits) VALUES (?, date('now'), 1) ON CONFLICT(funnel, day) DO UPDATE SET visits = visits + 1").run(slug);
}

/** Public payload for a landing page: copy only, nothing internal. */
export function publicFunnel(slug) {
  const f = funnelBySlug(slug);
  if (!f || isOff('funnels_off', slug)) return null;
  const { slug: s, icon, goal, program, employment, partner, image, es, en } = f;
  return { slug: s, icon, goal, program, employment, partner: !!partner, image: image || '', es, en };
}
