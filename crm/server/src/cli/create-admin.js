// Usage: npm run create-admin -- --email you@domain.com --name "Tony Valdes" [--password ...]
import readline from 'node:readline/promises';
import { db } from '../db.js';
import { hashPassword, passwordProblem } from '../auth.js';

const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => {
  const [k, ...v] = s.trim().split(' '); return [k, v.join(' ').replace(/^"|"$/g, '')];
}));
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const email = args.email || (await rl.question('Email: '));
const name = args.name || (await rl.question('Nombre: '));
const password = args.password || (await rl.question('Contraseña (mín. 10, letras y números): '));
rl.close();
const prob = passwordProblem(password);
if (prob) { console.error(prob); process.exit(1); }
const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
if (existing) {
  db.prepare("UPDATE users SET password_hash = ?, role = 'admin', active = 1, failed_logins = 0, locked_until = NULL WHERE id = ?").run(hashPassword(password), existing.id);
  console.log(`Usuario ${email} actualizado como administrador.`);
} else {
  db.prepare("INSERT INTO users (email, name, role, password_hash) VALUES (?, ?, 'admin', ?)").run(email, name, hashPassword(password));
  console.log(`Administrador ${email} creado.`);
}
