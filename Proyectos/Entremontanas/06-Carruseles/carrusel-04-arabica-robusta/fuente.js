// usa: escuela-01-especies
const PAL_CTA = 'CATA';
// Carrusel 04 · Arábica vs. Robusta (6 láminas)
function monte(cx, cy) { poli([[cx - 170, cy + 90], [cx - 20, cy - 110], [cx + 40, cy - 40], [cx + 90, cy - 90], [cx + 170, cy + 90]], M.verde); poli([[cx - 60, cy - 60], [cx - 20, cy - 110], [cx + 14, cy - 70]], '#ece4d0'); cafeto(cx - 40, cy + 80, 0.35, 1, 0.6); cafeto(cx + 60, cy + 80, 0.3, 1, 0.6); }
function llano(cx, cy) { sol(cx + 90, cy - 70, 40, 0); rr(cx - 180, cy + 40, 360, 50, 20, '#7d9a5e'); cafeto(cx - 60, cy + 60, 0.38, 1, 0.8); cafeto(cx + 40, cy + 60, 0.38, 1, 0.8); }
const SLIDES = [
  t => portada('CARA A CARA', [[['¿Arábica', true]], [['o Robusta?', false]]], 'Lo que nadie te explica', () => {
    elip(540, 1400, 700, 240, '#2f4422'); planta(280, 1200, 0.62, 1, 'arabica'); planta(690, 1200, 0.62, 1, 'robusta');
    etiquetaChica('Arábica', 280, 1250, M.crema); etiquetaChica('Robusta', 690, 1250, M.crema); }, 116),
  t => versus({ tag: '1 · LA PLANTA', titulo: [['¿Dónde', false], ['crece?', true]], izq: ['ARÁBICA', 'En la altura, con clima fresco', monte], der: ['ROBUSTA', 'En tierras bajas y calientes', llano], nota: 'La Robusta es más resistente a las plagas y al calor.' }),
  t => lamina({ tag: '2 · CAFEÍNA', titulo: [['¿Cuál', false], ['despierta', false], ['más?', true]], tam: 80, ilus: () => { barrasCafeina(540, 640, 1); taza(320, 950, 0.55, '#3a1f10', 1, 1); taza(760, 950, 0.55, '#1a0e07', 1, 1); },
    ty: 1080, texto: 'La Robusta tiene casi el doble de cafeína que la Arábica.' }),
  t => versus({ tag: '3 · EL SABOR', titulo: [['¿A qué', false], ['sabe?', true]], izq: ['ARÁBICA', 'Dulce, frutal y con buena acidez', (x, y) => { mandarina(x - 70, y, 50); panela(x + 70, y + 20, 1.1); }], der: ['ROBUSTA', 'Más amarga y terrosa', (x, y) => { taza(x, y + 40, 0.5, '#1a0e07', 0, 1); elip(x + 110, y + 70, 40, 18, '#6b4a2a'); }] }),
  t => versus({ tag: '4 · DÓNDE LA ENCUENTRAS', titulo: [['¿En', false], ['tu taza?', true]], tam: 80, izq: ['ARÁBICA', 'Casi siempre en el café de especialidad', (x, y) => bolsa(x, y + 110, '#d595b0', 0.75, '')], der: ['ROBUSTA', 'En muchos instantáneos y mezclas', (x, y) => { rr(x - 60, y - 70, 120, 170, 20, '#7a4a2e'); rr(x - 64, y - 90, 128, 30, 10, '#c8372b'); rr(x - 46, y - 20, 92, 60, 8, M.crema); txt('INST.', x, y + 10, 26, M.cafe, 900); }] }),
  t => cierre([['Arábica', true], ['suave', false]], 'Si quieres aprender a catar un Arábica en casa,')
];
