// Carrusel 06 · Lavado, Honey o Natural (7 láminas)
const PAL_CTA = 'CATA';
function procesoIlus(k, extra) { tarjeta(540, 680, 900, 520); extra && extra(); }
const SLIDES = [
  t => portada('PROCESOS', [[['El mismo', false], ['grano,', false]], [['3 sabores', true]], [['distintos', false]]], 'Lavado, Honey o Natural', () => {
    elip(540, 1420, 700, 220, '#2f4422'); [['#efe3c8', 0], [MIEL, 1], ['#b32a2a', 2]].forEach(([c, k], i) => { granoCapa(200 + i * 250, 1120, k, 0.85); }); }, 96),
  t => lamina({ tag: 'PRIMERO', titulo: [['¿Qué es el', false], ['proceso?', true]], tam: 80, ilus: () => { tarjeta(540, 680, 900, 520); corteCereza(400, 690, 210, 3, 1); [['Cáscara', 500], ['Miel', 680], ['Grano', 860]].forEach(([n, y], i) => { trazo([[400 + [180, 120, 40][i], [600, 680, 720][i]], [700, y]], M.cafe, 5); etiquetaChica(n, 790, y, [M.rojo, M.dorado, M.verde][i], i === 1 ? M.tinta : M.crema); }); },
    texto: 'Es lo que se hace con la fruta del café después de cosecharla y antes de secar el grano.', nota: 'Y cambia todo el sabor de tu taza.' }),
  t => lamina({ tag: 'PROCESO 1', titulo: [['Lavado', true]], tam: 100, ilus: () => procesoIlus(0, () => { granoCapa(420, 700, 0, 1.5); for (let i = 0; i < 6; i++) gota(700 + (i % 3) * 70, 560 + Math.floor(i / 3) * 140 + (i % 2) * 30, 30); }),
    texto: 'Se le quita toda la fruta y el grano se lava antes de secarse.', nota: 'En taza: limpio, brillante y con acidez marcada.' }),
  t => lamina({ tag: 'PROCESO 2', titulo: [['Honey', true]], tam: 100, ilus: () => procesoIlus(1, () => { granoCapa(420, 720, 1, 1.5); [[720, 560, 40], [800, 660, 32], [720, 780, 36], [820, 860, 28]].forEach(([x, y, r]) => { X.fillStyle = MIEL; X.beginPath(); X.moveTo(x, y - r * 1.6); X.quadraticCurveTo(x + r, y - r * 0.2, x, y + r); X.quadraticCurveTo(x - r, y - r * 0.2, x, y - r * 1.6); X.fill(); circ(x - r * 0.3, y - r * 0.2, r * 0.25, 'rgba(255,255,255,0.5)'); }); }),
    texto: 'Se quita la cáscara, pero se deja parte de la miel pegada al grano mientras se seca.', nota: 'En taza: dulce, redondo y con buen cuerpo.' }),
  t => lamina({ tag: 'PROCESO 3', titulo: [['Natural', true]], tam: 100, ilus: () => procesoIlus(2, () => { sol(800, 560, 60, 0); for (let i = 0; i < 7; i++) cereza(250 + (i % 4) * 110 + (i > 3 ? 55 : 0), 720 + (i > 3 ? 90 : 0), 46, 'roja'); rr(170, 830, 560, 30, 12, M.madera); }),
    texto: 'Se seca la cereza entera, con toda su fruta, y después se le retira.', nota: 'En taza: frutal, intenso y con mucho cuerpo.' }),
  t => lamina({ tag: 'EN ENTREMONTAÑAS', titulo: [['Misma', false], ['variedad,', false]], tam: 84, ilus: () => { tituloLinea([['2 tazas distintas', true]], 410, 70, M.tinta); tarjeta(540, 760, 900, 500); bolsa(330, 970, '#c9a447', 1.3, 'Castillo Honey'); bolsa(750, 970, '#b32a2a', 1.3, 'Castillo Natural'); },
    ty: 1070, texto: 'Nuestro Castillo Honey y Castillo Natural: la misma variedad, dos procesos.' }),
  t => cierre([['¿Cuál', false], ['va', false], ['contigo?', true]], 'Si quieres la guía para notar la diferencia,')
];
