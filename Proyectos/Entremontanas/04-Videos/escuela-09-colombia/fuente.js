/*GUION*/
let GUION = [
  { id:'gancho', t:"¿Sabías que el café llegó a Colombia hace casi trescientos años?", clave:['Colombia','trescientos'] },
  { id:'jesuitas', t:"Se cree que lo trajeron los jesuitas, en el siglo dieciocho.", clave:['jesuitas','dieciocho'] },
  { id:'cura', t:"Y cuenta la historia que un cura de Salazar de las Palmas, en Norte de Santander,", clave:['cura','Salazar','Santander'] },
  { id:'penitencia', t:"ponía de penitencia a sus fieles sembrar matas de café.", clave:['penitencia','sembrar','café'] },
  { id:'regando', t:"Así se fue regando por las montañas.", clave:['regando','montañas'] },
  { id:'familias', t:"Hoy lo cultivan más de quinientas mil familias en todo el país.", clave:['quinientas','mil','familias'] },
  { id:'comparte', t:"Mándaselo a alguien que ama a Colombia.", clave:['Colombia'] },
  { id:'origen', t:"Y si quieres probar un pedacito de esa historia, comenta ORIGEN.", clave:['ORIGEN'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der"};
// ---------- elementos de la plaza de pueblo con iglesia ----------
function casaColonial(x, y, w, h, c, puerta = '#2e6b5e') { rr(x, y, w, h, 4, c); poli([[x - 14, y + 6], [x + w + 14, y + 6], [x + w, y - 40], [x, y - 40]], '#a8442e'); rr(x + w * 0.15, y + h - 150, 70, 150, 6, puerta); rr(x + w * 0.55, y + 50, 90, 80, 6, puerta); rr(x + w * 0.5, y + 130, 120, 14, 4, M.madera2); for (let i = 0; i < 5; i++) rr(x + w * 0.5 + i * 26, y + 100, 6, 34, 2, M.madera2); }
function iglesia(x, y, s) {
  X.save(); X.translate(x, y); X.scale(s, s);
  rr(-220, -520, 440, 520, 6, '#f6f1e4'); poli([[-240, -510], [240, -510], [0, -660]], '#efe8d6'); trazo([[-240, -510], [0, -660], [240, -510]], '#d8cfb8', 10);
  rr(-90, -240, 180, 240, 90, '#7a4a2e'); trazo([[0, -240], [0, 0]], '#5e3a24', 8); circ(0, -400, 54, '#e8dcc2'); circ(0, -400, 40, '#b9d4e6');
  rr(230, -760, 150, 760, 6, '#f6f1e4'); rr(260, -660, 90, 110, 45, '#5e3a24'); circ(305, -600, 22, M.dorado); poli([[220, -760], [390, -760], [305, -880]], '#a8442e'); rr(300, -940, 10, 70, 3, M.tinta); rr(282, -918, 46, 10, 3, M.tinta);
  X.restore();
}
function palma(x, y, s, t) { X.save(); X.translate(x, y); X.scale(s, s); trazo([[0, 0], [10, -300], [0, -560]], '#8a6a4a', 26); for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.45 + Math.sin(t + i) * 0.04; X.save(); X.translate(0, -560); X.rotate(a); X.fillStyle = i % 2 ? '#4a6a33' : '#5e7a36'; X.beginPath(); X.moveTo(0, 0); X.quadraticCurveTo(110, -40, 220, 30); X.quadraticCurveTo(110, 10, 0, 0); X.fill(); X.restore(); } X.restore(); }
function plaza(t) {
  cielo(t, '#bfe0f2', '#f2ecd8');
  X.fillStyle = '#8fa874'; X.beginPath(); X.moveTo(0, 900); for (let i = 0; i <= W; i += 20) X.lineTo(i, 760 + Math.sin(i * 0.007 + 1) * 90); X.lineTo(W, 1000); X.lineTo(0, 1000); X.fill();
  casaColonial(-40, 980, 300, 330, '#f2c14e'); casaColonial(820, 980, 300, 330, '#5b8fd9', '#7a4a2e');
  iglesia(480, 1310, 0.95);
  rr(0, 1300, W, H - 1300, 0, '#d8c4a0'); for (let y = 1300, f = 0; y < H; y += 90, f++) for (let x = (f % 2) * 90; x < W; x += 180) rr(x + 4, y + 4, 172, 82, 8, f % 2 ? '#cbb48e' : '#e2cfac');
  palma(120, 1500, 0.9, t); rr(780, 1480, 220, 24, 8, M.madera); rr(800, 1504, 14, 60, 4, M.madera2); rr(966, 1504, 14, 60, 4, M.madera2);
}
function caminante(x, y, s, t, col = '#2a2420', paso = 0) { const pA = Math.sin(paso * Math.PI * 2) * 14; X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 90, 0.25); rr(-30 + pA * 0.4, -60, 22, 60, 8, '#3a2a1c'); rr(8 - pA * 0.4, -60, 22, 60, 8, '#3a2a1c'); X.fillStyle = col; X.beginPath(); X.moveTo(-60, -400); X.lineTo(60, -400); X.lineTo(90, -50); X.lineTo(-90, -50); X.fill(); circ(0, -450, 52, '#d9a57a'); elip(0, -484, 80, 14, '#1f1a16'); rr(-40, -540, 80, 60, 20, '#1f1a16'); chapola(70, -230, 0.6, t); trazo([[40, -360], [70, -250]], col, 30); X.restore(); }
function fiel(x, y, s, t, col, agacha = 0) { X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 80, 0.25); X.rotate(agacha * 0.25); X.fillStyle = col; X.beginPath(); X.moveTo(-50, -320); X.lineTo(50, -320); X.lineTo(70, 0); X.lineTo(-70, 0); X.fill(); circ(0, -370, 46, '#c98b62'); elip(0, -400, 50, 24, '#2e1c12'); trazo([[30, -280], [90, -120]], col, 26); circ(90, -120, 14, '#c98b62'); X.restore(); }
function montanasCafe(t, k) {
  cielo(t, '#f6d9a4', '#f3e8cf');
  const capa = (base, amp, fr, c, ph) => { X.fillStyle = c; X.beginPath(); X.moveTo(0, H); for (let i = 0; i <= W; i += 10) X.lineTo(i, base + Math.sin(i * fr + ph) * amp + Math.sin(i * fr * 2.3 + ph) * amp * 0.35); X.lineTo(W, H); X.fill(); return i2 => base + Math.sin(i2 * fr + ph) * amp + Math.sin(i2 * fr * 2.3 + ph) * amp * 0.35; };
  const c1 = capa(820, 120, 0.006, '#a9b58f', 1), c2 = capa(1100, 100, 0.009, '#7d9a5e', 3), c3 = capa(1420, 80, 0.013, M.verde, 2);
  [[c1, 0.18, 0], [c2, 0.26, 30], [c3, 0.36, 60]].forEach(([fn, s, o]) => { for (let i = 0; i < 16; i++) { const x = 30 + i * 68 + hash(i + o) * 20; if (hash(i * 7 + o) < k) cafeto(x, fn(x) + 60 + hash(i + 3 + o) * 120, s, t, 0.6); } });
}
function contador(x, y, v) { tarjetaRonda(x, y, 760, 200); txt(Math.round(v).toLocaleString('es-CO') + '+', x, y + 6, 110, M.dorado, 900); }
function casita(x, y, s, c) { X.save(); X.translate(x, y); X.scale(s, s); rr(-40, -60, 80, 60, 4, c); poli([[-50, -56], [50, -56], [0, -100]], '#a8442e'); rr(-10, -34, 20, 34, 3, M.madera2); X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { plaza(t); campesina(760, 1890, t < cuando(f, 'trescientos', 0.6) ? 'senala' : 'sorpresa', t, 0.8, -1); },
  jesuitas(f, t) { montanaCorte(t); const p = cl((t - f.a) / (f.b - f.a)); const [x, y, d] = ruta(0.08 + p * 0.3); caminante(x, y, 0.75 + (1880 - y) * -0.0003, t, '#2a2420', p * 6); },
  cura(f, t) { plaza(t); oscurecer(0.15); },
  penitencia(f, t) {
    plaza(t);
    [[160, '#7a1f3a'], [400, '#2e4a6b'], [640, '#6b4029'], [880, '#354A27']].forEach(([x, c], i) => { const a = t - cuando(f, 'sembrar', 0.5) - i * 0.12; chapola(x + 70, 1780, 0.75, t, cl(a / 0.6)); fiel(x - 30, 1820, 0.8, t, c, a > 0 ? 1 : 0); });
  },
  regando(f, t) { montanasCafe(t, ease((t - f.a) / ((f.b - f.a) * 0.9))); },
  familias(f, t) {
    fondoV('#f3e4c4', '#d8bf93');
    const k = ease((t - cuando(f, 'quinientas', 0.3)) / 1.2);
    for (let i = 0; i < 40; i++) if (hash(i * 3) < k * 1.05) casita(120 + (i % 8) * 120, 1180 + Math.floor(i / 8) * 130, 0.9, ['#f2c14e', '#5b8fd9', '#e8819f', '#8fbf6a', '#f4ecdc'][i % 5]);
  },
  comparte(f, t) { escComparte(f, t); X.save(); X.globalAlpha = 0.9; banderaCol(330, 1770, 420, 110, t); X.restore(); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Casi 300 años', 540, 640, M.dorado, 52, (t - cuando(f, 'trescientos', 0.6)) / 0.35); sello('¿SABÍAS?', 540, 880, (t - f.b + 0.8) / 0.5, -0.1, '#b83a2e', 110); },
  jesuitas(f, t) { pildora('Los jesuitas', 540, 620, M.dorado, 48, (t - cuando(f, 'jesuitas', 0.4)) / 0.35); pildora('Siglo XVIII', 540, 740, M.verde, 48, (t - cuando(f, 'dieciocho', 0.8)) / 0.35); },
  cura(f, t) { letrero(240, 1720, 1, 'SALAZAR', 1.5); pildora('Salazar de las Palmas', 540, 620, M.dorado, 44, (t - cuando(f, 'Salazar', 0.4)) / 0.35); pildora('Norte de Santander', 540, 740, M.verde, 44, (t - cuando(f, 'Santander', 0.8)) / 0.35); },
  penitencia(f, t) { sello('PENITENCIA', 540, 760, (t - cuando(f, 'penitencia', 0.3)) / 0.5, -0.08, '#7a1f3a', 96); pildora('Sembrar café', 540, 1060, M.verde, 50, (t - cuando(f, 'sembrar', 0.5)) / 0.35); },
  regando(f, t) { pildora('Por las montañas', 540, 640, M.verde, 48, (t - cuando(f, 'montañas', 0.6)) / 0.35); },
  familias(f, t) { const k = ease((t - cuando(f, 'quinientas', 0.3)) / 1.2); if (t > cuando(f, 'quinientas', 0.3)) contador(540, 760, 500000 * k); pildora('Familias cafeteras', 540, 960, M.verde, 46, (t - cuando(f, 'familias', 0.6)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Chat de la familia', 'Orgullo colombiano', '¡Mira esto!'); },
  origen(f, t) { hudOrigen(f, t); }
};
