// Extra lead-magnet guides (/guia/<slug>). Each download creates the lead with its program and
// starts its follow-up sequence. Content is general education, hedged on purpose: programs and
// requirements change and every case is subject to approval (see GUIDE_DISCLAIMER).
const S = (sections) => sections.map(([h, items]) => ({ h, items }));
const guide = (slug, icon, cat, meta, es, en) => ({ slug, icon, cat, sequence: 'nutricion', ...meta, es: { ...es, sections: S(es.sections) }, en: { ...en, sections: S(en.sections) } });

export const MORE_GUIDES = [
  // ---------------- COMPRAR ----------------
  guide('itin', '🪪', 'comprar', { program: 'itin', first_time: 'Sí' }, {
    title: 'Compra tu casa con ITIN', subtitle: 'Sí se puede comprar casa sin número de Seguro Social. Así funciona.',
    sections: [
      ['1. Quién puede usar un préstamo ITIN', ['Personas que trabajan y declaran impuestos con su número ITIN.', 'Normalmente piden historial de trabajo e impuestos de 1 a 2 años.', 'Sirve para comprar la casa donde vas a vivir y, en algunos programas, para inversión.']],
      ['2. Números típicos', ['Inicial: normalmente desde 10% a 20%, según tu perfil.', 'Tasas algo más altas que un préstamo convencional, porque son programas especiales.', 'Reservas: algunos programas piden 2 a 6 meses de pagos ahorrados.']],
      ['3. Documentos que te pedirán', ['Carta del IRS con tu ITIN y pasaporte o ID vigente.', 'Declaraciones de impuestos de 1 a 2 años.', 'Estados de cuenta bancarios y comprobante del dinero de la inicial.', 'Si tienes crédito con ITIN, se usa; si no, algunos programas aceptan crédito alternativo (renta, servicios).']],
      ['4. Cómo prepararte desde hoy', ['Declara todos tus ingresos: lo que no declaras no cuenta para calificar.', 'Ahorra en una cuenta de banco, no en efectivo.', 'Paga a tiempo tu renta y servicios y guarda los comprobantes.']],
    ],
    cta: 'Revisamos tu caso con ITIN sin costo y te decimos cuánto necesitas.',
  }, {
    title: 'Buy your home with an ITIN', subtitle: 'Yes, you can buy without a Social Security number. Here is how.',
    sections: [
      ['1. Who can use an ITIN loan', ['People who work and file taxes with an ITIN.', 'Usually 1–2 years of work and tax history are required.', 'For the home you will live in and, in some programs, for investment.']],
      ['2. Typical numbers', ['Down payment: usually from 10% to 20%, depending on your profile.', 'Rates somewhat higher than a conventional loan, because these are specialty programs.', 'Reserves: some programs require 2–6 months of payments saved.']],
      ['3. Documents you will need', ['IRS ITIN letter and a valid passport or ID.', '1–2 years of tax returns.', 'Bank statements and proof of your down payment funds.', 'ITIN credit is used if you have it; some programs accept alternative credit (rent, utilities).']],
      ['4. How to prepare today', ['Report all your income: what you do not report does not count.', 'Save in a bank account, not in cash.', 'Pay rent and utilities on time and keep the receipts.']],
    ],
    cta: 'We review your ITIN case at no cost and tell you how much you need.',
  }),
  guide('ayuda-inicial', '🎁', 'comprar', { program: 'fha', first_time: 'Sí' }, {
    title: 'Ayudas para el pago inicial (DPA)', subtitle: 'Dinero que puede cubrir parte de tu inicial o tus costos de cierre.',
    sections: [
      ['1. Qué es un programa DPA', ['Programas del estado, condado o ciudad que ayudan con la inicial o los costos de cierre.', 'Pueden ser regalo (grant), un segundo préstamo perdonable o un préstamo que pagas al vender o refinanciar.', 'Se combinan con préstamos FHA, convencionales y a veces VA o USDA.']],
      ['2. Requisitos comunes', ['Límites de ingreso según el tamaño de tu familia y el condado.', 'Muchos son para primerizos (no haber tenido casa en los últimos 3 años).', 'Curso de educación para compradores (muchas veces en línea).', 'Puntaje mínimo y precio máximo de la casa según el programa.']],
      ['3. Lo que debes preguntar', ['¿Es regalo o préstamo? ¿Hay que devolverlo y cuándo?', '¿Cuánto tiempo debo vivir en la casa?', '¿Cuánto tarda la aprobación del programa? (afecta la fecha de cierre).']],
      ['4. Cómo empezar', ['Pre-califícate primero: así sabes qué programas te aplican.', 'Ten tus documentos listos: los fondos de DPA tienen cupos limitados.', 'Tu Loan Officer revisa los programas disponibles en tu zona.']],
    ],
    cta: 'Te decimos qué ayudas aplican en tu zona y cuánto podrías recibir.',
  }, {
    title: 'Down payment assistance (DPA)', subtitle: 'Money that can cover part of your down payment or closing costs.',
    sections: [
      ['1. What a DPA program is', ['State, county or city programs that help with down payment or closing costs.', 'They can be a grant, a forgivable second loan or a loan repaid when you sell or refinance.', 'They combine with FHA, conventional and sometimes VA or USDA loans.']],
      ['2. Common requirements', ['Income limits based on household size and county.', 'Many are for first-time buyers (no home owned in the last 3 years).', 'Homebuyer education course (often online).', 'Minimum score and maximum home price depending on the program.']],
      ['3. What to ask', ['Is it a grant or a loan? Do I repay it, and when?', 'How long must I live in the home?', 'How long does program approval take? (it affects the closing date).']],
      ['4. How to start', ['Pre-qualify first so you know which programs apply.', 'Have your documents ready: DPA funds are limited.', 'Your Loan Officer reviews the programs available in your area.']],
    ],
    cta: 'We tell you which assistance applies in your area and how much you could receive.',
  }),
  guide('veteranos-va', '🎖️', 'comprar', { program: 'va' }, {
    title: 'Préstamo VA para veteranos y militares', subtitle: 'El beneficio que te ganaste: 0% de inicial y sin seguro hipotecario mensual.',
    sections: [
      ['1. Quién califica', ['Veteranos, militares activos, Guardia Nacional y Reserva con el servicio requerido.', 'Algunos cónyuges sobrevivientes.', 'Necesitas tu Certificado de Elegibilidad (COE); nosotros lo podemos pedir por ti.']],
      ['2. Ventajas', ['0% de inicial si calificas.', 'Sin seguro hipotecario mensual (PMI).', 'El vendedor puede pagar parte de tus costos de cierre.', 'Puedes usar el beneficio más de una vez.']],
      ['3. Lo que debes saber', ['Hay un VA funding fee, que se puede financiar; quienes tienen compensación por discapacidad suelen estar exentos.', 'Es para la casa donde vas a vivir (puede ser de 1 a 4 unidades si vives en una).', 'La casa pasa una inspección del avalúo VA.']],
      ['4. Siguiente paso', ['Pre-califícate y pedimos tu COE.', 'Busca casa con tu carta de pre-aprobación VA.']],
    ],
    cta: 'Pedimos tu COE y te decimos cuánto puedes comprar con tu beneficio VA.',
  }, {
    title: 'VA loans for veterans and service members', subtitle: 'The benefit you earned: 0% down and no monthly mortgage insurance.',
    sections: [
      ['1. Who qualifies', ['Veterans, active duty, National Guard and Reserve members with the required service.', 'Some surviving spouses.', 'You need a Certificate of Eligibility (COE); we can request it for you.']],
      ['2. Advantages', ['0% down if you qualify.', 'No monthly mortgage insurance (PMI).', 'The seller can pay part of your closing costs.', 'You can use the benefit more than once.']],
      ['3. What to know', ['There is a VA funding fee, which can be financed; veterans receiving disability compensation are usually exempt.', 'It is for the home you will live in (1–4 units if you live in one).', 'The home must pass the VA appraisal.']],
      ['4. Next step', ['Pre-qualify and we request your COE.', 'Shop with your VA pre-approval letter.']],
    ],
    cta: 'We request your COE and tell you how much you can buy with your VA benefit.',
  }),
  guide('usda', '🌾', 'comprar', { program: 'usda', first_time: 'Sí' }, {
    title: 'USDA: 0% de inicial fuera de la ciudad', subtitle: 'Muchas zonas suburbanas califican y casi nadie lo sabe.',
    sections: [
      ['1. Qué es', ['Préstamo respaldado por el Departamento de Agricultura (USDA) para zonas rurales y suburbanas elegibles.', '0% de inicial si calificas.', 'Es para la casa donde vas a vivir.']],
      ['2. Requisitos', ['La propiedad debe estar en una zona elegible según el mapa de USDA.', 'El ingreso de todo el hogar debe estar por debajo del límite del condado.', 'Historial de crédito y empleo estable.']],
      ['3. Costos', ['Tiene una garantía inicial y una cuota anual, normalmente más bajas que el seguro FHA.', 'Puedes negociar que el vendedor pague parte de los costos de cierre.']],
      ['4. Cómo saber si te sirve', ['Envíanos la dirección o la zona que te interesa y revisamos si es elegible.', 'Revisamos tu ingreso contra el límite de tu condado.']],
    ],
    cta: 'Revisamos si la zona y tu ingreso califican para USDA.',
  }, {
    title: 'USDA: 0% down outside the city', subtitle: 'Many suburban areas qualify and almost nobody knows it.',
    sections: [
      ['1. What it is', ['A loan backed by the U.S. Department of Agriculture (USDA) for eligible rural and suburban areas.', '0% down if you qualify.', 'For the home you will live in.']],
      ['2. Requirements', ['The property must be in an eligible area on the USDA map.', 'Total household income must be under the county limit.', 'Credit history and stable employment.']],
      ['3. Costs', ['An upfront guarantee fee and an annual fee, usually lower than FHA insurance.', 'You can negotiate seller-paid closing costs.']],
      ['4. How to know if it fits', ['Send us the address or area you like and we check eligibility.', 'We compare your income with your county limit.']],
    ],
    cta: 'We check whether the area and your income qualify for USDA.',
  }),
  guide('costos-de-cierre', '🧾', 'comprar', { program: 'conventional' }, {
    title: 'Costos de cierre explicados', subtitle: 'Qué pagas, por qué, y cómo pagar menos.',
    sections: [
      ['1. Qué incluyen', ['Cargos del lender (origination, procesamiento, underwriting).', 'Título, escrow y registro de la propiedad.', 'Avalúo, reporte de crédito e inspecciones.', 'Prepagados: seguro de la casa, impuestos e intereses de los primeros días.']],
      ['2. Cuánto son', ['Normalmente entre 2% y 5% del precio de la casa.', 'Cambian según el estado, el condado, el programa y la fecha de cierre.']],
      ['3. Tus documentos clave', ['Loan Estimate (LE): lo recibes dentro de 3 días hábiles después de aplicar. Compáralo.', 'Closing Disclosure (CD): lo recibes al menos 3 días hábiles antes de cerrar. Revisa que coincida.']],
      ['4. Cómo pagar menos', ['Pide al vendedor que contribuya a tus costos en la oferta.', 'Pregunta por créditos del lender a cambio de una tasa un poco más alta.', 'Revisa programas de ayuda (DPA).', 'Cierra a fin de mes para pagar menos intereses prepagados.']],
    ],
    cta: 'Te damos un estimado real de tus costos antes de que hagas una oferta.',
  }, {
    title: 'Closing costs explained', subtitle: 'What you pay, why, and how to pay less.',
    sections: [
      ['1. What they include', ['Lender charges (origination, processing, underwriting).', 'Title, escrow and recording.', 'Appraisal, credit report and inspections.', 'Prepaids: homeowners insurance, taxes and interest for the first days.']],
      ['2. How much', ['Usually between 2% and 5% of the home price.', 'They vary by state, county, program and closing date.']],
      ['3. Your key documents', ['Loan Estimate (LE): you get it within 3 business days of applying. Compare it.', 'Closing Disclosure (CD): you get it at least 3 business days before closing. Check that it matches.']],
      ['4. How to pay less', ['Ask the seller to contribute to your costs in the offer.', 'Ask about lender credits in exchange for a slightly higher rate.', 'Check assistance programs (DPA).', 'Close at month-end to pay less prepaid interest.']],
    ],
    cta: 'We give you a real estimate of your costs before you make an offer.',
  }),
  guide('checklist-documentos', '📂', 'comprar', { program: 'conventional' }, {
    title: 'Checklist de documentos para pre-aprobarte', subtitle: 'Ten todo listo y aprueba más rápido.',
    sections: [
      ['1. Identidad', ['ID con foto vigente (licencia o pasaporte).', 'Número de Seguro Social o ITIN.', 'Si no eres ciudadano: green card, permiso de trabajo o visa vigente.']],
      ['2. Si eres empleado (W-2)', ['Talonarios de pago de los últimos 30 días.', 'W-2 de los últimos 2 años.', 'Datos de contacto de tu empleador.']],
      ['3. Si eres independiente o 1099', ['Declaraciones de impuestos de 2 años (personales y del negocio).', 'O 12–24 meses de estados de cuenta si vas por bank statement.', 'Licencia del negocio o carta de tu CPA.']],
      ['4. Dinero y deudas', ['Estados de cuenta bancarios de 2 meses (todas las páginas).', 'Carta explicando depósitos grandes y de dónde viene el dinero.', 'Carta de regalo si un familiar te ayuda con la inicial.', 'Si aplica: divorcio, manutención o bancarrota.']],
    ],
    cta: 'Sube tus documentos en tu portal seguro y te pre-aprobamos.',
  }, {
    title: 'Pre-approval document checklist', subtitle: 'Have everything ready and get approved faster.',
    sections: [
      ['1. Identity', ['Valid photo ID (license or passport).', 'Social Security number or ITIN.', 'If not a citizen: green card, work permit or valid visa.']],
      ['2. If you are an employee (W-2)', ['Last 30 days of pay stubs.', 'W-2s for the last 2 years.', 'Employer contact information.']],
      ['3. If you are self-employed or 1099', ['2 years of tax returns (personal and business).', 'Or 12–24 months of bank statements for a bank statement loan.', 'Business license or CPA letter.']],
      ['4. Money and debts', ['2 months of bank statements (all pages).', 'Letter explaining large deposits and where the money came from.', 'Gift letter if a relative helps with the down payment.', 'If it applies: divorce, child support or bankruptcy papers.']],
    ],
    cta: 'Upload your documents to your secure portal and we pre-approve you.',
  }),
  guide('pre-aprobacion', '✅', 'comprar', { program: 'fha', first_time: 'Sí' }, {
    title: 'Pre-calificación vs. pre-aprobación', subtitle: 'Por qué la carta correcta te hace ganar la casa.',
    sections: [
      ['1. La diferencia', ['Pre-calificación: un estimado rápido con lo que tú nos cuentas.', 'Pre-aprobación: revisamos tu crédito, ingresos y documentos. Es mucho más fuerte.']],
      ['2. Por qué importa', ['Los vendedores y sus Realtors prefieren ofertas con pre-aprobación.', 'Sabes exactamente cuánto puedes pagar y no pierdes tiempo.', 'Cierras más rápido porque buena parte del trabajo ya está hecho.']],
      ['3. Cuánto dura', ['Normalmente de 60 a 90 días.', 'Si cambia tu trabajo, tus deudas o tu crédito, avísanos antes de ofertar.']],
      ['4. Cómo obtenerla', ['Pre-califícate en línea en 2 minutos.', 'Sube tus documentos a tu portal seguro.', 'Recibe tu carta lista para enviar con tu oferta.']],
    ],
    cta: 'Empieza tu pre-aprobación hoy y compra con confianza.',
  }, {
    title: 'Pre-qualification vs. pre-approval', subtitle: 'Why the right letter helps you win the house.',
    sections: [
      ['1. The difference', ['Pre-qualification: a quick estimate based on what you tell us.', 'Pre-approval: we review your credit, income and documents. It is much stronger.']],
      ['2. Why it matters', ['Sellers and their agents prefer offers with a pre-approval.', 'You know exactly what you can afford and save time.', 'You close faster because much of the work is done.']],
      ['3. How long it lasts', ['Usually 60 to 90 days.', 'If your job, debts or credit change, tell us before you make an offer.']],
      ['4. How to get it', ['Pre-qualify online in 2 minutes.', 'Upload your documents to your secure portal.', 'Get your letter ready to send with your offer.']],
    ],
    cta: 'Start your pre-approval today and buy with confidence.',
  }),
  guide('proteger-aprobacion', '🛡️', 'comprar', { program: 'conventional' }, {
    title: 'Del contrato al cierre: no pierdas tu aprobación', subtitle: 'Lo que debes y no debes hacer hasta recibir las llaves.',
    sections: [
      ['1. No hagas esto', ['No abras tarjetas ni financies carros, muebles o electrodomésticos.', 'No cambies de trabajo ni de forma de pago sin hablar con tu Loan Officer.', 'No muevas dinero entre cuentas sin poder explicarlo.', 'No seas co-firmante de deudas de nadie.']],
      ['2. Sí haz esto', ['Sigue pagando todo a tiempo.', 'Responde rápido cuando te pidamos un documento o condición.', 'Guarda tus talonarios y estados de cuenta nuevos.', 'Confirma la póliza de seguro de la casa a tiempo.']],
      ['3. Antes del cierre', ['El lender puede volver a verificar tu empleo y tu crédito días antes de cerrar.', 'Revisa tu Closing Disclosure apenas llegue.', 'Confirma con el title cómo enviar el dinero del cierre (cuidado con fraudes por email: llama para confirmar).']],
    ],
    cta: '¿Tienes una duda antes de mover algo? Escríbenos primero.',
  }, {
    title: 'From contract to closing: protect your approval', subtitle: 'What to do and avoid until you get the keys.',
    sections: [
      ['1. Do not', ['Open cards or finance a car, furniture or appliances.', 'Change jobs or pay type without talking to your Loan Officer.', 'Move money between accounts that you cannot explain.', 'Co-sign anyone’s debt.']],
      ['2. Do', ['Keep paying everything on time.', 'Answer quickly when we request a document or condition.', 'Keep your new pay stubs and bank statements.', 'Confirm your homeowners insurance policy on time.']],
      ['3. Before closing', ['The lender may re-verify your job and credit days before closing.', 'Review your Closing Disclosure as soon as it arrives.', 'Confirm with title how to send closing funds (beware of email fraud: call to confirm).']],
    ],
    cta: 'Have a question before you move something? Ask us first.',
  }),
  guide('rentar-o-comprar', '⚖️', 'comprar', { program: 'fha', first_time: 'Sí' }, {
    title: '¿Rentar o comprar?', subtitle: 'Haz las cuentas antes de firmar otro contrato de renta.',
    sections: [
      ['1. Lo que ganas al comprar', ['Cada pago va construyendo equity (la parte de la casa que es tuya).', 'Con tasa fija, tu pago de capital e interés no sube.', 'La casa puede ganar valor con el tiempo.', 'Posibles beneficios de impuestos: consúltalo con tu CPA.']],
      ['2. Lo que cuesta ser dueño', ['Impuestos, seguro y HOA (pueden subir).', 'Mantenimiento y reparaciones: aparta un fondo cada mes.', 'Costos de cierre al comprar y al vender.']],
      ['3. Cómo comparar', ['Compara tu renta con el pago total estimado de una casa similar.', 'Piensa cuántos años vas a quedarte: mientras más tiempo, más conviene comprar.', 'Usa la calculadora para ver tu pago con diferentes iniciales.']],
    ],
    cta: 'Te mostramos con números reales si hoy te conviene comprar.',
  }, {
    title: 'Rent or buy?', subtitle: 'Run the numbers before you sign another lease.',
    sections: [
      ['1. What you gain by buying', ['Every payment builds equity (the part of the home you own).', 'With a fixed rate, your principal and interest payment does not go up.', 'The home can gain value over time.', 'Possible tax benefits: ask your CPA.']],
      ['2. What owning costs', ['Taxes, insurance and HOA (they can go up).', 'Maintenance and repairs: set aside money every month.', 'Closing costs when you buy and when you sell.']],
      ['3. How to compare', ['Compare your rent with the total estimated payment on a similar home.', 'Think about how many years you will stay: the longer, the more buying makes sense.', 'Use the calculator to see your payment with different down payments.']],
    ],
    cta: 'We show you with real numbers whether buying makes sense today.',
  }),
  guide('comprar-en-familia', '👨‍👩‍👧', 'comprar', { program: 'fha', first_time: 'Sí' }, {
    title: 'Comprar en pareja o con familia', subtitle: 'Sumar ingresos puede ayudarte a calificar para más.',
    sections: [
      ['1. Cómo funciona un co-borrower', ['Se suman los ingresos de las personas que aplican.', 'También se suman sus deudas y se revisa el crédito de todos.', 'Algunos programas (como FHA) permiten un familiar que firma pero no vive en la casa.']],
      ['2. Ventajas y cuidados', ['Puedes calificar para un precio mayor.', 'Todos quedan responsables del préstamo completo.', 'El puntaje que se usa suele ser el más bajo de los aplicantes: revisa el crédito de todos antes.']],
      ['3. Regalos de familia', ['Un familiar puede regalarte dinero para la inicial con una carta de regalo.', 'Hay que documentar de dónde salió el dinero.']],
      ['4. A nombre de quién queda', ['Decidan cómo quedará el título de la casa.', 'Para temas legales o de herencia, consulten con un abogado.']],
    ],
    cta: 'Revisamos cuánto califican juntos sin afectar su crédito.',
  }, {
    title: 'Buying with a partner or family', subtitle: 'Combining incomes can help you qualify for more.',
    sections: [
      ['1. How a co-borrower works', ['Incomes of everyone applying are combined.', 'Their debts are combined too, and everyone’s credit is reviewed.', 'Some programs (like FHA) allow a relative who signs but does not live in the home.']],
      ['2. Benefits and cautions', ['You may qualify for a higher price.', 'Everyone is responsible for the full loan.', 'The score used is usually the lowest among applicants: check everyone’s credit first.']],
      ['3. Family gifts', ['A relative can gift you down payment money with a gift letter.', 'Where the money came from must be documented.']],
      ['4. Whose name is on title', ['Decide how title to the home will be held.', 'For legal or inheritance questions, talk to an attorney.']],
    ],
    cta: 'We review how much you qualify for together.',
  }),

  // ---------------- CRÉDITO ----------------
  guide('bajar-deudas-dti', '🧮', 'credito', { program: 'fha', sequence: 'credito' }, {
    title: 'Baja tu DTI y califica para más', subtitle: 'Tu relación deuda-ingreso pesa tanto como tu puntaje.',
    sections: [
      ['1. Qué es el DTI', ['DTI = tus pagos mensuales de deudas ÷ tu ingreso bruto mensual.', 'Incluye el pago de la casa nueva, tarjetas, carros, préstamos estudiantiles y manutención.', 'Muchos programas aceptan entre 43% y 50%, según el perfil.']],
      ['2. Cómo bajarlo', ['Paga primero las deudas con pagos mensuales pequeños que puedas liquidar.', 'Evita financiar compras grandes antes de comprar casa.', 'Si tienes ingresos extra (horas extra, segundo trabajo), documéntalos: con historial pueden contar.', 'Considera un co-borrower con ingresos.']],
      ['3. Lo que no debes hacer', ['No cierres tarjetas viejas sin consultar: puede bajar tu puntaje.', 'No pagues deudas en efectivo sin poder documentar el dinero.']],
    ],
    cta: 'Calculamos tu DTI real y te decimos qué deuda pagar primero.',
  }, {
    title: 'Lower your DTI and qualify for more', subtitle: 'Your debt-to-income ratio matters as much as your score.',
    sections: [
      ['1. What DTI is', ['DTI = monthly debt payments ÷ gross monthly income.', 'It includes the new house payment, cards, cars, student loans and support.', 'Many programs allow 43% to 50%, depending on the profile.']],
      ['2. How to lower it', ['Pay off small-payment debts you can clear first.', 'Avoid financing big purchases before you buy.', 'Document extra income (overtime, second job): with history it may count.', 'Consider a co-borrower with income.']],
      ['3. What not to do', ['Do not close old cards without asking: it can lower your score.', 'Do not pay debts in cash you cannot document.']],
    ],
    cta: 'We calculate your real DTI and tell you which debt to pay first.',
  }),
  guide('credito-desde-cero', '🌱', 'credito', { program: 'fha', sequence: 'credito', first_time: 'Sí' }, {
    title: 'Construye tu crédito desde cero', subtitle: 'Si nunca has tenido crédito, este es tu plan.',
    sections: [
      ['1. Primeros pasos', ['Abre una tarjeta asegurada (depositas una garantía) y úsala poco.', 'Paga el balance completo cada mes y a tiempo.', 'Pide ser usuario autorizado en la tarjeta de un familiar con buen historial.']],
      ['2. En 6 a 12 meses', ['Agrega un segundo tipo de crédito si lo necesitas (por ejemplo, un préstamo pequeño para construir crédito).', 'Mantén el uso de tus tarjetas por debajo de 10% a 30%.', 'Revisa tus reportes gratis en annualcreditreport.com.']],
      ['3. Crédito alternativo', ['Algunos programas aceptan historial de renta, luz, agua, teléfono o seguros pagados a tiempo.', 'Guarda 12 meses de comprobantes desde hoy.']],
    ],
    cta: 'Te armamos un plan para que en meses puedas calificar.',
  }, {
    title: 'Build your credit from zero', subtitle: 'If you have never had credit, this is your plan.',
    sections: [
      ['1. First steps', ['Open a secured card (you put down a deposit) and use it lightly.', 'Pay the full balance every month, on time.', 'Ask to be an authorized user on a relative’s card with good history.']],
      ['2. In 6 to 12 months', ['Add a second type of credit if needed (for example, a small credit-builder loan).', 'Keep card utilization under 10%–30%.', 'Check your free reports at annualcreditreport.com.']],
      ['3. Alternative credit', ['Some programs accept on-time rent, utility, phone or insurance history.', 'Keep 12 months of receipts starting today.']],
    ],
    cta: 'We build a plan so you can qualify in a matter of months.',
  }),

  // ---------------- REFINANCIAR ----------------
  guide('refinanciar', '🔄', 'refi', { program: 'refi', purpose: 'refi' }, {
    title: '¿Cuándo conviene refinanciar?', subtitle: 'Las 4 razones para refinanciar y cómo saber si te sale a cuenta.',
    sections: [
      ['1. Razones para refinanciar', ['Bajar tu tasa y tu pago mensual.', 'Quitar el seguro hipotecario (PMI o MIP).', 'Cambiar el plazo (por ejemplo, de 30 a 15 años) o pasar de tasa ajustable a fija.', 'Sacar efectivo de tu equity (cash-out).']],
      ['2. Haz la cuenta del punto de equilibrio', ['Punto de equilibrio = costos del refi ÷ ahorro mensual.', 'Ejemplo: $4,000 de costos ÷ $200 de ahorro = 20 meses.', 'Si vas a quedarte más tiempo que eso, puede convenirte.']],
      ['3. Opciones rápidas', ['FHA Streamline y VA IRRRL: refinanciamientos simplificados para quienes ya tienen esos préstamos.', 'Algunos refis no necesitan avalúo.']],
      ['4. Recibe un aviso', ['Activa la alerta de tasa: te avisamos cuando bajen lo suficiente para que te convenga.']],
    ],
    cta: 'Revisamos tu préstamo actual y te decimos si hoy te conviene refinanciar.',
  }, {
    title: 'When does refinancing make sense?', subtitle: 'The 4 reasons to refinance and how to know if it pays off.',
    sections: [
      ['1. Reasons to refinance', ['Lower your rate and monthly payment.', 'Remove mortgage insurance (PMI or MIP).', 'Change the term (for example, 30 to 15 years) or go from adjustable to fixed.', 'Take cash out of your equity (cash-out).']],
      ['2. Do the break-even math', ['Break-even = refi costs ÷ monthly savings.', 'Example: $4,000 in costs ÷ $200 savings = 20 months.', 'If you will stay longer than that, it may make sense.']],
      ['3. Fast options', ['FHA Streamline and VA IRRRL: simplified refinances for those who already have those loans.', 'Some refinances do not need an appraisal.']],
      ['4. Get notified', ['Turn on the rate alert: we let you know when rates drop enough to make sense.']],
    ],
    cta: 'We review your current loan and tell you whether refinancing makes sense today.',
  }),
  guide('usar-equity', '💰', 'refi', { program: 'refi', purpose: 'refi' }, {
    title: 'Usa el equity de tu casa', subtitle: 'Cómo convertir el valor de tu casa en efectivo para tus metas.',
    sections: [
      ['1. Qué es el equity', ['Equity = valor actual de tu casa − lo que debes.', 'Crece cuando pagas tu préstamo y cuando la casa sube de valor.']],
      ['2. Formas de usarlo', ['Cash-out refinance: un préstamo nuevo más grande y recibes la diferencia.', 'HELOC o segunda hipoteca: mantienes tu préstamo actual y abres una línea aparte.', 'En vivienda principal, normalmente se puede llegar hasta 80% del valor en convencional.']],
      ['3. Buenos usos', ['Pagar deudas de interés alto.', 'Remodelar y aumentar el valor de la casa.', 'La inicial de tu próxima propiedad de inversión.']],
      ['4. Cuidado', ['Tu casa queda como garantía: úsalo con un plan.', 'Compara la tasa nueva con la que tienes hoy.']],
    ],
    cta: 'Te decimos cuánto equity puedes usar y cuál opción te conviene.',
  }, {
    title: 'Use your home equity', subtitle: 'How to turn your home’s value into cash for your goals.',
    sections: [
      ['1. What equity is', ['Equity = current home value − what you owe.', 'It grows as you pay your loan and as the home gains value.']],
      ['2. Ways to use it', ['Cash-out refinance: a new, larger loan and you receive the difference.', 'HELOC or second mortgage: keep your current loan and open a separate line.', 'On a primary home, conventional cash-out usually goes up to 80% of value.']],
      ['3. Smart uses', ['Pay off high-interest debt.', 'Remodel and add value to the home.', 'The down payment on your next investment property.']],
      ['4. Be careful', ['Your home is the collateral: use it with a plan.', 'Compare the new rate with the one you have today.']],
    ],
    cta: 'We tell you how much equity you can use and which option fits.',
  }),
  guide('quitar-pmi', '✂️', 'refi', { program: 'refi', purpose: 'refi' }, {
    title: 'Cómo quitar el PMI o el MIP', subtitle: 'Deja de pagar seguro hipotecario y baja tu pago.',
    sections: [
      ['1. Préstamo convencional (PMI)', ['Puedes pedir quitarlo cuando debes 80% del valor original de la casa.', 'Se cancela automáticamente al llegar a 78%, si estás al día.', 'Si tu casa subió de valor, a veces se puede quitar antes con un nuevo avalúo.']],
      ['2. Préstamo FHA (MIP)', ['Si diste menos de 10% de inicial (préstamos desde 2013), el MIP dura toda la vida del préstamo.', 'Si diste 10% o más, se quita a los 11 años.', 'La forma más común de quitarlo antes: refinanciar a un préstamo convencional cuando tengas suficiente equity.']],
      ['3. Cómo saber cuánto ahorrarías', ['Mira cuánto pagas de PMI o MIP en tu estado de cuenta.', 'Envíanos tu estado de cuenta y calculamos si refinanciar te conviene.']],
    ],
    cta: 'Revisamos tu préstamo y te decimos cómo quitar el seguro hipotecario.',
  }, {
    title: 'How to remove PMI or MIP', subtitle: 'Stop paying mortgage insurance and lower your payment.',
    sections: [
      ['1. Conventional loan (PMI)', ['You can request removal when you owe 80% of the original home value.', 'It cancels automatically at 78% if you are current.', 'If your home gained value, it can sometimes be removed earlier with a new appraisal.']],
      ['2. FHA loan (MIP)', ['With less than 10% down (loans since 2013), MIP lasts the life of the loan.', 'With 10% or more down, it is removed after 11 years.', 'The most common way to remove it earlier: refinance into a conventional loan once you have enough equity.']],
      ['3. How much you could save', ['Look at how much PMI or MIP you pay on your statement.', 'Send us your statement and we calculate whether refinancing makes sense.']],
    ],
    cta: 'We review your loan and show you how to remove mortgage insurance.',
  }),

  // ---------------- INVERTIR ----------------
  guide('primera-inversion', '🚀', 'inversion', { program: 'dscr', occupancy: 'investment' }, {
    title: 'Tu primera propiedad de inversión', subtitle: 'De la idea al primer cheque de renta, paso a paso.',
    sections: [
      ['1. Define tu estrategia', ['Renta larga: ingreso estable y menos trabajo.', 'Renta corta (Airbnb): más ingreso posible, más gestión y reglas locales.', 'Fix & flip: compras, remodelas y vendes.', 'House hacking: compras 2 a 4 unidades y vives en una.']],
      ['2. Prepara tu dinero', ['Inicial típica para inversión: desde 15% a 25%.', 'Costos de cierre y reservas de varios meses.', 'Un fondo para reparaciones y meses sin inquilino.']],
      ['3. Elige el préstamo', ['Convencional para inversión si declaras buen ingreso.', 'DSCR si quieres calificar con la renta de la propiedad.', 'Fix & flip o construcción para proyectos de corto plazo.']],
      ['4. Analiza antes de ofertar', ['Renta − (pago + impuestos + seguro + HOA + mantenimiento + vacancia) = flujo.', 'Busca flujo positivo con números conservadores.']],
    ],
    cta: 'Te ayudamos a elegir la estrategia y el préstamo para tu primer deal.',
  }, {
    title: 'Your first investment property', subtitle: 'From idea to your first rent check, step by step.',
    sections: [
      ['1. Pick your strategy', ['Long-term rental: steady income, less work.', 'Short-term rental (Airbnb): more potential income, more management and local rules.', 'Fix & flip: buy, renovate and sell.', 'House hacking: buy 2–4 units and live in one.']],
      ['2. Prepare your money', ['Typical investment down payment: from 15% to 25%.', 'Closing costs and several months of reserves.', 'A fund for repairs and vacant months.']],
      ['3. Choose the loan', ['Conventional investment loan if you report strong income.', 'DSCR if you want to qualify with the property’s rent.', 'Fix & flip or construction for short-term projects.']],
      ['4. Analyze before you offer', ['Rent − (payment + taxes + insurance + HOA + maintenance + vacancy) = cash flow.', 'Look for positive cash flow with conservative numbers.']],
    ],
    cta: 'We help you choose the strategy and the loan for your first deal.',
  }),
  guide('house-hacking', '🏘️', 'inversion', { program: 'fha', first_time: 'Sí' }, {
    title: 'House hacking: vive gratis o casi gratis', subtitle: 'Compra de 2 a 4 unidades, vive en una y renta las demás.',
    sections: [
      ['1. Cómo funciona', ['Compras un dúplex, tríplex o cuádruplex y vives en una de las unidades.', 'Con FHA puedes empezar desde 3.5% de inicial si es tu vivienda principal.', 'Debes vivir ahí normalmente al menos 1 año.']],
      ['2. La renta te ayuda a calificar', ['Parte de la renta de las otras unidades (normalmente 75%) puede contar como ingreso.', 'En 3 y 4 unidades con FHA, la renta debe cubrir el pago (prueba de autosuficiencia).']],
      ['3. Números a revisar', ['Renta de cada unidad vs. pago total.', 'Estado de los techos, sistemas y unidades.', 'Reglas de la ciudad sobre rentas.']],
      ['4. Después', ['Cuando te mudes, la propiedad queda como inversión y puedes repetir la estrategia.']],
    ],
    cta: 'Te decimos cuánto puedes comprar sumando la renta de las otras unidades.',
  }, {
    title: 'House hacking: live free or almost free', subtitle: 'Buy 2–4 units, live in one and rent the rest.',
    sections: [
      ['1. How it works', ['Buy a duplex, triplex or fourplex and live in one unit.', 'With FHA you can start from 3.5% down if it is your primary home.', 'You usually must live there at least 1 year.']],
      ['2. Rent helps you qualify', ['Part of the rent from the other units (usually 75%) can count as income.', 'On 3–4 unit FHA loans, rent must cover the payment (self-sufficiency test).']],
      ['3. Numbers to check', ['Rent for each unit vs. total payment.', 'Condition of roofs, systems and units.', 'City rules on rentals.']],
      ['4. Afterwards', ['When you move out, the property becomes an investment and you can repeat the strategy.']],
    ],
    cta: 'We tell you how much you can buy counting the rent from the other units.',
  }),
  guide('fix-and-flip', '🔨', 'inversion', { program: 'fixflip', occupancy: 'investment' }, {
    title: 'Guía Fix & Flip', subtitle: 'Cómo financiar, remodelar y vender con ganancia.',
    sections: [
      ['1. La regla del 70%', ['Precio máximo de compra ≈ valor después de remodelar (ARV) × 70% − costo de remodelación.', 'Ejemplo: ARV $300,000 × 70% = $210,000 − $40,000 de obra = $170,000 máximo.']],
      ['2. Cómo funciona el préstamo', ['Financia parte de la compra y, en muchos casos, gran parte de la remodelación.', 'Plazos cortos (normalmente 12 a 18 meses) y pagos solo de interés.', 'El dinero de la obra se entrega por etapas (draws) contra avance.', 'La experiencia previa puede mejorar tus condiciones.']],
      ['3. Lo que te pedirán', ['Contrato de compra y presupuesto detallado de la obra.', 'Estimado del ARV con comparables.', 'Fondos para la inicial, costos de cierre y reservas.']],
      ['4. Errores comunes', ['Subestimar la obra: agrega 10% a 15% de contingencia.', 'No contar los costos de tener la propiedad (intereses, seguro, servicios).', 'Olvidar los costos de venta y comisiones.']],
    ],
    cta: 'Envíanos tu deal y te decimos cuánto financiamos de compra y obra.',
  }, {
    title: 'Fix & Flip guide', subtitle: 'How to finance, renovate and sell at a profit.',
    sections: [
      ['1. The 70% rule', ['Maximum purchase price ≈ after-repair value (ARV) × 70% − renovation cost.', 'Example: $300,000 ARV × 70% = $210,000 − $40,000 rehab = $170,000 max.']],
      ['2. How the loan works', ['It finances part of the purchase and, often, much of the renovation.', 'Short terms (usually 12–18 months) and interest-only payments.', 'Rehab money is released in draws as work is completed.', 'Prior experience can improve your terms.']],
      ['3. What you will need', ['Purchase contract and a detailed rehab budget.', 'ARV estimate with comparables.', 'Funds for down payment, closing costs and reserves.']],
      ['4. Common mistakes', ['Underestimating the rehab: add a 10%–15% contingency.', 'Not counting holding costs (interest, insurance, utilities).', 'Forgetting selling costs and commissions.']],
    ],
    cta: 'Send us your deal and we tell you how much of the purchase and rehab we finance.',
  }),
  guide('renta-corta-airbnb', '🛎️', 'inversion', { program: 'str', occupancy: 'investment' }, {
    title: 'Financia tu Airbnb (renta corta)', subtitle: 'Cómo calificar con el ingreso proyectado de la propiedad.',
    sections: [
      ['1. Cómo se califica', ['Algunos programas DSCR para renta corta usan el historial de la propiedad o un estimado de mercado del ingreso.', 'No siempre se usan tus taxes ni tus talonarios.', 'Inicial normalmente desde 20% a 25%.']],
      ['2. Antes de comprar', ['Revisa que la ciudad y el HOA permitan rentas cortas.', 'Estudia la ocupación y la tarifa promedio de la zona y la temporada.', 'Cuenta muebles, limpieza, plataformas, impuestos de hospedaje y administración.']],
      ['3. Cómo analizar el deal', ['Ingreso anual estimado − gastos operativos = ingreso neto.', 'Compara contra el pago total: busca margen para los meses bajos.']],
    ],
    cta: 'Envíanos la propiedad y revisamos si califica como renta corta.',
  }, {
    title: 'Finance your Airbnb (short-term rental)', subtitle: 'How to qualify with the property’s projected income.',
    sections: [
      ['1. How you qualify', ['Some short-term rental DSCR programs use the property’s history or a market income estimate.', 'Your tax returns and pay stubs are not always used.', 'Down payment usually from 20% to 25%.']],
      ['2. Before you buy', ['Make sure the city and HOA allow short-term rentals.', 'Study occupancy and average nightly rate for the area and season.', 'Count furniture, cleaning, platform fees, lodging taxes and management.']],
      ['3. How to analyze the deal', ['Estimated annual income − operating expenses = net income.', 'Compare it with the total payment: leave room for slow months.']],
    ],
    cta: 'Send us the property and we check whether it qualifies as a short-term rental.',
  }),
  guide('multifamily', '🏢', 'inversion', { program: 'multifamily', occupancy: 'investment' }, {
    title: 'Invierte en multifamily (5+ unidades)', subtitle: 'Cómo los lenders miran un edificio de apartamentos.',
    sections: [
      ['1. Se mira la propiedad, no solo a ti', ['El préstamo se basa en el ingreso neto operativo (NOI) del edificio.', 'Muchos lenders buscan un DSCR de 1.20 a 1.25 o más.', 'Inicial típica: desde 20% a 30%.']],
      ['2. Números clave', ['NOI = rentas cobradas − gastos operativos (sin incluir el pago del préstamo).', 'Cap rate = NOI ÷ precio.', 'Revisa el rent roll y los gastos reales de 12 a 24 meses.']],
      ['3. Lo que te pedirán', ['Rent roll y estados de ingresos y gastos (T-12).', 'Experiencia como dueño o administrador, o un buen administrador contratado.', 'Reservas y, normalmente, una LLC como compradora.']],
    ],
    cta: 'Envíanos el rent roll y te decimos cuánto se puede financiar.',
  }, {
    title: 'Invest in multifamily (5+ units)', subtitle: 'How lenders look at an apartment building.',
    sections: [
      ['1. The property matters, not just you', ['The loan is based on the building’s net operating income (NOI).', 'Many lenders look for a DSCR of 1.20–1.25 or higher.', 'Typical down payment: from 20% to 30%.']],
      ['2. Key numbers', ['NOI = collected rents − operating expenses (excluding the loan payment).', 'Cap rate = NOI ÷ price.', 'Review the rent roll and 12–24 months of actual expenses.']],
      ['3. What you will need', ['Rent roll and income and expense statements (T-12).', 'Ownership or management experience, or a strong hired manager.', 'Reserves and, usually, an LLC as the buyer.']],
    ],
    cta: 'Send us the rent roll and we tell you how much can be financed.',
  }),
  guide('comprar-con-llc', '🏛️', 'inversion', { program: 'dscr', occupancy: 'investment' }, {
    title: 'Comprar inversiones a nombre de tu LLC', subtitle: 'Qué préstamos lo permiten y qué necesitas tener listo.',
    sections: [
      ['1. Qué préstamos lo permiten', ['DSCR, fix & flip, construcción, multifamily y comerciales suelen permitir comprar con una LLC.', 'Los préstamos convencionales normalmente van a tu nombre personal.']],
      ['2. Documentos de la LLC', ['Artículos de organización y Operating Agreement.', 'EIN del IRS y certificado de buena reputación (good standing) del estado.', 'Cuenta bancaria a nombre de la LLC.']],
      ['3. Lo que debes saber', ['Normalmente firmas una garantía personal del préstamo.', 'Mantén separadas las cuentas personales y las de la LLC.', 'Para la estructura legal y de impuestos, consulta con tu abogado y tu CPA.']],
    ],
    cta: 'Te decimos qué programa te deja comprar con tu LLC.',
  }, {
    title: 'Buying investments in your LLC', subtitle: 'Which loans allow it and what to have ready.',
    sections: [
      ['1. Which loans allow it', ['DSCR, fix & flip, construction, multifamily and commercial loans usually allow buying with an LLC.', 'Conventional loans usually close in your personal name.']],
      ['2. LLC documents', ['Articles of organization and Operating Agreement.', 'IRS EIN and a certificate of good standing from the state.', 'A bank account in the LLC’s name.']],
      ['3. What to know', ['You usually sign a personal guarantee.', 'Keep personal and LLC accounts separate.', 'For legal and tax structure, talk to your attorney and CPA.']],
    ],
    cta: 'We tell you which program lets you buy in your LLC.',
  }),
  guide('nueva-construccion', '🏗️', 'inversion', { program: 'construction', occupancy: 'investment' }, {
    title: 'Financia una construcción nueva', subtitle: 'Del terreno a la propiedad terminada.',
    sections: [
      ['1. Cómo funciona', ['Se financia el terreno (si aplica) y la obra, con desembolsos por etapas (draws).', 'Normalmente pagas interés solo sobre el dinero ya entregado.', 'Al terminar, vendes o refinancias a un préstamo de largo plazo.']],
      ['2. Lo que te pedirán', ['Planos, permisos y presupuesto detallado.', 'Contrato con un constructor con licencia y experiencia.', 'Avalúo del valor terminado.', 'Inicial y reservas según el proyecto.']],
      ['3. Riesgos a controlar', ['Sobrecostos: deja una contingencia en el presupuesto.', 'Retrasos de permisos o materiales.', 'Inspecciones en cada etapa antes de cada desembolso.']],
    ],
    cta: 'Envíanos tu proyecto y te decimos cómo financiarlo.',
  }, {
    title: 'Finance new construction', subtitle: 'From land to a finished property.',
    sections: [
      ['1. How it works', ['The land (if needed) and the build are financed, with funds released in draws.', 'You usually pay interest only on money already disbursed.', 'When finished, you sell or refinance into a long-term loan.']],
      ['2. What you will need', ['Plans, permits and a detailed budget.', 'A contract with a licensed, experienced builder.', 'An appraisal of the completed value.', 'Down payment and reserves depending on the project.']],
      ['3. Risks to manage', ['Cost overruns: keep a contingency in the budget.', 'Permit or material delays.', 'Inspections at each stage before every draw.']],
    ],
    cta: 'Send us your project and we tell you how to finance it.',
  }),
  guide('inversionista-extranjero', '🌎', 'inversion', { program: 'foreign_national', occupancy: 'investment' }, {
    title: 'Invierte en EE. UU. desde otro país', subtitle: 'Préstamos para inversionistas extranjeros (foreign nationals).',
    sections: [
      ['1. Quién puede aplicar', ['Personas que no viven en EE. UU. y quieren comprar propiedades de inversión.', 'Algunos programas no requieren crédito de EE. UU. ni número de Seguro Social.']],
      ['2. Números típicos', ['Inicial normalmente desde 25% a 30% o más.', 'Se califica con la renta de la propiedad (DSCR).', 'Reservas de varios meses, muchas veces en una cuenta de EE. UU.']],
      ['3. Documentos', ['Pasaporte vigente y, si aplica, visa.', 'Referencias bancarias o de crédito de tu país.', 'Comprobante y origen de los fondos (transferencias documentadas).', 'Frecuentemente, una LLC en EE. UU.']],
    ],
    cta: 'Te explicamos los requisitos para tu país y tu tipo de propiedad.',
  }, {
    title: 'Invest in the U.S. from abroad', subtitle: 'Loans for foreign national investors.',
    sections: [
      ['1. Who can apply', ['People who do not live in the U.S. and want to buy investment properties.', 'Some programs do not require U.S. credit or a Social Security number.']],
      ['2. Typical numbers', ['Down payment usually from 25% to 30% or more.', 'You qualify with the property’s rent (DSCR).', 'Several months of reserves, often in a U.S. account.']],
      ['3. Documents', ['Valid passport and, if it applies, visa.', 'Bank or credit references from your country.', 'Proof and source of funds (documented wires).', 'Often, a U.S. LLC.']],
    ],
    cta: 'We explain the requirements for your country and property type.',
  }),
];

export const GUIDE_CATEGORIES = [
  { key: 'comprar', es: 'Comprar casa', en: 'Buying a home' },
  { key: 'credito', es: 'Crédito', en: 'Credit' },
  { key: 'refi', es: 'Refinanciar y equity', en: 'Refinance and equity' },
  { key: 'inversion', es: 'Invertir', en: 'Investing' },
];
