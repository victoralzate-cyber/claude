// Opens an encrypted backup downloaded from S3: npm run decrypt-backup -- crm-2026-01-01.db.enc [salida.db]
// Needs the same ENCRYPTION_KEY the CRM uses (in the environment, never typed in a chat).
import fs from 'node:fs';
import { decryptBuffer } from '../crypto.js';

const [src, out = String(src || '').replace(/\.enc$/, '')] = process.argv.slice(2);
if (!src || !fs.existsSync(src) || out === src) { console.error('Uso: npm run decrypt-backup -- archivo.db.enc [salida.db]'); process.exit(1); }
try { fs.writeFileSync(out, decryptBuffer(fs.readFileSync(src)), { mode: 0o600 }); console.log(`Listo: ${out}`); }
catch { console.error('No se pudo descifrar: revisa que ENCRYPTION_KEY sea la misma del CRM.'); process.exit(1); }
