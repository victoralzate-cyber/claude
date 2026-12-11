import fs from 'node:fs';
import path from 'node:path';
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import helmet from '@fastify/helmet';
import fstatic from '@fastify/static';
import { config } from './config.js';
import { db } from './db.js';
import { registerAuth } from './auth.js';
import { startReminderScheduler } from './reminders.js';
import { startImapPoller } from './inbox.js';
import { startSequenceScheduler } from './funnels.js';
import { validMetaSignature, handleMetaWebhook } from './meta.js';
import api from './routes/api.js';
import publicRoutes from './routes/public.js';

export async function build() {
  const app = Fastify({
    logger: { level: config.production ? 'info' : 'warn', redact: ['req.headers.cookie', 'req.headers.authorization'] },
    trustProxy: true,
    bodyLimit: 2 * 1024 * 1024,
  });

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"], imgSrc: ["'self'", 'data:', 'blob:'], styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'], scriptSrc: ["'self'"], connectSrc: ["'self'"], frameAncestors: ["'self'"],
        objectSrc: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"], upgradeInsecureRequests: config.production ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
    hsts: config.production ? { maxAge: 31536000, includeSubDomains: true } : false,
  });
  // Brand assets are embedded in emails, so they must be loadable cross-origin.
  app.addHook('onSend', async (req, reply, payload) => {
    if (req.url.startsWith('/brand/')) reply.header('Cross-Origin-Resource-Policy', 'cross-origin');
    return payload;
  });
  // Twilio webhooks post form-urlencoded bodies.
  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string', bodyLimit: 64 * 1024 }, (req, body, done) => {
    try { done(null, Object.fromEntries(new URLSearchParams(body))); } catch (e) { done(e); }
  });
  await app.register(cookie);
  await app.register(rateLimit, { global: true, max: 600, timeWindow: '1 minute' });
  await app.register(multipart, { limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 10 } });

  registerAuth(app);
  await app.register(api);
  await app.register(publicRoutes);
  // Meta webhooks need the raw body to verify the signature, so they live in their own scope.
  await app.register(async (scope) => {
    scope.addContentTypeParser('application/json', { parseAs: 'buffer', bodyLimit: 1024 * 1024 }, (req, body, done) => done(null, body));
    scope.get('/api/webhooks/meta', async (req, reply) => {
      const q = req.query || {};
      if (q['hub.mode'] === 'subscribe' && config.meta.verifyToken && q['hub.verify_token'] === config.meta.verifyToken) return reply.type('text/plain').send(String(q['hub.challenge'] || ''));
      return reply.code(403).send({ error: 'Token de verificación inválido' });
    });
    scope.post('/api/webhooks/meta', { config: { rateLimit: { max: 600, timeWindow: '1 minute' } } }, async (req, reply) => {
      const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
      if (!validMetaSignature(raw, req.headers['x-hub-signature-256'])) return reply.code(403).send({ error: 'Firma inválida' });
      let payload; try { payload = JSON.parse(raw.toString('utf8')); } catch { return reply.code(400).send({ error: 'JSON inválido' }); }
      handleMetaWebhook(payload).catch((e) => req.log.error(e));
      return reply.send('EVENT_RECEIVED');
    });
  });
  app.get('/api/health', async () => ({ ok: true, db: !!db.prepare('SELECT 1 x').get() }));

  app.setErrorHandler((err, req, reply) => {
    if (err.code === 'FST_REQ_FILE_TOO_LARGE') return reply.code(413).send({ error: `El archivo supera ${config.maxUploadMb} MB.` });
    if (err.statusCode === 429) return reply.code(429).send({ error: 'Demasiados intentos. Espera unos minutos.' });
    req.log.error(err);
    reply.code(err.statusCode && err.statusCode < 500 ? err.statusCode : 500).send({ error: err.statusCode && err.statusCode < 500 ? err.message : 'Error interno del servidor' });
  });

  // Serve the web app (SPA) in production
  if (fs.existsSync(config.webDist)) {
    await app.register(fstatic, { root: config.webDist, wildcard: false, maxAge: '1h', immutable: false });
    const index = fs.readFileSync(path.join(config.webDist, 'index.html'));
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api/')) return reply.code(404).send({ error: 'No encontrado' });
      reply.header('Cache-Control', 'no-cache').type('text/html').send(index);
    });
  }
  return app;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const app = await build();
  await app.listen({ port: config.port, host: config.host });
  startReminderScheduler();
  startImapPoller();
  startSequenceScheduler();
  const users = db.prepare('SELECT COUNT(*) n FROM users').get().n;
  console.log(`TVL CRM escuchando en ${config.publicUrl} (puerto ${config.port})`);
  if (!users) console.log('⚠️  No hay usuarios. Crea el administrador con: npm run create-admin');
  const stop = async () => { await app.close(); db.close(); process.exit(0); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
