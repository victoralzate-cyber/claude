/*GUION*/
let GUION = [
  { id:'gancho', t:"Antes de comprarle café a un proveedor para tu negocio, hazle estas tres preguntas.", clave:['proveedor','negocio','tres'] },
  { id:'finca', t:"Uno: ¿de qué finca viene? Si no sabe responderte, mala señal.", clave:['Uno','finca','señal'] },
  { id:'tueste', t:"Dos: ¿cuándo se tostó? Un buen café se usa pocas semanas después del tueste.", clave:['Dos','tostó','semanas'] },
  { id:'perfil', t:"Tres: ¿qué perfil de taza tiene? Notas, acidez y cuerpo.", clave:['Tres','perfil','notas','acidez','cuerpo'] },
  { id:'muestra', t:"Y antes de cerrar el trato, pide una muestra y pruébala.", clave:['muestra','pruébala'] },
  { id:'comparte', t:"Mándaselo a quien está montando su cafetería.", clave:['montando','cafetería'] },
  { id:'origen', t:"Y si quieres la guía completa para elegir el café de tu negocio, comenta CAFETERÍA.", clave:['CAFETERIA'] }
];
/*ELEM*/
const PAL_CTA = 'CAFETERIA';
const PLANOS = { gancho: 'asoma-izq', finca: 'grande', tueste: 'medio', perfil: 'pequena', muestra: 'asoma-der' };
// ---------- trastienda con sacos de fique y mesa de cata, mañana ----------
function trastienda(t) {
  degradado('#e9dcc0', '#d8c49e', 0, 1400);
  for (let x = 0; x < W; x += 120) rr(x, 0, 6, 1400, 0, 'rgba(120,90,60,0.12)');
  rr(700, 200, 300, 360, 18, M.madera); rr(716, 216, 268, 328, 10, '#cfe4ec'); X.save(); X.globalAlpha = 0.3; poli([[716, 544], [984, 544], [1080, 1400], [600, 1400]], '#fff4d2'); X.restore();
  rr(846, 216, 8, 328, 0, M.madera); rr(716, 376, 268, 8, 0, M.madera);
  rr(60, 520, 520, 18, 6, M.madera2); [0, 1, 2, 3].forEach(i => { rr(90 + i * 120, 420, 90, 100, 10, ['#b9bec6', '#d8cdb5', '#b9bec6', '#d8cdb5'][i]); });
  // sacos de fique
  [[150, 1120, 0], [330, 1130, 1], [240, 960, 2]].forEach(([x, y, i]) => saco(x, y, ['ORIGEN', 'HUILA', '2026'][i]));
  rr(0, 1180, W, 40, 0, M.madera); rr(0, 1220, W, 720, 0, '#8a6a4a'); for (let x = 0; x < W; x += 160) rr(x, 1220, 5, 720, 0, '#7a5a3a');
}
function saco(x, y, rot) { X.save(); X.translate(x, y); sombraSuelo(0, 0, 110, 0.25); X.fillStyle = '#c9a979'; X.beginPath(); X.moveTo(-100, 0); X.quadraticCurveTo(-120, -110, -80, -200); X.quadraticCurveTo(0, -230, 80, -200); X.quadraticCurveTo(120, -110, 100, 0); X.fill(); for (let i = -80; i < 90; i += 16) trazo([[i, -190], [i, -10]], 'rgba(120,90,50,0.25)', 3); trazo([[-70, -205], [70, -205]], '#8a6a4a', 8); txt(rot, 0, -100, 30, '#6a4a2a', 900); X.restore(); }
function mesaCata(x, y, t, n = 3) { rr(x - 360, y, 720, 30, 8, M.madera); rr(x - 330, y + 30, 26, 200, 6, M.madera2); rr(x + 304, y + 30, 26, 200, 6, M.madera2); for (let i = 0; i < n; i++) { const cx = x - 220 + i * 220; elip(cx, y - 4, 70, 16, 'rgba(0,0,0,0.15)'); poli([[cx - 64, y - 110], [cx + 64, y - 110], [cx + 50, y - 4], [cx - 50, y - 4]], '#f4efe4'); elip(cx, y - 110, 64, 14, '#3b1d0e'); } }
function interrogante(x, y, s, apar, col = M.rojo) { if (apar <= 0) return; const k = back(cl(apar)); X.save(); X.translate(x, y); X.scale(s * k, s * k); circ(0, 0, 90, col); txt('?', 0, 34, 110, M.crema, 900); X.restore(); }
function etiquetaTueste(x, y, s, apar) { if (apar <= 0) return; const k = back(cl(apar)); X.save(); X.translate(x, y); X.rotate(0.08); X.scale(s * k, s * k); rr(-170, -70, 340, 140, 16, '#fbf8f1'); rr(-170, -70, 30, 140, 10, M.rojo); txt('Tostado el:', 20, -18, 34, M.tinta, 700); txt('__ / __ / __', 20, 38, 40, M.tinta, 900); X.restore(); }
function bolsaMuestra(x, y, s, apar) { if (apar <= 0) return; const k = back(cl(apar)); X.save(); X.translate(x, y); X.scale(s * k, s * k); sombraSuelo(0, 0, 70, 0.2); poli([[-70, 0], [70, 0], [60, -200], [-60, -200]], '#c9a979'); rr(-60, -214, 120, 24, 6, '#a8895a'); rr(-52, -150, 104, 70, 8, M.crema); txt('MUESTRA', 0, -106, 24, M.verde, 900); X.restore(); }
/*ESC*/
const ESC = {
  gancho(f, t) { trastienda(t); mesaCata(600, 1180, t); campesina(220, 1880, t > cuando(f, 'tres', 0.2) ? 'senala' : 'quieto', t, 0.6, 1); },
  finca(f, t) { trastienda(t); letrero(560, 1180, 1, 'FINCA ?', 1.4); interrogante(560, 700, 1, (t - cuando(f, 'finca', 0.2)) / 0.4); campesina(860, 1880, 'senala', t, 0.6, -1); },
  tueste(f, t) { trastienda(t); calendario(480, 920, t, [3, 10, 17]); etiquetaTueste(440, 1250, 1, (t - cuando(f, 'tostó', 0.2)) / 0.5); campesina(860, 1880, 'mostrando', t, 0.6, -1); },
  perfil(f, t) { trastienda(t); mesaCata(540, 1300, t); campesina(900, 1880, 'sorbo', t, 0.55, -1); },
  muestra(f, t) { trastienda(t); mesaCata(420, 1300, t, 2); bolsaMuestra(420, 1180, 1.2, (t - cuando(f, 'muestra', 0.2)) / 0.5); campesina(860, 1880, t > cuando(f, 'pruébala', 0.1) ? 'celebra' : 'mostrando', t, 0.6, -1); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('Al proveedor', 540, 640, M.verde, 54, (t - cuando(f, 'proveedor', 0.3)) / 0.35); sello('3 PREGUNTAS', 540, 800, (t - cuando(f, 'tres', 0.2)) / 0.5, -0.08, M.rojo, 84); },
  finca(f, t) { pildora('PREGUNTA 1', 540, 500, M.rojo, 50, (t - f.a) / 0.35); pildora('¿De qué finca viene?', 540, 610, M.verde, 46, (t - cuando(f, 'finca', 0.3)) / 0.35); pildora('Si no sabe: mala señal', 540, 900, M.rojo, 42, (t - cuando(f, 'señal', 0.2)) / 0.35); },
  tueste(f, t) { pildora('PREGUNTA 2', 540, 500, M.rojo, 50, (t - f.a) / 0.35); pildora('¿Cuándo se tostó?', 540, 610, M.verde, 46, (t - cuando(f, 'tostó', 0.3)) / 0.35); pildora('Úsalo en pocas semanas', 440, 1420, M.dorado, 42, (t - cuando(f, 'semanas', 0.2)) / 0.35); },
  perfil(f, t) { pildora('PREGUNTA 3', 540, 500, M.rojo, 50, (t - f.a) / 0.35); pildora('¿Qué perfil de taza?', 540, 610, M.verde, 46, (t - cuando(f, 'perfil', 0.3)) / 0.35); pildoras(f, t, [['notas', 'Notas', 260, 760, M.dorado], ['acidez', 'Acidez', 540, 760, M.rojo], ['cuerpo', 'Cuerpo', 820, 760, M.cafe]], 44); },
  muestra(f, t) { pildora('Pide una muestra', 540, 640, M.verde, 54, (t - cuando(f, 'muestra', 0.3)) / 0.35); sello('PRUÉBALA', 540, 800, (t - cuando(f, 'pruébala', 0.1)) / 0.5, -0.08, M.dorado, 84); },
  comparte(f, t) { hudComparte(f, t, 'Para tu negocio', '¿Ya tienes proveedor?', 'Hazle estas 3 preguntas'); },
  origen(f, t) { hudOrigen(f, t); }
};
