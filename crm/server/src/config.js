import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadDotEnv() {
  const file = path.join(root, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
loadDotEnv();

const env = process.env;
const dataDir = path.resolve(env.DATA_DIR || path.join(root, 'data'));
fs.mkdirSync(path.join(dataDir, 'files'), { recursive: true });

/** Master key for encrypting files and secrets at rest (32 bytes, hex or base64). */
function masterKey() {
  const raw = env.ENCRYPTION_KEY;
  if (raw) {
    const buf = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
    if (buf.length !== 32) throw new Error('ENCRYPTION_KEY must be 32 bytes (64 hex chars).');
    return buf;
  }
  if (env.NODE_ENV === 'production') throw new Error('ENCRYPTION_KEY is required in production.');
  const keyFile = path.join(dataDir, '.dev-key');
  if (!fs.existsSync(keyFile)) fs.writeFileSync(keyFile, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
  return Buffer.from(fs.readFileSync(keyFile, 'utf8').trim(), 'hex');
}

export const config = {
  root,
  dataDir,
  dbFile: path.join(dataDir, 'crm.db'),
  filesDir: path.join(dataDir, 'files'),
  port: Number(env.PORT || 3000),
  // How many reverse proxies sit in front (Easypanel / Caddy = 1; behind Cloudflare too = 2). 'true' trusts any X-Forwarded-For.
  // Outside uptime check (Healthchecks.io, Better Stack, Cronitor…): the server pings it every 5 minutes.
  monitorPingUrl: /^https:\/\/[^\s]+$/.test(env.MONITOR_PING_URL || '') ? env.MONITOR_PING_URL : null,
  trustProxy: env.TRUST_PROXY === 'true' ? true : Math.max(0, Number(env.TRUST_PROXY ?? 1) || 0),
  host: env.HOST || '0.0.0.0',
  production: env.NODE_ENV === 'production',
  publicUrl: (env.PUBLIC_URL || 'http://localhost:3000').replace(/\/$/, ''),
  key: masterKey(),
  sessionDays: Number(env.SESSION_DAYS || 7),
  maxUploadMb: Number(env.MAX_UPLOAD_MB || 25),
  smtp: env.SMTP_HOST ? {
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT || 587),
    secure: env.SMTP_SECURE === 'true',
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    from: env.SMTP_FROM || env.SMTP_USER,
  } : null,
  twilio: env.TWILIO_SID ? { sid: env.TWILIO_SID, token: env.TWILIO_TOKEN, from: env.TWILIO_FROM, whatsappFrom: env.TWILIO_WHATSAPP_FROM || null } : null,
  meta: {
    appSecret: env.META_APP_SECRET || null,
    verifyToken: env.META_VERIFY_TOKEN || null,
    pageToken: env.META_PAGE_TOKEN || null,
    pageId: env.META_PAGE_ID || null,
    igId: env.META_IG_ID || null,
    graph: env.META_GRAPH_BASE || `https://graph.facebook.com/${env.META_GRAPH_VERSION || 'v21.0'}`,
    waToken: env.WHATSAPP_CLOUD_TOKEN || null,
    waPhoneId: env.WHATSAPP_PHONE_ID || null,
  },
  voice: env.TWILIO_SID && env.TWILIO_TOKEN && (env.TWILIO_VOICE_FROM || env.TWILIO_FROM) ? { from: env.TWILIO_VOICE_FROM || env.TWILIO_FROM } : null,
  google: env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? { id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET } : null,
  microsoft: env.MS_CLIENT_ID && env.MS_CLIENT_SECRET ? { id: env.MS_CLIENT_ID, secret: env.MS_CLIENT_SECRET, tenant: env.MS_TENANT || 'common' } : null,
  encryptionFromEnv: !!env.ENCRYPTION_KEY,
  ai: { enabled: !!env.ANTHROPIC_API_KEY, model: env.AI_MODEL || 'claude-opus-5-5' },
  webHost: (env.WEB_HOST || '').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''),
  backup: {
    keepDays: Number(env.BACKUP_KEEP_DAYS || 14),
    s3: env.BACKUP_S3_BUCKET && env.BACKUP_S3_KEY && env.BACKUP_S3_SECRET ? {
      endpoint: (env.BACKUP_S3_ENDPOINT || `https://s3.${env.BACKUP_S3_REGION || 'us-east-1'}.amazonaws.com`).replace(/\/$/, ''),
      region: env.BACKUP_S3_REGION || 'us-east-1', bucket: env.BACKUP_S3_BUCKET, key: env.BACKUP_S3_KEY, secret: env.BACKUP_S3_SECRET, prefix: env.BACKUP_S3_PREFIX || 'tvl-crm/',
    } : null,
  },
  webDist: path.resolve(root, '..', 'web', 'dist'),
};
