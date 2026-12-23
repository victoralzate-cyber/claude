/*GUION*/
let GUION = [
  { id:'gancho', t:"¿Tu cafetería sirve café genérico? Tus clientes lo notan.", clave:['genérico','clientes','notan'] },
  { id:'taza', t:"Lo notan en la taza: amarga, plana, siempre igual.", clave:['taza','amarga','plana','igual'] },
  { id:'volver', t:"Y si sabe igual que en cualquier parte, ¿por qué volver a la tuya?", clave:['igual','volver','tuya'] },
  { id:'historia', t:"Un café de origen tiene historia: finca, variedad y proceso que puedes contar.", clave:['historia','finca','variedad','proceso'] },
  { id:'valor', t:"Eso hace que tu taza valga más, y que tus clientes regresen.", clave:['valga','regresen'] },
  { id:'comparte', t:"Mándaselo a quien tiene una cafetería o sueña con abrirla.", clave:['cafetería','sueña'] },
  { id:'origen', t:"Y si quieres la guía para elegir el café de tu negocio, comenta CAFETERÍA.", clave:['CAFETERIA'] }
];
/*ELEM*/
const PAL_CTA = 'CAFETERIA';
const PLANOS = { gancho: 'asoma-der', taza: 'grande', volver: 'medio', historia: 'asoma-izq', valor: 'grande' };
// ---------- cafetería de barrio, tarde ----------
function cafeteriaBarrio(t, generico = 1) {
  degradado('#2f3a33', '#3e4a40', 0, 1200);
  for (let y = 0; y < 1200; y += 60) for (let x = (y / 60 % 2) * 45; x < W; x += 90) rr(x + 3, y + 3, 84, 54, 4, 'rgba(255,255,255,0.04)');
  rr(90, 240, 420, 330, 18, M.madera); rr(106, 256, 388, 298, 10, '#24302a');
  txt('MENÚ', 300, 310, 44, M.crema, 900, 'Mont');
  ['Tinto', 'Capuchino', 'Latte', 'Americano'].forEach((s, i) => { txt(s, 220, 380 + i * 46, 30, 'rgba(245,235,213,0.85)', 600, 'Mont', 'left'); txt('$', 440, 380 + i * 46, 30, M.dorado, 800); });
  rr(620, 220, 360, 420, 20, M.madera); rr(640, 240, 320, 380, 12, '#a9c3cc');
  X.save(); X.beginPath(); X.rect(640, 240, 320, 380); X.clip(); degradado('#e9b77a', '#a9c3cc', 240, 620);
  for (let i = 0; i < 5; i++) rr(650 + i * 64, 420 + hash(i) * 60, 50, 200, 4, ['#6f7f86', '#56656c', '#7c8a90'][i % 3]); X.restore();
  rr(797, 240, 6, 380, 0, M.madera);
  [260, 820].forEach((x, i) => lampara(x, 120, t + i));
  rr(0, 1080, W, 40, 8, '#6e4a32'); rr(0, 1120, W, 300, 0, '#8a5a3c'); for (let x = 30; x < W; x += 140) rr(x, 1140, 110, 260, 10, '#7a4e33');
  maquina(300, 1080, 1, t); 
  rr(0, 1420, W, 520, 0, '#4a3a30'); for (let x = 0; x < W; x += 120) rr(x, 1420, 60, 520, 0, '#54433a');
}
function maquina(x, y, s, t) { X.save(); X.translate(x, y); X.scale(s, s); rr(-160, -260, 320, 260, 24, '#b9bec6'); rr(-160, -260, 320, 50, 20, '#9aa0a8'); rr(-130, -190, 260, 90, 14, '#2b2b2b'); circ(-60, -145, 26, '#c9ced6'); circ(60, -145, 26, '#c9ced6'); rr(-80, -100, 40, 40, 6, '#2b2b2b'); rr(40, -100, 40, 40, 6, '#2b2b2b'); rr(-140, -20, 280, 20, 6, '#8a9098'); humo(160, -270, t, 3, 140, 'rgba(255,255,255,0.6)', 0.7); X.restore(); }
// bolsa gris sin marca
function bolsaGenerica(x, y, s, apar = 1) { if (apar <= 0) return; const k = back(cl(apar)); X.save(); X.translate(x, y); X.scale(s * k, s * k); sombraSuelo(0, 0, 100, 0.25); poli([[-95, 0], [95, 0], [85, -300], [-85, -300]], '#9a9a9a'); rr(-85, -320, 170, 30, 8, '#888'); rr(-70, -220, 140, 110, 10, '#d8d8d8'); txt('CAFÉ', 0, -175, 40, '#555', 900); txt('genérico', 0, -132, 28, '#666', 700); X.restore(); }
function tazaGris(cx, cy, s, t, vapor = 1) { taza(cx, cy, s, '#4a3b30', vapor, t); }
function recibo(x, y, s, apar) { if (apar <= 0) return; const k = back(cl(apar)); X.save(); X.translate(x, y); X.scale(s * k, s * k); X.rotate(-0.06); rr(-150, -220, 300, 440, 10, '#fbf8f1'); for (let i = 0; i < 5; i++) { rr(-110, -150 + i * 56, 140, 14, 7, '#cfc6b4'); rr(60, -150 + i * 56, 50, 14, 7, '#cfc6b4'); } rr(-110, 140, 220, 6, 3, M.tinta); txt('?', 0, 196, 64, M.rojo, 900); X.fillStyle = '#fbf8f1'; for (let i = -150; i < 150; i += 30) { X.beginPath(); X.moveTo(i, 220); X.lineTo(i + 15, 240); X.lineTo(i + 30, 220); X.fill(); } X.restore(); }
function puerta(x, y, abre) { rr(x - 120, y - 420, 240, 420, 12, M.madera); rr(x - 104, y - 404, 208, 404, 8, '#3d2a1e'); X.save(); X.translate(x - 104, y - 404); X.scale(1 - 0.6 * abre, 1); rr(0, 0, 208, 404, 8, '#6a8a6a'); rr(20, 30, 168, 180, 8, '#a9c3cc'); circ(180, 230, 10, M.dorado); X.restore(); }
function etiquetaOrigen(x, y, titulo, dib, apar) { if (apar <= 0) return; const k = back(cl(apar)); X.save(); X.translate(x, y); X.scale(k, k); rr(-130, -130, 260, 260, 30, M.crema); X.save(); X.translate(0, -20); dib(); X.restore(); txt(titulo, 0, 96, 36, M.tinta, 900); X.restore(); }
function estrellas(x, y, n, apar) { if (apar <= 0) return; for (let i = 0; i < 5; i++) { const k = back(cl(apar * 5 - i)); if (k <= 0) continue; X.save(); X.translate(x + (i - 2) * 80, y); X.scale(k, k); X.fillStyle = i < n ? M.dorado : '#777'; X.beginPath(); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 14 : 34; X.lineTo(Math.cos(a) * r, Math.sin(a) * r); } X.fill(); X.restore(); } }
/*ESC*/
const ESC = {
  gancho(f, t) { cafeteriaBarrio(t); bolsaGenerica(560, 1080, 0.9, (t - cuando(f, 'genérico', 0.2)) / 0.5); tazaGris(800, 1000, 0.6, t); campesina(860, 1880, t > cuando(f, 'notan', 0.2) ? 'sorpresa' : 'senala', t, 0.6, -1); },
  taza(f, t) { fondoV('#5a5a5a', '#2e2e2e'); tazaGris(420, 1100, 1.7, t); campesina(860, 1880, t > cuando(f, 'amarga', 0.3) ? 'tos' : 'quieto', t, 0.6, -1); },
  volver(f, t) { cafeteriaBarrio(t); recibo(380, 1300, 1.0, (t - f.a) / 0.5); puerta(830, 1080, ease((t - cuando(f, 'volver', 0.2)) / 0.8)); campesina(860, 1880, 'brazos', t, 0.6, -1); },
  historia(f, t) {
    fondoV('#f3e2c2', '#cfa978');
    etiquetaOrigen(760, 560, 'Finca', () => { X.fillStyle = M.verde; X.beginPath(); X.moveTo(-90, 50); X.lineTo(-20, -60); X.lineTo(20, -10); X.lineTo(50, -50); X.lineTo(100, 50); X.fill(); rr(-20, 0, 50, 40, 4, M.crema); poli([[-28, 0], [5, -30], [38, 0]], M.rojo); }, (t - cuando(f, 'finca', 0.2)) / 0.4);
    etiquetaOrigen(760, 880, 'Variedad', () => granoCapa(0, 0, 0, 0.6), (t - cuando(f, 'variedad', 0.2)) / 0.4);
    etiquetaOrigen(760, 1200, 'Proceso', () => sol(0, 0, 50, t), (t - cuando(f, 'proceso', 0.2)) / 0.4);
    bolsa(560, 1500, BOLSAS[1][0], 1.4, BOLSAS[1][1]);
    campesina(220, 1880, 'mostrando', t, 0.6, 1);
  },
  valor(f, t) { cafeteriaBarrio(t); taza(420, 1000, 0.75, '#2a140a', 1, t); bolsa(640, 1080, BOLSAS[2][0], 0.8, BOLSAS[2][1]); campesina(860, 1880, t > cuando(f, 'regresen', 0.1) ? 'celebra' : 'senala', t, 0.6, -1); },
  comparte(f, t) { escComparte(f, t); },
  origen(f, t) { escOrigen(f, t); }
};
const HUD = {
  gancho(f, t) { pildora('¿Café genérico?', 540, 700, M.rojo, 54, (t - cuando(f, 'genérico', 0.3)) / 0.35); sello('LO NOTAN', 540, 860, (t - cuando(f, 'notan', 0.2)) / 0.5, -0.1, M.rojo, 96); },
  taza(f, t) { pildoras(f, t, [['amarga', 'Amarga', 540, 560, M.rojo], ['plana', 'Plana', 540, 680, M.cafe], ['igual', 'Siempre igual', 540, 800, M.tinta]], 50); },
  volver(f, t) { pildora('¿Por qué volver?', 540, 700, M.rojo, 54, (t - cuando(f, 'volver', 0.3)) / 0.35); },
  historia(f, t) { pildora('Café de origen', 360, 560, M.verde, 50, (t - cuando(f, 'historia', 0.2)) / 0.35); },
  valor(f, t) { pildora('Tu taza vale más', 540, 600, M.verde, 50, (t - cuando(f, 'valga', 0.2)) / 0.35); estrellas(540, 760, 5, (t - cuando(f, 'regresen', 0.2)) / 0.8); pildora('Tus clientes regresan', 540, 900, M.dorado, 44, (t - cuando(f, 'regresen', 0.4)) / 0.35); },
  comparte(f, t) { hudComparte(f, t, 'Para cafeterías', '¿Qué café sirves?', 'Uno con historia'); },
  origen(f, t) { hudOrigen(f, t); }
};
