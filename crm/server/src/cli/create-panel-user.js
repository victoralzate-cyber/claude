// Creates or resets a user of the website panel (/web/panel). Usage: npm run create-panel-user
import readline from 'node:readline/promises';
import { db } from '../db.js';
import { hashPassword, passwordProblem } from '../auth.js';

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const username = (await rl.question('Usuario del panel (sin espacios): ')).trim();
const name = (await rl.question('Nombre: ')).trim() || 'Administrador';
const password = await rl.question('Contraseña (mín. 10, letras y números): ');
rl.close();
if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) { console.error('Usuario: de 3 a 40 letras, números, punto, guion o guion bajo.'); process.exit(1); }
const prob = passwordProblem(password); if (prob) { console.error(prob); process.exit(1); }
const ex = db.prepare('SELECT id FROM panel_users WHERE username = ?').get(username);
if (ex) db.prepare('UPDATE panel_users SET password_hash = ?, owner = 1, active = 1, failed_logins = 0, locked_until = NULL WHERE id = ?').run(hashPassword(password), ex.id);
else db.prepare('INSERT INTO panel_users (username, name, password_hash, owner) VALUES (?,?,?,1)').run(username, name, hashPassword(password));
console.log(`Usuario del panel “${username}” listo. Entra en /web/panel`);
