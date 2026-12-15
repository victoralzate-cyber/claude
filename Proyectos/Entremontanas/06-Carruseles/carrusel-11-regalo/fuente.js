// Carrusel 11 · ¿Qué café le regalo? (7 láminas)
const PAL_CTA = 'REGALO';
// usa: regalo-01-cafe-para-cada-persona regalo-02-kit-de-cafe
function perfil(i, col, quien, notas) {
  return t => lamina({ tag: 'SI LE GUSTA…', titulo: quien, tam: 84, ilus: () => { tarjeta(540, 680, 900, 520); bolsa(330, 880, BOLSAS[i][0], 1.15, BOLSAS[i][1]); X.save(); X.globalAlpha = 0.9; for (let k = 0; k < 8; k++) circ(330 + Math.cos(k * 0.8) * 190, 700 + Math.sin(k * 0.8) * 110, 7, M.dorado); X.restore(); etiquetaChica('Regálale', 760, 620, M.verde, M.crema); parrafo(BOLSAS[i][1], 760, 690, 360, 50, M.tinta, 900); },
    texto: notas });
}
const SLIDES = [
  t => portada('NAVIDAD', [[['¿Qué café', false]], [['le regalo?', true]]], 'Un café para cada persona de tu lista', () => {
    elip(540, 1380, 700, 260, '#2f4422'); X.save(); X.translate(120, 380); X.scale(0.75, 0.75); arbol(250, 1330, 0); X.restore(); regaloCaja(560, 1300, 0.75, M.rojo, 0, 0); campesina(830, 1320, 'senala', 1, 0.75, -1); }, 104),
  perfil(2, M.rojo, [['Lo', false], ['dulce', true]], 'Castillo Honey: dulce y redondo, con notas a cacao y almendra.'),
  perfil(3, M.verde, [['Probar', false], ['de todo', true]], 'Castillo Natural: frutal e intenso, con notas a frutos rojos, casi a vino.'),
  perfil(1, '#263323', [['Saber', false], ['de café', true]], 'Bourbon Rosado: una variedad poco común, la joya del Huila.'),
  perfil(0, M.rojo, [['Su tinto', false], ['diario', true]], 'Blend de Campo: para el día a día, taza tras taza.'),
  t => lamina({ tag: 'ARMA EL KIT', titulo: [['En', false], ['3 pasos', true]], ilus: () => { tarjeta(540, 680, 900, 520); bolsa(250, 900, BOLSAS[2][0], 0.9, BOLSAS[2][1]); prensa(460, 910, 0.75); tarjetaRegalo(740, 760, 0.7, 1, 1); paquete(760, 920, 0.35, 1, 1, 0); },
    texto: 'Café de origen + una taza o prensa francesa + una tarjeta a mano con las notas de cata.', nota: 'Envuélvelo en papel kraft con cinta roja.' }),
  t => cierre([['Guarda', true], ['esta lista', false]], 'Y si quieres la guía completa para regalar café,')
];
