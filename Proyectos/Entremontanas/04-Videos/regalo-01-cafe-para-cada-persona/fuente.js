/*GUION*/
let GUION = [
  { id:'gancho', t:"¿No sabes qué regalar esta Navidad? Hay un café para cada persona de tu lista.", clave:['Navidad','café','persona'] },
  { id:'dulce', t:"Para la que ama lo dulce: un Castillo Honey, con notas a cacao y almendra.", clave:['dulce','Honey','cacao'] },
  { id:'aventura', t:"Para el que lo prueba todo: un Castillo Natural, frutal y casi a vino.", clave:['prueba','Natural','frutal'] },
  { id:'conocedor', t:"Para el que sabe de café: un Bourbon Rosado, la joya del Huila.", clave:['sabe','Bourbon','Huila'] },
  { id:'diario', t:"Y para el que no arranca sin su tinto: un Blend de Campo para cada mañana.", clave:['tinto','Blend','mañana'] },
  { id:'comparte', t:"Mándaselo a quien siempre te pregunta qué quieres de regalo.", clave:['Mándaselo','regalo'] },
  { id:'origen', t:"Y si quieres la guía para regalar café esta Navidad, comenta REGALO.", clave:['REGALO'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der", "dulce": "grande", "aventura": "medio", "conocedor": "pequena", "diario": "asoma-izq"};
const PAL_CTA = 'REGALO';
// ---------- sala de Navidad: árbol, luces, ventana de noche y regalos ----------
function salaNavidad(t) {
  degradado('#e9d3ad', '#d8b98a', 0, 1380);
  rr(600, 330, 380, 520, 24, M.madera); rr(622, 352, 336, 476, 14, '#1f2a44');
  X.save(); X.beginPath(); X.rect(622, 352, 336, 476); X.clip(); for (let i = 0; i < 24; i++) circ(630 + hash(i) * 320, 360 + hash(i + 4) * 300, 2 + hash(i + 8) * 2, `rgba(255,245,220,${0.4 + 0.5 * Math.abs(Math.sin(t * 2 + i))})`); circ(880, 430, 34, '#f4ecd0'); capaMontana(622, 828, 336, '#2c3a30', 40); X.restore();
  rr(780, 352, 14, 476, 0, M.madera); rr(622, 580, 336, 14, 0, M.madera);
  X.strokeStyle = '#2f4422'; X.lineWidth = 4; X.beginPath(); X.moveTo(0, 230); for (let x = 0; x <= W; x += 20) X.lineTo(x, 230 + Math.sin(x * 0.012) * 40 + 40); X.stroke();
  for (let i = 0; i < 16; i++) { const x = 30 + i * 68, y = 274 + Math.sin(x * 0.012) * 40; circ(x, y + 12, 13, ['#f6c453', '#c8372b', '#7fb069', '#f4ecd0'][i % 4]); X.globalAlpha = 0.35 + 0.35 * Math.abs(Math.sin(t * 3 + i)); circ(x, y + 12, 26, ['#f6c453', '#c8372b', '#7fb069', '#f4ecd0'][i % 4]); X.globalAlpha = 1; }
  arbol(280, 1380, t);
  rr(0, 1380, W, 44, 0, M.madera); rr(0, 1424, W, 520, 0, '#8a5f3e'); for (let x = 0; x < W; x += 160) rr(x, 1424, 6, 520, 0, '#7a5236');
  regaloCaja(170, 1400, 0.6, '#c8372b', 0, t); regaloCaja(390, 1410, 0.5, M.verde, 0, t);
}
function capaMontana(x, y, w, c, amp) { X.fillStyle = c; X.beginPath(); X.moveTo(x, y); for (let i = 0; i <= w; i += 8) X.lineTo(x + i, y - 70 - Math.sin(i * 0.02) * amp - Math.sin(i * 0.05) * amp * 0.3); X.lineTo(x + w, y); X.fill(); }
function arbol(x, y, t) {
  rr(x - 22, y - 120, 44, 120, 8, M.madera2);
  [[y - 100, 230], [y - 300, 185], [y - 480, 140], [y - 640, 95]].forEach(([b, w], i) => poli([[x - w, b], [x + w, b], [x, b - 260]], i % 2 ? '#3f6b35' : '#2f5a2a'));
  for (let i = 0; i < 14; i++) { const k = hash(i + 2), yy = y - 160 - k * 620, ww = 200 * (1 - k * 0.85); circ(x + (hash(i + 7) * 2 - 1) * ww * 0.7, yy, 14, ['#f6c453', '#c8372b', '#f4ecd0', M.dorado][i % 4]); }
  X.save(); X.translate(x, y - 900); X.rotate(Math.sin(t) * 0.05); X.fillStyle = '#f6c453'; X.beginPath(); for (let i = 0; i < 10; i++) { const a = -1.57 + i * Math.PI / 5, r = i % 2 ? 22 : 52; X.lineTo(Math.cos(a) * r, Math.sin(a) * r); } X.fill(); X.restore();
}
// caja de regalo: abre 0-1 levanta la tapa
function regaloCaja(x, y, s, col, abre = 0, t = 0) {
  X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 170, 0.22);
  rr(-150, -230, 300, 230, 14, col); rr(-24, -230, 48, 230, 4, M.dorado);
  X.save(); X.translate(ease(abre) * 300, -230 - ease(abre) * 140); X.rotate(ease(abre) * 0.7);
  rr(-166, -60, 332, 64, 14, mezcla(col, '#000000', 0.12)); rr(-24, -60, 48, 64, 4, M.dorado);
  elip(-46, -84, 50, 30, M.dorado, -0.5); elip(46, -84, 50, 30, M.dorado, 0.5); circ(0, -72, 20, '#9a7f34'); X.restore();
  X.restore();
}
function escRegalo(f, t, i, col, pose) {
  salaNavidad(t); oscurecer(0.25);
  const ta = cuando(f, BOLSAS[i][1].split(' ')[1] || BOLSAS[i][1], 0.3) - 0.5, ab = (t - ta) / 0.6, sube = ease((t - ta - 0.3) / 0.7);
  if (t > ta + 0.3) { X.save(); X.globalAlpha = cl((t - ta - 0.3) / 0.3); for (let k = 0; k < 10; k++) { const a = k * 0.63 + t, r = 200 + Math.sin(t * 3 + k) * 30; circ(540 + Math.cos(a) * r, 1080 + Math.sin(a) * r * 0.6, 8, M.dorado); } X.restore(); }
  bolsa(520, 1380 - sube * 250, BOLSAS[i][0], 1.3, BOLSAS[i][1]);
  regaloCaja(520, 1480, 1.05, col, ab, t);
  campesina(900, 1880, t > ta + 0.6 ? pose : 'quieto', t, 0.6, -1);
}
/*ESC*/
const ESC = {
  gancho(f, t) { salaNavidad(t); regaloCaja(690, 1420, 0.8, M.dorado, 0, t); campesina(860, 1880, t < cuando(f, 'Navidad', 0.3) ? 'sorpresa' : 'senala', t, 0.7, -1); },
  dulce(f, t) { escRegalo(f, t, 2, M.rojo, 'celebra'); },
  aventura(f, t) { escRegalo(f, t, 3, M.verde, 'sorpresa'); },
  conocedor(f, t) { escRegalo(f, t, 1, '#263323', 'mostrando'); },
  diario(f, t) { escRegalo(f, t, 0, M.rojo, 'sorbo'); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Regalos de Navidad', 540, 620, M.rojo, 50, (t - cuando(f, 'Navidad', 0.3)) / 0.35); pildora('Un café para cada persona', 540, 740, M.verde, 44, (t - cuando(f, 'persona', 0.3)) / 0.35); },
  dulce(f, t) { pildora('Ama lo dulce', 540, 620, M.verde, 50, (t - f.a) / 0.35); pildora('Cacao · Almendra', 540, 740, M.dorado, 44, (t - cuando(f, 'cacao', 0.4)) / 0.35); },
  aventura(f, t) { pildora('Lo prueba todo', 540, 620, M.verde, 50, (t - f.a) / 0.35); pildora('Frutal · Casi a vino', 540, 740, M.rojo, 44, (t - cuando(f, 'frutal', 0.4)) / 0.35); },
  conocedor(f, t) { pildora('Sabe de café', 540, 620, M.verde, 50, (t - f.a) / 0.35); pildora('La joya del Huila', 540, 740, M.dorado, 44, (t - cuando(f, 'Huila', 0.4)) / 0.35); },
  diario(f, t) { pildora('Su tinto diario', 540, 620, M.verde, 50, (t - f.a) / 0.35); pildora('Para cada mañana', 540, 740, M.dorado, 44, (t - cuando(f, 'mañana', 0.4)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Lista de Navidad', '¿Qué quieres de regalo?', 'Café de origen'); },
  origen(f, t) { hudOrigen(f, t); }
};
