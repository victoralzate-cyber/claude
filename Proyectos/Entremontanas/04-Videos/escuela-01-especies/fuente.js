/*GUION*/
let GUION = [
  { id:'gancho', t:"¿Sabías que casi todo el café del mundo viene de solo dos especies?", clave:['dos','especies'] },
  { id:'dos', t:"Arábica y Robusta.", clave:['Arábica','Robusta'] },
  { id:'robusta', t:"La Robusta es fuerte y resistente: tiene casi el doble de cafeína y un sabor más amargo y terroso.", clave:['fuerte','resistente','doble','cafeína','amargo'] },
  { id:'arabica', t:"La Arábica es más delicada: crece en la altura y da sabores dulces, frutales y con buena acidez.", clave:['delicada','altura','dulces','frutales','acidez'] },
  { id:'especialidad', t:"Por eso el café de especialidad es casi siempre Arábica.", clave:['especialidad','Arábica'] },
  { id:'colombia', t:"Y el café colombiano es famoso en el mundo por su Arábica suave.", clave:['colombiano','suave'] },
  { id:'comparte', t:"Mándaselo a quien cree que todo el café es lo mismo.", clave:['mismo'] },
  { id:'origen', t:"Y si quieres aprender a catar en casa, comenta CATA.", clave:['CATA'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der", "colombia": "grande"};
const PAL_CTA = 'CATA';
// ---------- elementos del vivero de chapolas ----------
function vivero(t) {
  degradado('#d5e4c6', '#eef2df', 0, 1100);
  X.fillStyle = '#a7b98c'; X.beginPath(); X.moveTo(0, 1100); for (let i = 0; i <= W; i += 20) X.lineTo(i, 960 + Math.sin(i * 0.008 + 1) * 50); X.lineTo(W, 1100); X.fill();
  X.fillStyle = 'rgba(53,74,39,0.22)'; X.fillRect(0, 0, W, 640);
  X.strokeStyle = 'rgba(38,51,35,0.22)'; X.lineWidth = 3;
  for (let i = -700; i < W; i += 40) { X.beginPath(); X.moveTo(i, 0); X.lineTo(i + 640, 640); X.stroke(); X.beginPath(); X.moveTo(i + 640, 0); X.lineTo(i, 640); X.stroke(); }
  rr(0, 630, W, 22, 6, M.madera2);
  [70, 540, 1010].forEach(x => rr(x - 13, 0, 26, 1150, 8, M.madera));
  rr(0, 1100, W, H - 1100, 0, '#8a6244'); rr(0, 1100, W, 14, 0, 'rgba(0,0,0,0.15)');
  for (let r = 0; r < 3; r++) { const y = 1180 + r * 150, s = 0.42 + r * 0.14; for (let x = 30 + (r % 2) * 50; x < W + 60; x += 125 * s / 0.42 * 0.85) chapola(x, y, s, t + x * 0.01); }
}
function barrasCafeina(x, y, k) {
  tarjetaRonda(x, y, 880, 260);
  txt('CAFEÍNA', x - 390, y - 85, 32, M.dorado, 800, 'Mont', 'left');
  txt('Arábica', x - 390, y - 20, 38, M.crema, 800, 'Mont', 'left'); rr(x - 160, y - 44, 280 * k, 46, 23, '#8fbf6a');
  txt('Robusta', x - 390, y + 66, 38, M.crema, 800, 'Mont', 'left'); rr(x - 160, y + 42, 560 * k, 46, 23, '#d9822b');
  if (k > 0.95) { txt('1x', x + 170, y - 20, 36, M.crema, 900); txt('2x', x + 360, y + 66, 36, M.tinta, 900); }
}
/*ESC*/
const ESC = {
  gancho(f, t) { vivero(t); campesina(760, 1880, t < cuando(f, 'especies', 0.7) ? 'senala' : 'sorpresa', t, 0.85, -1); },
  dos(f, t) {
    vivero(t); X.save(); X.globalAlpha = 0.45; X.fillStyle = M.crema; X.fillRect(0, 0, W, H); X.restore();
    const a = (t - cuando(f, 'Arábica', 0.2)) / 0.45, r = (t - cuando(f, 'Robusta', 0.6)) / 0.45;
    if (a > 0) planta(290, 1720, 0.78 * back(a), t, 'arabica'); if (r > 0) planta(790, 1720, 0.78 * back(r), t, 'robusta');
  },
  robusta(f, t) { fondoV('#efe3c8', '#cdb68e'); planta(300, 1820, 1.05, t, 'robusta'); },
  arabica(f, t) { montanaCorte(t); planta(290, 1840, 0.95, t, 'arabica'); },
  especialidad(f, t) { fondoV('#f3e4c4', '#d8bf93'); taza(540, 1150, 1.7, '#2a170c', 1, t); },
  colombia(f, t) { cielo(t, '#f6d9a4', '#f3e8cf'); paisaje(0, 560, W, H - 560, t); banderaCol(540, 760, 760, 220, t); campesina(540, 1880, t > cuando(f, 'suave', 0.8) ? 'celebra' : 'senala', t, 0.8, 1); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Solo 2 especies', 540, 640, M.dorado, 50, (t - cuando(f, 'dos', 0.6)) / 0.35); sello('¿SABÍAS?', 540, 1000, (t - cuando(f, 'especies', 0.7)) / 0.5, -0.1, '#b83a2e', 110); },
  dos(f, t) { pildora('Arábica', 290, 1810, M.verde, 50, (t - cuando(f, 'Arábica', 0.2)) / 0.35); pildora('Robusta', 790, 1810, M.rojo, 50, (t - cuando(f, 'Robusta', 0.6)) / 0.35); },
  robusta(f, t) {
    const k = t - cuando(f, 'doble', 0.5); if (k > 0) { X.save(); X.globalAlpha = cl(k / 0.3); barrasCafeina(540, 640, ease(k / 0.8)); X.restore(); }
    pildoras(f, t, [['fuerte', 'Fuerte', 760, 940, M.rojo], ['resistente', 'Resistente', 760, 1060, M.rojo], ['amargo', 'Amargo y terroso', 740, 1180, M.rojo]]);
  },
  arabica(f, t) { pildoras(f, t, [['delicada', 'Delicada', 740, 620], ['altura', 'Crece en la altura', 690, 740], ['dulces', 'Dulce', 760, 980, M.dorado], ['frutales', 'Frutal', 760, 1100, M.dorado], ['acidez', 'Buena acidez', 730, 1220, M.dorado]]); },
  especialidad(f, t) { sello('ESPECIALIDAD', 540, 700, (t - cuando(f, 'especialidad', 0.4)) / 0.5, -0.08, M.verde, 96); pildora('Casi siempre Arábica', 540, 1560, M.dorado, 50, (t - cuando(f, 'siempre', 0.7)) / 0.35); },
  colombia(f, t) { pildora('Café de Colombia', 540, 1000, M.dorado, 48, (t - cuando(f, 'colombiano', 0.3)) / 0.35); pildora('Arábica suave', 540, 1120, M.verde, 48, (t - cuando(f, 'suave', 0.8)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Chat de amigos', 'Todo café es igual', '¡Mira esto!'); },
  origen(f, t) { hudOrigen(f, t); }
};
