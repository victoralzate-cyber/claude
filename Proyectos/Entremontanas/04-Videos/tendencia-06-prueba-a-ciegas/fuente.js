/*GUION*/
let GUION = [
  { id:'gancho', t:"Prueba a ciegas: mismo café, dos procesos. ¿Notarías la diferencia?", clave:['ciegas','dos','diferencia'] },
  { id:'tazaA', t:"Taza A: dulce y redonda, con notas a cacao y almendra.", clave:['A','dulce','cacao','almendra'] },
  { id:'tazaB', t:"Taza B: frutal e intensa, con notas a frutos rojos, casi a vino.", clave:['B','frutal','rojos','vino'] },
  { id:'revela', t:"La A es nuestro Castillo Honey. La B, nuestro Castillo Natural.", clave:['Honey','Natural'] },
  { id:'porque', t:"Misma variedad; lo que cambia es cómo se seca el grano después de la cosecha.", clave:['variedad','seca','cosecha'] },
  { id:'comparte', t:"Hazla en casa con tus amigos y cuéntanos cuál ganó.", clave:['amigos','ganó'] },
  { id:'origen', t:"Y si quieres la guía para hacer esta cata en casa, comenta CATA.", clave:['CATA'] }
];
/*ELEM*/
const PLANOS = {"tazaA": "grande", "tazaB": "medio", "revela": "pequena"};
const PAL_CTA = 'CATA';
// ---------- sala de cata: mesa blanca, pizarra y estante de bolsas ----------
function salaCata(t) {
  degradado('#e9e1cf', '#d5c8ac', 0, 1380);
  rr(190, 820, 700, 250, 24, M.madera); rr(210, 840, 660, 210, 14, '#2f3d2a'); txt('CATA DE HOY', 540, 885, 38, M.crema, 900);
  X.save(); X.globalAlpha = 0.75; txt('A ?', 400, 975, 70, M.dorado, 900, 'Corm'); txt('B ?', 680, 975, 70, M.dorado, 900, 'Corm'); X.restore();
  rr(0, 1100, W, 300, 0, '#f6f1e4'); rr(0, 1100, W, 18, 0, '#e2d8c2');
  for (let x = 30; x < W; x += 120) rr(x, 1118, 60, 282, 0, 'rgba(114,47,43,0.05)');
  rr(0, 1380, W, 44, 0, M.madera); rr(0, 1424, W, 520, 0, '#8c6a4c');
}
function tazaCata(x, y, s, letra, col, apar = 1) { if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.scale(s * k, s * k); sombraSuelo(0, 0, 110, 0.2);
  poli([[-100, -170], [100, -170], [80, 0], [-80, 0]], '#fbf8f0'); elip(0, -170, 100, 22, '#efe7d6'); elip(0, -168, 88, 16, '#3a1d0e');
  rr(-48, -120, 96, 70, 18, col); txt(letra, 0, -84, 54, M.crema, 900); X.restore(); }
function vendaOjos(x, y, s, dir = 1) { const cy = y - 512 * s; rr(x - 68 * s, cy - 22 * s, 136 * s, 40 * s, 12 * s, M.rojo); trazo([[x - 64 * s * dir, cy], [x - 104 * s * dir, cy + 40 * s]], M.rojo, 12 * s); trazo([[x - 64 * s * dir, cy], [x - 96 * s * dir, cy + 64 * s]], M.rojo, 12 * s); }
function cucharaCata(x, y, rot) { X.save(); X.translate(x, y); X.rotate(rot); rr(-8, 0, 16, 200, 8, '#b9bec6'); elip(0, -20, 34, 42, '#b9bec6'); elip(0, -24, 24, 30, '#3a1d0e'); X.restore(); }
function nota(x, y, s, col, apar) { if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.scale(k, k); circ(0, 0, 60, col); X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { salaCata(t); tazaCata(330, 1300, 1.2, 'A', M.dorado); tazaCata(750, 1300, 1.2, 'B', M.rojo); campesina(540, 1880, t < cuando(f, 'diferencia', 0.1) ? 'quieto' : 'sorpresa', t, 0.7, 1); vendaOjos(540, 1880 + Math.sin(t * 3) * 3 * 0.7, 0.7); },
  tazaA(f, t) { fondoV('#f6e8c8', '#e0c48e'); tazaCata(540, 1480, 2, 'A', M.dorado); cucharaCata(720, 1180, -0.6); campesina(880, 1880, 'sorbo', t, 0.6, -1); vendaOjos(880, 1880 + Math.sin(t * 3) * 3 * 0.6, 0.6, -1); },
  tazaB(f, t) { fondoV('#f3ddd0', '#d6a491'); tazaCata(540, 1480, 2, 'B', M.rojo); cucharaCata(720, 1180, -0.6); campesina(880, 1880, t > cuando(f, 'vino', 0.2) ? 'sorpresa' : 'sorbo', t, 0.6, -1); vendaOjos(880, 1880 + Math.sin(t * 3) * 3 * 0.6, 0.6, -1); },
  revela(f, t) {
    salaCata(t); const th = cuando(f, 'Honey', 0.1), tn = cuando(f, 'Natural', 0.1);
    tazaCata(330, 1340, 1, 'A', M.dorado); tazaCata(750, 1340, 1, 'B', M.rojo);
    const kh = back((t - th) / 0.5), kn = back((t - tn) / 0.5);
    if (t > th) bolsa(330, 1150, '#c9a447', 1.25 * kh, 'Castillo Honey');
    if (t > tn) bolsa(750, 1150, '#b32a2a', 1.25 * kn, 'Castillo Natural');
    campesina(540, 1880, t > tn ? 'celebra' : 'senala', t, 0.55, 1);
  },
  porque(f, t) {
    fondoV('#f6e6c4', '#dcc092'); const ts = cuando(f, 'seca', 0.2);
    granoCapa(330, 1150, 1, 1.4); granoCapa(750, 1150, 2, 1.4);
    if (t > ts) { sol(540, 900, 60, t); }
    campesina(540, 1880, 'mostrando', t, 0.55, 1);
  },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Prueba a ciegas', 540, 620, M.verde, 50, (t - cuando(f, 'ciegas', 0.3)) / 0.35); pildora('Mismo café · 2 procesos', 540, 740, M.dorado, 42, (t - cuando(f, 'dos', 0.3)) / 0.35); sello('¿?', 540, 960, (t - cuando(f, 'diferencia', 0.3)) / 0.5, -0.1, M.rojo, 110); },
  tazaA(f, t) { pildoras(f, t, [['dulce', 'Dulce y redonda', 540, 620, M.verde], ['cacao', 'Cacao', 540, 740, M.cafe], ['almendra', 'Almendra', 540, 860, M.dorado]], 46); },
  tazaB(f, t) { pildoras(f, t, [['frutal', 'Frutal e intensa', 540, 620, M.verde], ['rojos', 'Frutos rojos', 540, 740, M.rojo], ['vino', 'Casi a vino', 540, 860, M.cafe]], 46); },
  revela(f, t) { pildora('A = Honey', 330, 700, M.dorado, 46, (t - cuando(f, 'Honey', 0.3)) / 0.35); pildora('B = Natural', 750, 700, M.rojo, 46, (t - cuando(f, 'Natural', 0.3)) / 0.35); },
  porque(f, t) { pildora('Misma variedad', 540, 620, M.verde, 48, (t - cuando(f, 'variedad', 0.3)) / 0.35); pildora('Honey', 330, 1360, M.dorado, 44, (t - cuando(f, 'seca', 0.4)) / 0.35); pildora('Natural', 750, 1360, M.rojo, 44, (t - cuando(f, 'seca', 0.6)) / 0.35); pildora('Cambia el secado', 540, 760, M.cafe, 44, (t - cuando(f, 'cosecha', 0.2)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Reto en casa', '¿Cuál te gustó más?', '¡La B, sin duda!'); pildora('Guárdalo', 430, 1680, M.verde, 46, (t - cuando(f, 'amigos', 0.4)) / 0.35); },
  origen(f, t) { hudOrigen(f, t); }
};
