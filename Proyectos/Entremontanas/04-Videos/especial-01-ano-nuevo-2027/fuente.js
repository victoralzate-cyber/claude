/*GUION*/
let GUION = [
  { id:'gancho', t:"Hay noches que no se olvidan, y esta es una de ellas.", clave:['noches','olvidan','esta'] },
  { id:'anio', t:"Este año sembramos, recogimos y tostamos cada grano pensando en ti.", clave:['sembramos','recogimos','tostamos','ti'] },
  { id:'gracias', t:"Y tú nos abriste la puerta de tu casa, taza tras taza. Gracias de corazón.", clave:['puerta','casa','taza','corazón'] },
  { id:'deseos', t:"Para el dos mil veintisiete te deseamos salud, mesas llenas y abrazos que no se acaben.", clave:['deseamos','salud','llenas','abrazos'] },
  { id:'doce', t:"Que cuando suenen las doce, estés con la gente que amas.", clave:['doce','gente','amas'] },
  { id:'brindis', t:"Que cada mañana empiece con un sorbo de esperanza. ¡Feliz año nuevo!", clave:['mañana','esperanza','Feliz','nuevo'] },
  { id:'origen', t:"Y si quieres que nuestro café te acompañe cada mañana del nuevo año, comenta ORIGEN.", clave:['acompañe','mañana','ORIGEN'] }
];
/*ELEM*/
const PLANOS = { gancho: 'pequena', anio: 'grande', gracias: 'medio', deseos: 'asoma-izq', doce: 'pequena', brindis: 'grande' };
// Escala del mundo: la campesina a s=0.6 mide unos 400 px (1,6 m) → 1 m ≈ 250 px; los objetos se agrandan
// un poco para que se lean, pero siempre en proporción con ella. El corredor empieza en y=1560.
const PISO = 1560;
function cieloNoche(t, horiz = PISO) {
  const g = X.createLinearGradient(0, 0, 0, horiz); g.addColorStop(0, '#0d1628'); g.addColorStop(0.75, '#22304a'); g.addColorStop(1, '#34395a'); X.fillStyle = g; X.fillRect(0, 0, W, horiz);
  for (let i = 0; i < 110; i++) { const x = hash(i) * W, y = hash(i + 50) * (horiz - 500), a = 0.3 + 0.55 * Math.abs(Math.sin(t * 1.3 + i)); circ(x, y, 1.4 + hash(i + 9) * 2.4, `rgba(255,244,214,${a})`); }
  circ(860, 300, 64, '#f6ecc8'); circ(888, 286, 58, '#16213a');
  X.fillStyle = '#1c2b20'; X.beginPath(); X.moveTo(0, horiz - 380); X.quadraticCurveTo(260, horiz - 600, 520, horiz - 420); X.quadraticCurveTo(780, horiz - 560, 1080, horiz - 400); X.lineTo(1080, horiz); X.lineTo(0, horiz); X.fill();
  X.fillStyle = '#243b27'; X.beginPath(); X.moveTo(0, horiz - 260); X.quadraticCurveTo(320, horiz - 380, 640, horiz - 270); X.quadraticCurveTo(880, horiz - 330, 1080, horiz - 280); X.lineTo(1080, horiz); X.lineTo(0, horiz); X.fill();
  for (let i = 0; i < 10; i++) { const x = 50 + i * 110, y = horiz - 300 + Math.sin(i * 1.7) * 30; circ(x, y, 4, `rgba(255,214,120,${0.35 + 0.4 * Math.abs(Math.sin(t * 2 + i))})`); }
}
function corredor(t) {
  cieloNoche(t);
  // baranda al fondo del corredor (alto real ~0,9 m ≈ 150 px, un poco lejos)
  rr(0, PISO - 150, W, 14, 6, '#5a3d2a'); for (let x = 20; x < W; x += 60) rr(x, PISO - 140, 12, 140, 4, '#4a3222');
  rr(0, PISO, W, 380, 0, '#7a4e33'); for (let x = 0; x < W; x += 120) rr(x, PISO, 5, 380, 0, '#6a4330');
  // columnas y alero con bombillos
  [40, 1040].forEach(x => rr(x - 16, 240, 32, PISO - 240, 6, '#5a3d2a')); rr(0, 226, W, 30, 6, '#4a3222');
  bombillos(t, 270);
}
function bombillos(t, y0) { X.strokeStyle = '#2a2a2a'; X.lineWidth = 3; X.beginPath(); for (let x = 40; x <= 1040; x += 10) { const y = y0 + Math.sin(Math.PI * (x - 40) / 500) * 44; x === 40 ? X.moveTo(x, y) : X.lineTo(x, y); } X.stroke();
  for (let i = 0; i < 14; i++) { const x = 70 + i * 70, y = y0 + Math.sin(Math.PI * (x - 40) / 500) * 44 + 16, c = ['#f6c453', '#e8734a', '#f6ecc8', '#9fd18b'][i % 4], b = 0.75 + 0.25 * Math.sin(t * 2.5 + i); X.save(); X.globalAlpha = 0.28 * b; circ(x, y, 22, c); X.restore(); circ(x, y, 9, c); } }
// fachada con puerta abierta y luz cálida (puerta ~2 m ≈ 500 px)
function fachada(t) {
  X.fillStyle = '#e9dcc0'; X.fillRect(0, 700, W, PISO - 700); X.fillStyle = '#c9b48f'; X.fillRect(0, PISO - 90, W, 90);
  rr(0, 640, W, 70, 0, '#8a3a2a'); for (let x = 0; x < W; x += 54) rr(x, 640, 4, 70, 0, '#6e2e22');
  rr(150, 1000, 300, 560, 10, '#5a3d2a'); const g = X.createLinearGradient(0, 1020, 0, PISO); g.addColorStop(0, '#ffd98a'); g.addColorStop(1, '#f6a94a'); X.fillStyle = g; X.fillRect(170, 1020, 260, PISO - 1020);
  X.save(); X.globalAlpha = 0.25; poli([[170, PISO], [430, PISO], [620, 1940], [40, 1940]], '#ffd98a'); X.restore();
  rr(600, 1040, 300, 240, 10, '#5a3d2a'); X.fillStyle = '#ffd98a'; X.fillRect(618, 1058, 264, 204); rr(746, 1058, 8, 204, 0, '#5a3d2a'); rr(618, 1156, 264, 8, 0, '#5a3d2a');
  rr(0, PISO, W, 380, 0, '#7a4e33'); for (let x = 0; x < W; x += 120) rr(x, PISO, 5, 380, 0, '#6a4330');
}
// recuerdos del año: tres medallones de luz en el cielo
function medallon(x, y, apar, t, dib, pie) { if (apar <= 0) return; const k = back(cl(apar)); X.save(); X.translate(x, y); X.scale(k, k); X.save(); X.globalAlpha = 0.25 + 0.08 * Math.sin(t * 3); circ(0, 0, 150, '#f6d36b'); X.restore(); circ(0, 0, 112, '#f5ebd5'); circ(0, 0, 100, '#263323'); dib(); rr(-120, 130, 240, 60, 30, M.crema); txt(pie, 0, 170, 32, M.tinta, 900); X.restore(); }
function farol(x, y, s, apar, t) { if (apar <= 0) return; const k = ease(cl(apar)); X.save(); X.translate(x + Math.sin(t * 1.2 + x) * 8, y - k * 120); X.scale(s, s); X.globalAlpha = cl(apar * 2);
  X.save(); X.globalAlpha *= 0.35; circ(0, 0, 150, '#f6c453'); X.restore();
  X.fillStyle = '#e8734a'; X.beginPath(); X.moveTo(-70, -90); X.quadraticCurveTo(-100, 0, -60, 90); X.lineTo(60, 90); X.quadraticCurveTo(100, 0, 70, -90); X.closePath(); X.fill();
  X.fillStyle = '#f6c453'; X.beginPath(); X.moveTo(-40, -80); X.quadraticCurveTo(-60, 0, -34, 80); X.lineTo(34, 80); X.quadraticCurveTo(60, 0, 40, -80); X.closePath(); X.fill();
  rr(-50, 86, 100, 16, 6, '#7a4e33'); rr(-40, -104, 80, 16, 6, '#7a4e33'); X.restore(); }
// mesa a escala (alto 0,75 m ≈ 190 px; ancho 1,4 m ≈ 340 px)
function mesaDoce(x, t) { const y = 1880 - 190; elip(x, 1884, 200, 18, 'rgba(0,0,0,0.25)'); rr(x - 170, y, 340, 18, 6, '#4a3222'); X.save(); X.globalAlpha = 0.85; rr(x - 180, y - 4, 360, 60, 8, M.crema); X.restore(); rr(x - 150, y + 56, 14, 134, 4, '#3d2a1e'); rr(x + 136, y + 56, 14, 134, 4, '#3d2a1e');
  // tazas (~15 cm visibles), plato de uvas y vela
  [x - 110, x + 30].forEach((cx, i) => taza(cx, y - 26, 0.2, '#2a140a', 1, t + i));
  X.save(); X.translate(x + 110, y - 6); elip(0, 0, 46, 12, '#f4efe4'); for (let i = 0; i < 12; i++) circ(-30 + (i % 6) * 12, -10 - Math.floor(i / 6) * 11, 7, i % 2 ? '#6d3a7a' : '#7d4a8a'); X.restore();
  rr(x - 30, y - 60, 16, 56, 4, '#f4efe4'); const fl = 1 + 0.15 * Math.sin(t * 12); X.save(); X.globalAlpha = 0.3; circ(x - 22, y - 70, 30 * fl, '#f6c453'); X.restore(); elip(x - 22, y - 72, 7, 13 * fl, '#f6c453'); }
function relojPared(x, y, r, k) { circ(x, y, r + 12, '#5a3d2a'); circ(x, y, r, '#fbf8f1'); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; circ(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, 3.5, M.tinta); }
  const am = -Math.PI / 2 - 0.6 * (1 - k); trazo([[x, y], [x + Math.cos(am) * r * 0.75, y + Math.sin(am) * r * 0.75]], M.tinta, 4); trazo([[x, y], [x, y - r * 0.55]], M.tinta, 6); circ(x, y, 5, M.rojo); }
function anioLuces(x, y, s, apar, t) { if (apar <= 0) return; const k = back(cl(apar)); X.save(); X.translate(x, y); X.scale(s * k, s * k); X.shadowColor = '#f6c453'; X.shadowBlur = 40 + 15 * Math.sin(t * 4); txt('2027', 0, 0, 240, '#f6d36b', 900); X.shadowBlur = 0; X.restore(); }
function confeti(t, t0) { if (t < t0) return; const e = t - t0; for (let i = 0; i < 70; i++) { const x = hash(i) * W + Math.sin(e * 2 + i) * 30, y = -40 + (e * (200 + hash(i + 7) * 240) + hash(i + 3) * 400) % 1500; X.save(); X.translate(x, y); X.rotate(e * 3 + i); rr(-7, -4, 14, 8, 2, [M.dorado, M.rojo, M.crema, '#9fd18b'][i % 4]); X.restore(); } }
// banca (0,45 m ≈ 115 px de alto, 1,6 m de largo), mata de café en maceta y farol colgado
function banca(x) { elip(x, 1884, 230, 16, 'rgba(0,0,0,0.25)'); rr(x - 210, 1880 - 118, 420, 22, 6, '#6a4330'); rr(x - 210, 1880 - 200, 420, 16, 6, '#6a4330'); rr(x - 190, 1880 - 200, 14, 200, 4, '#4a3222'); rr(x + 176, 1880 - 200, 14, 200, 4, '#4a3222'); rr(x - 160, 1880 - 96, 12, 96, 4, '#4a3222'); rr(x + 148, 1880 - 96, 12, 96, 4, '#4a3222'); }
function mata(x, t) { poli([[x - 60, 1880], [x + 60, 1880], [x + 72, 1880 - 110], [x - 72, 1880 - 110]], '#a8552f'); rr(x - 80, 1880 - 126, 160, 20, 6, '#8a4526'); X.save(); X.translate(x, 1880 - 120); for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.32 + Math.sin(t + i) * 0.03, l = 120 + (i % 3) * 30; X.save(); X.rotate(a + Math.PI / 2); X.fillStyle = i % 2 ? '#3f6b2f' : '#4f7a35'; X.beginPath(); X.ellipse(0, -l / 2, 18, l / 2, 0, 0, Math.PI * 2); X.fill(); X.restore(); } for (let i = 0; i < 5; i++) circ(-30 + i * 15, -90 - (i % 2) * 20, 8, '#c8372b'); X.restore(); }
function farolColgado(x, y, t) { trazo([[x, 256], [x, y - 40]], '#2a2a2a', 3); X.save(); X.translate(x, y); X.rotate(Math.sin(t * 1.5) * 0.04); X.save(); X.globalAlpha = 0.3; circ(0, 0, 70, '#f6c453'); X.restore(); rr(-26, -40, 52, 80, 10, '#e8734a'); rr(-16, -30, 32, 60, 8, '#f6c453'); rr(-30, -46, 60, 10, 4, '#5a3d2a'); rr(-30, 38, 60, 10, 4, '#5a3d2a'); X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { corredor(t); farolColgado(300, 620, t); farolColgado(820, 560, t + 1); banca(330); taza(250, 1880 - 140, 0.17, '#2a140a', 1, t); mata(900, t); campesina(640, 1880, 'quieto', t, 0.6, -1); },
  anio(f, t) { cieloNoche(t, 1940);
    medallon(260, 640, (t - cuando(f, 'sembramos', 0)) / 0.5, t, () => { chapola(0, 60, 0.55, t, 1); }, 'Sembramos');
    medallon(540, 520, (t - cuando(f, 'recogimos', 0)) / 0.5, t, () => { cereza(-22, 6, 34, '#c8372b'); cereza(26, 14, 34, '#a52a22'); trazo([[0, -60], [-18, -24]], '#5a7a3a', 6); }, 'Recogimos');
    medallon(820, 640, (t - cuando(f, 'tostamos', 0)) / 0.5, t, () => { granoCapa(0, 0, 0, 0.62); }, 'Tostamos');
    campesina(800, 1880, 'mostrando', t, 0.6, -1); },
  gracias(f, t) { cieloNoche(t, 1940); fachada(t); campesina(800, 1880, 'mostrando', t, 0.6, -1); },
  deseos(f, t) { cieloNoche(t, 1940); farol(600, 820, 0.8, (t - cuando(f, 'salud', -0.3)) / 0.9, t); farol(820, 620, 0.8, (t - cuando(f, 'llenas', -0.3)) / 0.9, t + 1); farol(900, 900, 0.7, (t - cuando(f, 'abrazos', -0.3)) / 0.9, t + 2); campesina(200, 1880, 'senala', t, 0.6, 1); },
  doce(f, t) { cieloNoche(t, 1940); fachada(t); relojPared(540, 880, 62, ease((t - f.a) / (f.b - f.a))); mesaDoce(380, t); campesina(720, 1880, 'sorbo', t, 0.6, -1); },
  brindis(f, t) { cieloNoche(t, 1940); confeti(t, cuando(f, 'Feliz', -0.1)); anioLuces(540, 640, 1, (t - f.a) / 0.6, t); campesina(800, 1880, 'celebra', t, 0.6, -1); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { },
  anio(f, t) { },
  gracias(f, t) { sello('GRACIAS', 540, 760, (t - cuando(f, 'corazón', 0)) / 0.6, -0.06, M.dorado, 110); },
  deseos(f, t) { pildoras(f, t, [['salud', 'Salud', 660, 1120, M.verde], ['llenas', 'Mesas llenas', 660, 1240, M.dorado], ['abrazos', 'Abrazos que no se acaben', 640, 1360, M.rojo]], 46); },
  doce(f, t) { },
  brindis(f, t) { sello('¡FELIZ AÑO NUEVO!', 540, 860, (t - cuando(f, 'Feliz', 0.1)) / 0.5, -0.05, M.rojo, 76); },
  origen(f, t) { hudOrigen(f, t); }
};
