import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_setup.js';
const { STAGE_PACK, STAGE_PACK_TEMPLATES, STAGES, DEFAULT_TEMPLATES } = await import('../src/domain.js');

test('every pack entry points to a real stage and template', () => {
  const keys = new Set([...STAGE_PACK_TEMPLATES, ...DEFAULT_TEMPLATES].map((t) => t.key));
  for (const p of STAGE_PACK) {
    assert.ok(STAGES.some((s) => s.key === p.stage), p.stage);
    assert.ok(keys.has(p.template), p.template);
    assert.ok(['borrower', 'realtor', 'both'].includes(p.to));
  }
});

test('stage messages make no rate, payment or approval promises (Reg Z / UDAAP)', () => {
  for (const t of STAGE_PACK_TEMPLATES) { const x = `${t.subject} ${t.body}`; assert.doesNotMatch(x, /\d+(\.\d+)?\s*%|pago mensual|garantiz|aprobado seguro/i, t.key); assert.doesNotMatch(x, /\bAPR\b/, t.key); }
});
