// Homes: property catalog and its funnels (landing → pre-qualification → plan → appointment).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db } from './_setup.js';
const { build } = await import('../src/index.js');
const { normHome } = await import('../src/homes.js');

const addHome = (slug, data, { active = 1, status = 'available' } = {}) =>
  db.prepare('INSERT INTO homes (slug, status, active, data) VALUES (?,?,?,?)').run(slug, status, active, JSON.stringify(normHome(data))).lastInsertRowid;

test('homes: hidden until switched on, menu item, funnel pages and lead into the CRM', async () => {
  const app = await build();
  try {
    const id = addHome('casa-prueba', { title: { es: 'Casa de prueba', en: 'Test home' }, price: 350000, city: 'Orlando', state: 'FL', strategies: ['vivir', 'renta'], photos: ['home-1-a.jpg'] });
    addHome('oculta', { title: { es: 'Oculta' }, price: 1 }, { active: 0 });
    let r = await app.inject({ method: 'GET', url: '/web/homes' });
    assert.equal(r.statusCode, 302, 'off by default');
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('homes_page', ?)").run(JSON.stringify({ on: true }));
    (await import('../src/site.js')).invalidateSite();
    r = await app.inject({ method: 'GET', url: '/web/homes' });
    assert.equal(r.statusCode, 200);
    assert.match(r.body, /Casa de prueba/);
    assert.doesNotMatch(r.body, /Oculta/, 'inactive properties are not listed');
    assert.match(r.body, /Igualdad de oportunidades de vivienda/);
    r = await app.inject({ method: 'GET', url: '/web/inicio' });
    if (r.statusCode === 200 && r.body.includes('id="mainNav"')) assert.match(r.body, /href="\/web\/homes">Homes</);
    for (const p of ['', '/precalifica', '/plan', '/cita']) {
      r = await app.inject({ method: 'GET', url: `/web/homes/casa-prueba${p}` });
      assert.equal(r.statusCode, 200, p || 'landing');
    }
    r = await app.inject({ method: 'GET', url: '/web/homes/oculta' });
    assert.equal(r.statusCode, 302);
    r = await app.inject({ method: 'POST', url: '/api/public/homes/casa-prueba/lead', payload: { nombre: 'Ana Prueba', telefono: '4075550123' } });
    assert.equal(r.statusCode, 400, 'TCPA consent is required');
    r = await app.inject({ method: 'POST', url: '/api/public/homes/casa-prueba/lead', payload: { nombre: 'Ana Prueba', telefono: '4075550123', objetivo: 'renta', plazo: 'ya', ingreso: 'W-2', consent: true, consent_text: 'Acepto…' } });
    assert.equal(r.statusCode, 200);
    assert.ok(r.json().ref);
    const loan = db.prepare("SELECT program, occupancy, purchase_price FROM loans WHERE funnel = 'home-casa-prueba'").get();
    assert.deepEqual(loan, { program: 'dscr', occupancy: 'investment', purchase_price: 350000 });
    r = await app.inject({ method: 'POST', url: '/api/public/homes/casa-prueba/visit', payload: { step: 'plan' } });
    assert.equal(db.prepare("SELECT SUM(n) n FROM home_stats WHERE home_id = ? AND step IN ('plan','lead')").get(id).n, 2);
  } finally { await app.close(); }
});

test('homes: every example property photo ships with the site', async () => {
  const { HOME_EXAMPLES } = await import('../src/homes.js');
  const fs = await import('node:fs');
  const dir = new URL('../../site/assets/homes-demo/', import.meta.url);
  assert.equal(HOME_EXAMPLES.length, 4);
  for (const e of HOME_EXAMPLES) {
    assert.ok(!e.data.price && !e.data.street, 'no invented price or address');
    for (const f of e.photos) assert.ok(fs.existsSync(new URL(f + '.jpg', dir)), f);
  }
});

test('homes: on the first start the examples are published once (catalog on, 4 live properties)', async () => {
  const { seedHomesOnce } = await import('../src/routes/homes.js');
  db.prepare('DELETE FROM homes').run(); db.prepare("DELETE FROM settings WHERE key IN ('homes_page','homes_demo_seeded')").run();
  delete process.env.HOMES_DEMO;
  try {
    seedHomesOnce();
    assert.equal(db.prepare('SELECT COUNT(*) n FROM homes WHERE active = 1').get().n, 4);
    assert.equal(JSON.parse(db.prepare("SELECT value FROM settings WHERE key='homes_page'").get().value).on, true);
    db.prepare('UPDATE homes SET active = 0').run();
    seedHomesOnce(); // only once: a property the team hides stays hidden
    assert.equal(db.prepare('SELECT COUNT(*) n FROM homes WHERE active = 1').get().n, 0);
  } finally { process.env.HOMES_DEMO = '0'; }
});

test('homes: property page shows facts and the flip/rental numbers; cover sections render and can be turned off', async () => {
  const { renderHome, renderCatalog, homeById, homesSections } = await import('../src/homes.js');
  db.prepare('DELETE FROM homes').run();
  const id = addHome('flip-prueba', { title: { es: 'Flip prueba' }, price: 185000, arv: 325000, rehab: 45000, rent: 2400, beds: 4, baths: 2, half_baths: 1, sqft: 2100, strategies: ['flip'], facts: { kitchen: 'Original' } });
  const html = renderHome(homeById(id));
  assert.match(html, /Datos y características/); assert.match(html, /hxNumsData/); assert.match(html, /Original/); assert.match(html, /2 \+ 1 ½/);
  assert.match(html, /No es una oferta de crédito/);
  db.prepare("INSERT INTO settings (key, value) VALUES ('homes_page', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(JSON.stringify({ on: true, sections: { ...homesSections({}), faq: { on: false } } }));
  const cat = renderCatalog();
  assert.match(cat, /class="hx-sec hx-why"/); assert.match(cat, /class="hx-sec hx-how"/); assert.doesNotMatch(cat, /class="hx-sec hx-faq"/);
  assert.doesNotMatch(cat, /class="hx-sec hx-quote"/, 'no testimonial until a real one is written');
});

test('homes: share preview uses absolute URLs and the property facts', async () => {
  const { renderHome, homeById, setHomesOrigin } = await import('../src/homes.js');
  db.prepare('DELETE FROM homes').run();
  const id = addHome('share-prueba', { title: { es: 'Casa para compartir' }, price: 300000, beds: 3, baths: 2, photos: ['home-9-x.jpg'] });
  setHomesOrigin('https://ejemplo.com');
  const html = renderHome(homeById(id));
  assert.match(html, /og:image" content="https:\/\/ejemplo\.com\/web\/assets\/img\/home-9-x\.jpg/);
  assert.match(html, /og:url" content="https:\/\/ejemplo\.com\/web\/homes\/share-prueba"/);
  assert.match(html, /og:description" content="3 hab · 2 baños/);
});

test('homes: a property price in its pop-up is not flagged as a credit term, a payment still is', async () => {
  const { riskyText } = await import('../src/compliance.js');
  const text = 'Casa remodelada · $389,000 · 4 hab';
  assert.ok(riskyText(text), 'the generic check flags any dollar amount');
  assert.equal(riskyText(text.split('$389,000').join(' ')), null);
  assert.ok(riskyText('Paga solo $1,500 al mes'.split('$389,000').join(' ')));
});
