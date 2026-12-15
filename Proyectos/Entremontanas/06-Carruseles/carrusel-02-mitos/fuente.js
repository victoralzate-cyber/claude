// Carrusel 02 · 5 mitos del café que casi todos creen (7 láminas)
const PAL_CTA = 'CATA';
const SLIDES = [
  t => portada('MITOS Y VERDADES', [[['5 mitos', true], ['del café', false]], [['que casi', false], ['todos creen', false]]], '(el 4 te va a sorprender)', () => {
    elip(540, 1380, 700, 260, '#2f4422'); taza(330, 1180, 1.15, '#2a170c', 1, 1); campesina(790, 1320, 'sorpresa', 1, 0.78, -1); }, 100),
  t => laminaMito(1, 'El agua para el café debe estar hirviendo.', 'Mejor entre 90 y 96 °C: el agua hirviendo quema el café y lo amarga.', () => {
    fondoV('#f3e4c4', '#d8bf93'); rr(290, 1120, 440, 240, 34, M.gris); rr(270, 1100, 480, 40, 16, M.gris2); humo(510, 1080, 1, 5, 220, 'rgba(255,255,255,0.75)', 1); llamas(510, 1430, 1, 1.2); termometro2(880, 1450, 0.85, 1.1); }),
  t => laminaMito(2, 'El azúcar mejora el café.', 'Un buen café ya es dulce. El azúcar tapa sus sabores naturales.', () => {
    fondoV('#f3e4c4', '#d8bf93'); taza(480, 1290, 1.5, '#2a170c', 1, 1); [[800, 1040], [870, 1110], [790, 1150]].forEach(([x, y]) => { rr(x - 40, y - 40, 80, 80, 10, '#ffffff'); rr(x - 40, y - 40, 80, 18, 8, '#eeeeee'); }); marcaX(860, 960, 1); }),
  t => laminaMito(3, 'Entre más oscuro, más fuerte.', 'Oscuro es más tostado, no más cafeína. Un tueste muy oscuro esconde el sabor del origen.', () => {
    fondoV('#f3e4c4', '#d8bf93'); granoGrande(320, 1170, 1.2, 1, 0.4, 0, 0.62); granoGrande(760, 1170, 3, 1, 0.2, 0, 0.62); barraTueste(3, 1420, 1); }),
  t => laminaMito(4, 'La nevera conserva mejor el café.', 'Ahí absorbe humedad y olores, y pierde aroma cada vez que lo sacas.', () => { apartamento(1); neveraC(540, 1640, 1, 1, 1.05); }, 820),
  t => laminaMito(5, 'Molido dura igual que en grano.', 'Molido, su aroma se escapa mucho más rápido. En grano dura más.', () => {
    fondoV('#f3e4c4', '#d8bf93'); frascoHermetico(320, 1460, 1.15); bolsaMolido(770, 1460, 1.4, 0); aromaLineas(770, 1080, 3, 180, 1, 1); }),
  t => cierre([['¿Creías', false], ['alguno?', true]], 'Mándaselo a quien todavía lo cree. Y si quieres aprender a catar en casa,')
];
