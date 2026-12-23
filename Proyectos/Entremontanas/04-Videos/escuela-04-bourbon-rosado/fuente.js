/*GUION*/
let GUION = [
  { id:'gancho', t:"¿Sabías que existe un café cuyas cerezas maduran rosadas, no rojas?", clave:['rosadas','rojas'] },
  { id:'huila', t:"Se llama Bourbon Rosado y se encontró en fincas del Huila, en Colombia.", clave:['Bourbon','Rosado','Huila'] },
  { id:'delicada', t:"Es una planta delicada, que produce poco y exige mucho cuidado.", clave:['delicada','poco','cuidado'] },
  { id:'escasa', t:"Por eso es escasa… y tan buscada.", clave:['escasa','buscada'] },
  { id:'taza', t:"En taza es floral, frutal y muy dulce.", clave:['floral','frutal','dulce'] },
  { id:'comparte', t:"Mándaselo a quien todavía no conoce el Bourbon Rosado.", clave:['Bourbon','Rosado'] },
  { id:'origen', t:"Y si quieres probar el nuestro, comenta ORIGEN.", clave:['ORIGEN'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der", "huila": "grande", "delicada": "medio"};
// ---------- elementos de la finca del Huila al atardecer ----------
function atardecer(t) {
  degradado('#f0a07a', '#f8d9a8', 0, 1100);
  sol(540, 980, 120, t * 0.2);
  const capa = (base, amp, fr, c, ph) => { X.fillStyle = c; X.beginPath(); X.moveTo(0, H); for (let i = 0; i <= W; i += 10) X.lineTo(i, base + Math.sin(i * fr + ph) * amp + Math.sin(i * fr * 2.3 + ph) * amp * 0.35); X.lineTo(W, H); X.fill(); };
  capa(980, 80, 0.006, '#b57b78', 1); capa(1080, 60, 0.009, '#7d6a5a', 3);
  // casa de finca
  rr(660, 1000, 280, 150, 6, '#f4ecdc'); poli([[640, 1010], [960, 1010], [800, 930]], '#a8442e'); rr(700, 1040, 60, 110, 6, '#2e6b5e'); rr(800, 1040, 100, 60, 6, '#2e6b5e');
  capa(1160, 40, 0.012, '#4a6a33', 2);
  rr(0, 1200, W, H - 1200, 0, '#3f5a2d');
  for (let i = 0; i < 9; i++) { const x = 60 + i * 125; cafetoRosa(x, 1330 + (i % 2) * 40, 0.75, t); }
}
function cafetoRosa(x, y, s, t) { X.save(); X.translate(x, y); X.scale(s, s); rr(-8, -60, 16, 60, 6, M.madera2); [[0, -150, 95], [-60, -110, 70], [60, -110, 70], [0, -230, 70]].forEach(([a, b, r], i) => circ(a, b, r, i % 2 ? '#3f5a2d' : '#4a6a33')); for (let i = 0; i < 10; i++) circ(-70 + hash(i + x) * 140, -90 - hash(i + 2 + x) * 170, 10, CER.rosada); X.restore(); }
function ramaRosa(y, t, n, comparar = 0) {
  X.save(); X.translate(0, y); trazo([[-40, 0], [1120, -60]], M.madera2, 26);
  for (let i = 0; i < 6; i++) { const x = 80 + i * 180; hojaR(x, -6 - i * 10, -0.9 + Math.sin(t + i) * 0.05, 150); hojaR(x + 40, 2 - i * 10, 0.7, 130); }
  for (let i = 0; i < n; i++) { const x = 160 + i * 300, yy = 40 - i * 16; cereza(x, yy, 46, 'rosada'); cereza(x + 50, yy + 26, 40, 'rosada'); }
  X.restore();
}
/*ESC*/
const ESC = {
  gancho(f, t) {
    atardecer(t);
    const tR = cuando(f, 'rojas', 0.8);
    if (t > tR) { X.save(); X.globalAlpha = 0.9; ramaRosa(760, t, 0); X.restore(); }
    campesina(780, 1890, t < cuando(f, 'rosadas', 0.6) ? 'senala' : 'sorpresa', t, 0.8, -1);
  },
  huila(f, t) { atardecer(t); letrero(260, 1500, 1, 'HUILA', 1.6); campesina(760, 1890, 'mostrando', t, 0.8, -1); },
  delicada(f, t) { fondoV('#f8dcc4', '#d9a98f'); rr(0, 1650, W, H - 1650, 0, '#4a6a33'); ramaRosa(1180, t, 3); const k = (t - cuando(f, 'cuidado', 0.7)); campesina(540, 1900, k > 0 ? 'mostrando' : 'quieto', t, 0.75, 1); },
  escasa(f, t) {
    fondoV('#3a2420', '#140c09');
    X.save(); X.globalAlpha = 0.25; poli([[420, 0], [660, 0], [820, 1500], [260, 1500]], '#f7d3df'); X.restore();
    elip(540, 1500, 260, 50, 'rgba(0,0,0,0.4)'); rr(380, 1380, 320, 120, 20, '#7a1f3a');
    const k = back((t - f.a) / 0.5); X.save(); X.translate(540, 1240); X.scale(k, k); cereza(0, 0, 140, 'rosada'); X.restore();
  },
  taza(f, t) {
    fondoV('#f8e4d8', '#e0b8a8'); taza(540, 1220, 1.5, '#4a2414', 1, t);
    const a = (t - cuando(f, 'floral', 0.3)) / 0.4, b = (t - cuando(f, 'frutal', 0.5)) / 0.4, c = (t - cuando(f, 'dulce', 0.8)) / 0.4;
    if (a > 0) { X.save(); X.translate(220, 860); X.scale(back(a), back(a)); flor(0, 0, 90, '#f7c7d6'); X.restore(); }
    if (b > 0) { X.save(); X.translate(540, 760); X.scale(back(b), back(b)); fruta(0, 0, 80, 'frutos'); X.restore(); }
    if (c > 0) { X.save(); X.translate(860, 860); X.scale(back(c), back(c)); panela(0, 0, 1.6); X.restore(); }
  },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Rosadas', 300, 640, '#d64f7f', 48, (t - cuando(f, 'rosadas', 0.6)) / 0.35); pildora('No rojas', 760, 640, '#c8372b', 48, (t - cuando(f, 'rojas', 0.8)) / 0.35); sello('¿SABÍAS?', 540, 1120, (t - f.b + 0.9) / 0.5, -0.1, '#b83a2e', 110); },
  huila(f, t) { pildora('Bourbon Rosado', 540, 640, '#d64f7f', 52, (t - cuando(f, 'Bourbon', 0.3)) / 0.35); pildora('Huila, Colombia', 540, 760, M.verde, 46, (t - cuando(f, 'Huila', 0.7)) / 0.35); },
  delicada(f, t) { pildoras(f, t, [['delicada', 'Delicada', 540, 600, '#d64f7f'], ['poco', 'Produce poco', 540, 720, '#d64f7f'], ['cuidado', 'Mucho cuidado', 540, 840, '#d64f7f']]); },
  escasa(f, t) { sello('ESCASA', 540, 720, (t - cuando(f, 'escasa', 0.4)) / 0.5, -0.1, '#d64f7f', 120); pildora('Y muy buscada', 540, 1640, M.dorado, 50, (t - cuando(f, 'buscada', 0.8)) / 0.35); },
  taza(f, t) { pildoras(f, t, [['floral', 'Floral', 220, 1020, '#d64f7f'], ['frutal', 'Frutal', 540, 920, '#c8372b'], ['dulce', 'Muy dulce', 860, 1020, M.dorado]]); },
  comparte(f, t) { hudComparte(f, t, 'Chat cafetero', '¿Bourbon Rosado?', '¡Mira esto!'); },
  origen(f, t) { hudOrigen(f, t); }
};
