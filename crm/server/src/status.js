// Ajustes → Estado del sistema: one checklist of what works, what is not configured and what is failing.
import fs from 'node:fs';
import { db, getSettings } from './db.js';
import { config } from './config.js';
import { metaStatus } from './meta.js';
import { channelsAvailable } from './notify.js';
import { heartbeats, startedAt } from './heartbeat.js';

const ago = (iso) => (iso ? Math.round((Date.now() - new Date(String(iso).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? '' : 'Z')).getTime()) / 60e3) : null);
const fmtAgo = (m) => (m == null ? 'nunca' : m < 2 ? 'ahora' : m < 120 ? `hace ${m} min` : m < 2880 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`);
const gb = (n) => `${(n / 1024 ** 3).toFixed(1)} GB`;

/** Each check: { group, key, label, state: ok | warn | error | off, detail, fix? } */
export function systemStatus() {
  const s = getSettings();
  const out = [];
  const add = (group, key, label, state, detail, fix = null) => out.push({ group, key, label, state, detail, fix });

  // ---- server
  const upMin = Math.round(process.uptime() / 60);
  add('Servidor', 'uptime', 'CRM en línea', 'ok', `Encendido ${fmtAgo(upMin) === 'ahora' ? 'hace un momento' : fmtAgo(upMin)} · Node ${process.versions.node} · memoria ${Math.round(process.memoryUsage().rss / 1048576)} MB`);
  add('Servidor', 'https', 'Dirección pública con HTTPS', config.publicUrl.startsWith('https://') ? 'ok' : 'error', config.publicUrl,
    'En Entorno pon PUBLIC_URL con https:// (tu dominio). Sin HTTPS no funcionan WhatsApp, notificaciones ni la app instalable.');
  add('Servidor', 'key', 'Llave de cifrado propia', config.encryptionFromEnv ? 'ok' : 'error', config.encryptionFromEnv ? 'ENCRYPTION_KEY está en Entorno' : 'Usando una llave de desarrollo',
    'Agrega ENCRYPTION_KEY en Entorno (64 caracteres hex). Guárdala aparte: sin ella no se pueden leer los documentos.');
  try {
    const st = fs.statfsSync(config.dataDir);
    const free = st.bavail * st.bsize, total = st.blocks * st.bsize;
    add('Servidor', 'disk', 'Espacio en disco', free < 1024 ** 3 ? 'error' : free < 5 * 1024 ** 3 ? 'warn' : 'ok', `${gb(free)} libres de ${gb(total)}`,
      'Borra respaldos viejos o amplía el disco del servidor (Easypanel → servicio → Montajes / recursos).');
  } catch { /* statfs not available */ }
  const dbSize = (() => { try { return fs.statSync(config.dbFile).size; } catch { return 0; } })();
  const ok = db.prepare('PRAGMA quick_check').get();
  add('Servidor', 'db', 'Base de datos', Object.values(ok)[0] === 'ok' ? 'ok' : 'error', `${(dbSize / 1048576).toFixed(1)} MB · ${db.prepare('SELECT COUNT(*) n FROM loans').get().n} préstamos · revisión de integridad: ${Object.values(ok)[0]}`,
    'Restaura el último respaldo desde Ajustes → IA y respaldos.');

  // ---- background jobs
  const hb = heartbeats().alerts;
  const m = ago(hb?.at);
  add('Procesos automáticos', 'scheduler', 'Motor de alertas y automatizaciones', !hb ? (Date.now() - new Date(startedAt).getTime() < 120e3 ? 'warn' : 'error') : m > 5 ? 'error' : hb.error && ago(hb.error.at) < 10 ? 'warn' : 'ok',
    hb ? `Última vuelta ${fmtAgo(m)}${hb.error ? ` · último error ${fmtAgo(ago(hb.error.at))}: ${hb.error.message}` : ''}` : 'Arrancando…', 'Reinicia el servicio (Easypanel → Implementar). Si sigue, revisa los registros (Logs).');
  let last = null; try { last = JSON.parse(s.backup_last || 'null'); } catch { /* none */ }
  const bm = ago(last?.at);
  add('Procesos automáticos', 'backup', 'Respaldo diario', !last ? 'error' : bm > 2 * 1440 ? 'error' : String(last.remote || '').startsWith('error') ? 'warn' : 'ok',
    last ? `Último ${fmtAgo(bm)} · ${(last.size / 1048576).toFixed(1)} MB · copia externa: ${config.backup.s3 ? (String(last.remote || '').startsWith('error') ? 'falló' : 'sí') : 'no configurada'}` : 'Aún no hay respaldos',
    config.backup.s3 ? 'Revisa las llaves BACKUP_S3_* en Entorno.' : 'Configura BACKUP_S3_* en Entorno para tener una copia fuera del servidor.');

  // ---- channels
  const ch = channelsAvailable();
  const msg = (channel) => db.prepare(`SELECT SUM(status IN ('sent','delivered','read')) ok, SUM(status = 'not_sent' OR status = 'failed') bad, MAX(CASE WHEN status IN ('sent','delivered','read') THEN created_at END) last
    FROM messages WHERE channel = ? AND direction = 'out' AND created_at > datetime('now','-1 day')`).get(channel);
  const chan = (key, label, on, channel, fix) => {
    if (!on) return add('Canales', key, label, 'off', 'No configurado', fix);
    const r = msg(channel);
    add('Canales', key, label, r.bad >= 3 && !r.ok ? 'error' : r.bad >= 3 ? 'warn' : 'ok', `24 h: ${r.ok || 0} enviados · ${r.bad || 0} fallidos${r.last ? ` · último ${fmtAgo(ago(r.last))}` : ''}`, fix);
  };
  chan('email', 'Email (SMTP)', ch.email, 'email', 'Agrega SMTP_HOST, SMTP_USER, SMTP_PASS y SMTP_FROM en Entorno.');
  chan('sms', 'SMS (Twilio)', ch.sms, 'sms', 'Agrega TWILIO_SID, TWILIO_TOKEN y TWILIO_FROM en Entorno.');
  const ms = metaStatus();
  chan('whatsapp', 'WhatsApp', ch.whatsapp, 'whatsapp', 'Conecta WhatsApp Cloud (WHATSAPP_CLOUD_TOKEN + WHATSAPP_PHONE_ID) o Twilio WhatsApp. Guía en Ajustes → Asistente WhatsApp → Pruebas.');
  if (ms.whatsappCloud) {
    const inb = db.prepare("SELECT MAX(created_at) at FROM messages WHERE channel = 'whatsapp' AND direction = 'in'").get().at;
    add('Canales', 'wa_webhook', 'WhatsApp: mensajes entrantes', !ms.webhook ? 'error' : inb ? 'ok' : 'warn', !ms.webhook ? 'Falta META_APP_SECRET o META_VERIFY_TOKEN' : inb ? `Último mensaje recibido ${fmtAgo(ago(inb))}` : 'Aún no ha llegado ningún mensaje',
      `En Meta → WhatsApp → Configuración, webhook ${config.publicUrl}/api/webhooks/meta con el campo "messages" suscrito.`);
  }
  add('Canales', 'push', 'Notificaciones en el celular (push)', db.prepare('SELECT COUNT(*) n FROM push_subs').get()?.n ? 'ok' : 'warn',
    `${db.prepare('SELECT COUNT(*) n FROM push_subs').get()?.n || 0} dispositivos suscritos`, 'Cada usuario: Mi perfil → Activar notificaciones (con la app instalada en el celular).');

  // ---- integrations
  add('Integraciones', 'ai', 'Inteligencia artificial', config.ai.enabled ? 'ok' : 'off', config.ai.enabled ? 'Activa' : 'No configurada', 'Agrega ANTHROPIC_API_KEY en Entorno.');
  add('Integraciones', 'voice', 'Llamadas desde el CRM (Twilio Voice)', config.voice ? 'ok' : 'off', config.voice ? `Caller ID ${config.voice.from}` : 'No configurado',
    'Usa las mismas TWILIO_SID / TWILIO_TOKEN; opcional TWILIO_VOICE_FROM con el número que verá el cliente.');
  const cal = db.prepare('SELECT provider, COUNT(*) n, SUM(error IS NOT NULL) bad FROM calendar_links GROUP BY provider').all();
  const calTxt = (p) => { const r = cal.find((x) => x.provider === p); return r ? `${r.n} conectado(s)${r.bad ? ` · ${r.bad} con error` : ''}` : 'Nadie conectado aún'; };
  add('Integraciones', 'google', 'Google Calendar', config.google ? (cal.find((x) => x.provider === 'google' && x.bad) ? 'warn' : 'ok') : 'off', config.google ? calTxt('google') : 'No configurado',
    'Agrega GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en Entorno.');
  add('Integraciones', 'microsoft', 'Outlook / Microsoft 365', config.microsoft ? (cal.find((x) => x.provider === 'microsoft' && x.bad) ? 'warn' : 'ok') : 'off', config.microsoft ? calTxt('microsoft') : 'No configurado',
    'Agrega MS_CLIENT_ID y MS_CLIENT_SECRET en Entorno.');

  // ---- security
  const noMfa = db.prepare("SELECT name FROM users WHERE active = 1 AND role IN ('admin','lo','processor') AND totp_enabled = 0").all().map((u) => u.name);
  add('Seguridad', 'mfa', 'Verificación en 2 pasos', noMfa.length ? 'warn' : 'ok', noMfa.length ? `Sin activar: ${noMfa.join(', ')}` : 'Todo el equipo la tiene activa', 'Cada usuario: Ajustes → Seguridad → Activar verificación en 2 pasos.');
  const idle = Number(s.idle_logout_minutes ?? 60);
  add('Seguridad', 'idle', 'Cierre de sesión por inactividad', idle > 0 ? 'ok' : 'warn', idle > 0 ? `Después de ${idle} min sin uso` : 'Desactivado', 'Ajustes → Seguridad → Políticas de la empresa.');
  const fails = db.prepare("SELECT COUNT(*) n FROM audit_log WHERE action = 'login_failed' AND created_at > datetime('now','-1 day')").get()?.n || 0;
  add('Seguridad', 'logins', 'Intentos de acceso fallidos (24 h)', fails >= 20 ? 'error' : fails >= 5 ? 'warn' : 'ok', `${fails}`, 'Revisa Ajustes → Auditoría. Las cuentas se bloquean 15 min tras 5 intentos.');

  const rank = { error: 0, warn: 1, off: 2, ok: 3 };
  const summary = { ok: out.filter((x) => x.state === 'ok').length, warn: out.filter((x) => x.state === 'warn').length, error: out.filter((x) => x.state === 'error').length, off: out.filter((x) => x.state === 'off').length };
  return { checks: out, summary, worst: out.reduce((w, x) => (rank[x.state] < rank[w] ? x.state : w), 'ok'), health_url: `${config.publicUrl}/api/health`, at: new Date().toISOString() };
}
