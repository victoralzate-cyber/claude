// Daily SQLite backups in DATA_DIR/backups (kept BACKUP_KEEP_DAYS days), optionally copied to
// S3-compatible storage (AWS S3, Backblaze B2, Cloudflare R2, Wasabi…) with BACKUP_S3_* variables.
// The copy sent to S3 is encrypted with ENCRYPTION_KEY (AES-256-GCM, file crm-….db.enc; `npm run decrypt-backup` opens it),
// and the uploaded documents (already encrypted in DATA_DIR/files) are copied there too, each one once.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { db } from './db.js';
import { config } from './config.js';
import { encryptBuffer, deleteFile } from './crypto.js';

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
    try {
      await s3Put(config.backup.s3, config.backup.s3.prefix + name + '.enc', encryptBuffer(fs.readFileSync(file)));
      const docs = await syncFiles(config.backup.s3);
      remote = docs.failed ? `ok · ${docs.failed} documento(s) pendientes` : 'ok';
    } catch (e) { remote = 'error: ' + e.message.slice(0, 200); console.error('backup s3', e.message); }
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

/** Copies the encrypted documents not yet in S3 (they stay encrypted: the blob on disk is already AES-256-GCM). */
export async function syncFiles(s3, limit = 2000) {
  const rows = db.prepare(`SELECT storage_key FROM files WHERE storage_key NOT IN (SELECT storage_key FROM backup_files)
    UNION SELECT storage_key FROM files_trash WHERE storage_key NOT IN (SELECT storage_key FROM backup_files) LIMIT ?`).all(limit);
  let sent = 0, failed = 0;
  for (const { storage_key: k } of rows) {
    const f = path.join(config.filesDir, k.slice(0, 2), k);
    if (!/^[0-9a-f]{32}$/.test(k) || !fs.existsSync(f)) continue;
    try { await s3Put(s3, `${s3.prefix}files/${k}`, fs.readFileSync(f)); db.prepare('INSERT OR IGNORE INTO backup_files (storage_key) VALUES (?)').run(k); sent++; }
    catch (e) { failed++; if (failed > 5) break; }
  }
  return { sent, failed };
}

/** Documents in the trash for more than 30 days are erased for good (blob included, unless another row still uses it). */
export function purgeTrash() {
  const old = db.prepare("SELECT id, storage_key FROM files_trash WHERE deleted_at < datetime('now', '-30 days')").all();
  for (const t of old) {
    if (!db.prepare('SELECT 1 FROM files WHERE storage_key = ?').get(t.storage_key)) deleteFile(t.storage_key);
    db.prepare('DELETE FROM files_trash WHERE id = ?').run(t.id);
  }
  return old.length;
}

export function startBackupScheduler() {
  const tick = () => {
    try { purgeTrash(); } catch (e) { console.error('trash', e.message); }
    const today = new Date().toISOString().slice(0, 10);
    if (!listBackups().some((b) => b.name.startsWith(`crm-${today}`))) runBackup().catch((e) => console.error('backup', e));
  };
  setTimeout(tick, 2 * 60e3).unref();
  setInterval(tick, 60 * 60e3).unref();
}
