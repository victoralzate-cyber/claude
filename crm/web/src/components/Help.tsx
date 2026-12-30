import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { Search, X, ArrowRight, HelpCircle, ChevronDown, Lightbulb } from 'lucide-react';

export type HelpTopic = {
  id: string; group: string; icon: string; title: string;
  what: string;            // ¿Para qué sirve?
  when?: string;           // ¿Cuándo usarlo?
  where: string;           // ¿Dónde está?
  steps: string[];         // Paso a paso
  tips?: string[];         // Consejos
  to?: string; tags: string;
};

export const HELP_GROUPS = ['Empieza aquí', 'Tu día a día', 'Préstamos', 'Conseguir clientes', 'Realtors y aliados', 'Control y reportes', 'Configuración'];

export const HELP: HelpTopic[] = [
  // ───────── Empieza aquí
  { id: 'intro', group: 'Empieza aquí', icon: '👋', title: '¿Qué es este CRM y cómo funciona?',
    what: 'Es el centro de operaciones de tu empresa. Aquí entra cada persona interesada en un préstamo (lead), se le da seguimiento automático, se trabaja su préstamo etapa por etapa hasta el cierre y, después, se mantiene la relación para conseguir refinanciamientos y referidos. Todo queda registrado: llamadas, mensajes, documentos, tareas y fechas.',
    when: 'Úsalo todo el día: es donde ves a quién llamar, qué falta en cada préstamo y qué mensajes debes responder.',
    where: 'Menú de la izquierda (en celular, el botón ☰ arriba a la izquierda).',
    steps: [
      'Empieza en Dashboard: te dice qué necesita tu atención hoy.',
      'Revisa la campana 🔔 (alarmas) y Tareas: son tus pendientes.',
      'Responde en Conversaciones los mensajes de SMS, WhatsApp y correo.',
      'Mueve los préstamos en Pipeline a medida que avanzan.',
      'Si no sabes dónde está algo, usa el buscador de arriba o este botón de Ayuda.',
    ],
    tips: ['Regla de oro: todo lead nuevo se contacta en menos de 5 minutos. El CRM te avisa.', 'No guardes información en tu libreta o en tu celular: si no está en el CRM, el equipo no la ve.'],
    to: '/', tags: 'inicio empezar como funciona basico nuevo usuario tutorial' },
  { id: 'recorrido', group: 'Empieza aquí', icon: '🧭', title: 'El recorrido del lead: desde que entra hasta que cierra',
    what: 'Explica el camino completo de un cliente dentro del CRM, para que entiendas en qué momento estás y qué sigue.',
    where: 'Pipeline (etapas) + Embudos (seguimiento automático).',
    steps: [
      'ENTRA: llega por la web, una guía gratis, la calculadora, un embudo, un anuncio, un Realtor o lo creas tú con "Nuevo préstamo". Queda en la etapa "Nuevo lead".',
      'RESPUESTA INMEDIATA: el CRM le envía un mensaje de bienvenida, te crea la tarea de llamar y te avisa en la campana.',
      'CONTACTADO / PRE-CALIFICACIÓN: hablas con el cliente, revisas ingresos, deudas y crédito, y le recomiendas un programa.',
      'APLICACIÓN: el cliente aplica y sube documentos desde su portal.',
      'PRE-APROBADO: generas la carta de pre-aprobación y el cliente sale a buscar casa con su Realtor. El CRM le da seguimiento y te avisa antes de que venza.',
      'BAJO CONTRATO: el cliente firmó la compra. Se activan las fechas clave (avalúo, contingencias, lock, cierre) y los avisos al Realtor.',
      'PROCESSING → UNDERWRITING → APROBACIÓN CONDICIONAL: se reúnen y se resuelven las condiciones del lender.',
      'CLEAR TO CLOSE → CERRADO: se firma y se fondea. 🎉',
      'DESPUÉS DEL CIERRE: el CRM sigue en contacto por 2 años (aniversarios, reseña, referidos) y te avisa si le conviene refinanciar.',
      'SI NO AVANZA: si no responde o se pierde, pasa a nutrición de largo plazo o reactivación, para recuperarlo más adelante.',
    ],
    tips: ['Cada vez que mueves un préstamo de etapa se crean tareas y mensajes automáticos. Por eso es importante mantener el Pipeline al día.'],
    to: '/pipeline', tags: 'proceso recorrido etapas lead cierre flujo camino' },
  { id: 'buscar', group: 'Empieza aquí', icon: '🔍', title: 'Buscador',
    what: 'Encuentra en segundos a cualquier cliente, préstamo o aliado, y también te dice dónde está cualquier función del CRM.',
    where: 'Barra de arriba. Atajos: Ctrl K o la tecla /.',
    steps: ['Haz clic en el buscador de arriba.', 'Escribe nombre, teléfono, correo, número de préstamo, dirección o LLC. O escribe una función, por ejemplo "carta", "guías" o "comisiones".', 'Usa las flechas ↑ ↓ y Enter, o haz clic en el resultado.'],
    tags: 'buscar search encontrar cliente donde esta' },
  { id: 'alarmas', group: 'Empieza aquí', icon: '🔔', title: 'Alarmas y notificaciones (campana)',
    what: 'Te avisa de todo lo que no se puede quedar suelto: citas, llamadas y tareas, leads sin contactar, mensajes sin responder, fechas legales (LE, CD, lock, avalúo, contingencia), cierres y fechas de cierre pasadas, pre-aprobaciones por vencer, préstamos estancados, documentos por revisar, condiciones abiertas cerca del cierre, firmas pendientes, seguimiento vencido según el puntaje del lead (caliente 2 horas, tibio 5 días, frío 60 días), Real Estate (TVRE), préstamos en estados sin licencia y, para administradores, la salud del sistema (email, SMS, respaldos e IA, con una revisión cada mes).',
    when: 'Revísala varias veces al día. El número rojo indica cuántos avisos tienes.',
    where: 'Campana 🔔 arriba a la derecha.',
    steps: ['Toca la campana para ver los avisos.', 'Haz clic en un aviso para ir directo al cliente o al préstamo.', 'Activa las notificaciones del celular desde la campana para recibirlas aunque no tengas el CRM abierto.', 'En Control → Reparto y avisos ajustas los tiempos y activas o apagas cada tipo de alarma (15 tipos).'],
    tips: ['En iPhone, primero agrega el CRM a la pantalla de inicio (Compartir → Agregar a inicio) y luego activa las notificaciones.'],
    tags: 'alarma alerta campana notificacion recordatorio celular push avisos' },

  // ───────── Tu día a día
  { id: 'dashboard', group: 'Tu día a día', icon: '📊', title: 'Dashboard',
    what: 'Es tu pantalla de inicio. Muestra el volumen en proceso, cerrados del mes, tu meta, el pronóstico de cierres, lo que requiere tu atención, las tareas de hoy y de dónde vienen tus leads.',
    when: 'Al empezar el día y cuando quieras ver cómo va el negocio.',
    where: 'Menú → Dashboard.',
    steps: ['Mira primero "Requiere tu atención": locks por vencer, cierres próximos, leads sin contactar y préstamos estancados.', 'Completa las "Tareas de hoy".', 'Usa "Todo el equipo" o "Mis préstamos" para cambiar la vista.'],
    to: '/', tags: 'inicio resumen metricas meta pronostico' },
  { id: 'inbox', group: 'Tu día a día', icon: '💬', title: 'Conversaciones (SMS, WhatsApp y correo)',
    what: 'Junta en una sola bandeja todos los mensajes con clientes y aliados, para que ninguno se quede sin respuesta. Cada conversación queda guardada en el historial del cliente.',
    when: 'Cada vez que veas el número verde en el menú: son mensajes sin leer.',
    where: 'Menú → Conversaciones.',
    steps: ['Abre la conversación de la izquierda.', 'Escribe tu respuesta y elige el canal (SMS, WhatsApp o correo).', 'Escribe / para insertar una plantilla rápida.', 'Usa "Programar" para que el mensaje salga más tarde.', 'Usa "Sugerir con IA" para que la IA te proponga un texto (tú lo revisas antes de enviar).'],
    tips: ['Solo envía SMS o WhatsApp a personas que dieron su consentimiento. Si alguien responde STOP, el CRM deja de escribirle.'],
    to: '/inbox', tags: 'mensajes whatsapp sms correo email chat bandeja plantillas programar responder' },
  { id: 'tareas', group: 'Tu día a día', icon: '✅', title: 'Tareas',
    what: 'Es tu lista de pendientes: llamadas, documentos por pedir, seguimientos. Muchas se crean solas cuando entra un lead o cambia una etapa.',
    where: 'Menú → Tareas (el número amarillo son las vencidas y las de hoy).',
    steps: ['Elige "Mías" o "Equipo".', 'Marca la casilla cuando termines una tarea.', 'Crea tareas nuevas desde la ficha del préstamo o del cliente.'],
    tips: ['Una tarea vencida también aparece en la campana. Mantén la lista en cero al final del día.'],
    to: '/tasks', tags: 'pendientes to do vencidas recordatorio' },
  { id: 'agenda', group: 'Tu día a día', icon: '📅', title: 'Agenda y citas',
    what: 'Muestra tus citas y las fechas clave de cada préstamo (cierres, avalúos, locks y contingencias). Al cliente le llega un recordatorio el día antes de su cita.',
    where: 'Menú → Agenda.',
    steps: ['Presiona el botón para crear una cita (llamada, reunión o videollamada).', 'Elige el cliente, la fecha y la hora.', 'Las citas que los clientes reservan en el link /agendar entran aquí solas.'],
    to: '/agenda', tags: 'citas calendario llamadas reuniones agendar' },

  // ───────── Préstamos
  { id: 'nuevo', group: 'Préstamos', icon: '➕', title: 'Crear un préstamo o lead nuevo',
    what: 'Registra a una persona interesada en un préstamo cuando te llega por llamada, referido o en persona (los que llegan por la web se crean solos).',
    where: 'Botón dorado "Nuevo préstamo" en el menú izquierdo (en celular: "Nuevo" arriba).',
    steps: ['Presiona "Nuevo préstamo".', 'Escribe los datos del cliente (o elige uno existente).', 'Elige el programa (FHA, Convencional, VA, DSCR, ITIN…), el propósito (compra o refinanciamiento) y el monto aproximado.', 'Guarda. Queda en "Nuevo lead" y empieza su seguimiento automático.'],
    tips: ['Si se crea un cliente repetido, aparece en Control → Duplicados para unirlo.'],
    to: '/pipeline', tags: 'nuevo lead prestamo crear cliente agregar registrar' },
  { id: 'pipeline', group: 'Préstamos', icon: '🗂️', title: 'Pipeline (etapas del préstamo)',
    what: 'Es el tablero donde ves todos los préstamos ordenados por etapa. Te dice en un vistazo cuántos préstamos tienes, cuánto volumen y dónde se están atascando.',
    when: 'Cada vez que un préstamo avanza, muévelo de etapa.',
    where: 'Menú → Pipeline.',
    steps: ['Las etapas son: Nuevo lead → Contactado → Pre-calificación → Aplicación → Pre-aprobado → Bajo contrato → Processing → Underwriting → Aprobación condicional → Clear to Close → Cerrado.', 'Arrastra la tarjeta del préstamo a la siguiente etapa (o cámbiala dentro del préstamo).', 'Haz clic en una tarjeta para abrir el préstamo.', 'Arriba puedes cambiar a otros pipelines (por ejemplo, Realtors).'],
    tips: ['Cada cambio de etapa dispara automáticamente tareas, mensajes al cliente y avisos al Realtor.'],
    to: '/pipeline', tags: 'etapas kanban tablero mover arrastrar' },
  { id: 'prestamo', group: 'Préstamos', icon: '📁', title: 'Ficha del préstamo',
    what: 'Es el expediente completo de un préstamo: datos del cliente, programa, montos, documentos, tareas, mensajes y todo el historial.',
    where: 'Haz clic en cualquier préstamo (desde Pipeline, Clientes o el buscador).',
    steps: ['Arriba: botones para Llamar, WhatsApp, Link del portal, Carta pre-aprobación, revisión con IA y export MISMO.', 'Pestaña Resumen: lo más importante y la actividad.', 'Detalles del préstamo: montos, tasa, propiedad y fechas.', 'Documentos: lo que falta, lo recibido y lo aprobado.', 'Tareas y Conversación: los pendientes y mensajes de ese cliente.'],
    to: '/pipeline', tags: 'detalle documentos condiciones portal firma mismo expediente' },
  { id: 'rutas', group: 'Préstamos', icon: '🧭', title: 'Ruta A / Ruta B, tipo de cliente y escalación',
    what: 'Cada préstamo se clasifica para saber por dónde va y quién decide. Ruta A = vivienda principal, va por tu lender socio (Convencional, FHA, VA, USDA). Ruta B = inversión o renta, va por TVL Direct (DSCR, Fix & Flip, Bridge, Foreign National…). A esto se le llama la Regla Diamond. Además cada cliente tiene un tipo (TYPE-A a TYPE-H) y un color de escalación.',
    when: 'Al calificar al cliente, antes de elegir lender.',
    where: 'Ficha del préstamo → Detalles → tarjeta "Clasificación". La ruta sale como etiqueta arriba del préstamo y como letra A/B en la tarjeta del Pipeline.',
    steps: ['La ruta se calcula sola con el programa y la ocupación: si cambias a inversión, pasa a Ruta B.', 'Elige el tipo de cliente; si no eliges, el CRM te muestra uno sugerido.', 'Pon la escalación: Verde = normal, Amarillo = necesita atención, Rojo = decide el Loan Officer principal.', 'Si tienes un processor de respaldo, asígnalo en Equipo: cubre cuando el principal no está.'],
    tips: ['TYPE-A primer comprador · B dueño (refi/HELOC) · C inversionista · D extranjero (Foreign National) · E dueño de negocio · F partner/referido · G en riesgo · H builder.', 'Si la propiedad está en un estado donde no tienes licencia, sale un aviso rojo en la ficha y en la campana. Los estados se configuran en Ajustes → Empresa.'],
    to: '/pipeline', tags: 'ruta a b diamond loan factory tvl direct tipo cliente type escalacion verde amarillo rojo processor respaldo licencia estado' },
  { id: 'lenders', group: 'Préstamos', icon: '🏦', title: 'Catálogo de lenders',
    what: 'La lista de lenders con los que trabajas, ordenados por categoría (Non-QM DSCR, Hard Money, Private, Commercial, Convencional), con sus programas, notas y restricciones. Sirve para elegir rápido quién toma cada escenario.',
    when: 'Cuando vas a decidir a qué lender mandar un préstamo, sobre todo inversión o Foreign National.',
    where: 'Ajustes → Lenders. En la ficha del préstamo, al escribir el lender te sugiere los del catálogo.',
    steps: ['Busca por lo que necesitas: "Foreign National", "STR", un estado…', 'Lee programas y restricciones (en rojo) antes de presentar.', 'Agrega o edita lenders con el botón Agregar / Editar (Loan Officer o admin).', 'En el préstamo escribe el lender y su # de préstamo: el # aparece en la tarjeta del Pipeline y el buscador lo encuentra.'],
    tips: ['Si eliges un lender que no acepta Foreign National para un préstamo Foreign National, el CRM te avisa.', 'Las guías cambian seguido: confirma siempre con el Account Executive.'],
    to: '/settings/lenders', tags: 'lender lenders champions visio lendz logan loan factory foreign national dscr catalogo numero prestamo' },
  { id: 'carta', group: 'Préstamos', icon: '📄', title: 'Carta de pre-aprobación',
    what: 'Genera la carta oficial con tu membrete para que el cliente y su Realtor puedan hacer ofertas por una casa.',
    when: 'Cuando el cliente ya está pre-aprobado o cuando necesita una carta ajustada al precio de una oferta.',
    where: 'Pipeline → abre el préstamo → botón dorado "Carta pre-aprobación" (arriba a la derecha).',
    steps: ['Abre el préstamo del cliente.', 'Presiona el botón dorado "Carta pre-aprobación".', 'Revisa nombres, precio de compra, monto del préstamo, programa y fecha de vencimiento.', 'Elige español o inglés.', 'Presiona Imprimir / Guardar PDF y envíala. Queda anotado en el historial.'],
    tips: ['Ajusta el precio a la oferta exacta: no muestres al vendedor el máximo que califica el cliente.'],
    to: '/pipeline', tags: 'carta preaprobacion pre-aprobacion letter pdf imprimir realtor oferta' },
  { id: 'portal', group: 'Préstamos', icon: '🔗', title: 'Portal del cliente',
    what: 'Es una página privada para cada cliente donde ve en qué etapa va su préstamo, sube sus documentos y firma digitalmente. Te ahorra llamadas de "¿cómo va lo mío?".',
    where: 'Ficha del préstamo → botón "Link del portal".',
    steps: ['Presiona "Link del portal" para copiarlo.', 'Envíalo al cliente por WhatsApp o correo.', 'Cuando el cliente sube un documento, te llega un aviso.'],
    tags: 'portal cliente documentos subir firmar link firma digital' },
  { id: 'clientes', group: 'Préstamos', icon: '👥', title: 'Clientes',
    what: 'Es tu base de datos de compradores, inversionistas y sus empresas (LLC). Cada cliente tiene su historial, préstamos, fechas especiales y consentimientos.',
    where: 'Menú → Clientes.',
    steps: ['Busca o filtra al cliente.', 'Ábrelo para ver todos sus préstamos y su historial.', 'Usa "Nuevo cliente" para registrar a alguien sin crear un préstamo todavía.'],
    to: '/contacts', tags: 'contactos borrowers base de datos llc inversionistas' },
  { id: 'calc', group: 'Préstamos', icon: '🧮', title: 'Calculadoras',
    what: 'Te ayudan durante las llamadas a dar números al cliente: pago mensual, cuánto puede comprar, si le conviene refinanciar, análisis DSCR y Fix & Flip, y comparación de programas.',
    where: 'Menú → Calculadoras.',
    steps: ['Elige la calculadora de arriba.', 'Llena los datos.', 'Puedes imprimir el resultado para el cliente.'],
    tips: ['Los resultados son estimados. Para clientes existe la calculadora pública en el link /calculadora.'],
    to: '/calculators', tags: 'calcular pago dscr flip refi comparar programas cuanto califico' },

  // ───────── Conseguir clientes
  { id: 'embudos', group: 'Conseguir clientes', icon: '🎯', title: 'Embudos (captación y seguimiento automático)',
    what: 'Los embudos captan leads y les dan seguimiento solos, por SMS, correo y tareas para ti, desde el primer minuto hasta años después del cierre. Así ningún lead se enfría.',
    where: 'Menú → Embudos.',
    steps: ['"Mapa del lead": ve en qué paso del proceso está cada grupo de clientes.', '"Seguimiento automático": 11 secuencias: respuesta inmediata (14 días), documentos pendientes, nutrición de compradores, de inversionistas y de refinanciamiento (12 meses), plan de crédito (90 días), pre-aprobado, bajo contrato, post-cierre (2 años), cliente para siempre (años 3 a 10) y reactivación.', '"Páginas de captación": links listos para tus anuncios de Facebook, Instagram y TikTok.', 'Cada secuencia y cada página tiene su interruptor Activo / Apagado. "Pausar seguimiento" apaga todo de una vez.'],
    tips: ['Las secuencias se detienen solas cuando el cliente responde, para que hables tú con él.', 'El CRM elige solo la nutrición correcta: un inversionista recibe contenido de inversión y un dueño de casa, de refinanciamiento.', 'Si apagas una secuencia, los clientes que ya estaban en ella quedan en pausa y no entran nuevos.'],
    to: '/funnels', tags: 'funnel secuencias nutricion landing captacion anuncios seguimiento' },
  { id: 'crecimiento', group: 'Conseguir clientes', icon: '🌱', title: 'Crecimiento',
    what: 'Te genera más negocio con los clientes que ya tienes y con contenido de valor.',
    where: 'Menú → Crecimiento.',
    steps: ['Refinanciamiento: te muestra clientes a los que les podría convenir refinanciar según la tasa del mercado.', 'Referidos: cada cliente tiene un link para recomendarte.', 'Guías: 27 guías gratis (comprar, crédito, refinanciar, invertir). Quien la descarga entra como lead. Usa "Copiar post para redes" y el interruptor para activar o apagar cada guía.', 'Reseñas: pide reseñas a clientes felices.', 'Fechas especiales: cumpleaños y aniversarios de compra.', 'Newsletter: correos masivos a tu base de datos.'],
    to: '/crecimiento', tags: 'guias referidos resenas refinanciar newsletter cumpleanos leads crecer' },
  { id: 'links', group: 'Conseguir clientes', icon: '🌐', title: 'Links públicos para clientes',
    what: 'Son páginas con tu marca que puedes compartir en anuncios, la bio de Instagram, videos y WhatsApp. Todo lo que llega por ahí entra solo al CRM.',
    where: 'Menú → Links para clientes: ahí están todos, con cuándo usar cada uno, botón de WhatsApp, mensaje listo y QR. También puedes escribirlos después de tu dominio:',
    steps: ['/web → tu sitio web (se administra en /web/panel).', '/apply → aplicación para préstamo.', '/calculadora → calculadora de hipoteca.', '/agendar → el cliente reserva una cita contigo.', '/guia → todas las guías gratis.', '/alerta-tasa → el cliente pide que le avises cuando baje la tasa.', '/analizador → analizador de propiedades (6 escenarios).', '/herramientas → todas las calculadoras: rentar o comprar, ayudas para el inicial, costos de cierre, crédito, negocio propio, equity y checklist de documentos.', '/tarjeta → tu tarjeta digital (llamar, WhatsApp, agendar, guardar contacto).'],
    to: '/links',
    tags: 'links publicos apply calculadora agendar guia web pagina compartir bio' },

  // ───────── Realtors y aliados
  { id: 'aliados', group: 'Realtors y aliados', icon: '🤝', title: 'Aliados (Realtors y otros)',
    what: 'Aquí manejas a los Realtors, compañías de título, seguros, CPAs y builders que te refieren negocio. Ves cuántos clientes te mandó cada uno y cuántos cerraron.',
    where: 'Menú → Aliados.',
    steps: ['Usa "Nuevo aliado" para registrarlo.', 'Abre al aliado para ver sus clientes y enviarle su link del portal de aliado.', 'Genera su reporte en PDF y su flyer con tu marca.'],
    tips: ['El Realtor solo ve el primer nombre y la inicial del apellido del cliente, para proteger su privacidad.', 'No se pagan comisiones por referidos a Realtors (RESPA).'],
    to: '/partners', tags: 'realtor agentes partners flyer reporte aliado' },

  { id: 'landings', group: 'Conseguir clientes', icon: '🚀', title: 'Landings y webinars (inversionistas, primeros compradores, masterclass)',
    what: 'Tus 4 embudos de GHL ahora viven en tu web: Inversionistas y empresarios (landing → diagnóstico → plan → cita), Test primeros compradores (test → resultado → guía → cita), Webinar primeros compradores y Masterclass inversionistas (registro → lugar reservado → sala). Cada formulario crea el lead en el Pipeline con su embudo, programa, puntaje y respuestas.',
    when: 'Para tus campañas de anuncios, redes y webinars: comparte el enlace de cada landing.',
    where: 'Panel de la página web (/web/panel) → "Landings y webinars". Los leads llegan al Pipeline con el embudo "web-…".',
    steps: ['En el panel, enciende o apaga cada landing y copia sus enlaces.', 'Webinars: pon la fecha, la hora, la duración y el enlace de Zoom (privado). Agrega la repetición cuando la tengas.', 'Cada registrado recibe su enlace personal a la sala y recordatorios 1 día, 1 hora y 10 minutos antes (SMS solo con su consentimiento).', 'Después del evento el CRM te deja una tarea para llamar a cada registrado: con prioridad alta a quien asistió.'],
    tips: ['El enlace de Zoom nunca aparece en la página: la sala lo muestra solo a los registrados, 15 minutos antes y durante el evento.', 'Al agendar desde una landing, el cliente ve la página de "cita confirmada" de su embudo.', 'Los textos, imágenes y secciones de estas páginas se editan como el resto del sitio.'],
    to: '/', tags: 'landing landings webinar masterclass zoom repeticion registro sala embudo ghl test primeros compradores inversionistas empresarios diagnostico' },
  { id: 'tvre', group: 'Realtors y aliados', icon: '🏠', title: 'TVRE · Real Estate (compradores, vendedores e inversionistas)',
    what: 'El pipeline de bienes raíces de tu empresa. Un solo tablero para compradores, vendedores e inversionistas (el tipo es un campo). Sus etapas: Nuevo Lead RE → Consulta Agendada → Calificación → Acuerdo Firmado → Activo en Mercado → Oferta/Negociación → Bajo Contrato → Financiamiento/Clear to Close → Cerrado. Comparte la entrada (Lead to Loan) y la salida (post-cierre) con la parte de préstamos.',
    when: 'Cada vez que alguien quiere comprar, vender o invertir con el equipo de Real Estate.',
    where: 'Menú → Pipeline → pestaña "TVRE · Real Estate". Desde un préstamo: botón "Oportunidad TVRE".',
    steps: ['Crea la oportunidad y elige el tipo de operación (obligatorio), objetivo y fuente.', 'Llena la "Ficha Real Estate": propiedad, financiamiento, fechas clave y comisión. Guarda.', 'Cross-sell automático: si un comprador o inversionista llega a Calificación sin pre-aprobación, el CRM le crea su préstamo en el CRM, le avisa al Loan Officer y le deja la tarea de entregar la divulgación AfBA.', 'Cuando el préstamo vinculado llega a Clear to Close, la oportunidad pasa sola a Financiamiento/CTC.', 'Al pasar a Cerrado se calcula la comisión (precio final × % y menos el split del broker) y se crea su seguimiento post-cierre.', 'Si se pierde, el motivo es obligatorio. "Sin financiamiento" lo inscribe en el plan de crédito de 90 días (Loan Recovery).', 'Usa "Pausa" para clientes que retoman más adelante.'],
    tips: ['Avisos automáticos: due diligence a 5, 2 y 1 días; acuerdo por vencer en 15 días; pre-aprobación por vencer en 10 días; más de 7 días en Calificación sin acuerdo; 14 días sin actividad en las primeras etapas.', 'Arriba del tablero está el Resumen: cierres del mes y del año con comisión neta, cierres próximos, due diligence de la semana, % de cross-sell y fuentes que más cierran.', 'Cuando la misma persona es agente y loan officer en la misma operación, entrega siempre la divulgación de Affiliated Business Arrangement (AfBA). Confirma formularios de Georgia y el split con tu broker.'],
    to: '/pipeline', tags: 'tvre real estate bienes raices comprador vendedor inversionista nicole due diligence acuerdo comision cross-sell afba listing' },

  // ───────── Control y reportes
  { id: 'control', group: 'Control y reportes', icon: '🛡️', title: 'Control',
    what: 'Protege tu licencia y tu negocio: aquí vigilas las fechas de cumplimiento y lo que no puede fallar.',
    where: 'Menú → Control.',
    steps: ['Vencimientos: fechas legales (TRID), locks, pre-aprobaciones y contingencias.', 'Condiciones: lo que pide el lender para aprobar.', 'Duplicados: clientes repetidos para unirlos.', 'Comisiones y Costo por fuente (solo administradores).', 'Encuestas: satisfacción de los clientes.', 'Reparto y avisos: a quién se le asigna cada lead nuevo.'],
    to: '/control', tags: 'comisiones duplicados vencimientos encuestas nps costo trid condiciones reparto' },
  { id: 'reportes', group: 'Control y reportes', icon: '📈', title: 'Reportes',
    what: 'Te dice qué fuentes, programas y aliados generan tu negocio, para que inviertas tu tiempo y tu dinero donde funciona.',
    where: 'Menú → Reportes.',
    steps: ['Elige el rango de fechas.', 'Revisa leads, cerrados y conversión por fuente, programa y aliado.', 'Usa "Exportar" para descargar los datos en CSV (Excel).'],
    to: '/reports', tags: 'graficas estadisticas produccion fuentes conversion' },

  // ───────── Configuración
  { id: 'etapas', group: 'Configuración', icon: '⚙️', title: 'Editar etapas y crear pipelines',
    what: 'Te deja adaptar el Pipeline a tu forma de trabajar: renombrar, ordenar, ocultar o agregar etapas, y crear pipelines propios (por ejemplo, para Realtors o inversionistas), cada uno con sus automatizaciones.',
    where: 'Pipeline → "Crear y configurar" → 🏠 Hipotecas u otro pipeline.',
    steps: ['Elige el pipeline que quieres editar.', 'Cambia nombres, orden o visibilidad de las etapas.', 'Agrega etapas propias o elimínalas (sus préstamos se mueven a otra etapa).', 'Define qué pasa automáticamente al entrar a cada etapa.'],
    tips: ['Las etapas base no se pueden borrar, solo renombrar u ocultar.'],
    to: '/pipelines/ajustes', tags: 'pipeline modificar eliminar etapa ajustes automatizaciones configurar' },
  { id: 'ajustes', group: 'Configuración', icon: '🔧', title: 'Ajustes',
    what: 'Aquí se configura el CRM.',
    where: 'Menú → Ajustes.',
    steps: ['Mi perfil: tu nombre, teléfono, NMLS y firma.', 'Seguridad: contraseña y verificación en dos pasos (2FA).', 'Empresa: datos de la compañía (solo administradores).', 'Usuarios: crear cuentas para tu equipo (solo administradores).', 'Plantillas: mensajes rápidos que usas con /.', 'Automatizaciones: qué pasa en cada etapa.', 'Respuestas automáticas: respuesta cuando escribe un cliente fuera de horario.', 'Formulario web: el formulario para tu sitio.', 'IA y respaldos / Auditoría: solo administradores.'],
    to: '/settings', tags: 'configuracion usuarios seguridad plantillas perfil contrasena 2fa' },
  // ───────── Nuevas herramientas
  { id: 'patrimonio', group: 'Conseguir clientes', icon: '🏡', title: 'Reporte mensual de patrimonio (clientes cerrados)',
    what: 'Cada mes le envía a tus clientes cerrados un correo con cuánto vale su casa o propiedad, cuánto deben y cuánto patrimonio (equity) tienen. Si les conviene un refi, un HELOC o comprar otra, con un clic te avisan y te llega una tarea caliente.',
    when: 'Para no perder a tus clientes después del cierre: vuelven a ti para refinanciar, sacar equity o comprar la próxima.',
    where: 'Crecimiento → pestaña "Patrimonio".',
    steps: ['Revisa que en Ajustes estén la dirección de la empresa y el correo (SMTP) configurados.', 'En Crecimiento → Patrimonio revisa la lista y, si sabes el valor real de alguna casa, ponlo con el lápiz.', 'Usa "Vista previa" para ver el correo de un cliente.', 'Activa el envío mensual y elige el día del mes. También puedes "Enviar ahora".', 'Cuando un cliente pulse "Quiero revisar un refi / HELOC / comprar otra", te llega una tarea y una alerta.'],
    tips: ['Los valores son estimados (apreciación anual que tú defines). El correo lo dice claramente.', 'Incluye enlace para darse de baja y la dirección de la empresa (CAN-SPAM).'],
    to: '/crecimiento?tab=equity', tags: 'patrimonio equity refi heloc reporte mensual clientes cerrados valor casa' },
  { id: 'ruta-credito', group: 'Préstamos', icon: '📈', title: 'Ruta de crédito (leads que aún no califican)',
    what: 'En vez de perder al cliente que no califica hoy, le das un plan de 3 a 12 meses con pasos claros y una meta de puntaje. El CRM revisa el avance cada 30 días y te avisa cuando ya está listo para pre-aprobar.',
    where: 'Dentro del préstamo (pestaña Resumen) → tarjeta "Ruta de crédito". El resumen de todos está en Crecimiento → "Ruta de crédito".',
    steps: ['Abre el préstamo del lead y pulsa "Crear ruta de crédito".', 'Pon el puntaje actual, la meta y los meses; ajusta los pasos si quieres.', 'Cada 30 días te sale una tarea para hacer el chequeo: anota el nuevo puntaje y marca los pasos cumplidos.', 'El cliente ve su avance en su portal.', 'Al llegar a la meta, el préstamo vuelve a Pre-calificación con prioridad alta.'],
    tips: ['El préstamo queda "en pausa" mientras tanto: no cuenta como perdido.', 'Es una guía educativa: no prometas aprobación.'],
    to: '/crecimiento?tab=credit', tags: 'ruta credito puntaje score no califica plan mejorar credito' },
  { id: 'reactivar', group: 'Conseguir clientes', icon: '♻️', title: 'Reactivar leads dormidos (IA redacta, tú apruebas)',
    what: 'Cada lunes el CRM busca leads que llevan tiempo sin contacto y prepara un mensaje personalizado para cada uno. Nada se envía sin que tú lo apruebes.',
    where: 'Crecimiento → pestaña "Reactivar".',
    steps: ['Entra a Crecimiento → Reactivar (o pulsa "Buscar ahora").', 'Lee cada borrador; edítalo si quieres.', 'Elige correo o SMS (SMS solo si el cliente dio consentimiento) o ábrelo en WhatsApp.', 'Pulsa Aprobar y enviar, o Descartar.', 'Si responde, lo verás en Conversaciones; te queda una tarea de seguimiento en 3 días.'],
    tips: ['Con ANTHROPIC_API_KEY en Entorno los mensajes los redacta la IA; sin ella usa una plantilla.', 'Nunca promete tasas ni aprobación.'],
    to: '/crecimiento?tab=reactivar', tags: 'reactivar dormidos leads frios ia mensajes recuperar' },
  { id: 'notas-llamada', group: 'Tu día a día', icon: '📞', title: 'Notas de llamada con IA',
    what: 'Después de una llamada, escribes o dictas lo que hablaste y la IA arma un resumen, detecta datos (ingreso, deudas, crédito, precio, inicial…) y sugiere tareas. Tú marcas qué guardar.',
    where: 'Dentro del préstamo → botón "Notas de llamada" (arriba, junto a Llamar).',
    steps: ['Pulsa "Notas de llamada".', 'Escribe, pega o pulsa "Dictar" y habla (Chrome/Edge).', 'Pulsa "Analizar con IA".', 'Revisa el resumen, marca los datos y tareas que quieres guardar.', 'Pulsa "Aprobar y guardar". Queda en la actividad del préstamo.'],
    tips: ['Dicta tus propias notas: no grabes la llamada sin permiso (Florida, California y otros estados exigen el consentimiento de todos).', 'Sin IA también puedes "Guardar como nota sin IA".'],
    tags: 'notas llamada dictar voz resumen ia tareas' },
  { id: 'analizador', group: 'Conseguir clientes', icon: '📊', title: 'Analizador de inversión (DSCR, Airbnb, Fix & Flip)',
    what: 'Página pública donde un inversionista mete los números de una propiedad y ve al instante el DSCR, flujo de caja, cash-on-cash o la ganancia del flip. Para ver su reporte deja sus datos y entra como lead de inversión.',
    where: 'Link público: /analizador (compártelo en redes, WhatsApp y anuncios). Los leads entran con el embudo "analizador".',
    steps: ['Copia el link de tu dominio + /analizador.', 'Compártelo con inversionistas o en tus anuncios.', 'Cuando alguien pide su reporte, se crea el lead con el programa (DSCR / STR / Fix & Flip) y el link del reporte en la actividad.'],
    tips: ['La tasa de ejemplo sale de Crecimiento (tasa de mercado + 1.25) o de la tasa de inversión que pongas en Ajustes.', 'Usa ?tipo=str o ?tipo=flip para abrir directo en esa pestaña.'],
    to: '/funnels', tags: 'analizador inversion dscr airbnb str flip calculadora inversionista' },
  { id: 'open-house', group: 'Realtors y aliados', icon: '🏠', title: 'Kit Open House para Realtors',
    what: 'El Realtor crea desde su portal un QR para su open house. Los visitantes se registran en el celular, ven el pago estimado con 3.5%, 5%, 10% y 20% de inicial, y quedan como leads tuyos asignados a ese Realtor.',
    where: 'Portal del Realtor (su link) → sección "Kit Open House".',
    steps: ['Envía al Realtor el link de su portal (Aliados → el Realtor → Copiar link del portal).', 'Él crea el open house con dirección y precio, e imprime el cartel con el QR.', 'Cada visitante que se registra te llega como lead con la etiqueta Open House y una alerta al Realtor.', 'El Realtor ve cuántas visitas y registros tuvo (solo nombre e inicial del apellido).'],
    tips: ['Para que se vean los pagos, pon la tasa de mercado y el APR en Crecimiento.', 'RESPETA RESPA: no se paga nada al Realtor por los referidos.'],
    to: '/partners', tags: 'open house realtor qr cartel visitantes registro' },
  { id: 'cartas-oferta', group: 'Realtors y aliados', icon: '✉️', title: 'Cartas de pre-aprobación para ofertas (pedidas por el Realtor)',
    what: 'El Realtor pide desde su portal una carta con la dirección y el precio exactos de la oferta. Te llega una alerta, la apruebas con un clic y al Realtor le llega por correo el link para imprimirla.',
    where: 'Menú → "Cartas para ofertas". También aparece un aviso en el Dashboard.',
    steps: ['El Realtor elige al cliente (solo los ya pre-aprobados), escribe dirección y precio.', 'Te llega la alerta y una tarea de prioridad alta.', 'En "Cartas para ofertas" revisa: si dice "Supera la pre-aprobación", confirma antes.', 'Pulsa "Aprobar carta", ajusta el monto y la vigencia y emite. O "No emitir" con un motivo (sin datos privados).'],
    tips: ['La carta queda registrada en la actividad del préstamo.', 'La carta normal (sin oferta) sigue en el préstamo → "Carta pre-aprobación".'],
    to: '/cartas', tags: 'carta pre aprobacion oferta realtor preaprobacion letter' },
  { id: 'marca-blanca', group: 'Configuración', icon: '🏷️', title: 'Marca blanca: tu nombre, logo, color y módulos',
    what: 'Todo el CRM, la página web y su panel usan la marca de Ajustes → Marca: empresa, Loan Officer, NMLS, lender socio, logo, color y módulos activos. Una instalación nueva abre un asistente de 4 pasos.',
    where: 'Ajustes → Marca (solo administradores).',
    steps: ['Llena empresa, teléfono, correo, dominio y dirección.', 'Pon el Loan Officer principal con su NMLS y, si aplica, el lender socio con su NMLS.', 'Sube el logo horizontal y el ícono cuadrado, y elige el color.', 'Apaga los módulos que no se usan (bienes raíces, redes, web, inversionistas).', 'Guarda: la web y el CRM cambian al instante.'],
    tips: ['En la web, nombres, NMLS, socio y dominio se cambian solos. Las fotos y los textos personales (Sobre mí, testimonios) se cambian en Panel de la web.', 'Cada empresa necesita su propia instalación (servicio en Easypanel, volumen y claves). Nunca copies la carpeta /data de otra empresa.'],
    to: '/settings/marca', tags: 'marca blanca white label logo color nombre empresa nmls socio modulos instalacion vender' },
  { id: 'velocidad', group: 'Conseguir clientes', icon: '⏱️', title: 'Velocidad de respuesta (speed to lead)',
    what: 'Mide cuántos minutos pasan desde que entra un lead hasta que alguien del equipo lo contacta (mensaje, llamada o cambio de etapa). Las respuestas automáticas no cuentan.',
    where: 'Reportes → Velocidad de respuesta. En el inicio verás tu propio tiempo de los últimos 30 días.',
    steps: ['Revisa la mediana y el % contactado en 5 minutos: la meta es 80% o más.', 'Mira el ranking por Loan Officer y la lista "Esperando contacto ahora".', 'Usa "Llamar desde el CRM" o un mensaje: el reloj se detiene en el primer contacto humano.'],
    tips: ['El costo por lead y por cierre de cada fuente está en Control → Costo por fuente.'], to: '/reports', tags: 'velocidad speed to lead minutos contacto ranking respuesta' },
  { id: 'llamadas', group: 'Préstamos', icon: '📞', title: 'Llamar desde el CRM (con grabación opcional)',
    what: 'El CRM llama primero a tu celular y, al contestar, marca al cliente mostrando el número de la empresa. La llamada queda en el expediente; si la grabas, el cliente oye primero un aviso y al final tienes la transcripción y un resumen con IA para revisar.',
    where: 'En cada préstamo, botón "Llamar desde el CRM".',
    steps: ['Pon tu celular en Ajustes → Mi perfil.', 'En el préstamo toca "Llamar desde el CRM", marca "Grabar y transcribir" si quieres, y contesta tu teléfono.', 'Al terminar, abre la llamada y toca "Revisar y guardar notas en el expediente".'],
    tips: ['Florida pide el permiso de todos para grabar: por eso el aviso es automático.', 'El administrador lo activa con las variables de Twilio en Entorno.'], to: '/pipeline', tags: 'llamar llamada twilio voz grabar grabacion transcripcion click to call' },
  { id: 'calendario-sync', group: 'Tu día a día', icon: '🗓️', title: 'Sincronizar Google Calendar u Outlook',
    what: 'Tus citas del CRM aparecen en tu calendario (y se mueven o cancelan solas). Tus compromisos personales aparecen en Agenda como "Ocupado".',
    where: 'Ajustes → Calendario.', steps: ['Toca "Conectar" en Google u Outlook y acepta el permiso.', 'Se sincroniza cada 10 minutos; también puedes tocar "Sincronizar ahora".'],
    tips: ['El administrador lo activa una vez con GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET o MS_CLIENT_ID / MS_CLIENT_SECRET en Entorno.'], to: '/settings/calendar', tags: 'calendario google outlook microsoft sincronizar agenda ocupado' },
  { id: 'licencias', group: 'Configuración', icon: '🪪', title: 'Licencias por Loan Officer',
    what: 'Registra el NMLS y las licencias estatales de cada Loan Officer con su vencimiento. El CRM avisa si un préstamo está en un estado sin licencia vigente y 60, 30 y 7 días antes de que venza una licencia.',
    where: 'Ajustes → Licencias.', steps: ['Agrega cada licencia: estado, número y fecha de vencimiento.', 'Si un Loan Officer no tiene licencias registradas, se usa la lista de estados de la empresa.'],
    tips: ['El aviso rojo aparece arriba del préstamo y en la campana de alertas.'], to: '/settings/licenses', tags: 'licencia licencias nmls estado vencimiento safe act compliance' },
  { id: 'seguridad-pro', group: 'Configuración', icon: '🔒', title: 'Seguridad: cierre por inactividad y aviso de dispositivo nuevo',
    what: 'La sesión se cierra sola si nadie usa el CRM durante el tiempo elegido, y cada usuario recibe un aviso si su cuenta se abre en un navegador o equipo nuevo.',
    where: 'Ajustes → Seguridad (Mis dispositivos; el administrador ve Políticas de la empresa).',
    steps: ['El administrador elige el tiempo de inactividad (recomendado: 1 hora).', 'Si te llega un aviso que no reconoces: cierra las demás sesiones y cambia tu contraseña.'],
    tips: ['Ayuda con la regla de protección de datos (GLBA / FTC Safeguards).'], to: '/settings/security', tags: 'seguridad inactividad sesion dispositivo nuevo aviso glba' },
  { id: '2fa-obligatoria', group: 'Configuración', icon: '🔐', title: 'Verificación en 2 pasos obligatoria',
    what: 'Administradores y Loan Officers entran con contraseña y un código de su teléfono. Hasta activarla, el CRM solo les muestra la pantalla para configurarla.',
    where: 'Aparece sola al entrar. Ajustes → Seguridad para verla; el administrador la puede desactivar en Políticas de la empresa (no recomendado).',
    steps: ['Instala Google Authenticator, Microsoft Authenticator o 1Password.', 'Escanea el código QR y escribe los 6 dígitos.', 'Si cambias de teléfono, pide a un administrador "Reiniciar 2FA" en Ajustes → Usuarios.'],
    tips: ['La exige la FTC Safeguards Rule para quien accede a datos de clientes.'], to: '/settings/security', tags: '2fa mfa dos pasos codigo autenticador obligatoria safeguards' },
  { id: 'horario-legal', group: 'Configuración', icon: '⏰', title: 'Horario legal de mensajes automáticos (FTSA / TCPA)',
    what: 'Los SMS y WhatsApp automáticos solo salen de 8 am a 8 pm en la hora del cliente (según su estado) y máximo 3 en 24 horas. Si toca fuera de horario, el mensaje se reprograma solo y queda anotado en la actividad.',
    where: 'Siempre activo. Ajustes → Seguridad → Políticas de la empresa.',
    steps: ['No tienes que hacer nada: secuencias, recordatorios y automatizaciones lo respetan.', 'Las respuestas a un cliente que acaba de escribir sí salen al momento.', 'Tus mensajes manuales no se detienen: tú decides la hora.'],
    tips: ['Florida (FTSA) solo permite de 8 am a 8 pm y 3 mensajes en 24 horas sobre el mismo tema.', 'En estados con dos zonas horarias (FL, TN) se usa la más restrictiva.'], to: '/settings/security', tags: 'horario ftsa tcpa florida 8 pm sms whatsapp automaticos reprogramado' },
  { id: 'ia-revision', group: 'Configuración', icon: '🤖', title: 'La IA no envía tasas, pagos ni promesas',
    what: 'Si una respuesta de la IA menciona porcentajes, dinero, APR, pagos o garantías, o pide datos sensibles, no se envía: se crea una tarea con el borrador para que la revises. En el chat de la web, el visitante recibe una respuesta segura que lo invita a agendar.',
    where: 'Tareas (🤖 Revisar respuesta de la IA) y la actividad del préstamo.',
    steps: ['Abre la tarea, revisa el borrador y, si está bien, envíalo tú desde la conversación.'], tips: ['Protege contra Reg Z (términos que obligan a dar el APR completo) y UDAAP.'], to: '/tasks', tags: 'ia revision tasas pagos reg z udaap borrador' },
  { id: 'papelera', group: 'Configuración', icon: '🗑️', title: 'Papelera de documentos y retención de datos',
    what: 'Solo administradores y Loan Officers pueden borrar documentos o condiciones. Lo borrado queda 30 días en la papelera y se puede restaurar. El administrador ve qué clientes pasaron el tiempo de retención para eliminarlos.',
    where: 'Ajustes → Papelera y datos.',
    steps: ['Para recuperar un documento: Restaurar.', 'Retención: revisa la lista, confirma con Loan Factory si alguno debe conservarse y escribe ELIMINAR.'],
    tips: ['Leads y solicitudes que no cerraron: 25 meses (ECOA). Préstamos cerrados: 5 años.'], to: '/settings/datos', tags: 'papelera borrar restaurar documentos retencion eliminar datos safeguards' },
  { id: 'consentimientos', group: 'Préstamos', icon: '✅', title: 'Consentimientos y autorización del Realtor',
    what: 'Cada formulario guarda la prueba del consentimiento TCPA: texto exacto, fecha, página, IP y navegador. Las bajas (STOP, correo) también quedan. El Realtor solo ve un préstamo cuando el cliente lo autoriza.',
    where: 'Ficha del préstamo → Consentimientos, y el interruptor bajo "Realtor" en Equipo y aliados.',
    steps: ['El cliente autoriza desde su portal ("¿Tu Realtor puede ver el avance?").', 'Si lo autorizó por escrito o por llamada, activa el interruptor tú; queda registrado con tu nombre.'],
    tips: ['Los préstamos que ya tenían Realtor antes de este cambio quedaron autorizados.', 'Si cambias el Realtor del préstamo, se pide autorización de nuevo.'], to: '/pipeline', tags: 'consentimiento tcpa prueba realtor autorizacion compartir glba privacidad' },
  { id: 'estado-sistema', group: 'Configuración', icon: '🩺', title: 'Estado del sistema',
    what: 'Una lista de todo lo que hace funcionar el CRM: servidor, disco, base de datos, respaldos, email, SMS, WhatsApp, IA, llamadas, calendarios y seguridad, con cómo arreglar lo que falla.',
    where: 'Ajustes → Estado del sistema (administradores).', steps: ['Revisa lo que está en rojo o amarillo y sigue "Cómo arreglarlo".', 'Configura un monitor externo gratis con la dirección que aparece abajo para saber si el CRM se cae.'],
    tips: [], to: '/settings/status', tags: 'estado sistema salud monitoreo uptime respaldo disco caido' },
  { id: 'llamar-primero', group: 'Tu día a día', icon: '🔥', title: 'Llamar primero (interés de cada lead)',
    what: 'Cada lead abierto tiene un número de interés del 1 al 100. Combina su perfil al llegar con lo que hace después: si te respondió, si subió documentos, si abrió su portal, si habló contigo, la etapa y si lo refirió un Realtor. Baja si no responde o lleva semanas sin señales.',
    where: 'Inicio → Llamar primero. En la ficha del préstamo aparece como "Interés".',
    steps: ['Empieza el día de arriba hacia abajo.', 'Lee el motivo bajo cada nombre: te dice qué decir ("vi que abriste tu portal…").', 'Quien ya contactaste hoy baja al final de la lista.'],
    tips: ['Se recalcula cada hora y cada vez que abres el inicio.', 'Un Loan Officer ve sus leads; el administrador ve los de todo el equipo.'], to: '/', tags: 'lead score puntaje interes llamar primero prioridad caliente' },
  { id: 'datos-documentos', group: 'Préstamos', icon: '📄', title: 'Ingresos y activos leídos de los documentos',
    what: 'Cuando la IA lee un talón, W-2, 1099, declaración o estado de cuenta, suma el ingreso mensual por empleador y el saldo por cuenta. Si el préstamo no tenía ingreso o activos, los llena solo; si ya tenía, te propone el cambio. También avisa si falta una página.',
    where: 'Ficha del préstamo → Datos de los documentos (columna derecha).',
    steps: ['Lee los documentos con el botón IA, o activa la lectura automática en Ajustes → IA.', 'Revisa la tarjeta y toca "Usar estos datos en el préstamo" si están bien.', 'Si falta una página, se crea una tarea para pedirla.'],
    tips: ['Nunca reemplaza un número que tú escribiste sin que lo confirmes.', 'Es una ayuda: verifica antes de calificar al cliente.'], to: '/pipeline', tags: 'documentos ingresos activos ia talon w2 estado de cuenta paginas faltantes' },
  { id: 'ranking-realtors', group: 'Realtors y aliados', icon: '🏆', title: 'Ranking de Realtors',
    what: 'Ordena a tus Realtors por cierres del último año, referidos recientes, volumen y préstamos activos. Marca a quien dejó de referirte.',
    where: 'Aliados → 🏆 Ranking de Realtors.',
    steps: ['Revisa quién está en "Sin referir" y llámale.', 'Cada mañana el CRM crea una tarea para llamar a quien lleva más de 45 días sin referirte (puedes cambiar los días).'],
    tips: ['Ideas para reactivarlo: café, flyer con tu logo y el suyo, o un taller para sus compradores.'], to: '/partners', tags: 'ranking realtors aliados referidos inactivo top' },
  { id: 'monitoreo', group: 'Configuración', icon: '🚨', title: 'Alertas si algo falla',
    what: 'Cada 5 minutos el CRM revisa el disco, la base de datos, los respaldos, el email, SMS, WhatsApp y las automatizaciones. Si algo falla te avisa por email, WhatsApp o SMS y notificación en la app, y otra vez cuando se arregla.',
    where: 'Ajustes → Estado del sistema → Alertas automáticas.',
    steps: ['Escribe tu email y tu celular y toca Enviar prueba.', 'Para enterarte si el servidor completo se apaga: crea un chequeo gratis en Healthchecks.io y pega su enlace en Easypanel → Entorno como MONITOR_PING_URL.'],
    tips: ['El WhatsApp de alertas usa Twilio; si no lo tienes, llega por SMS o email.'], to: '/settings/status', tags: 'monitoreo alertas caido falla uptime healthchecks' },
  { id: 'homes', group: 'Página web', icon: '🏡', title: 'Homes: catálogo de propiedades con embudo',
    what: 'La pestaña Homes de tu web es un catálogo de propiedades en venta. Cada propiedad tiene su embudo de 4 pasos: landing con fotos, precalificación (el lead entra al CRM con la propiedad y su programa), plan con opciones y cita.',
    where: 'Panel de la web → Homes.',
    steps: ['Toca Nueva propiedad, sube las fotos y escribe título, precio y descripción.', 'Activa la propiedad con el interruptor.', 'En Portada de Homes, edita la foto y los textos de la portada y enciende “Mostrar Homes en la web”.', 'Para otra parecida usa Duplicar embudo y cambia fotos y datos.'],
    tips: ['Cada paso tiene su enlace para tus anuncios: copia el de la landing.', 'Al venderse márcala como Vendida: se queda en el catálogo y su botón cambia a “Quiero una parecida”.', 'No pongas tasas, pagos ni montos de inicial en los textos (Reg Z).'], tags: 'homes propiedades catalogo casas venta listing embudo landing' },
  { id: 'app-instalable', group: 'Tu día a día', icon: '📲', title: 'Instalar el CRM como app',
    what: 'El CRM y el portal del cliente se instalan como una app en el celular o la computadora, con su ícono y notificaciones.',
    where: 'Botón "Instalar app" en el menú (y en el portal del cliente).', steps: ['Android / computadora: toca "Instalar app".', 'iPhone: en Safari toca Compartir → "Agregar a inicio".'],
    tips: ['Por seguridad, la información de los clientes no se guarda en el teléfono: necesitas conexión para verla.'], to: '/', tags: 'app instalar celular iphone android pwa icono' },
  { id: 'asistente-tvre', group: 'Conseguir clientes', icon: '💬', title: 'Asistente de WhatsApp: préstamos y bienes raíces',
    what: 'Cuando un cliente escribe, el asistente le hace una pregunta por mensaje. Si busca un préstamo (compra, refinanciamiento, cash out, construcción, fix & flip o DSCR) lo precalifica y actualiza su préstamo con el programa sugerido y el puntaje. Si quiere comprar, vender o invertir (módulo de bienes raíces activo), lo clasifica y crea la oportunidad en el pipeline de bienes raíces. Después el equipo asesora y cierra.',
    where: 'Ajustes → Asistente WhatsApp (administradores). En Conversaciones, el botón del asistente en cada chat.',
    steps: ['Revisen los textos: corríjanlos en español e inglés y márquenlos "Aprobado" o "Por cambiar" con un comentario. Si bienes raíces está apagado, solo hay que aprobar los textos de préstamos.', 'Prueben en la pestaña "Panel de pruebas": escriben como el cliente o usan un escenario rápido (no envía nada). Para probar en WhatsApp real, agreguen los teléfonos del equipo en "Números de prueba": el asistente les contesta aunque esté apagado.', 'Elijan canales, palabras que abren la precalificación del préstamo, palabras del menú general, horas de espera y recordatorios.', 'Cada negocio (préstamos y bienes raíces) tiene su propio interruptor y su propio nombre de asistente: cuando sus textos estén aprobados, enciendan el que quieran usar.', 'Desde Conversaciones también pueden iniciarlo con un cliente (préstamos o bienes raíces) o tomar la conversación (el asistente se detiene).'],
    tips: ['El asistente nunca pide número de seguro social, fecha de nacimiento, datos del banco, puntaje de crédito exacto ni estatus migratorio, y nunca da tasas ni pagos (Reg Z).', 'El primer mensaje de préstamos muestra la empresa y el NMLS (SAFE Act).', 'Si apagan préstamos, la opción 4 del menú de bienes raíces pasa al equipo. Si apagan bienes raíces, préstamos no ofrece agente.', 'En Conversaciones, los mensajes del asistente salen marcados 💰 (préstamos) o 🏠 (bienes raíces).', 'Al terminar la precalificación, si el cliente pide llamada se crea una tarea para el Loan Officer y se le avisa.', 'Si el cliente quiere comprar y aún no tiene agente, se le ofrece uno sin obligación (texto 72); si acepta, se crea la oportunidad de bienes raíces con el recordatorio AfBA (RESPA).', 'En las opciones numeradas pueden cambiar las palabras, pero no la cantidad ni el orden: cada número lleva a un camino distinto.', 'Si cambian un texto aprobado, vuelve a "Por revisar" y el asistente se apaga hasta aprobarlo.', 'Se detiene solo si alguien del equipo escribe, si el cliente pide una persona, si no se entiende dos veces o si escribe STOP.', 'Pasadas 24 h sin respuesta, WhatsApp solo permite una plantilla aprobada por Meta (texto 2, categoría Utility). Sin plantilla, el asistente queda en pausa.', 'Los recordatorios solo salen entre 9 am y 8 pm.'],
    to: '/settings/tvre-bot', tags: 'asistente bot whatsapp prestamo hipoteca refinanciar precalificar precalificacion dscr cash out bienes raices real estate tvre tvl comprar vender invertir calificar preguntas textos aprobar' },
  { id: 'redes-calendario', group: 'Conseguir clientes', icon: '📱', title: 'Calendario de contenido: publicar en Facebook e Instagram',
    what: 'Planeas el mes, la IA te escribe los textos, tú apruebas y el CRM publica solo en tu página de Facebook y tu Instagram a la hora elegida.',
    where: 'Menú → "Redes sociales" → Calendario de contenido.',
    steps: ['Toca un día (o "Nueva publicación"). Elige Facebook, Instagram o ambas.', 'Escribe el texto o pulsa "Escribir con IA" con el tema. Sube fotos JPG (hasta 10 = carrusel) o un video MP4 (Reel).', 'Revisa la vista previa. El pie legal (empresa + NMLS) se agrega solo.', 'Pulsa "Aprobar y programar" para la fecha y hora elegidas, o "Publicar ahora".', 'Si algo falla te llega una alerta y la publicación queda en rojo con el motivo; corrige y "Reintentar".'],
    tips: ['"Ideas del mes con IA" arma 8 a 20 borradores con fecha y hora; nada sale sin tu aprobación.', 'Instagram exige foto o video y solo acepta JPG.', 'Asistentes y processors preparan borradores; solo el Loan Officer o el administrador aprueban.', 'No publiques tasas ni pagos concretos: si lo haces, necesitas la divulgación completa (Reg Z).'],
    to: '/redes', tags: 'redes sociales calendario contenido facebook instagram publicar programar post reel carrusel meta' },
  { id: 'redes-comentarios', group: 'Conseguir clientes', icon: '💬', title: 'Responder comentarios de Facebook e Instagram',
    what: 'Los comentarios de tus publicaciones llegan a una bandeja: respondes en público, le mandas un mensaje privado o lo ocultas, sin abrir Facebook ni Instagram.',
    where: 'Menú → "Redes sociales" → Comentarios. El número rosado del menú son los comentarios sin responder.',
    steps: ['Abre "Sin responder".', 'Pulsa "Sugerir con IA" o escribe tu respuesta.', 'Marca "También enviarle un mensaje privado" para llevar la conversación al DM (una vez, hasta 7 días).', 'Pulsa "Responder". El spam se oculta con "Ocultar".'],
    tips: ['Nunca hables de crédito o ingresos en público.', 'Si responde el privado, entra como lead a Conversaciones.', '"Traer comentarios" revisa tus últimas 12 publicaciones, también las que hiciste fuera del CRM.', 'Los mensajes directos (DM) se responden en Conversaciones.'],
    to: '/redes?tab=comentarios', tags: 'comentarios responder facebook instagram ocultar spam mensaje privado dm redes' },
];

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function searchHelp(q: string) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return HELP.filter((t) => { const hay = norm(`${t.title} ${t.where} ${t.tags} ${t.what}`); return words.every((w) => hay.includes(w)); });
}

function Topic({ t, open, onToggle, onGo }: { t: HelpTopic; open: boolean; onToggle: () => void; onGo: (to: string) => void }) {
  return (
    <div className={clsx('rounded-xl border bg-white', open ? 'border-gold-300 shadow-sm' : 'border-stone-200')}>
      <button onClick={onToggle} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className="text-xl">{t.icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink-900">{t.title}</span>
          {!open && <span className="line-clamp-1 block text-xs text-stone-500">{t.what}</span>}
        </span>
        <ChevronDown className={clsx('size-4 shrink-0 text-stone-400 transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-stone-100 px-4 pt-3 pb-4 text-sm text-stone-700">
          <div><p className="text-xs font-bold tracking-wide text-gold-700 uppercase">¿Para qué sirve?</p><p className="mt-1 leading-relaxed">{t.what}</p></div>
          {t.when && <div><p className="text-xs font-bold tracking-wide text-gold-700 uppercase">¿Cuándo usarlo?</p><p className="mt-1 leading-relaxed">{t.when}</p></div>}
          <div><p className="text-xs font-bold tracking-wide text-gold-700 uppercase">¿Dónde está?</p><p className="mt-1">📍 {t.where}</p></div>
          <div><p className="text-xs font-bold tracking-wide text-gold-700 uppercase">Paso a paso</p>
            <ol className="mt-1 list-decimal space-y-1.5 pl-5 leading-relaxed">{t.steps.map((s, i) => <li key={i}>{s}</li>)}</ol></div>
          {t.tips?.length ? <div className="rounded-lg bg-gold-50 p-3">{t.tips.map((s, i) => <p key={i} className="flex gap-2"><Lightbulb className="mt-0.5 size-4 shrink-0 text-gold-600" /><span>{s}</span></p>)}</div> : null}
          {t.to && <button onClick={() => onGo(t.to!)} className="inline-flex items-center gap-1 rounded-lg bg-ink-900 px-3 py-2 text-sm font-semibold text-white hover:bg-ink-800">Ir ahora <ArrowRight className="size-4" /></button>}
        </div>
      )}
    </div>
  );
}

export default function HelpPanel({ onClose, initial }: { onClose: () => void; initial?: string }) {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<string>(initial ? HELP.find((t) => t.id === initial)?.group || HELP_GROUPS[0] : HELP_GROUPS[0]);
  const [open, setOpen] = useState<string | null>(initial ?? 'intro');
  const nav = useNavigate();
  const searching = q.trim() !== '';
  const list = useMemo(() => (searching ? searchHelp(q) : HELP.filter((t) => t.group === group)), [q, group, searching]);
  const go = (to: string) => { nav(to); onClose(); };
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink-950/50 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="anim-slide flex h-full w-full max-w-2xl flex-col bg-canvas shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4">
          <div>
            <div className="flex items-center gap-2"><HelpCircle className="size-5 text-gold-600" /><h2 className="font-display text-lg font-extrabold">Ayuda del CRM</h2></div>
            <p className="text-xs text-stone-500">Para qué sirve cada parte y cómo usarla, paso a paso.</p>
          </div>
          <button onClick={onClose} className="rounded p-1 text-stone-400 hover:bg-stone-100" aria-label="Cerrar"><X className="size-5" /></button>
        </div>
        <div className="space-y-3 border-b border-stone-200 bg-white px-5 py-3">
          <div className="flex h-10 items-center gap-2 rounded-lg border border-stone-300 px-3">
            <Search className="size-4 text-stone-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="¿Qué necesitas? Ej: carta, guías, alarmas, portal…" className="flex-1 bg-transparent text-[15px] outline-none" />
            {searching && <button onClick={() => setQ('')} className="text-stone-400" aria-label="Limpiar"><X className="size-4" /></button>}
          </div>
          {!searching && (
            <div className="flex flex-wrap gap-1.5">
              {HELP_GROUPS.map((g) => (
                <button key={g} onClick={() => { setGroup(g); setOpen(HELP.find((t) => t.group === g)?.id ?? null); }}
                  className={clsx('rounded-full px-3 py-1 text-[13px] font-medium', g === group ? 'bg-ink-900 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200')}>{g}</button>
              ))}
            </div>
          )}
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto p-5">
          {searching && <p className="text-xs text-stone-500">{list.length} resultado{list.length === 1 ? '' : 's'}</p>}
          {!list.length && <p className="py-6 text-center text-sm text-stone-500">Sin resultados. Prueba otra palabra o revisa las categorías.</p>}
          {list.map((t) => <Topic key={t.id} t={t} open={open === t.id || (searching && list.length === 1)} onToggle={() => setOpen(open === t.id ? null : t.id)} onGo={go} />)}
        </div>
        <p className="border-t border-stone-200 bg-white px-5 py-3 text-xs text-stone-500">Consejo: el buscador de arriba (Ctrl K) también encuentra estas funciones.</p>
      </div>
    </div>
  );
}
