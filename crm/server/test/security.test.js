import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_setup.js';
const { deviceOf, idleMinutes } = await import('../src/auth.js');
const { db } = await import('../src/db.js');

test('device label ignores browser version', () => {
  const a = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
  const b = a.replace('130.0', '131.0');
  assert.equal(deviceOf(a), 'Chrome en Windows');
  assert.equal(deviceOf(a), deviceOf(b));
  assert.equal(deviceOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1'), 'Safari en iPhone/iPad');
});

test('idle timeout defaults to 60 minutes and can be turned off', () => {
  assert.equal(idleMinutes(), 60);
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('idle_logout_minutes', '0')").run();
  assert.equal(idleMinutes(), 0);
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('idle_logout_minutes', '15')").run();
  assert.equal(idleMinutes(), 15);
});
