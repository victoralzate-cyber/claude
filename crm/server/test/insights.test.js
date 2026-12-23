import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db, makeUser, makeLoan } from './_setup.js';
const { speedReport } = await import('../src/insights.js');

test('speed to lead counts only human contact and ranks Loan Officers', () => {
  const ana = makeUser({ name: 'Ana LO' }), beto = makeUser({ name: 'Beto LO' });
  const msg = (loan, user, mins) => db.prepare(`INSERT INTO messages (loan_id, channel, recipient, body, user_id, direction, created_at)
    VALUES (?, 'sms', '1', 'hola', ?, 'out', datetime('now', '-120 minutes', '+${mins} minutes'))`).run(loan, user);
  msg(makeLoan({ lo: ana }), ana, 3);
  msg(makeLoan({ lo: ana }), ana, 4);
  msg(makeLoan({ lo: beto }), beto, 50);
  const auto = makeLoan({ lo: beto });
  msg(auto, null, 1); // automatic reply: does not count as contact
  const today = new Date().toISOString().slice(0, 10);
  const r = speedReport('2000-01-01', today);
  assert.equal(r.totals.leads, 4);
  assert.equal(r.totals.contacted, 3);
  assert.equal(r.totals.never, 1);
  assert.equal(r.totals.auto, 1);
  assert.equal(r.byLo[0].key, 'Ana LO');
  assert.equal(r.byLo[0].in5, 100);
  assert.equal(r.waiting[0].id, auto);
  assert.equal(speedReport('2000-01-01', today, ana).totals.leads, 2);
});
