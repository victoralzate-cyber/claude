/*GUION*/
let GUION = [
  { id:'gancho', t:"Café con agua de coco: solo dos ingredientes, y es de lo más refrescante.", clave:['coco','dos','refrescante'] },
  { id:'uno', t:"Llena un vaso con hielo.", clave:['vaso','hielo'] },
  { id:'dos', t:"Agrega ciento cincuenta mililitros de agua de coco bien fría.", clave:['Agrega','coco','fría'] },
  { id:'tres', t:"Encima, despacio, sesenta mililitros de café concentrado frío.", clave:['Encima','despacio','café'] },
  { id:'tip', t:"Truco: usa agua de coco natural, sin azúcar, y un café frutal como el Castillo Natural.", clave:['Truco','natural','azúcar','Castillo'] },
  { id:'comparte', t:"Mándaselo a quien ya está pensando en playa.", clave:['playa'] },
  { id:'origen', t:"Y si quieres más recetas frías con café, comenta FRÍO.", clave:['FRIO'] }
];
/*ELEM*/
const PAL_CTA = 'FRIO';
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

function playa(t) {
  // horizonte a la altura de los ojos (≈1,5 m): y ≈ 1500
  const g = X.createLinearGradient(0, 700, 0, 1480); g.addColorStop(0, '#7fcbea'); g.addColorStop(1, '#e3f4fa'); X.fillStyle = g; X.fillRect(0, 0, W, 1480);
  circ(740, 1000, 36, '#fff3c4'); for (let i = 0; i < 3; i++) { X.save(); X.globalAlpha = 0.8; elip(200 + i * 220 + Math.sin(t * 0.3 + i) * 10, 920 + i * 50, 60, 14, '#fff'); X.restore(); }
  X.fillStyle = '#2a9fc2'; X.fillRect(0, 1470, W, 100); for (let i = 0; i < 4; i++) { const y = 1484 + i * 20; X.strokeStyle = 'rgba(255,255,255,0.45)'; X.lineWidth = 2; X.beginPath(); for (let x = 0; x <= W; x += 16) { const yy = y + Math.sin(x * 0.05 + t * 2 + i) * 2; x ? X.lineTo(x, yy) : X.moveTo(x, yy); } X.stroke(); }
  X.fillStyle = '#f1dca8'; X.fillRect(0, 1560, W, 400); X.fillStyle = '#e8cf95'; X.fillRect(0, 1560, W, 14);
  // kiosco y palmeras a unos 15 m: se ven pequeños por la distancia
  X.save(); X.translate(130, 1560 - 1430 * 0.42); X.scale(0.42, 0.42); rr(40, 1060, 14, 370, 4, '#7a4e33'); rr(300, 1060, 14, 370, 4, '#7a4e33'); poli([[0, 1080], [354, 1080], [300, 960], [54, 960]], '#c9a05a'); for (let x = 10; x < 354; x += 22) trazo([[x, 1080], [x + 8, 1100]], '#a8823e', 5); X.restore();
  palmera(470, 1566, 0.42, t); palmera(545, 1562, 0.34, t + 1);
  for (let i = 0; i < 18; i++) circ(hash(i) * W, 1600 + hash(i + 3) * 320, 3, '#d8c08a');
}
function palmera(x, y, s, t) { X.save(); X.translate(x, y); X.scale(s, s); X.strokeStyle = '#8a6a44'; X.lineWidth = 30; X.beginPath(); X.moveTo(0, 0); X.quadraticCurveTo(40, -300, -20, -620); X.stroke();
  for (let i = 0; i < 7; i++) { X.save(); X.translate(-20, -620); X.rotate(-2.8 + i * 0.75 + Math.sin(t * 1.2 + i) * 0.05); X.fillStyle = i % 2 ? '#3f8a3a' : '#4f9a45'; X.beginPath(); X.ellipse(110, 0, 120, 26, 0, 0, Math.PI * 2); X.fill(); X.restore(); } circ(-10, -600, 16, '#6a8a2a'); circ(-34, -606, 16, '#5a7a22'); X.restore(); }
function coco(x, y) { X.fillStyle = '#5a9a3a'; X.beginPath(); X.ellipse(x, y - 26, 28, 26, 0, 0, Math.PI * 2); X.fill(); elip(x, y - 46, 20, 6, '#f4efe4'); trazo([[x + 6, y - 46], [x + 18, y - 78]], '#c8372b', 4); }
const COCO = '#e6ead6', CAFE = '#3b1d0e';
/*ESC*/
const ESC = {
  gancho(f, t) { camara(t, f, T_GEN, T_GEN2); playa(t); mesa(380, 360, '#c9a06a', '#a8823e'); coco(300, MESA); vaso(400, MESA, 0.14, [[COCO, 0.55], [CAFE, 0.3]], 1, t); bolsaMesa(500, 3); campesina(640, 1880, 'senala', t, 0.6, -1); X.restore(); },
  uno(f, t) { camara(t, f, T_PP, T_PP2); playa(t); mesa(380, 360, '#c9a06a', '#a8823e'); coco(320, MESA); vaso(430, MESA, 0.14, [], cl((t - cuando(f, 'hielo', -0.3)) / 0.8), t); campesina(640, 1880, 'mostrando', t, 0.6, -1); X.restore(); },
  dos(f, t) { camara(t, f, T_MC, T_MC2); playa(t); mesa(380, 360, '#c9a06a', '#a8823e'); coco(300, MESA); const k = ease(cl((t - cuando(f, 'Agrega', 0)) / 1.4));
    vaso(400, MESA, 0.14, [[COCO, 0.55 * k]], 1, t); if (k > 0 && k < 1) verter(400, MESA - 92, MESA - 8, 0.3, -1.0, COCO, 0.55 - 0.3 * k, t, 3.5); campesina(640, 1880, 'mostrando', t, 0.6, -1); X.restore(); },
  tres(f, t) { camara(t, f, T_PP2, [3.0, 480, 1600]); playa(t); mesa(380, 360, '#c9a06a', '#a8823e'); const k = ease(cl((t - cuando(f, 'despacio', 0)) / 2.2));
    vaso(420, MESA, 0.14, [[COCO, 0.55], [CAFE, 0.3 * k]], 1, t); if (k < 1) verter(420, MESA - 92, MESA - 50, 0.3, -1.05, CAFE, 0.6 - 0.4 * k, t, 2.5); else jarrita(500, MESA, 0.3, 0, CAFE, 0.2); campesina(640, 1880, 'quieto', t, 0.6, -1); X.restore(); },
  tip(f, t) { camara(t, f, T_MED, T_GEN2); playa(t); mesa(380, 360, '#c9a06a', '#a8823e'); coco(290, MESA); vaso(390, MESA, 0.14, [[COCO, 0.55], [CAFE, 0.3]], 1, t); bolsaMesa(490, 3); campesina(640, 1880, t > cuando(f, 'Castillo', 0) ? 'celebra' : 'mostrando', t, 0.6, -1); X.restore(); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Café + agua de coco', 540, 640, M.rojo, 52, (t - cuando(f, 'coco', 0.2)) / 0.35); pildora('Solo 2 ingredientes', 540, 760, M.verde, 46, (t - cuando(f, 'dos', 0.1)) / 0.35); },
  uno(f, t) { pildoras(f, t, [['vaso', '1 · Vaso con hielo', 540, 560, M.rojo]], 48); },
  dos(f, t) { pildoras(f, t, [['Agrega', '2 · Agua de coco', 540, 560, M.rojo], ['coco', '150 ml, bien fría', 540, 680, M.verde]], 46); },
  tres(f, t) { pildoras(f, t, [['Encima', '3 · Encima, despacio', 540, 560, M.rojo], ['café', '60 ml de café concentrado frío', 540, 680, M.dorado]], 42); },
  tip(f, t) { pildora('TRUCO', 540, 560, M.rojo, 52, (t - cuando(f, 'Truco', 0)) / 0.35); pildora('Agua de coco sin azúcar', 540, 680, M.verde, 44, (t - cuando(f, 'azúcar', 0)) / 0.35); pildora('Café frutal: Castillo Natural', 540, 800, M.dorado, 42, (t - cuando(f, 'Castillo', 0)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Café con coco', 'Esto para la playa 🌴', '¡Ya mismo!'); },
  origen(f, t) { hudOrigen(f, t); }
};