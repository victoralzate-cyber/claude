import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.TWILIO_SID = 'ACtest'; process.env.TWILIO_TOKEN = 'tok'; process.env.TWILIO_FROM = '+13055550000';
const { db, makeUser, makeLoan } = await import('./_setup.js');
const V = await import('../src/voice.js');

test('bridge announces recording to the client and escapes values', () => {
  const lo = makeUser();
  const loan = makeLoan({ lo });
  db.prepare("UPDATE borrowers SET first_name = 'Ana <b>&' WHERE id = (SELECT borrower_id FROM loans WHERE id = ?)").run(loan);
  const id = db.prepare("INSERT INTO calls (loan_id, user_id, to_number, record, status, secret) VALUES (?,?, '+13055551234', 1, 'queued', 's3cret')").run(loan, lo).lastInsertRowid;
  const c = V.callFor(id, 's3cret');
  assert.ok(c);
  assert.equal(V.callFor(id, 'wrong'), null);
  const xml = V.bridgeTwiml(c);
  assert.match(xml, /Ana &lt;b&gt;&amp;/);
  assert.match(xml, /record="record-from-answer-dual"/);
  assert.match(xml, /<Number url="[^"]+\/notice\//);
  assert.match(V.noticeTwiml(c), /puede ser grabada/);
});

test('without recording there is no notice, transcription or recording', () => {
  const lo = makeUser();
  const id = db.prepare("INSERT INTO calls (loan_id, user_id, to_number, record, status, secret) VALUES (?,?, '+13055551234', 0, 'queued', 'x')").run(makeLoan({ lo }), lo).lastInsertRowid;
  const xml = V.bridgeTwiml(V.callFor(id, 'x'));
  assert.doesNotMatch(xml, /record=|Transcription|url=/);
});

test('transcript keeps only final sentences, labelled by speaker', () => {
  const lo = makeUser();
  const id = db.prepare("INSERT INTO calls (loan_id, user_id, to_number, record, status, secret) VALUES (?,?, '+1', 1, 'connected', 'x')").run(makeLoan({ lo }), lo).lastInsertRowid;
  const c = V.callFor(id, 'x');
  V.onTranscript(c, { TranscriptionEvent: 'transcription-content', Final: 'false', Track: 'inbound_track', TranscriptionData: '{"transcript":"parcial"}' });
  V.onTranscript(c, { TranscriptionEvent: 'transcription-content', Final: 'true', Track: 'inbound_track', TranscriptionData: '{"transcript":"Hola, soy tu Loan Officer"}' });
  V.onTranscript(c, { TranscriptionEvent: 'transcription-content', Final: 'true', Track: 'outbound_track', TranscriptionData: '{"transcript":"Quiero comprar"}' });
  assert.equal(db.prepare('SELECT transcript FROM calls WHERE id = ?').get(id).transcript, 'Loan Officer: Hola, soy tu Loan Officer\nCliente: Quiero comprar\n');
});

test('a call needs the Loan Officer phone', async () => {
  const lo = makeUser();
  await assert.rejects(V.startCall({ loanId: makeLoan({ lo }), userId: lo }), /Mi perfil/);
});
