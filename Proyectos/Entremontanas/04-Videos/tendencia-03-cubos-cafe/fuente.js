/*GUION*/
let GUION = [
  { id:'gancho', t:"¿Tu café helado se aguó? Con este truco, nunca más.", clave:['aguó','truco','nunca'] },
  { id:'uno', t:"Uno: prepara un café bien fuerte y déjalo enfriar.", clave:['Uno','fuerte','enfriar'] },
  { id:'dos', t:"Dos: llena una cubeta de hielo y congélala toda la noche.", clave:['Dos','cubeta','noche'] },
  { id:'tres', t:"Tres: pon los cubos en un vaso y sírveles leche fría encima.", clave:['Tres','cubos','leche'] },
  { id:'derrite', t:"Mientras se derriten, tu café queda más intenso, no más aguado.", clave:['derriten','intenso','aguado'] },
  { id:'comparte', t:"Guárdalo y mándaselo a quien siempre se le agua el café.", clave:['Guárdalo','agua'] },
  { id:'origen', t:"Y si quieres más recetas de café frío, comenta FRÍO.", clave:['FRIO'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der", "uno": "grande", "derrite": "medio"};
const PAL_CTA = 'FRIO';
// ---------- patio al mediodía: hamaca, materas y mesa de madera ----------
function patio(t, noche = 0) {
  degradado(mezcla('#9fd3ea', '#2b3557', noche), mezcla('#f9e9bf', '#55507a', noche), 0, 1380);
  if (noche < 0.5) sol(860, 250, 70, t);
  capaMontana(0, 1000, W, mezcla('#8fb27a', '#3f4f45', noche), 50); capaMontana(0, 1060, W, mezcla('#5f8a47', '#2c3a30', noche), 35);
  rr(0, 1020, W, 360, 0, mezcla('#f3e2c2', '#6d6680', noche));                          // muro encalado
  for (let x = 0; x < W; x += 180) rr(x + 20, 1050, 140, 220, 70, mezcla('#e8d1a8', '#5d5672', noche));   // arcos
  rr(60, 700, 22, 680, 6, M.madera2); rr(998, 700, 22, 680, 6, M.madera2);               // postes
  X.strokeStyle = mezcla('#c0453a', '#6a3a40', noche); X.lineWidth = 18; X.beginPath(); X.moveTo(80, 760); X.quadraticCurveTo(540, 1110 + Math.sin(t * 1.4) * 14, 1000, 760); X.stroke();   // hamaca
  X.strokeStyle = mezcla('#e7b546', '#6d5f45', noche); X.lineWidth = 7; X.beginPath(); X.moveTo(80, 790); X.quadraticCurveTo(540, 1140 + Math.sin(t * 1.4) * 14, 1000, 790); X.stroke();
  [[150, 1380], [930, 1380]].forEach(([x, y], i) => { poli([[x - 60, y - 120], [x + 60, y - 120], [x + 44, y], [x - 44, y]], '#b8643c'); [-1, -0.5, 0, 0.5, 1].forEach((a, j) => hojaAncha(x, y - 120, a - 1.57 + Math.sin(t + i + j) * 0.05, 110 + j * 8, mezcla('#4f7a35', '#2f4632', noche))); });
  rr(0, 1380, W, 44, 0, M.madera); rr(0, 1424, W, 520, 0, mezcla('#d9b98a', '#5a5068', noche));
  for (let y = 1424; y < H; y += 90) for (let x = ((y / 90) % 2) * 60; x < W; x += 120) rr(x + 4, y + 4, 112, 82, 10, mezcla('#cfab78', '#524862', noche));
}
function capaMontana(x, y, w, c, amp) { X.fillStyle = c; X.beginPath(); X.moveTo(x, y); for (let i = 0; i <= w; i += 8) X.lineTo(x + i, y - 70 - Math.sin(i * 0.02) * amp - Math.sin(i * 0.05) * amp * 0.3); X.lineTo(x + w, y); X.fill(); }
function luna(x, y, apar) { if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.scale(k, k); circ(0, 0, 70, '#f4ecd0'); circ(30, -18, 62, '#2b3557'); X.restore(); for (let i = 0; i < 14; i++) circ(80 + hash(i) * 920, 90 + hash(i + 9) * 520, 3 + hash(i + 2) * 3, `rgba(255,250,230,${cl(apar) * (0.5 + 0.5 * Math.sin(i + apar * 8))})`); }
// cubeta de hielo 2x6: lleno 0-1, hielo 0-1 (escarcha)
function cubeta(x, y, s, lleno, hielo = 0) {
  X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 10, 300, 0.2);
  rr(-300, -150, 600, 160, 30, 'rgba(210,235,245,0.9)'); rr(-290, -140, 580, 140, 24, 'rgba(160,205,225,0.6)');
  const col = mezcla('#4a2414', '#6d4b3a', hielo);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) {
    const cx = -265 + c * 90, cy = -128 + r * 66, k = cl(lleno * 12 - (r * 6 + c));
    rr(cx, cy, 80, 56, 12, 'rgba(235,248,255,0.85)');
    if (k > 0) { rr(cx + 6, cy + 6 + (1 - k) * 44, 68, 44 * k, 9, col); if (hielo > 0) { X.globalAlpha = hielo; rr(cx + 12, cy + 12, 22, 10, 5, 'rgba(255,255,255,0.8)'); circ(cx + 58, cy + 40, 4, 'rgba(255,255,255,0.8)'); X.globalAlpha = 1; } }
  }
  X.restore();
}
// cubo de café congelado (tam 1 = entero, 0 = derretido)
function cubo(x, y, s, tam, rot = 0, col = '#6d4b3a') { if (tam <= 0.02) return; X.save(); X.translate(x, y); X.rotate(rot); X.scale(s * (0.4 + 0.6 * tam), s * (0.4 + 0.6 * tam)); rr(-42, -42, 84, 84, 16, col); rr(-30, -32, 34, 16, 7, 'rgba(255,255,255,0.45)'); rr(-42, 20, 84, 22, 10, 'rgba(0,0,0,0.12)'); X.restore(); }
// vaso alto: cubos [[x,y,rot]], tam de los cubos, leche 0-1, mezcla 0-1 (leche -> café con leche)
function vasoAlto(x, y, s, cubos, tam, leche, mz, t, colCubo = '#6d4b3a') {
  X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 120, 0.2);
  poli([[-110, -420], [110, -420], [90, 0], [-90, 0]], 'rgba(225,240,245,0.5)');
  const h = leche * 380; if (h > 0) { const c = mezcla('#f3ead8', '#a8714a', mz); poli([[-90 - 20 * h / 420, -h], [90 + 20 * h / 420, -h], [88, -8], [-88, -8]], c);
    if (mz > 0 && mz < 1) for (let i = 0; i < 4; i++) { X.strokeStyle = `rgba(90,50,25,${0.4 * (1 - mz)})`; X.lineWidth = 10; X.beginPath(); X.arc(0, -60 - i * 70, 40 + i * 6, t * 2 + i, t * 2 + i + 2.2); X.stroke(); } }
  cubos.forEach(([a, b, r], i) => cubo(a, b + Math.sin(t * 2 + i) * 3, 1, tam, r + Math.sin(t + i) * 0.05, colCubo));
  trazo([[-70, -380], [-60, -50]], 'rgba(255,255,255,0.5)', 12);
  X.restore();
}
function jarra(x, y, s, nivel, rot = 0) {
  X.save(); X.translate(x, y); X.rotate(rot); X.scale(s, s); if (!rot) sombraSuelo(0, 0, 110, 0.2);
  if (rot) { poli([[-95, -300], [95, -300], [105, 0], [-105, 0]], M.crema); rr(-100, -190, 200, 34, 0, M.rojo); poli([[-95, -300], [-140, -330], [-95, -270]], M.crema); circ(-128, -322, 14, '#4a2414');
    X.strokeStyle = M.crema; X.lineWidth = 22; X.beginPath(); X.arc(105, -150, 70, -1.3, 1.3); X.stroke(); X.restore(); return; }
  poli([[-95, -300], [95, -300], [105, 0], [-105, 0]], 'rgba(225,240,245,0.6)');
  if (nivel > 0) poli([[-98, -280 * nivel], [98, -280 * nivel], [102, -8], [-102, -8]], 'rgba(60,28,14,0.9)');
  poli([[-95, -300], [-140, -330], [-95, -270]], 'rgba(225,240,245,0.8)');
  X.strokeStyle = 'rgba(225,240,245,0.9)'; X.lineWidth = 22; X.beginPath(); X.arc(105, -150, 70, -1.3, 1.3); X.stroke();
  X.restore();
}
function chorro(x0, y0, x1, y1, t, col = '#4a2414', w = 16) { X.strokeStyle = col; X.lineWidth = w; X.lineCap = 'round'; X.beginPath(); X.moveTo(x0, y0); X.quadraticCurveTo(x0 + (x1 - x0) * 0.2 + Math.sin(t * 9) * 4, (y0 + y1) / 2, x1, y1); X.stroke(); }
function gotasVaso(x, y, t, n = 5) { for (let i = 0; i < n; i++) { const k = (t * 0.6 + hash(i)) % 1; X.globalAlpha = 1 - k; gota(x - 90 + hash(i + 3) * 180, y - 360 + hash(i + 5) * 200 + k * 160, 9); X.globalAlpha = 1; } }
/*ESC*/
const C3 = [[-40, -320, 0.3], [36, -250, -0.4], [-30, -170, 0.9], [40, -100, 0.1], [-10, -60, -0.6]];
const ESC = {
  gancho(f, t) {
    patio(t); const ag = '#c9a27a';
    vasoAlto(330, 1400, 1, C3.slice(0, 3), 0.45, 0.9, 0, t, 'rgba(235,248,255,0.7)');
    X.save(); X.globalAlpha = 0.85; poli([[330 - 92, 1400 - 342], [330 + 92, 1400 - 342], [330 + 88, 1392], [330 - 88, 1392]], ag); X.restore();
    gotasVaso(330, 1400, t);
    const p = t < cuando(f, 'truco', 0.4) ? 'sorpresa' : 'senala';
    campesina(800, 1880, p, t, 0.8, -1);
  },
  uno(f, t) {
    patio(t); const te = cuando(f, 'enfriar', 0.3);
    jarra(330, 1400, 1.1, 0.85); taza(720, 1330, 1.1, '#150c07', 1 - ease((t - te) / 1.2), t);
    campesina(900, 1880, 'mostrando', t, 0.6, -1);
  },
  dos(f, t) {
    const tc = cuando(f, 'cubeta', 0.2), tn = cuando(f, 'noche', 0.3), noche = ease((t - tn) / 0.8);
    patio(t, noche); luna(820, 260, (t - tn) / 0.5);
    const ll = ease((t - tc) / 1.6), vierte = t > tc && ll < 1;
    cubeta(540, 1390, 1.35, ll, ease((t - tn - 0.6) / 1.2));
    const jx = 560 + ll * 420;
    if (vierte) { chorro(jx - 250, 1000, jx - 270, 1230, t, '#4a2414', 18); jarra(jx, 1000, 0.8, 0.8 - ll * 0.6, -1.1); }
    else jarra(880, 1380, 0.8, t < tc ? 0.8 : 0.2);
  },
  tres(f, t) {
    patio(t); const tc = cuando(f, 'cubos', 0.1), tl = cuando(f, 'leche', 0.3);
    const n = Math.min(5, Math.floor((t - tc) / 0.25) + 1), leche = ease((t - tl) / 1.4);
    cubeta(260, 1390, 0.7, 1, 1);
    vasoAlto(640, 1400, 1.15, t > tc ? C3.slice(0, n) : [], 1, leche, 0, t);
    if (t > tl && leche < 1) { X.save(); X.translate(820, 880); X.rotate(-1.0); rr(-70, -120, 140, 220, 30, M.crema); rr(-70, -120, 140, 50, 20, '#4c7ab0'); X.restore(); chorro(735, 830, 650, 1400 - 1.15 * leche * 380, t, '#f6efe0', 20); }
  },
  derrite(f, t) {
    fondoV('#f7e2bd', '#d9a86a'); const k = ease((t - f.a) / (f.b - f.a));
    vasoAlto(480, 1660, 1.5, C3, 1 - k * 0.7, 1, k, t);
    campesina(880, 1880, t > cuando(f, 'intenso', 0.4) ? 'celebra' : 'sorbo', t, 0.62, -1);
  },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Café helado aguado', 540, 620, M.rojo, 48, (t - cuando(f, 'aguó', 0.3)) / 0.35); marcaX(330, 1180, (t - cuando(f, 'aguó', 0.7)) / 0.35); sello('EL TRUCO', 540, 860, (t - cuando(f, 'truco', 0.3)) / 0.5, -0.1, M.verde, 100); },
  uno(f, t) { pildora('PASO 1', 540, 600, M.rojo, 54, (t - f.a) / 0.35); pildora('Café bien fuerte', 540, 740, M.verde, 46, (t - cuando(f, 'fuerte', 0.4)) / 0.35); pildora('Déjalo enfriar', 540, 860, M.dorado, 42, (t - cuando(f, 'enfriar', 0.4)) / 0.35); },
  dos(f, t) { pildora('PASO 2', 540, 600, M.rojo, 54, (t - f.a) / 0.35); pildora('Cubeta de hielo', 540, 740, M.verde, 46, (t - cuando(f, 'cubeta', 0.4)) / 0.35); pildora('Toda la noche', 540, 860, M.dorado, 42, (t - cuando(f, 'noche', 0.5)) / 0.35); },
  tres(f, t) { pildora('PASO 3', 540, 600, M.rojo, 54, (t - f.a) / 0.35); pildora('Cubos al vaso', 540, 740, M.verde, 46, (t - cuando(f, 'cubos', 0.4)) / 0.35); pildora('Leche fría encima', 540, 860, M.dorado, 42, (t - cuando(f, 'leche', 0.4)) / 0.35); },
  derrite(f, t) { pildoras(f, t, [['derriten', 'Se derriten', 540, 600, M.verde], ['intenso', 'Más intenso', 540, 720, M.dorado], ['aguado', 'Nunca aguado', 540, 840, M.rojo]], 46); },
  comparte(f, t) { hudComparte(f, t, 'Truco de café', '¿Otra vez aguado?', 'Usa cubos de café'); pildora('Guárdalo', 430, 1680, M.verde, 46, (t - cuando(f, 'Guárdalo', 0.2)) / 0.35); },
  origen(f, t) { hudOrigen(f, t); }
};
