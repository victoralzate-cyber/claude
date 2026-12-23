/*GUION*/
let GUION = [
  { id:'gancho', t:"¿Sabías que cada forma de preparar café necesita su propia molienda?", clave:['preparar','molienda'] },
  { id:'gruesa', t:"Gruesa, como sal marina: para prensa francesa y café frío.", clave:['Gruesa','prensa','frío'] },
  { id:'media', t:"Media, como arena: para cafetera de goteo y filtro.", clave:['Media','goteo','filtro'] },
  { id:'fina', t:"Fina, como sal de mesa: para espresso y greca.", clave:['Fina','espresso','greca'] },
  { id:'extrafina', t:"Y extrafina, casi como harina: para café turco.", clave:['extrafina','harina','turco'] },
  { id:'guarda', t:"Guárdalo para cuando vayas a moler.", clave:['Guárdalo','moler'] },
  { id:'origen', t:"Y si quieres la guía de cada método en casa, comenta PREPARACIÓN.", clave:['PREPARACION'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der"};
const PAL_CTA = 'PREPARACION';
// ---------- elementos de la barra de café de pueblo ----------
function prensa(x, y, s, nivel = 0.7, col = '#3a1f10') { X.save(); X.translate(x, y); X.scale(s, s); rr(-110, -380, 220, 380, 20, 'rgba(220,235,240,0.55)'); rr(-104, -380 * nivel, 208, 380 * nivel - 6, 16, col); rr(-120, -400, 240, 30, 10, M.gris); rr(-10, -500, 20, 120, 8, M.gris2); circ(0, -510, 22, M.gris); X.strokeStyle = M.gris; X.lineWidth = 16; X.beginPath(); X.arc(120, -200, 70, -1.2, 1.2); X.stroke(); rr(-120, -20, 240, 24, 8, M.gris); X.restore(); }
function vasoFrio(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); poli([[-100, -340], [100, -340], [80, 0], [-80, 0]], 'rgba(220,235,240,0.55)'); poli([[-94, -280], [94, -280], [80, -6], [-80, -6]], '#4a2414'); [[-40, -250], [30, -220], [-10, -170]].forEach(([a, b]) => { X.save(); X.translate(a, b); X.rotate(0.3); rr(-30, -30, 60, 60, 10, 'rgba(230,245,250,0.85)'); X.restore(); }); trazo([[40, -420], [10, -200]], '#c8372b', 14); X.restore(); }
function goteo(x, y, s, t) { X.save(); X.translate(x, y); X.scale(s, s); rr(-150, -520, 300, 520, 30, M.gris); rr(-130, -500, 260, 110, 20, M.gris2); poli([[-110, -380], [110, -380], [60, -290], [-60, -290]], '#2a1d14'); rr(-120, -40, 240, 40, 10, M.tinta); X.fillStyle = 'rgba(220,235,240,0.6)'; X.beginPath(); X.moveTo(-90, -260); X.lineTo(90, -260); X.quadraticCurveTo(110, -40, 0, -40); X.quadraticCurveTo(-110, -40, -90, -260); X.fill(); X.fillStyle = '#4a2414'; X.beginPath(); X.moveTo(-92, -170); X.lineTo(92, -170); X.quadraticCurveTo(100, -44, 0, -44); X.quadraticCurveTo(-100, -44, -92, -170); X.fill(); circ(110, -450, 14, '#8fbf6a'); X.restore(); }
function greca(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); poli([[-100, 0], [100, 0], [80, -200], [-80, -200]], '#a8acb2'); rr(-110, -224, 220, 30, 8, M.gris); poli([[-80, -224], [80, -224], [100, -420], [-100, -420]], '#c8ccd3'); poli([[100, -400], [170, -440], [104, -360]], '#c8ccd3'); poli([[-100, -420], [100, -420], [60, -460], [-60, -460]], '#a8acb2'); circ(0, -470, 16, M.tinta); X.strokeStyle = M.tinta; X.lineWidth = 22; X.beginPath(); X.moveTo(-100, -380); X.quadraticCurveTo(-200, -300, -100, -230); X.stroke(); X.restore(); }
function ibrik(x, y, s, t) { X.save(); X.translate(x, y); X.scale(s, s); X.fillStyle = '#c98a3a'; X.beginPath(); X.moveTo(-110, -260); X.quadraticCurveTo(-60, -200, -90, 0); X.lineTo(90, 0); X.quadraticCurveTo(60, -200, 110, -260); X.closePath(); X.fill(); elip(0, -258, 110, 18, '#4a2414'); rr(100, -200, 260, 26, 13, M.madera); rr(-90, -60, 180, 14, 6, '#a86e2a'); for (let k = 0; k < 2; k++) { X.strokeStyle = 'rgba(255,255,255,0.6)'; X.lineWidth = 10; X.beginPath(); for (let j = 0; j < 14; j++) { const yy = -290 - j * 10, xx = -30 + k * 60 + Math.sin(j * 0.5 - t * 4 + k) * 12; j ? X.lineTo(xx, yy) : X.moveTo(xx, yy); } X.stroke(); } X.restore(); }
function muestra(x, y, tam, n, apar, etq, comp) {
  if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.scale(k, k);
  elip(0, 30, 230, 70, 'rgba(0,0,0,0.25)'); elip(0, 16, 230, 70, M.crema); elip(0, 10, 200, 56, '#efe3c8');
  for (let i = 0; i < n; i++) { const a = hash(i + tam) * 6.28, r = Math.sqrt(hash(i * 3 + 1)) * 170; circ(Math.cos(a) * r, 10 + Math.sin(a) * r * 0.28 - (1 - r / 170) * 30, tam * (0.7 + hash(i + 7) * 0.5), i % 3 ? '#5a341d' : '#4b2c18'); }
  X.restore();
}
function barraCafe(t) {
  X.fillStyle = '#f0e2c6'; X.fillRect(0, 0, W, H);
  rr(0, 0, W, 1300, 0, '#2e6b5e'); rr(0, 0, W, 1300, 0, 'rgba(255,255,255,0.08)');
  // pizarra de métodos
  rr(110, 500, 520, 420, 20, M.madera); rr(130, 520, 480, 380, 14, '#2a2f2a');
  txt('MÉTODOS', 370, 580, 46, M.crema, 900); ['Prensa', 'Goteo', 'Espresso', 'Turco'].forEach((m, i) => txt('· ' + m, 200, 660 + i * 62, 38, '#e8dcc2', 600, 'Mont', 'left'));
  rr(700, 560, 320, 20, 6, M.madera2); [[760, '#c9a447'], [860, '#5a341d'], [960, '#b32a2a']].forEach(([x, c]) => { rr(x - 36, 460, 72, 100, 14, 'rgba(220,235,240,0.6)'); rr(x - 32, 500, 64, 56, 10, c); rr(x - 40, 448, 80, 20, 6, M.madera); });
  rr(0, 1240, W, 60, 10, M.madera); rr(0, 1300, W, 620, 0, M.madera2); for (let x = 0; x < W; x += 180) rr(x + 10, 1330, 160, 560, 10, '#5e3f2a');
  prensa(200, 1240, 0.55); greca(470, 1240, 0.6); goteo(760, 1240, 0.6, t); taza(960, 1200, 0.4, '#2a170c', 1, t);
}
function tablaResumen(x, y, apar, t) {
  if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.scale(k, k);
  rr(-440, -520, 880, 1040, 40, M.crema); rr(-440, -520, 880, 120, 40, M.verde); rr(-440, -440, 880, 40, 0, M.verde);
  txt('GUÍA DE MOLIENDA', 0, -460, 50, M.crema, 900);
  [['Gruesa', 'Prensa · Café frío', 18], ['Media', 'Goteo · Filtro', 11], ['Fina', 'Espresso · Greca', 6], ['Extrafina', 'Turco', 3]].forEach(([n, m, tm], i) => {
    const yy = -300 + i * 210; rr(-410, yy - 90, 820, 180, 26, i % 2 ? '#efe3c8' : '#f7efdf');
    for (let j = 0; j < 14; j++) circ(-330 + (j % 5) * 26 + hash(j + i) * 8, yy - 30 + Math.floor(j / 5) * 30, tm * (0.6 + hash(j * 3 + i) * 0.4), '#5a341d');
    txt(n, -180, yy - 28, 48, M.tinta, 900, 'Mont', 'left'); txt(m, -180, yy + 34, 36, M.cafe, 600, 'Mont', 'left');
  });
  X.restore();
}
/*ESC*/
const ESC = {
  gancho(f, t) { barraCafe(t); campesina(860, 1900, t < cuando(f, 'molienda', 0.7) ? 'senala' : 'mostrando', t, 0.62, -1); },
  gruesa(f, t) { fondoV('#f3e4c4', '#d8bf93'); muestra(540, 820, 24, 22, (t - f.a) / 0.4); const a = (t - cuando(f, 'prensa', 0.5)) / 0.4, b = (t - cuando(f, 'frío', 0.8)) / 0.4; if (a > 0) prensa(330, 1760, 0.95 * back(a)); if (b > 0) vasoFrio(760, 1760, 1.05 * back(b)); },
  media(f, t) { fondoV('#f3e4c4', '#d8bf93'); muestra(540, 820, 13, 60, (t - f.a) / 0.4); const a = (t - cuando(f, 'goteo', 0.5)) / 0.4, b = (t - cuando(f, 'filtro', 0.8)) / 0.4; if (a > 0) goteo(330, 1760, 0.95 * back(a), t); if (b > 0) v60(760, 1500, 0.95 * back(b), 1); },
  fina(f, t) { fondoV('#f3e4c4', '#d8bf93'); muestra(540, 820, 7, 160, (t - f.a) / 0.4); const a = (t - cuando(f, 'espresso', 0.5)) / 0.4, b = (t - cuando(f, 'greca', 0.8)) / 0.4; if (a > 0) taza(320, 1640, 0.7 * back(a), '#2a170c', 1, t); if (b > 0) greca(760, 1760, 1.05 * back(b)); },
  extrafina(f, t) { fondoV('#f3e4c4', '#d8bf93'); muestra(540, 820, 4, 320, (t - f.a) / 0.4); const a = (t - cuando(f, 'turco', 0.7)) / 0.4; if (a > 0) ibrik(480, 1760, 1.1 * back(a), t); },
  guarda(f, t) { barraCafe(t); oscurecer(0.6); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Cada método, su molienda', 540, 1430, M.dorado, 44, (t - cuando(f, 'molienda', 0.7)) / 0.35); sello('¿SABÍAS?', 540, 900, (t - f.b + 1) / 0.5, -0.1, '#b83a2e', 100); },
  gruesa(f, t) { pildora('GRUESA', 540, 600, M.verde, 54, (t - f.a) / 0.35); pildora('Como sal marina', 540, 1040, M.dorado, 42, (t - cuando(f, 'sal', 0.3)) / 0.35); },
  media(f, t) { pildora('MEDIA', 540, 600, M.verde, 54, (t - f.a) / 0.35); pildora('Como arena', 540, 1040, M.dorado, 42, (t - cuando(f, 'arena', 0.3)) / 0.35); },
  fina(f, t) { pildora('FINA', 540, 600, M.verde, 54, (t - f.a) / 0.35); pildora('Como sal de mesa', 540, 1040, M.dorado, 42, (t - cuando(f, 'sal', 0.3)) / 0.35); },
  extrafina(f, t) { pildora('EXTRAFINA', 540, 600, M.verde, 54, (t - f.a) / 0.35); pildora('Casi como harina', 540, 1040, M.dorado, 42, (t - cuando(f, 'harina', 0.4)) / 0.35); },
  guarda(f, t) { tablaResumen(540, 1100, (t - f.a) / 0.45, t); },
  origen(f, t) { hudOrigen(f, t); }
};
