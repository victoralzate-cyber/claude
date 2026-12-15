// usa: escuela-05-regla-molienda escuela-06-molienda-metodos
const PAL_CTA = 'PREPARACION';
// Carrusel 01 · Guía de molienda (8 láminas, 1080x1350)
function fondoCrema() { fondoV('#f7eedb', '#dcc59d'); }
function fondoVerde() { degradado(M.verde, M.profundo); }
function laminaMolienda(nombre, comp, metodos, tam, n, dibuja) {
  fondoCrema();
  etiquetaChica('MOLIENDA', 540, 190, M.verde, M.crema);
  tituloLinea([[nombre, true]], 300, 120);
  txt(comp, 540, 420, 50, M.cafe, 800);
  muestra(540, 600, tam, n, 1);
  txt('Ideal para:', 540, 760, 40, M.cafe, 600);
  dibuja();
  metodos.forEach(([s, x]) => etiquetaChica(s, x, 1180, M.dorado));
}
const SLIDES = [
  t => {
    fondoVerde();
    for (let i = 0; i < 40; i++) circ(hash(i) * W, hash(i + 40) * 600, 2 + hash(i + 3) * 2, 'rgba(245,235,213,0.35)');
    etiquetaChica('GUÍA PARA GUARDAR', 540, 160, M.dorado);
    tituloLinea([['¿Tu', false], ['café', false]], 300, 120); tituloLinea([['sale', false], ['amargo?', true]], 440, 120);
    parrafo('La culpa puede ser la molienda', 540, 580, 900, 52, M.crema, 600);
    elip(540, 1350, 700, 220, '#2f4422');
    molino(320, 1250, 1.9, 1, 0); campesina(790, 1300, 'senala', 1.3, 0.78, -1);
  },
  t => {
    fondoCrema();
    tituloLinea([['La', false], ['regla', true], ['de oro', false]], 230, 100, M.tinta);
    [[0.6, 'Poco tiempo', 'Molienda fina', 5, 480], [3.6, 'Mucho tiempo', 'Molienda gruesa', 24, 800]].forEach(([ang, a, b2, tm, y]) => {
      tarjeta(540, y, 940, 260); reloj(210, y - 12, 72, ang); txt(a, 210, y + 100, 30, M.cafe, 800);
      poli([[360, y - 26], [430, y - 26], [430, y - 50], [480, y], [430, y + 50], [430, y + 26], [360, y + 26]], M.dorado);
      elip(740, y + 40, 220, 46, '#efe3c8'); montonMolido(740, y + 40, tm, tm > 10 ? 16 : 60, 160); txt(b2, 740, y + 112, 30, M.cafe, 800);
    });
    tarjeta(540, 1110, 940, 190, M.verde);
    parrafo('Entre más tiempo esté el agua en contacto con el café, más gruesa debe ser la molienda.', 540, 1070, 840, 38, M.crema, 700);
  },
  t => laminaMolienda('GRUESA', 'como sal marina', [['Prensa francesa', 330], ['Café frío', 770]], 24, 22, () => { prensa(330, 1110, 0.62); vasoFrio(770, 1110, 0.75); }),
  t => laminaMolienda('MEDIA', 'como arena', [['Goteo', 330], ['Filtro', 770]], 13, 60, () => { goteo(330, 1110, 0.6, 1); v60(770, 960, 1, 0.62); }),
  t => laminaMolienda('FINA', 'como sal de mesa', [['Espresso', 330], ['Greca', 770]], 7, 160, () => { taza(330, 1040, 0.6, '#2a170c', 1, 1); greca(770, 1110, 0.68); }),
  t => laminaMolienda('EXTRAFINA', 'casi como harina', [['Café turco', 540]], 4, 320, () => { ibrik(500, 1110, 0.8, 1); }),
  t => {
    fondoCrema();
    tituloLinea([['¿Algo', false], ['falla?', true]], 230, 100, M.tinta);
    txt('Tu taza te lo dice', 540, 350, 46, M.cafe, 700);
    [['amargo', 'Sabe amargo', 'Muele un poco más grueso', 600], ['agua', 'Sabe aguado o ácido', 'Muele un poco más fino', 930]].forEach(([c, a, b2, y]) => {
      tarjeta(540, y, 940, 270); cara(210, y, c, 1); txt(a, 330, y - 40, 46, M.tinta, 900, 'Mont', 'left'); txt('→ ' + b2, 330, y + 34, 38, M.verde, 800, 'Mont', 'left');
    });
    parrafo('Cambia de a poco y vuelve a probar.', 540, 1180, 800, 38, M.cafe, 600);
  },
  t => {
    degradado('#1c2818', M.profundo);
    for (let i = 0; i < 50; i++) circ(hash(i) * W, hash(i + 50) * 500, 2 + hash(i + 9) * 2, 'rgba(245,235,213,0.4)');
    if (logo.complete) { circ(540, 250, 150, M.crema); X.drawImage(logo, 400, 110, 280, 280); }
    tituloLinea([['Guarda', true], ['esta guía', false]], 500, 84);
    parrafo('Y si quieres la guía completa de preparación,', 540, 620, 900, 42, M.crema, 600);
    pildora('Comenta la palabra', 540, 770, M.dorado, 44, 1);
    txt(palCTA(), 546, 920, tamCTA2(), 'rgba(0,0,0,0.35)', 900); txt(palCTA(), 540, 910, tamCTA2(), M.dorado, 900);
    txt('Encendemos tu día sorbo a sorbo', 540, 1050, 58, M.crema, 400, 'Allura');
    BOLSAS.forEach(([c, nm], i) => bolsa(195 + i * 230, 1320, c, 0.72, nm));
  }
];
