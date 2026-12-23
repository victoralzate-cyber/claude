/*GUION*/
let GUION = [
  { id:'gancho', t:"El postre con café más fácil del mundo: solo necesitas dos ingredientes.", clave:['postre','fácil','dos'] },
  { id:'uno', t:"Uno: sirve una bola de helado de vainilla en un vaso.", clave:['Uno','helado','vainilla'] },
  { id:'dos', t:"Dos: prepara un café bien concentrado, recién hecho.", clave:['Dos','concentrado','recién'] },
  { id:'tres', t:"Tres: viértelo caliente sobre el helado, y mira cómo se derrite.", clave:['Tres','caliente','derrite'] },
  { id:'nombre', t:"Se llama affogato, que en italiano significa ahogado.", clave:['affogato','italiano','ahogado'] },
  { id:'comparte', t:"Guárdalo y mándaselo a quien siempre pide postre.", clave:['Guárdalo','postre'] },
  { id:'origen', t:"Y si quieres el recetario completo con café, comenta RECETAS.", clave:['RECETAS'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der", "uno": "grande", "dos": "medio", "nombre": "pequena"};
const PAL_CTA = 'RECETAS';
// ---------- comedor de la finca al mediodía, mantel de cuadros ----------
function comedorMediodia(t) {
  degradado('#f4ead4', '#e9dab8', 0, 1200);
  rr(200, 200, 680, 620, 24, M.madera); rr(224, 224, 632, 572, 14, '#bfe0f0');
  X.save(); X.beginPath(); X.rect(224, 224, 632, 572); X.clip(); degradado('#9fd0ec', '#d8eef6', 224, 796);
  sol(740, 340, 60, t); X.fillStyle = '#7fb069'; X.beginPath(); X.moveTo(224, 796); for (let i = 0; i <= 632; i += 8) X.lineTo(224 + i, 680 - Math.sin(i * 0.012) * 50); X.lineTo(856, 796); X.fill();
  for (let i = 0; i < 6; i++) { const x = 260 + i * 110; rr(x - 6, 640, 12, 100, 4, '#6e4a2c'); circ(x, 620, 46, ['#4f7a35', '#5d8a3e'][i % 2]); for (let j = 0; j < 3; j++) circ(x - 20 + j * 20, 600 + hash(i + j) * 30, 7, M.rojo); }
  X.restore(); rr(528, 224, 24, 572, 0, M.madera); rr(224, 498, 632, 24, 0, M.madera);
  [[120, 840], [960, 840]].forEach(([x, y], i) => { rr(x - 44, y - 90, 88, 90, 14, '#b8643c'); [-0.8, -0.3, 0.2, 0.7].forEach((a, j) => hojaAncha(x, y - 90, a - 1.57 + Math.sin(t + i + j) * 0.05, 80 + j * 6, '#4f7a35')); });
  rr(0, 1180, W, 760, 0, '#f7f1e6');
  X.save(); X.beginPath(); X.rect(0, 1180, W, 760); X.clip(); for (let x = 0; x < W; x += 90) rr(x, 1180, 45, 760, 0, 'rgba(180,42,42,0.35)'); for (let y = 1180; y < H; y += 90) rr(0, y, W, 45, 0, 'rgba(180,42,42,0.35)'); X.restore();
  rr(0, 1170, W, 20, 0, 'rgba(0,0,0,0.08)');
}
// copa de affogato: helado (0-1), café vertido (0-1), derretido (0-1)
function copaAffogato(x, y, s, helado, cafe, der, t) {
  X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 120, 0.2);
  poli([[-130, -280], [130, -280], [100, 0], [-100, 0]], 'rgba(225,240,245,0.5)');
  if (cafe > 0) { const h = 30 + cafe * 120; poli([[-100 - 30 * h / 280, -h], [100 + 30 * h / 280, -h], [98, -8], [-98, -8]], mezcla('#3b1d0e', '#9b6a42', der * 0.6)); }
  if (helado > 0) { const k = back(cl(helado)), r = 105 * k * (1 - der * 0.35); X.save(); X.translate(0, -160 - (1 - der) * 20); circ(0, 0, r, '#f8f0da'); circ(-30, -30, r * 0.35, '#fffaf0');
    for (let i = 0; i < 6; i++) circ(-50 + i * 20, 20 + hash(i) * 30, 4, '#2b1a12');
    if (cafe > 0) { X.fillStyle = 'rgba(80,40,20,0.65)'; X.beginPath(); X.ellipse(10, -r * 0.6, r * 0.6 * cafe, r * 0.25, 0, 0, 7); X.fill(); for (let i = 0; i < 4; i++) { const k2 = ((t * 0.6 + i / 4) % 1) * cafe; rr(-60 + i * 36, -r * 0.4, 14, 40 + k2 * 90, 7, 'rgba(80,40,20,0.6)'); } }
    X.restore(); }
  trazo([[-100, -250], [-82, -30]], 'rgba(255,255,255,0.5)', 12);
  X.restore();
}
function cafetera(x, y, s, rot = 0, vapor = 0, t = 0) { X.save(); X.translate(x, y); X.rotate(rot); X.scale(s, s); poli([[-70, 0], [70, 0], [50, -150], [-50, -150]], '#b9bec6'); rr(-58, -170, 116, 30, 8, '#a9aeb6'); poli([[-50, -170], [50, -170], [70, -290], [-70, -290]], '#c9ced6'); rr(-30, -320, 60, 34, 10, '#2b2b2b'); poli([[60, -270], [120, -300], [70, -240]], '#a9aeb6'); X.strokeStyle = '#2b2b2b'; X.lineWidth = 18; X.beginPath(); X.moveTo(-70, -120); X.quadraticCurveTo(-130, -160, -70, -230); X.stroke(); if (vapor) humo(100, -320, t, 3, 160, 'rgba(255,255,255,0.7)', 0.9); X.restore(); }
function chorro(x0, y0, x1, y1, t, col = '#4a2414', w = 16) { X.strokeStyle = col; X.lineWidth = w; X.lineCap = 'round'; X.beginPath(); X.moveTo(x0, y0); X.quadraticCurveTo(x0 + (x1 - x0) * 0.2 + Math.sin(t * 9) * 4, (y0 + y1) / 2, x1, y1); X.stroke(); }
function cucharon(x, y, s, apar) { if (apar <= 0) return; X.save(); X.translate(x, y); X.rotate(-0.6); X.scale(s, s); rr(-10, -220, 20, 200, 10, '#b9bec6'); elip(0, 0, 60, 40, '#b9bec6'); elip(0, -4, 48, 30, '#f8f0da'); X.restore(); }
function banderaIta(x, y, apar) { if (apar <= 0) return; const k = back(cl(apar)); X.save(); X.translate(x, y); X.scale(k, k); rr(-120, -60, 80, 120, 0, '#009246'); rr(-40, -60, 80, 120, 0, '#f4f5f0'); rr(40, -60, 80, 120, 0, '#ce2b37'); X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { comedorMediodia(t); copaAffogato(420, 1520, 1.3, 1, 1, 0.4, t); campesina(860, 1890, t > cuando(f, 'dos', 0.2) ? 'brazos' : 'sorpresa', t, 0.62, -1); },
  uno(f, t) { comedorMediodia(t); const k = (t - cuando(f, 'helado', 0.1)) / 0.6; copaAffogato(440, 1520, 1.3, k, 0, 0, t); cucharon(700, 1100, 1, (t - f.a) / 0.3); campesina(880, 1890, 'mostrando', t, 0.58, -1); },
  dos(f, t) { comedorMediodia(t); copaAffogato(300, 1520, 1.0, 1, 0, 0, t); cafetera(660, 1520, 1.25, 0, t > cuando(f, 'recién', 0.1) ? 1 : 0, t); campesina(920, 1890, 'senala', t, 0.5, -1); },
  tres(f, t) {
    comedorMediodia(t); const tc = cuando(f, 'caliente', 0.0), k = ease((t - tc) / 1.6), d = ease((t - cuando(f, 'derrite', 0.1)) / 2.0);
    copaAffogato(420, 1560, 1.35, 1, k, d, t);
    if (k > 0 && k < 1) { cafetera(720, 1060, 1.0, -1.4); chorro(560, 1010, 440, 1300, t, '#3b1d0e', 12); } else cafetera(780, 1520, 1.0, 0, 0, t);
  },
  nombre(f, t) { fondoV('#f3e2c2', '#cfa978'); copaAffogato(540, 1600, 1.9, 1, 1, 0.8, t); campesina(910, 1890, 'senala', t, 0.5, -1); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Postre fácil', 540, 500, M.verde, 54, (t - cuando(f, 'postre', 0.3)) / 0.35); sello('2 INGREDIENTES', 540, 700, (t - cuando(f, 'dos', 0.2)) / 0.5, -0.08, M.rojo, 72); },
  uno(f, t) { pildora('PASO 1', 540, 480, M.rojo, 54, (t - f.a) / 0.35); pildora('Helado de vainilla', 540, 600, M.verde, 46, (t - cuando(f, 'vainilla', 0.3)) / 0.35); },
  dos(f, t) { pildora('PASO 2', 540, 480, M.rojo, 54, (t - f.a) / 0.35); pildora('Café concentrado', 540, 600, M.verde, 46, (t - cuando(f, 'concentrado', 0.4)) / 0.35); pildora('Recién hecho', 540, 710, M.dorado, 42, (t - cuando(f, 'recién', 0.3)) / 0.35); },
  tres(f, t) { pildora('PASO 3', 540, 480, M.rojo, 54, (t - f.a) / 0.35); pildora('Café caliente', 540, 600, M.verde, 46, (t - cuando(f, 'caliente', 0.3)) / 0.35); pildora('¡Se derrite!', 540, 710, M.dorado, 46, (t - cuando(f, 'derrite', 0.3)) / 0.35); },
  nombre(f, t) { pildora('Affogato', 540, 500, M.verde, 64, (t - cuando(f, 'affogato', 0.3)) / 0.35); banderaIta(540, 680, (t - cuando(f, 'italiano', 0.2)) / 0.4); pildora('= ahogado', 540, 850, M.dorado, 50, (t - cuando(f, 'ahogado', 0.3)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Postre en 2 minutos', '¿Café con helado?', '¡Hoy mismo lo hago!'); pildora('Guárdalo', 430, 1680, M.verde, 46, (t - cuando(f, 'Guárdalo', 0.2)) / 0.35); },
  origen(f, t) { hudOrigen(f, t); }
};
