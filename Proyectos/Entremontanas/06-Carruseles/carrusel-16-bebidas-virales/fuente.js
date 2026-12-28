// Carrusel 16 · 3 bebidas virales hechas con café de origen (7 láminas)
const PAL_CTA = 'FRIO';
// usa: tendencia-08-cafe-banano tendencia-09-espuma-panela tendencia-10-moka-espresso
function receta(tag, titulo, ilus, texto) { return t => lamina({ tag, titulo, tam: 76, ilus: () => { tarjeta(540, 680, 900, 520); ilus(t); }, texto }); }
const SLIDES = [
  t => portada('TENDENCIA 2027', [[['3 bebidas', true]], [['virales', false]], [['con café de origen', false]]], 'Lo que está pegando en TikTok, hecho en casa', () => {
    elip(540, 1390, 700, 240, '#2f4422'); rr(380, 1160, 300, 18, 6, '#8a5a3c'); rr(400, 1178, 14, 152, 4, '#6a4330'); rr(646, 1178, 14, 152, 4, '#6a4330'); vasoCapas(470, 1162, 0.16, [['#f3e2a8', 0.5], ['#6b3a1e', 0.1], ['#3b1d0e', 0.32]], 1, 0.3); vasoCapas(530, 1162, 0.16, [['#3b1d0e', 0.62], ['#e9d3ac', 0.22]], 1, 0.8); taza(600, 1154, 0.12, '#2a140a', 1, 0.4); campesina(820, 1330, 'celebra', t, 0.72, -1); }, 92),
  receta('VIRAL 1 · FRÍA', [['Café con', false], ['banano', true]], t => { frutaBanano(280, 860, 0.85, -0.15, 8); vasoCapas(560, 920, 0.62, [['#f3e2a8', 0.5], ['#6b3a1e', 0.1], ['#3b1d0e', 0.32]], 1, 0.3); bolsa(800, 920, BOLSAS[2][0], 0.7, BOLSAS[2][1]); },
    'Licúa 1 banano maduro con 200 ml de leche fría, sírvelo con hielo hasta la mitad y encima, despacio, café concentrado frío. Con Castillo Honey.'),
  receta('VIRAL 2 · FRÍA', [['Espuma de', false], ['panela', true]], t => { frasco(280, 920, 0.75, 1, 1, 0, 1, 0); vasoCapas(560, 920, 0.62, [['#3b1d0e', 0.62], ['#e9d3ac', 0.22]], 1, 0.6); bolsa(800, 920, BOLSAS[0][0], 0.7, BOLSAS[0][1]); },
    'Agita 100 ml de crema fría con 1 cucharada de panela rallada por 30 segundos. Vaso con hielo, café frío y la espuma encima. Con Blend de Campo.'),
  receta('VIRAL 3 · CALIENTE', [['Espresso', true], ['con moka', false]], t => { estufa(380, 920, 0.6, 0.8, 0); mokaArmada(380, 912, 0.6, 0.9, 0, 0); taza(620, 900, 0.4, '#2a140a', 1, 0.4); bolsa(820, 920, BOLSAS[3][0], 0.7, BOLSAS[3][1]); },
    'Agua caliente por debajo de la válvula, café molido fino a ras y sin apretar, fuego medio y tapa abierta. Con Castillo Natural.'),
  receta('EL SECRETO', [['El café', false], ['de origen', true]], t => { for (let i = 0; i < 4; i++) bolsa(240 + i * 200, 920, BOLSAS[i][0], 0.78, BOLSAS[i][1]); },
    'La receta viral sale mejor con un café que sabe a algo: notas de cacao, de fruta o de panela, no solo amargo.'),
  receta('TU RETO', [['Una por', false], ['semana', true]], t => { calendario(540, 690, t, [7, 14, 21]); },
    'Prueba una receta cada semana y cuéntanos en comentarios cuál te gustó más.'),
  t => cierre([['Guarda', true], ['tus recetas', false]], 'Y si quieres más recetas frías con café,')
];
