/*GUION*/
let GUION = [
  { id:'gancho', t:"¿Sabías que, según la leyenda, el café lo descubrieron unas cabras?", clave:['leyenda','cabras'] },
  { id:'kaldi', t:"Cuentan que en Etiopía un pastor llamado Kaldi vio a sus cabras saltar y no dormir", clave:['Etiopía','Kaldi','saltar'] },
  { id:'cerezas', t:"después de comer unas cerezas rojas.", clave:['cerezas','rojas'] },
  { id:'probo', t:"Las probó… y él también sintió la energía.", clave:['probó','energía'] },
  { id:'monjes', t:"Se las llevó a unos monjes, que empezaron a usarlas para aguantar despiertos en sus oraciones.", clave:['monjes','despiertos','oraciones'] },
  { id:'cierto', t:"Es una leyenda, pero algo sí es cierto: el café nació en Etiopía.", clave:['cierto','Etiopía'] },
  { id:'comparte', t:"Mándaselo a quien no arranca el día sin su tinto.", clave:['tinto'] },
  { id:'origen', t:"Y si quieres un café con historia, comenta ORIGEN.", clave:['ORIGEN'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der", "cierto": "grande"};
// ---------- elementos del relato de Kaldi (Etiopía) ----------
function nocheFogon(t) {
  degradado('#1b2433', '#3a2c28', 0, 1300);
  for (let i = 0; i < 60; i++) circ(hash(i) * W, hash(i + 60) * 900, 2 + hash(i + 3) * 2, `rgba(245,235,213,${0.3 + 0.5 * Math.abs(Math.sin(t * 1.5 + i))})`);
  circ(860, 260 + 300, 70, '#f4ecd0'); circ(885, 545, 62, '#1f2836');
  X.fillStyle = '#2a2a24'; X.beginPath(); X.moveTo(0, 1200); for (let i = 0; i <= W; i += 20) X.lineTo(i, 1080 + Math.sin(i * 0.006) * 70); X.lineTo(W, 1300); X.lineTo(0, 1300); X.fill();
  rr(0, 1260, W, H - 1260, 0, '#3a2a1c');
  const g = X.createRadialGradient(360, 1640, 40, 360, 1640, 700); g.addColorStop(0, 'rgba(246,196,83,0.45)'); g.addColorStop(1, 'rgba(246,196,83,0)'); X.fillStyle = g; X.fillRect(0, 900, W, H - 900);
  trazo([[260, 1700], [460, 1640]], M.madera2, 26); trazo([[260, 1640], [460, 1700]], M.madera, 26); llamas(360, 1660, t, 1.3);
  [[150, 1720], [570, 1730], [90, 1660]].forEach(([x, y]) => elip(x, y, 40, 24, '#6b6b66'));
}
function etiopia(t) {
  degradado('#f6c98a', '#f7e6c4', 0, 1000);
  sol(820, 420 + 220, 90, t * 0.2);
  const capa = (base, amp, fr, c, ph) => { X.fillStyle = c; X.beginPath(); X.moveTo(0, H); for (let i = 0; i <= W; i += 10) X.lineTo(i, base + Math.sin(i * fr + ph) * amp + Math.sin(i * fr * 2.3 + ph) * amp * 0.35); X.lineTo(W, H); X.fill(); };
  capa(880, 70, 0.005, '#c9a476', 1); capa(1000, 60, 0.008, '#b08b5a', 3); capa(1160, 40, 0.012, '#8f7a45', 2);
  // acacia
  rr(170, 900, 20, 280, 6, '#5a3a24'); trazo([[180, 960], [100, 880]], '#5a3a24', 12); trazo([[180, 940], [270, 870]], '#5a3a24', 12); elip(180, 860, 200, 50, '#5e7a36'); elip(140, 840, 110, 36, '#6d8a40');
  rr(0, 1280, W, H - 1280, 0, '#a58b56'); for (let i = 0; i < 30; i++) trazo([[hash(i) * W, 1300 + hash(i + 4) * 600], [hash(i) * W + 10, 1280 + hash(i + 4) * 600]], '#7e6a3a', 5);
}
function arbusto(x, y, s, t, n = 12) { X.save(); X.translate(x, y); X.scale(s, s); [[0, -160, 140], [-110, -100, 110], [110, -100, 110], [0, -280, 110]].forEach(([a, b, r], i) => circ(a, b, r, i % 2 ? '#3f5a2d' : '#4a6a33')); for (let i = 0; i < n; i++) cereza(-120 + hash(i + 3) * 240, -60 - hash(i + 8) * 280, 18, 'roja'); X.restore(); }
function cabra(x, y, s, t, salto = 0, dir = 1, come = 0) {
  const sy = -Math.abs(Math.sin(t * 6 + x)) * 120 * salto;
  X.save(); X.translate(x, y + sy); X.scale(s * dir, s);
  sombraSuelo(0, -sy / s, 90, 0.2);
  const pata = salto ? Math.sin(t * 12) * 10 : 0;
  [[-50, 1], [-20, -1], [40, 1], [65, -1]].forEach(([px, sg]) => rr(px - 8 + sg * pata, -80, 16, 80, 6, '#e8e1cf'));
  elip(10, -110, 100, 50, '#f4efe4'); elip(-40, -120, 40, 30, '#d8cfb8');
  X.save(); X.translate(100, come ? -90 : -150); X.rotate(come ? 0.7 : 0); elip(20, 0, 46, 32, '#f4efe4'); elip(56, 8, 22, 18, '#e8e1cf'); circ(20, -10, 6, M.tinta); poli([[0, -26], [-30, -70], [-6, -30]], '#8a7a62'); poli([[20, -28], [0, -74], [26, -30]], '#8a7a62'); poli([[40, 28], [50, 60], [58, 26]], '#d8cfb8'); X.restore();
  trazo([[-90, -120], [-110, -150]], '#f4efe4', 14);
  X.restore();
}
function pastor(x, y, s, t, pose = 'quieto', salto = 0) {
  const sy = -Math.abs(Math.sin(t * 7)) * 90 * salto;
  X.save(); X.translate(x, y + sy); X.scale(s, s);
  sombraSuelo(0, -sy / s, 110, 0.25);
  rr(-40, -120, 28, 120, 12, '#6b4029'); rr(12, -120, 28, 120, 12, '#6b4029');
  X.fillStyle = '#e9e2cf'; X.beginPath(); X.moveTo(-70, -430); X.lineTo(70, -430); X.lineTo(100, -110); X.lineTo(-100, -110); X.fill();
  X.fillStyle = '#b8442e'; X.beginPath(); X.moveTo(-74, -430); X.lineTo(10, -430); X.lineTo(-90, -160); X.lineTo(-104, -180); X.fill();
  const brazo = pose === 'energia' ? [[-70, -400], [-150, -560]] : [[-70, -400], [-130, -280]];
  const brazo2 = pose === 'energia' ? [[70, -400], [150, -560]] : pose === 'come' ? [[70, -400], [30, -500]] : [[70, -400], [150, -300]];
  [brazo, brazo2].forEach(([a, b]) => { trazo([a, b], '#e9e2cf', 36); circ(b[0], b[1], 18, '#7a4a2e'); });
  if (pose !== 'energia') trazo([[150, -620], [150, 0]], M.madera, 14);
  rr(-16, -470, 32, 44, 10, '#6b4029'); circ(0, -520, 62, '#7a4a2e'); elip(0, -560, 66, 34, '#1f140d');
  const oj = pose === 'energia' ? 13 : 8; elip(-22, -520, 7, oj, M.tinta); elip(22, -520, 7, oj, M.tinta);
  X.strokeStyle = '#3a1a10'; X.lineWidth = 6; X.beginPath(); X.arc(0, -496, pose === 'energia' ? 22 : 14, 0.15 * Math.PI, 0.85 * Math.PI); X.stroke();
  X.restore();
  if (pose === 'energia') for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + t; trazo([[x + Math.cos(a) * 220 * s, y + sy - 330 * s + Math.sin(a) * 220 * s], [x + Math.cos(a) * 290 * s, y + sy - 330 * s + Math.sin(a) * 290 * s]], '#f6c453', 14); }
}
function monasterio(t) {
  degradado('#141c2b', '#2b2f45', 0, 1400);
  for (let i = 0; i < 60; i++) circ(hash(i) * W, hash(i + 60) * 900, 2 + hash(i + 3) * 2, `rgba(245,235,213,${0.3 + 0.5 * Math.abs(Math.sin(t * 1.5 + i))})`);
  circ(200, 560, 60, '#f4ecd0');
  rr(160, 820, 760, 520, 10, '#6b5d4f'); X.fillStyle = '#5a4d41'; X.beginPath(); X.arc(540, 820, 220, Math.PI, 0); X.fill(); poli([[530, 560], [550, 560], [545, 520], [535, 520]], '#c9a447'); rr(520, 500, 40, 10, 4, '#c9a447'); rr(534, 480, 12, 50, 4, '#c9a447');
  [280, 800].forEach(x => { rr(x - 40, 960, 80, 140, 40, '#f6c453'); }); rr(470, 1060, 140, 280, 70, '#2a1d14');
  rr(0, 1340, W, H - 1340, 0, '#2a2520');
}
function monje(x, y, s, t) { X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 90, 0.3); X.fillStyle = '#4a3a2c'; X.beginPath(); X.moveTo(-50, -400); X.quadraticCurveTo(-120, -100, -100, 0); X.lineTo(100, 0); X.quadraticCurveTo(120, -100, 50, -400); X.fill(); X.beginPath(); X.arc(0, -420, 64, Math.PI, 0); X.lineTo(64, -360); X.lineTo(-64, -360); X.fill(); circ(0, -400, 40, '#7a4a2e'); circ(-14, -404, 5, M.tinta); circ(14, -404, 5, M.tinta); rr(-20, -260, 40, 60, 8, '#f4ecd0'); const fl = 1 + Math.sin(t * 10 + x) * 0.15; elip(0, -290 - 20 * fl, 12, 24 * fl, '#f6c453'); const g = X.createRadialGradient(0, -300, 10, 0, -300, 200); g.addColorStop(0, 'rgba(246,196,83,0.35)'); g.addColorStop(1, 'rgba(246,196,83,0)'); X.fillStyle = g; X.fillRect(-200, -500, 400, 400); X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { nocheFogon(t); campesina(850, 1880, t < cuando(f, 'cabras', 0.7) ? 'senala' : 'sorpresa', t, 0.8, -1); const a = (t - cuando(f, 'cabras', 0.7)) / 0.4; if (a > 0) cabra(560, 1780, 0.9 * back(a), t, 0.5, 1); },
  kaldi(f, t) { etiopia(t); pastor(250, 1820, 0.85, t); const s = t > cuando(f, 'saltar', 0.7) ? 1 : 0; cabra(620, 1700, 0.8, t, s, -1); cabra(880, 1800, 0.9, t + 0.4, s, -1); },
  cerezas(f, t) { etiopia(t); arbusto(560, 1760, 1.5, t, 16); cabra(240, 1820, 1.1, t, 0, 1, 1); },
  probo(f, t) { etiopia(t); arbusto(860, 1760, 0.9, t, 10); const e = t > cuando(f, 'energía', 0.6) ? 1 : 0; pastor(440, 1800, 0.9, t, e ? 'energia' : 'come', e); },
  monjes(f, t) { monasterio(t); [[300, 1800], [540, 1840], [780, 1800]].forEach(([x, y], i) => { if (t > cuando(f, 'monjes', 0.3) + i * 0.15) monje(x, y, 0.95, t); }); },
  cierto(f, t) { nocheFogon(t); campesina(760, 1880, t > cuando(f, 'cierto', 0.5) ? 'senala' : 'quieto', t, 0.8, -1); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Según la leyenda…', 540, 640, M.dorado, 48, (t - cuando(f, 'leyenda', 0.4)) / 0.35); sello('¿SABÍAS?', 540, 980, (t - f.b + 0.9) / 0.5, -0.1, '#b83a2e', 110); },
  kaldi(f, t) { pildora('Etiopía', 540, 600, M.dorado, 48, (t - cuando(f, 'Etiopía', 0.3)) / 0.35); pildora('Kaldi, el pastor', 300, 1880, '#b8442e', 40, (t - cuando(f, 'Kaldi', 0.5)) / 0.35); },
  cerezas(f, t) { pildora('Cerezas rojas', 540, 640, '#c8372b', 48, (t - cuando(f, 'cerezas', 0.4)) / 0.35); },
  probo(f, t) { sello('¡ENERGÍA!', 540, 760, (t - cuando(f, 'energía', 0.6)) / 0.5, -0.1, '#c9a447', 110); },
  monjes(f, t) { pildoras(f, t, [['monjes', 'Los monjes', 540, 620, M.dorado], ['despiertos', 'Despiertos', 300, 760, M.dorado], ['oraciones', 'para orar', 780, 760, M.dorado]]); },
  cierto(f, t) { pildora('Es leyenda…', 540, 640, M.dorado, 46, (t - f.a - 0.1) / 0.35); sello('NACIÓ EN ETIOPÍA', 540, 950, (t - cuando(f, 'Etiopía', 0.8)) / 0.5, -0.08, M.verde, 76); marcaV(540, 1180, (t - cuando(f, 'Etiopía', 0.8) - 0.3) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Chat de la familia', 'Sin tinto no arranco', '¡Mira esto!'); },
  origen(f, t) { hudOrigen(f, t); }
};
