/*GUION*/
let GUION = [
  { id:'gancho', t:"El latte de fresa con café es lo más rosado de las redes, y se ve tan bien como sabe.", clave:['fresa','rosado','redes'] },
  { id:'uno', t:"Machaca cinco fresas con una cucharadita de miel en el fondo del vaso.", clave:['Machaca','fresas','miel'] },
  { id:'dos', t:"Agrega hielo y ciento cincuenta mililitros de leche fría.", clave:['hielo','leche'] },
  { id:'tres', t:"Termina con café concentrado frío, despacio, para ver las tres capas.", clave:['café','despacio','capas'] },
  { id:'tip', t:"Truco: con un café de notas frutales, como el Castillo Natural, la fresa sabe todavía mejor.", clave:['Truco','frutales','fresa'] },
  { id:'comparte', t:"Mándaselo a tu amiga que todo lo quiere rosado.", clave:['rosado'] },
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
// el plano más abierto muestra ~4,4 m de alto; el fondo (ventanas, árboles, muebles) va a la misma escala, 1 m = 250 px
const T_GEN = [1.75, 450, 1371], T_GEN2 = [1.9, 460, 1400], T_MED = [2.2, 480, 1450], T_MC = [2.5, 480, 1520], T_MC2 = [2.3, 480, 1500], T_PP = [2.8, 500, 1585], T_PP2 = [3.0, 500, 1600];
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
// ventana a escala: alféizar a 1 m, dintel a 2,1 m
function ventana(x0, w, pais, t, alto = 275, base = 250) { const y0 = PISO - base - alto, h = alto; rr(x0 - 14, y0 - 14, w + 28, h + 28, 8, '#6a4330'); X.save(); X.beginPath(); X.rect(x0, y0, w, h); X.clip(); pais(x0, y0, w, h, t); X.restore(); rr(x0 + w / 2 - 4, y0, 8, h, 0, '#6a4330'); rr(x0, y0 + h / 2 - 4, w, 8, 0, '#6a4330'); rr(x0 - 26, y0 + h + 10, w + 52, 14, 4, '#8a5a3c'); }
// frasco de vidrio de 15 cm (60 px)
function frascoV(x, y, nivel, col, espuma, tapa) { rr(x - 17, y - 60, 34, 60, 7, 'rgba(225,240,245,0.65)'); if (nivel > 0) { const h = 52 * nivel; rr(x - 15, y - 4 - h, 30, h, 5, col); if (espuma > 0) rr(x - 15, y - 4 - h - 14 * espuma, 30, 14 * espuma, 5, '#f4ead8'); } if (tapa) rr(x - 18, y - 68, 36, 10, 3, '#c8372b'); X.fillStyle = 'rgba(255,255,255,0.5)'; X.fillRect(x - 12, y - 54, 4, 44); }
function agitado(x, y, t, dibujo) { const j = Math.sin(t * 40) * 6; X.save(); X.translate(x + j, y + Math.cos(t * 40) * 3); dibujo(); X.restore(); X.strokeStyle = 'rgba(80,60,40,0.5)'; X.lineWidth = 2; [-1, 1].forEach(sg => { X.beginPath(); X.arc(x, y - 30, 34, sg > 0 ? -0.5 : Math.PI - 0.5, sg > 0 ? 0.5 : Math.PI + 0.5); X.stroke(); }); }
// copa de 16 cm
function copa(x, y, nivel, col, espuma) { elip(x, y - 2, 16, 4, 'rgba(200,220,228,0.9)'); rr(x - 2, y - 22, 4, 20, 2, 'rgba(200,220,228,0.9)'); poli([[x - 20, y - 48], [x + 20, y - 48], [x + 6, y - 22], [x - 6, y - 22]], 'rgba(225,240,245,0.6)'); if (nivel > 0) { const top = y - 22 - 26 * nivel, w = 6 + 14 * nivel; poli([[x - w, top], [x + w, top], [x + 6, y - 22], [x - 6, y - 22]], col); if (espuma > 0) poli([[x - w, top - 5 * espuma], [x + w, top - 5 * espuma], [x + w, top + 2], [x - w, top + 2]], '#d9b48a'); } }
function salero(x, y) { rr(x - 7, y - 26, 14, 26, 4, '#f4efe4'); rr(x - 7, y - 31, 14, 7, 3, '#9aa0a8'); }
function cartonL(x, y, txtL, col) { rr(x - 22, y - 78, 44, 78, 4, '#f4efe4'); poli([[x - 22, y - 78], [x + 22, y - 78], [x, y - 94]], '#e6dccb'); rr(x - 22, y - 56, 44, 26, 0, col); txt(txtL, x, y - 38, 11, '#fff', 900); }
function panelaBloque(x, y) { poli([[x - 18, y], [x + 18, y], [x + 14, y - 16], [x - 14, y - 16]], '#a8622e'); poli([[x - 14, y - 16], [x + 14, y - 16], [x + 10, y - 22], [x - 10, y - 22]], '#c07a3a'); }
function vapor(x, y, t, a = 0.7) { X.strokeStyle = 'rgba(255,255,255,' + a + ')'; X.lineWidth = 2.5; X.lineCap = 'round'; for (let i = 0; i < 3; i++) { X.beginPath(); for (let k = 0; k <= 10; k++) { const yy = y - k * 5, xx = x - 10 + i * 10 + Math.sin(k * 0.8 + t * 3 + i) * 3; k ? X.lineTo(xx, yy) : X.moveTo(xx, yy); } X.stroke(); } }
// microondas de 45 x 27 cm
function microondas(x, on, t) { rr(x, MESA - 70, 114, 70, 8, '#e8e8e8'); rr(x + 8, MESA - 62, 74, 54, 5, on ? '#f6d36b' : '#2b2b2b'); if (on) { X.save(); X.globalAlpha = 0.85; frascoV(x + 45 + Math.sin(t * 3) * 6, MESA - 12, 0.5, '#f4efe4', 0, 0); X.restore(); } rr(x + 90, MESA - 60, 16, 40, 3, '#cfcfcf'); circ(x + 98, MESA - 50, 4, '#888'); circ(x + 98, MESA - 34, 4, '#888'); }
// licuadora de 40 cm
function licuadora(x, on, nivel, col, t) { const j = on ? Math.sin(t * 50) * 1.5 : 0; X.save(); X.translate(j, 0); rr(x - 22, MESA - 28, 44, 28, 6, '#2b2b2b'); circ(x, MESA - 14, 4, on ? '#7ee07e' : '#888');
  poli([[x - 23, MESA - 100], [x + 23, MESA - 100], [x + 16, MESA - 28], [x - 16, MESA - 28]], 'rgba(225,240,245,0.6)');
  if (nivel > 0) { const top = MESA - 30 - 66 * nivel, w = 16 + 7 * nivel; poli([[x - w, top], [x + w, top], [x + 16, MESA - 30], [x - 16, MESA - 30]], col); if (on) { X.strokeStyle = 'rgba(255,255,255,0.6)'; X.lineWidth = 2; for (let i = 0; i < 3; i++) { X.beginPath(); X.ellipse(x, top + 10 + i * 14, 10, 4, t * 20 + i, 0, Math.PI * 1.4); X.stroke(); } } }
  rr(x - 25, MESA - 108, 50, 10, 3, '#2b2b2b'); X.restore(); }
function cremaBatida(x, y) { X.fillStyle = '#fffaf0'; X.beginPath(); X.ellipse(x, y - 74, 14, 9, 0, Math.PI, 0); X.fill(); X.beginPath(); X.ellipse(x, y - 82, 8, 7, 0, 0, Math.PI * 2); X.fill(); circ(x, y - 90, 3, '#fffaf0'); }
function tazonFresas(x) { poli([[x - 26, MESA - 22], [x + 26, MESA - 22], [x + 16, MESA], [x - 16, MESA]], '#f4efe4'); for (let i = 0; i < 5; i++) { const fx = x - 18 + i * 9, fy = MESA - 26 - (i % 2) * 5; X.fillStyle = '#d8323c'; X.beginPath(); X.ellipse(fx, fy, 5, 6, 0, 0, Math.PI * 2); X.fill(); rr(fx - 3, fy - 8, 6, 3, 1, '#4f7a35'); } }
function fresa(x, y) { X.fillStyle = '#d8323c'; X.beginPath(); X.ellipse(x, y - 6, 5, 6, 0, 0, Math.PI * 2); X.fill(); rr(x - 3, y - 14, 6, 3, 1, '#4f7a35'); }
function limon(x, y, mitad) { if (mitad) { X.fillStyle = '#e8e05a'; X.beginPath(); X.ellipse(x, y - 1, 10, 6, 0, Math.PI, 0); X.fill(); elip(x, y - 2, 8, 2, '#f4f0a8'); } else { X.fillStyle = '#d9d84a'; X.beginPath(); X.ellipse(x, y - 8, 11, 8, 0, 0, Math.PI * 2); X.fill(); circ(x + 11, y - 8, 2, '#c8c43a'); } }
function cascara(x, y, rot) { X.save(); X.translate(x, y); X.rotate(rot); X.strokeStyle = '#e8d43a'; X.lineWidth = 4; X.lineCap = 'round'; X.beginPath(); X.moveTo(-12, 0); X.quadraticCurveTo(0, -8, 12, 0); X.stroke(); X.restore(); }
// olla y pocillos de peltre
function olla(x, y, tapa, vap, t) { rr(x - 28, y - 40, 56, 40, 6, '#f4efe4'); rr(x - 30, y - 42, 60, 6, 3, '#2f5aa8'); rr(x - 40, y - 34, 12, 5, 2, '#2b2b2b'); rr(x + 28, y - 34, 12, 5, 2, '#2b2b2b'); if (tapa) { X.fillStyle = '#f4efe4'; X.beginPath(); X.ellipse(x, y - 42, 30, 8, 0, Math.PI, 0); X.fill(); circ(x, y - 50, 4, '#2b2b2b'); } if (vap) vapor(x, y - (tapa ? 54 : 44), t, 0.6); }
function pocillo(x, y, lleno) { rr(x - 11, y - 22, 22, 22, 4, '#f4efe4'); rr(x - 12, y - 24, 24, 4, 2, '#2f5aa8'); X.strokeStyle = '#f4efe4'; X.lineWidth = 4; X.beginPath(); X.ellipse(x + 13, y - 12, 5, 7, 0, -1.5, 1.5); X.stroke(); if (lleno) elip(x, y - 21, 9, 2, '#3b1d0e'); }

function invernadero(t) {
  const g = X.createLinearGradient(0, 760, 0, 1560); g.addColorStop(0, '#cfe8ee'); g.addColorStop(1, '#f3f1e2'); X.fillStyle = g; X.fillRect(0, 0, W, 1560);
  X.fillStyle = '#a8c8a0'; X.beginPath(); X.moveTo(0, 1460); X.quadraticCurveTo(500, 1400, 1080, 1450); X.lineTo(1080, 1560); X.lineTo(0, 1560); X.fill();
  // estructura del invernadero: 2,6 m de alto
  X.save(); X.globalAlpha = 0.22; X.fillStyle = '#ffffff'; X.fillRect(0, PISO - 650, W, 650); X.restore(); rr(0, PISO - 656, W, 10, 2, '#e6e6e6'); for (let x = 40; x < W; x += 220) rr(x, PISO - 650, 8, 650, 2, '#e6e6e6'); X.strokeStyle = 'rgba(230,230,230,0.9)'; X.lineWidth = 3; for (let x = 40; x < W; x += 220) { X.beginPath(); X.moveTo(x, PISO - 650); X.lineTo(x + 110, PISO - 520); X.lineTo(x + 220, PISO - 650); X.stroke(); }
  // cama de fresas de 0,5 m
  rr(0, PISO - 125, W, 125, 0, '#8a5a3c'); rr(0, PISO - 135, W, 14, 3, '#6a4330');
  for (let i = 0; i < 22; i++) { const x = i * 50 + 10; for (let k = 0; k < 3; k++) { X.fillStyle = k % 2 ? '#3f7a35' : '#4f8a3f'; X.beginPath(); X.ellipse(x + k * 12 - 12, PISO - 150 + Math.sin(t + i + k) * 1.5, 10, 14, 0.4 * (k - 1), 0, Math.PI * 2); X.fill(); } if (i % 2) fresa(x + 8, PISO - 124); }
  X.fillStyle = '#b8a888'; X.fillRect(0, PISO, W, 400); for (let i = 0; i < 40; i++) circ(hash(i) * W, PISO + 20 + hash(i + 7) * 340, 3, '#a09070');
  // canasta con fresas en el piso
  rr(80, 1840, 70, 40, 6, '#b8864a'); for (let i = 0; i < 5; i++) fresa(90 + i * 12, 1842);
}
const PURE = '#e0566a', LECHE = '#f6ecee', CAFE = '#3b1d0e';
/*ESC*/
const ESC = {
  gancho(f, t) { camara(t, f, T_GEN, T_GEN2); invernadero(t); mesa(); tazonFresas(300); vaso(400, MESA, 0.14, [[PURE, 0.18], [LECHE, 0.42], [CAFE, 0.26]], 1, t); bolsaMesa(500, 3); campesina(640, 1880, 'senala', t, 0.6, -1); X.restore(); },
  uno(f, t) { camara(t, f, T_PP, T_PP2); invernadero(t); mesa(); tazonFresas(340); const k = ease(cl((t - cuando(f, 'fresas', 0)) / 1.4)); vaso(440, MESA, 0.14, [[PURE, 0.18 * k]], 0, t); if (k > 0 && k < 1) { X.save(); X.translate(440, MESA - 30 - Math.abs(Math.sin(t * 8)) * 14); rr(-4, -60, 8, 60, 3, '#c9a27a'); X.restore(); } frasquito(530, MESA, '#d99a1a', '#c8372b', 1); campesina(640, 1880, 'mostrando', t, 0.6, -1); X.restore(); },
  dos(f, t) { camara(t, f, T_MC, T_MC2); invernadero(t); mesa(); tazonFresas(300); const k = ease(cl((t - cuando(f, 'leche', 0)) / 1.3)); vaso(400, MESA, 0.14, [[PURE, 0.18], [LECHE, 0.42 * k]], cl((t - cuando(f, 'hielo', 0)) / 0.6), t); if (k > 0 && k < 1) verter(400, MESA - 92, MESA - 24, 0.3, -1.0, LECHE, 0.5 - 0.3 * k, t, 3); campesina(640, 1880, 'mostrando', t, 0.6, -1); X.restore(); },
  tres(f, t) { camara(t, f, T_PP2, [3.2, 450, 1610]); invernadero(t); mesa(); const k = ease(cl((t - cuando(f, 'café', 0)) / 2.2)); vaso(420, MESA, 0.14, [[PURE, 0.18], [LECHE, 0.42], [CAFE, 0.26 * k]], 1, t); if (k < 1) verter(420, MESA - 92, MESA - 64, 0.3, -1.05, CAFE, 0.6 - 0.4 * k, t, 2.5); else jarrita(500, MESA, 0.3, 0, CAFE, 0.2); campesina(640, 1880, t > cuando(f, 'capas', 0) ? 'celebra' : 'quieto', t, 0.6, -1); X.restore(); },
  tip(f, t) { camara(t, f, T_MED, T_GEN2); invernadero(t); mesa(); tazonFresas(300); vaso(400, MESA, 0.14, [[PURE, 0.18], [LECHE, 0.42], [CAFE, 0.26]], 1, t); bolsaMesa(500, 3); campesina(640, 1880, t > cuando(f, 'fresa', 0) ? 'celebra' : 'mostrando', t, 0.6, -1); X.restore(); },
  comparte(f, t) { escComparte(f, t); }, origen(f, t) { escOrigen(f, t); } };
const HUD = {
  gancho(f, t) { pildora('Latte de fresa', 540, 640, M.rojo, 56, (t - cuando(f, 'fresa', 0.2)) / 0.35); pildora('Tres capas en el vaso', 540, 760, M.verde, 44, (t - cuando(f, 'rosado', 0.1)) / 0.35); },
  uno(f, t) { pildoras(f, t, [['Machaca', '1 · Machaca', 540, 560, M.rojo], ['fresas', '5 fresas', 540, 680, M.verde], ['miel', '1 cdta de miel', 540, 800, M.dorado]], 46); },
  dos(f, t) { pildoras(f, t, [['hielo', '2 · Hielo', 540, 560, M.rojo], ['leche', '150 ml de leche fría', 540, 680, M.verde]], 46); },
  tres(f, t) { pildoras(f, t, [['café', '3 · Café concentrado frío', 540, 560, M.rojo], ['capas', 'Despacio: 3 capas', 540, 680, M.dorado]], 44); },
  tip(f, t) { pildora('TRUCO', 540, 560, M.rojo, 52, (t - cuando(f, 'Truco', 0)) / 0.35); pildora('Café frutal: Castillo Natural', 540, 680, M.verde, 42, (t - cuando(f, 'frutales', 0)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Latte de fresa', 'Lo quiero ya 🍓', 'Te lo preparo'); }, origen(f, t) { hudOrigen(f, t); } };