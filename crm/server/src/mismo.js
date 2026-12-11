// MISMO 3.4 XML export (beta) so a loan file can be imported into a LOS (Encompass, LendingPad, Arive, Byte…).
// Covers the core of the 1003: borrowers, contact, income, subject property, loan terms and the originator.
// Always review the imported file in the LOS: each system maps some fields differently.
import { db } from './db.js';
import { decryptText } from './crypto.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const el = (tag, v) => (v === null || v === undefined || v === '' ? '' : `<${tag}>${esc(v)}</${tag}>`);
const wrap = (tag, inner, attrs = '') => (inner ? `<${tag}${attrs}>${inner}</${tag}>` : '');
const amt = (n) => (n == null || n === '' || isNaN(Number(n)) ? '' : Number(n).toFixed(2));
const digits = (p) => String(p || '').replace(/\D/g, '').slice(-10);

const MORTGAGE_TYPE = { conventional: 'Conventional', fha: 'FHA', va: 'VA', usda: 'USDARuralDevelopment' };
const USAGE = { primary: 'PrimaryResidence', investment: 'Investment', second: 'SecondHome' };

function party({ b, role, classification, sensitive, income }) {
  const s = sensitive ? (() => { try { return b.sensitive ? JSON.parse(decryptText(b.sensitive)) : {}; } catch { return {}; } })() : {};
  const contacts = [
    b.phone && wrap('CONTACT_POINT', wrap('CONTACT_POINT_TELEPHONE', el('ContactPointTelephoneValue', digits(b.phone))) + wrap('CONTACT_POINT_DETAIL', el('ContactPointRoleType', 'Mobile'))),
    b.email && wrap('CONTACT_POINT', wrap('CONTACT_POINT_EMAIL', el('ContactPointEmailValue', b.email)) + wrap('CONTACT_POINT_DETAIL', el('ContactPointRoleType', 'Home'))),
  ].filter(Boolean).join('');
  const residence = b.address ? wrap('RESIDENCES', wrap('RESIDENCE', wrap('ADDRESS', el('AddressLineText', b.address) + el('CityName', b.city) + el('PostalCode', b.zip) + el('StateCode', b.state)) + wrap('RESIDENCE_DETAIL', el('BorrowerResidencyType', 'Current')))) : '';
  const incomeXml = income ? wrap('CURRENT_INCOME', wrap('CURRENT_INCOME_ITEMS', wrap('CURRENT_INCOME_ITEM', wrap('CURRENT_INCOME_ITEM_DETAIL',
    el('CurrentIncomeMonthlyTotalAmount', amt(income)) + el('EmploymentIncomeIndicator', 'true') + el('IncomeType', 'Base'))))) : '';
  const taxId = s.ssn || s.itin ? wrap('TAXPAYER_IDENTIFIERS', wrap('TAXPAYER_IDENTIFIER', el('TaxpayerIdentifierType', s.ssn ? 'SocialSecurityNumber' : 'IndividualTaxpayerIdentificationNumber') + el('TaxpayerIdentifierValue', String(s.ssn || s.itin).replace(/\D/g, '')))) : '';
  return wrap('PARTY',
    wrap('INDIVIDUAL', wrap('CONTACT_POINTS', contacts) + wrap('NAME', el('FirstName', b.first_name) + el('LastName', b.last_name))) +
    wrap('ROLES', wrap('ROLE', wrap('BORROWER', wrap('BORROWER_DETAIL', el('BorrowerBirthDate', s.dob) + el('BorrowerClassificationType', classification)) + incomeXml + residence) +
      wrap('ROLE_DETAIL', el('PartyRoleType', role)))) + taxId);
}

export function loanToMismo(loanId, { sensitive = false } = {}) {
  const l = db.prepare('SELECT * FROM loans WHERE id = ?').get(loanId);
  if (!l) return null;
  const b = db.prepare('SELECT * FROM borrowers WHERE id = ?').get(l.borrower_id);
  const co = l.co_borrower_id ? db.prepare('SELECT * FROM borrowers WHERE id = ?').get(l.co_borrower_id) : null;
  const lo = l.lo_id ? db.prepare('SELECT name, email, phone, nmls FROM users WHERE id = ?').get(l.lo_id) : null;
  const purpose = l.purpose === 'refi' ? 'Refinance' : 'Purchase';
  const property = wrap('COLLATERALS', wrap('COLLATERAL', wrap('SUBJECT_PROPERTY',
    wrap('ADDRESS', el('AddressLineText', l.property_address) + el('CityName', l.property_city) + el('PostalCode', l.property_zip) + el('StateCode', l.property_state)) +
    wrap('PROPERTY_DETAIL', el('FinancedUnitCount', l.units || 1) + el('PropertyEstimatedValueAmount', amt(l.appraised_value || l.purchase_price || l.arv)) + el('PropertyUsageType', USAGE[l.occupancy] || 'PrimaryResidence')) +
    (purpose === 'Purchase' && l.purchase_price ? wrap('SALES_CONTRACTS', wrap('SALES_CONTRACT', wrap('SALES_CONTRACT_DETAIL', el('SalesContractAmount', amt(l.purchase_price))))) : ''))));
  const loan = wrap('LOANS', wrap('LOAN',
    wrap('AMORTIZATION', wrap('AMORTIZATION_RULE', el('AmortizationType', 'Fixed') + el('LoanAmortizationPeriodCount', l.term_months || 360) + el('LoanAmortizationPeriodType', 'Month'))) +
    (l.down_payment ? wrap('DOWN_PAYMENTS', wrap('DOWN_PAYMENT', el('DownPaymentAmount', amt(l.down_payment)))) : '') +
    wrap('LOAN_IDENTIFIERS', wrap('LOAN_IDENTIFIER', el('LoanIdentifier', l.number) + el('LoanIdentifierType', 'LenderLoan')) + (l.lender_loan_number ? wrap('LOAN_IDENTIFIER', el('LoanIdentifier', l.lender_loan_number) + el('LoanIdentifierType', 'InvestorLoan')) : '')) +
    wrap('TERMS_OF_LOAN', el('BaseLoanAmount', amt(l.amount)) + el('LoanPurposeType', purpose) + el('MortgageType', MORTGAGE_TYPE[l.program] || 'Other') +
      (MORTGAGE_TYPE[l.program] ? '' : el('MortgageTypeOtherDescription', l.program)) + el('NoteRatePercent', l.rate != null ? Number(l.rate).toFixed(3) : '')),
  ' LoanRoleType="SubjectLoan"'));
  const parties = [
    party({ b, role: 'Borrower', classification: 'Primary', sensitive, income: l.monthly_income }),
    co && party({ b: co, role: 'Borrower', classification: 'Secondary', sensitive }),
    lo && wrap('PARTY', wrap('INDIVIDUAL', wrap('CONTACT_POINTS', [lo.phone && wrap('CONTACT_POINT', wrap('CONTACT_POINT_TELEPHONE', el('ContactPointTelephoneValue', digits(lo.phone)))), lo.email && wrap('CONTACT_POINT', wrap('CONTACT_POINT_EMAIL', el('ContactPointEmailValue', lo.email)))].filter(Boolean).join('')) + wrap('NAME', el('FullName', lo.name))) +
      wrap('ROLES', wrap('ROLE', (lo.nmls ? wrap('LICENSES', wrap('LICENSE', wrap('LICENSE_DETAIL', el('LicenseAuthorityLevelType', 'Private') + el('LicenseIdentifier', lo.nmls)))) : '') + wrap('ROLE_DETAIL', el('PartyRoleType', 'LoanOriginator'))))),
  ].filter(Boolean).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<MESSAGE xmlns="http://www.mismo.org/residential/2009/schemas" MISMOReferenceModelIdentifier="3.4.032420160128">
<ABOUT_VERSIONS><ABOUT_VERSION>${el('CreatedDatetime', new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'))}${el('DataVersionName', 'TVL CRM export (beta)')}</ABOUT_VERSION></ABOUT_VERSIONS>
<DEAL_SETS><DEAL_SET><DEALS><DEAL>${property}${loan}${wrap('PARTIES', parties)}</DEAL></DEALS></DEAL_SET></DEAL_SETS>
</MESSAGE>
`;
}
