/*GUION*/
let GUION = [
  { id:'gancho', t:"¿Sabías por qué existe el café “moca”?", clave:['moca'] },
  { id:'yemen', t:"De Etiopía, el café cruzó el mar hasta Yemen, donde empezaron a cultivarlo.", clave:['Etiopía','mar','Yemen','cultivarlo'] },
  { id:'puerto', t:"Y salía al mundo desde un puerto llamado Moca. De ahí viene el nombre.", clave:['puerto','Moca','nombre'] },
  { id:'europa', t:"Siglos después llegó a Europa, y las cafeterías se volvieron lugares de conversación y de ideas.", clave:['Europa','cafeterías','conversación','ideas'] },
  { id:'america', t:"Luego los europeos lo llevaron a sus colonias, y así llegó a América.", clave:['colonias','América'] },
  { id:'comparte', t:"Mándaselo a quien siempre pide moca.", clave:['moca'] },
  { id:'origen', t:"Y si quieres probar dónde terminó ese viaje, comenta ORIGEN.", clave:['ORIGEN'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-izq"};
// ---------- elementos del puerto antiguo de Moca ----------
function mar(y0, t, c1 = '#3f8fa8', c2 = '#2d6f87') { X.fillStyle = c1; X.fillRect(0, y0, W, H - y0); for (let j = 0; j < 12; j++) { const yy = y0 + 30 + j * 70; X.strokeStyle = j % 2 ? c2 : 'rgba(255,255,255,0.35)'; X.lineWidth = 6; X.beginPath(); for (let i = 0; i <= W; i += 20) { const v = yy + Math.sin(i * 0.03 + t * 2 + j) * 8; i ? X.lineTo(i, v) : X.moveTo(i, v); } X.stroke(); } }
function barco(x, y, s, t) {
  const b = Math.sin(t * 2 + x * 0.01) * 6; X.save(); X.translate(x, y + b); X.scale(s, s); X.rotate(Math.sin(t * 1.6) * 0.03);
  X.fillStyle = '#6b4029'; X.beginPath(); X.moveTo(-230, -60); X.lineTo(230, -60); X.lineTo(170, 40); X.lineTo(-180, 40); X.fill(); rr(-230, -74, 460, 20, 6, '#8a5a38');
  rr(-8, -460, 16, 400, 6, M.madera2);
  X.fillStyle = M.crema; X.beginPath(); X.moveTo(0, -440); X.quadraticCurveTo(170, -300, 0, -110); X.fill(); X.beginPath(); X.moveTo(-10, -420); X.quadraticCurveTo(-150, -290, -10, -130); X.fill();
  poli([[8, -460], [80, -440], [8, -420]], '#b83a2e');
  X.restore();
}
function costal(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); X.fillStyle = '#c9b48a'; X.beginPath(); X.moveTo(-60, 0); X.quadraticCurveTo(-80, -90, -40, -130); X.lineTo(40, -130); X.quadraticCurveTo(80, -90, 60, 0); X.fill(); trazo([[-40, -130], [40, -130]], '#8f7a52', 10); txt('CAFÉ', 0, -60, 30, M.cafe, 900); X.restore(); }
function puertoMoca(t) {
  degradado('#f6d9a4', '#f3e8cf', 0, 900);
  sol(860, 400 + 200, 80, t * 0.2);
  // ciudad blanca con cúpulas
  [[40, 640, 200, 360], [230, 580, 180, 420], [400, 660, 220, 340], [620, 600, 160, 400], [770, 650, 260, 350]].forEach(([x, y, w, h], i) => { rr(x, y, w, h, 6, i % 2 ? '#f4ecdc' : '#ece2cc'); for (let k = 0; k < 3; k++) rr(x + 30 + k * (w - 60) / 2.2, y + 60, 30, 50, 15, '#5a8aa0'); if (i % 2 === 0) { X.fillStyle = '#e6dcc4'; X.beginPath(); X.arc(x + w / 2, y, w * 0.3, Math.PI, 0); X.fill(); } });
  rr(700, 420, 50, 240, 6, '#ece2cc'); X.fillStyle = '#e6dcc4'; X.beginPath(); X.arc(725, 420, 30, Math.PI, 0); X.fill();   // minarete
  mar(1000, t);
  rr(0, 1180, 640, 60, 6, M.madera); for (let x = 20; x < 640; x += 120) rr(x, 1240, 24, 200, 6, M.madera2);   // muelle
  costal(120, 1180, 0.9); costal(240, 1180, 0.9); costal(180, 1100, 0.9); costal(380, 1180, 0.9);
  barco(800, 1240, 0.9, t);
  rr(0, 1700, W, H - 1700, 0, '#b9a98a'); for (let x = 0; x < W; x += 140) rr(x + 4, 1704, 132, 60, 6, '#c9b99a'); rr(0, 1690, W, 16, 4, '#8f7f62');
}
function persona(x, y, s, col, som = 0, t = 0) { X.save(); X.translate(x, y); X.scale(s, s); X.fillStyle = col; X.beginPath(); X.moveTo(-60, -300); X.lineTo(60, -300); X.lineTo(80, 0); X.lineTo(-80, 0); X.fill(); circ(0, -360, 52, '#d9a57a'); if (som) { rr(-70, -410, 140, 16, 6, M.tinta); rr(-44, -470, 88, 64, 10, M.tinta); } else { elip(0, -400, 56, 26, '#5a3a24'); } X.restore(); }
function cafeteriaEuropa(t) {
  X.fillStyle = '#6b3a2a'; X.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 180) rr(x + 20, 420, 140, 700, 10, '#7a4532');
  rr(140, 520, 300, 380, 150, '#f6d9a4'); rr(640, 520, 300, 380, 150, '#f6d9a4'); trazo([[290, 520], [290, 900]], '#6b3a2a', 10); trazo([[790, 520], [790, 900]], '#6b3a2a', 10);
  rr(0, 1260, W, H - 1260, 0, '#3a2418'); for (let y = 1260, f = 0; y < H; y += 80, f++) for (let x = (f % 2) * 80; x < W; x += 160) rr(x, y, 80, 80, 0, '#4a2c1c');
  [[300, 1520], [780, 1560]].forEach(([x, y]) => { elip(x, y - 220, 190, 34, '#efe3c8'); rr(x - 12, y - 210, 24, 210, 6, M.madera2); taza(x - 60, y - 270, 0.3, '#2a170c', 1, t); taza(x + 60, y - 270, 0.3, '#2a170c', 1, t); });
  persona(120, 1600, 0.9, '#2e4a6b', 1); persona(470, 1620, 0.9, '#7a1f3a'); persona(620, 1650, 0.9, '#354A27', 1); persona(950, 1640, 0.9, '#6b4029');
}
function bombillo(x, y, apar) { if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.scale(k, k); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; trazo([[Math.cos(a) * 80, Math.sin(a) * 80 - 20], [Math.cos(a) * 110, Math.sin(a) * 110 - 20]], '#f6c453', 10); } circ(0, -20, 60, '#f6c453'); rr(-26, 30, 52, 40, 8, '#a8acb2'); X.restore(); }
function ruta2(x0, y0, x1, y1, k, t) { X.setLineDash([24, 22]); X.lineDashOffset = -t * 40; X.strokeStyle = M.crema; X.lineWidth = 10; X.beginPath(); const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 220; for (let i = 0; i <= 40 * k; i++) { const q = i / 40, a = (1 - q) * (1 - q), b = 2 * (1 - q) * q, c = q * q; const x = a * x0 + b * mx + c * x1, y = a * y0 + b * my + c * y1; i ? X.lineTo(x, y) : X.moveTo(x, y); } X.stroke(); X.setLineDash([]); }
function costa(lado, c = '#c9a476') { X.fillStyle = c; X.beginPath(); if (lado < 0) { X.moveTo(0, 900); X.quadraticCurveTo(260, 1100, 180, 1400); X.quadraticCurveTo(120, 1700, 0, 1920); } else { X.moveTo(W, 900); X.quadraticCurveTo(820, 1100, 900, 1400); X.quadraticCurveTo(960, 1700, W, 1920); } X.fill(); }
/*ESC*/
const ESC = {
  gancho(f, t) { puertoMoca(t); campesina(300, 1880, t < cuando(f, 'moca', 0.7) ? 'senala' : 'sorpresa', t, 0.75, 1); },
  yemen(f, t) {
    cielo(t); mar(820, t); costa(-1, '#c9a476'); costa(1, '#b58f5c');
    for (let j = 0; j < 4; j++) rr(840, 1000 + j * 90, 240, 22, 8, '#8f7a45');   // terrazas de Yemen
    const k = ease((t - cuando(f, 'mar', 0.3)) / 1.4); ruta2(200, 1300, 880, 1300, k, t); barco(200 + 680 * k, 1440, 0.55, t);
    if (t > cuando(f, 'cultivarlo', 0.8)) for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) cafeto(880 + i * 60, 1000 + j * 90, 0.25, t, 0.6);
  },
  puerto(f, t) { puertoMoca(t); const k = ease((t - cuando(f, 'puerto', 0.3)) / 1.5); barco(800 + 400 * ease((t - cuando(f, 'nombre', 0.8)) / 1.2), 1240, 0.9, t); letrero(520, 1500, 1, 'MOCA', 1.5); },
  europa(f, t) { cafeteriaEuropa(t); },
  america(f, t) {
    cielo(t); sol(820, 620, 70, t * 0.2); mar(820, t); costa(-1, '#b58f5c'); costa(1, '#6f8f4a');
    for (let i = 0; i < 5; i++) cafeto(940 + (i % 2) * 70, 1050 + i * 120, 0.3, t, 0.6);
    const k = ease((t - cuando(f, 'llevaron', 0.3)) / ((f.b - f.a) * 0.7)); ruta2(160, 1250, 900, 1350, k, t); barco(160 + 740 * k, 1440 + 100 * k, 0.55, t);
  },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('¿Café moca?', 540, 640, M.dorado, 52, (t - cuando(f, 'moca', 0.6)) / 0.35); sello('¿SABÍAS?', 540, 900, (t - f.b + 0.8) / 0.5, -0.1, '#b83a2e', 110); },
  yemen(f, t) { pildora('Etiopía', 230, 900, M.dorado, 42, (t - cuando(f, 'Etiopía', 0.2)) / 0.35); pildora('Yemen', 880, 900, M.dorado, 42, (t - cuando(f, 'Yemen', 0.5)) / 0.35); pildora('Allí empezaron a cultivarlo', 540, 1720, M.verde, 40, (t - cuando(f, 'cultivarlo', 0.8)) / 0.35); },
  puerto(f, t) { pildora('Puerto de Moca', 540, 640, M.dorado, 50, (t - cuando(f, 'puerto', 0.3)) / 0.35); sello('DE AHÍ EL NOMBRE', 540, 1720, (t - cuando(f, 'nombre', 0.8)) / 0.5, -0.06, '#b83a2e', 70); },
  europa(f, t) { pildora('Europa', 540, 600, M.dorado, 50, (t - cuando(f, 'Europa', 0.2)) / 0.35); burbuja(300, 1030, '¿Y si…?', (t - cuando(f, 'conversación', 0.6)) / 0.35, 300); bombillo(780, 1020, (t - cuando(f, 'ideas', 0.85)) / 0.35); pildora('Conversación e ideas', 540, 1760, M.dorado, 42, (t - cuando(f, 'conversación', 0.6)) / 0.35); },
  america(f, t) { pildora('Colonias europeas', 330, 900, M.dorado, 38, (t - cuando(f, 'colonias', 0.4)) / 0.35); pildora('América', 860, 960, M.verde, 46, (t - cuando(f, 'América', 0.8)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Chat de amigos', 'Un moca, porfa', '¡Mira esto!'); },
  origen(f, t) { hudOrigen(f, t); }
};
