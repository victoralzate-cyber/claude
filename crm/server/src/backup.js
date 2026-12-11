// Daily SQLite backups in DATA_DIR/backups (kept BACKUP_KEEP_DAYS days), optionally copied to
// S3-compatible storage (AWS S3, Backblaze B2, Cloudflare R2, Wasabi…) with BACKUP_S3_* variables.
// Uploaded documents are already encrypted at rest in DATA_DIR/files and are not part of this copy.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { db } from './db.js';
import { config } from './config.js';

export const BACKUP_DIR = path.join(config.dataDir, 'backups');
const NAME = /^crm-\d{4}-\d{2}-\d{2}(-\d{6})?\.db$/;

export function listBackups() {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  return fs.readdirSync(BACKUP_DIR).filter((f) => NAME.test(f)).map((f) => {
    const st = fs.statSync(path.join(BACKUP_DIR, f));
    return { name: f, size: st.size, at: st.mtime.toISOString() };
  }).sort((a, b) => b.name.localeCompare(a.name));
}
export const backupPath = (name) => (NAME.test(name || '') && fs.existsSync(path.join(BACKUP_DIR, name)) ? path.join(BACKUP_DIR, name) : null);

function setLast(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
}

export async function runBackup({ manual = false } = {}) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true, mode: 0o700 });
  const now = new Date();
  const name = `crm-${now.toISOString().slice(0, 10)}${manual ? '-' + now.toISOString().slice(11, 19).replace(/:/g, '') : ''}.db`;
  const file = path.join(BACKUP_DIR, name);
  await db.backup(file); // consistent online copy (WAL-safe)
  fs.chmodSync(file, 0o600);
  // retention
  const cutoff = Date.now() - config.backup.keepDays * 864e5;
  for (const b of listBackups()) if (new Date(b.at).getTime() < cutoff) fs.rmSync(path.join(BACKUP_DIR, b.name), { force: true });
  let remote = null;
  if (config.backup.s3) {
    try { await s3Put(config.backup.s3, config.backup.s3.prefix + name, fs.readFileSync(file)); remote = 'ok'; }
    catch (e) { remote = 'error: ' + e.message.slice(0, 200); console.error('backup s3', e.message); }
  }
  setLast('backup_last', JSON.stringify({ name, at: now.toISOString(), size: fs.statSync(file).size, remote }));
  return { name, remote };
}

// ---------- AWS Signature V4 PUT (works with any S3-compatible endpoint, path-style) ----------
const hmac = (k, d) => crypto.createHmac('sha256', k).update(d).digest();
const sha = (d) => crypto.createHash('sha256').update(d).digest('hex');
async function s3Put(s3, key, body) {
  const url = new URL(`${s3.endpoint}/${s3.bucket}/${key.split('/').map(encodeURIComponent).join('/')}`);
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
  const day = amzDate.slice(0, 8);
  const payloadHash = sha(body);
  const headers = { host: url.host, 'x-amz-content-sha256': payloadHash, 'x-amz-date': amzDate };
  const signed = Object.keys(headers).sort();
  const canonical = ['PUT', url.pathname, '', ...signed.map((h) => `${h}:${headers[h]}`), '', signed.join(';'), payloadHash].join('\n');
  const scope = `${day}/${s3.region}/s3/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha(canonical)].join('\n');
  const kSign = hmac(hmac(hmac(hmac('AWS4' + s3.secret, day), s3.region), 's3'), 'aws4_request');
  const sig = crypto.createHmac('sha256', kSign).update(toSign).digest('hex');
  const res = await fetch(url, {
    method: 'PUT', body,
    headers: { ...headers, 'content-type': 'application/octet-stream', authorization: `AWS4-HMAC-SHA256 Credential=${s3.key}/${scope}, SignedHeaders=${signed.join(';')}, Signature=${sig}` },
  });
  if (!res.ok) throw new Error(`S3 ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

export function startBackupScheduler() {
  const tick = () => {
    const today = new Date().toISOString().slice(0, 10);
    if (!listBackups().some((b) => b.name.startsWith(`crm-${today}`))) runBackup().catch((e) => console.error('backup', e));
  };
  setTimeout(tick, 2 * 60e3).unref();
  setInterval(tick, 60 * 60e3).unref();
}
