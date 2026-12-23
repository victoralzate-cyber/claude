/*GUION*/
let GUION = [
  { id:'gancho', t:"El café vietnamita se volvió viral. Lo hicimos con café colombiano.", clave:['vietnamita','viral','colombiano'] },
  { id:'uno', t:"Uno: pon dos cucharadas de leche condensada en el fondo del vaso.", clave:['Uno','condensada','fondo'] },
  { id:'dos', t:"Dos: prepara un café bien concentrado y déjalo caer gota a gota.", clave:['Dos','concentrado','gota'] },
  { id:'tres', t:"Tres: mira cómo quedan las dos capas, una encima de la otra.", clave:['Tres','capas'] },
  { id:'mezcla', t:"Revuelve, agrega hielo y listo: dulce, cremoso y con mucho cuerpo.", clave:['Revuelve','hielo','dulce','cuerpo'] },
  { id:'comparte', t:"Guárdalo y mándaselo a quien ama el café dulce.", clave:['Guárdalo','dulce'] },
  { id:'origen', t:"Y si quieres la guía de café frío en casa, comenta FRÍO.", clave:['FRIO'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der", "dos": "grande", "tres": "medio", "mezcla": "pequena"};
const PAL_CTA = 'FRIO';
// ---------- mesa junto a la ventana, tarde de lluvia ----------
function ventanaLluvia(t) {
  degradado('#c9b79a', '#a8916f', 0, 1380);
  rr(140, 300, 800, 860, 30, M.madera); rr(166, 326, 748, 808, 20, '#8fa3ad');
  X.save(); X.beginPath(); X.rect(166, 326, 748, 808); X.clip(); degradado('#7f96a3', '#b7c4c4', 326, 1134);
  capaMontana(166, 1134, 748, '#6f8576', 60); capaMontana(166, 1134, 748, '#566c5d', 30);
  X.strokeStyle = 'rgba(235,245,250,0.55)'; X.lineWidth = 3; for (let i = 0; i < 60; i++) { const x = 166 + hash(i) * 748, y = 326 + ((hash(i + 7) * 808 + t * 900) % 808); X.beginPath(); X.moveTo(x, y); X.lineTo(x - 10, y + 40); X.stroke(); }
  for (let i = 0; i < 14; i++) { const x = 190 + hash(i + 20) * 700, y = 360 + ((hash(i + 30) * 760 + t * 40 * (0.5 + hash(i))) % 760); circ(x, y, 7, 'rgba(235,245,250,0.6)'); }
  X.restore();
  rr(527, 326, 26, 808, 0, M.madera); rr(166, 718, 748, 26, 0, M.madera);
  rr(100, 1134, 880, 40, 10, M.madera2);
  [[230, 1134], [860, 1134]].forEach(([x, y], i) => { rr(x - 50, y - 110, 100, 110, 18, '#b8643c'); [-0.8, -0.3, 0.2, 0.7].forEach((a, j) => hojaAncha(x, y - 110, a - 1.57 + Math.sin(t + i + j) * 0.05, 90 + j * 6, '#4f7a35')); });
  rr(0, 1380, W, 44, 0, M.madera); rr(0, 1424, W, 520, 0, '#6e4a32');
  for (let x = 0; x < W; x += 170) rr(x, 1424, 6, 520, 0, '#5f3f2a');
}
function capaMontana(x, y, w, c, amp) { X.fillStyle = c; X.beginPath(); X.moveTo(x, y); for (let i = 0; i <= w; i += 8) X.lineTo(x + i, y - 70 - Math.sin(i * 0.02) * amp - Math.sin(i * 0.05) * amp * 0.3); X.lineTo(x + w, y); X.fill(); }
// vaso corto: leche condensada (0-1), café (0-1), mezcla (0-1), hielo (0-1)
function vasoViet(x, y, s, lc, cafe, mz, hielo, t) {
  X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 130, 0.22);
  poli([[-120, -330], [120, -330], [100, 0], [-100, 0]], 'rgba(225,240,245,0.5)');
  const hl = lc * 80, hc = cafe * 190;
  if (mz > 0) { const h = (hl + hc) * (1 - 0.0 * mz); poli([[-100 - 20 * h / 330, -h], [100 + 20 * h / 330, -h], [98, -8], [-98, -8]], mezcla('#f1e4c4', '#9b6a42', Math.min(1, 0.35 + mz))); }
  else {
    if (hl > 0) poli([[-100 - 20 * hl / 330, -hl], [100 + 20 * hl / 330, -hl], [98, -8], [-98, -8]], '#f1e4c4');
    if (hc > 0) { const y0 = -hl, y1 = -hl - hc; poli([[-100 - 20 * -y1 / 330, y1], [100 + 20 * -y1 / 330, y1], [100 + 20 * -y0 / 330, y0], [-100 - 20 * -y0 / 330, y0]], '#2e170b'); }
  }
  if (hielo > 0) [[-50, -230], [40, -190], [-10, -280], [50, -260]].forEach(([a, b], i) => { X.save(); X.globalAlpha = cl(hielo * 4 - i); X.translate(a, b + Math.sin(t * 2 + i) * 3); X.rotate(0.3 + i); rr(-34, -34, 68, 68, 12, 'rgba(235,248,255,0.8)'); rr(-22, -26, 24, 14, 6, '#fff'); X.restore(); });
  trazo([[-80, -300], [-70, -40]], 'rgba(255,255,255,0.5)', 12);
  X.restore();
}
// filtro vietnamita (phin) encima del vaso, goteando
function phin(x, y, s, t, gotea) {
  X.save(); X.translate(x, y); X.scale(s, s);
  rr(-150, -20, 300, 22, 10, '#b9bec6'); rr(-90, -170, 180, 160, 16, '#c9ced6'); rr(-90, -170, 180, 26, 10, '#a9aeb6'); rr(-100, -206, 200, 40, 14, '#b9bec6'); rr(-20, -234, 40, 30, 10, '#a9aeb6');
  trazo([[-70, -140], [-70, -40]], 'rgba(255,255,255,0.5)', 10);
  if (gotea) for (let i = 0; i < 3; i++) { const k = (t * 1.4 + i / 3) % 1; X.fillStyle = '#2e170b'; X.beginPath(); X.ellipse(-20 + i * 20, 10 + k * 150, 7, 11, 0, 0, 7); X.fill(); }
  X.restore();
}
function chorro(x0, y0, x1, y1, t, col = '#4a2414', w = 16) { X.strokeStyle = col; X.lineWidth = w; X.lineCap = 'round'; X.beginPath(); X.moveTo(x0, y0); X.quadraticCurveTo(x0 + (x1 - x0) * 0.2 + Math.sin(t * 9) * 4, (y0 + y1) / 2, x1, y1); X.stroke(); }
function lata(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 100, 0.2); rr(-90, -220, 180, 220, 20, '#e7d6a8'); rr(-90, -220, 180, 30, 12, '#b9bec6'); rr(-90, -20, 180, 20, 8, '#b9bec6'); rr(-90, -170, 180, 110, 0, '#2f5f8a'); txt('LECHE', 0, -132, 30, M.crema, 900); txt('CONDENSADA', 0, -96, 22, M.crema, 900); X.restore(); }
function banderas(x, y, apar) { if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.scale(k, k);
  rr(-250, -70, 200, 140, 14, '#da251d'); X.fillStyle = '#ffde00'; X.beginPath(); for (let i = 0; i < 10; i++) { const a = -1.57 + i * Math.PI / 5, r = i % 2 ? 20 : 48; X.lineTo(-150 + Math.cos(a) * r, Math.sin(a) * r); } X.fill();
  txt('+', 0, 0, 90, M.tinta, 900);
  rr(50, -70, 200, 70, 0, '#fcd116'); rr(50, 0, 200, 35, 0, '#003893'); rr(50, 35, 200, 35, 0, '#ce1126'); X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { ventanaLluvia(t); vasoViet(360, 1400, 1.1, 1, 1, 0, 0, t); campesina(820, 1880, t < cuando(f, 'colombiano', 0.3) ? 'senala' : 'celebra', t, 0.78, -1); },
  uno(f, t) {
    ventanaLluvia(t); const tc = cuando(f, 'condensada', 0.2), lc = ease((t - tc) / 1.0);
    lata(760, 1400, 1.1); vasoViet(380, 1400, 1.1, lc, 0, 0, 0, t);
    if (t > tc && lc < 1) { cuchara(520, 1060, 1, -0.9); chorro(470, 1100, 390, 1400 - 1.1 * 80 * lc, t, '#f1e4c4', 18); }
  },
  dos(f, t) {
    ventanaLluvia(t); const tc = cuando(f, 'concentrado', 0.1), cafe = ease((t - tc) / 2.6);
    vasoViet(540, 1420, 1.25, 1, cafe, 0, 0, t); phin(540, 1420 - 330 * 1.25, 1.1, t, t > tc && cafe < 1);
    campesina(880, 1880, 'mostrando', t, 0.6, -1);
  },
  tres(f, t) { fondoV('#f3e2c2', '#cfa978'); vasoViet(540, 1520, 1.9, 1, 1, 0, 0, t); campesina(900, 1880, 'senala', t, 0.55, -1); },
  mezcla(f, t) {
    ventanaLluvia(t); const tr = cuando(f, 'Revuelve', 0.1), th = cuando(f, 'hielo', 0.2), mz = ease((t - tr) / 1.0);
    vasoViet(440, 1400, 1.2, 1, 1, mz, ease((t - th) / 0.8), t);
    if (t > tr && t < th) { X.save(); X.translate(440 + Math.sin(t * 14) * 40, 1060); X.rotate(0.2 + Math.sin(t * 14) * 0.15); rr(-8, -200, 16, 300, 8, '#b9bec6'); X.restore(); }
    campesina(860, 1880, t > cuando(f, 'dulce', 0.3) ? 'celebra' : 'quieto', t, 0.62, -1);
  },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Café vietnamita', 540, 620, M.verde, 50, (t - cuando(f, 'vietnamita', 0.3)) / 0.35); sello('VIRAL', 780, 800, (t - cuando(f, 'viral', 0.3)) / 0.5, 0.12, M.rojo, 96); banderas(540, 980, (t - cuando(f, 'colombiano', 0.2)) / 0.4); },
  uno(f, t) { pildora('PASO 1', 540, 600, M.rojo, 54, (t - f.a) / 0.35); pildora('2 cucharadas', 540, 740, M.verde, 46, (t - cuando(f, 'Uno', 0.6)) / 0.35); pildora('Leche condensada', 540, 860, M.dorado, 42, (t - cuando(f, 'condensada', 0.4)) / 0.35); },
  dos(f, t) { pildora('PASO 2', 540, 600, M.rojo, 54, (t - f.a) / 0.35); pildora('Café bien concentrado', 540, 740, M.verde, 46, (t - cuando(f, 'concentrado', 0.4)) / 0.35); pildora('Gota a gota', 540, 860, M.dorado, 42, (t - cuando(f, 'gota', 0.3)) / 0.35); },
  tres(f, t) { pildora('PASO 3', 540, 600, M.rojo, 54, (t - f.a) / 0.35); const k = (t - cuando(f, 'capas', 0.2)) / 0.35; pildora('Café', 250, 1080, M.cafe, 46, k); pildora('Leche condensada', 300, 1400, M.dorado, 40, k - 0.6); },
  mezcla(f, t) { pildoras(f, t, [['hielo', 'Con hielo', 540, 600, M.verde], ['dulce', 'Dulce y cremoso', 540, 720, M.dorado], ['cuerpo', 'Mucho cuerpo', 540, 840, M.rojo]], 46); },
  comparte(f, t) { hudComparte(f, t, 'Receta viral', '¿Café vietnamita?', 'Con café colombiano'); pildora('Guárdalo', 430, 1680, M.verde, 46, (t - cuando(f, 'Guárdalo', 0.2)) / 0.35); },
  origen(f, t) { hudOrigen(f, t); }
};
