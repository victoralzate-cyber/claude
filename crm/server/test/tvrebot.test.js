import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_setup.js';
const B = await import('../src/tvrebot.js');

test('STOP ends the conversation at any point', () => {
  const start = B.advance(B.newState('es', 'loan'), null, { loan: true });
  assert.ok(start.out.length > 0);
  const r = B.advance(start.state, 'STOP', { sms: true, loan: true });
  assert.equal(r.state.outcome, 'optout');
  assert.ok(r.events.some((e) => e.type === 'optout'));
});

test('asking for a person hands off', () => {
  const start = B.advance(B.newState('es', 'loan'), null, { loan: true });
  const r = B.advance(start.state, 'quiero hablar con una persona', { loan: true });
  assert.equal(r.state.outcome, 'handoff');
});

test('the bot never asks for SSN, date of birth, bank data or immigration status', () => {
  for (const t of B.TEXTS) {
    const all = `${t.es || ''} ${t.en || ''}`.toLowerCase();
    assert.doesNotMatch(all, /seguro social|social security|ssn|fecha de nacimiento|date of birth|routing|número de cuenta|account number|estatus migratorio|immigration status/, `texto ${t.id}`);
  }
});
