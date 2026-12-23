/*GUION*/
let GUION = [
  { id:'gancho', t:"¿Sabías que la variedad Castillo nació para proteger el café colombiano?", clave:['Castillo','proteger'] },
  { id:'roya', t:"La roya es un hongo que ataca las hojas del cafeto y puede acabar con una cosecha entera.", clave:['roya','hongo','hojas','cosecha'] },
  { id:'cenicafe', t:"Investigadores colombianos de Cenicafé crearon una planta resistente,", clave:['Cenicafé','resistente'] },
  { id:'nombre', t:"y la llamaron Castillo, en honor al científico Jaime Castillo.", clave:['Castillo','Jaime'] },
  { id:'sembrada', t:"Hoy es una de las variedades más sembradas del país.", clave:['sembradas','país'] },
  { id:'taza', t:"Y bien cuidada y bien procesada, da una taza dulce, balanceada y con cuerpo.", clave:['dulce','balanceada','cuerpo'] },
  { id:'productos', t:"Nuestro Castillo Honey y Castillo Natural son prueba de eso.", clave:['Honey','Natural'] },
  { id:'origen', t:"Y si quieres probarlos, comenta ORIGEN.", clave:['ORIGEN'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der", "nombre": "grande"};
// ---------- elementos del cafetal experimental ----------
function estaca(x, y, s, n) { X.save(); X.translate(x, y); X.scale(s, s); rr(-6, -110, 12, 110, 4, M.madera2); rr(-46, -150, 92, 50, 8, M.crema); txt(n, 0, -124, 28, M.verde, 900); X.restore(); }
function cafetalExp(t) {
  cielo(t, '#cfe3ee', '#eef0e2');
  X.fillStyle = '#a9b58f'; X.beginPath(); X.moveTo(0, 900); for (let i = 0; i <= W; i += 20) X.lineTo(i, 820 + Math.sin(i * 0.006 + 2) * 60); X.lineTo(W, 1000); X.lineTo(0, 1000); X.fill();
  // caseta de investigación
  rr(690, 700, 300, 230, 10, '#f4f4f0'); poli([[670, 710], [1010, 710], [840, 600]], M.rojo); rr(750, 780, 70, 150, 8, M.madera); rr(860, 770, 90, 70, 8, '#bcd6e6'); txt('LAB', 905, 870, 34, M.verde, 900);
  rr(0, 920, W, H - 920, 0, '#6f8f4a');
  for (let r = 0; r < 4; r++) { const y = 1000 + r * 170, s = 0.55 + r * 0.22; rr(0, y - 6, W, 14, 6, 'rgba(90,60,36,0.35)'); for (let i = 0; i < 6; i++) { const x = 90 + i * 180 + (r % 2) * 90; cafeto(x, y, s, t, 0.6); if (r >= 2 && i % 2 === 0) estaca(x + 70 * s, y + 4, s * 0.8, 'C-' + (r * 6 + i)); } }
}
function hojaGrande(cx, cy, s, roya, t) {
  X.save(); X.translate(cx, cy); X.scale(s, s); X.rotate(-0.5);
  X.fillStyle = '#4a7a33'; X.beginPath(); X.moveTo(-320, 0); X.quadraticCurveTo(0, -260, 320, 0); X.quadraticCurveTo(0, 260, -320, 0); X.fill();
  trazo([[-320, 0], [300, 0]], '#2f5222', 10); for (let i = -2; i <= 2; i++) { trazo([[i * 90, 0], [i * 90 + 70, -120 + Math.abs(i) * 20]], '#3a6528', 6); trazo([[i * 90, 0], [i * 90 + 70, 120 - Math.abs(i) * 20]], '#3a6528', 6); }
  for (let i = 0; i < 26; i++) { const k = cl(roya * 26 - i); if (k <= 0) continue; const x = -240 + hash(i) * 470, y = (hash(i + 5) - 0.5) * 220 * (1 - Math.abs(x) / 360); circ(x, y, (12 + hash(i + 2) * 20) * k, '#e8902f'); circ(x, y, (6 + hash(i + 2) * 10) * k, '#c45a1c'); }
  X.restore();
}
function escudo(x, y, s, apar, col = M.verde) {
  if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.scale(s * k, s * k);
  X.fillStyle = col; X.beginPath(); X.moveTo(0, -150); X.lineTo(120, -100); X.quadraticCurveTo(120, 80, 0, 160); X.quadraticCurveTo(-120, 80, -120, -100); X.closePath(); X.fill();
  X.strokeStyle = M.crema; X.lineWidth = 12; X.stroke(); trazo([[-46, 4], [-10, 44], [54, -40]], M.crema, 20); X.restore();
}
function microscopio(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); rr(-90, -24, 180, 24, 8, M.gris); rr(-20, -260, 40, 240, 12, M.gris2); X.save(); X.translate(0, -250); X.rotate(-0.4); rr(-22, -130, 44, 150, 14, '#e2e4e0'); rr(-28, -150, 56, 30, 8, M.gris); X.restore(); rr(-70, -110, 140, 16, 6, M.gris); X.restore(); }
function tubos(x, y, s, t) { X.save(); X.translate(x, y); X.scale(s, s); rr(-120, -40, 240, 40, 8, M.madera); ['#8fbf6a', '#e8902f', '#5b8fd9', '#c8372b'].forEach((c, i) => { rr(-100 + i * 56, -190, 36, 170, 18, 'rgba(220,235,240,0.7)'); rr(-100 + i * 56, -100 + Math.sin(t * 2 + i) * 6, 36, 80, 18, c); }); X.restore(); }
function laboratorio(t) {
  X.fillStyle = '#e8eee8'; X.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 120) rr(x, 0, 2, 1200, 0, 'rgba(0,0,0,0.05)');
  rr(80, 520, 420, 300, 16, '#bcd6e6'); rr(80, 520, 420, 300, 16, 'rgba(255,255,255,0.2)'); trazo([[290, 520], [290, 820]], '#9aa4a8', 10);
  rr(0, 1280, W, 40, 0, M.gris); rr(0, 1320, W, 600, 0, '#d4d8d4'); for (let x = 0; x < W; x += 270) rr(x + 10, 1340, 250, 360, 10, '#c4c9c4');
}
function placa(x, y, apar) {
  if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.scale(k, k);
  rr(-330, -150, 660, 300, 26, M.dorado); rr(-310, -130, 620, 260, 18, M.verde);
  txt('VARIEDAD', 0, -66, 40, M.dorado, 800); txt('CASTILLO', 0, 14, 104, M.crema, 900); txt('en honor a Jaime Castillo', 0, 92, 34, M.crema, 600);
  X.restore();
}
/*ESC*/
const ESC = {
  gancho(f, t) { cafetalExp(t); campesina(540, 1890, t < cuando(f, 'proteger', 0.6) ? 'senala' : 'mostrando', t, 0.8, 1); },
  roya(f, t) { fondoV('#e9efd9', '#b9c7a0'); hojaGrande(540, 1120, 1.4, ease((t - cuando(f, 'hojas', 0.4)) / ((f.b - f.a) * 0.55)), t); },
  cenicafe(f, t) { laboratorio(t); microscopio(260, 1280, 1.2); tubos(800, 1280, 1.1, t); const a = (t - cuando(f, 'planta', 0.5)) / 0.4; if (a > 0) planta(540, 1720, 0.72 * back(a), t, 'arabica'); },
  nombre(f, t) { cafetalExp(t); oscurecer(0.25); campesina(800, 1890, 'mostrando', t, 0.7, -1); },
  sembrada(f, t) { ladera(t, false); },
  taza(f, t) { fondoV('#f3e4c4', '#d8bf93'); taza(540, 1150, 1.6, '#3a1f10', 1, t); },
  productos(f, t) {
    fondoV('#3a2a1c', '#1a120b');
    X.save(); X.globalAlpha = 0.25; poli([[260, 0], [440, 0], [560, 1700], [60, 1700]], '#f6e3a1'); poli([[640, 0], [820, 0], [1020, 1700], [520, 1700]], '#f6e3a1'); X.restore();
    const a = (t - cuando(f, 'Honey', 0.3)) / 0.4, b = (t - cuando(f, 'Natural', 0.6)) / 0.4;
    if (a > 0) bolsa(310, 1650, '#c9a447', 1.6 * back(a), 'Castillo Honey'); if (b > 0) bolsa(770, 1650, '#b32a2a', 1.6 * back(b), 'Castillo Natural');
  },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { escudo(540, 760, 1, (t - cuando(f, 'proteger', 0.6)) / 0.4); sello('¿SABÍAS?', 540, 1060, (t - cuando(f, 'colombiano', 0.8)) / 0.5, -0.1, '#b83a2e', 110); },
  roya(f, t) { pildoras(f, t, [['roya', 'La roya', 540, 600, '#e8902f'], ['hongo', 'Es un hongo', 540, 720, '#e8902f'], ['cosecha', 'Puede acabar con la cosecha', 540, 1560, '#c8372b']]); },
  cenicafe(f, t) { pildora('Cenicafé · Colombia', 540, 640, M.verde, 48, (t - cuando(f, 'Cenicafé', 0.3)) / 0.35); escudo(540, 960, 0.8, (t - cuando(f, 'resistente', 0.7)) / 0.4); pildora('Resistente a la roya', 540, 1780, M.verde, 44, (t - cuando(f, 'resistente', 0.7) - 0.2) / 0.35); },
  nombre(f, t) { placa(540, 800, (t - cuando(f, 'Castillo', 0.3)) / 0.45); },
  sembrada(f, t) { pildora('De las más sembradas del país', 540, 640, M.dorado, 44, (t - cuando(f, 'sembradas', 0.6)) / 0.35); },
  taza(f, t) { pildoras(f, t, [['dulce', 'Dulce', 540, 620, M.dorado], ['balanceada', 'Balanceada', 540, 740, M.dorado], ['cuerpo', 'Con cuerpo', 540, 1560, M.dorado]]); },
  productos(f, t) { pildora('Prueba de eso', 540, 640, M.dorado, 50, (t - cuando(f, 'prueba', 0.8)) / 0.35); },
  origen(f, t) { hudOrigen(f, t); }
};
