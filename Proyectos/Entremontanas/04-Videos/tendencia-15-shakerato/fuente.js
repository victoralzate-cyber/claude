/*GUION*/
let GUION = [
  { id:'gancho', t:"El shakerato es el café frío de moda en Italia, y solo necesitas un frasco con tapa.", clave:['shakerato','Italia','frasco'] },
  { id:'uno', t:"Pon en el frasco sesenta mililitros de café concentrado y una cucharadita de panela.", clave:['frasco','café','panela'] },
  { id:'dos', t:"Agrega hielo hasta la mitad, tapa y agita fuerte por quince segundos.", clave:['hielo','tapa','agita'] },
  { id:'tres', t:"Cuela en una copa fría. Mira esa espuma.", clave:['Cuela','copa','espuma'] },
  { id:'tip', t:"Truco: entre más fuerte agites, más cremosa queda la espuma. Sin leche y en un minuto.", clave:['Truco','fuerte','cremosa','minuto'] },
  { id:'comparte', t:"Mándaselo a quien dice que el café frío es aguado.", clave:['aguado'] },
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

function azotea(t) {
  const g = X.createLinearGradient(0, 760, 0, 1560); g.addColorStop(0, '#f2a65a'); g.addColorStop(0.6, '#f7c98a'); g.addColorStop(1, '#fbe3b8'); X.fillStyle = g; X.fillRect(0, 0, W, 1560);
  circ(620, 1400, 44, '#ffe7a3');
  // ciudad a lo lejos (edificios de 20 a 40 m vistos a 400 m: pequeños)
  for (let i = 0; i < 16; i++) { const x = i * 70 - 20, h = 60 + hash(i) * 110; rr(x, 1500 - h, 60, h + 60, 2, i % 2 ? '#a3708a' : '#8f6280'); for (let k = 0; k < 4; k++) if (hash(i * 7 + k) > 0.5) rr(x + 10 + (k % 2) * 24, 1500 - h + 14 + Math.floor(k / 2) * 26, 10, 12, 1, '#ffd98a'); }
  // baranda de 1 m (tubo arriba a 1310)
  rr(0, PISO - 250, W, 10, 4, '#3b3b3b'); for (let x = 10; x < W; x += 36) rr(x, PISO - 245, 5, 245, 2, '#3b3b3b'); rr(0, PISO - 130, W, 6, 2, '#3b3b3b');
  // luces colgantes a 2,3 m
  X.strokeStyle = '#2b2b2b'; X.lineWidth = 2; X.beginPath(); X.moveTo(0, PISO - 590); X.quadraticCurveTo(450, PISO - 520, 900, PISO - 590); X.stroke();
  for (let i = 0; i < 12; i++) { const u = i / 11, x = u * 900, y = (1 - u) * (1 - u) * (PISO - 590) + 2 * u * (1 - u) * (PISO - 520) + u * u * (PISO - 590); X.save(); X.globalAlpha = 0.35 + 0.25 * Math.sin(t * 3 + i); circ(x, y + 10, 14, '#ffe08a'); X.restore(); circ(x, y + 10, 5, '#fff1b8'); }
  X.fillStyle = '#9a6a48'; X.fillRect(0, PISO, W, 400); for (let y = PISO; y < 1940; y += 34) rr(0, y, W, 3, 0, '#7f5538');
  mata(800, 1640, t, 0.6);
}
/*ESC*/
const ESC = {
  gancho(f, t) { camara(t, f, T_GEN, T_GEN2); azotea(t); mesa(); frascoV(300, MESA, 0, '', 0, 1); copa(400, MESA, 1, '#4a2614', 1); bolsaMesa(500, 3); campesina(640, 1880, 'senala', t, 0.6, -1); X.restore(); },
  uno(f, t) { camara(t, f, T_PP, T_PP2); azotea(t); mesa(); const k = ease(cl((t - cuando(f, 'café', 0)) / 1.2)); frascoV(430, MESA, 0.4 * k, '#3b1d0e', 0, 0); if (k > 0 && k < 1) verter(430, MESA - 64, MESA - 10, 0.3, -1.0, '#3b1d0e', 0.5 - 0.3 * k, t, 3); panelaBloque(340, MESA); if (t > cuando(f, 'panela', 0)) cuchara(438, MESA - 72, 0.13, 0.2); campesina(640, 1880, 'mostrando', t, 0.6, -1); X.restore(); },
  dos(f, t) { camara(t, f, T_MC, T_MC2); azotea(t); mesa(); const ag = t > cuando(f, 'agita', -0.1); if (ag) agitado(470, MESA - 70, t, () => frascoV(0, 0, 0.8, '#5a341d', 0.6, 1)); else frascoV(430, MESA, 0.4 + 0.4 * ease(cl((t - cuando(f, 'hielo', 0)) / 0.8)), '#3b1d0e', 0, t > cuando(f, 'tapa', 0) ? 1 : 0);
    copa(330, MESA, 0, '', 0); campesina(640, 1880, ag ? 'celebra' : 'mostrando', t, 0.6, -1); X.restore(); },
  tres(f, t) { camara(t, f, T_PP2, [3.2, 450, 1610]); azotea(t); mesa(); const k = ease(cl((t - cuando(f, 'Cuela', 0)) / 1.6)); copa(400, MESA, k, '#4a2614', t > cuando(f, 'espuma', -0.2) ? 1 : k * 0.6); if (k > 0 && k < 1) { X.save(); X.translate(440, MESA - 80); X.rotate(-1.2); frascoV(0, 0, 0.5 - 0.3 * k, '#5a341d', 0.5, 0); X.restore(); chorro(406, MESA - 84, 400, MESA - 34, t, '#5a341d', 3); } campesina(640, 1880, 'quieto', t, 0.6, -1); X.restore(); },
  tip(f, t) { camara(t, f, T_MED, T_GEN2); azotea(t); mesa(); frascoV(300, MESA, 0.1, '#5a341d', 0, 0); copa(400, MESA, 1, '#4a2614', 1); bolsaMesa(500, 3); campesina(640, 1880, t > cuando(f, 'cremosa', 0) ? 'celebra' : 'mostrando', t, 0.6, -1); X.restore(); },
  comparte(f, t) { escComparte(f, t); }, origen(f, t) { escOrigen(f, t); } };
const HUD = {
  gancho(f, t) { pildora('Shakerato', 540, 640, M.rojo, 56, (t - cuando(f, 'shakerato', 0.2)) / 0.35); pildora('Solo un frasco con tapa', 540, 760, M.verde, 44, (t - cuando(f, 'frasco', 0.1)) / 0.35); },
  uno(f, t) { pildoras(f, t, [['frasco', '1 · En el frasco', 540, 560, M.rojo], ['café', '60 ml de café concentrado', 540, 680, M.verde], ['panela', '1 cdta de panela', 540, 800, M.dorado]], 44); },
  dos(f, t) { pildoras(f, t, [['hielo', '2 · Hielo hasta la mitad', 540, 560, M.rojo], ['agita', 'Tapa y agita 15 segundos', 540, 680, M.dorado]], 44); },
  tres(f, t) { pildoras(f, t, [['Cuela', '3 · Cuela en copa fría', 540, 560, M.rojo], ['espuma', 'Mira esa espuma', 540, 680, M.verde]], 46); },
  tip(f, t) { pildora('TRUCO', 540, 560, M.rojo, 52, (t - cuando(f, 'Truco', 0)) / 0.35); pildora('Más fuerte = más cremosa', 540, 680, M.verde, 44, (t - cuando(f, 'cremosa', 0)) / 0.35); pildora('Sin leche, en 1 minuto', 540, 800, M.dorado, 42, (t - cuando(f, 'minuto', 0)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Shakerato', '¿Café frío aguado? 😏', 'Mira esa espuma'); }, origen(f, t) { hudOrigen(f, t); } };