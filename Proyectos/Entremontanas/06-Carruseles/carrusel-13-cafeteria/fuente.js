// Carrusel 13 · 5 preguntas antes de elegir el café de tu negocio (7 láminas)
const PAL_CTA = 'CAFETERIA';
// usa: cafeteria-01-cafe-generico cafeteria-02-preguntas-proveedor
function pregunta(n, titulo, ilus, texto) {
  return t => lamina({ tag: 'PREGUNTA ' + n, titulo, tam: 76, ilus: () => { tarjeta(540, 680, 900, 520); ilus(t); }, texto });
}
const SLIDES = [
  t => portada('PARA TU NEGOCIO', [[['5 preguntas', true]], [['antes de elegir', false]], [['tu café', false]]], 'Lo que todo dueño de cafetería debe saber', () => {
    elip(540, 1380, 700, 260, '#2f4422'); maquina(330, 1300, 0.9, t); bolsa(600, 1300, BOLSAS[2][0], 0.8, BOLSAS[2][1]); campesina(850, 1330, 'senala', t, 0.72, -1); }, 96),
  pregunta(1, [['¿De qué', false], ['finca', true], ['viene?', false]], t => { saco(380, 900, 'ORIGEN'); interrogante(680, 700, 1, 1); },
    'Un buen proveedor sabe decirte la finca, la región y la altura.'),
  pregunta(2, [['¿Cuándo se', false], ['tostó?', true]], t => { calendario(420, 680, t, [3, 10, 17]); etiquetaTueste(760, 860, 0.7, 1); },
    'Pide la fecha de tueste en la bolsa: el café se disfruta mejor pocas semanas después.'),
  pregunta(3, [['¿Qué', false], ['perfil', true], ['tiene?', false]], t => { mesaCata(540, 740, t); },
    'Notas, acidez y cuerpo: que combine con lo que vendes, espresso, filtrado o con leche.'),
  pregunta(4, [['¿Sabe', false], ['siempre igual?', true]], t => { [0, 1, 2].forEach(i => bolsa(300 + i * 240, 900, BOLSAS[0][0], 1.0, BOLSAS[0][1])); },
    'Tu cliente quiere la misma taza cada día: pregunta por la constancia de los lotes y de las entregas.'),
  pregunta(5, [['¿Te da', false], ['muestra?', true]], t => { bolsaMuestra(380, 900, 1.2, 1); maquina(700, 900, 0.75, t); },
    'Prueba antes de comprar, y pide acompañamiento con la molienda y la receta.'),
  t => cierre([['Guarda', true], ['esta lista', false]], 'Y si quieres la guía para elegir el café de tu negocio,')
];
