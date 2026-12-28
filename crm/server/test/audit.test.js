// Fixes from the security / compliance audit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db, makeUser, makeLoan } from './_setup.js';
const { riskyText, inSendWindow, nextSendWindow, autoTextHold, clientZones, recordConsent } = await import('../src/compliance.js');
const { build } = await import('../src/index.js');
const { sha256, token } = await import('../src/crypto.js');
const { mfaSetupRequired } = await import('../src/auth.js');

const at = (iso) => new Date(iso).getTime();

test('AI texts with rates, money, APR or guarantees need a person', () => {
  for (const t of ['Tu tasa sería 6.5%', 'Pagarías $1,800 al mes', 'El APR es bajo', 'Te garantizo la aprobación', 'Tu pago mensual de 1800', 'Mándame tu seguro social', 'only 3.5% down'])
    assert.ok(riskyText(t), t);
  for (const t of ['¡Hola Ana! ¿Te queda bien una llamada mañana a las 10?', 'Con gusto te ayudo con tu preaprobación.', 'Aprobación sujeta a crédito.'])
    assert.equal(riskyText(t), null, t);
});

test('FTSA window: 8 am to 8 pm in every zone of the client state', () => {
  const fl = clientZones(null, { reminder_tz: 'America/New_York' });
  assert.deepEqual(fl, ['America/New_York']);
  const both = ['America/New_York', 'America/Chicago'];
  assert.equal(inSendWindow(both, at('2026-03-10T13:00:00Z')), true); // 9 am ET / 8 am CT
  assert.equal(inSendWindow(both, at('2026-03-10T12:30:00Z')), false); // 8:30 am ET but 7:30 am CT
  assert.equal(inSendWindow(['America/New_York'], at('2026-03-11T00:30:00Z')), false); // 8:30 pm ET
  const next = nextSendWindow(both, at('2026-03-11T02:00:00Z'));
  assert.equal(inSendWindow(both, next), true);
});

test('automated texts wait outside the window and after 3 in 24 h', () => {
  const lo = makeUser();
  const loan = makeLoan({ lo, state: 'FL', phone: '3055550111' });
  const late = at('2026-03-11T02:00:00Z'); // 10 pm ET
  assert.ok(autoTextHold({ loanId: loan, to: '+13055550111', now: late }));
  for (let i = 0; i < 3; i++) db.prepare("INSERT INTO messages (loan_id, channel, recipient, body, direction, status) VALUES (?, 'sms', '+13055550111', 'x', 'out', 'sent')").run(loan);
  const h = autoTextHold({ loanId: loan, to: '+13055550111', now: Date.now() });
  assert.ok(h && h.until > Date.now());
  // a reply to a client who just wrote is not held by the count
  db.prepare("INSERT INTO messages (loan_id, channel, sender, recipient, body, direction) VALUES (?, 'sms', '+13055550111', 'office', 'hola', 'in')").run(loan);
  assert.equal(autoTextHold({ loanId: loan, to: '+13055550111', now: Date.now() }), null);
});

test('admins and LOs must set up 2FA; the rule can be turned off', () => {
  assert.equal(mfaSetupRequired({ role: 'lo', totp_enabled: 0 }), true);
  assert.equal(mfaSetupRequired({ role: 'processor', totp_enabled: 0 }), false);
  assert.equal(mfaSetupRequired({ role: 'admin', totp_enabled: 1 }), false);
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('mfa_required', '0')").run();
  assert.equal(mfaSetupRequired({ role: 'admin', totp_enabled: 0 }), false);
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('mfa_required', '1')").run();
});

async function sessionFor(role, totp = 1) {
  const id = makeUser({ role });
  db.prepare('UPDATE users SET totp_enabled = ? WHERE id = ?').run(totp, id);
  const raw = token(32);
  db.prepare("INSERT INTO sessions (id, user_id, mfa_pending, expires_at) VALUES (?, ?, 0, datetime('now', '+1 day'))").run(sha256(raw), id);
  return { id, cookie: `tvl_sid=${raw}` };
}

test('API: 2FA gate, hidden secrets, trash and Realtor authorization', async () => {
  const app = await build();
  try {
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('vapid_private', 'secret-value')").run();
    const noMfa = await sessionFor('admin', 0);
    let r = await app.inject({ method: 'GET', url: '/api/loans', headers: { cookie: noMfa.cookie } });
    assert.equal(r.statusCode, 403);
    assert.equal(r.json().code, 'mfa_setup');
    r = await app.inject({ method: 'GET', url: '/api/meta', headers: { cookie: noMfa.cookie } });
    assert.equal(r.statusCode, 200);
    assert.equal(r.json().settings.vapid_private, undefined);

    const asst = await sessionFor('assistant');
    const lo = await sessionFor('lo');
    const loan = makeLoan({ lo: lo.id });
    const f = db.prepare("INSERT INTO files (loan_id, name, mime, size, storage_key, uploaded_by) VALUES (?, 'w2.pdf', 'application/pdf', 1, ?, 'staff')").run(loan, 'a'.repeat(32)).lastInsertRowid;
    r = await app.inject({ method: 'DELETE', url: `/api/files/${f}`, headers: { cookie: asst.cookie, 'x-tvl': '1' } });
    assert.equal(r.statusCode, 403);
    r = await app.inject({ method: 'DELETE', url: `/api/files/${f}`, headers: { cookie: lo.cookie, 'x-tvl': '1' } });
    assert.equal(r.statusCode, 200);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM files WHERE id = ?').get(f).n, 0);
    const t = db.prepare('SELECT id FROM files_trash WHERE loan_id = ?').get(loan);
    assert.ok(t);
    r = await app.inject({ method: 'POST', url: `/api/trash/${t.id}/restore`, headers: { cookie: lo.cookie, 'x-tvl': '1' }, payload: {} });
    assert.equal(r.statusCode, 200);
    assert.equal(db.prepare("SELECT COUNT(*) n FROM files WHERE loan_id = ? AND name = 'w2.pdf'").get(loan).n, 1);

    // Realtor sees the loan only after the client authorizes it
    const ptok = token(18);
    const p = db.prepare("INSERT INTO partners (type, name, portal_token) VALUES ('realtor', 'Rita Realtor', ?)").run(ptok).lastInsertRowid;
    db.prepare('UPDATE loans SET realtor_id = ? WHERE id = ?').run(p, loan);
    r = await app.inject({ method: 'GET', url: `/api/partner/${ptok}` });
    assert.equal(r.json().loans.length, 0);
    assert.equal(r.json().awaiting_auth, 1);
    const portal = db.prepare('SELECT portal_token FROM loans WHERE id = ?').get(loan).portal_token;
    r = await app.inject({ method: 'POST', url: `/api/portal/${portal}/share-realtor`, payload: { allow: true } });
    assert.equal(r.statusCode, 200);
    r = await app.inject({ method: 'GET', url: `/api/partner/${ptok}` });
    assert.equal(r.json().loans.length, 1);
    assert.ok(db.prepare("SELECT 1 FROM consents WHERE loan_id = ? AND kind = 'realtor_share' AND granted = 1").get(loan));
  } finally { await app.close(); }
});

test('public lead stores proof of TCPA consent', async () => {
  const app = await build();
  try {
    const r = await app.inject({ method: 'POST', url: '/api/public/lead', headers: { 'user-agent': 'TestBrowser' },
      payload: { first_name: 'Luis', last_name: 'Prueba', phone: '4075550199', consent: true, funnel: 'apply' } });
    assert.equal(r.statusCode, 200);
    const c = db.prepare("SELECT c.* FROM consents c JOIN borrowers b ON b.id = c.borrower_id WHERE b.first_name = 'Luis' AND c.kind = 'tcpa'").get();
    assert.ok(c && /STOP/.test(c.text) && c.user_agent === 'TestBrowser' && c.ip);
  } finally { await app.close(); }
  assert.ok(recordConsent({ borrowerId: null }) === null);
});
