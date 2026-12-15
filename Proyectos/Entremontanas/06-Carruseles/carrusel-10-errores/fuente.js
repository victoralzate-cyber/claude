// Carrusel 10 · 5 errores que arruinan tu café en casa (7 láminas)
const PAL_CTA = 'PREPARACION';
// usa: tendencia-02-v60-en-casa tendencia-01-cold-brew
function termometro(x, y, s, k) { X.save(); X.translate(x, y); X.scale(s, s); rr(-26, -260, 52, 260, 26, M.crema); circ(0, 10, 48, M.crema); rr(-12, -240 + (1 - k) * 200, 24, 240 - (1 - k) * 200, 12, '#c9452c'); circ(0, 10, 34, '#c9452c'); for (let i = 0; i < 5; i++) trazo([[30, -220 + i * 44], [52, -220 + i * 44]], M.cafe, 5); X.restore(); }
function cucharaOjo(x, y, s) { X.save(); X.translate(x, y); X.scale(s, s); X.rotate(-0.5); rr(-12, 0, 24, 220, 12, '#b9bec6'); elip(0, -40, 60, 80, '#b9bec6'); elip(0, -46, 46, 64, '#5a341d'); for (let i = 0; i < 6; i++) elip(-24 + hash(i) * 48, -90 - hash(i + 3) * 30, 14, 10, '#4b2c18', hash(i) * 3); X.restore(); }
function tazaManchada(x, y, s) { taza(x, y, s, '#150c07', 0, 0); X.save(); X.globalAlpha = 0.55; [[-60, -120, 30], [40, -90, 22], [-10, -60, 16], [70, -140, 14]].forEach(([a, b, r]) => elip(x + a * s, y + b * s, r * s, r * 0.7 * s, '#6b4226')); X.restore(); }
const SLIDES = [
  t => portada('EN CASA', [[['5 errores', true]], [['que arruinan', false]], [['tu café', false]]], 'El 3 lo comete casi todo el mundo', () => {
    elip(540, 1380, 700, 260, '#2f4422'); taza(330, 1230, 1.1, '#150c07', 1, 0); marcaX(330, 1010, 1); campesina(790, 1320, 'sorpresa', 1, 0.78, -1); }, 104),
  t => lamina({ tag: 'ERROR 1', titulo: [['Agua', false], ['hirviendo', true]], ilus: () => { tarjeta(540, 680, 900, 520); llamas(330, 880, 1, 1); rr(210, 880, 240, 30, 10, M.gris); hervidor(360, 830, 0.8, 0); termometro(740, 860, 1.1, 0.95); marcaX(840, 560, 1); },
    texto: 'Recién hervida quema el café y lo vuelve amargo.', nota: 'Déjala reposar un minuto: entre 90 y 96 °C.' }),
  t => lamina({ tag: 'ERROR 2', titulo: [['Medir', false], ['a ojo', true]], ilus: () => { tarjeta(540, 680, 900, 520); cucharaOjo(330, 760, 1.3); marcaX(330, 560, 1); balanzaDig(740, 880, 1.1, '15 g'); marcaV(840, 600, 1); },
    texto: 'Una cucharada nunca pesa igual. Usa balanza:', nota: '15 g de café por cada 250 ml de agua.' }),
  t => lamina({ tag: 'ERROR 3', titulo: [['Molienda', false], ['equivocada', true]], tam: 84, ilus: () => { tarjeta(540, 680, 900, 520); molino(320, 900, 1.1, 0, 0); granosGruesos(720, 720, 1); [['Prensa: gruesa', 820], ['V60: media', 880]].forEach(([s, y], i) => etiquetaChica(s, 720, y, i ? M.dorado : M.verde, i ? M.tinta : M.crema)); },
    texto: 'Cada método pide su molienda. Si sale amargo, muele más grueso; si sale aguado, más fino.' }),
  t => lamina({ tag: 'ERROR 4', titulo: [['Moler', false], ['por adelantado', true]], tam: 84, ilus: () => { tarjeta(540, 700, 900, 480); bolsaMolido(330, 900, 1.1, 0); calendario(740, 720, 1, [0, 7, 14, 21]); },
    ty: 1040, texto: 'El café molido pierde aroma en pocos días. Muele justo antes de preparar.' }),
  t => lamina({ tag: 'ERROR 5', titulo: [['Cafetera', false], ['sin lavar', true]], ilus: () => { tarjeta(540, 680, 900, 520, '#3b5230'); tazaManchada(330, 770, 1.0); marcaX(330, 520, 1); [[700, 620, 40], [790, 700, 32], [700, 800, 36], [800, 840, 28]].forEach(([x, y, r]) => gota(x, y, r)); marcaV(860, 520, 1); },
    texto: 'Los aceites viejos del café se ponen rancios y amargan cada taza nueva.', nota: 'Lava tu cafetera y tu taza con agua caliente después de cada uso.' }),
  t => cierre([['Guarda', true], ['este post', false]], 'Y si quieres la guía completa de preparación,')
];
