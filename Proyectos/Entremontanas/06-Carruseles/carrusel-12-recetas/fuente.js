// Carrusel 12 · 5 recetas con café para estas fiestas (7 láminas)
const PAL_CTA = 'RECETAS';
// usa: receta-01-cafe-panela-canela receta-02-affogato tendencia-07-tonico-cafe tendencia-05-cafe-vietnamita tendencia-03-cubos-cafe
function receta(n, titulo, cafe, ilus, texto) {
  return t => lamina({ tag: 'RECETA ' + n, titulo, tam: 84, ilus: () => { tarjeta(540, 680, 900, 520); ilus(t); etiquetaChica('Con ' + cafe, 540, 965, M.dorado, M.tinta); }, texto, ty: 1060 });
}
const SLIDES = [
  t => portada('RECETARIO', [[['5 recetas', true]], [['con café', false]]], 'Calientes, frías y postres para estas fiestas', () => {
    elip(540, 1380, 700, 260, '#2f4422'); copaAffogato(300, 1330, 0.9, 1, 1, 0.4, t); vasoTonico(560, 1330, 0.7, 1, 1, 1, 1, t); campesina(840, 1340, 'senala', t, 0.72, -1); }, 104),
  receta(1, [['Café con', false], ['panela', true]], 'Blend de Campo', t => { ollaBarro(330, 910, 0.55, 1, 2, 0, t, 0.6); pocilloPeltre(740, 910, 0.85, 1, t, 1); },
    'Hierve agua con panela y canela, apaga el fuego, agrega el café, tapa 4 minutos y cuela.'),
  receta(2, [['Affogato', true]], 'Castillo Natural', t => { copaAffogato(540, 920, 1.25, 1, 1, 0.5, t); },
    'Una bola de helado de vainilla y encima un café concentrado y caliente. Listo.'),
  receta(3, [['Tónico', true], ['de café', false]], 'Castillo Natural', t => { vasoTonico(540, 910, 0.68, 1, 1, 1, 1, t); },
    'Vaso con hielo, agua tónica hasta 2/3 y café concentrado despacio sobre una cuchara.'),
  receta(4, [['Café', false], ['vietnamita', true]], 'Blend de Campo', t => { vasoViet(540, 920, 1.1, 1, 1, 0, 0, t); },
    'Leche condensada en el fondo, café concentrado encima, revuelve y agrega hielo.'),
  receta(5, [['Cubos', true], ['de café', false]], 'cualquiera de los 4', t => { vasoAlto(540, 920, 1.0, [[-40, -320, 0.3], [36, -250, -0.4], [-30, -170, 0.9], [40, -100, 0.1], [-10, -60, -0.6]], 1, 0.9, 0.3, t); },
    'Congela café en la cubeta de hielo y sirve los cubos en un vaso de leche.'),
  t => cierre([['Guarda', true], ['el recetario', false]], 'Y si quieres las 8 recetas con medidas exactas,')
];
