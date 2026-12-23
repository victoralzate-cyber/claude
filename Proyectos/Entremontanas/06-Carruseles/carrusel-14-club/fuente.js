// Carrusel 14 · Café de tienda vs. café del Club (7 láminas)
const PAL_CTA = 'CLUB';
// usa: club-01-se-acaba-el-cafe
function versus(tag, titulo, izq, der, texto) {
  return t => lamina({ tag, titulo, tam: 76, ilus: () => {
    tarjeta(540, 680, 900, 520);
    rr(130, 440, 390, 470, 24, '#e4e2de'); rr(560, 440, 390, 470, 24, '#e7efe3');
    txt('Tienda', 325, 490, 34, '#666', 900); txt('Club', 755, 490, 34, M.verde, 900);
    izq(325, 760, t); der(755, 760, t);
    trazo([[540, 460], [540, 890]], 'rgba(0,0,0,0.12)', 4);
  }, texto });
}
const cruz = (x, y) => { circ(x, y, 34, M.rojo); trazo([[x - 14, y - 14], [x + 14, y + 14]], M.crema, 8); trazo([[x + 14, y - 14], [x - 14, y + 14]], M.crema, 8); };
const chulo = (x, y) => { circ(x, y, 34, M.verde); trazo([[x - 16, y], [x - 4, y + 13], [x + 17, y - 13]], M.crema, 8); };
const SLIDES = [
  t => portada('CLUB ENTREMONTAÑAS', [[['Café de tienda', false]], [['vs.', false]], [['café del Club', true]]], 'Desliza y mira la diferencia', () => {
    elip(540, 1380, 700, 260, '#2f4422'); bolsaGris(300, 1330, 0.75); cajaClub(620, 1330, 0.6, 1, 1); bolsa(620, 1210, BOLSAS[2][0], 0.55, ''); campesina(880, 1330, 'senala', t, 0.72, -1); }, 92),
  versus('FRESCURA', [['¿Cuándo se', false], ['tostó?', true]], (x, y) => { bolsaGris(x, y + 60, 0.7); cruz(x + 110, y - 160); }, (x, y) => { bolsa(x, y + 60, BOLSAS[2][0], 0.75, ''); chulo(x + 110, y - 160); },
    'En la tienda no sabes cuánto lleva en la estantería. En el Club se tuesta cada mes y la fecha va en la bolsa.'),
  versus('ORIGEN', [['¿De', false], ['dónde', true], ['viene?', false]], (x, y) => { txt('?', x, y + 30, 140, '#999', 900); cruz(x + 110, y - 160); }, (x, y) => { X.save(); X.translate(x, y); X.fillStyle = M.verde; X.beginPath(); X.moveTo(-120, 70); X.lineTo(-40, -60); X.lineTo(10, 0); X.lineTo(60, -50); X.lineTo(130, 70); X.fill(); rr(-30, 10, 70, 56, 4, M.crema); poli([[-40, 10], [5, -30], [50, 10]], M.rojo); X.restore(); chulo(x + 110, y - 160); },
    'El Club te cuenta la historia de cada lote: finca, variedad y proceso.'),
  versus('COMODIDAD', [['¿Se te', false], ['acabó?', true]], (x, y) => { bolsaVacia(x, y + 60, 0.9, 0); cruz(x + 110, y - 160); }, (x, y) => { cajaClub(x, y + 80, 0.6, 1, 0); chulo(x + 110, y - 160); },
    'Sin carreras a la tienda: tu café llega a tu casa cada mes.'),
  versus('VARIEDAD', [['Siempre', false], ['el mismo', true]], (x, y) => { bolsaGris(x - 50, y + 60, 0.55); bolsaGris(x + 50, y + 60, 0.55); cruz(x + 110, y - 160); }, (x, y) => { for (let i = 0; i < 4; i++) bolsa(x - 105 + i * 70, y + 60, BOLSAS[i][0], 0.42, ''); chulo(x + 110, y - 160); },
    'Con el Plan Explorador pruebas un café distinto cada mes, con tarjeta de cata.'),
  versus('PRECIO', [['Precio de', false], ['socio', true]], (x, y) => { txt('Precio', x, y, 44, '#777', 900); txt('normal', x, y + 54, 44, '#777', 900); cruz(x + 110, y - 160); }, (x, y) => { txt('Precio', x, y, 44, M.verde, 900); txt('de socio', x, y + 54, 44, M.verde, 900); chulo(x + 110, y - 160); },
    'Como socio pagas menos que en la tienda, y pausas o cancelas cuando quieras.'),
  t => cierre([['Únete', true], ['al Club', false]], 'Y si quieres recibir tu café cada mes,')
];
