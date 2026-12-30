import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_setup.js';
import { db } from '../src/db.js';
import { allFunnels, funnelBySlug, normFunnel, saveFunnelPage, freeFunnelSlug, builtinFunnel, publicFunnel, seqByKey, allSequences, isOff, setOff } from '../src/funnels.js';

test('funnel builder: own funnel is listed, public once switched on, and keeps its own follow-up', () => {
  db.prepare("INSERT OR REPLACE INTO sequence_defs (key, name, stop_on_reply) VALUES ('c_prueba', 'Seguimiento de prueba', 1)").run();
  assert.equal(seqByKey('c_prueba').custom, true);
  assert.ok(allSequences().some((s) => s.key === 'c_prueba'));
  const slug = freeFunnelSlug('Compradores en Orlando');
  assert.equal(slug, 'compradores-en-orlando');
  saveFunnelPage(slug, normFunnel({ name: 'Compradores en Orlando', goal: 'buy', program: 'fha', sequence: 'c_prueba', es: { title: 'Tu casa en Orlando', bullets: ['a', '', 'b'], faq: [['¿P?', 'R'], ['sin respuesta', '']] } }), 'Prueba');
  setOff('funnels_off', slug, false);
  const f = funnelBySlug(slug);
  assert.equal(f.builtin, false); assert.equal(f.sequence, 'c_prueba');
  assert.deepEqual(f.es.bullets, ['a', 'b']); assert.equal(f.es.faq.length, 1);
  assert.equal(publicFunnel(slug), null, 'starts switched off');
  setOff('funnels_off', slug, true);
  assert.equal(publicFunnel(slug).es.title, 'Tu casa en Orlando');
  assert.equal(freeFunnelSlug('Compradores en Orlando'), 'compradores-en-orlando-2');
  assert.equal(freeFunnelSlug('primera casa'), 'primera-casa-2', 'never takes a built-in link');
});

test('funnel builder: editing a built-in funnel overrides only what changed, and bad values fall back', () => {
  const base = builtinFunnel('itin');
  saveFunnelPage('itin', normFunnel({ ...base, es: { ...base.es, title: 'ITIN editado' }, program: 'nope', icon: 'x', image: 'http://evil/x.jpg' }, base), 'Prueba');
  const f = funnelBySlug('itin');
  assert.equal(f.edited, true); assert.equal(f.es.title, 'ITIN editado');
  assert.equal(f.program, base.program); assert.equal(f.icon, base.icon); assert.equal(f.image, '');
  assert.equal(allFunnels().filter((x) => x.slug === 'itin').length, 1);
  db.prepare("DELETE FROM funnel_pages WHERE slug = 'itin'").run();
  assert.equal(funnelBySlug('itin').es.title, base.es.title);
});
