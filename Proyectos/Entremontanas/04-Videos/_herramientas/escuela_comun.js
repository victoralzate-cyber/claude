// ---------- comunes Escuela de Café ----------
const BOLSAS = [['#283554', 'Blend de Campo'], ['#d595b0', 'Bourbon Rosado'], ['#c9a447', 'Castillo Honey'], ['#b32a2a', 'Castillo Natural']];
CER.rosada = '#e8819f';
function degradado(c1, c2, y0 = 0, y1 = H) { const g = X.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c1); g.addColorStop(1, c2); X.fillStyle = g; X.fillRect(0, 0, W, H); }
function oscurecer(a) { X.save(); X.globalAlpha = a; X.fillStyle = M.profundo; X.fillRect(0, 0, W, H); X.restore(); }
function hojaAncha(x, y, a, l, c = '#4f7a35') { X.save(); X.translate(x, y); X.rotate(a); X.fillStyle = c; X.beginPath(); X.moveTo(0, 0); X.quadraticCurveTo(l * 0.5, -l * 0.42, l, 0); X.quadraticCurveTo(l * 0.5, l * 0.42, 0, 0); X.fill(); trazo([[0, 0], [l * 0.9, 0]], 'rgba(0,0,0,0.2)', 4); X.restore(); }
function chapola(x, y, s, t, crece = 1) {
  X.save(); X.translate(x, y); X.scale(s, s);
  poli([[-55, 0], [55, 0], [48, -110], [-48, -110]], '#1e1a17'); elip(0, -110, 48, 12, '#5a3a24');
  if (crece > 0) { const c = cl(crece), h = 30 + 110 * c, sw = Math.sin(t * 2) * 4; trazo([[0, -110], [sw, -110 - h]], '#6a9440', 8);
    X.save(); X.translate(sw, -110 - h); elip(-38 * c, -4, 42 * c, 21 * c, '#4f8a35', -0.35); elip(38 * c, -4, 42 * c, 21 * c, '#5d9a3f', 0.35); X.restore(); }
  X.restore();
}
// planta de café en matera: tipo 'arabica' (esbelta, hoja angosta) o 'robusta' (robusta, hoja ancha y más frutos)
function planta(x, y, s, t, tipo = 'arabica', fruto = 'roja') {
  const rob = tipo === 'robusta';
  X.save(); X.translate(x, y); X.scale(s, s);
  sombraSuelo(0, 0, 170, 0.25);
  X.save(); X.rotate(Math.sin(t * 1.3 + x) * 0.015);
  trazo([[0, -120], [0, -640]], M.madera2, rob ? 26 : 14);
  const n = 5;
  for (let k = 0; k < n; k++) {
    const yy = -200 - k * 95, l = (rob ? 230 : 190) * (1 - k * 0.14);
    [-1, 1].forEach(sg => {
      trazo([[0, yy], [sg * l, yy + 30]], M.madera2, rob ? 10 : 7);
      for (let j = 1; j <= 3; j++) { const px = sg * l * j / 3.2, py = yy + 30 * j / 3.2;
        if (rob) { hojaAncha(px, py, sg > 0 ? -0.9 : Math.PI + 0.9, 120, '#4a7a33'); hojaAncha(px, py, sg > 0 ? 0.7 : Math.PI - 0.7, 105, '#5b8d3d'); }
        else { hojaR(px, py, sg > 0 ? -0.7 : Math.PI + 0.7, 85); hojaR(px, py, sg > 0 ? 0.6 : Math.PI - 0.6, 75); }
        const nc = rob ? 4 : (j === 2 ? 2 : 0); for (let c = 0; c < nc; c++) circ(px + (c - (nc - 1) / 2) * 13, py + 16 + (c % 2) * 9, rob ? 10 : 14, CER[fruto]);
      }
    });
  }
  if (rob) for (let k = 0; k < 4; k++) hojaAncha(0, -640, -Math.PI / 2 + (k - 1.5) * 0.5, 120, '#4a7a33'); else for (let k = 0; k < 3; k++) hojaR(0, -640, -Math.PI / 2 + (k - 1) * 0.5, 90);
  X.restore();
  poli([[-110, 0], [110, 0], [130, -130], [-130, -130]], '#b0573c'); rr(-140, -150, 280, 36, 12, '#c4673f');
  X.restore();
}
function flor(x, y, r, c = '#f4f0e6') { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 - 1.57; elip(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.5, r * 0.32, c, a); } circ(x, y, r * 0.28, '#f2c14e'); }
function panela(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); poli([[-60, 20], [60, 20], [44, -40], [-44, -40]], '#a8682b'); poli([[-44, -40], [44, -40], [30, -60], [-30, -60]], '#c48a45'); X.restore(); }
function banderaCol(x, y, w, h, t) {
  const fr = [[0, 0.5, '#f2c41d'], [0.5, 0.75, '#1f4fa3'], [0.75, 1, '#c8262b']];
  fr.forEach(([a, b2, c]) => { X.fillStyle = c; X.beginPath(); for (let i = 0; i <= 30; i++) { const q = i / 30, xx = x - w / 2 + q * w, ond = Math.sin(q * 6 - t * 4) * 14 * q; i ? X.lineTo(xx, y - h / 2 + a * h + ond) : X.moveTo(xx, y - h / 2 + a * h + ond); } for (let i = 30; i >= 0; i--) { const q = i / 30, xx = x - w / 2 + q * w, ond = Math.sin(q * 6 - t * 4) * 14 * q; X.lineTo(xx, y - h / 2 + b2 * h + ond); } X.fill(); });
}
function tarjetaRonda(x, y, w, h, c = 'rgba(34,23,15,0.82)') { rr(x - w / 2, y - h / 2, w, h, 40, c); }
// cierre: compartir
let CAMP_FIJA = false;
function escComparte(f, t) { degradado(M.verde, M.profundo); CAMP_FIJA = true; campesina(860, 1860, 'llama', t, 0.75, -1); CAMP_FIJA = false; }
function hudComparte(f, t, titulo, m1, m2) { const d = cuando(f, 'quien', 0.4); telefono(430, 1050, t, (t - f.a) / 0.4, titulo, [[m1, false, d], [m2, true, d + 0.6]]); pildora('Compártelo', 430, 1560, M.dorado, 50, (t - f.b + 0.9) / 0.35); }
// cierre: palabra clave (PAL_CTA en fuente.js; por defecto ORIGEN)
function palCTA() { return typeof PAL_CTA !== 'undefined' ? PAL_CTA : 'ORIGEN'; }
function tamCTA() { return Math.min(190, Math.round(190 * 6.3 / palCTA().length)); }
function escOrigen(f, t) {
  degradado('#1c2818', M.profundo);
  for (let i = 0; i < 50; i++) circ(hash(i) * W, hash(i + 50) * 700, 2 + hash(i + 9) * 2, `rgba(245,235,213,${0.25 + 0.5 * Math.abs(Math.sin(t * 2 + i))})`);
  const capa = (base, amp, fr, c, ph) => { X.fillStyle = c; X.beginPath(); X.moveTo(0, H); for (let i = 0; i <= W; i += 10) X.lineTo(i, base + Math.sin(i * fr + ph) * amp + Math.sin(i * fr * 2.3 + ph) * amp * 0.35); X.lineTo(W, H); X.fill(); };
  capa(1330, 90, 0.006, '#2f4422', 1); capa(1480, 60, 0.01, M.verde, 3); capa(1640, 40, 0.016, '#1a2416', 2);
  const tB = cuando(f, 'quieres', 0.3) + 0.3;
  BOLSAS.forEach(([c, nm], i) => { const k = back((t - tB - i * 0.1) / 0.4); if (t > tB + i * 0.1) bolsa(150 + i * 150, 1820 - (1 - k) * 300, c, 0.62, nm); });
  CAMP_FIJA = true; campesina(920, 1880, t > cuando(f, palCTA(), 0.7) ? 'senala' : 'llama', t, 0.6, -1); CAMP_FIJA = false;
}
function hudOrigen(f, t) {
  const a = ease((t - f.a) / 0.5);
  if (logo.complete) { X.save(); X.globalAlpha = a; circ(540, 760, 205, M.crema); X.drawImage(logo, 540 - 190, 760 - 190, 380, 380); X.restore(); }
  pildora('Comenta la palabra', 540, 1070, M.dorado, 48, (t - f.a - 0.2) / 0.35);
  const tO = cuando(f, palCTA(), 0.7), k = back((t - tO) / 0.4);
  if (t > tO) { X.save(); X.translate(540, 1250); X.scale(k, k); txt(palCTA(), 6, 10, tamCTA(), 'rgba(0,0,0,0.35)', 900); txt(palCTA(), 0, 0, tamCTA(), M.dorado, 900); X.restore(); }
  txt('Encendemos tu día sorbo a sorbo', 540, 1420, 64, M.crema, 400, 'Allura');
}
// lista de píldoras que aparecen con su palabra: [[palabra, texto, x, y, color]]
function pildoras(f, t, L, tam = 42) { L.forEach(([w, n, x, y, c]) => pildora(n, x, y, c || M.verde, tam, (t - cuando(f, w, 0.5)) / 0.35)); }
// subtítulos que se encogen si una línea no cabe en el ancho (palabras largas)
function subtitulos(f, t) {
  const pal = f.pal; if (t < pal[0].a) return;
  let i = pal.findIndex((p, j) => t >= p.a && (j === pal.length - 1 || t < pal[j + 1].a)); if (i < 0) i = pal.length - 1;
  const ini = Math.floor(i / 4) * 4, bloque = pal.slice(ini, ini + 4), claves = f.clave.map(norm);
  const lineas = bloque.length > 2 ? [bloque.slice(0, Math.ceil(bloque.length / 2)), bloque.slice(Math.ceil(bloque.length / 2))] : [bloque];
  lineas.forEach((ln, li) => {
    X.font = '900 92px Mont'; const sp = 26, ws = ln.map(p => X.measureText(p.p).width), tot = ws.reduce((a, b) => a + b, 0) + sp * (ln.length - 1);
    let xx = 540 - tot / 2; const yy = 300 + li * 112; const fit = Math.min(1, 1000 / tot); X.save(); X.translate(540, yy); X.scale(fit, fit); X.translate(-540, -yy);
    ln.forEach((p, k) => {
      const idx = ini + (li ? lineas[0].length : 0) + k;
      if (idx <= i) {
        const es = claves.includes(norm(p.p)), sc = 0.75 + 0.25 * back((t - p.a) / 0.14);
        X.save(); X.translate(xx + ws[k] / 2, yy); X.scale(sc, sc);
        txt(p.p, 4, 7, 92, 'rgba(20,12,6,0.55)', 900);
        if (es) { X.font = '900 92px Mont'; const w = X.measureText(p.p).width; rr(-w / 2 - 16, -58, w + 32, 116, 22, M.dorado); txt(p.p, 0, 4, 92, M.tinta, 900); }
        else { X.font = '900 92px Mont'; X.textAlign = 'center'; X.textBaseline = 'middle'; X.lineJoin = 'round'; X.strokeStyle = 'rgba(34,23,15,0.9)'; X.lineWidth = 14; X.strokeText(p.p, 0, 0); txt(p.p, 0, 0, 92, M.crema, 900); }
        X.restore();
      }
      xx += ws[k] + sp;
    });
    X.restore();
  });
}
