/*GUION*/
let GUION = [
  { id:'gancho', t:"El café de la abuela: con panela y canela, como en la finca.", clave:['abuela','panela','canela'] },
  { id:'uno', t:"Uno: pon a hervir agua con un trozo de panela y una astilla de canela.", clave:['Uno','panela','canela'] },
  { id:'dos', t:"Dos: cuando la panela se disuelva, apaga el fuego.", clave:['Dos','disuelva','apaga'] },
  { id:'tres', t:"Tres: agrega el café molido, tapa y deja reposar cuatro minutos.", clave:['Tres','molido','tapa','cuatro'] },
  { id:'sirve', t:"Cuélalo y sírvelo caliente: dulce, especiado y con sabor a hogar.", clave:['Cuélalo','dulce','especiado','hogar'] },
  { id:'comparte', t:"Mándaselo a quien extraña el café de la abuela.", clave:['extraña','abuela'] },
  { id:'origen', t:"Y si quieres el recetario completo con café, comenta RECETAS.", clave:['RECETAS'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der", "uno": "grande", "dos": "medio", "sirve": "pequena"};
const PAL_CTA = 'RECETAS';
// ---------- cocina campesina con fogón de leña, de mañana ----------
function cocinaFogon(t, fuego = 1) {
  degradado('#e8d2a8', '#d4b483', 0, 1400);
  for (let i = 0; i < 18; i++) rr(hash(i) * 1000, 120 + hash(i + 9) * 1100, 60 + hash(i + 4) * 80, 18, 9, 'rgba(160,120,80,0.18)');
  rr(660, 240, 320, 300, 20, M.madera); rr(680, 260, 280, 260, 12, '#f6dfa6'); X.save(); X.globalAlpha = 0.35; poli([[680, 520], [960, 520], [1080, 1380], [520, 1380]], '#fff1c4'); X.restore();
  rr(810, 260, 20, 260, 0, M.madera); rr(680, 380, 280, 20, 0, M.madera);
  rr(80, 760, 420, 20, 6, M.madera2); [[150, 'pocillo'], [260, 'pocillo'], [380, 'olla']].forEach(([x, k], i) => { if (k === 'pocillo') { rr(x - 34, 690, 68, 70, 10, ['#e8efe9', '#d9e4f0'][i]); circ(x, 710, 8, M.rojo); } else { elip(x, 730, 60, 34, '#9a5a35'); } });
  // fogón de ladrillo
  rr(140, 1080, 800, 300, 18, '#a8583a'); for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) rr(150 + c * 100 + (r % 2) * 50, 1090 + r * 72, 92, 64, 6, r % 2 ? '#b8664a' : '#9e5236');
  rr(120, 1060, 840, 40, 12, '#7a3a24');
  rr(380, 1250, 320, 130, 60, '#2b1a12'); if (fuego > 0) llamas(540, 1360, t, 0.9 * fuego);
  [[300, 1380, 0.2], [760, 1380, -0.15]].forEach(([x, y, r]) => { X.save(); X.translate(x, y); X.rotate(r); rr(-120, -18, 240, 36, 18, '#6e4a2c'); circ(118, 0, 18, '#c9935a'); X.restore(); });
  rr(0, 1380, W, 44, 0, '#8a6a4a'); rr(0, 1424, W, 520, 0, '#9e7b57'); for (let x = 0; x < W; x += 150) rr(x, 1424, 5, 520, 0, '#8a6a4a');
}
// olla de barro: nivel (0-1), color del líquido (0 agua, 1 panela, 2 café), tapa (0-1)
function ollaBarro(x, y, s, nivel, col, tapa, t, vapor = 0) {
  X.save(); X.translate(x, y); X.scale(s, s);
  elip(0, 0, 230, 40, 'rgba(0,0,0,0.25)');
  X.fillStyle = '#9a5a35'; X.beginPath(); X.moveTo(-210, -200); X.quadraticCurveTo(-260, -60, -150, 0); X.lineTo(150, 0); X.quadraticCurveTo(260, -60, 210, -200); X.fill();
  rr(-230, -230, 460, 40, 20, '#b06a40'); elip(0, -210, 210, 30, '#5a3420');
  if (nivel > 0) elip(0, -210 + (1 - nivel) * 8, 200, 26, ['#a8c4c8', '#b77a3a', '#3b1d0e'][col]);
  [[-250, -150], [250, -150]].forEach(([a, b]) => elip(a, b, 26, 14, '#b06a40'));
  trazo([[-150, -170], [-120, -40]], 'rgba(255,220,180,0.3)', 14);
  if (tapa > 0) { const k = ease(cl(tapa)); X.save(); X.translate(260 * (1 - k), -230 - 200 * (1 - k)); elip(0, 0, 220, 30, '#b06a40'); elip(0, -8, 200, 22, '#c27c4e'); rr(-24, -40, 48, 30, 12, '#8a4e2e'); X.restore(); }
  if (vapor > 0) { X.save(); X.globalAlpha = vapor; humo(0, -250, t, 4, 260, 'rgba(255,255,255,0.7)', 1.4); X.restore(); }
  X.restore();
}
function canela(x, y, s, rot = 0) { X.save(); X.translate(x, y); X.rotate(rot); X.scale(s, s); rr(-110, -14, 220, 28, 12, '#8a4a22'); rr(-110, -14, 220, 9, 6, '#a65e2c'); for (let i = -90; i < 110; i += 40) trazo([[i, -12], [i + 6, 12]], '#6e3a1a', 3); X.restore(); }
function chorro(x0, y0, x1, y1, t, col = '#4a2414', w = 16) { X.strokeStyle = col; X.lineWidth = w; X.lineCap = 'round'; X.beginPath(); X.moveTo(x0, y0); X.quadraticCurveTo(x0 + (x1 - x0) * 0.2 + Math.sin(t * 9) * 4, (y0 + y1) / 2, x1, y1); X.stroke(); }
function coladorTela(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); rr(-8, -260, 16, 140, 8, '#6e4a2c'); X.strokeStyle = '#7a5a3a'; X.lineWidth = 10; X.beginPath(); X.arc(0, -100, 90, 0, 7); X.stroke(); X.fillStyle = '#efe3cc'; X.beginPath(); X.moveTo(-90, -100); X.quadraticCurveTo(0, 60, 90, -100); X.fill(); X.restore(); }
function pocilloPeltre(x, y, s, lleno, t, vapor = 0) { X.save(); X.translate(x, y); X.scale(s, s); elip(0, 0, 110, 18, 'rgba(0,0,0,0.2)'); rr(-100, -170, 200, 170, 20, '#eef2ee'); rr(-100, -170, 200, 16, 8, '#2f5f8a'); rr(-100, -16, 200, 16, 8, '#2f5f8a'); X.strokeStyle = '#eef2ee'; X.lineWidth = 22; X.beginPath(); X.arc(110, -90, 44, -1.4, 1.4); X.stroke(); if (lleno) elip(0, -166, 92, 12, '#3b1d0e'); circ(-50, -60, 12, M.rojo); circ(-20, -90, 9, M.rojo); if (vapor) humo(0, -180, t, 3, 200, 'rgba(255,255,255,0.7)', 1); X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { cocinaFogon(t); ollaBarro(470, 1060, 0.85, 1, 2, 0, t, 1); pocilloPeltre(830, 1380, 0.8, 1, t, 1); campesina(860, 1890, t > cuando(f, 'finca', 0.2) ? 'celebra' : 'senala', t, 0.55, -1); },
  uno(f, t) {
    cocinaFogon(t); const tp = cuando(f, 'panela', 0.1), tc = cuando(f, 'canela', 0.1);
    ollaBarro(470, 1060, 0.85, 1, 0, 0, t, 0.5);
    const kp = ease((t - tp) / 0.7), kc = ease((t - tc) / 0.7);
    if (kp < 1) panela(820 - kp * 350, 700 + kp * 160, 1.2); 
    if (kc < 1) canela(840 - kc * 370, 560 + kc * 300, 1, -0.3 + kc * 0.5);
    if (kp >= 1) panela(450, 860, 0.9); if (kc >= 1) canela(500, 862, 0.8, 0.2);
    campesina(880, 1890, 'mostrando', t, 0.55, -1);
  },
  dos(f, t) {
    const ta = cuando(f, 'apaga', 0.2), fu = 1 - ease((t - ta) / 0.8);
    cocinaFogon(t, fu); const d = ease((t - cuando(f, 'disuelva', 0.1)) / 1.5);
    ollaBarro(470, 1060, 0.85, 1, d > 0.5 ? 1 : 0, 0, t, 0.8); if (d < 1) { X.save(); X.globalAlpha = 1 - d; panela(450, 860, 0.9 * (1 - d * 0.5)); X.restore(); }
    campesina(880, 1890, t > ta ? 'senala' : 'quieto', t, 0.55, -1);
  },
  tres(f, t) {
    cocinaFogon(t, 0); const tm = cuando(f, 'molido', 0.1), tt = cuando(f, 'tapa', 0.1);
    const k = ease((t - tm) / 1.0); ollaBarro(470, 1060, 0.85, 1, k > 0.6 ? 2 : 1, ease((t - tt) / 0.6), t, 0.4);
    if (t > tm - 0.2 && t < tm + 1.2) { cuchara(560, 760, 1, -0.9); for (let i = 0; i < 8; i++) circ(520 + hash(i) * 40, 800 + ((t * 300 + i * 30) % 80), 6, '#3b1d0e'); }
    if (t > cuando(f, 'cuatro', 0.1)) { const k4 = cl((t - cuando(f, 'cuatro', 0.1)) / 0.4); X.save(); X.globalAlpha = k4; circ(820, 760, 90, M.crema); X.strokeStyle = M.cafe; X.lineWidth = 10; X.beginPath(); X.arc(820, 760, 80, 0, 7); X.stroke(); X.beginPath(); X.moveTo(820, 760); X.lineTo(820 + Math.sin(t * 3) * 60, 760 - Math.cos(t * 3) * 60); X.stroke(); txt('4 min', 820, 890, 44, M.tinta, 900); X.restore(); }
  },
  sirve(f, t) {
    cocinaFogon(t, 0); ollaBarro(300, 1060, 0.6, 1, 2, 0, t, 0.3);
    const ks = ease((t - f.a) / 1.4); pocilloPeltre(620, 1380, 1.05, ks > 0.6, t, ks > 0.6 ? 1 : 0); coladorTela(620, 1170, 0.8);
    if (ks < 0.9 && ks > 0.05) chorro(470, 1000, 610, 1180, t, '#3b1d0e', 14);
    campesina(900, 1890, t > cuando(f, 'hogar', 0.1) ? 'sorbo' : 'quieto', t, 0.55, -1);
  },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Café de la abuela', 540, 500, M.verde, 54, (t - cuando(f, 'abuela', 0.3)) / 0.35); pildora('Panela', 360, 630, M.cafe, 46, (t - cuando(f, 'panela', 0.3)) / 0.35); pildora('Canela', 720, 630, M.rojo, 46, (t - cuando(f, 'canela', 0.3)) / 0.35); },
  uno(f, t) { pildora('PASO 1', 540, 480, M.rojo, 54, (t - f.a) / 0.35); pildora('Agua + panela + canela', 540, 600, M.verde, 44, (t - cuando(f, 'canela', 0.4)) / 0.35); },
  dos(f, t) { pildora('PASO 2', 540, 480, M.rojo, 54, (t - f.a) / 0.35); pildora('Apaga el fuego', 540, 600, M.verde, 46, (t - cuando(f, 'apaga', 0.2)) / 0.35); pildora('Nunca hervir el café', 540, 710, M.dorado, 40, (t - cuando(f, 'apaga', 0.8)) / 0.35); },
  tres(f, t) { pildora('PASO 3', 540, 480, M.rojo, 54, (t - f.a) / 0.35); pildora('Café molido', 300, 600, M.verde, 44, (t - cuando(f, 'molido', 0.3)) / 0.35); pildora('Tapa', 640, 600, M.dorado, 44, (t - cuando(f, 'tapa', 0.3)) / 0.35); },
  sirve(f, t) { pildoras(f, t, [['dulce', 'Dulce', 540, 480, M.dorado], ['especiado', 'Especiado', 540, 590, M.rojo], ['hogar', 'Sabor a hogar', 540, 700, M.verde]], 46); },
  comparte(f, t) { hudComparte(f, t, 'Receta de la finca', '¿Café con panela?', '¡Como el de mi abuela!'); },
  origen(f, t) { hudOrigen(f, t); }
};
