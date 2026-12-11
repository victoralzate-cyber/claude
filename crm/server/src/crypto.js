import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

// AES-256-GCM. Stored format: [12-byte IV][16-byte tag][ciphertext]
export function encryptBuffer(buf) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', config.key, iv);
  const enc = Buffer.concat([c.update(buf), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]);
}
export function decryptBuffer(buf) {
  const iv = buf.subarray(0, 12), tag = buf.subarray(12, 28), data = buf.subarray(28);
  const d = crypto.createDecipheriv('aes-256-gcm', config.key, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]);
}
export const encryptText = (s) => (s == null || s === '' ? null : encryptBuffer(Buffer.from(String(s))).toString('base64'));
export const decryptText = (s) => (s ? decryptBuffer(Buffer.from(s, 'base64')).toString() : null);

export function storeFile(buf) {
  const key = crypto.randomBytes(16).toString('hex');
  const dir = path.join(config.filesDir, key.slice(0, 2));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, key), encryptBuffer(buf), { mode: 0o600 });
  return key;
}
export function readFile(key) {
  if (!/^[0-9a-f]{32}$/.test(key)) throw new Error('bad key');
  return decryptBuffer(fs.readFileSync(path.join(config.filesDir, key.slice(0, 2), key)));
}
export function deleteFile(key) {
  if (!/^[0-9a-f]{32}$/.test(key)) return;
  fs.rmSync(path.join(config.filesDir, key.slice(0, 2), key), { force: true });
}

export const token = (bytes = 24) => crypto.randomBytes(bytes).toString('base64url');
export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

// ---- TOTP (RFC 6238) for two-factor authentication ----
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32Encode(buf) {
  let bits = 0, value = 0, out = '';
  for (const b of buf) {
    value = (value << 8) | b; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
function base32Decode(s) {
  let bits = 0, value = 0; const out = [];
  for (const ch of s.replace(/=+$/, '').toUpperCase()) {
    const i = B32.indexOf(ch); if (i < 0) continue;
    value = (value << 5) | i; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}
function hotp(secret, counter) {
  const buf = Buffer.alloc(8); buf.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', base32Decode(secret)).update(buf).digest();
  const o = h[h.length - 1] & 15;
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 1e6)).padStart(6, '0');
}
export const newTotpSecret = () => base32Encode(crypto.randomBytes(20));
export function verifyTotp(secret, code) {
  const c = String(code || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(c)) return false;
  const step = Math.floor(Date.now() / 30000);
  return [-1, 0, 1].some((w) => crypto.timingSafeEqual(Buffer.from(hotp(secret, step + w)), Buffer.from(c)));
}
export { hotp as _hotp };

/** Short signed reference "<id>.<mac>" for public links (unsubscribe, Realtor attribution…). `kind` keeps purposes apart. */
export function signRef(kind, id, len = 16) {
  return `${id}.${crypto.createHmac('sha256', config.key).update(`${kind}:${id}`).digest('base64url').slice(0, len)}`;
}
export function checkRef(kind, ref, len = 16) {
  const m = new RegExp(`^(\\d{1,9})\\.([\\w-]{${len}})$`).exec(String(ref || ''));
  if (!m) return null;
  const want = signRef(kind, Number(m[1]), len).split('.')[1];
  return crypto.timingSafeEqual(Buffer.from(want), Buffer.from(m[2])) ? Number(m[1]) : null;
}
