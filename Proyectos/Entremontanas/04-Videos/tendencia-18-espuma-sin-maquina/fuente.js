/*GUION*/
let GUION = [
  { id:'gancho', t:"¿Espuma de leche como en cafetería, sin máquina? Solo necesitas un frasco.", clave:['Espuma','máquina','frasco'] },
  { id:'uno', t:"Llena un frasco con leche hasta la mitad, tápalo y agita treinta segundos.", clave:['frasco','leche','agita','treinta'] },
  { id:'dos', t:"Quítale la tapa y caliéntalo en el microondas treinta segundos.", clave:['tapa','microondas'] },
  { id:'tres', t:"Sirve el café y encima la espuma con una cuchara.", clave:['café','espuma','cuchara'] },
  { id:'tip', t:"Truco: la leche entera hace más espuma, y no llenes el frasco más de la mitad.", clave:['Truco','entera','mitad'] },
  { id:'comparte', t:"Mándaselo a quien gasta en cafetería todos los días.", clave:['cafetería'] },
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

function comedorBalcon(t) {
  X.fillStyle = '#f1e6d2'; X.fillRect(0, 0, W, PISO);
  // puerta de vidrio al balcón: 2,1 m x 0,9 m
  const x0 = 330, y0 = PISO - 525; rr(x0 - 14, y0 - 14, 253, 539, 6, '#f4efe4'); X.save(); X.beginPath(); X.rect(x0, y0, 225, 525); X.clip(); const g = X.createLinearGradient(0, y0, 0, PISO); g.addColorStop(0, '#9fd3ea'); g.addColorStop(1, '#e8f3f6'); X.fillStyle = g; X.fillRect(x0, y0, 225, 525);
  X.fillStyle = '#6f9a50'; X.beginPath(); X.moveTo(x0, y0 + 330); X.quadraticCurveTo(x0 + 110, y0 + 280, x0 + 225, y0 + 320); X.lineTo(x0 + 225, PISO); X.lineTo(x0, PISO); X.fill(); for (let x = x0; x < x0 + 225; x += 22) rr(x, y0 + 380, 4, 145, 1, '#2b2b2b'); rr(x0, y0 + 376, 225, 6, 2, '#2b2b2b'); X.restore(); rr(x0 + 108, y0, 8, 525, 0, '#f4efe4');
  X.save(); X.globalAlpha = 0.18; poli([[x0, y0], [x0 + 225, y0], [x0 + 420, PISO + 300], [x0 + 60, PISO + 300]], '#fff4c4'); X.restore();
  // matas colgantes a 2 m
  [[150, 0], [700, 1]].forEach(([x, i]) => { trazo([[x - 20, PISO - 640], [x, PISO - 540], [x + 20, PISO - 640]], '#8a5a3c', 2); poli([[x - 26, PISO - 540], [x + 26, PISO - 540], [x + 18, PISO - 500], [x - 18, PISO - 500]], '#c96a4a'); for (let k = 0; k < 6; k++) { X.fillStyle = k % 2 ? '#3f6b2f' : '#4f7a35'; X.beginPath(); X.ellipse(x - 26 + k * 10, PISO - 470 + (k % 3) * 22 + Math.sin(t + k) * 2, 7, 22, 0.2 * (k - 3), 0, Math.PI * 2); X.fill(); } });
  // cuadro a 1,5 m
  rr(620, PISO - 470, 150, 110, 4, '#6a4330'); rr(630, PISO - 460, 130, 90, 2, '#e9d3ac'); X.fillStyle = '#7aa05a'; X.beginPath(); X.moveTo(630, PISO - 380); X.quadraticCurveTo(690, PISO - 430, 760, PISO - 390); X.lineTo(760, PISO - 370); X.lineTo(630, PISO - 370); X.fill();
  rr(0, PISO - 14, W, 14, 0, '#d8c9ab');
  X.fillStyle = '#b8865a'; X.fillRect(0, PISO, W, 400); for (let y = PISO; y < 1940; y += 40) rr(0, y, W, 3, 0, '#a37450');
}
const LECHE = '#f4efe4', CAFE = '#3b1d0e';
/*ESC*/
const ESC = {
  gancho(f, t) { camara(t, f, T_GEN, T_GEN2); comedorBalcon(t); mesa(); microondas(210, 0, t); frascoV(370, MESA, 0.3, LECHE, 0.6, 0); taza(450, MESA - 18, 0.13, '#c9a27a', 1, t); bolsaMesa(515, 0); campesina(640, 1880, 'senala', t, 0.6, -1); X.restore(); },
  uno(f, t) { camara(t, f, T_PP, T_PP2); comedorBalcon(t); mesa(); cartonL(340, MESA, 'LECHE', '#5b8fd9'); const k = ease(cl((t - cuando(f, 'leche', -0.2)) / 1)), ag = t > cuando(f, 'agita', 0);
    if (ag) agitado(470, MESA - 60, t, () => frascoV(0, 0, 0.5, LECHE, 0.5, 1)); else { frascoV(450, MESA, 0.5 * k, LECHE, 0, t > cuando(f, 'leche', 0.6) ? 1 : 0); if (k > 0 && k < 1) verter(450, MESA - 64, MESA - 10, 0.3, -1.0, LECHE, 0.5 - 0.3 * k, t, 3); } campesina(640, 1880, ag ? 'celebra' : 'mostrando', t, 0.6, -1); X.restore(); },
  dos(f, t) { camara(t, f, [2.8, 420, 1585], [3.0, 400, 1600]); comedorBalcon(t); mesa(); const on = t > cuando(f, 'microondas', 0); microondas(250, on, t); if (!on) frascoV(430, MESA, 0.5, LECHE, 0.6, t < cuando(f, 'tapa', 0.3) ? 1 : 0); campesina(640, 1880, 'quieto', t, 0.6, -1); X.restore(); },
  tres(f, t) { camara(t, f, T_PP2, [3.2, 450, 1610]); comedorBalcon(t); mesa(); microondas(210, 0, t); const k = ease(cl((t - cuando(f, 'espuma', 0)) / 1.4)); vaso(430, MESA, 0.14, [[CAFE, 0.45], ['#c9a27a', 0.2 * k], [LECHE, 0.15 * k]], 0, t); vapor(430, MESA - 80, t);
    frascoV(500, MESA, 0.5 - 0.4 * k, '#efe6d6', 0.6 * (1 - k), 0); if (k > 0 && k < 1) cuchara(448, MESA - 78, 0.13, 0.3); campesina(640, 1880, 'mostrando', t, 0.6, -1); X.restore(); },
  tip(f, t) { camara(t, f, T_MED, T_GEN2); comedorBalcon(t); mesa(); microondas(210, 0, t); cartonL(360, MESA, 'ENTERA', '#c8372b'); vaso(430, MESA, 0.14, [[CAFE, 0.45], ['#c9a27a', 0.2], [LECHE, 0.15]], 0, t); bolsaMesa(515, 0); campesina(640, 1880, t > cuando(f, 'mitad', 0) ? 'celebra' : 'mostrando', t, 0.6, -1); X.restore(); },
  comparte(f, t) { escComparte(f, t); }, origen(f, t) { escOrigen(f, t); } };
const HUD = {
  gancho(f, t) { pildora('Espuma sin máquina', 540, 640, M.rojo, 52, (t - cuando(f, 'máquina', 0.2)) / 0.35); pildora('Solo un frasco', 540, 760, M.verde, 46, (t - cuando(f, 'frasco', 0.1)) / 0.35); },
  uno(f, t) { pildoras(f, t, [['frasco', '1 · Leche hasta la mitad', 540, 560, M.rojo], ['agita', 'Tapa y agita 30 segundos', 540, 680, M.dorado]], 44); },
  dos(f, t) { pildoras(f, t, [['tapa', '2 · Sin tapa', 540, 560, M.rojo], ['microondas', 'Microondas 30 segundos', 540, 680, M.verde]], 46); },
  tres(f, t) { pildoras(f, t, [['café', '3 · Sirve el café', 540, 560, M.rojo], ['cuchara', 'Espuma encima con cuchara', 540, 680, M.dorado]], 44); },
  tip(f, t) { pildora('TRUCO', 540, 560, M.rojo, 52, (t - cuando(f, 'Truco', 0)) / 0.35); pildora('Leche entera = más espuma', 540, 680, M.verde, 44, (t - cuando(f, 'entera', 0)) / 0.35); pildora('Máximo hasta la mitad', 540, 800, M.dorado, 42, (t - cuando(f, 'mitad', 0)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Espuma sin máquina', '¿Sin máquina? 😮', 'Con un frasco'); }, origen(f, t) { hudOrigen(f, t); } };