// Each test file runs in its own process with a fresh, empty data folder (never real client data).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-test-'));
process.env.NODE_ENV = 'test';
process.env.HOMES_DEMO = '0';
delete process.env.ENCRYPTION_KEY;
process.on('exit', () => fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true }));
// funnels first: breaks the loans ⇄ funnels import cycle, as the server's own load order does
await import('../src/funnels.js');
export const { db } = await import('../src/db.js');
let n = 0;
export function makeUser(fields = {}) {
  n++;
  return db.prepare('INSERT INTO users (email, name, role, password_hash, phone) VALUES (?,?,?,?,?)').run(fields.email || `u${n}@test.local`, fields.name || `User ${n}`, fields.role || 'lo', 'x', fields.phone || null).lastInsertRowid;
}
export function makeLoan({ lo = null, source = 'Facebook', state = null, minutesAgo = 120, phone = '3055550100' } = {}) {
  const b = db.prepare("INSERT INTO borrowers (first_name, last_name, phone) VALUES ('Ana', 'Prueba', ?)").run(phone).lastInsertRowid;
  return db.prepare(`INSERT INTO loans (number, borrower_id, lo_id, source, program, property_state, portal_token, created_at)
    VALUES (?,?,?,?, 'conv', ?, hex(randomblob(12)), datetime('now', ?))`).run(`T-${Math.random().toString(36).slice(2, 9)}`, b, lo, source, state, `-${minutesAgo} minutes`).lastInsertRowid;
}
