import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db, makeUser, makeLoan } from './_setup.js';
const L = await import('../src/licenses.js');
// dates in the office time zone, like the code (a UTC date is a day ahead around midnight)
const officeToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const day = (n) => new Date(Date.parse(officeToday() + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

test('company states apply when the Loan Officer has none on file', () => {
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('licensed_states', 'FL, GA')").run();
  const lo = makeUser();
  assert.deepEqual(L.statesFor(lo).states, ['FL', 'GA']);
  assert.equal(L.loanLicenseCheck(makeLoan({ lo, state: 'GA' })).ok, true);
  assert.equal(L.loanLicenseCheck(makeLoan({ lo, state: 'TX' })).ok, false);
});

test('own licenses replace the company list and expired ones do not count', () => {
  const lo = makeUser();
  L.saveLicense({ user_id: lo, kind: 'state', state: 'tx', expires: day(200) });
  L.saveLicense({ user_id: lo, kind: 'state', state: 'NY', expires: day(-1) });
  const s = L.statesFor(lo);
  assert.deepEqual(s.states, ['TX']);
  assert.deepEqual(s.expired, ['NY']);
  const ny = L.loanLicenseCheck(makeLoan({ lo, state: 'NY' }));
  assert.equal(ny.ok, false);
  assert.equal(ny.expired, true);
  assert.equal(L.loanLicenseCheck(makeLoan({ lo, state: 'FL' })).ok, false);
});

test('expiring list and validation', () => {
  const lo = makeUser();
  L.saveLicense({ user_id: lo, kind: 'nmls', number: '123', expires: day(20) });
  const x = L.expiringLicenses(60, lo);
  assert.equal(x.length, 1);
  assert.equal(x[0].days, 20);
  assert.throws(() => L.saveLicense({ user_id: lo, kind: 'state', state: 'Florida' }), /2 letras/);
});
