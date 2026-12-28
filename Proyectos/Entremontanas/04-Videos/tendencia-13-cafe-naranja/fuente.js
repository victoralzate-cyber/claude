/*GUION*/
let GUION = [
  { id:'gancho', t:"Café con jugo de naranja: suena raro, pero en TikTok todos lo están probando.", clave:['naranja','raro','TikTok'] },
  { id:'uno', t:"En un vaso con hielo pon una cucharada de miel.", clave:['hielo','miel'] },
  { id:'dos', t:"Agrega cien mililitros de jugo de naranja recién exprimido.", clave:['Agrega','naranja','exprimido'] },
  { id:'tres', t:"Termina con un café concentrado frío, despacio por encima.", clave:['Termina','café','despacio'] },
  { id:'tip', t:"Truco: con un café de notas frutales la naranja combina mejor. Revuélvelo antes del primer sorbo.", clave:['Truco','frutales','Revuélvelo'] },
  { id:'comparte', t:"Mándaselo a quien dice que eso no puede saber bien.", clave:['dice','bien'] },
  { id:'origen', t:"Y si quieres el recetario completo con café, comenta RECETAS.", clave:['RECETAS'] }
];
/*ELEM*/
const PAL_CTA = 'RECETAS';
// ---------- cámara y utilería a escala real (comunes a las tendencias 11 a 14) ----------
// Escala del mundo: la campesina a s=0.6 mide ≈ 400 px (1,6 m) con los pies en y=1880 → 1 m ≈ 250 px.
// La cámara acerca o aleja TODA la escena, así la campesina y los objetos guardan siempre la misma proporción.
const PISO = 1560, MESA = 1690;
let CAMZ = 1;
function camara(t, f, A, B) { const k = ease(cl((t - f.a) / Math.max(f.b - f.a, 0.1))); const z = A[0] + (B[0] - A[0]) * k; let fx = A[1] + (B[1] - A[1]) * k, fy = A[2] + (B[2] - A[2]) * k;
  fx = Math.min(Math.max(fx, 540 / z), W - 540 / z); fy = Math.min(Math.max(fy, 960 / z), 1920 - 960 / z); CAMZ = z;
  X.save(); X.translate(540, 960); X.scale(z, z); X.translate(-fx, -fy); }
// tomas: general, plano medio (cuerpo entero), medio corto (mesa + ella), primer plano de la mesa
// medida real: pared hasta 1560 (unión con el piso), 1 m = 250 px. El plano más abierto muestra ~4,4 m de alto, nunca más.
const T_GEN = [1.75, 450, 1371], T_GEN2 = [1.9, 460, 1400], T_MED = [2.2, 480, 1450], T_MC = [2.5, 480, 1520], T_MC2 = [2.3, 480, 1500], T_PP = [2.8, 500, 1585], T_PP2 = [3.0, 500, 1600];
// ventana a escala: alféizar a 1 m, dintel a 2,1 m
function ventana(x0, w, pais, t) { const y0 = PISO - 525, h = 275; rr(x0 - 14, y0 - 14, w + 28, h + 28, 8, '#6a4330'); X.save(); X.beginPath(); X.rect(x0, y0, w, h); X.clip(); pais(x0, y0, w, h, t); X.restore(); rr(x0 + w / 2 - 4, y0, 8, h, 0, '#6a4330'); rr(x0, y0 + h / 2 - 4, w, 8, 0, '#6a4330'); rr(x0 - 26, y0 + h + 10, w + 52, 14, 4, '#8a5a3c'); }
// mesa de 0,75 m (190 px) y 1,45 m de ancho
function mesa(x = 380, w = 360, c = '#8a5a3c', c2 = '#6a4330') { elip(x, 1884, w * 0.6, 16, 'rgba(0,0,0,0.22)'); rr(x - w / 2, MESA, w, 22, 6, c); rr(x - w / 2 + 20, MESA + 22, 14, 1880 - MESA - 22, 4, c2); rr(x + w / 2 - 34, MESA + 22, 14, 1880 - MESA - 22, 4, c2); return MESA; }
function mantel(x = 380, w = 360, c = '#f4efe4', c2 = '#c8372b') { rr(x - w / 2 - 6, MESA - 3, w + 12, 40, 6, c); for (let i = 0; i < w + 12; i += 24) rr(x - w / 2 - 6 + i, MESA + 30, 12, 10, 2, c2); }
// vaso alto (≈ 15 cm): s=0.14 → 73 px de alto
function vaso(x, y, s, capas, hielo, t) { X.save(); X.translate(x, y); X.scale(s, s); elip(0, 4, 110, 18, 'rgba(0,0,0,0.18)'); const A = 520, an = h => 88 + 14 * h / A;
  poli([[-102, -A], [102, -A], [88, 0], [-88, 0]], 'rgba(225,240,245,0.5)');
  let y0 = 10; capas.forEach(([c, fr]) => { const h = fr * A * 0.9; if (h <= 0.5) return; poli([[-an(y0 + h), -(y0 + h)], [an(y0 + h), -(y0 + h)], [an(y0), -y0], [-an(y0), -y0]], c); y0 += h; });
  if (hielo > 0) [[-40, -110], [34, -190], [-30, -280], [38, -360]].forEach(([a, b], i) => { X.save(); X.globalAlpha = cl(hielo * 4 - i) * 0.85; X.translate(a, b + Math.sin(t * 2 + i) * 3); X.rotate(0.3 + i); rr(-32, -32, 64, 64, 12, 'rgba(235,248,255,0.8)'); rr(-20, -24, 22, 12, 6, '#fff'); X.restore(); });
  X.strokeStyle = 'rgba(255,255,255,0.55)'; X.lineWidth = 12; X.lineCap = 'round'; X.beginPath(); X.moveTo(-74, -490); X.lineTo(-64, -40); X.stroke(); rr(-104, -A - 6, 208, 12, 6, 'rgba(200,220,228,0.95)'); X.restore(); }
// jarrita de vidrio con café (≈ 12 cm)
function jarrita(x, y, s, rot, col = '#3b1d0e', nivel = 0.6) { X.save(); X.translate(x, y); X.rotate(rot); X.scale(s, s); poli([[-70, -200], [70, -200], [80, 0], [-80, 0]], 'rgba(225,240,245,0.65)'); if (nivel > 0) poli([[-66 - 10 * nivel, -200 * nivel], [66 + 10 * nivel, -200 * nivel], [76, -6], [-76, -6]], col); poli([[-70, -200], [-112, -222], [-70, -178]], 'rgba(225,240,245,0.65)'); X.strokeStyle = 'rgba(200,215,222,0.95)'; X.lineWidth = 16; X.beginPath(); X.ellipse(94, -100, 34, 56, 0, -1.4, 1.4); X.stroke(); X.restore(); }
function chorro(x0, y0, x1, y1, t, col = '#3b1d0e', w = 3) { X.strokeStyle = col; X.lineWidth = w; X.lineCap = 'round'; X.beginPath(); X.moveTo(x0, y0); X.quadraticCurveTo(x0 + Math.sin(t * 9) * 0.8, (y0 + y1) / 2, x1, y1); X.stroke(); }
function cuchara(x, y, s, rot) { X.save(); X.translate(x, y); X.rotate(rot); X.scale(s, s); rr(0, -8, 220, 16, 8, '#b9bec6'); X.fillStyle = '#c8ccd3'; X.beginPath(); X.ellipse(-30, 0, 40, 26, 0, 0, Math.PI * 2); X.fill(); X.restore(); }
// bolsa de café a escala (≈ 25 cm): s=0.27
function bolsaMesa(x, i) { bolsa(x, MESA, BOLSAS[i][0], 0.27, ''); }
function lluviaDe(t, x0, y0, w, h, n, col) { X.save(); X.beginPath(); X.rect(x0, y0, w, h); X.clip(); X.strokeStyle = col; X.lineWidth = 2; for (let i = 0; i < n; i++) { const x = x0 + hash(i) * w, y = y0 + ((hash(i + 7) * h + t * 600) % h); X.beginPath(); X.moveTo(x, y); X.lineTo(x - 6, y + 26); X.stroke(); } X.restore(); }
// verter desde una jarrita: el pico queda justo en (tx, ty)
function verter(tx, ty, y1, s, rot, col, nivel, t, w = 3) { const px = -112 * s, py = -222 * s, ox = px * Math.cos(rot) - py * Math.sin(rot), oy = px * Math.sin(rot) + py * Math.cos(rot); jarrita(tx - ox, ty - oy, s, rot, col, nivel); chorro(tx, ty, tx, y1, t, col, w); }
function mata(x, y, t, s = 1) { X.save(); X.translate(x, y); X.scale(s, s); poli([[-50, 0], [50, 0], [62, -100], [-62, -100]], '#a8552f'); for (let i = 0; i < 7; i++) { X.save(); X.translate(0, -100); X.rotate(-1.2 + i * 0.4 + Math.sin(t + i) * 0.03); X.fillStyle = i % 2 ? '#3f6b2f' : '#4f7a35'; X.beginPath(); X.ellipse(0, -70, 18, 70, 0, 0, Math.PI * 2); X.fill(); X.restore(); } X.restore(); }
// frasco pequeño con etiqueta (≈ 10 cm): alto 40 px
function frasquito(x, y, col, tapa, etq) { rr(x - 15, y - 40, 30, 40, 6, 'rgba(225,240,245,0.7)'); rr(x - 13, y - 30, 26, 28, 5, col); rr(x - 16, y - 46, 32, 9, 3, tapa); if (etq) { rr(x - 12, y - 26, 24, 10, 2, '#f4efe4'); } }

function huerta(t) {
  const g = X.createLinearGradient(0, 700, 0, 1500); g.addColorStop(0, '#9fd3ea'); g.addColorStop(1, '#f4ecd2'); X.fillStyle = g; X.fillRect(0, 0, W, 1560); circ(280, 960, 34, '#fff3c4');
  X.fillStyle = '#9ab88a'; X.beginPath(); X.moveTo(0, 1440); X.quadraticCurveTo(250, 1380, 520, 1430); X.quadraticCurveTo(760, 1390, 1080, 1440); X.lineTo(1080, 1560); X.lineTo(0, 1560); X.fill();
  // naranjos lejanos (pequeños por la distancia)
  [[120, 1480, 0.22], [330, 1470, 0.2], [560, 1478, 0.22], [790, 1472, 0.2]].forEach(([x, y, s], i) => naranjo(x, y, s, t + i));
  X.fillStyle = '#7aa05a'; X.beginPath(); X.moveTo(0, 1500); X.quadraticCurveTo(500, 1470, 1080, 1505); X.lineTo(1080, 1580); X.lineTo(0, 1580); X.fill();
  // naranjo cercano de 2,6 m, detrás de la campesina
  naranjo(790, 1590, 1, t);
  X.fillStyle = '#8ab06a'; X.fillRect(0, 1560, W, 400); for (let i = 0; i < 40; i++) trazo([[hash(i) * W, 1580 + hash(i + 3) * 330], [hash(i) * W + 5, 1566 + hash(i + 3) * 330]], '#6f9a50', 3);
  canasta(150, 1880);
}
// naranjo de unos 3 m
function naranjo(x, y, s, t) { X.save(); X.translate(x, y); X.scale(s, s); rr(-16, -300, 32, 300, 10, '#7a5a3a'); X.fillStyle = '#3f7a35'; X.beginPath(); X.ellipse(0, -460, 230, 200, 0, 0, Math.PI * 2); X.fill(); X.fillStyle = '#4f8a3f'; X.beginPath(); X.ellipse(-50, -500, 150, 120, 0, 0, Math.PI * 2); X.fill();
  for (let i = 0; i < 16; i++) circ(-180 + hash(i) * 360, -600 + hash(i + 9) * 300, 13, '#f08a24'); X.restore(); }
function canasta(x, y) { elip(x, y + 2, 70, 10, 'rgba(0,0,0,0.2)'); poli([[x - 60, y - 70], [x + 60, y - 70], [x + 48, y], [x - 48, y]], '#b8864a'); for (let i = 0; i < 5; i++) trazo([[x - 56 + i * 3, y - 60 + i * 13], [x + 56 - i * 3, y - 60 + i * 13]], '#9a6e38', 3);
  for (let i = 0; i < 6; i++) circ(x - 40 + (i % 3) * 40, y - 78 - Math.floor(i / 3) * 14, 13, '#f08a24'); X.strokeStyle = '#9a6e38'; X.lineWidth = 6; X.beginPath(); X.ellipse(x, y - 70, 60, 46, 0, Math.PI, 0); X.stroke(); }
function naranjaMesa(x, partida) { if (partida) { X.fillStyle = '#f08a24'; X.beginPath(); X.ellipse(x, MESA - 4, 13, 8, 0, Math.PI, 0); X.fill(); elip(x, MESA - 5, 11, 3, '#f7c56a'); } else { circ(x, MESA - 12, 12, '#f08a24'); circ(x + 2, MESA - 23, 2, '#4f7a35'); } }
function exprimidor(x) { elip(x, MESA - 3, 26, 6, '#f4efe4'); poli([[x - 24, MESA - 4], [x + 24, MESA - 4], [x + 16, MESA - 16], [x - 16, MESA - 16]], '#f4efe4'); poli([[x - 10, MESA - 16], [x + 10, MESA - 16], [x, MESA - 34]], '#e6dccb'); }
const JUGO = '#f5a623', MIELC = '#d99a1a', CAFE = '#3b1d0e';
/*ESC*/
const ESC = {
  gancho(f, t) { camara(t, f, T_GEN, T_GEN2); huerta(t); mesa(); naranjaMesa(290, 0); naranjaMesa(318, 1); vaso(400, MESA, 0.14, [[MIELC, 0.06], [JUGO, 0.45], [CAFE, 0.3]], 1, t); bolsaMesa(500, 3); campesina(640, 1880, 'senala', t, 0.6, -1); X.restore(); },
  uno(f, t) { camara(t, f, T_PP, T_PP2); huerta(t); mesa(); frasquito(340, MESA, MIELC, '#c8372b', 1); const k = ease(cl((t - cuando(f, 'miel', 0)) / 1)); vaso(430, MESA, 0.14, [[MIELC, 0.06 * k]], cl((t - f.a) / 0.6), t);
    if (k > 0 && k < 1) { cuchara(440, MESA - 90, 0.15, 0.2); chorro(431, MESA - 88, 431, MESA - 12, t, MIELC, 2.5); } campesina(640, 1880, 'mostrando', t, 0.6, -1); X.restore(); },
  dos(f, t) { camara(t, f, T_MC, T_MC2); huerta(t); mesa(); exprimidor(300); naranjaMesa(250, 1); const k = ease(cl((t - cuando(f, 'Agrega', 0)) / 1.4));
    vaso(400, MESA, 0.14, [[MIELC, 0.06], [JUGO, 0.45 * k]], 1, t); if (k > 0 && k < 1) verter(400, MESA - 92, MESA - 14, 0.3, -1.0, JUGO, 0.55 - 0.3 * k, t, 3.5); campesina(640, 1880, 'mostrando', t, 0.6, -1); X.restore(); },
  tres(f, t) { camara(t, f, T_PP2, [3.0, 480, 1600]); huerta(t); mesa(); const k = ease(cl((t - cuando(f, 'café', 0)) / 2.2));
    vaso(420, MESA, 0.14, [[MIELC, 0.06], [JUGO, 0.45], [CAFE, 0.3 * k]], 1, t); if (k < 1) verter(420, MESA - 92, MESA - 50, 0.3, -1.05, CAFE, 0.6 - 0.4 * k, t, 2.5); else jarrita(500, MESA, 0.3, 0, CAFE, 0.2); campesina(640, 1880, 'quieto', t, 0.6, -1); X.restore(); },
  tip(f, t) { camara(t, f, T_MED, T_GEN2); huerta(t); mesa(); naranjaMesa(290, 0); vaso(390, MESA, 0.14, [[MIELC, 0.06], [JUGO, 0.45], [CAFE, 0.3]], 1, t); bolsaMesa(490, 3); campesina(640, 1880, t > cuando(f, 'Revuélvelo', 0) ? 'celebra' : 'mostrando', t, 0.6, -1); X.restore(); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Café + naranja', 540, 640, M.rojo, 54, (t - cuando(f, 'naranja', 0.2)) / 0.35); pildora('¿Raro? Pruébalo', 540, 760, M.dorado, 46, (t - cuando(f, 'raro', 0.1)) / 0.35); },
  uno(f, t) { pildoras(f, t, [['hielo', '1 · Vaso con hielo', 540, 560, M.rojo], ['miel', '1 cucharada de miel', 540, 680, M.dorado]], 46); },
  dos(f, t) { pildoras(f, t, [['Agrega', '2 · Jugo de naranja', 540, 560, M.rojo], ['exprimido', '100 ml, recién exprimido', 540, 680, M.verde]], 44); },
  tres(f, t) { pildoras(f, t, [['Termina', '3 · Café concentrado frío', 540, 560, M.rojo], ['despacio', 'Despacio, por encima', 540, 680, M.dorado]], 44); },
  tip(f, t) { pildora('TRUCO', 540, 560, M.rojo, 52, (t - cuando(f, 'Truco', 0)) / 0.35); pildora('Café frutal + naranja', 540, 680, M.verde, 44, (t - cuando(f, 'frutales', 0)) / 0.35); pildora('Revuelve antes de tomar', 540, 800, M.dorado, 42, (t - cuando(f, 'Revuélvelo', 0)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Café con naranja', '¿Eso sabe bien? 🤔', 'Sabe increíble'); },
  origen(f, t) { hudOrigen(f, t); }
};