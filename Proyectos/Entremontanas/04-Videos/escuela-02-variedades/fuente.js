/*GUION*/
let GUION = [
  { id:'gancho', t:"¿Sabías que el café tiene variedades, igual que el vino tiene uvas?", clave:['variedades','vino','uvas'] },
  { id:'lista', t:"Dentro del Arábica hay muchas: Típica, Borbón, Caturra, Castillo, Geisha…", clave:['Típica','Borbón','Caturra','Castillo','Geisha'] },
  { id:'sabor', t:"Y cada una cambia el sabor de tu taza.", clave:['sabor','taza'] },
  { id:'perfiles', t:"Unas son más dulces, otras más florales, otras más frutales.", clave:['dulces','florales','frutales'] },
  { id:'etiqueta', t:"Por eso un buen café no solo te dice de dónde viene, sino qué variedad es.", clave:['dónde','variedad'] },
  { id:'comparte', t:"Mándaselo a quien pide “un café” y ya.", clave:['ya'] },
  { id:'origen', t:"Y si quieres descubrir cómo sabe cada variedad, comenta CATA.", clave:['CATA'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der"};
const PAL_CTA = 'CATA';
// ---------- elementos de la plaza de mercado ----------
function toldo(x, y, w, c1, c2) { for (let i = 0; i < 6; i++) { const ww = w / 6; poli([[x + i * ww, y], [x + (i + 1) * ww, y], [x + (i + 1) * ww, y + 90], [x + i * ww, y + 90]], i % 2 ? c1 : c2); X.fillStyle = i % 2 ? c1 : c2; X.beginPath(); X.arc(x + i * ww + ww / 2, y + 90, ww / 2, 0, Math.PI); X.fill(); } }
function cajon(x, y, s, cer, n = 14) { X.save(); X.translate(x, y); X.scale(s, s); rr(-110, -70, 220, 90, 10, '#b5874f'); for (let i = 0; i < 3; i++) rr(-110, -62 + i * 28, 220, 6, 3, '#8f6534'); for (let i = 0; i < n; i++) circ(-90 + (i % 7) * 30, -78 - Math.floor(i / 7) * 20 + (i % 2) * 4, 15, CER[cer] || cer); X.restore(); }
function mercado(t) {
  degradado('#f3d9a8', '#f5ead2', 0, 900);
  [[0, '#e9d5b4'], [360, '#d9c2a0'], [720, '#e3cba6']].forEach(([x, c]) => { rr(x, 520, 360, 640, 0, c); for (let k = 0; k < 2; k++) rr(x + 50 + k * 160, 640, 100, 140, 10, '#8a6244'); });
  rr(0, 1150, W, H - 1150, 0, '#cdb894'); for (let y = 1150, f = 0; y < H; y += 80, f++) for (let x = (f % 2) * 80; x < W; x += 160) rr(x, y, 156, 76, 6, f % 2 ? '#c4ad87' : '#d3bf9b');
  // puestos
  rr(40, 960, 1000, 30, 8, M.madera2); rr(60, 990, 960, 250, 12, M.madera); [80, 1000].forEach(x => rr(x - 10, 600, 20, 400, 6, M.madera2));
  toldo(30, 560, 1020, '#f5ebd5', '#b83a2e');
  cajon(200, 960, 1, 'roja'); cajon(430, 960, 1, '#e8902f', 12); cajon(660, 960, 1, '#7fae4b', 12); cajon(880, 960, 1, 'amarilla');
}
function cajaVariedad(x, y, apar, nombre, col) {
  if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.scale(k, k);
  rr(-200, -130, 400, 260, 30, M.crema); rr(-200, 60, 400, 70, 0, M.verde); rr(-200, 100, 400, 30, 30, M.verde);
  cajon(0, 30, 1.2, col, 14); txt(nombre, 0, 98, 46, M.crema, 900); X.restore();
}
/*ESC*/
const ESC = {
  gancho(f, t) { mercado(t); campesina(540, 1900, t < cuando(f, 'vino', 0.5) ? 'senala' : 'sorpresa', t, 0.8, 1); },
  lista(f, t) { fondoV('#f5ead2', '#d9c09a'); },
  sabor(f, t) {
    fondoV('#f3e4c4', '#d8bf93'); const C = ['#3a1f10', '#5a2c18', '#2a170c', '#6b3a1c'], i = Math.floor((t - f.a) * 2.4) % 4;
    taza(540, 1150, 1.6, C[i], 1, t);
    for (let k = 0; k < 4; k++) circ(390 + k * 100, 1520, 18, k === i ? M.dorado : 'rgba(34,23,15,0.25)');
  },
  perfiles(f, t) {
    fondoV('#f5ead2', '#d9c09a');
    [['dulces', 220, '#6b3a1c'], ['florales', 540, '#5a2c18'], ['frutales', 860, '#7a3a1c']].forEach(([w, x, c], i) => {
      const a = (t - cuando(f, w, 0.3 + i * 0.3)) / 0.4; if (a <= 0) return; const k = back(a);
      X.save(); X.translate(x, 1250); X.scale(k, k); taza(0, 0, 0.8, c, 1, t);
      if (i === 0) panela(0, -330, 1.2); if (i === 1) { flor(-40, -330, 60); flor(50, -300, 46, '#f7c7d6'); } if (i === 2) { mandarina(-40, -320, 50); fruta(50, -310, 44, 'frutos'); }
      X.restore();
    });
  },
  etiqueta(f, t) { mercado(t); oscurecer(0.5); bolsa(320, 1600, '#d595b0', 1.9, 'Bourbon Rosado'); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Café', 300, 640, M.rojo, 48, (t - cuando(f, 'café', 0.2)) / 0.35); pildora('Vino', 760, 640, '#7a1f3a', 48, (t - cuando(f, 'vino', 0.5)) / 0.35); sello('¿SABÍAS?', 540, 1360, (t - cuando(f, 'uvas', 0.8) - 0.2) / 0.5, -0.1, '#b83a2e', 110); },
  lista(f, t) {
    pildora('Variedades del Arábica', 540, 560, M.dorado, 46, (t - f.a) / 0.35);
    [['Típica', 'Típica', 300, 820, 'roja'], ['Borbón', 'Borbón', 780, 820, 'amarilla'], ['Caturra', 'Caturra', 300, 1140, 'roja'], ['Castillo', 'Castillo', 780, 1140, '#b32a2a'], ['Geisha', 'Geisha', 540, 1460, 'rosada']]
      .forEach(([w, n, x, y, c]) => cajaVariedad(x, y, (t - cuando(f, w, 0.5)) / 0.4, n, c));
  },
  sabor(f, t) { pildora('Cambia el sabor', 540, 640, M.dorado, 50, (t - cuando(f, 'sabor', 0.5)) / 0.35); },
  perfiles(f, t) { pildoras(f, t, [['dulces', 'Dulce', 220, 1560, M.dorado], ['florales', 'Floral', 540, 1560, '#d595b0'], ['frutales', 'Frutal', 860, 1560, '#e8902f']]); },
  etiqueta(f, t) {
    const a = (t - f.a - 0.2) / 0.4; if (a > 0) { X.save(); X.translate(760, 1000); X.scale(back(a), back(a)); rr(-260, -260, 520, 520, 36, M.crema);
      txt('ETIQUETA', 0, -200, 36, M.dorado, 900); txt('Origen', -220, -80, 44, M.tinta, 800, 'Mont', 'left'); txt('Variedad', -220, 90, 44, M.tinta, 800, 'Mont', 'left'); X.restore();
      marcaV(900, 920, (t - cuando(f, 'dónde', 0.4)) / 0.35); marcaV(900, 1090, (t - cuando(f, 'variedad', 0.8)) / 0.35); }
  },
  comparte(f, t) { hudComparte(f, t, 'Chat de la oficina', '¿Un café y ya?', '¡Mira esto!'); },
  origen(f, t) { hudOrigen(f, t); }
};
