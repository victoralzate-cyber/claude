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
