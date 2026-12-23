/*GUION*/
let GUION = [
  { id:'gancho', t:"¿Sabías que la molienda puede arruinar un buen café?", clave:['molienda','arruinar'] },
  { id:'regla', t:"La regla es simple:", clave:['regla'] },
  { id:'contacto', t:"entre más tiempo esté el agua en contacto con el café, más gruesa debe ser la molienda.", clave:['tiempo','contacto','gruesa'] },
  { id:'fino', t:"Si mueles muy fino para un método lento, el café sale amargo.", clave:['fino','lento','amargo'] },
  { id:'grueso', t:"Si mueles muy grueso para un método rápido, sale aguado y ácido.", clave:['grueso','rápido','aguado','ácido'] },
  { id:'ajusta', t:"Ajusta la molienda y tu café cambia por completo.", clave:['Ajusta','completo'] },
  { id:'comparte', t:"Mándaselo a quien dice que su café siempre le sale amargo.", clave:['amargo'] },
  { id:'origen', t:"Y si quieres la guía completa de preparación, comenta PREPARACIÓN.", clave:['PREPARACION'] }
];
/*ELEM*/
const PLANOS = {"gancho": "asoma-der"};
const PAL_CTA = 'PREPARACION';
// ---------- elementos de la cocina de la abuela ----------
function cocinaAbuela(t) {
  pared(t); X.save(); X.globalAlpha = 0.25; X.fillStyle = '#f5ebd5'; X.fillRect(0, 0, W, H); X.restore();
  // fogón de leña
  rr(560, 980, 480, 300, 20, '#b0573c'); rr(600, 1100, 160, 120, 60, '#2a1d14'); llamas(680, 1210, t, 0.8);
  rr(820, 900, 160, 90, 16, '#3c3f45'); elip(900, 900, 80, 16, '#565a61'); humo(900, 880, t, 4, 220, 'rgba(255,255,255,0.5)', 0.6);
  // repisa con ollas
  rr(60, 560, 440, 20, 6, M.madera2); [[130, '#3c3f45'], [260, '#b0573c'], [400, '#c9a447']].forEach(([x, c]) => { rr(x - 50, 470, 100, 90, 18, c); rr(x - 60, 466, 120, 14, 6, c); });
  pisoMadera(1280);
  // mesa con molino
  rr(60, 1140, 460, 26, 8, M.madera); rr(90, 1166, 22, 220, 6, M.madera2); rr(470, 1166, 22, 220, 6, M.madera2);
  molino(290, 1140, 1, t, 1);
}
function reloj(x, y, r, ang, col = M.crema) { circ(x, y, r + 12, M.cafe); circ(x, y, r, col); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; trazo([[x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8], [x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92]], M.cafe, 6); } trazo([[x, y], [x + Math.cos(ang - 1.57) * r * 0.75, y + Math.sin(ang - 1.57) * r * 0.75]], M.rojo, 10); trazo([[x, y], [x, y - r * 0.5]], M.cafe, 12); circ(x, y, 12, M.cafe); }
function montonMolido(x, y, tam, n = 40, w = 220) { for (let i = 0; i < n; i++) { const a = hash(i + tam) * 2 - 1, b = hash(i * 3 + tam); circ(x + a * w * (1 - b * 0.6), y - b * 120 * (1 - Math.abs(a) * 0.5), tam * (0.7 + hash(i + 7) * 0.5), i % 3 ? '#5a341d' : '#4b2c18'); } }
function prensa(x, y, s, nivel = 0.7, col = '#3a1f10') { X.save(); X.translate(x, y); X.scale(s, s); rr(-110, -380, 220, 380, 20, 'rgba(220,235,240,0.55)'); rr(-104, -380 * nivel, 208, 380 * nivel - 6, 16, col); rr(-120, -400, 240, 30, 10, M.gris); rr(-10, -500, 20, 120, 8, M.gris2); circ(0, -510, 22, M.gris); X.strokeStyle = M.gris; X.lineWidth = 16; X.beginPath(); X.arc(120, -200, 70, -1.2, 1.2); X.stroke(); rr(-120, -20, 240, 24, 8, M.gris); X.restore(); }
function cafeteraExp(x, y, s, t) { X.save(); X.translate(x, y); X.scale(s, s); rr(-200, -460, 400, 460, 30, '#c8ccd3'); rr(-180, -440, 360, 120, 20, '#9aa0a8'); circ(-90, -380, 34, M.crema); circ(80, -380, 18, M.rojo); rr(-120, -300, 240, 40, 14, M.gris); rr(-24, -260, 48, 40, 8, M.gris2); rr(-200, -40, 400, 40, 10, M.gris); X.restore(); }
function cara(x, y, tipo, apar) { if (apar <= 0) return; const k = back(apar); X.save(); X.translate(x, y); X.scale(k, k); circ(0, 0, 80, tipo === 'bien' ? '#8fbf6a' : '#e8902f'); circ(-26, -16, 9, M.tinta); circ(26, -16, 9, M.tinta); X.strokeStyle = M.tinta; X.lineWidth = 8; X.lineCap = 'round'; X.beginPath(); if (tipo === 'bien') X.arc(0, 10, 32, 0.15 * Math.PI, 0.85 * Math.PI); else if (tipo === 'amargo') X.arc(0, 46, 30, 1.2 * Math.PI, 1.8 * Math.PI); else { X.moveTo(-30, 30); X.lineTo(-10, 20); X.lineTo(10, 30); X.lineTo(30, 20); } X.stroke(); X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { cocinaAbuela(t); campesina(760, 1890, t < cuando(f, 'arruinar', 0.6) ? 'senala' : 'sorpresa', t, 0.8, -1); },
  regla(f, t) { fondoV('#46603a', M.profundo); const k = back((t - f.a) / 0.5); X.save(); X.translate(540, 1050); X.scale(k, k); circ(0, 0, 230, M.dorado); circ(0, 0, 200, M.crema); txt('1', 0, 20, 260, M.verde, 900); X.restore(); },
  contacto(f, t) {
    fondoV('#f3e4c4', '#d8bf93');
    const k = ease((t - cuando(f, 'tiempo', 0.2)) / ((f.b - f.a) * 0.75));
    reloj(540, 820, 150, k * 6.28 * 1.5);
    tarjetaRonda(540, 1330, 900, 360, 'rgba(34,23,15,0.12)');
    montonMolido(540, 1440, 6 + 22 * k, 36, 260);
  },
  fino(f, t) { cocinaAbuela(t); oscurecer(0.55); prensa(300, 1640, 1.15, 0.7, '#1a0e07'); elip(760, 1510, 260, 60, M.crema); montonMolido(760, 1500, 6, 60, 200); },
  grueso(f, t) { cocinaAbuela(t); oscurecer(0.55); cafeteraExp(300, 1640, 1.05, t); taza(300, 1540, 0.55, '#a87745'); elip(780, 1510, 260, 60, M.crema); montonMolido(780, 1500, 30, 18, 200); },
  ajusta(f, t) {
    fondoV('#f3e4c4', '#d8bf93'); molino(330, 1500, 1.6, t, 1);
    const a = (t - cuando(f, 'completo', 0.6)) / 0.4; taza(800, 1400, 0.95, '#3a1f10', cl(a), t);
  },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('La molienda', 540, 640, M.dorado, 50, (t - cuando(f, 'molienda', 0.3)) / 0.35); sello('¿SABÍAS?', 540, 920, (t - cuando(f, 'café', 0.9)) / 0.5, -0.1, '#b83a2e', 110); },
  regla(f, t) { pildora('Regla de oro', 540, 1400, M.dorado, 56, (t - cuando(f, 'regla', 0.4)) / 0.35); },
  contacto(f, t) { pildoras(f, t, [['tiempo', 'Más tiempo de contacto', 540, 1060, M.dorado], ['gruesa', 'Molienda más gruesa', 540, 1640, M.verde]], 40); },
  fino(f, t) { pildoras(f, t, [['fino', 'Muy fino', 760, 1600, '#c8372b'], ['lento', 'Método lento', 300, 1730, '#c8372b']], 40); cara(760, 800, 'amargo', (t - cuando(f, 'amargo', 0.8)) / 0.4); sello('AMARGO', 540, 1020, (t - cuando(f, 'amargo', 0.8) - 0.1) / 0.5, -0.1, '#b83a2e', 100); },
  grueso(f, t) { pildoras(f, t, [['grueso', 'Muy grueso', 780, 1600, '#e8902f'], ['rápido', 'Método rápido', 300, 1730, '#e8902f']], 40); cara(780, 800, 'agua', (t - cuando(f, 'aguado', 0.7)) / 0.4); sello('AGUADO Y ÁCIDO', 540, 1020, (t - cuando(f, 'ácido', 0.85)) / 0.5, -0.1, '#b83a2e', 80); },
  ajusta(f, t) { pildora('Ajusta la molienda', 540, 640, M.verde, 48, (t - cuando(f, 'Ajusta', 0.2)) / 0.35); cara(800, 900, 'bien', (t - cuando(f, 'completo', 0.6)) / 0.4); },
  comparte(f, t) { hudComparte(f, t, 'Chat de la familia', 'Me sale amargo', '¡Mira esto!'); },
  origen(f, t) { hudOrigen(f, t); }
};
