// Google Calendar / Outlook connection (two-way sync).
import { audit } from '../db.js';
import { requireUser } from '../auth.js';
import { PROVIDERS, providerStatus, authUrl, finishAuth, disconnect, linksOf, syncUser } from '../calsync.js';

const STAFF = requireUser();

export default async function calendarRoutes(app) {
  app.get('/api/calendar/links', { preHandler: STAFF }, async (req) => ({ providers: providerStatus(), links: linksOf(req.user.id) }));
  app.get('/api/calendar/connect/:provider', { preHandler: STAFF }, async (req, reply) => {
    try { return reply.redirect(authUrl(req.params.provider, req.user.id)); }
    catch (e) { return reply.redirect(`/settings/calendar?error=${encodeURIComponent(e.message)}`); }
  });
  app.get('/api/calendar/callback/:provider', async (req, reply) => {
    const back = (q) => reply.redirect(`/settings/calendar?${q}`);
    if (!req.user) return back(`error=${encodeURIComponent('Inicia sesión en el CRM y vuelve a conectar.')}`);
    if (!PROVIDERS.includes(req.params.provider)) return back('error=Proveedor%20no%20v%C3%A1lido');
    if (req.query.error) return back(`error=${encodeURIComponent('No se dio permiso: ' + String(req.query.error_description || req.query.error).slice(0, 120))}`);
    try {
      const link = await finishAuth(req.params.provider, req.user.id, req.query || {});
      audit(req, 'calendar_connect', 'user', req.user.id, { provider: req.params.provider, email: link.email });
      return back(`ok=${req.params.provider}`);
    } catch (e) { return back(`error=${encodeURIComponent(e.message)}`); }
  });
  app.post('/api/calendar/sync', { preHandler: STAFF, config: { rateLimit: { max: 10, timeWindow: '5 minutes' } } }, async (req) => ({ results: await syncUser(req.user.id), links: linksOf(req.user.id) }));
  app.delete('/api/calendar/links/:provider', { preHandler: STAFF }, async (req) => {
    disconnect(req.user.id, req.params.provider); audit(req, 'calendar_disconnect', 'user', req.user.id, { provider: req.params.provider });
    return { ok: true };
  });
}
