// usa: escuela-07-kaldi escuela-08-viaje escuela-09-colombia
// Carrusel 08 · La historia del café en 6 paradas (8 láminas)
function parada(n, lugar, texto, ilus, oy) {
  fondoCrema(); etiquetaChica('PARADA ' + n + ' DE 6', 540, 180, M.verde, M.crema); tituloLinea([[lugar, true]], 290, 96, M.tinta);
  ventanaEscena(ilus, oy); parrafo(texto, 540, 1040, 880, 42, M.tinta, 800);
  [0, 1, 2, 3, 4, 5].forEach(i => circ(390 + i * 60, 1210, i === n - 1 ? 16 : 10, i < n ? M.dorado : 'rgba(34,23,15,0.25)'));
}
const SLIDES = [
  t => portada('HISTORIA DEL CAFÉ', [[['Del pastor', false]], [['de cabras', false]], [['a tu taza', true]]], 'La historia del café en 6 paradas', () => {
    elip(540, 1420, 700, 220, '#2f4422'); cabra(300, 1250, 1.0, 0.3, 0, 1); taza(680, 1170, 1.0, '#2a170c', 1, 1); }, 100),
  t => parada(1, 'Etiopía', 'Según la leyenda, el pastor Kaldi vio a sus cabras llenas de energía tras comer unas cerezas rojas.', () => { etiopia(1); arbusto(820, 1760, 0.9, 1, 10); pastor(250, 1800, 0.85, 1); cabra(560, 1760, 0.85, 1, 0, -1, 1); }, 1180),
  t => parada(2, 'Yemen', 'El café cruzó el mar hasta Yemen, donde lo empezaron a cultivar.', () => { cielo(1); mar(820, 1); costa(-1, '#c9a476'); costa(1, '#b58f5c'); for (let j = 0; j < 4; j++) { rr(840, 1000 + j * 90, 240, 22, 8, '#8f7a45'); for (let i = 0; i < 3; i++) cafeto(880 + i * 60, 1000 + j * 90, 0.25, 1, 0.6); } barco(560, 1400, 0.6, 1); }, 820),
  t => parada(3, 'Moca', 'Desde el puerto de Moca salía al mundo. De ahí viene el nombre del café moca.', () => { puertoMoca(1); letrero(520, 1500, 1, 'MOCA', 1.5); }, 860),
  t => parada(4, 'Europa', 'Las cafeterías se volvieron lugares de conversación y de ideas.', () => { cafeteriaEuropa(1); }, 1080),
  t => parada(5, 'América', 'Los europeos lo llevaron a sus colonias, y así llegó a América.', () => { cielo(1); sol(820, 620, 70, 0); mar(820, 1); costa(-1, '#b58f5c'); costa(1, '#6f8f4a'); for (let i = 0; i < 5; i++) cafeto(940 + (i % 2) * 70, 1050 + i * 120, 0.3, 1, 0.6); ruta2(160, 1250, 900, 1350, 0.75, 0); barco(700, 1480, 0.55, 1); }, 820),
  t => parada(6, 'Colombia', 'Llegó hace casi 300 años y hoy lo cultivan más de 500 mil familias.', () => { plaza(1); }, 640),
  t => cierre([['Cada taza', false], ['tiene historia', true]], 'Si quieres probar un pedacito de esa historia,')
];
