/*GUION*/
let GUION = [
  { id:'gancho', t:"¿Cada cuánto se te acaba el café? Siempre justo un lunes por la mañana.", clave:['acaba','lunes','mañana'] },
  { id:'tienda', t:"Corres a la tienda y compras el que haya, sin saber cuándo se tostó.", clave:['tienda','haya','tostó'] },
  { id:'llega', t:"Con el Club Entremontañas, tu café llega a tu casa cada mes, recién tostado.", clave:['Club','casa','mes','tostado'] },
  { id:'planes', t:"Eliges tu plan: una bolsa, dos bolsas, o un café distinto cada mes.", clave:['plan','una','dos','distinto'] },
  { id:'socio', t:"Pagas precio de socio, y pausas o cancelas cuando quieras.", clave:['socio','pausas','cancelas'] },
  { id:'comparte', t:"Mándaselo a quien siempre se queda sin café.", clave:['siempre','sin'] },
  { id:'origen', t:"Y si quieres unirte al Club, comenta CLUB.", clave:['CLUB'] }
];
/*ELEM*/
const PAL_CTA = 'CLUB';
const PLANOS = { gancho: 'asoma-der', tienda: 'grande', llega: 'medio', planes: 'pequena', socio: 'asoma-izq' };
// ---------- apartamento en la ciudad, lunes al amanecer ----------
function apartamento(t) {
  degradado('#f2e6cf', '#e6d3b0', 0, 1300);
  rr(560, 180, 420, 520, 20, M.madera); X.save(); X.beginPath(); X.rect(580, 200, 380, 480); X.clip();
  degradado('#f6b97a', '#f8e2b8', 200, 680); circ(800, 560, 70, '#fbe08a');
  for (let i = 0; i < 6; i++) { const h = 160 + hash(i + 3) * 220; rr(580 + i * 66, 680 - h, 58, h, 4, ['#8a7f86', '#a3909a', '#7a6f78'][i % 3]); for (let j = 0; j < h / 40 - 1; j++) rr(592 + i * 66, 700 - h + j * 40, 12, 14, 2, j % 3 ? '#f6d9a4' : '#5f5660'); }
  X.restore(); rr(766, 200, 8, 480, 0, M.madera); rr(580, 436, 380, 8, 0, M.madera);
  reloj(260, 330, t);
  rr(60, 560, 400, 16, 6, M.madera2); [0, 1, 2].forEach(i => { rr(90 + i * 120, 470, 80, 90, 12, ['#f4efe4', '#d9c7a8', '#f4efe4'][i]); });
  rr(0, 1100, W, 40, 8, '#d9d2c4'); rr(0, 1140, W, 800, 0, '#c9a77f'); for (let x = 40; x < W; x += 260) { rr(x, 1180, 220, 360, 14, '#b88f66'); circ(x + 110, 1220, 10, M.madera); }
  rr(0, 1540, W, 400, 0, '#8f6b4c');
}
function reloj(x, y, t) { circ(x, y, 92, M.madera); circ(x, y, 80, '#fbf8f1'); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; rr(x + Math.cos(a) * 64 - 4, y + Math.sin(a) * 64 - 4, 8, 8, 4, M.tinta); } trazo([[x, y], [x, y - 56]], M.tinta, 8); trazo([[x, y], [x, y + 46]], M.tinta, 6); circ(x, y, 8, M.rojo); }
function bolsaVacia(x, y, s, sac = 0) { X.save(); X.translate(x, y); X.rotate(Math.sin(sac * 20) * 0.08 * sac); X.scale(s, s); sombraSuelo(0, 0, 90, 0.22); X.fillStyle = BOLSAS[0][0]; X.beginPath(); X.moveTo(-80, 0); X.lineTo(80, 0); X.lineTo(70, -120); X.quadraticCurveTo(40, -150, 60, -190); X.lineTo(-60, -190); X.quadraticCurveTo(-30, -150, -70, -120); X.closePath(); X.fill(); trazo([[-40, -120], [-10, -100], [20, -130]], 'rgba(0,0,0,0.25)', 5); rr(-46, -90, 92, 60, 8, M.crema); txt('vacía', 0, -52, 26, M.rojo, 900); X.restore(); }
function cajaClub(x, y, s, apar, abre = 0) {
  if (apar <= 0) return; const k = back(cl(apar)); X.save(); X.translate(x, y); X.scale(s * k, s * k); sombraSuelo(0, 0, 230, 0.25);
  rr(-220, -260, 440, 260, 14, '#c9a06a'); rr(-220, -260, 440, 26, 8, '#b48a55'); trazo([[0, -260], [0, 0]], '#a87c48', 6);
  if (abre > 0) { X.save(); X.translate(-220, -260); X.rotate(-1.9 * abre); rr(0, -12, 220, 24, 8, '#b48a55'); X.restore(); X.save(); X.translate(220, -260); X.rotate(1.9 * abre); rr(-220, -12, 220, 24, 8, '#b48a55'); X.restore(); }
  circ(0, -140, 70, M.crema); circ(0, -140, 60, M.verde); txt('CLUB', 0, -128, 34, M.crema, 900); txt('Entremontañas', 0, -36, 28, '#6a4a2a', 800);
  X.restore();
}
function estante(t, n) { rr(140, 1100, 800, 20, 6, M.madera2); for (let i = 0; i < n; i++) bolsaGris(220 + i * 150, 1100, 0.6); }
function bolsaGris(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); poli([[-80, 0], [80, 0], [70, -260], [-70, -260]], '#9a9a9a'); rr(-70, -280, 140, 26, 8, '#888'); rr(-56, -190, 112, 90, 10, '#d8d8d8'); txt('CAFÉ', 0, -138, 34, '#555', 900); X.restore(); }
function tarjetaPlan(x, y, titulo, n, explora, apar) { if (apar <= 0) return; const k = back(cl(apar)); X.save(); X.translate(x, y); X.scale(k, k); rr(-150, -260, 300, 440, 28, M.crema); if (explora) { for (let i = 0; i < 4; i++) bolsa(-84 + i * 56, 20, BOLSAS[i][0], 0.36, ''); } else for (let i = 0; i < n; i++) bolsa((i - (n - 1) / 2) * 110, 20, BOLSAS[i ? 3 : 2][0], 0.5, ''); txt(titulo, 0, 110, 36, M.tinta, 900); X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { apartamento(t); bolsaVacia(400, 1100, 1.1, cl((t - cuando(f, 'acaba', 0)) / 1.2)); taza(620, 1090, 0.6, '#f4efe4', 0, t); campesina(860, 1880, t > cuando(f, 'lunes', 0.1) ? 'triste' : 'sorpresa', t, 0.6, -1); },
  tienda(f, t) { degradado('#e9eef0', '#cfd8dc', 0, 1940); rr(100, 300, 880, 24, 6, '#b0b8bc'); rr(100, 700, 880, 24, 6, '#b0b8bc'); for (let i = 0; i < 5; i++) { bolsaGris(200 + i * 170, 300, 0.55); bolsaGris(200 + i * 170, 700, 0.55); } estante(t, 5); rr(0, 1500, W, 440, 0, '#b9c2c6'); campesina(860, 1880, t > cuando(f, 'tostó', 0.1) ? 'sorpresa' : 'quieto', t, 0.6, -1); },
  llega(f, t) { apartamento(t); cajaClub(470, 1260, 1, (t - cuando(f, 'Club', 0)) / 0.5, ease((t - cuando(f, 'tostado', 0)) / 0.6)); if (t > cuando(f, 'tostado', 0.3)) { bolsa(470, 1060 - 60 * ease((t - cuando(f, 'tostado', 0.3)) / 0.5), BOLSAS[2][0], 0.9, BOLSAS[2][1]); humo(470, 820, t, 3, 120, 'rgba(255,255,255,0.7)', 0.8); } campesina(860, 1880, 'celebra', t, 0.6, -1); },
  planes(f, t) { fondoV('#f3e2c2', '#cfa978'); tarjetaPlan(220, 900, 'Mensual', 1, false, (t - cuando(f, 'una', 0)) / 0.4); tarjetaPlan(540, 900, 'Casa', 2, false, (t - cuando(f, 'dos', 0)) / 0.4); tarjetaPlan(860, 900, 'Explorador', 4, true, (t - cuando(f, 'distinto', 0)) / 0.4); campesina(540, 1880, 'senala', t, 0.6, 1); },
  socio(f, t) { apartamento(t); cajaClub(700, 1300, 0.85, 1, 1); bolsa(700, 1130, BOLSAS[1][0], 0.8, BOLSAS[1][1]); taza(940, 1090, 0.55, '#2a140a', 1, t); campesina(220, 1880, 'mostrando', t, 0.6, 1); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('¿Se te acabó el café?', 540, 620, M.rojo, 52, (t - cuando(f, 'acaba', 0.3)) / 0.35); sello('LUNES 6 A. M.', 540, 760, (t - cuando(f, 'lunes', 0.1)) / 0.5, -0.08, M.rojo, 80); },
  tienda(f, t) { pildora('El que haya', 540, 1000, M.cafe, 50, (t - cuando(f, 'haya', 0.1)) / 0.35); pildora('¿Cuándo se tostó?', 540, 1240, M.rojo, 52, (t - cuando(f, 'tostó', 0.1)) / 0.35); },
  llega(f, t) { pildora('Club Entremontañas', 540, 560, M.verde, 54, (t - cuando(f, 'Club', 0.2)) / 0.35); pildoras(f, t, [['mes', 'Cada mes', 300, 680, M.dorado], ['tostado', 'Recién tostado', 760, 680, M.rojo]], 42); },
  planes(f, t) { pildora('Elige tu plan', 540, 500, M.verde, 54, (t - cuando(f, 'plan', 0.1)) / 0.35); },
  socio(f, t) { pildoras(f, t, [['socio', 'Precio de socio', 600, 520, M.verde], ['pausas', 'Pausa cuando quieras', 600, 640, M.dorado], ['cancelas', 'Cancela sin multas', 600, 760, M.rojo]], 44); },
  comparte(f, t) { hudComparte(f, t, 'Club Entremontañas', 'Se me acabó el café 😩', 'Únete al Club'); },
  origen(f, t) { hudOrigen(f, t); }
};
