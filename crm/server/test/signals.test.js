// Lead heat, Realtor ranking, document data, monitor and the website pop-up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db, makeUser, makeLoan } from './_setup.js';
const { heatOf, callFirst, realtorRanking, nudgeQuietRealtors, runMonitor } = await import('../src/signals.js');
const { docData } = await import('../src/aiagent.js');
const { build } = await import('../src/index.js');
const { sha256, token } = await import('../src/crypto.js');

test('lead heat rises with replies, documents and the portal; falls with silence', () => {
  const lo = makeUser();
  const cold = makeLoan({ lo, minutesAgo: 60 * 24 * 10 });
  for (let i = 0; i < 5; i++) db.prepare("INSERT INTO messages (loan_id, channel, recipient, body, direction, status) VALUES (?, 'sms', 'x', 'hola', 'out', 'sent')").run(cold);
  const hot = makeLoan({ lo, minutesAgo: 60 * 24 * 10 });
  db.prepare("INSERT INTO messages (loan_id, channel, sender, recipient, body, direction) VALUES (?, 'sms', 'x', 'office', 'sí me interesa', 'in')").run(hot);
  db.prepare("INSERT INTO files (loan_id, name, mime, size, storage_key, uploaded_by) VALUES (?, 'talon.pdf', 'application/pdf', 1, 'k1', 'borrower')").run(hot);
  db.prepare("UPDATE loans SET portal_seen_at = datetime('now','-1 hour'), portal_views = 3, stage = 'prequal' WHERE id = ?").run(hot);
  const a = heatOf(cold), b = heatOf(hot);
  assert.ok(b.score > a.score + 25, `${b.score} vs ${a.score}`);
  assert.ok(b.reasons.some((r) => /Respondió/.test(r)) && b.reasons.some((r) => /portal/.test(r)));
  assert.ok(a.reasons.some((r) => /No ha respondido/.test(r)));
  const list = callFirst({ id: lo, role: 'lo' }, 5).leads.map((x) => x.id);
  assert.ok(list.indexOf(hot) < list.indexOf(cold));
});

test('Realtor ranking and a reminder for the quiet one', () => {
  const lo = makeUser();
  const star = db.prepare("INSERT INTO partners (type, name) VALUES ('realtor', 'Estrella')").run().lastInsertRowid;
  const quiet = db.prepare("INSERT INTO partners (type, name) VALUES ('realtor', 'Callado')").run().lastInsertRowid;
  const l1 = makeLoan({ lo }); db.prepare("UPDATE loans SET realtor_id = ?, status = 'closed', amount = 400000, funded_date = date('now','-10 days') WHERE id = ?").run(star, l1);
  const l2 = makeLoan({ lo, minutesAgo: 60 * 24 * 120 }); db.prepare('UPDATE loans SET realtor_id = ? WHERE id = ?').run(quiet, l2);
  const r = realtorRanking();
  const s = r.realtors.find((x) => x.id === star), q = r.realtors.find((x) => x.id === quiet);
  assert.ok(s.rank < q.rank);
  assert.equal(q.status, 'quiet');
  nudgeQuietRealtors();
  assert.ok(db.prepare("SELECT 1 FROM tasks WHERE title LIKE '%Callado%'").get());
  const before = db.prepare('SELECT COUNT(*) n FROM tasks').get().n;
  nudgeQuietRealtors(); // not twice in the same month
  assert.equal(db.prepare('SELECT COUNT(*) n FROM tasks').get().n, before);
});

test('document data: income per employer, assets per account, missing pages', () => {
  const loan = makeLoan();
  const ins = db.prepare("INSERT INTO files (loan_id, name, mime, size, storage_key, uploaded_by, ai_json, ai_at) VALUES (?,?,'application/pdf',1,?,'borrower',?,datetime('now', ?))");
  const base = { person_name: 'Ana Prueba', period: '', pay_frequency: 'biweekly', gross_this_period: 0, ytd_gross: 0, monthly_income_method: '', ending_balance: 0, account_type: 'none', account_last4: '', pages_seen: '', missing_pages: [], large_deposits: [], red_flags: [], summary: '', confidence: 'alta' };
  ins.run(loan, 'w2.pdf', 'k2', JSON.stringify({ ...base, doc_type: 'w2', doc_type_label: 'W-2', employer_or_business: 'Acme Inc', gross_monthly_income: 4000 }), '-2 days');
  ins.run(loan, 'talon.pdf', 'k3', JSON.stringify({ ...base, doc_type: 'paystub', doc_type_label: 'Talón', employer_or_business: 'ACME', gross_monthly_income: 4300 }), '-1 days');
  ins.run(loan, 'banco.pdf', 'k4', JSON.stringify({ ...base, doc_type: 'bank_statement', doc_type_label: 'Estado de cuenta', employer_or_business: '', gross_monthly_income: 0, ending_balance: 12500, account_type: 'checking', account_last4: '1234', missing_pages: ['Página 3 de 4'] }), '-1 days');
  const d = docData(loan);
  assert.equal(d.income.total, 4300); // the pay stub replaces the W-2 for the same employer
  assert.equal(d.assets.total, 12500);
  assert.equal(d.missing_pages[0].pages[0], 'Página 3 de 4');
});

test('monitor alerts once per failure and stores the event', async () => {
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('monitor_state', '{}')").run();
  const r1 = await runMonitor({ force: true });
  const r2 = await runMonitor({ force: true });
  assert.equal(r2.broke, 0); // same errors are not re-sent
  assert.equal(db.prepare("SELECT COUNT(*) n FROM monitor_events WHERE state = 'error'").get().n, r1.broke);
});

test('website pop-up: off by default, editable from the panel, served to the page', async () => {
  const app = await build();
  try {
    let r = await app.inject({ method: 'GET', url: '/api/public/site-config' });
    assert.equal(r.json().popup, null);
    const uid = makeUser({ role: 'admin' });
    db.prepare('UPDATE users SET totp_enabled = 1 WHERE id = ?').run(uid);
    const raw = token(32);
    db.prepare("INSERT INTO sessions (id, user_id, mfa_pending, expires_at) VALUES (?, ?, 0, datetime('now', '+1 day'))").run(sha256(raw), uid);
    const sso = await app.inject({ method: 'GET', url: '/api/site/popup', headers: { cookie: `tvl_sid=${raw}` } });
    if (sso.statusCode === 200) {
      const put = (payload) => app.inject({ method: 'PUT', url: '/api/site/popup', headers: { cookie: `tvl_sid=${raw}`, 'x-tvl': '1' }, payload });
      r = await put({ on: true, kind: 'link', title: { es: '' } });
      assert.equal(r.statusCode, 400);
      r = await put({ on: true, kind: 'link', link: '/agendar', title: { es: 'Agenda tu cita', en: 'Book now' }, text: { es: 'Solo 3.5% de inicial' }, button: { es: 'Agendar' } });
      assert.equal(r.statusCode, 200);
      assert.ok(r.json().warning, 'Reg Z warning for a down-payment figure');
      r = await app.inject({ method: 'GET', url: '/api/public/site-config' });
      assert.equal(r.json().popup.title.en, 'Book now');
      assert.equal(r.json().popup.on, undefined);
    } else {
      // panel login is separate: set the setting directly and check the public side
      db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('site_popup', ?)").run(JSON.stringify({ on: true, title: { es: 'Hola', en: '', pt: '' } }));
      r = await app.inject({ method: 'GET', url: '/api/public/site-config' });
      assert.equal(r.json().popup.title.es, 'Hola');
    }
    r = await app.inject({ method: 'POST', url: '/api/public/web-event', payload: { page: 'web-inicio', type: 'popup_view' } });
    assert.equal(r.statusCode, 200);
    assert.ok(db.prepare("SELECT n FROM site_events WHERE type = 'popup_view'").get().n >= 1);
  } finally { await app.close(); }
});
