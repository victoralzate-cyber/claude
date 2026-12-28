/*GUION*/
let GUION = [
  { id:'gancho', t:"Se acaba el dos mil veintiséis, y desde la finca queremos darte las gracias.", clave:['acaba','finca','gracias'] },
  { id:'anio', t:"Gracias por cada taza, cada comentario y cada vez que compartiste nuestra historia.", clave:['taza','comentario','compartiste'] },
  { id:'deseos', t:"Para el dos mil veintisiete te deseamos mañanas tranquilas, mesas llenas y gente buena alrededor.", clave:['deseamos','tranquilas','llenas','buena'] },
  { id:'cafe', t:"Y que nunca te falte un buen café para empezar el día.", clave:['nunca','café','día'] },
  { id:'brindis', t:"Que sea un año para crecer, sorbo a sorbo. ¡Feliz año nuevo!", clave:['crecer','sorbo','Feliz','nuevo'] },
  { id:'comparte', t:"Mándaselo a quien quieres que tenga un gran año.", clave:['quieres','gran','año'] },
  { id:'origen', t:"Y si quieres empezar el año con café de origen, comenta ORIGEN.", clave:['ORIGEN'] }
];
/*ELEM*/
const PLANOS = { gancho: 'asoma-der', anio: 'grande', deseos: 'medio', cafe: 'pequena', brindis: 'grande' };
// ---------- terraza de la finca a medianoche, con faroles y luces ----------
function nocheFinca(t, luz = 0) {
  const g = X.createLinearGradient(0, 0, 0, 1300); g.addColorStop(0, '#0f1a2e'); g.addColorStop(0.7, '#25324a'); g.addColorStop(1, '#3a3a4a'); X.fillStyle = g; X.fillRect(0, 0, W, 1300);
  for (let i = 0; i < 90; i++) { const x = hash(i) * W, y = hash(i + 50) * 900, a = 0.35 + 0.5 * Math.abs(Math.sin(t * 1.5 + i)); circ(x, y, 1.5 + hash(i + 9) * 2.5, `rgba(255,244,214,${a})`); }
  circ(860, 260, 70, '#f6ecc8'); circ(890, 245, 64, '#1a2640');
  X.fillStyle = '#1f2f22'; X.beginPath(); X.moveTo(0, 1000); X.quadraticCurveTo(240, 760, 480, 930); X.quadraticCurveTo(720, 760, 1080, 900); X.lineTo(1080, 1300); X.lineTo(0, 1300); X.fill();
  X.fillStyle = '#26402a'; X.beginPath(); X.moveTo(0, 1080); X.quadraticCurveTo(300, 940, 620, 1060); X.quadraticCurveTo(860, 980, 1080, 1040); X.lineTo(1080, 1300); X.lineTo(0, 1300); X.fill();
  for (let i = 0; i < 9; i++) { const x = 60 + i * 120, y = 1000 + Math.sin(i) * 20 - (i % 2) * 30; circ(x, y, 5, `rgba(255,214,120,${0.4 + 0.4 * Math.abs(Math.sin(t * 2 + i))})`); }
  // corredor de la casa
  rr(0, 1180, W, 30, 0, '#5a3d2a'); rr(0, 1210, W, 730, 0, '#7a4e33'); for (let x = 0; x < W; x += 110) rr(x, 1210, 6, 730, 0, '#6a4330');
  [60, 1020].forEach(x => rr(x - 14, 300, 28, 900, 6, '#5a3d2a')); rr(0, 286, W, 30, 6, '#4a3222');
  bombillos(t, 330);
}
function bombillos(t, y0) { X.strokeStyle = '#2a2a2a'; X.lineWidth = 3; X.beginPath(); for (let x = 40; x <= 1040; x += 10) { const y = y0 + Math.sin(Math.PI * (x - 40) / 500) * 50; x === 40 ? X.moveTo(x, y) : X.lineTo(x, y); } X.stroke();
  for (let i = 0; i < 14; i++) { const x = 70 + i * 70, y = y0 + Math.sin(Math.PI * (x - 40) / 500) * 50 + 18, c = ['#f6c453', '#e8734a', '#f6ecc8', '#9fd18b'][i % 4]; X.save(); X.globalAlpha = 0.3; circ(x, y, 22, c); X.restore(); circ(x, y, 10, c); } }
function farol(x, y, s, apar, texto) { if (apar <= 0) return; const k = ease(cl(apar)); X.save(); X.translate(x, y - k * 40 + Math.sin(performance.now ? 0 : 0) * 0); X.scale(s * back(cl(apar)), s * back(cl(apar)));
  X.save(); X.globalAlpha = 0.35; circ(0, 0, 150, '#f6c453'); X.restore();
  X.fillStyle = '#e8734a'; X.beginPath(); X.moveTo(-70, -90); X.quadraticCurveTo(-100, 0, -60, 90); X.lineTo(60, 90); X.quadraticCurveTo(100, 0, 70, -90); X.closePath(); X.fill();
  X.fillStyle = '#f6c453'; X.beginPath(); X.moveTo(-40, -80); X.quadraticCurveTo(-60, 0, -34, 80); X.lineTo(34, 80); X.quadraticCurveTo(60, 0, 40, -80); X.closePath(); X.fill();
  rr(-50, 86, 100, 16, 6, '#7a4e33'); rr(-40, -104, 80, 16, 6, '#7a4e33');
  if (texto) { rr(-170, 130, 340, 70, 35, M.crema); txt(texto, 0, 176, 36, M.tinta, 900); }
  X.restore(); }
function uvas(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); elip(0, 10, 120, 26, 'rgba(0,0,0,0.2)'); X.fillStyle = '#f4efe4'; X.beginPath(); X.ellipse(0, -10, 120, 40, 0, 0, Math.PI); X.fill();
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = i < 8 ? 60 : 26; circ(Math.cos(a) * r, -20 + Math.sin(a) * r * 0.35 - (i < 8 ? 0 : 22), 22, i % 2 ? '#6d3a7a' : '#7d4a8a'); } trazo([[0, -60], [10, -90]], '#5a7a3a', 6); X.restore(); }
function relojMedianoche(x, y, s, t, k) { X.save(); X.translate(x, y); X.scale(s, s); circ(0, 0, 100, '#5a3d2a'); circ(0, 0, 86, '#fbf8f1'); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; circ(Math.cos(a) * 70, Math.sin(a) * 70, 5, M.tinta); }
  const am = -Math.PI / 2 - 0.5 * (1 - k); trazo([[0, 0], [Math.cos(am) * 66, Math.sin(am) * 66]], M.tinta, 6); trazo([[0, 0], [0, -46]], M.tinta, 9); circ(0, 0, 9, M.rojo); X.restore(); }
function anioLuces(x, y, s, apar, t) { if (apar <= 0) return; const k = back(cl(apar)); X.save(); X.translate(x, y); X.scale(s * k, s * k); X.shadowColor = '#f6c453'; X.shadowBlur = 40 + 15 * Math.sin(t * 4);
  txt('2027', 0, 0, 260, '#f6d36b', 900); X.shadowBlur = 0; X.restore(); }
function confeti(t, t0) { if (t < t0) return; const e = t - t0; for (let i = 0; i < 70; i++) { const x = hash(i) * W + Math.sin(e * 2 + i) * 30, y = -40 + (e * (220 + hash(i + 7) * 260) + hash(i + 3) * 400) % 1300; X.save(); X.translate(x, y); X.rotate(e * 3 + i); rr(-8, -4, 16, 8, 2, [M.dorado, M.rojo, M.crema, '#9fd18b'][i % 4]); X.restore(); } }
function mesaNoche(x, y) { rr(x - 320, y, 640, 26, 8, '#4a3222'); rr(x - 290, y + 26, 22, 220, 6, '#3d2a1e'); rr(x + 268, y + 26, 22, 220, 6, '#3d2a1e'); X.save(); X.globalAlpha = 0.6; rr(x - 300, y - 4, 600, 10, 4, M.crema); X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { nocheFinca(t); letrero(420, 1180, 1, '2026', 1.5); taza(640, 1170, 0.55, '#2a140a', 1, t); campesina(860, 1880, 'mostrando', t, 0.6, -1); },
  anio(f, t) { nocheFinca(t); mesaNoche(470, 1200); [0, 1, 2].forEach(i => taza(310 + i * 160, 1190, 0.45, '#2a140a', 1, t + i)); campesina(860, 1880, 'celebra', t, 0.6, -1); },
  deseos(f, t) { nocheFinca(t); farol(250, 600, 0.95, (t - cuando(f, 'tranquilas', -0.2)) / 0.6); farol(540, 500, 0.95, (t - cuando(f, 'llenas', -0.2)) / 0.6); farol(830, 600, 0.95, (t - cuando(f, 'buena', -0.2)) / 0.6); campesina(860, 1880, 'senala', t, 0.6, -1); },
  cafe(f, t) { nocheFinca(t); mesaNoche(500, 1220); uvas(330, 1210, 0.9); taza(560, 1210, 0.6, '#2a140a', 1, t); bolsa(740, 1220, BOLSAS[3][0], 0.75, BOLSAS[3][1]); relojMedianoche(540, 700, 1, t, ease((t - f.a) / (f.b - f.a))); campesina(900, 1880, 'sorbo', t, 0.55, -1); },
  brindis(f, t) { nocheFinca(t); confeti(t, cuando(f, 'Feliz', -0.1)); anioLuces(540, 760, 1, (t - f.a) / 0.6, t); taza(230, 1190, 0.6, '#2a140a', 1, t); taza(430, 1190, 0.6, '#2a140a', 1, t + 1); campesina(860, 1880, 'celebra', t, 0.6, -1); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { sello('GRACIAS', 540, 700, (t - cuando(f, 'gracias', 0.1)) / 0.5, -0.08, M.dorado, 110); },
  anio(f, t) { pildoras(f, t, [['taza', 'Cada taza', 540, 600, M.dorado], ['comentario', 'Cada comentario', 540, 720, M.verde], ['compartiste', 'Cada vez que compartiste', 540, 840, M.rojo]], 46); },
  deseos(f, t) { pildoras(f, t, [['tranquilas', 'Mañanas tranquilas', 540, 860, M.dorado], ['llenas', 'Mesas llenas', 540, 980, M.verde], ['buena', 'Gente buena alrededor', 540, 1100, M.rojo]], 48); },
  cafe(f, t) { pildora('Un buen café cada mañana', 540, 1000, M.dorado, 46, (t - cuando(f, 'café', 0.2)) / 0.35); },
  brindis(f, t) { sello('¡FELIZ AÑO NUEVO!', 540, 1000, (t - cuando(f, 'Feliz', 0.1)) / 0.5, -0.06, M.rojo, 80); },
  comparte(f, t) { hudComparte(f, t, 'Feliz 2027', '¡Feliz año! ☕', 'Sorbo a sorbo 🤎'); },
  origen(f, t) { hudOrigen(f, t); }
};
