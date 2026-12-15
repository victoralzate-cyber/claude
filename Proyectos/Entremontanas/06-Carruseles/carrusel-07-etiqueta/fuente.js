// usa: escuela-02-variedades
const PAL_CTA = 'CATA';
// Carrusel 07 · Cómo leer la etiqueta (8 láminas)
function lupa(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); X.strokeStyle = M.cafe; X.lineWidth = 22; X.beginPath(); X.arc(0, 0, 90, 0, 7); X.stroke(); X.fillStyle = 'rgba(220,235,240,0.45)'; X.fill(); trazo([[64, 64], [170, 170]], M.cafe, 34); X.restore(); }
function dato(n, nombre, que, porque, ilus, oy) {
  fondoCrema(); etiquetaChica('DATO ' + n + ' DE 6', 540, 180, M.verde, M.crema); tituloLinea([[nombre, true]], 290, 96, M.tinta);
  if (oy !== undefined) ventanaEscena(ilus, oy); else { tarjeta(540, 680, 900, 520); ilus(); }
  const y = parrafo(que, 540, 1030, 880, 42, M.tinta, 800); parrafo(porque, 540, y + 14, 860, 36, M.verde, 700);
}
const SLIDES = [
  t => portada('GUÍA PARA GUARDAR', [[['Si tu café', false]], [['no dice esto,', false]], [['desconfía', true]]], '6 datos de una buena etiqueta', () => {
    elip(540, 1420, 700, 220, '#2f4422'); bolsa(380, 1260, '#283554', 1.3, ''); lupa(620, 1030, 0.9); }, 96),
  t => dato(1, 'Origen', 'La región y, mejor aún, la finca.', 'Te dice quién lo cultivó y de dónde viene su sabor.', () => { paisaje(0, 900, W, 700, 1); letrero(780, 1500, 1, 'FINCA', 1.4); }, 900),
  t => dato(2, 'Variedad', 'Castillo, Bourbon Rosado, Geisha…', 'Cada variedad tiene su propio sabor.', () => { [['roja', 250], ['rosada', 540], ['amarilla', 830]].forEach(([c, x]) => cajon(x, 760, 1.25, c, 14)); }),
  t => dato(3, 'Proceso', 'Lavado, Honey o Natural.', 'Cambia el dulzor, la acidez y el cuerpo de tu taza.', () => { [0, 1, 2].forEach(k => granoCapa(250 + k * 290, 680, k, 0.95)); }),
  t => dato(4, 'Altura', 'En metros sobre el nivel del mar (msnm).', 'En la altura el grano madura más lento y gana sabor.', () => { montanaCorte(1); }, 520),
  t => dato(5, 'Tueste', 'Claro, medio u oscuro.', 'Te ayuda a elegir según cómo te gusta tu taza.', () => { [0.9, 1.8, 2.6].forEach((k, i) => granoGrande(250 + i * 290, 560, k, 1, 0.3, 0, 0.3)); barraTueste(2, 800, 1); }),
  t => dato(6, 'Fecha de tueste', 'El día en que se tostó, no solo el vencimiento.', 'El café se disfruta más en las semanas después del tueste.', () => { calendario(540, 700, 1, [3]); }),
  t => cierre([['Revisa', false], ['tu bolsa', true]], 'Y si quieres aprender a catar lo que dice la etiqueta,')
];
