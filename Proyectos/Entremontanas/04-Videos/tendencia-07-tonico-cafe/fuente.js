/*GUION*/
let GUION = [
  { id:'gancho', t:"El tónico de café es la bebida fría que todos están probando. Te enseño a hacerlo.", clave:['tónico','fría','probando'] },
  { id:'uno', t:"Uno: llena un vaso alto con hielo hasta arriba.", clave:['Uno','hielo','arriba'] },
  { id:'dos', t:"Dos: agrega agua tónica bien fría, hasta dos tercios del vaso.", clave:['Dos','tónica','tercios'] },
  { id:'tres', t:"Tres: vierte un café concentrado muy despacio, sobre una cuchara.", clave:['Tres','concentrado','despacio','cuchara'] },
  { id:'capas', t:"Así se forman las capas. Termina con una rodaja de naranja.", clave:['capas','naranja'] },
  { id:'tip', t:"Tip: un café natural, frutal, combina perfecto con las burbujas.", clave:['natural','frutal','burbujas'] },
  { id:'comparte', t:"Guárdalo y mándaselo a quien no suelta el café ni con calor.", clave:['Guárdalo','calor'] },
  { id:'origen', t:"Y si quieres la guía de café frío en casa, comenta FRÍO.", clave:['FRIO'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der", "uno": "grande", "tip": "pequena"};
const PAL_CTA = 'FRIO';
// ---------- terraza al atardecer, montañas al fondo ----------
function terraza(t) {
  degradado('#f2a65e', '#f6d9a4', 0, 1000); sol(760, 720 + Math.sin(t * 0.3) * 6, 110, t);
  capaMontana(0, 1050, W, '#b9775a', 90); capaMontana(0, 1100, W, '#8a5a48', 60); capaMontana(0, 1160, W, '#5c4a3a', 40);
  degradado('#e7c28f', '#d9ae78', 1160, 1400);
  for (let x = 30; x < W; x += 110) rr(x, 1060, 22, 300, 6, M.madera2);
  rr(0, 1040, W, 34, 12, M.madera); rr(0, 1230, W, 22, 8, M.madera2);
  [[120, 1060], [960, 1060]].forEach(([x, y], i) => { rr(x - 46, y - 100, 92, 100, 16, '#b8643c'); [-0.9, -0.4, 0.1, 0.6, 1.0].forEach((a, j) => hojaAncha(x, y - 100, a - 1.57 + Math.sin(t * 1.2 + i + j) * 0.06, 80 + j * 5, '#4f7a35')); });
  rr(0, 1380, W, 44, 0, M.madera); rr(0, 1424, W, 520, 0, '#7a5137'); for (let x = 0; x < W; x += 180) rr(x, 1424, 6, 520, 0, '#6a452e');
}
function capaMontana(x, y, w, c, amp) { X.fillStyle = c; X.beginPath(); X.moveTo(x, y); for (let i = 0; i <= w; i += 8) X.lineTo(x + i, y - 70 - Math.sin(i * 0.02) * amp - Math.sin(i * 0.05) * amp * 0.3); X.lineTo(x + w, y); X.fill(); }
function chorro(x0, y0, x1, y1, t, col = '#4a2414', w = 16) { X.strokeStyle = col; X.lineWidth = w; X.lineCap = 'round'; X.beginPath(); X.moveTo(x0, y0); X.quadraticCurveTo(x0 + (x1 - x0) * 0.2 + Math.sin(t * 9) * 4, (y0 + y1) / 2, x1, y1); X.stroke(); }
// vaso alto: hielo (0-1), tónica (0-1), café (0-1), naranja (0-1)
function vasoTonico(x, y, s, hielo, tonica, cafe, naranja, t) {
  X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 110, 0.22);
  const A = 520, ancho = h => 90 + 12 * h / A;
  poli([[-102, -A], [102, -A], [90, 0], [-90, 0]], 'rgba(225,240,245,0.45)');
  const ht = tonica * A * 0.66, hc = cafe * A * 0.24;
  if (ht > 0) { poli([[-ancho(ht), -ht], [ancho(ht), -ht], [88, -8], [-88, -8]], '#efe6c0');
    for (let i = 0; i < 22; i++) { const bx = -70 + hash(i) * 140, by = -8 - ((hash(i + 40) * ht + t * 120 * (0.5 + hash(i + 3))) % Math.max(ht, 1)); circ(bx, by, 4 + hash(i + 9) * 4, 'rgba(255,255,255,0.75)'); } }
  if (hc > 0) { const y0 = -ht, y1 = -ht - hc; poli([[-ancho(-y1), y1], [ancho(-y1), y1], [ancho(-y0), y0 + 18], [-ancho(-y0), y0 + 18]], '#3b1d0e');
    poli([[-ancho(-y0), y0 + 18], [ancho(-y0), y0 + 18], [ancho(-y0), y0 + 40], [-ancho(-y0), y0 + 40]], 'rgba(120,70,35,0.55)'); }
  if (hielo > 0) [[-40, -120], [35, -200], [-30, -290], [40, -370], [-35, -440], [30, -500]].forEach(([a, b], i) => { X.save(); X.globalAlpha = cl(hielo * 6 - i); X.translate(a, b + Math.sin(t * 2 + i) * 3); X.rotate(0.3 + i); rr(-34, -34, 68, 68, 12, 'rgba(235,248,255,0.72)'); rr(-22, -26, 24, 14, 6, '#fff'); X.restore(); });
  trazo([[-75, -490], [-66, -40]], 'rgba(255,255,255,0.5)', 12);
  if (naranja > 0) { const k = back(cl(naranja)); X.save(); X.translate(80, -A + 10); X.scale(k, k); X.rotate(0.5); circ(0, 0, 70, '#e8862a'); circ(0, 0, 60, '#f7c56a'); for (let i = 0; i < 8; i++) trazo([[0, 0], [Math.cos(i * 0.785) * 58, Math.sin(i * 0.785) * 58]], '#e8a23a', 4); X.restore(); }
  X.restore();
}
function botellaTonica(x, y, s, rot = 0) { X.save(); X.translate(x, y); X.rotate(rot); X.scale(s, s); rr(-60, -260, 120, 260, 26, 'rgba(120,180,150,0.85)'); rr(-26, -360, 52, 110, 14, 'rgba(120,180,150,0.85)'); rr(-30, -380, 60, 28, 8, '#c9a447'); rr(-60, -190, 120, 90, 0, M.crema); txt('TÓNICA', 0, -138, 26, M.verde, 900); trazo([[-40, -240], [-40, -30]], 'rgba(255,255,255,0.5)', 10); X.restore(); }
function jarrita(x, y, s, rot = 0) { X.save(); X.translate(x, y); X.rotate(rot); X.scale(s, s); rr(-70, -150, 140, 150, 24, '#f3efe6'); rr(-70, -150, 140, 30, 12, '#3b1d0e'); X.strokeStyle = '#f3efe6'; X.lineWidth = 18; X.beginPath(); X.arc(80, -80, 38, -1.3, 1.3); X.stroke(); X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { terraza(t); vasoTonico(360, 1420, 1.0, 1, 1, 1, 1, t); campesina(820, 1880, t < cuando(f, 'probando', 0.3) ? 'sorpresa' : 'senala', t, 0.78, -1); },
  uno(f, t) { terraza(t); vasoTonico(420, 1620, 1.0, ease((t - cuando(f, 'hielo', 0.1)) / 1.2), 0, 0, 0, t); campesina(840, 1880, 'mostrando', t, 0.62, -1); },
  dos(f, t) {
    terraza(t); const tt = cuando(f, 'tónica', 0.1), k = ease((t - tt) / 2.2);
    vasoTonico(420, 1620, 1.0, 1, k, 0, 0, t);
    if (t > tt && k < 1) { botellaTonica(794, 969, 0.9, -1.9); chorro(470, 1080, 430, 1620 - 520 * 0.66 * k, t, 'rgba(240,236,210,0.9)', 14); } else botellaTonica(720, 1620, 0.9);
  },
  tres(f, t) {
    terraza(t); const tc = cuando(f, 'concentrado', 0.1), k = ease((t - tc) / 2.6);
    vasoTonico(420, 1620, 1.0, 1, 1, k, 0, t);
    const ytop = 1620 - 520 * 0.9;
    X.save(); X.translate(430, ytop + 10); X.rotate(-0.35); rr(-8, -10, 16, 150, 8, '#b9bec6'); elip(0, 140, 30, 18, '#b9bec6'); X.restore();
    if (t > tc && k < 1) { jarrita(640, ytop - 60, 0.8, -1.2); chorro(540, ytop - 90, 440, ytop + 40, t, '#3b1d0e', 10); } else jarrita(700, 1620, 0.9);
  },
  capas(f, t) { fondoV('#f6d9a4', '#e9a868'); vasoTonico(540, 1560, 1.75, 1, 1, 1, ease((t - cuando(f, 'naranja', 0.2)) / 0.5), t); campesina(920, 1880, 'senala', t, 0.5, -1); },
  tip(f, t) { terraza(t); bolsa(300, 1420, BOLSAS[3][0], 1.15, BOLSAS[3][1]); vasoTonico(640, 1420, 1.0, 1, 1, 1, 1, t); campesina(900, 1880, t > cuando(f, 'burbujas', 0.3) ? 'celebra' : 'quieto', t, 0.6, -1); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Tónico de café', 540, 600, M.verde, 54, (t - cuando(f, 'tónico', 0.3)) / 0.35); sello('TENDENCIA', 640, 740, (t - cuando(f, 'probando', 0.3)) / 0.5, -0.1, M.rojo, 84); },
  uno(f, t) { pildora('PASO 1', 540, 600, M.rojo, 54, (t - f.a) / 0.35); pildora('Vaso alto', 540, 740, M.verde, 46, (t - cuando(f, 'Uno', 0.6)) / 0.35); pildora('Hielo hasta arriba', 540, 860, M.dorado, 42, (t - cuando(f, 'arriba', 0.2)) / 0.35); },
  dos(f, t) { pildora('PASO 2', 540, 600, M.rojo, 54, (t - f.a) / 0.35); pildora('Agua tónica fría', 540, 740, M.verde, 46, (t - cuando(f, 'tónica', 0.4)) / 0.35); pildora('2/3 del vaso', 540, 860, M.dorado, 42, (t - cuando(f, 'tercios', 0.3)) / 0.35); },
  tres(f, t) { pildora('PASO 3', 540, 600, M.rojo, 54, (t - f.a) / 0.35); pildora('Café concentrado', 540, 720, M.verde, 46, (t - cuando(f, 'concentrado', 0.4)) / 0.35); pildora('Despacio, sobre una cuchara', 540, 830, M.dorado, 40, (t - cuando(f, 'cuchara', 0.2)) / 0.35); },
  capas(f, t) { const k = (t - cuando(f, 'capas', 0.2)) / 0.35; pildora('Café', 250, 840, M.cafe, 46, k); pildora('Tónica', 250, 1160, M.verde, 46, k - 0.6); pildora('+ naranja', 760, 560, M.dorado, 46, (t - cuando(f, 'naranja', 0.3)) / 0.35); },
  tip(f, t) { pildoras(f, t, [['natural', 'Castillo Natural', 540, 600, M.rojo], ['frutal', 'Frutal', 540, 720, M.dorado], ['burbujas', 'Pareja perfecta', 540, 840, M.verde]], 46); },
  comparte(f, t) { hudComparte(f, t, 'Receta de verano', '¿Café con tónica?', 'Pruébalo, es otro nivel'); pildora('Guárdalo', 430, 1680, M.verde, 46, (t - cuando(f, 'Guárdalo', 0.2)) / 0.35); },
  origen(f, t) { hudOrigen(f, t); }
};
