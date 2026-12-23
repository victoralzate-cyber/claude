/*GUION*/
let GUION = [
  { id:'gancho', t:"Un regalo que se ve caro y cuesta poco: arma tu kit de café.", clave:['caro','poco','kit'] },
  { id:'uno', t:"Uno: una bolsa de café de origen, en grano o molido para su método.", clave:['Uno','bolsa','método'] },
  { id:'dos', t:"Dos: una taza bonita o un método sencillo, como una prensa francesa.", clave:['Dos','taza','prensa'] },
  { id:'tres', t:"Tres: una tarjeta escrita a mano con las notas de cata.", clave:['Tres','tarjeta','notas'] },
  { id:'envuelve', t:"Envuélvelo en papel kraft con una cinta roja, y listo: un regalo con historia.", clave:['kraft','cinta','historia'] },
  { id:'comparte', t:"Guárdalo y mándaselo a quien deja los regalos para última hora.", clave:['Guárdalo','última'] },
  { id:'origen', t:"Y si quieres la guía completa para regalar café, comenta REGALO.", clave:['REGALO'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der", "uno": "grande", "envuelve": "medio"};
const PAL_CTA = 'REGALO';
// ---------- mesa de empaque navideña: papel kraft, cintas y luces ----------
function mesaEmpaque(t) {
  degradado('#efdcbc', '#dcc195', 0, 1380);
  X.strokeStyle = '#2f4422'; X.lineWidth = 4; X.beginPath(); X.moveTo(0, 250); for (let x = 0; x <= W; x += 20) X.lineTo(x, 250 + Math.sin(x * 0.01 + 1) * 50 + 50); X.stroke();
  for (let i = 0; i < 14; i++) { const x = 40 + i * 76, y = 300 + Math.sin(x * 0.01 + 1) * 50; X.globalAlpha = 0.35 + 0.35 * Math.abs(Math.sin(t * 3 + i)); circ(x, y + 12, 26, ['#f6c453', '#c8372b', '#7fb069'][i % 3]); X.globalAlpha = 1; circ(x, y + 12, 13, ['#f6c453', '#c8372b', '#7fb069'][i % 3]); }
  rr(80, 520, 300, 360, 16, M.madera); rr(96, 536, 268, 328, 10, '#3b5230'); txt('Lista de', 230, 600, 40, M.crema, 800, 'Allura'); txt('regalos', 230, 650, 54, M.crema, 400, 'Allura'); [0, 1, 2].forEach(i => { rr(130, 710 + i * 50, 28, 28, 6, M.crema); trazo([[176, 724 + i * 50], [330, 724 + i * 50]], 'rgba(245,235,213,0.6)', 5); });
  X.save(); X.translate(840, 760); for (let i = 0; i < 6; i++) { const a = i * 1.05; trazo([[0, 0], [Math.cos(a) * 110, Math.sin(a) * 110]], '#3f6b35', 18); } circ(0, 0, 18, M.rojo); circ(30, -24, 14, M.rojo); X.restore();
  rr(0, 1380, W, 44, 0, M.madera); rr(0, 1424, W, 520, 0, '#9a6e48');
  X.save(); X.globalAlpha = 0.9; rr(60, 1440, 960, 260, 10, '#c9a77a'); for (let i = 0; i < 8; i++) trazo([[80 + i * 120, 1450], [140 + i * 120, 1690]], 'rgba(120,85,50,0.15)', 4); X.restore();
}
function prensa(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 100, 0.22); rr(-80, -300, 160, 300, 18, 'rgba(225,240,245,0.6)'); rr(-74, -200, 148, 194, 14, '#3a1d0e'); rr(-86, -310, 172, 30, 10, '#b9bec6'); rr(-8, -380, 16, 80, 6, '#b9bec6'); circ(0, -390, 20, M.tinta); X.strokeStyle = '#b9bec6'; X.lineWidth = 18; X.beginPath(); X.arc(100, -150, 60, -1.3, 1.3); X.stroke(); rr(-90, -40, 180, 30, 8, '#b9bec6'); X.restore(); }
function tarjetaRegalo(x, y, s, apar, esc = 1) { if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.rotate(-0.08); X.scale(s * k, s * k); rr(-200, -130, 400, 260, 14, M.crema); rr(-200, -130, 400, 26, 10, M.rojo); txt('Para ti', -60, -60, 48, M.cafe, 400, 'Allura');
  const lin = ['Notas: cacao,', 'almendra y', 'frutos rojos'];
  lin.forEach((l, i) => { X.save(); X.beginPath(); X.rect(-180, -40 + i * 50, 360 * cl(esc * 3 - i), 50); X.clip(); txt(l, -20, -10 + i * 50, 40, M.tinta, 400, 'Allura'); X.restore(); });
  X.restore(); }
// paquete kraft: env 0-1 envuelto, cinta 0-1
function paquete(x, y, s, env, cinta, t) {
  X.save(); X.translate(x, y); X.scale(s, s); sombraSuelo(0, 0, 230, 0.22);
  const h = 360 * ease(env);
  if (h > 0) { rr(-230, -h, 460, h, 16, '#c39a68'); for (let i = 0; i < 6; i++) trazo([[-200 + i * 80, -h + 10], [-170 + i * 80, -10]], 'rgba(120,85,50,0.18)', 4); }
  if (cinta > 0) { const c = ease(cinta); rr(-24, -360 * c, 48, 360 * c, 4, '#c8372b'); if (cinta > 0.5) { rr(-230, -200, 460 * ease((cinta - 0.5) * 2), 44, 4, '#c8372b'); } if (cinta > 0.85) { elip(-56, -390, 64, 38, '#c8372b', -0.5); elip(56, -390, 64, 38, '#c8372b', 0.5); circ(0, -376, 24, '#9e2a22'); X.save(); X.translate(150, -300); X.rotate(0.4 + Math.sin(t) * 0.05); for (let i = 0; i < 5; i++) trazo([[0, 0], [Math.cos(i * 1.2) * 60, Math.sin(i * 1.2) * 60]], '#3f6b35', 12); circ(0, 0, 12, M.rojo); X.restore(); } }
  X.restore();
}
/*ESC*/
const ESC = {
  gancho(f, t) { mesaEmpaque(t); paquete(540, 1640, 1, 1, 1, t); campesina(900, 1880, t < cuando(f, 'kit', 0.3) ? 'senala' : 'celebra', t, 0.62, -1); },
  uno(f, t) { mesaEmpaque(t); const k = back((t - cuando(f, 'bolsa', 0.3)) / 0.5); if (k > 0) bolsa(540, 1640, BOLSAS[2][0], 1.5 * k, BOLSAS[2][1]); campesina(900, 1880, 'mostrando', t, 0.6, -1); },
  dos(f, t) { mesaEmpaque(t); bolsa(320, 1640, BOLSAS[2][0], 1.2, BOLSAS[2][1]); const kt = back((t - cuando(f, 'taza', 0.3)) / 0.5), kp = back((t - cuando(f, 'prensa', 0.3)) / 0.5); if (kt > 0) taza(620, 1640, 0.9 * kt, '#150c07', 1, t); if (kp > 0) prensa(860, 1660, 1.1 * kp); },
  tres(f, t) { mesaEmpaque(t); bolsa(250, 1640, BOLSAS[2][0], 1.0, BOLSAS[2][1]); taza(460, 1640, 0.7, '#150c07', 1, t); const tt = cuando(f, 'tarjeta', 0.3); tarjetaRegalo(760, 1500, 1.1, (t - tt) / 0.5, (t - cuando(f, 'notas', 0.3)) / 1.2); },
  envuelve(f, t) { mesaEmpaque(t); const tk = cuando(f, 'kraft', 0.2), tc = cuando(f, 'cinta', 0.2); paquete(540, 1660, 1.1, (t - tk + 0.3) / 0.8, (t - tc) / 1.0, t); campesina(900, 1880, t > cuando(f, 'historia', 0.3) ? 'celebra' : 'quieto', t, 0.6, -1); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Se ve caro', 540, 620, M.dorado, 50, (t - cuando(f, 'caro', 0.3)) / 0.35); pildora('Cuesta poco', 540, 740, M.verde, 50, (t - cuando(f, 'poco', 0.3)) / 0.35); sello('KIT DE CAFÉ', 540, 920, (t - cuando(f, 'kit', 0.3)) / 0.5, -0.1, M.rojo, 96); },
  uno(f, t) { pildora('PASO 1', 540, 600, M.rojo, 54, (t - f.a) / 0.35); pildora('Café de origen', 540, 740, M.verde, 46, (t - cuando(f, 'bolsa', 0.4)) / 0.35); pildora('En grano o molido', 540, 860, M.dorado, 42, (t - cuando(f, 'método', 0.3)) / 0.35); },
  dos(f, t) { pildora('PASO 2', 540, 600, M.rojo, 54, (t - f.a) / 0.35); pildora('Taza bonita', 540, 740, M.verde, 46, (t - cuando(f, 'taza', 0.4)) / 0.35); pildora('o prensa francesa', 540, 860, M.dorado, 42, (t - cuando(f, 'prensa', 0.3)) / 0.35); },
  tres(f, t) { pildora('PASO 3', 540, 600, M.rojo, 54, (t - f.a) / 0.35); pildora('Tarjeta a mano', 540, 740, M.verde, 46, (t - cuando(f, 'tarjeta', 0.4)) / 0.35); pildora('Con las notas de cata', 540, 860, M.dorado, 42, (t - cuando(f, 'notas', 0.3)) / 0.35); },
  envuelve(f, t) { pildoras(f, t, [['kraft', 'Papel kraft', 540, 600, M.dorado], ['cinta', 'Cinta roja', 540, 720, M.rojo], ['historia', 'Regalo con historia', 540, 840, M.verde]], 46); },
  comparte(f, t) { hudComparte(f, t, 'Lista de Navidad', '¿Ya tienes los regalos?', 'Armé kits de café'); pildora('Guárdalo', 430, 1680, M.verde, 46, (t - cuando(f, 'Guárdalo', 0.2)) / 0.35); },
  origen(f, t) { hudOrigen(f, t); }
};
