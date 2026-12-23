/*GUION*/
let GUION = [
  { id:'gancho', t:"Se volvió viral el café con proteína. Lo probamos.", clave:['viral','proteína','probamos'] },
  { id:'uno', t:"Primero, prepara un café fuerte y deja que se enfríe.", clave:['fuerte','enfríe'] },
  { id:'ojo', t:"Ojo: si lo mezclas hirviendo, la proteína se corta y queda con grumos.", clave:['Ojo','hirviendo','grumos'] },
  { id:'mezcla', t:"Bate la proteína con leche fría, sirve hielo y agrega el café encima.", clave:['Bate','hielo','encima'] },
  { id:'veredicto', t:"Veredicto: queda cremoso y rico, pero el sabor lo pone el café, no el polvo.", clave:['Veredicto','cremoso','sabor','polvo'] },
  { id:'comparte', t:"Guárdalo y mándaselo a tu amigo del gimnasio.", clave:['Guárdalo','gimnasio'] },
  { id:'origen', t:"Y si quieres más recetas frías como esta, comenta FRÍO.", clave:['FRIO'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der", "uno": "grande", "ojo": "medio", "veredicto": "pequena"};
const PAL_CTA = 'FRIO';
// ---------- rincón de ejercicio al amanecer: ventana, tapete, pesas ----------
function rincon(t) {
  degradado('#efe1c6', '#e2caa2', 0, 1380);
  rr(120, 380, 440, 620, 24, M.madera); rr(142, 402, 396, 576, 14, '#f6c98e');
  X.save(); X.beginPath(); X.rect(142, 402, 396, 576); X.clip(); degradado('#f7b98a', '#fde6b8', 402, 978); circ(340, 860, 80, '#fff1c9'); capaMontana(142, 978, 396, '#a3b48a', 40); capaMontana(142, 978, 396, '#6f8b58', 22); X.restore();
  rr(332, 402, 14, 576, 0, M.madera); rr(142, 680, 396, 14, 0, M.madera);
  rr(700, 420, 240, 300, 14, M.verde); txt('META', 820, 480, 40, M.crema, 900); [0, 1, 2, 3].forEach(i => { rr(730, 520 + i * 46, 180, 26, 8, 'rgba(245,235,213,0.25)'); rr(730, 520 + i * 46, 180 * [1, 0.8, 0.6, 0.3][i], 26, 8, M.dorado); });
  rr(0, 1380, W, 44, 0, '#8a6a4a'); rr(0, 1424, W, 520, 0, '#b48a5c');
  for (let x = 0; x < W; x += 150) rr(x, 1424, 6, 520, 0, '#a37b50');
  X.save(); X.translate(820, 1520); X.scale(1, 0.35); rr(-220, -220, 440, 440, 40, M.verde); X.restore();
  pesa(300, 1560, 1, t); pesa(470, 1600, 0.9, t);
}
function capaMontana(x, y, w, c, amp) { X.fillStyle = c; X.beginPath(); X.moveTo(x, y); for (let i = 0; i <= w; i += 8) X.lineTo(x + i, y - 70 - Math.sin(i * 0.02) * amp - Math.sin(i * 0.05) * amp * 0.3); X.lineTo(x + w, y); X.fill(); }
function pesa(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 20, 110, 0.2); rr(-70, -10, 140, 20, 8, '#9aa0a8'); [-1, 1].forEach(d => { rr(d * 70 - 26, -46, 52, 92, 14, M.gris); rr(d * 70 - 18, -38, 12, 76, 5, M.gris2); }); X.restore(); }
// botella mezcladora: nivel 0-1, col del líquido, agita 0-1
function shaker(x, y, s, nivel, col, agita = 0, t = 0) {
  X.save(); X.translate(x + Math.sin(t * 30) * 22 * agita, y); X.rotate(Math.sin(t * 30) * 0.25 * agita); X.scale(s, s);
  if (!agita) sombraSuelo(0, 0, 100, 0.2);
  rr(-90, -380, 180, 380, 30, 'rgba(225,240,245,0.65)');
  if (nivel > 0) rr(-82, -8 - 360 * nivel, 164, 360 * nivel, 24, col);
  for (let i = 1; i < 4; i++) trazo([[70, -i * 90], [88, -i * 90]], 'rgba(60,60,70,0.4)', 4);
  rr(-96, -440, 192, 70, 18, M.rojo); rr(-40, -476, 80, 40, 12, '#5a2522'); txt('PRO', 0, -404, 34, M.crema, 900);
  trazo([[-60, -340], [-60, -60]], 'rgba(255,255,255,0.5)', 12);
  X.restore();
}
function tarroPolvo(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 120, 0.2); rr(-110, -300, 220, 300, 30, '#2f3a48'); rr(-118, -330, 236, 50, 16, '#1f2630'); rr(-90, -220, 180, 120, 14, M.crema); txt('PROTEÍNA', 0, -176, 30, M.cafe, 900); txt('en polvo', 0, -132, 26, M.cafe, 600); X.restore(); }
// vaso con capas: base (proteína+leche), hielo, café arriba
function vasoCapas(x, y, s, base, hielo, cafe, t, grumos = 0) {
  X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 120, 0.2);
  poli([[-110, -420], [110, -420], [90, 0], [-90, 0]], 'rgba(225,240,245,0.5)');
  const hb = base * 230, hc = cafe * 150;
  if (hb > 0) poli([[-90 - 20 * hb / 420, -hb], [90 + 20 * hb / 420, -hb], [88, -8], [-88, -8]], grumos ? '#d9c7a8' : '#efe3cc');
  if (hc > 0) { const y0 = -hb, y1 = -hb - hc; poli([[-90 - 20 * -y1 / 420, y1], [90 + 20 * -y1 / 420, y1], [90 + 20 * -y0 / 420, y0], [-90 - 20 * -y0 / 420, y0]], '#5a321c');
    X.save(); X.globalAlpha = 0.5; X.strokeStyle = '#a8714a'; X.lineWidth = 14; X.beginPath(); X.moveTo(-80, y0 - 4); for (let i = -80; i <= 80; i += 20) X.lineTo(i, y0 - 6 + Math.sin(i * 0.1 + t * 3) * 8); X.stroke(); X.restore(); }
  if (grumos) for (let i = 0; i < 16; i++) circ(-70 + hash(i) * 140, -20 - hash(i + 7) * (hb - 30), 8 + hash(i + 2) * 8, '#bfa27a');
  if (hielo) [[-40, -330], [34, -280], [-10, -380]].forEach(([a, b], i) => { X.save(); X.translate(a, b + Math.sin(t * 2 + i) * 3); X.rotate(0.3 + i); X.globalAlpha = cl(hielo); rr(-32, -32, 64, 64, 12, 'rgba(235,248,255,0.8)'); rr(-20, -24, 22, 14, 6, '#fff'); X.restore(); });
  trazo([[-70, -380], [-60, -50]], 'rgba(255,255,255,0.5)', 12);
  X.restore();
}
function chorro(x0, y0, x1, y1, t, col = '#4a2414', w = 16) { X.strokeStyle = col; X.lineWidth = w; X.lineCap = 'round'; X.beginPath(); X.moveTo(x0, y0); X.quadraticCurveTo(x0 + (x1 - x0) * 0.2 + Math.sin(t * 9) * 4, (y0 + y1) / 2, x1, y1); X.stroke(); }
function flecha(x0, x1, y, apar) { if (apar <= 0) return; const k = ease(apar), xe = x0 + (x1 - x0) * k; trazo([[x0, y], [xe, y]], M.rojo, 16); poli([[xe + 10, y], [xe - 26, y - 26], [xe - 26, y + 26]], M.rojo); }
/*ESC*/
const ESC = {
  gancho(f, t) { rincon(t); vasoCapas(560, 1400, 1, 1, 1, 1, t); shaker(300, 1400, 0.9, 0.5, '#efe3cc'); campesina(870, 1880, t < cuando(f, 'probamos', 0.3) ? 'senala' : 'celebra', t, 0.72, -1); },
  uno(f, t) { rincon(t); const te = cuando(f, 'enfríe', 0.3); taza(540, 1320, 1.4, '#150c07', 1 - ease((t - te) / 1.2), t); campesina(880, 1880, 'mostrando', t, 0.62, -1); },
  ojo(f, t) {
    fondoV('#f6e6c4', '#dcc092'); const th = cuando(f, 'hirviendo', 0.2), tg = cuando(f, 'grumos', 0.2);
    taza(260, 1200, 1, '#150c07', 1, t); flecha(400, 640, 1080, (t - th - 0.3) / 0.5);
    vasoCapas(800, 1360, 0.95, 0.9, 0, 0, t, t > tg - 0.6 ? 1 : 0);
    campesina(540, 1880, t > tg ? 'tos' : 'sorpresa', t, 0.6, 1);
  },
  mezcla(f, t) {
    rincon(t); const tb = cuando(f, 'Bate', 0.1), th = cuando(f, 'hielo', 0.2), tc = cuando(f, 'encima', 0.1);
    const agita = t > tb && t < th - 0.2 ? 1 : 0, base = ease((t - th + 0.2) / 0.5), cafe = ease((t - tc) / 1.2);
    shaker(300, 1400, 0.95, 0.55 * (1 - base * 0.9), '#efe3cc', agita, t);
    vasoCapas(660, 1400, 1.1, base, ease((t - th) / 0.4), cafe, t);
    if (t > tc && cafe < 1) { X.save(); X.translate(880, 900); X.rotate(-1.1); rr(-60, -90, 120, 170, 24, 'rgba(225,240,245,0.85)'); rr(-52, -20, 104, 90, 18, '#4a2414'); X.restore(); chorro(800, 850, 670, 1400 - 1.1 * (230 + 150 * cafe), t); }
  },
  veredicto(f, t) { fondoV('#f7e2bd', '#d9a86a'); vasoCapas(470, 1660, 1.5, 1, 1, 1, t); campesina(880, 1880, t > cuando(f, 'cremoso', 0.3) ? (t > cuando(f, 'sabor', 0.2) ? 'senala' : 'celebra') : 'sorbo', t, 0.62, -1); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Café con proteína', 540, 620, M.verde, 50, (t - cuando(f, 'proteína', 0.3)) / 0.35); sello('VIRAL', 760, 820, (t - cuando(f, 'viral', 0.3)) / 0.5, 0.12, M.rojo, 100); pildora('Lo probamos', 540, 980, M.dorado, 46, (t - cuando(f, 'probamos', 0.3)) / 0.35); },
  uno(f, t) { pildora('PASO 1', 540, 600, M.rojo, 54, (t - f.a) / 0.35); pildora('Café fuerte', 540, 740, M.verde, 46, (t - cuando(f, 'fuerte', 0.4)) / 0.35); pildora('Déjalo enfriar', 540, 860, M.dorado, 42, (t - cuando(f, 'enfríe', 0.4)) / 0.35); },
  ojo(f, t) { sello('OJO', 540, 640, (t - f.a) / 0.5, -0.1, M.rojo, 110); pildora('Hirviendo', 260, 860, M.rojo, 44, (t - cuando(f, 'hirviendo', 0.3)) / 0.35); pildora('Grumos', 800, 860, M.cafe, 44, (t - cuando(f, 'grumos', 0.2)) / 0.35); marcaX(800, 1150, (t - cuando(f, 'grumos', 0.6)) / 0.35); },
  mezcla(f, t) { pildora('PASO 2', 540, 600, M.rojo, 54, (t - f.a) / 0.35); pildora('Proteína + leche fría', 540, 740, M.verde, 44, (t - cuando(f, 'Bate', 0.4)) / 0.35); pildora('Hielo y café encima', 540, 860, M.dorado, 42, (t - cuando(f, 'hielo', 0.4)) / 0.35); },
  veredicto(f, t) { sello('VEREDICTO', 540, 640, (t - f.a) / 0.5, -0.08, M.verde, 90); pildora('Cremoso y rico', 540, 800, M.dorado, 46, (t - cuando(f, 'cremoso', 0.4)) / 0.35); pildora('El sabor lo pone el café', 540, 910, M.rojo, 44, (t - cuando(f, 'sabor', 0.4)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Gym + café', '¿Qué tomas antes de entrenar?', 'Café con proteína'); pildora('Guárdalo', 430, 1680, M.verde, 46, (t - cuando(f, 'Guárdalo', 0.2)) / 0.35); },
  origen(f, t) { hudOrigen(f, t); }
};
