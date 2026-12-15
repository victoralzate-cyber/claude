// Carrusel 03 · Cómo guardar tu café (7 láminas)
const PAL_CTA = 'PREPARACION';
function enemigo(x, y, nom, dib) { tarjeta(x, y, 400, 270); dib(x, y - 30); txt(nom, x, y + 90, 40, M.tinta, 900); }
const SLIDES = [
  t => portada('GUÍA PARA GUARDAR', [[['Estás', false], ['guardando', false]], [['mal', true], ['tu café', false]]], 'Y por eso pierde aroma', () => {
    elip(540, 1380, 700, 260, '#2f4422'); frascoHermetico(320, 1250, 1.1); campesina(790, 1320, 'senala', 1, 0.78, -1); }, 104),
  t => lamina({ tag: 'LO PRIMERO', titulo: [['Sus 4', false], ['enemigos', true]], ilus: () => {
    enemigo(310, 560, 'Aire', (x, y) => aromaLineas(x, y + 50, 3, 110, 1, 1, '#8fb3c9'));
    enemigo(770, 560, 'Humedad', (x, y) => { gota(x - 45, y + 10, 46); gota(x + 45, y + 30, 36); });
    enemigo(310, 860, 'Luz', (x, y) => sol(x, y, 40, 0));
    enemigo(770, 860, 'Calor', (x, y) => llamas(x, y + 50, 1, 0.8));
  }, ty: 1060, texto: 'Guardarlo bien es alejarlo de estos cuatro.' }),
  t => lamina({ tag: 'PASO 1', titulo: [['Frasco', true], ['bien cerrado', false]], ilus: () => { tarjeta(540, 680, 900, 520); frascoHermetico(430, 900, 1.15); icono(760, 640, 'cerrado', 1); },
    texto: 'El aire le roba el aroma. Usa un frasco que cierre bien, o la bolsa con su cierre.' }),
  t => lamina({ tag: 'PASO 2', titulo: [['Fresco', true], ['y seco', false]], ilus: () => {
    tarjeta(540, 680, 900, 520); rr(170, 470, 380, 420, 20, M.madera); rr(190, 490, 340, 380, 14, '#5e3f2a'); rr(190, 670, 340, 12, 4, M.madera2); frascoHermetico(360, 660, 0.48); bolsa(300, 860, '#283554', 0.55, '');
    llamas(780, 860, 1, 0.9); rr(660, 860, 240, 30, 10, M.gris); marcaX(860, 600, 1); },
    texto: 'En la alacena, lejos de la estufa y del horno.', nota: 'Y no en la nevera: ahí absorbe humedad y olores.' }),
  t => lamina({ tag: 'PASO 3', titulo: [['Lejos de', false], ['la luz', true]], ilus: () => {
    tarjeta(540, 680, 900, 520); sol(220, 520, 50, 0); [0, 1, 2].forEach(i => trazo([[270 + i * 20, 560 + i * 20], [360 + i * 30, 760 + i * 10]], '#f6c453', 10));
    X.save(); X.globalAlpha = 0.6; rr(330, 680, 160, 220, 30, 'rgba(220,235,240,0.9)'); X.restore(); for (let i = 0; i < 9; i++) elip(370 + (i % 3) * 40, 860 - Math.floor(i / 3) * 34, 15, 10, '#5a341d'); marcaX(410, 620, 1);
    bolsa(740, 910, '#b32a2a', 1.0, 'Castillo Natural'); marcaV(830, 600, 1); },
    texto: 'La luz directa lo envejece. Mejor un frasco opaco o un lugar oscuro.' }),
  t => lamina({ tag: 'PASO 4', titulo: [['Compra', false], ['para pocas', false], ['semanas', true]], tam: 76, ilus: () => { tarjeta(540, 680, 900, 520); calendario(540, 700, 1, [0, 7, 14]); },
    texto: 'Compra lo que vas a usar pronto y, si puedes, en grano: guarda su aroma por más tiempo.' }),
  t => cierre([['Guarda', true], ['este post', false]], 'Y si quieres la guía para prepararlo y cuidarlo,')
];
