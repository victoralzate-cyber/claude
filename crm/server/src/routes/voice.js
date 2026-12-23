// Click-to-call (Twilio Voice) routes and Twilio's call webhooks.
import { db, audit } from '../db.js';
import { config } from '../config.js';
import { requireUser } from '../auth.js';
import { validTwilioSignature } from '../inbox.js';
import { voiceReady, startCall, callFor, bridgeTwiml, noticeTwiml, onStatus, onDialed, onRecording, onTranscript, loanCalls, fetchRecording } from '../voice.js';

const STAFF = requireUser();
const EMPTY = '<?xml version="1.0" encoding="UTF-8"?><Response/>';

export default async function voiceRoutes(app) {
  app.get('/api/loans/:id/calls', { preHandler: STAFF }, async (req) => ({ ready: voiceReady(), calls: loanCalls(Number(req.params.id)) }));
  app.post('/api/loans/:id/call', { preHandler: STAFF, config: { rateLimit: { max: 20, timeWindow: '5 minutes' } } }, async (req, reply) => {
    try {
      const c = await startCall({ loanId: Number(req.params.id), userId: req.user.id, record: !!req.body?.record });
      audit(req, 'call', 'loan', Number(req.params.id), { record: !!req.body?.record });
      return { id: c.id, status: c.status };
    } catch (e) { return reply.code(e.status || 500).send({ error: e.message }); }
  });
  app.get('/api/calls/:id/recording', { preHandler: STAFF }, async (req, reply) => {
    const c = db.prepare('SELECT * FROM calls WHERE id = ?').get(Number(req.params.id));
    if (!c) return reply.code(404).send({ error: 'No existe' });
    const res = await fetchRecording(c);
    if (!res) return reply.code(404).send({ error: 'La grabación no está disponible.' });
    audit(req, 'listen_recording', 'call', c.id);
    reply.header('Content-Type', 'audio/mpeg').header('Cache-Control', 'private, no-store');
    return reply.send(Buffer.from(await res.arrayBuffer()));
  });

  // ---- Twilio webhooks: per-call secret in the URL + X-Twilio-Signature
  const hooks = { bridge: (c) => bridgeTwiml(c), notice: (c) => noticeTwiml(c), dialed: (c, p) => { onDialed(c, p); return EMPTY; },
    status: (c, p) => { onStatus(c, p); return EMPTY; }, recording: (c, p) => { onRecording(c, p); return EMPTY; }, transcript: (c, p) => { onTranscript(c, p); return EMPTY; } };
  app.post('/api/voice/:hook/:id/:secret', { config: { rateLimit: { max: 600, timeWindow: '1 minute' } }, bodyLimit: 64 * 1024 }, async (req, reply) => {
    const fn = hooks[req.params.hook];
    const params = req.body && typeof req.body === 'object' ? req.body : {};
    if (!fn || !validTwilioSignature(`${config.publicUrl}${req.url}`, params, req.headers['x-twilio-signature'])) return reply.code(403).send('forbidden');
    const c = callFor(req.params.id, req.params.secret);
    if (!c) return reply.code(404).send('not found');
    return reply.type('text/xml').send(fn(c, params));
  });
}
