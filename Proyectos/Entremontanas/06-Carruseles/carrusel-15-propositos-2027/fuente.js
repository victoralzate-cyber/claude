// Carrusel 15 · 5 propósitos cafeteros para el 2027 (7 láminas) · 1 de enero
const PAL_CTA = 'PREPARACION';
// usa: especial-01-ano-nuevo-2027 tendencia-02-v60-en-casa escuela-06-molienda-metodos
function proposito(n, titulo, ilus, texto) {
  return t => lamina({ tag: 'PROPÓSITO ' + n, titulo, tam: 76, ilus: () => { tarjeta(540, 680, 900, 520); ilus(t); }, texto });
}
const SLIDES = [
  t => portada('FELIZ 2027', [[['5 propósitos', true]], [['cafeteros', false]], [['para el 2027', false]]], 'Elige el tuyo y guárdalo para cumplirlo', () => {
    elip(540, 1390, 700, 240, '#2f4422'); anioLuces(470, 1060, 0.62, 1, 0.3); taza(330, 1250, 0.6, '#2a140a', 1, t); campesina(860, 1340, 'celebra', t, 0.72, -1); }, 96),
  proposito(1, [['Un café', false], ['nuevo', true], ['cada mes', false]], t => { for (let i = 0; i < 4; i++) bolsa(285 + i * 170, 900, BOLSAS[i][0], 0.8, BOLSAS[i][1]); },
    'Honey, natural, Bourbon Rosado: cada proceso y variedad sabe distinto. Este año, pruébalos todos.'),
  proposito(2, [['Moler', true], ['justo antes', false]], t => { molino(400, 920, 1.1, t, 0); granosPila(700, 900, 1.1); },
    'El café molido pierde aroma en minutos. Muele solo lo que vas a preparar.'),
  proposito(3, [['Nunca más', false], ['agua hirviendo', true]], t => { termometro2(400, 860, 0.62, 0.85); hervidor(690, 900, 1, 0); },
    'Entre 90 y 96 °C. Si hierve, déjala reposar 30 segundos antes de servir.'),
  proposito(4, [['Aprender un', false], ['método', true], ['nuevo', false]], t => { prensa(300, 900, 0.55); greca(540, 900, 0.55); taza(790, 800, 0.45, '#2a140a', 0, t); poli([[715, 640], [865, 640], [812, 760], [768, 760]], '#e8734a'); poli([[735, 652], [845, 652], [805, 746], [775, 746]], '#f4efe4'); rr(705, 630, 170, 16, 8, '#c85a35'); rr(755, 756, 70, 14, 6, '#c85a35'); },
    'Prensa francesa, moka, V60 o Chemex: cada método saca un sabor distinto del mismo café.'),
  proposito(5, [['Compartir', false], ['más tazas', true]], t => { mesaNoche(540, 720); [0, 1, 2, 3].forEach(i => taza(300 + i * 160, 710, 0.5, '#2a140a', 1, t + i)); },
    'El mejor café es el que se toma acompañado. Este año, invita más.'),
  t => cierre([['Guarda', true], ['tus propósitos', false]], 'Y si quieres la guía para preparar café de origen en casa,')
];
