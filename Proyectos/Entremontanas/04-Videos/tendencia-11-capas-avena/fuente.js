/*GUION*/
let GUION = [
  { id:'gancho', t:"El café en capas es de lo más visto en redes, y en casa te queda igualito.", clave:['capas','redes','casa'] },
  { id:'uno', t:"Mezcla ciento cincuenta mililitros de leche de avena fría con una cucharadita de miel de panela.", clave:['Mezcla','avena','miel'] },
  { id:'dos', t:"Sírvela en un vaso con hielo.", clave:['vaso','hielo'] },
  { id:'tres', t:"Ahora vierte el café concentrado frío sobre una cuchara, bien despacio.", clave:['café','cuchara','despacio'] },
  { id:'tip', t:"Truco: lo más dulce pesa más y se queda abajo. Por eso las capas no se mezclan.", clave:['Truco','dulce','abajo','capas'] },
  { id:'comparte', t:"Mándaselo a quien toma leche de avena.", clave:['avena'] },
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

function cocinaNiebla(t) {
  X.fillStyle = '#efe4cf'; X.fillRect(0, 0, W, PISO);
  ventana(150, 300, (x, y, w, h, t) => { const g = X.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#cfe0e6'); g.addColorStop(1, '#eef2ee'); X.fillStyle = g; X.fillRect(x, y, w, h);
    X.fillStyle = '#8fae9a'; X.beginPath(); X.moveTo(x, y + 170); X.quadraticCurveTo(x + 110, y + 100, x + 200, y + 150); X.quadraticCurveTo(x + 260, y + 120, x + w, y + 140); X.lineTo(x + w, y + h); X.lineTo(x, y + h); X.fill();
    X.fillStyle = '#6d9480'; X.beginPath(); X.moveTo(x, y + 220); X.quadraticCurveTo(x + 150, y + 170, x + w, y + 210); X.lineTo(x + w, y + h); X.lineTo(x, y + h); X.fill();
    for (let i = 0; i < 3; i++) { X.save(); X.globalAlpha = 0.55; elip(x + ((i * 120 + t * 12) % (w + 120)) - 40, y + 130 + i * 30, 80, 10, '#fff'); X.restore(); } }, t);
  // repisa a 1,6 m con frascos de 12 cm
  rr(520, PISO - 400, 200, 10, 3, '#8a5a3c'); [0, 1, 2].forEach(i => { rr(534 + i * 60, PISO - 432, 34, 32, 6, 'rgba(225,240,245,0.7)'); rr(534 + i * 60, PISO - 420, 34, 20, 5, ['#b8743a', '#e9d3ac', '#3b1d0e'][i]); });
  rr(0, PISO - 225, W, 14, 4, '#c9b48f'); rr(0, PISO - 211, W, 211, 0, '#e2d5bb'); for (let x = 10; x < W; x += 110) rr(x, PISO - 198, 98, 184, 6, '#d8c9ab');
  X.fillStyle = '#c9a77f'; X.fillRect(0, PISO, W, 1940 - PISO); for (let y = PISO; y < 1940; y += 60) for (let x = (y / 60 % 2) * 40; x < W; x += 80) rr(x + 2, y + 2, 76, 56, 4, '#d4b48c');
  mata(770, 1640, t, 0.55);
}
function carton(x, y, txtL, col) { rr(x - 22, y - 78, 44, 78, 4, '#f4efe4'); poli([[x - 22, y - 78], [x + 22, y - 78], [x, y - 94]], '#e6dccb'); rr(x - 22, y - 56, 44, 26, 0, col); txt(txtL, x, y - 38, 11, '#fff', 900); }
const AVENA = '#efe5cf', CAFE = '#3b1d0e';
/*ESC*/
const ESC = {
  gancho(f, t) { camara(t, f, T_GEN, T_GEN2); cocinaNiebla(t); mesa(); carton(300, MESA, 'AVENA', '#b99a42'); vaso(400, MESA, 0.14, [[AVENA, 0.5], [CAFE, 0.36]], 1, t); bolsaMesa(500, 1); campesina(640, 1880, 'senala', t, 0.6, -1); X.restore(); },
  uno(f, t) { camara(t, f, T_PP, T_PP2); cocinaNiebla(t); mesa(); const k = ease(cl((t - cuando(f, 'avena', -0.3)) / 1.2)); carton(320, MESA, 'AVENA', '#b99a42'); frasquito(370, MESA, '#a8622e', '#c8372b', 1); jarrita(450, MESA, 0.3, 0, AVENA, 0.15 + 0.55 * k);
    if (t > cuando(f, 'miel', -0.1)) { cuchara(462, MESA - 70, 0.15, 0.25); chorro(452, MESA - 66, 452, MESA - 20, t, '#b8743a', 2); } campesina(640, 1880, 'mostrando', t, 0.6, -1); X.restore(); },
  dos(f, t) { camara(t, f, T_MC, T_MC2); cocinaNiebla(t); mesa(); carton(300, MESA, 'AVENA', '#b99a42'); const k = ease(cl((t - cuando(f, 'vaso', 0)) / 1.0));
    vaso(400, MESA, 0.14, [[AVENA, 0.5 * k]], cl((t - f.a) / 0.5), t); if (k > 0 && k < 1) verter(400, MESA - 92, MESA - 8, 0.3, -1.0, AVENA, 0.5 - 0.3 * k, t, 3.5); else jarrita(480, MESA, 0.3, 0, AVENA, 0.2); campesina(640, 1880, 'mostrando', t, 0.6, -1); X.restore(); },
  tres(f, t) { camara(t, f, T_PP2, [3.0, 480, 1600]); cocinaNiebla(t); mesa(); const k = ease(cl((t - cuando(f, 'café', 0)) / 2.4));
    vaso(420, MESA, 0.14, [[AVENA, 0.5], [CAFE, 0.36 * k]], 1, t); cuchara(426, MESA - 76, 0.15, 0); if (k < 1) verter(420, MESA - 92, MESA - 76, 0.3, -1.05, CAFE, 0.6 - 0.4 * k, t, 2.5); else jarrita(500, MESA, 0.3, 0, CAFE, 0.2); campesina(640, 1880, 'quieto', t, 0.6, -1); X.restore(); },
  tip(f, t) { camara(t, f, T_MED, T_GEN2); cocinaNiebla(t); mesa(); carton(300, MESA, 'AVENA', '#b99a42'); vaso(400, MESA, 0.14, [[AVENA, 0.5], [CAFE, 0.36]], 1, t); bolsaMesa(500, 1); campesina(640, 1880, t > cuando(f, 'capas', 0) ? 'celebra' : 'mostrando', t, 0.6, -1); X.restore(); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Café en capas', 540, 640, M.rojo, 54, (t - cuando(f, 'capas', 0.2)) / 0.35); pildora('Igualito en casa', 540, 760, M.verde, 46, (t - cuando(f, 'casa', 0.1)) / 0.35); },
  uno(f, t) { pildoras(f, t, [['Mezcla', '1 · Mezcla', 540, 560, M.rojo], ['avena', '150 ml de leche de avena fría', 540, 680, M.verde], ['miel', '1 cdta de miel de panela', 540, 800, M.dorado]], 44); },
  dos(f, t) { pildoras(f, t, [['vaso', '2 · Vaso con hielo', 540, 560, M.rojo]], 48); },
  tres(f, t) { pildoras(f, t, [['café', '3 · Café frío', 540, 560, M.rojo], ['cuchara', 'Sobre una cuchara', 540, 680, M.dorado], ['despacio', 'Bien despacio', 540, 800, M.verde]], 44); },
  tip(f, t) { pildora('TRUCO', 540, 560, M.rojo, 52, (t - cuando(f, 'Truco', 0)) / 0.35); pildora('Lo dulce pesa más: va abajo', 540, 680, M.verde, 44, (t - cuando(f, 'abajo', 0)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Café en capas', '¿Con avena? 😍', '¡Pruébalo!'); },
  origen(f, t) { hudOrigen(f, t); }
};