/*GUION*/
let GUION = [
  { id:'gancho', t:"La espuma fría de azúcar morena es viral. Nosotros la hacemos con panela.", clave:['espuma','viral','panela'] },
  { id:'uno', t:"En un frasco pon cien mililitros de crema de leche fría y una cucharada de panela rallada.", clave:['frasco','crema','panela'] },
  { id:'dos', t:"Tapa y agita treinta segundos, hasta que espese.", clave:['agita','treinta','espese'] },
  { id:'tres', t:"Vaso con hielo, café frío, y la espuma encima, despacito.", clave:['hielo','café','espuma'] },
  { id:'tip', t:"Un toque de canela por encima, y sabe a postre de la abuela.", clave:['canela','postre','abuela'] },
  { id:'comparte', t:"Mándaselo a quien le pone panela a todo.", clave:['panela','todo'] },
  { id:'origen', t:"Y si quieres más recetas frías con café, comenta FRÍO.", clave:['FRIO'] }
];
/*ELEM*/
const PAL_CTA = 'FRIO';
// Escala: campesina a s=0.6 ≈ 400 px. Planos abiertos a escala; en primeros planos ella solo se asoma o sale de medio cuerpo.
const PLANOS = { gancho: 'grande', uno: 'medio', dos: 'asoma-izq', tres: 'asoma-der', tip: 'pequena' };
const SUELO = 1560;
// patio de la casa a media tarde: pared encalada, buganvilla, hamaca y baldosa
function patio(t) {
  const g = X.createLinearGradient(0, 0, 0, 700); g.addColorStop(0, '#f7c88a'); g.addColorStop(1, '#fbe3b8'); X.fillStyle = g; X.fillRect(0, 0, W, 700);
  X.fillStyle = '#f1e6d0'; X.fillRect(0, 560, W, SUELO - 560); rr(0, 520, W, 60, 0, '#a8452f'); for (let x = 0; x < W; x += 50) rr(x, 520, 4, 60, 0, '#8a3624');
  X.save(); X.globalAlpha = 0.18; poli([[0, 580], [W, 580], [W, 1100], [0, 820]], '#c98a4a'); X.restore();
  for (let i = 0; i < 26; i++) { const x = 40 + hash(i) * 300, y = 600 + hash(i + 7) * 300; circ(x, y, 26 + hash(i + 3) * 20, i % 3 ? '#c4307a' : '#d84a8f'); } for (let i = 0; i < 12; i++) circ(60 + hash(i + 40) * 280, 640 + hash(i + 50) * 260, 18, '#3f6b2f');
  rr(560, 760, 300, 360, 10, '#2f5a6a'); rr(578, 778, 264, 324, 6, '#8fc0cf'); rr(706, 778, 8, 324, 0, '#2f5a6a');
  // hamaca entre dos columnas (a escala: 2,5 m)
  rr(300, 640, 26, SUELO - 640, 6, '#7a4e33'); rr(980, 640, 26, SUELO - 640, 6, '#7a4e33');
  X.fillStyle = '#e0573c'; X.beginPath(); X.moveTo(326, 1100); X.quadraticCurveTo(650, 1440, 980, 1100); X.quadraticCurveTo(650, 1360, 326, 1100); X.fill(); for (let i = 0; i < 6; i++) { X.strokeStyle = ['#f6c453', '#2f6a5a', '#f1e6d0'][i % 3]; X.lineWidth = 8; X.beginPath(); X.moveTo(340, 1110 + i * 4); X.quadraticCurveTo(650, 1360 + i * 12, 966, 1110 + i * 4); X.stroke(); }
  X.fillStyle = '#c96a4a'; X.fillRect(0, SUELO, W, 1940 - SUELO); for (let y = SUELO; y < 1940; y += 90) for (let x = (y / 90 % 2) * 60; x < W; x += 120) rr(x + 3, y + 3, 114, 84, 4, '#d27a5a');
  maceta(150, 1880, t);
}
function maceta(x, y, t) { poli([[x - 50, y], [x + 50, y], [x + 62, y - 100], [x - 62, y - 100]], '#a8552f'); for (let i = 0; i < 7; i++) { X.save(); X.translate(x, y - 100); X.rotate(-1.2 + i * 0.4 + Math.sin(t + i) * 0.03); X.fillStyle = '#4f7a35'; X.beginPath(); X.ellipse(0, -70, 18, 70, 0, 0, Math.PI * 2); X.fill(); X.restore(); } }
function primerPlano(t) { const g = X.createLinearGradient(0, 0, 0, 1340); g.addColorStop(0, '#fbe3b8'); g.addColorStop(1, '#f1e6d0'); X.fillStyle = g; X.fillRect(0, 0, W, 1340);
  X.save(); X.globalAlpha = 0.14; for (let i = 0; i < 12; i++) circ(hash(i) * W, 150 + hash(i + 4) * 1000, 40 + hash(i + 8) * 50, i % 3 ? '#d84a8f' : '#4f7a35'); X.restore(); rr(600, 300, 360, 440, 14, 'rgba(47,90,106,0.25)');
  rr(0, 1320, W, 46, 0, '#c9b48f'); rr(0, 1366, W, 600, 0, '#e9dcc0'); for (let x = 0; x < W; x += 120) rr(x, 1366, 4, 600, 0, '#d8c7a8'); }
function frasco(x, y, s, crema, panela, agita, espeso, t) { X.save(); X.translate(x, y); X.rotate(agita ? Math.sin(t * 22) * 0.18 : 0); X.scale(s, s); sombraSuelo(0, 0, 100, 0.2);
  rr(-100, -300, 200, 300, 30, 'rgba(225,240,245,0.5)'); if (crema > 0) { const h = 120 * crema * (1 + espeso * 0.6); rr(-90, -10 - h, 180, h, 20, espeso > 0.5 ? '#e9d3ac' : '#f6f1e4'); if (espeso > 0) for (let i = 0; i < 10; i++) circ(-70 + hash(i) * 140, -20 - hash(i + 3) * (h - 20), 8, 'rgba(255,255,255,0.7)'); }
  if (panela > 0 && espeso < 0.5) for (let i = 0; i < 14; i++) circ(-60 + hash(i + 20) * 120, -20 - 130 * crema + (1 - panela) * -200 + hash(i) * 40, 7, '#9a5a24');
  rr(-110, -340, 220, 50, 12, '#c8372b'); trazo([[-70, -270], [-64, -40]], 'rgba(255,255,255,0.5)', 12); X.restore(); }
function cajaCrema(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 70, 0.2); rr(-60, -220, 120, 220, 10, '#f4efe4'); poli([[-60, -220], [60, -220], [0, -270]], '#e6dccb'); rr(-60, -160, 120, 60, 0, '#5b8fd9'); txt('CREMA', 0, -120, 26, '#fff', 900); X.restore(); }
function platoPanela(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); elip(0, 10, 130, 30, 'rgba(0,0,0,0.18)'); elip(0, 0, 130, 34, '#f4efe4'); for (let i = 0; i < 30; i++) circ(-90 + hash(i) * 180, -6 - hash(i + 4) * 26, 9, i % 2 ? '#9a5a24' : '#b8743a'); rr(120, -110, 120, 80, 12, '#a8682e'); X.restore(); }
function canela(x, y, s, rot) { X.save(); X.translate(x, y); X.rotate(rot); X.scale(s, s); rr(-110, -16, 220, 32, 14, '#8a4a22'); rr(-110, -16, 220, 10, 8, '#a8622e'); X.restore(); }
function mesaEscala(x) { const y = 1880 - 190; elip(x, 1884, 200, 18, 'rgba(0,0,0,0.25)'); rr(x - 170, y, 340, 20, 6, '#8a5a3c'); rr(x - 150, y + 20, 14, 170, 4, '#6a4330'); rr(x + 136, y + 20, 14, 170, 4, '#6a4330'); return y; }
// primer plano: mesón cercano y fondo de hojas desenfocado
function vasoCapas(x, y, s, capas, hielo, t) { X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 110, 0.22); const A = 520, an = h => 90 + 12 * h / A;
  poli([[-102, -A], [102, -A], [90, 0], [-90, 0]], 'rgba(225,240,245,0.45)');
  let y0 = 8; capas.forEach(([c, fr]) => { const h = fr * A * 0.9; if (h <= 0) return; poli([[-an(y0 + h), -(y0 + h)], [an(y0 + h), -(y0 + h)], [an(y0), -y0], [-an(y0), -y0]], c); y0 += h; });
  if (hielo > 0) [[-40, -120], [35, -200], [-30, -290], [40, -370], [-35, -440]].forEach(([a, b], i) => { X.save(); X.globalAlpha = cl(hielo * 5 - i) * 0.9; X.translate(a, b + Math.sin(t * 2 + i) * 3); X.rotate(0.3 + i); rr(-34, -34, 68, 68, 12, 'rgba(235,248,255,0.7)'); rr(-22, -26, 24, 14, 6, '#fff'); X.restore(); });
  trazo([[-75, -490], [-66, -40]], 'rgba(255,255,255,0.5)', 12); X.restore(); }
function chorro(x0, y0, x1, y1, t, col = '#3b1d0e', w = 14) { X.strokeStyle = col; X.lineWidth = w; X.lineCap = 'round'; X.beginPath(); X.moveTo(x0, y0); X.quadraticCurveTo(x0 - 6 + Math.sin(t * 9) * 3, (y0 + y1) / 2, x1, y1); X.stroke(); }
// tarjeta gráfica (no es parte del mundo, no rompe la escala)
function tarjetaTip(x, y, w, h, apar, dib) { if (apar <= 0) return; const k = back(cl(apar)); X.save(); X.translate(x, y); X.scale(k, k); rr(-w / 2 + 8, -h / 2 + 10, w, h, 34, 'rgba(0,0,0,0.18)'); rr(-w / 2, -h / 2, w, h, 34, M.crema); dib(); X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { patio(t); const y = mesaEscala(700); vasoCapas(660, y, 0.2, [['#3b1d0e', 0.62], ['#e9d3ac', 0.22]], 1, t); vasoCapas(760, y, 0.2, [['#3b1d0e', 0.62], ['#e9d3ac', 0.22]], 1, t + 1); campesina(300, 1900, 'senala', t, 0.6, 1); },
  uno(f, t) { primerPlano(t); frasco(340, 1340, 1.05, cl((t - cuando(f, 'crema', -0.2)) / 0.6), cl((t - cuando(f, 'panela', -0.2)) / 0.5), 0, 0, t); cajaCrema(110, 1340, 0.8); platoPanela(510, 1336, 0.6); campesina(860, 1880, 'mostrando', t, 0.6, -1); },
  dos(f, t) { primerPlano(t); const e = cl((t - cuando(f, 'agita', 0)) / 1.8); frasco(640, 1340, 1.1, 1, 1, e > 0 && e < 1 ? 1 : 0, e, t); campesina(200, 1880, 'celebra', t, 0.6, 1); },
  tres(f, t) { primerPlano(t); const k = ease(cl((t - cuando(f, 'espuma', -0.2)) / 1.4)); vasoCapas(400, 1340, 1, [['#3b1d0e', 0.62 * ease(cl((t - cuando(f, 'café', -0.3)) / 0.8))], ['#e9d3ac', 0.22 * k]], cl((t - cuando(f, 'hielo', -0.2)) / 0.6), t);
    if (k > 0 && k < 1) { X.save(); X.translate(560, 700); X.rotate(-1.1); rr(-80, -150, 160, 150, 26, 'rgba(225,240,245,0.6)'); rr(-70, -60, 140, 50, 16, '#e9d3ac'); X.restore(); chorro(470, 720, 410, 860, t, '#e9d3ac', 26); } campesina(860, 1880, 'senala', t, 0.6, -1); },
  tip(f, t) { patio(t); const y = mesaEscala(380); vasoCapas(380, y, 0.2, [['#3b1d0e', 0.62], ['#e9d3ac', 0.22]], 1, t); campesina(660, 1880, 'sorbo', t, 0.6, -1);
    tarjetaTip(540, 760, 760, 420, (t - cuando(f, 'canela', -0.2)) / 0.5, () => { vasoCapas(-150, 150, 0.5, [['#3b1d0e', 0.62], ['#e9d3ac', 0.22]], 1, t); for (let i = 0; i < 14; i++) circ(-210 + hash(i) * 120, -120 + hash(i + 3) * 14, 5, '#8a4a22'); canela(150, -20, 0.9, -0.4); canela(170, 40, 0.9, -0.3); }); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Espuma fría', 540, 560, M.rojo, 52, (t - cuando(f, 'espuma', 0.2)) / 0.35); pildora('…pero con panela', 540, 680, M.dorado, 48, (t - cuando(f, 'panela', 0.1)) / 0.35); },
  uno(f, t) { pildoras(f, t, [['frasco', '1 · En un frasco', 380, 480, M.rojo], ['crema', '100 ml de crema fría', 380, 600, M.verde], ['panela', '1 cda de panela rallada', 380, 720, M.dorado]], 44); },
  dos(f, t) { pildoras(f, t, [['agita', '2 · Agita', 640, 480, M.rojo], ['treinta', '30 segundos', 640, 600, M.dorado], ['espese', 'Hasta que espese', 640, 720, M.verde]], 46); },
  tres(f, t) { pildoras(f, t, [['hielo', '3 · Hielo + café frío', 420, 480, M.rojo], ['espuma', 'Espuma encima', 420, 600, M.verde]], 46); },
  tip(f, t) { pildora('TRUCO', 540, 480, M.rojo, 52, (t - cuando(f, 'canela', 0)) / 0.35); pildora('Sabe a postre de la abuela', 540, 1040, M.verde, 44, (t - cuando(f, 'postre', 0)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Espuma de panela', '¿Le pongo panela? 😋', '¡A todo!'); },
  origen(f, t) { hudOrigen(f, t); }
};
