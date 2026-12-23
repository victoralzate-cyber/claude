/*GUION*/
let GUION = [
  { id:'gancho', t:"Deja de pagar caro por café frío: el cold brew se hace en casa en tres pasos.", clave:['caro','cold','brew','tres'] },
  { id:'uno', t:"Uno: muele el café grueso, como sal marina.", clave:['Uno','grueso','sal'] },
  { id:'dos', t:"Dos: mezcla una parte de café por ocho de agua fría.", clave:['Dos','una','ocho','fría'] },
  { id:'tres', t:"Tres: tápalo y déjalo reposar en la nevera de doce a dieciocho horas.", clave:['Tres','tápalo','doce'] },
  { id:'cuela', t:"Cuélalo, sírvelo con hielo y listo: suave y menos amargo.", clave:['Cuélalo','hielo','suave','amargo'] },
  { id:'comparte', t:"Guárdalo para el fin de semana y mándaselo a quien vive pidiendo café frío.", clave:['Guárdalo','frío'] },
  { id:'origen', t:"Y si quieres la guía completa de café frío, comenta FRÍO.", clave:['FRIO'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der", "uno": "grande", "cuela": "medio"};
const PAL_CTA = 'FRIO';
// ---------- cocina con sol de tarde ----------
function cocinaSol(t) {
  degradado('#f8dc9c', '#f1b56a', 0, 1400);
  rr(560, 520, 420, 480, 26, M.madera); rr(582, 542, 376, 436, 16, '#bfe3ef');
  X.save(); X.beginPath(); X.rect(582, 542, 376, 436); X.clip(); sol(770, 700, 62, t); capaMontana(582, 958, 376, '#7fa06a', 40); X.restore();
  rr(762, 542, 14, 436, 0, M.madera); rr(582, 752, 376, 14, 0, M.madera);
  trazo([[170, 0], [170, 170]], M.madera2, 6); poli([[110, 170], [230, 170], [210, 250], [130, 250]], '#b8643c'); [[-0.9, 90], [-0.4, 110], [0.3, 100], [0.9, 80]].forEach(([a, l]) => hojaAncha(170, 180, a - 1.57, l, '#4f7a35'));
  rr(0, 1380, W, 44, 0, M.madera); rr(0, 1424, W, 520, 0, '#d9784a');
  for (let y = 1424; y < H; y += 90) for (let x = ((y / 90) % 2) * 60; x < W; x += 120) rr(x + 4, y + 4, 112, 82, 10, '#cf6c40');
}
function capaMontana(x, y, w, c, amp) { X.fillStyle = c; X.beginPath(); X.moveTo(x, y); for (let i = 0; i <= w; i += 8) X.lineTo(x + i, y - 70 - Math.sin(i * 0.02) * amp - Math.sin(i * 0.05) * amp * 0.3); X.lineTo(x + w, y); X.fill(); }
// frasco de vidrio: cafe (0-1) molido en el fondo, agua (0-1) encima, tapa
function frasco(x, y, s, cafe, agua, tapa = 0, rot = 0) {
  X.save(); X.translate(x, y); X.rotate(rot); X.scale(s, s); if (!rot) sombraSuelo(0, 0, 130, 0.22);
  rr(-115, -340, 230, 340, 40, 'rgba(225,240,245,0.55)');
  const hc = cafe * 90, ha = agua * 210;
  if (ha > 0 && rot) rr(-104, -330, 208, ha * 0.6, 30, 'rgba(70,34,18,0.92)');   // al servir, el líquido corre hacia la boca
  else if (ha > 0) rr(-104, -10 - hc - ha, 208, ha + hc, 30, cafe > 0 ? 'rgba(70,34,18,0.88)' : 'rgba(150,200,225,0.7)');
  if (hc > 0) { rr(-104, -10 - hc, 208, hc, 30, '#4b2c18'); for (let i = 0; i < 24; i++) circ(-90 + hash(i) * 180, -20 - hash(i + 4) * (hc - 16), 5, '#3a2112'); }
  trazo([[-80, -300], [-80, -60]], 'rgba(255,255,255,0.55)', 12);
  rr(-96, -362, 192, 26, 8, 'rgba(225,240,245,0.8)');
  if (tapa > 0) { X.save(); X.translate(0, -(1 - ease(tapa)) * 120); rr(-108, -392, 216, 42, 12, M.dorado); rr(-108, -364, 216, 10, 4, '#9a7f34'); X.restore(); }
  X.restore();
}
function vasoHielo(x, y, s, lleno, t, conHielo = 1) {
  X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 110, 0.2);
  poli([[-100, -360], [100, -360], [82, 0], [-82, 0]], 'rgba(225,240,245,0.55)');
  const h = lleno * 330; if (h > 0) poli([[-82 - 18 * h / 360, -h], [82 + 18 * h / 360, -h], [80, -8], [-80, -8]], '#4a2414');
  if (conHielo) [[-36, -250], [34, -210], [-14, -150], [40, -300]].forEach(([a, b], i) => { X.save(); X.translate(a, b + Math.sin(t * 2 + i) * 4); X.rotate(0.3 + i); rr(-32, -32, 64, 64, 12, 'rgba(235,248,255,0.75)'); rr(-20, -24, 22, 14, 6, 'rgba(255,255,255,0.9)'); X.restore(); });
  trazo([[50, -420], [10, -60]], M.rojo, 16);
  X.restore();
}
function reloj(x, y, r, vueltas, apar) {
  if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.scale(k, k);
  circ(0, 0, r + 14, M.madera); circ(0, 0, r, M.crema);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; trazo([[Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8], [Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92]], M.cafe, 6); }
  const ah = vueltas * 6.28 / 12 * 6 - 1.57, am = vueltas * 6.28 * 6 - 1.57;
  trazo([[0, 0], [Math.cos(ah) * r * 0.5, Math.sin(ah) * r * 0.5]], M.tinta, 12); trazo([[0, 0], [Math.cos(am) * r * 0.75, Math.sin(am) * r * 0.75]], M.rojo, 8); circ(0, 0, 10, M.tinta);
  X.restore();
}
function etiquetaPrecio(x, y, apar, s) {
  if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.rotate(0.18); X.scale(k, k);
  poli([[-110, -50], [80, -50], [120, 0], [80, 50], [-110, 50]], M.crema); circ(86, 0, 10, M.dorado); txt(s, -16, 4, 54, M.rojo, 900); X.restore();
}
function colador(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); X.fillStyle = '#b9bec6'; X.beginPath(); X.ellipse(0, 0, 120, 90, 0, 0, Math.PI); X.fill(); X.strokeStyle = 'rgba(90,95,105,0.5)'; X.lineWidth = 3; for (let i = -100; i <= 100; i += 20) { X.beginPath(); X.moveTo(i, 0); X.lineTo(i * 0.8, 70); X.stroke(); } rr(-128, -12, 256, 20, 10, '#8c9096'); rr(120, -10, 170, 18, 9, '#8c9096'); X.restore(); }
function chorro(x0, y0, x1, y1, t, col = '#4a2414', w = 16) { X.strokeStyle = col; X.lineWidth = w; X.lineCap = 'round'; X.beginPath(); X.moveTo(x0, y0); X.quadraticCurveTo(x0 + (x1 - x0) * 0.2 + Math.sin(t * 9) * 4, (y0 + y1) / 2, x1, y1); X.stroke(); }
function granosGruesos(x, y, apar) { if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.scale(k, k); elip(0, 30, 250, 70, 'rgba(0,0,0,0.2)'); elip(0, 14, 250, 70, M.crema); for (let i = 0; i < 26; i++) { const a = hash(i + 3) * 6.28, r = Math.sqrt(hash(i * 5 + 1)) * 190; elip(Math.cos(a) * r, 8 + Math.sin(a) * r * 0.26 - (1 - r / 190) * 30, 22, 17, i % 3 ? '#5a341d' : '#4b2c18', hash(i) * 3); } X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { cocinaSol(t); vasoHielo(300, 1400, 0.95, 0.85, t); campesina(820, 1880, t < cuando(f, 'casa', 0.6) ? 'senala' : 'celebra', t, 0.8, -1); },
  uno(f, t) { fondoV('#f6e6c4', '#dcc092'); granosGruesos(540, 1150, (t - cuando(f, 'grueso', 0.4)) / 0.4); molino(300, 1720, 1.1, t, 1); campesina(830, 1880, 'mostrando', t, 0.7, -1); },
  dos(f, t) {
    cocinaSol(t); const tc = cuando(f, 'una', 0.3), ta = cuando(f, 'ocho', 0.6);
    const cafe = ease((t - tc) / 0.6), agua = ease((t - ta) / 1.4);
    frasco(540, 1400, 1.2, cafe, agua);
    if (t > ta && agua < 1) chorro(700, 860, 560, 1400 - 1.2 * (10 + 90 * cafe + 210 * agua), t, 'rgba(150,200,225,0.9)', 22);
    if (t > ta) { X.save(); X.translate(760, 820); X.rotate(-0.9); rr(-60, -90, 120, 180, 24, 'rgba(225,240,245,0.8)'); X.restore(); }
  },
  tres(f, t) { cocinaSol(t); oscurecer(0.25 * ease((t - f.a) / 0.6)); frasco(330, 1400, 1.1, 1, 1, (t - cuando(f, 'tápalo', 0.3)) / 0.5); },
  cuela(f, t) {
    cocinaSol(t); const p = ease((t - f.a) / 0.5), ll = ease((t - f.a - 0.4) / 2.2);
    frasco(400, 860, 0.8, 0, 1 - ll * 0.6, 0, 1.9 * p);
    colador(680, 1080, 0.8); if (p > 0.9 && ll < 1) chorro(662, 945, 690, 1110, t);
    vasoHielo(680, 1400, 1, 0.9 * ll, t); campesina(220, 1880, t > cuando(f, 'suave', 0.7) ? 'celebra' : 'quieto', t, 0.62, 1);
  },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { etiquetaPrecio(330, 900, (t - cuando(f, 'caro', 0.2)) / 0.35, '$$$'); marcaX(420, 860, (t - cuando(f, 'cold', 0.4)) / 0.35); pildora('Cold brew en casa', 540, 640, M.verde, 50, (t - cuando(f, 'casa', 0.6)) / 0.35); sello('3 PASOS', 540, 1180, (t - cuando(f, 'tres', 0.8)) / 0.5, -0.1, M.rojo, 110); },
  uno(f, t) { pildora('PASO 1', 540, 600, M.rojo, 54, (t - f.a) / 0.35); pildora('Molienda gruesa', 540, 760, M.verde, 46, (t - cuando(f, 'grueso', 0.4)) / 0.35); pildora('Como sal marina', 540, 880, M.dorado, 42, (t - cuando(f, 'sal', 0.6)) / 0.35); },
  dos(f, t) { pildora('PASO 2', 540, 600, M.rojo, 54, (t - f.a) / 0.35); pildora('1 de café : 8 de agua', 540, 740, M.verde, 46, (t - cuando(f, 'ocho', 0.6)) / 0.35); pildora('Agua fría', 540, 860, M.dorado, 42, (t - cuando(f, 'fría', 0.8)) / 0.35); },
  tres(f, t) { pildora('PASO 3', 540, 600, M.rojo, 54, (t - f.a) / 0.35); const td = cuando(f, 'doce', 0.6); reloj(780, 1000, 150, Math.max(0, t - td) * 0.8, (t - td + 0.2) / 0.4); pildora('12 a 18 horas', 780, 1240, M.verde, 44, (t - td) / 0.35); },
  cuela(f, t) { pildoras(f, t, [['hielo', 'Con hielo', 540, 600, M.verde], ['suave', 'Suave', 540, 720, M.dorado], ['amargo', 'Menos amargo', 540, 840, M.rojo]], 46); },
  comparte(f, t) { hudComparte(f, t, 'Plan del finde', '¿Y ese café frío?', '¡Lo hice en casa!'); pildora('Guárdalo', 430, 1680, M.verde, 46, (t - cuando(f, 'Guárdalo', 0.2)) / 0.35); },
  origen(f, t) { hudOrigen(f, t); }
};
