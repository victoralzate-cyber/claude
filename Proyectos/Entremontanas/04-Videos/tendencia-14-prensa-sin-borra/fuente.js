/*GUION*/
let GUION = [
  { id:'gancho', t:"¿Tu prensa francesa deja borra en la taza? Prueba el método que se volvió viral.", clave:['prensa','borra','viral'] },
  { id:'uno', t:"Treinta gramos de café molido grueso y quinientos mililitros de agua a noventa y cuatro grados. Espera cuatro minutos.", clave:['Treinta','grueso','agua','cuatro'] },
  { id:'dos', t:"Rompe la costra y retira la espuma con dos cucharas.", clave:['Rompe','espuma','cucharas'] },
  { id:'tres', t:"Espera cinco minutos más, sin tocarla.", clave:['Espera','cinco','tocarla'] },
  { id:'tip', t:"Truco: presiona solo hasta la superficie, nunca hasta el fondo, y sirve despacio.", clave:['Truco','superficie','fondo','sirve'] },
  { id:'comparte', t:"Mándaselo a quien tiene una prensa francesa guardada.", clave:['prensa','guardada'] },
  { id:'origen', t:"Y si quieres la guía para preparar café de origen en casa, comenta PREPARACIÓN.", clave:['PREPARACION'] }
];
/*ELEM*/
const PAL_CTA = 'PREPARACION';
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

function salaLluvia(t) {
  X.fillStyle = '#d9cdb8'; X.fillRect(0, 0, W, PISO); for (let x = 0; x < W; x += 60) rr(x, 0, 26, PISO, 0, '#d2c5ae');
  ventana(190, 300, (x, y, w, h, t) => { const g = X.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#7f8f9c'); g.addColorStop(1, '#b8c4cc'); X.fillStyle = g; X.fillRect(x, y, w, h);
    X.fillStyle = '#5f7a6a'; X.beginPath(); X.moveTo(x, y + 200); X.quadraticCurveTo(x + 150, y + 150, x + w, y + 190); X.lineTo(x + w, y + h); X.lineTo(x, y + h); X.fill(); lluviaDe(t, x, y, w, h, 40, 'rgba(255,255,255,0.55)'); }, t);
  // biblioteca de 2 m de alto y 0,8 m de ancho
  rr(600, PISO - 500, 200, 500, 6, '#6a4330'); for (let r = 0; r < 4; r++) { rr(610, PISO - 488 + r * 122, 180, 8, 2, '#4a3222'); for (let i = 0; i < 7; i++) rr(616 + i * 24, PISO - 478 + r * 122 + (i % 3) * 6, 20, 110 - (i % 3) * 6, 3, ['#c8372b', '#354a27', '#b99a42', '#553c2d', '#5b8fd9', '#f4efe4'][(i + r) % 6]); }
  // lámpara de pie de 1,6 m
  rr(158, PISO - 400, 6, 400, 3, '#2b2b2b'); poli([[130, PISO - 400], [192, PISO - 400], [178, PISO - 452], [144, PISO - 452]], '#f6d36b'); X.save(); X.globalAlpha = 0.16; circ(161, PISO - 420, 110, '#f6d36b'); X.restore();
  X.fillStyle = '#c96a4a'; X.fillRect(0, PISO, W, 1940 - PISO); for (let x = 0; x < W; x += 90) rr(x, PISO, 3, 400, 0, '#b85a3a');
  elip(460, 1800, 330, 70, '#8a3a2a'); elip(460, 1800, 300, 60, '#a8452f');
}
// prensa francesa (≈ 20 cm): s=0.32 → 90 px
function prensa(x, y, s, nivel, espuma, baja, t) { X.save(); X.translate(x, y); X.scale(s, s); elip(0, 4, 120, 16, 'rgba(0,0,0,0.18)');
  poli([[-90, -280], [90, -280], [90, 0], [-90, 0]], 'rgba(225,240,245,0.5)'); const sup = -4 - 250 * nivel;
  if (nivel > 0) { rr(-86, sup, 172, -4 - sup, 6, '#3a1c0c'); rr(-86, -40, 172, 36, 6, '#5a341d'); if (espuma > 0) rr(-86, sup - 18 * espuma, 172, 20 * espuma, 6, '#b88a5a'); }
  const fy = -270 + (sup + 12 + 270) * baja; rr(-86, fy - 4, 172, 10, 3, '#7a7f86'); rr(-6, fy - 150, 12, 150, 3, '#9aa0a8'); circ(0, fy - 158, 16, '#2b2b2b');
  rr(-100, -300, 200, 16, 6, '#9aa0a8'); rr(-96, -290, 10, 290, 4, '#9aa0a8'); rr(86, -290, 10, 290, 4, '#9aa0a8'); rr(-100, -8, 200, 12, 4, '#9aa0a8');
  X.strokeStyle = '#2b2b2b'; X.lineWidth = 18; X.beginPath(); X.moveTo(96, -240); X.quadraticCurveTo(170, -150, 96, -60); X.stroke(); X.restore(); }
// hervidor de cuello de cisne: el pico queda en (px, py)
function hervidor(px, py, vierte, t) { const a = vierte ? -0.5 : 0; X.save(); X.translate(px, py); X.rotate(a); X.translate(46, 14); X.fillStyle = '#2b2b2b'; X.beginPath(); X.ellipse(0, 0, 30, 26, 0, 0, Math.PI * 2); X.fill(); rr(-30, 0, 60, 26, 8, '#2b2b2b'); X.strokeStyle = '#2b2b2b'; X.lineWidth = 6; X.beginPath(); X.moveTo(-26, 10); X.quadraticCurveTo(-44, -6, -46, -14); X.stroke(); X.lineWidth = 7; X.beginPath(); X.ellipse(30, 0, 12, 18, 0, -1.4, 1.4); X.stroke(); rr(-8, -32, 16, 8, 3, '#9aa0a8'); X.restore(); if (vierte) chorro(px, py, px, py + 60, t, 'rgba(170,200,215,0.9)', 2.5); }

/*ESC*/
const ESC = {
  gancho(f, t) { camara(t, f, T_GEN, T_GEN2); salaLluvia(t); mesa(); prensa(330, MESA, 0.32, 0.8, 0, 1, t); taza(430, MESA - 18, 0.13, '#5a341d', 1, t); bolsaMesa(510, 0); campesina(640, 1880, 'senala', t, 0.6, -1); X.restore(); },
  uno(f, t) { camara(t, f, T_PP, T_PP2); salaLluvia(t); mesa(); const k = ease(cl((t - cuando(f, 'agua', -0.2)) / 1.6)); prensa(420, MESA, 0.32, 0.8 * k, k > 0.9 ? 1 : 0, 0, t); if (k > 0 && k < 1) hervidor(430, MESA - 100, 1, t); else hervidor(510, MESA - 30, 0, t); bolsaMesa(330, 0); campesina(640, 1880, 'mostrando', t, 0.6, -1); X.restore(); },
  dos(f, t) { camara(t, f, T_PP2, [3.0, 480, 1600]); salaLluvia(t); mesa(); const k = ease(cl((t - cuando(f, 'Rompe', 0)) / 1.8)); prensa(420, MESA, 0.32, 0.8, 1 - k, 0, t);
    if (k > 0 && k < 1) { const yy = MESA - 4 - 80 - 6; cuchara(410 + Math.sin(t * 5) * 8, yy, 0.13, 0.4); cuchara(436 - Math.sin(t * 5) * 8, yy, 0.13, -0.4 + Math.PI); } campesina(640, 1880, 'quieto', t, 0.6, -1); X.restore(); },
  tres(f, t) { camara(t, f, T_MC, T_MC2); salaLluvia(t); mesa(); prensa(400, MESA, 0.32, 0.8, 0, 0, t); bolsaMesa(310, 0); campesina(640, 1880, t > cuando(f, 'tocarla', 0) ? 'llama' : 'quieto', t, 0.6, -1); X.restore(); },
  tip(f, t) { camara(t, f, [2.8, 500, 1600], T_MED); salaLluvia(t); mesa(); const b = ease(cl((t - cuando(f, 'superficie', -0.3)) / 1.0)); prensa(420, MESA, 0.32, 0.8, 0, b, t); taza(500, MESA - 18, 0.13, '#5a341d', t > cuando(f, 'sirve', 0) ? 1 : 0, t); campesina(640, 1880, t > cuando(f, 'sirve', 0.2) ? 'celebra' : 'mostrando', t, 0.6, -1); X.restore(); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('¿Borra en la taza?', 540, 640, M.rojo, 52, (t - cuando(f, 'borra', 0.2)) / 0.35); pildora('El método viral', 540, 760, M.verde, 46, (t - cuando(f, 'viral', 0.1)) / 0.35); },
  uno(f, t) { pildoras(f, t, [['Treinta', '1 · 30 g, molido grueso', 540, 560, M.rojo], ['agua', '500 ml de agua a 94 °C', 540, 680, M.verde], ['cuatro', 'Espera 4 minutos', 540, 800, M.dorado]], 44); },
  dos(f, t) { pildoras(f, t, [['Rompe', '2 · Rompe la costra', 540, 560, M.rojo], ['espuma', 'Retira la espuma', 540, 680, M.dorado]], 46); },
  tres(f, t) { pildoras(f, t, [['Espera', '3 · Espera 5 minutos más', 540, 560, M.rojo], ['tocarla', 'Sin tocarla', 540, 680, M.verde]], 46); },
  tip(f, t) { pildora('TRUCO', 540, 560, M.rojo, 52, (t - cuando(f, 'Truco', 0)) / 0.35); pildora('Presiona hasta la superficie', 540, 680, M.verde, 44, (t - cuando(f, 'superficie', 0)) / 0.35); pildora('Nunca hasta el fondo', 540, 800, M.rojo, 42, (t - cuando(f, 'fondo', 0)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Prensa sin borra', 'La tenía guardada 😅', '¡Sácala ya!'); },
  origen(f, t) { hudOrigen(f, t); }
};