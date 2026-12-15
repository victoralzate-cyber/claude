// ---------- comunes de carruseles (1080x1350) ----------
// texto con salto de línea automático; devuelve la y final
function parrafo(s, x, y, w, tam, col, peso = 800, lh = 1.22, al = 'center', fam = 'Mont') {
  X.font = `${peso} ${tam}px ${fam}`; const pal = s.split(' '); let ln = '', ls = [];
  pal.forEach(p => { const pr = ln ? ln + ' ' + p : p; if (X.measureText(pr).width > w && ln) { ls.push(ln); ln = p; } else ln = pr; }); if (ln) ls.push(ln);
  ls.forEach((l, i) => txt(l, x, y + i * tam * lh, tam, col, peso, fam, al)); return y + ls.length * tam * lh;
}
// título con palabras resaltadas en caja dorada: partes = [['texto', resaltado?], ...] en una línea
function tituloLinea(partes, y, tam = 96, col = M.crema) {
  X.font = `900 ${tam}px Mont`; const sp = tam * 0.28; const ws = partes.map(([s]) => X.measureText(s).width); const tot = ws.reduce((a, b) => a + b, 0) + sp * (partes.length - 1);
  const fit = Math.min(1, 980 / tot); X.save(); X.translate(540, y); X.scale(fit, fit); let x = -tot / 2;
  partes.forEach(([s, r], i) => { if (r) { rr(x - 14, -tam * 0.62, ws[i] + 28, tam * 1.24, 20, M.dorado); txt(s, x + ws[i] / 2, 4, tam, M.tinta, 900); } else { X.lineJoin = 'round'; X.font = `900 ${tam}px Mont`; X.textAlign = 'center'; X.textBaseline = 'middle'; if (col === M.crema) { X.strokeStyle = 'rgba(34,23,15,0.85)'; X.lineWidth = 12; X.strokeText(s, x + ws[i] / 2, 0); } txt(s, x + ws[i] / 2, 0, tam, col, 900); } x += ws[i] + sp; });
  X.restore();
}
function etiquetaChica(s, x, y, col = M.dorado, tc = M.tinta) { X.font = '800 30px Mont'; const w = X.measureText(s).width + 50; rr(x - w / 2, y - 27, w, 54, 27, col); txt(s, x, y + 2, 30, tc, 800); }
function tarjeta(x, y, w, h, c = M.crema) { rr(x - w / 2 + 8, y - h / 2 + 12, w, h, 36, 'rgba(0,0,0,0.18)'); rr(x - w / 2, y - h / 2, w, h, 36, c); }
// marco común: contador, logo y "Desliza"
function marco(i, n) {
  if (logo.complete && i > 0 && i < n - 1) { circ(92, 92, 56, M.crema); X.drawImage(logo, 42, 42, 100, 100); }
  if (i < n - 1) { X.font = '800 30px Mont'; const s = `${i + 1}/${n}`; rr(W - 150, 62, 100, 56, 28, 'rgba(34,23,15,0.6)'); txt(s, W - 100, 92, 30, M.crema, 800);
    rr(W - 290, H - 110, 240, 64, 32, M.dorado); txt('Desliza →', W - 170, H - 77, 32, M.tinta, 900); }
}
// dibuja una escena de video (pensada para 1080x1920) dentro de una ventana redondeada
function ventanaEscena(fn, oy = 900, s = 0.833, x = 90, y = 400, w = 900, h = 560) {
  rr(x + 8, y + 12, w, h, 40, 'rgba(0,0,0,0.18)');
  const H0 = H; H = 1920; X.save(); X.beginPath(); X.roundRect(x, y, w, h, 40); X.clip(); X.translate(x, y); X.scale(s, s); X.translate(0, -oy); fn(); X.restore(); H = H0;
  X.strokeStyle = M.crema; X.lineWidth = 10; X.beginPath(); X.roundRect(x, y, w, h, 40); X.stroke();
}
function fondoCrema() { fondoV('#f7eedb', '#dcc59d'); }
function fondoNoche() { degradado('#1c2818', M.profundo); for (let i = 0; i < 50; i++) circ(hash(i) * W, hash(i + 50) * 560, 2 + hash(i + 9) * 2, 'rgba(245,235,213,0.4)'); }
// portada: lineas = [[[texto, resaltado], ...], ...]
function portada(tag, lineas, sub, ilus, tam = 112) {
  degradado(M.verde, M.profundo); for (let i = 0; i < 40; i++) circ(hash(i) * W, hash(i + 40) * 600, 2 + hash(i + 3) * 2, 'rgba(245,235,213,0.35)');
  etiquetaChica(tag, 540, 160, M.dorado);
  lineas.forEach((l, i) => tituloLinea(l, 300 + i * tam * 1.2, tam));
  const y = 300 + lineas.length * tam * 1.2 + 10; if (sub) parrafo(sub, 540, y, 900, 48, M.crema, 600);
  if (ilus) ilus();
}
// lámina de contenido
function lamina(o) {
  fondoCrema();
  if (o.tag) etiquetaChica(o.tag, 540, 180, o.tagC || M.verde, M.crema);
  tituloLinea(o.titulo, 290, o.tam || 88, M.tinta);
  if (o.ilus) o.ilus();
  const y = o.texto ? parrafo(o.texto, 540, o.ty || 1030, 880, o.ts || 42, M.tinta, 700) : (o.ty || 1030);
  if (o.nota) parrafo(o.nota, 540, y + 14, 860, 36, M.verde, 700);
}
// lámina de mito / verdad
function laminaMito(n, mito, verdad, ilus, oy = 900) {
  fondoCrema();
  etiquetaChica('MITO ' + n, 540, 180, '#b83a2e', M.crema);
  ventanaEscena(ilus, oy, 0.833, 90, 240, 900, 520);
  rr(90, 800, 900, 170, 36, '#b83a2e'); txt('✕ MITO', 150, 845, 30, '#f7d6cf', 900, 'Mont', 'left'); parrafo(mito, 150, 900, 790, 40, M.crema, 800, 1.15, 'left');
  rr(90, 995, 900, 220, 36, M.verde); txt('✓ VERDAD', 150, 1040, 30, '#cfe3b8', 900, 'Mont', 'left'); parrafo(verdad, 150, 1095, 790, 40, M.crema, 800, 1.15, 'left');
}
// cierre con la palabra clave (PAL_CTA en fuente.js; por defecto ORIGEN)
function tamCTA2() { return Math.min(170, Math.round(170 * 6.3 / palCTA().length)); }
function cierre(titulo, frase) {
  fondoNoche();
  if (logo.complete) { circ(540, 250, 150, M.crema); X.drawImage(logo, 400, 110, 280, 280); }
  tituloLinea(titulo, 500, 80);
  parrafo(frase, 540, 620, 900, 42, M.crema, 600);
  pildora('Comenta la palabra', 540, 780, M.dorado, 44, 1);
  txt(palCTA(), 546, 930, tamCTA2(), 'rgba(0,0,0,0.35)', 900); txt(palCTA(), 540, 920, tamCTA2(), M.dorado, 900);
  txt('Encendemos tu día sorbo a sorbo', 540, 1060, 58, M.crema, 400, 'Allura');
  BOLSAS.forEach(([c, nm], i) => bolsa(195 + i * 230, 1320, c, 0.72, nm));
}
function termometro2(x, y, val, s = 1) { X.save(); X.translate(x, y); X.scale(s, s); rr(-34, -360, 68, 360, 34, M.crema); rr(-18, -340, 36, 330, 18, '#e8dcc2'); const h = 300 * cl(val); rr(-18, -10 - h, 36, h + 10, 18, '#c8372b'); circ(0, 10, 58, '#c8372b'); for (let i = 0; i < 6; i++) rr(24, -320 + i * 55, 22, 6, 3, M.cafe); X.restore(); }
// comparativa en dos columnas
function versus(o) {
  fondoCrema(); if (o.tag) etiquetaChica(o.tag, 540, 180, M.verde, M.crema); tituloLinea(o.titulo, 290, o.tam || 84, M.tinta);
  [[300, o.izq, M.verde], [780, o.der, '#9c3b2e']].forEach(([cx, [nom, texto, ilus], c]) => {
    tarjeta(cx, 720, 450, 600); rr(cx - 225, 420, 450, 80, 36, c); rr(cx - 225, 460, 450, 40, 0, c); txt(nom, cx, 462, 40, M.crema, 900);
    if (ilus) ilus(cx, 650); parrafo(texto, cx, 860, 390, 38, M.tinta, 800);
  });
  if (o.nota) parrafo(o.nota, 540, 1090, 860, 38, M.cafe, 700);
}
