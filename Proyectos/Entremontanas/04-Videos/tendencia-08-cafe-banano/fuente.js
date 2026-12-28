/*GUION*/
let GUION = [
  { id:'gancho', t:"El café con banano es tendencia en TikTok, y en la finca el banano crece junto al café.", clave:['banano','tendencia','finca','café'] },
  { id:'uno', t:"Licúa un banano bien maduro con doscientos mililitros de leche fría.", clave:['Licúa','maduro','leche'] },
  { id:'dos', t:"Sírvelo en un vaso con hielo, hasta la mitad.", clave:['vaso','hielo','mitad'] },
  { id:'tres', t:"Encima, despacio, un café concentrado frío. Mira cómo se forman las capas.", clave:['despacio','concentrado','capas'] },
  { id:'tip', t:"Truco: si el banano tiene pintas negras, queda más dulce, sin una gota de azúcar.", clave:['Truco','pintas','dulce','azúcar'] },
  { id:'comparte', t:"Mándaselo a quien ama el banano.", clave:['ama','banano'] },
  { id:'origen', t:"Y si quieres más recetas frías con café, comenta FRÍO.", clave:['FRIO'] }
];
/*ELEM*/
const PAL_CTA = 'FRIO';
// Escala: campesina a s=0.6 ≈ 400 px (1,6 m). Planos abiertos con todo a escala; los primeros planos traen la campesina cerca (asoma, medio, grande).
const PLANOS = { gancho: 'grande', uno: 'medio', dos: 'asoma-izq', tres: 'asoma-der', tip: 'pequena' };
const SUELO = 1560;
function bananal(t) {
  const g = X.createLinearGradient(0, 0, 0, SUELO); g.addColorStop(0, '#a9d8ea'); g.addColorStop(1, '#f2ead0'); X.fillStyle = g; X.fillRect(0, 0, W, SUELO);
  circ(830, 300, 70, '#fff3c4');
  X.fillStyle = '#8fae8a'; X.beginPath(); X.moveTo(0, 1180); X.quadraticCurveTo(300, 960, 620, 1150); X.quadraticCurveTo(860, 1020, 1080, 1120); X.lineTo(1080, SUELO); X.lineTo(0, SUELO); X.fill();
  X.fillStyle = '#6d9460'; X.beginPath(); X.moveTo(0, 1320); X.quadraticCurveTo(360, 1210, 720, 1320); X.quadraticCurveTo(900, 1270, 1080, 1300); X.lineTo(1080, SUELO); X.lineTo(0, SUELO); X.fill();
  for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) { const x = i * 96 + (r % 2) * 48, y = 1380 + r * 60, s = 0.5 + r * 0.2; X.fillStyle = r % 2 ? '#3f6b2f' : '#4f7a35'; X.beginPath(); X.ellipse(x, y - 30 * s, 50 * s, 40 * s, 0, 0, Math.PI * 2); X.fill(); circ(x - 10 * s, y - 30 * s, 5 * s + 2, '#c8372b'); }
  bananera(140, SUELO + 20, 0.95, t); bananera(960, SUELO + 10, 0.85, t + 2);
  X.fillStyle = '#7aa05a'; X.fillRect(0, SUELO, W, 1940 - SUELO); for (let i = 0; i < 40; i++) trazo([[hash(i) * W, SUELO + 40 + hash(i + 3) * 300], [hash(i) * W + 6, SUELO + 20 + hash(i + 3) * 300]], '#5f8a45', 4);
}
// mata de banano (unos 3,5 m ≈ 850 px a esta distancia se ve ~700 px)
function bananera(x, y, s, t) { X.save(); X.translate(x, y); X.scale(s, s); rr(-26, -620, 52, 620, 20, '#8a9a5a'); rr(-14, -620, 10, 600, 5, '#a3b36a');
  for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.42 + Math.sin(t * 0.8 + i) * 0.04; X.save(); X.translate(0, -610); X.rotate(a); X.fillStyle = i % 2 ? '#4f8a3a' : '#5f9a45'; X.beginPath(); X.ellipse(170, 0, 175, 48, 0, 0, Math.PI * 2); X.fill(); trazo([[0, 0], [340, 0]], '#3f6b2f', 5); X.restore(); }
  X.save(); X.translate(30, -500); for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) { X.save(); X.translate(k * 14 - 20, j * 34); X.rotate(-0.6); rr(-8, -26, 16, 52, 8, '#9cc04a'); X.restore(); } X.restore(); X.restore(); }
function frutaBanano(x, y, s, rot, pintas = 0) { X.save(); X.translate(x, y); X.rotate(rot); X.scale(s, s); X.fillStyle = '#f2cf3a'; X.beginPath(); X.moveTo(-150, -20); X.quadraticCurveTo(0, 160, 150, -20); X.quadraticCurveTo(0, 30, -150, -20); X.fill(); rr(-164, -30, 22, 18, 6, '#6b5a2a'); rr(146, -30, 14, 14, 5, '#3a2a14');
  for (let i = 0; i < pintas; i++) circ(-100 + hash(i) * 200, 14 + hash(i + 5) * 26, 5 + hash(i + 2) * 5, '#4a3214'); X.restore(); }
function racimo(x, y, s) { for (let i = 0; i < 3; i++) frutaBanano(x + i * 12 * s, y - i * 10 * s, s, -0.1 + i * 0.08, 2); }
// mesa a escala: alto 0,75 m ≈ 190 px
function mesaEscala(x) { const y = 1880 - 190; elip(x, 1884, 200, 18, 'rgba(0,0,0,0.25)'); rr(x - 170, y, 340, 20, 6, '#8a5a3c'); rr(x - 150, y + 20, 14, 170, 4, '#6a4330'); rr(x + 136, y + 20, 14, 170, 4, '#6a4330'); return y; }
// primer plano: mesón cercano y fondo de hojas desenfocado
function primerPlano(t) { const g = X.createLinearGradient(0, 0, 0, 1340); g.addColorStop(0, '#d9ecd0'); g.addColorStop(1, '#f2ead0'); X.fillStyle = g; X.fillRect(0, 0, W, 1340);
  X.save(); X.globalAlpha = 0.35; for (let i = 0; i < 9; i++) { X.save(); X.translate(hash(i) * W, 200 + hash(i + 4) * 900); X.rotate(hash(i + 8) * 3); X.fillStyle = '#6d9a55'; X.beginPath(); X.ellipse(0, 0, 260, 70, 0, 0, Math.PI * 2); X.fill(); X.restore(); } X.restore();
  rr(0, 1320, W, 46, 0, '#9a6a48'); rr(0, 1366, W, 600, 0, '#7a4e33'); for (let x = 0; x < W; x += 180) rr(x, 1366, 5, 600, 0, '#6a4330'); }
function licuadora(x, y, s, llena, mezcla, t) { X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 150, 0.25); rr(-130, -150, 260, 150, 24, '#3a3a3a'); circ(0, -76, 26, '#c8372b'); rr(-90, -176, 180, 30, 8, '#2a2a2a');
  poli([[-110, -620], [110, -620], [90, -176], [-90, -176]], 'rgba(225,240,245,0.55)');
  if (llena > 0) { const h = 420 * llena; const c = mezcla > 0.5 ? '#f3e2a8' : '#f6f1e4'; poli([[-90 - 20 * h / 444, -176 - h], [90 + 20 * h / 444, -176 - h], [90, -180], [-90, -180]], c); if (mezcla > 0) for (let i = 0; i < 8; i++) { const a = t * 14 + i; circ(Math.cos(a) * 50, -260 - (i * 40) % (h - 40), 10, 'rgba(255,255,255,0.6)'); } }
  rr(-124, -650, 248, 36, 10, '#2a2a2a'); trazo([[-74, -600], [-64, -200]], 'rgba(255,255,255,0.5)', 12); X.restore(); }
// vaso alto (unos 15 cm reales) con capas de abajo hacia arriba
function vasoCapas(x, y, s, capas, hielo, t) { X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 110, 0.22); const A = 520, an = h => 90 + 12 * h / A;
  poli([[-102, -A], [102, -A], [90, 0], [-90, 0]], 'rgba(225,240,245,0.45)');
  let y0 = 8; capas.forEach(([c, fr]) => { const h = fr * A * 0.9; if (h <= 0) return; poli([[-an(y0 + h), -(y0 + h)], [an(y0 + h), -(y0 + h)], [an(y0), -y0], [-an(y0), -y0]], c); y0 += h; });
  if (hielo > 0) [[-40, -120], [35, -200], [-30, -290], [40, -370], [-35, -440]].forEach(([a, b], i) => { X.save(); X.globalAlpha = cl(hielo * 5 - i) * 0.9; X.translate(a, b + Math.sin(t * 2 + i) * 3); X.rotate(0.3 + i); rr(-34, -34, 68, 68, 12, 'rgba(235,248,255,0.7)'); rr(-22, -26, 24, 14, 6, '#fff'); X.restore(); });
  trazo([[-75, -490], [-66, -40]], 'rgba(255,255,255,0.5)', 12); X.restore(); }
function jarraCafe(x, y, s, rot) { X.save(); X.translate(x, y); X.rotate(rot); X.scale(s, s); poli([[-70, -170], [70, -170], [80, 0], [-80, 0]], 'rgba(225,240,245,0.6)'); poli([[-66, -100], [66, -100], [76, -4], [-76, -4]], '#3b1d0e'); poli([[-70, -170], [-110, -190], [-70, -150]], 'rgba(225,240,245,0.6)'); X.strokeStyle = 'rgba(200,215,220,0.9)'; X.lineWidth = 16; X.beginPath(); X.ellipse(92, -80, 36, 52, 0, -1.4, 1.4); X.stroke(); X.restore(); }
function chorro(x0, y0, x1, y1, t, col = '#3b1d0e', w = 14) { X.strokeStyle = col; X.lineWidth = w; X.lineCap = 'round'; X.beginPath(); X.moveTo(x0, y0); X.quadraticCurveTo(x0 - 6 + Math.sin(t * 9) * 3, (y0 + y1) / 2, x1, y1); X.stroke(); }
// tarjeta gráfica (no es parte del mundo, no rompe la escala)
function tarjetaTip(x, y, w, h, apar, dib) { if (apar <= 0) return; const k = back(cl(apar)); X.save(); X.translate(x, y); X.scale(k, k); rr(-w / 2 + 8, -h / 2 + 10, w, h, 34, 'rgba(0,0,0,0.18)'); rr(-w / 2, -h / 2, w, h, 34, M.crema); dib(); X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { bananal(t); const y = mesaEscala(380); racimo(300, y - 16, 0.32); vasoCapas(440, y, 0.2, [['#f3e2a8', 0.5], ['#6b3a1e', 0.12], ['#3b1d0e', 0.3]], 1, t); campesina(860, 1880, 'senala', t, 0.6, -1); },
  uno(f, t) { primerPlano(t); const k = cl((t - cuando(f, 'leche', 0)) / 0.8); licuadora(380, 1340, 0.95, 0.3 + 0.35 * k, t > cuando(f, 'leche', 0.6) ? 1 : 0, t); frutaBanano(380, 1080 - 200 * (1 - ease(cl((t - cuando(f, 'maduro', -0.2)) / 0.5))), 0.55, -0.3, 6); campesina(860, 1880, 'mostrando', t, 0.6, -1); },
  dos(f, t) { primerPlano(t); const k = ease(cl((t - cuando(f, 'mitad', -0.4)) / 0.9)); vasoCapas(640, 1340, 1, [['#f3e2a8', 0.5 * k]], cl((t - cuando(f, 'hielo', -0.2)) / 0.6), t); licuadora(900, 1340, 0.55, 0.3, 1, 0); campesina(200, 1880, 'senala', t, 0.6, 1); },
  tres(f, t) { primerPlano(t); const k = ease(cl((t - cuando(f, 'despacio', 0)) / 2.2)); vasoCapas(400, 1340, 1, [['#f3e2a8', 0.5], ['#6b3a1e', 0.1 * k], ['#3b1d0e', 0.32 * k]], 1, t); if (k > 0 && k < 1) { jarraCafe(560, 760, 0.7, -0.9); chorro(500, 760, 410, 900 - 300 * k, t); } campesina(860, 1880, t > cuando(f, 'capas', 0) ? 'celebra' : 'quieto', t, 0.6, -1); },
  tip(f, t) { bananal(t); const y = mesaEscala(360); racimo(330, y - 16, 0.32); campesina(640, 1880, 'mostrando', t, 0.6, -1);
    tarjetaTip(540, 760, 760, 420, (t - cuando(f, 'pintas', -0.2)) / 0.5, () => { frutaBanano(-170, 20, 0.7, -0.1, 0); frutaBanano(170, 20, 0.7, -0.1, 14); txt('Normal', -170, 150, 40, M.tinta, 800); txt('Más dulce', 170, 150, 40, M.verde, 900); }); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Tendencia en TikTok', 540, 560, M.rojo, 50, (t - cuando(f, 'tendencia', 0.2)) / 0.35); pildora('El banano da sombra al café', 540, 680, M.verde, 42, (t - cuando(f, 'crece', 0.1)) / 0.35); },
  uno(f, t) { pildoras(f, t, [['Licúa', '1 · Licúa', 360, 480, M.rojo], ['maduro', '1 banano maduro', 360, 600, M.dorado], ['leche', '200 ml de leche fría', 360, 720, M.verde]], 44); },
  dos(f, t) { pildoras(f, t, [['vaso', '2 · Vaso con hielo', 600, 480, M.rojo], ['mitad', 'Hasta la mitad', 600, 600, M.verde]], 46); },
  tres(f, t) { pildoras(f, t, [['despacio', '3 · Café frío encima', 420, 480, M.rojo], ['capas', 'Mira las capas', 420, 1430, M.dorado]], 46); },
  tip(f, t) { pildora('TRUCO', 540, 480, M.rojo, 52, (t - cuando(f, 'Truco', 0)) / 0.35); pildora('Sin azúcar', 540, 1040, M.verde, 46, (t - cuando(f, 'azúcar', 0)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Café con banano', '¡Hagámoslo este finde!', '🍌☕'); },
  origen(f, t) { hudOrigen(f, t); }
};
