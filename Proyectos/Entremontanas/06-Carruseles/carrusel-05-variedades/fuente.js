// usa: escuela-02-variedades
const PAL_CTA = 'CATA';
// Carrusel 05 · Variedades de café (8 láminas)
function ramaVar(col) { tarjeta(540, 640, 900, 400); trazo([[120, 600], [960, 560]], M.madera2, 22); for (let i = 0; i < 5; i++) { const x = 180 + i * 180; hojaR(x, 596 - i * 8, -0.9, 120); hojaR(x + 40, 600 - i * 8, 0.75, 110); }
  for (let i = 0; i < 4; i++) { const x = 230 + i * 190, y = 650 - i * 9; cereza(x, y, 40, col); cereza(x + 46, y + 22, 34, col); } }
function ficha(n, nombre, col, origen, taza) {
  fondoCrema(); etiquetaChica('VARIEDAD ' + n + ' DE 6', 540, 180, M.verde, M.crema); tituloLinea([[nombre, true]], 300, 96, M.tinta); ramaVar(col);
  etiquetaChica('ORIGEN', 200, 900, M.verde, M.crema); parrafo(origen, 300, 900, 680, 38, M.tinta, 700, 1.2, 'left');
  etiquetaChica('EN TAZA', 200, 1100, M.dorado); parrafo(taza, 300, 1100, 680, 38, M.tinta, 800, 1.2, 'left');
}
const SLIDES = [
  t => portada('ESCUELA DE CAFÉ', [[['El café', false], ['también', false]], [['tiene', false], ['variedades', true]]], 'Como el vino tiene uvas', () => {
    elip(540, 1400, 700, 240, '#2f4422'); [['roja', 180, 1080], ['amarilla', 420, 1080], ['rosada', 660, 1080], ['#b32a2a', 300, 1230], ['roja', 540, 1230]].forEach(([c, x, y]) => cajon(x, y, 0.95, c, 14)); }, 104),
  t => ficha(1, 'Típica', 'roja', 'De las más antiguas: viajó de Etiopía a Yemen y de ahí al mundo.', 'Limpia, dulce y delicada.'),
  t => ficha(2, 'Borbón', 'amarilla', 'Nació de la Típica en la isla Bourbon, hoy Reunión.', 'Muy dulce, con notas a caramelo.'),
  t => ficha(3, 'Caturra', 'roja', 'Una mutación del Borbón descubierta en Brasil.', 'Brillante y con buena acidez.'),
  t => ficha(4, 'Castillo', 'roja', 'Creada por Cenicafé en Colombia, resistente a la roya.', 'Dulce, balanceada y con cuerpo.'),
  t => ficha(5, 'Geisha', 'roja', 'Viene de Etiopía y se hizo famosa en Panamá.', 'Floral, con notas a jazmín y té.'),
  t => ficha(6, 'Bourbon Rosado', 'rosada', 'Se encontró en fincas del Huila; sus cerezas maduran rosadas.', 'Floral, frutal y muy dulce.'),
  t => cierre([['¿Cuál', false], ['quieres', false], ['probar?', true]], 'Y si quieres descubrir cómo sabe cada variedad,')
];
