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
import { registerPanelAuth } from './panelauth.js';
import { registerRecovery } from './recovery.js';
import { startReminderScheduler } from './reminders.js';
import { startImapPoller } from './inbox.js';
import { startSequenceScheduler } from './funnels.js';
import { validMetaSignature, handleMetaWebhook } from './meta.js';
import api from './routes/api.js';
import publicRoutes from './routes/public.js';
import siteRoutes from './routes/site.js';
import growthRoutes from './routes/growth.js';
import campaignRoutes from './routes/campaigns.js';
import proRoutes from './routes/pro.js';
import flowRoutes from './routes/flows.js';
import { startFlowScheduler } from './flows.js';
import { startAlertScheduler } from './alerts.js';
import { startTvreScheduler } from './tvre.js';
import { startWebinarScheduler } from './webinars.js';
import { seedLenders } from './lenders.js';
import { startProScheduler } from './pro.js';
import aiRoutes from './routes/ai.js';
import opsRoutes from './routes/ops.js';
import innovRoutes from './routes/innov.js';
import socialRoutes from './routes/social.js';
import brandRoutes from './routes/brand.js';
import tvreBotRoutes from './routes/tvrebot.js';
import insightsRoutes from './routes/insights.js';
import voiceRoutes from './routes/voice.js';
import calendarRoutes from './routes/calendar.js';
import { startCalendarScheduler } from './calsync.js';
import { startBotScheduler } from './tvrebot.js';
import { brand, brandAsset } from './brand.js';
import { startSocialScheduler, mediaFile } from './social.js';
import { startBackupScheduler } from './backup.js';
import { startGrowthScheduler } from './growth.js';
import { SITE_DIR, renderPage, renderScript, imageOverride, sitePages, landingOff, baseImage } from './site.js';
import { getSettings } from './db.js';
import { startSignalsScheduler } from './signals.js';
import signalsRoutes from './routes/signals.js';
import homesRoutes, { homesWebRoutes } from './routes/homes.js';

export async function build() {
  // Own domain (WEB_HOST=tonyvaldesloans.com): the website is served at the root of that host;
  // the CRM keeps working on its own domain (PUBLIC_URL).
  const app = Fastify({
    logger: { level: config.production ? 'info' : 'warn', redact: ['req.headers.cookie', 'req.headers.authorization'] },
    trustProxy: config.trustProxy,
    rewriteUrl(req) {
      if (!config.webHost) return req.url;
      const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase().replace(/:\d+$/, '');
      if (host !== config.webHost && host !== 'www.' + config.webHost) return req.url;
      const [p, q] = req.url.split('?');
      if (p === '/' || p === '/index.html') return '/web' + (q ? '?' + q : '');
      const name = p.slice(1).replace(/\.html$/, '');
      return fs.existsSync(SITE_DIR) && sitePages().includes(name) ? `/web/${name}${q ? '?' + q : ''}` : req.url;
    },
    bodyLimit: 2 * 1024 * 1024,
  });

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"], imgSrc: ["'self'", 'data:', 'blob:'], styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'], scriptSrc: ["'self'"], connectSrc: ["'self'"], frameAncestors: ["'self'"],
        frameSrc: ["'self'", 'https://calendly.com', 'https://*.calendly.com', 'https://calendar.google.com', 'https://www.youtube.com', 'https://player.vimeo.com'],
        objectSrc: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"], upgradeInsecureRequests: config.production ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
    hsts: config.production ? { maxAge: 31536000, includeSubDomains: true } : false,
  });
  // White label: an uploaded logo / icon (or the neutral initials for a new brand) answers /brand/* before the shipped files.
  app.addHook('onRequest', async (req, reply) => {
    if (!req.url.startsWith('/brand/')) return;
    const a = brandAsset(req.url.slice(7).split('?')[0]);
    if (a) return reply.header('Cache-Control', 'public, max-age=300').header('Cross-Origin-Resource-Policy', 'cross-origin').type(a.mime).send(a.buf);
  });
  app.get('/manifest.webmanifest', async (req, reply) => {
    const b = brand();
    // Client portal (/p/…) and Realtor portal (/r/…) install as their own app that opens on that page.
    const start = /^\/(p|r)\/[A-Za-z0-9_-]{8,80}$/.test(String(req.query?.start || '')) ? String(req.query.start) : null;
    const icons = [{ src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }];
    const app = start ? {
      id: start, name: `${b.company} · ${start.startsWith('/p/') ? 'Mi préstamo' : 'Portal Realtor'}`, short_name: start.startsWith('/p/') ? 'Mi préstamo' : 'Portal Realtor',
      description: start.startsWith('/p/') ? 'Sigue tu préstamo, sube documentos y firma' : 'Tus clientes, cartas y material', start_url: start, scope: start,
    } : {
      id: '/', name: `${b.company} · CRM`, short_name: `${b.company.length > 12 ? b.prefix : b.company} CRM`, description: `Centro de operaciones de ${b.company}`, start_url: '/', scope: '/',
      shortcuts: [{ name: 'Mi día', url: '/' }, { name: 'Inbox', url: '/inbox' }, { name: 'Agenda', url: '/agenda' }, { name: 'Tareas', url: '/tasks' }],
    };
    return reply.header('Cache-Control', 'no-cache').type('application/manifest+json').send(JSON.stringify({
      ...app, display: 'standalone', orientation: 'portrait-primary', background_color: '#03002e', theme_color: '#03002e', lang: 'es', icons,
    }));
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
  registerPanelAuth(app);
  registerRecovery(app);
  await app.register(api);
  await app.register(publicRoutes);
  await app.register(siteRoutes);
  await app.register(growthRoutes);
  await app.register(innovRoutes);
  await app.register(socialRoutes);
  await app.register(brandRoutes);
  await app.register(tvreBotRoutes);
  await app.register(insightsRoutes);
  await app.register(voiceRoutes);
  await app.register(calendarRoutes);
  await app.register(campaignRoutes);
  await app.register(proRoutes);
  await app.register(flowRoutes);
  await app.register(aiRoutes);
  await app.register(opsRoutes);
  await app.register(signalsRoutes);
  await app.register(homesRoutes);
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
  // Photos and videos for Facebook / Instagram posts: Meta downloads them from these unguessable public links.
  app.get('/m/:file', async (req, reply) => {
    const f = mediaFile(req.params.file);
    if (!f) return reply.code(404).send('');
    return reply.header('Cache-Control', 'public, max-age=604800').header('X-Robots-Tag', 'noindex').type(f.mime).send(fs.createReadStream(f.file));
  });
  app.get('/api/health', async () => ({ ok: true, db: !!db.prepare('SELECT 1 x').get() }));

  app.setErrorHandler((err, req, reply) => {
    if (err.code === 'FST_REQ_FILE_TOO_LARGE') return reply.code(413).send({ error: `El archivo supera ${config.maxUploadMb} MB.` });
    if (err.statusCode === 429) return reply.code(429).send({ error: 'Demasiados intentos. Espera unos minutos.' });
    req.log.error(err);
    reply.code(err.statusCode && err.statusCode < 500 ? err.statusCode : 500).send({ error: err.statusCode && err.statusCode < 500 ? err.message : 'Error interno del servidor' });
  });

  // The web app (SPA) index; the website panel (/web/panel) is part of it.
  let spaIndex = null;
  const sendSpa = (reply) => {
    if (!spaIndex && fs.existsSync(path.join(config.webDist, 'index.html'))) spaIndex = fs.readFileSync(path.join(config.webDist, 'index.html'));
    if (!spaIndex) return reply.code(404).send('');
    const b = brand(); const e = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const html = spaIndex.toString('utf8').replace('Tony Valdes Loans · CRM', `${e(b.company)} · CRM`).replace('content="TVL CRM"', `content="${e(b.company.length > 12 ? b.prefix : b.company)} CRM"`)
      .replace('<html lang="es">', `<html lang="es" data-theme="${b.theme}">`);
    return reply.header('Cache-Control', 'no-cache').type('text/html').send(html);
  };
  // Public website (/web): base pages from crm/site, with the edits made in the admin panel applied.
  if (fs.existsSync(SITE_DIR)) {
    app.get('/web/assets/js/:file', async (req, reply) => {
      const js = renderScript(req.params.file);
      return js == null ? reply.code(404).send('') : reply.header('Cache-Control', 'no-cache').type('application/javascript; charset=utf-8').send(js);
    });
    app.get('/web/assets/img/:file', async (req, reply) => {
      const o = imageOverride(req.params.file);
      if (o) return reply.header('Cache-Control', 'public, max-age=86400').type(o.mime).send(fs.createReadStream(o.file));
      // White label: the template's logo images show the brand's logo until the panel replaces them.
      if (['ee0af94c8437.png', '19977d7d72f1.png'].includes(baseImage(req.params.file))) {
        const b = brandAsset('logo.png');
        if (b) return reply.header('Cache-Control', 'public, max-age=300').type(b.mime).send(b.buf);
      }
      const f = path.join(SITE_DIR, 'assets/img', baseImage(req.params.file));
      if (!/^[\w-]+\.(png|jpe?g|webp|svg|gif)$/.test(req.params.file) || !fs.existsSync(f)) return reply.code(404).send('');
      const ext = path.extname(f).slice(1);
      return reply.header('Cache-Control', 'public, max-age=86400').type(ext === 'svg' ? 'image/svg+xml' : `image/${ext === 'jpg' ? 'jpeg' : ext}`).send(fs.createReadStream(f));
    });
    await app.register(fstatic, { root: path.join(SITE_DIR, 'assets'), prefix: '/web/assets/', decorateReply: false, maxAge: '1d' });
    // With Meta Pixel / Google Analytics configured, website pages allow their scripts (loaded only after cookie consent).
    const webCsp = () => {
      const s = getSettings();
      if (!s.site_pixel_id && !s.site_ga4_id) return null;
      const fb = s.site_pixel_id ? ['https://connect.facebook.net', 'https://www.facebook.com'] : [];
      const ga = s.site_ga4_id ? ['https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.analytics.google.com'] : [];
      return [
        "default-src 'self'", `img-src 'self' data: blob: ${[...fb, ...ga].join(' ')}`, "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com", `script-src 'self' ${[...fb.slice(0, 1), ...ga.slice(0, 1)].join(' ')}`, `connect-src 'self' ${[...fb, ...ga].join(' ')}`,
        "frame-ancestors 'self'", "frame-src 'self' https://calendly.com https://*.calendly.com https://calendar.google.com https://www.youtube.com https://player.vimeo.com", "object-src 'none'", "base-uri 'self'", "form-action 'self'",
        ...(config.production ? ['upgrade-insecure-requests'] : []),
      ].join('; ');
    };
    const sendPage = (name, reply) => {
      if (!brand().modules.web) return reply.redirect('/');
      if (landingOff(name)) return reply.redirect('/web');
      const html = renderPage(name);
      if (html == null) return reply.redirect('/web');
      const csp = webCsp();
      if (csp) reply.header('Content-Security-Policy', csp);
      return reply.header('Cache-Control', 'no-cache').type('text/html; charset=utf-8').send(html);
    };
    // Homes: property catalog and one funnel per property (built by the server, not from crm/site files).
    homesWebRoutes(app, (html, reply) => {
      const csp = webCsp();
      if (csp) reply.header('Content-Security-Policy', csp);
      return reply.header('Cache-Control', 'no-cache').type('text/html; charset=utf-8').send(html);
    });
    app.get('/web', async (req, reply) => sendPage('inicio', reply));
    app.get('/web/', async (req, reply) => sendPage('inicio', reply));
    app.get('/web/admin', async (req, reply) => reply.redirect('/web/panel'));
    app.get('/web/:page', async (req, reply) => (req.params.page === 'panel' ? sendSpa(reply) : sendPage(String(req.params.page).replace(/\.html$/, ''), reply)));
  }

  // Serve the web app (SPA) in production
  if (fs.existsSync(config.webDist)) {
    await app.register(fstatic, { root: config.webDist, wildcard: false, index: false, maxAge: '1h', immutable: false });
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api/')) return reply.code(404).send({ error: 'No encontrado' });
      sendSpa(reply);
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
  startGrowthScheduler();
  startSocialScheduler();
  startProScheduler();
  startFlowScheduler();
  startAlertScheduler();
  startCalendarScheduler();
  startTvreScheduler();
  startBotScheduler();
  startWebinarScheduler();
  seedLenders();
  startBackupScheduler();
  startSignalsScheduler();
  const users = db.prepare('SELECT COUNT(*) n FROM users').get().n;
  console.log(`CRM escuchando en ${config.publicUrl} (puerto ${config.port})`);
  if (!users) console.log('⚠️  No hay usuarios. Crea el administrador con: npm run create-admin');
  const stop = async () => { await app.close(); db.close(); process.exit(0); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
