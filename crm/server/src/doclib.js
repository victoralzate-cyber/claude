// Document library for US mortgage files (purchase, refinance, non-QM and investment).
// Each document has a Spanish and English name plus a short tip the client sees in the portal.
// Lenders and AUS findings (DU/LP) can always ask for more: this is the standard starting set.

export const DOC_CATEGORIES = {
  id: 'Identidad y autorizaciones',
  w2: 'Ingresos · Empleado (W-2)',
  self: 'Ingresos · Negocio propio',
  other: 'Otros ingresos',
  assets: 'Fondos y activos',
  credit: 'Crédito e historial',
  purchase: 'Compra de la propiedad',
  refi: 'Refinanciamiento',
  va: 'VA / USDA',
  invest: 'Inversión y LLC',
  build: 'Construcción y Fix & Flip',
  foreign: 'Extranjeros e inmigración',
};

const D = (key, cat, es, en, tip = '', tipEn = '') => ({ key, cat, es, en, tip, tipEn });

export const DOC_LIBRARY = [
  // Identity & authorizations
  D('id', 'id', 'ID vigente (licencia o pasaporte)', 'Valid photo ID (driver license or passport)', 'Foto clara de frente y reverso, sin vencer.', 'Clear photo of front and back, not expired.'),
  D('credit_auth', 'id', 'Autorización para revisar crédito', 'Credit authorization', 'La puedes firmar en este portal.', 'You can sign it in this portal.'),
  D('ssn_card', 'id', 'Tarjeta de Seguro Social', 'Social Security card', 'Solo si el lender la pide para verificar tu número.', 'Only if the lender needs to verify your number.'),
  D('f4506c', 'id', 'Formulario 4506-C firmado (IRS)', 'Signed IRS Form 4506-C', 'Autoriza al lender a pedir tus transcripts de impuestos al IRS.', 'Lets the lender request your tax transcripts from the IRS.'),
  D('ssa89', 'id', 'Formulario SSA-89 firmado', 'Signed SSA-89 form', 'Autoriza verificar tu número de Seguro Social.', 'Authorizes verification of your Social Security number.'),
  D('itin_letter', 'id', 'Carta de asignación ITIN (IRS, CP565)', 'ITIN assignment letter (IRS CP565)'),
  // W-2 income
  D('paystubs', 'w2', 'Paystubs últimos 30 días', 'Pay stubs (last 30 days)', 'Los más recientes, que muestren el acumulado del año (YTD).', 'Most recent, showing year-to-date (YTD) totals.'),
  D('w2', 'w2', 'W-2 últimos 2 años', 'W-2s (last 2 years)', 'De todos tus empleadores.', 'From every employer.'),
  D('tax_returns', 'w2', 'Declaraciones de impuestos 2 años (completas)', 'Federal tax returns, 2 years (all pages)', 'Todas las páginas y anexos (schedules).', 'All pages and schedules.'),
  D('voe', 'w2', 'Verificación de empleo (VOE) o carta del empleador', 'Verification of employment (VOE) or employer letter', 'Con puesto, fecha de inicio, salario y horas.', 'With title, start date, salary and hours.'),
  D('offer_letter', 'w2', 'Carta de oferta de empleo firmada', 'Signed job offer letter', 'Si empezaste o vas a empezar un trabajo nuevo.', 'If you just started or are about to start a new job.'),
  D('gap_loe', 'w2', 'Carta de explicación de brechas de empleo', 'Letter of explanation for employment gaps', 'Si tuviste más de 30 días sin trabajar en los últimos 2 años.', 'If you were out of work 30+ days in the last 2 years.'),
  // Self-employed
  D('business_returns', 'self', 'Declaraciones del negocio 2 años (1120S / 1065)', 'Business tax returns, 2 years (1120S / 1065)'),
  D('k1', 'self', 'K-1 de los últimos 2 años', 'K-1s (last 2 years)'),
  D('pl_ytd', 'self', 'Profit & Loss del año en curso', 'Year-to-date Profit & Loss statement', 'Firmado por ti o preparado por tu CPA.', 'Signed by you or prepared by your CPA.'),
  D('cpa_letter', 'self', 'Carta del CPA', 'CPA letter', 'Confirma que el negocio está activo y tu % de propiedad.', 'Confirms the business is active and your ownership %.'),
  D('business_license', 'self', 'Licencia o registro del negocio (2+ años)', 'Business license or registration (2+ years)'),
  D('bank_12_24', 'self', 'Estados bancarios 12–24 meses', 'Bank statements, 12–24 months', 'Personales o del negocio, todas las páginas.', 'Personal or business, all pages.'),
  D('business_bank_2', 'self', 'Estados bancarios del negocio 2 meses', 'Business bank statements, 2 months'),
  D('f1099', 'self', 'Formularios 1099 últimos 1–2 años', '1099 forms (last 1–2 years)'),
  // Other income
  D('ss_award', 'other', 'Carta de beneficios del Seguro Social', 'Social Security award letter', 'La del año actual.', 'Current year letter.'),
  D('pension_award', 'other', 'Carta de pensión o jubilación', 'Pension / retirement award letter'),
  D('child_support', 'other', 'Orden de child support / pensión alimenticia + 6 meses recibidos', 'Child support / alimony order + 6 months received', 'Solo si quieres usar ese ingreso para calificar.', 'Only if you want to use this income to qualify.'),
  D('rental_leases', 'other', 'Contratos de renta vigentes', 'Current lease agreements'),
  D('schedule_e', 'other', 'Schedule E (ingresos de renta) 2 años', 'Schedule E (rental income), 2 years'),
  D('va_award', 'other', 'Carta de beneficios de discapacidad VA', 'VA disability award letter'),
  // Assets
  D('bank_2', 'assets', 'Estados bancarios 2 meses (todas las páginas)', 'Bank statements, 2 months (all pages)', 'Todas las páginas, incluso las que están en blanco.', 'Every page, even blank ones.'),
  D('retirement', 'assets', 'Estado de cuenta de retiro (401k / IRA)', 'Retirement account statement (401k / IRA)', 'El más reciente, si lo usarás para el down o reservas.', 'Most recent, if used for down payment or reserves.'),
  D('emd_proof', 'assets', 'Comprobante del earnest money (depósito)', 'Earnest money deposit proof', 'Copia del cheque o wire y el estado bancario donde salió.', 'Copy of the check or wire and the statement showing it cleared.'),
  D('large_deposit_loe', 'assets', 'Carta de explicación de depósitos grandes', 'Letter of explanation for large deposits', 'Explica y documenta el origen de cada depósito fuera de tu nómina.', 'Explain and document the source of each non-payroll deposit.'),
  D('gift_letter', 'assets', 'Carta de regalo (gift letter) firmada', 'Signed gift letter', 'Firmada por quien te regala el dinero.', 'Signed by the person giving the gift.'),
  D('gift_donor_bank', 'assets', 'Estado bancario de quien regala el dinero', 'Donor bank statement'),
  D('gift_transfer', 'assets', 'Comprobante de la transferencia del regalo', 'Proof of gift transfer'),
  D('sale_cd', 'assets', 'Closing Disclosure de la venta de tu casa actual', 'Closing Disclosure from sale of current home'),
  D('reserves', 'assets', 'Estados bancarios para reservas', 'Bank statements for reserves'),
  D('down_source', 'assets', 'Fuente del down payment / carta de regalo', 'Down payment source / gift letter'),
  // Credit & history
  D('loe_credit', 'credit', 'Carta de explicación (crédito)', 'Letter of explanation (credit)', 'Para consultas recientes, pagos atrasados o cuentas en cobro.', 'For recent inquiries, late payments or collections.'),
  D('vor', 'credit', 'Verificación de renta: 12 meses de pagos', 'Verification of rent: 12 months of payments', 'Cheques cancelados, estados bancarios o carta del landlord.', 'Cancelled checks, bank statements or landlord letter.'),
  D('bankruptcy', 'credit', 'Bancarrota: descargo (discharge) y schedules', 'Bankruptcy discharge and schedules'),
  D('divorce_decree', 'credit', 'Decreto de divorcio / acuerdo de separación', 'Divorce decree / separation agreement'),
  D('collections_payoff', 'credit', 'Carta de pago de cuentas en cobro', 'Collection paid-in-full letter'),
  // Purchase
  D('purchase_contract', 'purchase', 'Contrato de compra firmado (con addendums)', 'Signed purchase contract (with addenda)'),
  D('insurance_quote', 'purchase', 'Cotización o binder del seguro de la casa', 'Homeowners insurance quote or binder', 'Nombre y teléfono de tu agente de seguros.', 'Your insurance agent name and phone.'),
  D('hoa_contact', 'purchase', 'Contacto del HOA', 'HOA contact information'),
  D('condo_questionnaire', 'purchase', 'Cuestionario del condominio (HOA)', 'Condo questionnaire (HOA)'),
  // Refinance
  D('mortgage_statement', 'refi', 'Estado de cuenta de la hipoteca actual', 'Current mortgage statement'),
  D('note_copy', 'refi', 'Copia de la Note de tu hipoteca actual', 'Copy of your current mortgage Note'),
  D('hoi_dec', 'refi', 'Página de declaraciones del seguro actual', 'Current homeowners insurance declarations page'),
  D('tax_bill', 'refi', 'Recibo de impuestos de propiedad', 'Property tax bill'),
  D('hoa_statement', 'refi', 'Estado de cuenta del HOA', 'HOA statement'),
  D('deed', 'refi', 'Escritura (deed) de la propiedad', 'Property deed'),
  D('second_lien', 'refi', 'Estado de cuenta de segunda hipoteca / HELOC', 'Second mortgage / HELOC statement'),
  D('cashout_loe', 'refi', 'Carta del motivo del cash-out', 'Cash-out purpose letter'),
  D('fha_case', 'refi', 'Número de caso FHA (Streamline)', 'FHA case number (Streamline)'),
  // VA / USDA
  D('coe', 'va', 'Certificate of Eligibility (COE)', 'Certificate of Eligibility (COE)', 'Lo podemos pedir por ti con tu DD-214.', 'We can request it for you with your DD-214.'),
  D('dd214', 'va', 'DD-214 (Member 4)', 'DD-214 (Member 4)'),
  D('statement_service', 'va', 'Statement of Service (si estás activo)', 'Statement of Service (active duty)'),
  D('household_income', 'va', 'Ingresos de todos los adultos del hogar (USDA)', 'Income for all adult household members (USDA)', 'Paystubs o carta de ingresos de cada mayor de 18 que vive contigo.', 'Pay stubs or income letter for every adult living with you.'),
  // Investment & LLC
  D('llc_articles', 'invest', 'Articles of Organization (LLC)', 'Articles of Organization (LLC)'),
  D('llc_ein', 'invest', 'EIN de la LLC', 'LLC EIN letter'),
  D('llc_operating', 'invest', 'Operating Agreement', 'Operating Agreement'),
  D('llc_good_standing', 'invest', 'Certificate of Good Standing', 'Certificate of Good Standing'),
  D('leases_dscr', 'invest', 'Contrato de arrendamiento o rent schedule (1007)', 'Lease or rent schedule (1007)'),
  D('str_history', 'invest', 'Historial de ingresos STR (Airbnb / VRBO) o AirDNA', 'STR income history (Airbnb / VRBO) or AirDNA'),
  D('insurance_inv', 'invest', 'Cotización de seguro (inversión / STR)', 'Insurance quote (investment / STR)'),
  D('reo_schedule', 'invest', 'Schedule of Real Estate Owned (propiedades que tienes)', 'Schedule of Real Estate Owned'),
  D('pfs', 'invest', 'Personal Financial Statement', 'Personal Financial Statement'),
  D('rent_roll', 'invest', 'Rent roll actual', 'Current rent roll'),
  D('t12', 'invest', 'T-12 (ingresos y gastos 12 meses)', 'T-12 operating statement'),
  // Construction / Fix & Flip
  D('track_record', 'build', 'Track record (propiedades anteriores)', 'Track record (previous projects)'),
  D('sow', 'build', 'Scope of Work / presupuesto de remodelación', 'Scope of work / rehab budget'),
  D('arv_comps', 'build', 'ARV con comparables', 'ARV with comparables'),
  D('land_deed', 'build', 'Escritura / título del terreno', 'Land deed / title'),
  D('plans', 'build', 'Planos aprobados', 'Approved plans'),
  D('build_budget', 'build', 'Presupuesto detallado de construcción', 'Detailed construction budget'),
  D('builder_contract', 'build', 'Contrato y licencia del builder', 'Builder contract and license'),
  D('permits', 'build', 'Permisos de construcción', 'Building permits'),
  D('proof_funds', 'build', 'Comprobante de fondos (down y reservas)', 'Proof of funds (down payment and reserves)'),
  // Foreign nationals & immigration
  D('green_card', 'foreign', 'Green card (residencia permanente)', 'Green card (permanent resident card)', 'Frente y reverso.', 'Front and back.'),
  D('ead', 'foreign', 'Permiso de trabajo (EAD)', 'Employment Authorization Document (EAD)'),
  D('visa', 'foreign', 'Visa vigente e I-94', 'Valid visa and I-94'),
  D('passport', 'foreign', 'Pasaporte vigente', 'Valid passport'),
  D('foreign_bank', 'foreign', 'Estados bancarios del extranjero (traducidos)', 'Foreign bank statements (translated)'),
  D('foreign_income', 'foreign', 'Carta de ingresos del extranjero (CPA o empleador)', 'Foreign income letter (CPA or employer)'),
];
const BY_KEY = Object.fromEntries(DOC_LIBRARY.map((d) => [d.key, d]));

/** Situations: one click adds the documents a case usually needs. */
export const DOC_PACKAGES = [
  { key: 'self', name: 'Negocio propio (self-employed)', docs: ['tax_returns', 'business_returns', 'k1', 'pl_ytd', 'cpa_letter', 'business_license', 'business_bank_2'] },
  { key: 'newjob', name: 'Trabajo nuevo o brecha de empleo', docs: ['offer_letter', 'voe', 'gap_loe'] },
  { key: 'gift', name: 'Down payment con regalo', docs: ['gift_letter', 'gift_donor_bank', 'gift_transfer'] },
  { key: 'deposits', name: 'Depósitos grandes', docs: ['large_deposit_loe'] },
  { key: 'renter', name: 'Paga renta / primerizo', docs: ['vor'] },
  { key: 'divorce', name: 'Divorcio o separación', docs: ['divorce_decree', 'child_support'] },
  { key: 'bk', name: 'Bancarrota o crédito con detalles', docs: ['bankruptcy', 'loe_credit', 'collections_payoff'] },
  { key: 'retired', name: 'Jubilado / Seguro Social', docs: ['ss_award', 'pension_award', 'retirement'] },
  { key: 'rental', name: 'Ingresos por renta', docs: ['rental_leases', 'schedule_e', 'reo_schedule'] },
  { key: 'selling', name: 'Vende su casa actual', docs: ['sale_cd', 'mortgage_statement'] },
  { key: 'condo', name: 'Condominio / HOA', docs: ['condo_questionnaire', 'hoa_contact'] },
  { key: 'llc', name: 'Compra con LLC', docs: ['llc_articles', 'llc_ein', 'llc_operating', 'llc_good_standing'] },
  { key: 'immig', name: 'Residente / permiso de trabajo', docs: ['green_card', 'ead', 'ssn_card'] },
  { key: 'foreign', name: 'Foreign National', docs: ['passport', 'visa', 'foreign_bank', 'foreign_income'] },
  { key: 'cashout', name: 'Refinanciamiento cash-out', docs: ['cashout_loe', 'second_lien'] },
  { key: 'irs', name: 'Autorizaciones IRS / SSA', docs: ['f4506c', 'ssa89'] },
];

// Standard checklist for a purchase, by program
const BASE_PURCHASE = {
  conventional: ['id', 'credit_auth', 'paystubs', 'w2', 'tax_returns', 'bank_2', 'down_source', 'emd_proof', 'purchase_contract', 'insurance_quote'],
  fha: ['id', 'credit_auth', 'paystubs', 'w2', 'tax_returns', 'bank_2', 'down_source', 'emd_proof', 'purchase_contract', 'insurance_quote'],
  va: ['id', 'credit_auth', 'dd214', 'coe', 'paystubs', 'w2', 'bank_2', 'purchase_contract', 'insurance_quote'],
  usda: ['id', 'credit_auth', 'paystubs', 'w2', 'tax_returns', 'household_income', 'bank_2', 'purchase_contract', 'insurance_quote'],
  bankstatement: ['id', 'credit_auth', 'bank_12_24', 'business_license', 'cpa_letter', 'reserves', 'purchase_contract', 'insurance_quote'],
  p1099: ['id', 'credit_auth', 'f1099', 'bank_2', 'cpa_letter', 'purchase_contract', 'insurance_quote'],
  itin: ['id', 'credit_auth', 'itin_letter', 'tax_returns', 'paystubs', 'bank_2', 'vor', 'purchase_contract', 'insurance_quote'],
  dscr: ['id', 'credit_auth', 'llc_articles', 'llc_ein', 'llc_operating', 'llc_good_standing', 'leases_dscr', 'reserves', 'insurance_inv', 'purchase_contract'],
  str: ['id', 'credit_auth', 'llc_articles', 'llc_ein', 'llc_operating', 'llc_good_standing', 'str_history', 'reserves', 'insurance_inv', 'purchase_contract'],
  fixflip: ['id', 'credit_auth', 'llc_articles', 'llc_ein', 'llc_operating', 'llc_good_standing', 'purchase_contract', 'sow', 'arv_comps', 'track_record', 'proof_funds'],
  construction: ['id', 'credit_auth', 'llc_articles', 'llc_ein', 'llc_operating', 'llc_good_standing', 'land_deed', 'plans', 'build_budget', 'builder_contract', 'permits', 'proof_funds'],
  multifamily: ['id', 'credit_auth', 'llc_articles', 'llc_ein', 'llc_operating', 'llc_good_standing', 'rent_roll', 't12', 'rental_leases', 'pfs', 'reo_schedule', 'purchase_contract'],
  commercial: ['id', 'credit_auth', 'llc_articles', 'llc_ein', 'llc_operating', 'llc_good_standing', 'rent_roll', 'rental_leases', 't12', 'business_returns', 'pfs', 'purchase_contract'],
  refi: ['id', 'credit_auth', 'paystubs', 'w2', 'tax_returns', 'bank_2'],
  heloc: ['id', 'credit_auth', 'paystubs', 'w2', 'tax_returns', 'bank_2', 'mortgage_statement', 'hoi_dec', 'tax_bill'],
  bridge: ['id', 'credit_auth', 'llc_articles', 'llc_ein', 'llc_operating', 'llc_good_standing', 'purchase_contract', 'proof_funds', 'track_record', 'reserves'],
  foreign_national: ['passport', 'visa', 'foreign_bank', 'foreign_income', 'llc_articles', 'llc_ein', 'llc_operating', 'reserves', 'insurance_inv', 'purchase_contract'],
};
const PURCHASE_ONLY = ['purchase_contract', 'down_source', 'emd_proof', 'insurance_quote', 'gift_letter', 'gift_donor_bank', 'gift_transfer', 'vor', 'land_deed'];
const REFI_ADD = ['mortgage_statement', 'hoi_dec', 'tax_bill', 'hoa_statement'];

/** Returns the checklist (document keys) for a program and purpose ("purchase" | "refi"). */
export function checklistKeys(program, purpose = 'purchase') {
  let keys = [...(BASE_PURCHASE[program] || BASE_PURCHASE.conventional)];
  if (purpose === 'refi' || program === 'refi') {
    keys = keys.filter((k) => !PURCHASE_ONLY.includes(k));
    if (program === 'va') keys = keys.filter((k) => k !== 'coe');
    keys.push(...REFI_ADD.filter((k) => !keys.includes(k)));
  }
  return keys;
}

export const docByKey = (k) => BY_KEY[k];
/** Name and client tip in the borrower's language. */
export function docText(k, lang = 'es') {
  const d = BY_KEY[k];
  if (!d) return null;
  return lang === 'en' ? { name: d.en, description: d.tipEn || null } : { name: d.es, description: d.tip || null };
}
