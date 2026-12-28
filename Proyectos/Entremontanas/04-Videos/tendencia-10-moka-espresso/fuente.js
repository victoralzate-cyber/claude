/*GUION*/
let GUION = [
  { id:'gancho', t:"¿Quieres un café intenso, casi como un espresso, y no tienes máquina? Usa una moka.", clave:['intenso','espresso','máquina','moka'] },
  { id:'uno', t:"Agua caliente en la base, justo por debajo de la válvula.", clave:['caliente','base','válvula'] },
  { id:'dos', t:"Café molido fino en el filtro, a ras y sin apretar.", clave:['fino','filtro','ras','apretar'] },
  { id:'tres', t:"Fuego medio y tapa abierta. Cuando el café salga más claro, retírala.", clave:['medio','abierta','claro','retírala'] },
  { id:'tip', t:"Truco: pasa la base por un trapo húmedo para cortar la extracción y evitar el amargo.", clave:['Truco','trapo','húmedo','amargo'] },
  { id:'comparte', t:"Mándaselo a quien no arranca el día sin café.", clave:['arranca','día'] },
  { id:'origen', t:"Y si quieres la guía para preparar café de origen en casa, comenta PREPARACIÓN.", clave:['PREPARACION'] }
];
/*ELEM*/
const PAL_CTA = 'PREPARACION';
// Escala: campesina a s=0.6 ≈ 400 px. Planos abiertos a escala; en primeros planos ella solo se asoma o sale de medio cuerpo.
const PLANOS = { gancho: 'grande', uno: 'medio', dos: 'asoma-izq', tres: 'asoma-der', tip: 'pequena' };
const SUELO = 1560;
// apartamento con escritorio de trabajo y cocineta, mañana
function estudio(t) {
  X.fillStyle = '#e4ecef'; X.fillRect(0, 0, W, SUELO); X.fillStyle = '#d5e0e5'; for (let x = 0; x < W; x += 140) X.fillRect(x, 0, 70, SUELO);
  rr(80, 420, 400, 520, 16, '#5a6a72'); X.save(); X.beginPath(); X.rect(98, 438, 364, 484); X.clip(); const g = X.createLinearGradient(0, 438, 0, 922); g.addColorStop(0, '#f6c48a'); g.addColorStop(1, '#bfe0ee'); X.fillStyle = g; X.fillRect(98, 438, 364, 484);
  for (let i = 0; i < 6; i++) { const h = 140 + hash(i + 11) * 220; rr(98 + i * 62, 922 - h, 54, h, 4, ['#8b9aa3', '#a2aeb5', '#7a8a93'][i % 3]); } X.restore(); rr(272, 438, 10, 484, 0, '#5a6a72');
  rr(600, 500, 380, 16, 6, '#8a5a3c'); [0, 1, 2, 3, 4].forEach(i => rr(620 + i * 38, 400, 30, 100, 4, ['#c8372b', '#354a27', '#b99a42', '#553c2d', '#5b8fd9'][i])); maceta(900, 500, t, 0.5);
  X.fillStyle = '#b8c3c8'; X.fillRect(0, SUELO, W, 1940 - SUELO); for (let x = 0; x < W; x += 160) rr(x, SUELO, 4, 1940 - SUELO, 0, '#a8b3b8');
  // escritorio a escala (0,75 m ≈ 190 px) con portátil y taza
  const y = 1880 - 190; rr(60, y, 460, 20, 6, '#8a5a3c'); rr(80, y + 20, 16, 170, 4, '#6a4330'); rr(484, y + 20, 16, 170, 4, '#6a4330');
  rr(170, y - 110, 170, 110, 8, '#3a3f44'); rr(180, y - 100, 150, 90, 4, '#8fc0cf'); rr(140, y - 6, 230, 10, 4, '#2a2f34'); taza(430, y - 22, 0.18, '#2a140a', 1, t);
  // cocineta (0,9 m ≈ 225 px) con estufa
  const yc = 1880 - 225; rr(640, yc, 400, 225, 8, '#f4efe4'); rr(630, yc - 16, 420, 22, 6, '#9aa0a8'); rr(700, yc - 26, 120, 12, 6, '#2b2b2b'); rr(880, yc - 26, 120, 12, 6, '#2b2b2b'); rr(660, yc + 30, 170, 170, 8, '#e4ddd0'); rr(860, yc + 30, 160, 170, 8, '#e4ddd0');
}
function maceta(x, y, t, s = 1) { X.save(); X.translate(x, y); X.scale(s, s); poli([[-50, 0], [50, 0], [62, -100], [-62, -100]], '#a8552f'); for (let i = 0; i < 7; i++) { X.save(); X.translate(0, -100); X.rotate(-1.2 + i * 0.4 + Math.sin(t + i) * 0.03); X.fillStyle = '#4f7a35'; X.beginPath(); X.ellipse(0, -70, 18, 70, 0, 0, Math.PI * 2); X.fill(); X.restore(); } X.restore(); }
function primerPlano(t) { const g = X.createLinearGradient(0, 0, 0, 1340); g.addColorStop(0, '#eef3f5'); g.addColorStop(1, '#dfe7ea'); X.fillStyle = g; X.fillRect(0, 0, W, 1340);
  X.save(); X.globalAlpha = 0.18; rr(60, 200, 380, 520, 20, '#f6c48a'); rr(640, 360, 360, 30, 10, '#8a5a3c'); X.restore();
  rr(0, 1320, W, 40, 0, '#9aa0a8'); rr(0, 1360, W, 600, 0, '#f4efe4'); for (let x = 0; x < W; x += 270) rr(x, 1380, 250, 560, 10, '#ebe4d6'); }
// moka por partes (a s=1 mide ~520 px armada)
const ACERO = '#b9bec6', ACERO2 = '#9aa0a8', ACERO3 = '#d3d7dd';
function mokaBase(x, y, s, agua, t) { X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 130, 0.22);
  poli([[-120, 0], [120, 0], [96, -220], [-96, -220]], ACERO); poli([[-60, 0], [-30, 0], [-24, -220], [-48, -220]], ACERO3);
  // corte para ver el nivel del agua
  rr(-70, -200, 140, 180, 12, '#263038'); if (agua > 0) { const h = 150 * agua; rr(-62, -28 - h, 124, h + 4, 8, '#7fb6d6'); for (let i = 0; i < 6; i++) circ(-40 + hash(i) * 80, -40 - hash(i + 2) * h * 0.9, 4, 'rgba(255,255,255,0.7)'); }
  circ(104, -150, 14, '#c8a84a'); X.save(); X.setLineDash([10, 8]); X.strokeStyle = '#c8372b'; X.lineWidth = 5; X.beginPath(); X.moveTo(-80, -150); X.lineTo(118, -150); X.stroke(); X.restore();
  rr(-104, -236, 208, 20, 6, ACERO2); X.restore(); }
function mokaFiltro(x, y, s, cafe, ras, t) { X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 90, 0.2); rr(-12, -40, 24, 40, 6, ACERO2); poli([[-100, -140], [100, -140], [70, -40], [-70, -40]], ACERO); elip(0, -140, 100, 24, ACERO2); elip(0, -140, 88, 18, '#2b2b2b');
  if (cafe > 0) { const h = 40 * cafe * (ras ? 0.5 : 1); X.fillStyle = '#4a2a16'; X.beginPath(); X.ellipse(0, -140, 88, 18, 0, 0, Math.PI * 2); X.fill(); if (!ras) { X.beginPath(); X.moveTo(-80, -140); X.quadraticCurveTo(0, -140 - h * 2.4, 80, -140); X.fill(); } for (let i = 0; i < 20; i++) circ(-70 + hash(i) * 140, -142 - hash(i + 5) * (ras ? 4 : h), 3, '#6a3a1e'); }
  X.restore(); }
function mokaArmada(x, y, s, sube, claro, t) { X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 130, 0.22);
  poli([[-120, 0], [120, 0], [96, -220], [-96, -220]], ACERO); rr(-104, -236, 208, 20, 6, ACERO2);
  poli([[-96, -236], [96, -236], [120, -470], [-120, -470]], ACERO3); poli([[120, -450], [190, -490], [124, -410]], ACERO3); rr(-110, -250, 220, 18, 6, ACERO2);
  X.strokeStyle = '#2b2b2b'; X.lineWidth = 26; X.beginPath(); X.moveTo(-118, -430); X.quadraticCurveTo(-230, -350, -110, -270); X.stroke();
  // tapa abierta hacia atrás
  X.save(); X.translate(-110, -470); X.rotate(-1.15); elip(110, 0, 116, 20, ACERO2); circ(110, -20, 14, '#2b2b2b'); X.restore();
  // café subiendo por la chimenea
  elip(0, -470, 116, 22, '#3a3f44'); if (sube > 0) { const c = claro > 0.5 ? '#c9874a' : '#4a2414'; X.fillStyle = c; X.beginPath(); X.ellipse(0, -468, 100 * sube, 18 * sube, 0, 0, Math.PI * 2); X.fill(); for (let i = 0; i < 6; i++) { const a = t * 6 + i; circ(Math.cos(a) * 30 * sube, -470 + Math.sin(a) * 6, 8, claro > 0.5 ? '#e0a86a' : '#6a3a1e'); } }
  X.restore(); }
function estufa(x, y, s, fuego, t) { X.save(); X.translate(x, y); X.scale(s, s); rr(-200, 0, 400, 40, 10, '#2b2b2b'); rr(-150, -14, 300, 16, 6, '#3a3a3a');
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, f = fuego * (0.8 + 0.3 * Math.sin(t * 20 + i)); X.fillStyle = 'rgba(90,143,217,0.9)'; X.beginPath(); X.ellipse(Math.cos(a) * 80, -14, 10, 26 * f, 0, 0, Math.PI * 2); X.fill(); } X.restore(); }
function trapo(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); rr(-170, -30, 340, 60, 16, '#5b8fd9'); for (let i = -150; i < 170; i += 40) rr(i, -30, 18, 60, 0, '#7fa8e6'); X.restore(); }
function tarjetaTip(x, y, w, h, apar, dib) { if (apar <= 0) return; const k = back(cl(apar)); X.save(); X.translate(x, y); X.scale(k, k); rr(-w / 2 + 8, -h / 2 + 10, w, h, 34, 'rgba(0,0,0,0.18)'); rr(-w / 2, -h / 2, w, h, 34, M.crema); dib(); X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { estudio(t); campesina(300, 1900, t > cuando(f, 'moka', 0) ? 'senala' : 'quieto', t, 0.6, 1); X.save(); X.translate(780, 1880 - 225 - 26); X.scale(0.22, 0.22); mokaArmada(0, 0, 1, 0, 0, t); X.restore(); },
  uno(f, t) { primerPlano(t); mokaBase(360, 1340, 1.25, 0.66 * ease(cl((t - cuando(f, 'caliente', -0.2)) / 1.2)), t); campesina(860, 1880, 'mostrando', t, 0.6, -1); },
  dos(f, t) { primerPlano(t); const r = t > cuando(f, 'ras', 0); mokaFiltro(660, 1340, 1.4, cl((t - cuando(f, 'fino', -0.3)) / 0.6), r, t); if (t > cuando(f, 'ras', -0.3) && t < cuando(f, 'ras', 0.6)) { const k = cl((t - cuando(f, 'ras', -0.3)) / 0.9); rr(520 + 260 * k, 1110, 160, 12, 6, '#2b2b2b'); } campesina(200, 1880, 'senala', t, 0.6, 1); },
  tres(f, t) { primerPlano(t); estufa(400, 1320, 1, 0.8, t); const s = ease(cl((t - cuando(f, 'abierta', 0)) / 1.5)); mokaArmada(400, 1306, 1, s, t > cuando(f, 'claro', 0) ? 1 : 0, t); humo(400, 640, t, 3, 140, 'rgba(255,255,255,0.6)', 0.7 * s); campesina(860, 1880, t > cuando(f, 'retírala', 0) ? 'celebra' : 'quieto', t, 0.6, -1); },
  tip(f, t) { estudio(t); campesina(560, 1880, 'mostrando', t, 0.6, -1);
    tarjetaTip(540, 760, 760, 440, (t - cuando(f, 'trapo', -0.2)) / 0.5, () => { trapo(0, 150, 1); mokaBase(0, 140, 0.8, 0.1, t); humo(0, -80, t, 2, 100, 'rgba(160,170,180,0.6)', 0.6); }); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Sin máquina', 540, 560, M.rojo, 52, (t - cuando(f, 'máquina', 0.1)) / 0.35); pildora('Usa una moka', 540, 680, M.verde, 48, (t - cuando(f, 'moka', 0.1)) / 0.35); },
  uno(f, t) { pildoras(f, t, [['caliente', '1 · Agua caliente', 360, 480, M.rojo], ['válvula', 'Por debajo de la válvula', 360, 600, M.verde]], 44); },
  dos(f, t) { pildoras(f, t, [['fino', '2 · Molido fino', 660, 480, M.rojo], ['ras', 'A ras', 660, 600, M.dorado], ['apretar', 'Sin apretar', 660, 720, M.verde]], 46); },
  tres(f, t) { pildoras(f, t, [['medio', '3 · Fuego medio', 400, 480, M.rojo], ['abierta', 'Tapa abierta', 400, 600, M.dorado], ['claro', 'Sale claro: retírala', 400, 1440, M.verde]], 44); },
  tip(f, t) { pildora('TRUCO', 540, 480, M.rojo, 52, (t - cuando(f, 'Truco', 0)) / 0.35); pildora('Trapo húmedo = sin amargo', 540, 1060, M.verde, 44, (t - cuando(f, 'amargo', 0)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Moka en casa', '¿Y la máquina?', 'No hace falta ☕'); },
  origen(f, t) { hudOrigen(f, t); }
};
