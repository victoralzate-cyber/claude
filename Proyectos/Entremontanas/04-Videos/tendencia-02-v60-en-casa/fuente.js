/*GUION*/
let GUION = [
  { id:'gancho', t:"Ese café de cafetería que pagas caro, lo haces en casa con un V60.", clave:['cafetería','caro','casa','V60'] },
  { id:'receta', t:"Quince gramos de café, molienda media, y doscientos cincuenta de agua a noventa y dos grados.", clave:['Quince','media','doscientos','noventa'] },
  { id:'filtro', t:"Primero, moja el filtro para quitarle el sabor a papel.", clave:['filtro','papel'] },
  { id:'bloom', t:"Echa un poquito de agua y espera treinta segundos: el café se infla y suelta gases.", clave:['poquito','treinta','infla'] },
  { id:'vierte', t:"Luego sirve el resto en círculos, despacio; en unos tres minutos está listo.", clave:['círculos','despacio','tres'] },
  { id:'comparte', t:"Guárdalo y mándaselo a quien gasta una fortuna en café.", clave:['Guárdalo','fortuna'] },
  { id:'origen', t:"Y si quieres la guía completa para preparar café en casa, comenta PREPARACIÓN.", clave:['PREPARACION'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der", "receta": "grande", "filtro": "medio", "bloom": "pequena", "vierte": "asoma-izq"};
const PAL_CTA = 'PREPARACION';
// ---------- balcón al amanecer ----------
function balcon(t) {
  degradado('#9cc9e2', '#fbd9a8', 0, 1180);
  sol(820, 1010, 70, t);
  const capa = (base, amp, fr, c, ph) => { X.fillStyle = c; X.beginPath(); X.moveTo(0, 1200); for (let i = 0; i <= W; i += 10) X.lineTo(i, base + Math.sin(i * fr + ph) * amp + Math.sin(i * fr * 2.3 + ph) * amp * 0.35); X.lineTo(W, 1200); X.fill(); };
  capa(900, 60, 0.006, '#9bb48a', 1); capa(1000, 50, 0.01, '#6f8f5a', 3); capa(1090, 30, 0.016, M.verde, 2);
  rr(0, 1170, W, 18, 6, '#efe6d6'); for (let x = 20; x < W; x += 70) rr(x, 1188, 16, 200, 6, '#efe6d6');
  rr(0, 1380, W, 40, 0, M.madera); rr(0, 1420, W, 520, 0, '#c9b79a');
  for (let y = 1420; y < H; y += 100) for (let x = 0; x < W; x += 100) rr(x + 3, y + 3, 94, 94, 6, (x + y) % 200 ? '#cdbc9f' : '#c3b193');
}
function vasoLlevar(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 100, 0.2); poli([[-100, -360], [100, -360], [80, 0], [-80, 0]], '#d9b98a'); poli([[-92, -230], [92, -230], [86, -130], [-86, -130]], M.cafe); rr(-112, -392, 224, 40, 14, '#f4efe4'); rr(-80, -410, 160, 22, 10, '#e6dcc8'); X.restore(); }
function etiquetaPrecio(x, y, apar, s) {
  if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.rotate(0.18); X.scale(k, k);
  poli([[-110, -50], [80, -50], [120, 0], [80, 50], [-110, 50]], M.crema); circ(86, 0, 10, M.dorado); txt(s, -16, 4, 54, M.rojo, 900); X.restore();
}
function balanzaDig(x, y, s, lectura) { X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 170, 0.2); rr(-160, -60, 320, 60, 16, '#3a3d42'); rr(-150, -76, 300, 18, 8, '#5b5f66'); rr(-74, -50, 148, 38, 8, '#bfe3c6'); txt(lectura, 0, -30, 28, '#1d3a24', 900); X.restore(); }
function granosPila(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); elip(0, 0, 110, 26, '#e7dcc6'); for (let i = 0; i < 22; i++) elip(-70 + hash(i) * 140, -10 - hash(i + 5) * 40 * (1 - Math.abs(hash(i) - 0.5) * 2), 16, 12, i % 3 ? '#5a341d' : '#4b2c18', hash(i) * 3); X.restore(); }
// hervidor de cuello de cisne; devuelve la punta del pico en coordenadas del lienzo
function hervidor(x, y, s, ang) {
  X.save(); X.translate(x, y); X.rotate(ang); X.scale(s, s);
  X.strokeStyle = '#3a3d42'; X.lineWidth = 18; X.beginPath(); X.ellipse(-110, -110, 50, 70, 0, Math.PI * 0.5, Math.PI * 1.5); X.stroke();
  rr(-100, -200, 200, 200, 60, '#c8ccd3'); rr(-100, -60, 200, 60, 30, '#b4b9c1'); elip(0, -200, 76, 16, '#aeb3bb'); circ(0, -222, 14, '#3a3d42');
  X.strokeStyle = '#aeb3bb'; X.lineWidth = 18; X.lineCap = 'round'; X.beginPath(); X.moveTo(80, -50); X.quadraticCurveTo(200, -70, 190, -200); X.quadraticCurveTo(200, -230, 250, -236); X.stroke();
  X.restore();
  const lx = 250 * s, ly = -236 * s; return [x + Math.cos(ang) * lx - Math.sin(ang) * ly, y + Math.sin(ang) * lx + Math.cos(ang) * ly];
}
function chorroAgua(x0, y0, x1, y1, t) { X.strokeStyle = 'rgba(170,215,235,0.95)'; X.lineWidth = 9; X.lineCap = 'round'; X.beginPath(); X.moveTo(x0, y0); X.quadraticCurveTo(x0 + Math.sin(t * 9) * 3, (y0 + y1) / 2, x1, y1); X.stroke(); }
function filtroPapel(cx, cy, s) { X.save(); X.translate(cx, cy); X.scale(s, s); poli([[-184, -150], [184, -150], [168, -116], [-168, -116]], '#fbf8f0'); X.restore(); }
function superficie(cx, cy, s, t, infla, agua) {
  X.save(); X.translate(cx, cy); X.scale(s, s);
  if (agua > 0) { X.fillStyle = 'rgba(60,32,16,0.9)'; X.beginPath(); X.moveTo(-160 + (1 - agua) * 60, -110 + (1 - agua) * 100); X.lineTo(160 - (1 - agua) * 60, -110 + (1 - agua) * 100); X.lineTo(50, 118); X.lineTo(-50, 118); X.fill(); }
  const top = agua > 0 ? -110 + (1 - agua) * 100 : 8 - infla * 22;
  if (infla > 0) for (let i = 0; i < 9; i++) { const xx = -80 + i * 20, r = (8 + hash(i) * 8) * infla * (0.8 + 0.2 * Math.sin(t * 5 + i)); circ(xx, top + 4 - Math.abs(xx) * 0.08, r, '#8a5a34'); circ(xx - r * 0.3, top - r * 0.3, r * 0.3, 'rgba(255,240,210,0.6)'); }
  X.restore();
}
function cronometro(x, y, apar, s) { if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.scale(k, k); circ(0, 0, 110, M.tinta); circ(0, 0, 96, M.crema); rr(-20, -142, 40, 30, 8, M.tinta); txt(s, 0, 4, 56, M.tinta, 900); X.restore(); }
function espiral(cx, cy, t, a) { if (a <= 0) return; X.save(); X.globalAlpha = cl(a); X.strokeStyle = M.dorado; X.lineWidth = 10; X.setLineDash([26, 18]); X.lineDashOffset = -t * 80; X.beginPath(); X.ellipse(cx, cy, 230, 60, 0, 0, Math.PI * 2); X.stroke(); X.setLineDash([]); const ang = t * 2.4; poli([[cx + Math.cos(ang) * 230, cy + Math.sin(ang) * 60 - 22], [cx + Math.cos(ang) * 230 + 34, cy + Math.sin(ang) * 60], [cx + Math.cos(ang) * 230, cy + Math.sin(ang) * 60 + 22]], M.dorado); X.restore(); }
function gotas(cx, y0, y1, t) { for (let i = 0; i < 3; i++) { const p = (t * 1.6 + i / 3) % 1; circ(cx, y0 + (y1 - y0) * p, 7, 'rgba(70,40,20,0.85)'); } }
/*ESC*/
const ESC = {
  gancho(f, t) { balcon(t); vasoLlevar(300, 1380, 1.1); const a = (t - cuando(f, 'V60', 0.8)) / 0.45; if (a > 0) v60(700, 1050, 0, back(a)); campesina(960, 1890, t < cuando(f, 'casa', 0.6) ? 'quieto' : 'senala', t, 0.58, -1); },
  receta(f, t) {
    balcon(t); const tq = cuando(f, 'Quince', 0.2), td = cuando(f, 'doscientos', 0.6);
    balanzaDig(420, 1380, 1.3, t < tq ? '0 g' : t < td ? (Math.min(15, Math.floor((t - tq) * 30)) + ' g') : '15 g');
    if (t > tq) granosPila(420, 1290, ease((t - tq) / 0.4));
    hervidor(800, 1380, 0.9, 0); campesina(160, 1890, 'mostrando', t, 0.55, 1);
  },
  filtro(f, t) {
    balcon(t); v60(540, 1050, 0, 1.05); filtroPapel(540, 1050, 1.05);
    const tip = hervidor(860, 960, 0.8, -0.5); if (t > f.a + 0.4) { chorroAgua(tip[0], tip[1], 560, 935, t); gotas(540, 1180, 1225, t); }
    campesina(150, 1890, 'mostrando', t, 0.55, 1);
  },
  bloom(f, t) {
    balcon(t); v60(540, 1050, 1, 1.05); filtroPapel(540, 1050, 1.05);
    const tp = cuando(f, 'poquito', 0.3), ti = cuando(f, 'treinta', 0.6);
    superficie(540, 1050, 1.05, t, ease((t - tp - 0.4) / 1.6), 0);
    if (t > tp && t < tp + 1.1) { const tip = hervidor(860, 960, 0.8, -0.5); chorroAgua(tip[0], tip[1], 560, 1035, t); } else hervidor(880, 1380, 0.8, 0);
    campesina(150, 1890, t > cuando(f, 'infla', 0.8) ? 'sorpresa' : 'quieto', t, 0.55, 1);
  },
  vierte(f, t) {
    balcon(t); v60(540, 1050, 1, 1.05); filtroPapel(540, 1050, 1.05);
    superficie(540, 1050, 1.05, t, 0.6, ease((t - f.a) / 2.5) * 0.85);
    const tip = hervidor(860, 960, 0.8, -0.5); chorroAgua(tip[0], tip[1], 540 + Math.cos(t * 4) * 70, 960 + Math.sin(t * 4) * 16, t);
    gotas(540, 1180, 1225, t); campesina(150, 1890, 'celebra', t, 0.55, 1);
  },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { etiquetaPrecio(360, 900, (t - cuando(f, 'caro', 0.3)) / 0.35, '$$$'); marcaX(450, 860, (t - cuando(f, 'casa', 0.6)) / 0.35); pildora('Café de cafetería… en casa', 540, 620, M.verde, 46, (t - cuando(f, 'casa', 0.6)) / 0.35); pildora('Con un V60', 700, 760, M.rojo, 46, (t - cuando(f, 'V60', 0.8)) / 0.35); },
  receta(f, t) { pildoras(f, t, [['Quince', '15 g de café', 540, 600, M.verde], ['media', 'Molienda media', 540, 710, M.dorado], ['doscientos', '250 ml de agua', 540, 820, M.verde], ['noventa', '92 °C', 800, 1000, M.rojo]], 44); },
  filtro(f, t) { pildora('PASO 1', 540, 600, M.rojo, 52, (t - f.a) / 0.35); pildora('Moja el filtro', 540, 720, M.verde, 46, (t - cuando(f, 'filtro', 0.3)) / 0.35); pildora('Adiós sabor a papel', 540, 830, M.dorado, 42, (t - cuando(f, 'papel', 0.8)) / 0.35); },
  bloom(f, t) { pildora('PASO 2', 540, 600, M.rojo, 52, (t - f.a) / 0.35); const ti = cuando(f, 'treinta', 0.6); cronometro(860, 760, (t - ti + 0.2) / 0.4, '0:' + String(Math.min(30, Math.max(0, Math.floor((t - ti) * 12)))).padStart(2, '0')); pildora('Se infla', 400, 760, M.dorado, 44, (t - cuando(f, 'infla', 0.8)) / 0.35); },
  vierte(f, t) { pildora('PASO 3', 540, 600, M.rojo, 52, (t - f.a) / 0.35); espiral(540, 925, t, (t - cuando(f, 'círculos', 0.3)) / 0.4); pildora('En círculos, despacio', 540, 720, M.verde, 44, (t - cuando(f, 'círculos', 0.3)) / 0.35); const t3 = cuando(f, 'tres', 0.7); cronometro(860, 1500, (t - t3 + 0.2) / 0.4, '3:00'); },
  comparte(f, t) { hudComparte(f, t, 'Grupo del trabajo', '¿Otro café de cafetería?', '¡Ya lo hago en casa!'); pildora('Guárdalo', 430, 1680, M.verde, 46, (t - cuando(f, 'Guárdalo', 0.2)) / 0.35); },
  origen(f, t) { hudOrigen(f, t); }
};
