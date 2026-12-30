import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_setup.js';
import { checklistKeys, docText, DOC_PACKAGES } from '../src/doclib.js';

test('client tools: the checklist comes from the loan file library, in both languages', () => {
  const self = checklistKeys('bankstatement');
  assert.ok(self.length > 3);
  for (const k of self) { assert.ok(docText(k, 'es')?.name); assert.ok(docText(k, 'en')?.name); }
  for (const x of ['gift', 'renter', 'deposits', 'newjob', 'retired', 'rental', 'selling', 'divorce', 'llc']) assert.ok(DOC_PACKAGES.find((p) => p.key === x), x);
});
