/*GUION*/
let GUION = [
  { id:'gancho', t:"Un mes contándote la historia de nuestro café. Gracias por estar aquí.", clave:['mes','historia','Gracias'] },
  { id:'agua', t:"Aprendimos que el agua hirviendo quema el café: mejor entre noventa y noventa y seis grados.", clave:['hirviendo','quema','noventa'] },
  { id:'fruta', t:"Que el café es una fruta, y que en la finca se recoge a mano.", clave:['fruta','mano'] },
  { id:'procesos', t:"Que el mismo café sabe distinto si es lavado, honey o natural.", clave:['lavado','honey','natural'] },
  { id:'nevera', t:"Y que la nevera no es lugar para guardarlo.", clave:['nevera','guardarlo'] },
  { id:'gracias', t:"Gracias por cada comentario, cada guardado y cada taza compartida.", clave:['comentario','guardado','taza'] },
  { id:'comparte', t:"Cuéntanos qué quieres aprender el próximo mes, y compártelo con quien toma café contigo.", clave:['aprender','próximo','quien'] },
  { id:'origen', t:"Y si quieres probar el café detrás de cada historia, comenta ORIGEN.", clave:['ORIGEN'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der", "agua": "grande", "fruta": "medio", "procesos": "pequena", "nevera": "asoma-izq", "gracias": "grande"};
const PAL_CTA = 'ORIGEN';
// ---------- corredor de la finca de noche, guirnalda de fotos ----------
function nocheFotos(t) {
  degradado('#1d2a3a', '#3b4a5a', 0, 900);
  for (let i = 0; i < 40; i++) circ(hash(i) * W, hash(i + 70) * 600, 2 + hash(i + 5) * 2, `rgba(245,235,213,${0.3 + 0.5 * Math.abs(Math.sin(t * 1.5 + i))})`);
  circ(860, 220, 60, '#f3ead2'); circ(880, 205, 56, '#2a3848');
  X.fillStyle = '#2b3b2c'; X.beginPath(); X.moveTo(0, 900); for (let i = 0; i <= W; i += 10) X.lineTo(i, 760 - Math.sin(i * 0.008) * 70 - Math.sin(i * 0.02) * 20); X.lineTo(W, 900); X.fill();
  rr(0, 880, W, 520, 0, '#c99d6b'); for (let x = 0; x < W; x += 90) rr(x, 880, 4, 520, 0, '#b88b5a');
  rr(0, 860, W, 40, 0, M.madera); rr(60, 860, 40, 540, 0, M.madera2); rr(980, 860, 40, 540, 0, M.madera2);
  rr(0, 1380, W, 44, 0, M.madera); rr(0, 1424, W, 520, 0, '#6e4a32'); for (let x = 0; x < W; x += 170) rr(x, 1424, 6, 520, 0, '#5f3f2a');
  X.strokeStyle = '#3a2a1e'; X.lineWidth = 4; X.beginPath(); X.moveTo(0, 940); X.quadraticCurveTo(540, 1060, W, 940); X.stroke();
  for (let i = 0; i < 12; i++) { const x = 45 + i * 90, y = 940 + Math.sin(Math.PI * x / W) * 60; circ(x, y + 14, 10, ['#f6d36b', '#f08a5d', '#9ad18b'][i % 3]); X.save(); X.globalAlpha = 0.25 + 0.15 * Math.sin(t * 3 + i); circ(x, y + 14, 24, '#ffe7a8'); X.restore(); }
}
function polaroid(x, y, s, rot, apar, dib, pie) {
  if (apar <= 0) return; const k = back(cl(apar));
  X.save(); X.translate(x, y); X.rotate(rot); X.scale(s * k, s * k);
  rr(-6, -40, 12, 50, 4, '#c9a447');
  X.save(); X.shadowColor = 'rgba(0,0,0,0.3)'; X.shadowBlur = 20; rr(-160, 0, 320, 370, 8, '#fbf7ee'); X.restore();
  rr(-140, 20, 280, 260, 4, '#e9dcc0'); X.save(); X.beginPath(); X.rect(-140, 20, 280, 260); X.clip(); dib(0, 150); X.restore();
  if (pie) txt(pie, 0, 330, 34, M.tinta, 700, 'Allura');
  X.restore();
}
function termometro(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); rr(-16, -150, 32, 170, 16, '#fff'); circ(0, 30, 30, '#fff'); circ(0, 30, 22, M.rojo); rr(-8, -110, 16, 140, 8, M.rojo); for (let i = 0; i < 5; i++) rr(18, -130 + i * 28, 16, 4, 2, M.tinta); X.restore(); }
function corazon(x, y, s, c) { X.save(); X.translate(x, y); X.scale(s, s); X.fillStyle = c; X.beginPath(); X.moveTo(0, 30); X.bezierCurveTo(-60, -10, -30, -60, 0, -28); X.bezierCurveTo(30, -60, 60, -10, 0, 30); X.fill(); X.restore(); }
const DIB = {
  agua: (x, y) => { fondoV('#f3e2c2', '#e3c79a'); taza(x - 30, y + 60, 0.75, '#150c07', 1, TT); termometro(x + 80, y - 10, 0.55); },
  fruta: (x, y) => { fondoV('#d9e8c4', '#a9c48a'); cereza(x - 40, y - 10, 46, 'roja'); cereza(x + 30, y + 20, 42, 'roja'); cereza(x - 10, y + 60, 40, 'pasada'); hojaAncha(x + 20, y - 40, -0.6, 90, '#4f7a35'); },
  procesos: (x, y) => { fondoV('#f3e2c2', '#e3c79a'); [0, 1, 2].forEach(k => granoCapa(x - 85 + k * 85, y + 10, k, 0.55)); },
  nevera: (x, y) => { fondoV('#dfeaf0', '#b9cbd6'); rr(x - 70, y - 110, 140, 230, 16, '#f4f7f9'); rr(x - 70, y - 30, 140, 6, 0, '#b9c3c9'); rr(x + 40, y - 90, 10, 40, 5, '#9aa4aa'); rr(x + 40, y + 0, 10, 50, 5, '#9aa4aa'); }
};
let TT = 0;
const FOTOS = [['agua', 'El agua', -0.08], ['fruta', 'Es fruta', 0.06], ['procesos', 'Procesos', -0.05], ['nevera', 'La nevera', 0.07]];
function guirnalda(t, foco, apar) { FOTOS.forEach(([k, pie, r], i) => { const x = 170 + i * 245, y = 960 + Math.sin(Math.PI * x / W) * 60; polaroid(x, y, 0.62, r + Math.sin(t * 1.3 + i) * 0.03, apar(i), DIB[k], pie); }); }
function fotoGrande(f, t, k, pie) { nocheFotos(t); TT = t; polaroid(540, 760, 1.85, Math.sin(t * 0.8) * 0.02, (t - f.a) / 0.5, DIB[k], pie); }
/*ESC*/
const ESC = {
  gancho(f, t) { nocheFotos(t); TT = t; guirnalda(t, -1, i => (t - f.a - 0.3 - i * 0.35) / 0.4); campesina(540, 1880, t > cuando(f, 'Gracias', 0.1) ? 'celebra' : 'quieto', t, 0.8, 1); },
  agua(f, t) { fotoGrande(f, t, 'agua', 'Agua a 90–96 °C'); campesina(880, 1880, 'senala', t, 0.55, -1); },
  fruta(f, t) { fotoGrande(f, t, 'fruta', 'El café es fruta'); campesina(880, 1880, 'mostrando', t, 0.55, -1); },
  procesos(f, t) { fotoGrande(f, t, 'procesos', 'Lavado · Honey · Natural'); campesina(880, 1880, 'senala', t, 0.55, -1); },
  nevera(f, t) { fotoGrande(f, t, 'nevera', 'Nada de nevera'); campesina(880, 1880, 'brazos', t, 0.55, -1); },
  gracias(f, t) {
    nocheFotos(t); TT = t; guirnalda(t, -1, () => 1);
    for (let i = 0; i < 9; i++) { const k = ((t - f.a) * 0.35 + hash(i)) % 1; X.save(); X.globalAlpha = Math.sin(k * Math.PI); corazon(150 + hash(i + 3) * 780, 1500 - k * 900, 0.8 + hash(i + 8) * 0.6, [M.rojo, '#e06b6b', M.dorado][i % 3]); X.restore(); }
    campesina(540, 1880, 'celebra', t, 0.8, 1);
  },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Resumen del mes', 540, 420, M.verde, 54, (t - cuando(f, 'mes', 0.3)) / 0.35); sello('¡GRACIAS!', 540, 600, (t - cuando(f, 'Gracias', 0.2)) / 0.5, -0.08, M.rojo, 110); },
  agua(f, t) { pildora('LECCIÓN 1', 540, 300, M.rojo, 50, (t - f.a) / 0.35); pildora('Ni hirviendo', 540, 1540, M.rojo, 46, (t - cuando(f, 'quema', 0.3)) / 0.35); pildora('90–96 °C', 540, 1660, M.verde, 54, (t - cuando(f, 'noventa', 0.2)) / 0.35); },
  fruta(f, t) { pildora('LECCIÓN 2', 540, 300, M.rojo, 50, (t - f.a) / 0.35); pildora('Recogido a mano', 540, 1540, M.verde, 50, (t - cuando(f, 'mano', 0.2)) / 0.35); },
  procesos(f, t) { pildora('LECCIÓN 3', 540, 300, M.rojo, 50, (t - f.a) / 0.35); pildora('Mismo café, 3 sabores', 540, 1540, M.verde, 46, (t - cuando(f, 'natural', 0.4)) / 0.35); },
  nevera(f, t) { pildora('LECCIÓN 4', 540, 300, M.rojo, 50, (t - f.a) / 0.35); marcaX(540, 1000, (t - cuando(f, 'nevera', 0.4)) / 0.4); pildora('Frasco cerrado, lugar fresco', 540, 1540, M.verde, 42, (t - cuando(f, 'guardarlo', 0.2)) / 0.35); },
  gracias(f, t) { pildoras(f, t, [['comentario', 'Cada comentario', 540, 420, M.verde], ['guardado', 'Cada guardado', 540, 540, M.dorado], ['taza', 'Cada taza compartida', 540, 660, M.rojo]], 46); },
  comparte(f, t) { hudComparte(f, t, 'Mes 2', '¿Qué quieres aprender?', 'Te leemos en comentarios'); pildora('Cuéntanos', 430, 1680, M.verde, 46, (t - cuando(f, 'aprender', 0.2)) / 0.35); },
  origen(f, t) { hudOrigen(f, t); }
};
