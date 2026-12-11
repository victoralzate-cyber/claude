// Entremontañas · Mito #5: "El café más oscuro es el más fuerte". Tostadora artesanal de pueblo al aire libre, frente a las montañas.
(function () {
  let tl, bl, C, nina, tost, mesa, granos, taza, filtro, molido, cuchara, balanza, viga, costales;
  const fx = {};
  const mais = (p, d) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
  const quando = (palabra, B, frac) => { const t = K.quando(palabra, B.inicio); return t != null && t < B.ate ? t : B.inicio + frac * B.dur; };
  const semLegenda = (p, teto = 1040) => { const [x, y] = K.tela(p); return { tela: [x, Math.min(y, teto)] }; };
  let BASE, LADO, MESA, JUNTO_MESA, BAL, JUNTO_BAL, FUEGO, CHIMENEA, BANDEJA, TAZA_TOP;

  const COLORES = [0x8fa86a, 0xc58a4a, 0x7a4a2a, 0x1a120d];
  const cTmp = new THREE.Color(), cA = new THREE.Color(), cB = new THREE.Color();
  // k: 0 verde · 1 canela · 2 marrón · 3 negro brillante
  function tueste(k) {
    k = Math.max(0, Math.min(3, k));
    const i = Math.min(2, Math.floor(k)), f = k - i;
    cA.setHex(COLORES[i]); cB.setHex(COLORES[i + 1]);
    cTmp.copy(cA).lerp(cB, f);
    granos.traverse((o) => {
      if (o.isMesh && o.material) {
        o.material.color.copy(cTmp);
        if ('roughness' in o.material) o.material.roughness = k > 2.5 ? 0.25 : 0.8;
      }
    });
  }

  function montar(timeline) {
    tl = timeline;
    bl = K.blocos(tl);
    C = K.cenario('natureza');
    BASE = C.centro;
    LADO = mais(C.personagem, [0.2, 0, 0.2]);
    MESA = [-1.6, 0, 0.9];
    JUNTO_MESA = mais(MESA, [0.85, 0, 0.55]);
    BAL = [3.3, 0, -0.1];
    JUNTO_BAL = mais(BAL, [-0.8, 0, 0.7]);
    FUEGO = mais(BASE, [0, 0.12, 0.5]);
    CHIMENEA = mais(BASE, [-0.55, 1.85, -0.3]);

    // La tostadora: fogón de ladrillo, tambor de hierro, manivela y chimenea
    tost = new THREE.Group();
    tost.position.set(...BASE);
    K.scene.add(tost);
    K.lugar(tost);
    K.nomear('tostadora', tost);
    K.pecas({
      fogon: { forma: 'caixa', tam: [1.4, 0.7, 0.9], cor: '#9a4a2c', pos: [0, 0.35, 0] },
      boca: { forma: 'caixa', tam: [0.5, 0.3, 0.02], cor: '#2a1a12', pos: [0, 0.22, 0.46] },
      tambor: { forma: 'cilindro', tam: [0.4, 1.3], cor: '#3a3d42', metal: true, giro: [0, 0, 90], pos: [0, 1.12, 0] },
      aro1: { forma: 'cilindro', tam: [0.42, 0.06], cor: '#c8882a', metal: true, giro: [0, 0, 90], pos: [-0.4, 1.12, 0] },
      aro2: { forma: 'cilindro', tam: [0.42, 0.06], cor: '#c8882a', metal: true, giro: [0, 0, 90], pos: [0.4, 1.12, 0] },
      tapa: { forma: 'cilindro', tam: [0.42, 0.06], cor: '#55585e', metal: true, giro: [0, 0, 90], pos: [0.68, 1.12, 0] },
      manivela: { forma: 'cano', pontos: [[0.7, 1.12, 0], [0.88, 1.12, 0], [0.88, 1.4, 0], [1.0, 1.4, 0]], tam: [0.035], cor: '#2b2f36' },
      chimenea: { forma: 'cilindro', tam: [0.09, 1.1], cor: '#2b2f36', metal: true, pos: [-0.55, 1.25, -0.3] },
      lena1: { forma: 'cilindro', tam: [0.06, 0.7], cor: '#6b4a2e', giro: [0, 20, 90], pos: [0.1, 0.06, 0.75] },
      lena2: { forma: 'cilindro', tam: [0.06, 0.7], cor: '#5b3d24', giro: [0, -25, 90], pos: [-0.1, 0.06, 0.8] }
    }, tost);

    // La mesa con la bandeja de granos y la taza
    mesa = new THREE.Group();
    mesa.position.set(...MESA);
    K.scene.add(mesa);
    K.lugar(mesa);
    K.nomear('mesa', mesa);
    K.pecas({
      tablero: { forma: 'caixa', tam: [1.0, 0.08, 0.65], cor: '#8a5a34', pos: [0, 0.72, 0] },
      pata1: { forma: 'caixa', tam: [0.07, 0.68, 0.07], cor: '#6b4428', pos: [-0.44, 0.34, -0.27] },
      pata2: { forma: 'caixa', tam: [0.07, 0.68, 0.07], cor: '#6b4428', pos: [0.44, 0.34, -0.27] },
      pata3: { forma: 'caixa', tam: [0.07, 0.68, 0.07], cor: '#6b4428', pos: [-0.44, 0.34, 0.27] },
      pata4: { forma: 'caixa', tam: [0.07, 0.68, 0.07], cor: '#6b4428', pos: [0.44, 0.34, 0.27] },
      bandeja: { forma: 'cilindro', tam: [0.3, 0.32, 0.05], cor: '#5b3a22', pos: [-0.18, 0.785, 0] }
    }, mesa);
    BANDEJA = mais(MESA, [-0.18, 0.85, 0]);

    granos = new THREE.Group();
    granos.position.set(-0.18, 0.81, 0);
    mesa.add(granos);
    K.lugar(granos);
    K.nomear('granos', granos);
    const g = {};
    for (let i = 0; i < 46; i++) {
      const a = i * 2.399, r = 0.26 * Math.sqrt((i + 0.5) / 46);
      const h = 0.1 * (1 - r / 0.27);
      g['g' + i] = { forma: 'esfera', tam: [0.042], cor: '#8fa86a', pos: [Math.cos(a) * r, 0.03 + h * (0.5 + 0.5 * Math.sin(i * 7.1)), Math.sin(a) * r] };
    }
    K.pecas(g, granos);
    granos.children.forEach((c, i) => { c.scale.set(1, 0.75, 1.25); c.rotation.y = i; });

    taza = new THREE.Group();
    taza.position.set(0.28, 0.76, 0.05);
    taza.scale.setScalar(1.6);
    mesa.add(taza);
    K.lugar(taza);
    K.nomear('taza', taza);
    K.pecas({
      cuerpo: { forma: 'cilindro', tam: [0.1, 0.08, 0.16], cor: '#f4efe6', pos: [0, 0.08, 0] },
      cafe: { forma: 'cilindro', tam: [0.092, 0.01], cor: '#140c08', pos: [0, 0.158, 0] },
      asa: { forma: 'anel', tam: [0.045, 0.014], cor: '#f4efe6', giro: [90, 0, 0], pos: [0.105, 0.085, 0] },
      plato: { forma: 'cilindro', tam: [0.15, 0.015], cor: '#e9e0d2', pos: [0, 0.008, 0] }
    }, taza);
    TAZA_TOP = mais(MESA, [0.28, 0.76 + 0.26, 0.05]);

    // El filtro encima de la taza (frase de la cuchara) y el café molido que va subiendo
    filtro = new THREE.Group();
    filtro.position.set(0, 0.2, 0);
    taza.add(filtro);
    K.lugar(filtro);
    K.nomear('filtro', filtro);
    K.pecas({ cono: { forma: 'funil', tam: [0.12, 0.05, 0.12], cor: '#c8882a', pos: [0, 0.06, 0] } }, filtro);
    molido = K.peca({ forma: 'cilindro', tam: [0.1, 0.05, 0.02], cor: '#4a2c18', pos: [0, 0.03, 0] }, filtro);
    cuchara = new THREE.Group();
    mesa.add(cuchara);
    K.pecas({
      mango: { forma: 'cilindro', tam: [0.012, 0.22], cor: '#b8bcc4', metal: true, giro: [0, 0, 70], pos: [0.11, 0.04, 0] },
      cuenco: { forma: 'esfera', tam: [0.04], cor: '#b8bcc4', metal: true, pos: [0, 0, 0] },
      carga: { forma: 'esfera', tam: [0.034], cor: '#4a2c18', pos: [0, 0.015, 0] }
    }, cuchara);
    K.nomear('cuchara', cuchara);

    // La balanza con dos tacitas (tueste oscuro y tueste medio)
    balanza = new THREE.Group();
    balanza.position.set(...BAL);
    K.scene.add(balanza);
    K.lugar(balanza);
    K.nomear('balanza', balanza);
    K.pecas({
      base: { forma: 'caixa', tam: [0.7, 0.1, 0.35], cor: '#6b4428', pos: [0, 0.05, 0] },
      poste: { forma: 'cilindro', tam: [0.05, 1.0], cor: '#c8882a', metal: true, pos: [0, 0.55, 0] }
    }, balanza);
    viga = new THREE.Group();
    viga.position.set(0, 1.06, 0);
    balanza.add(viga);
    K.pecas({
      barra: { forma: 'caixa', tam: [1.4, 0.05, 0.06], cor: '#c8882a', metal: true, pos: [0, 0, 0] },
      platoI: { forma: 'cilindro', tam: [0.26, 0.03], cor: '#d9d2c5', metal: true, pos: [-0.65, -0.05, 0] },
      platoD: { forma: 'cilindro', tam: [0.26, 0.03], cor: '#d9d2c5', metal: true, pos: [0.65, -0.05, 0] },
      tazaI: { forma: 'cilindro', tam: [0.13, 0.1, 0.2], cor: '#f4efe6', pos: [-0.65, 0.07, 0] },
      cafeI: { forma: 'cilindro', tam: [0.12, 0.01], cor: '#140c08', pos: [-0.65, 0.17, 0] },
      tazaD: { forma: 'cilindro', tam: [0.13, 0.1, 0.2], cor: '#f4efe6', pos: [0.65, 0.07, 0] },
      cafeD: { forma: 'cilindro', tam: [0.12, 0.01], cor: '#6b3f22', pos: [0.65, 0.17, 0] }
    }, viga);

    // Los costales de la marca (entran en la frase de la paciencia)
    costales = new THREE.Group();
    costales.position.set(1.2, 0, -0.35);
    K.scene.add(costales);
    K.lugar(costales);
    K.nomear('costales', costales);
    K.pecas({
      saco1: { forma: 'cilindro', tam: [0.3, 0.34, 0.8], cor: '#d9c6a0', pos: [-0.3, 0.4, 0] },
      saco2: { forma: 'cilindro', tam: [0.28, 0.32, 0.72], cor: '#cdb88f', pos: [0.32, 0.36, 0.1] },
      marca: { forma: 'placa', texto: 'ENTREMONTAÑAS', tam: [1.2, 0.26], pos: [0, 0.6, 0.42] }
    }, costales);

    K.entraNo('tostadora', granos, 'cai', { palavra: 'verde' });
    K.entraNo('cafeina', balanza, 'surge', { palavra: 'ojo' });
    K.entraNo('paciencia', costales, 'cai', { palavra: 'Entremontañas' });

    nina = K.boneco({ tipo: 'menina' });

    fx.fogo = K.fogo(14, 9);
    fx.humo = K.fumaca(15, 0x4a4a4a, 18);
    fx.humoNegro = K.fumaca(21, 0x5a5550, 22);
    fx.vapor = K.fumaca(16, 0xffffff, 12);
    fx.vaporGr = K.fumaca(17, 0xf2ece4, 14);
    fx.polvo = K.poeira(3, 0x4a2c18, 18);
    fx.certo = K.marca('certo');
    fx.errado = K.marca('errado');
    fx.origen = K.rotulo('ORIGEN');
    fx.escribe = K.etiqueta('Escribe la palabra', 'laranja');
    const e = (t, c) => K.etiqueta(t, c);
    fx.et = {
      mito: e('¡MITO!', 'vermelho'),
      verde: e('Grano verde', 'azul'),
      canela: e('Canela', 'laranja'), marron: e('Marrón', 'laranja'),
      pasaste: e('¡Te pasaste!', 'vermelho'),
      quemado: e('Grano quemado', 'vermelho'),
      amargo: e('Sabe amargo', 'vermelho'),
      oscuro: e('Oscuro', 'azul'), medio: e('Medio', 'azul'),
      fuerza: e('Más café = más fuerte', 'verde'),
      paciencia: e('Tostado con paciencia', 'verde')
    };
  }

  const P = {
    gancho(B, tc) {
      // La taza negra humeando en la mesa; ella la señala dudando y en "Mito" se cruza de brazos: sello rojo
      tueste(3);
      fx.vapor.em(TAZA_TOP, tc, { altura: 0.8, escala: 0.35, forca: 0.6 });
      fx.fogo.em(FUEGO, tc, 0.45, 0.8);
      const tM = quando('Mito', B, 0.85);
      nina.colocar(JUNTO_MESA, TAZA_TOP);
      if (tc > tM) nina.reagir('bravo', tc - tM); else { nina.reagir('duvida', B.t); nina.apontar(0.3); }
      K.filmar([taza, nina], 'mergulho', B.p, { plano: 'medio', lado: -15, espacoCima: 0.3 });
      fx.et.mito.em(semLegenda(mais(TAZA_TOP, [0, 0.35, 0]), 900), tc - tM);
      const [ex, ey] = K.tela(mais(TAZA_TOP, [0, 0.35, 0]));
      fx.errado.em({ tela: [ex, Math.min(ey, 900) - 150] }, tc - tM - 0.1);
    },

    tostadora(B, tc) {
      // Ella llega caminando hasta la tostadora (fuego encendido); en "verde" caen los granos verdes en la bandeja
      tueste(0);
      fx.fogo.em(FUEGO, tc, 0.5, 1);
      fx.humo.em(CHIMENEA, tc, { altura: 1.5, escala: 0.4, forca: 0.3 });
      const tV = quando('verde', B, 0.75);
      nina.irPara(C.entrada, LADO, K.faixa(B.p, 0, 0.45), tc, { olhar: BASE });
      if (B.p > 0.45) nina.reagir('mostrando', tc - (B.inicio + 0.45 * B.dur));
      K.som('madeira', B.inicio + 0.2, 0.4);
      K.filmar([tost, mesa, nina], 'passando', B.p, { plano: 'medio', lado: 'direita', altura: 'olho' });
      fx.et.verde.em(semLegenda(mais(BANDEJA, [0, 0.45, 0])), tc - tV);
    },

    canela(B, tc) {
      // Primer plano de los granos: de verde a canela ("canela") y a marrón ("marrón"), con vapor
      const tC = quando('canela', B, 0.4), tM = quando('marrón', B, 0.8);
      const k = tc < tC ? 0.3 : tc < tM ? 0.3 + 0.7 * K.clamp((tc - tC) / 0.5) : 1 + K.clamp((tc - tM) / 0.6);
      tueste(k);
      fx.vapor.em(BANDEJA, tc, { altura: 0.7, escala: 0.3, forca: 0.5 });
      nina.colocar(JUNTO_MESA, BANDEJA);
      if (tc > tM) nina.reagir('surpreso', tc - tM); else nina.reagir('pensando', B.t);
      K.som('estalo', tC, 0.6);
      K.som('estalo', tM, 0.6);
      K.filmar(granos, 'chegando', B.p, { plano: 'detalhe', lado: 'frente', altura: 'alto', fora: mesa });
      fx.et.canela.em(semLegenda(mais(BANDEJA, [-0.2, 0.2, 0.1]), 820), tc - tC);
      fx.et.marron.em(semLegenda(mais(BANDEJA, [0.2, 0.2, 0.1]), 960), tc - tM);
    },

    negro(B, tc) {
      // Se pasa: los granos se vuelven negros y brillantes y sale humo gris; ella se asusta
      const tN = quando('negro', B, 0.55);
      tueste(2 + K.clamp((tc - tN + 0.2) / 0.5));
      if (tc > tN) fx.humo.em(BANDEJA, tc, { altura: 1.4, escala: 0.5, forca: 0.7 * K.clamp((tc - tN) / 0.5) });
      fx.fogo.em(FUEGO, tc, 0.7, 1);
      nina.colocar(JUNTO_MESA, BANDEJA);
      if (tc > tN) nina.reagir('susto', tc - tN); else nina.reagir('duvida', B.t);
      K.som('fogo', tN, 0.5);
      K.filmar([granos, nina], 'subindo', B.p, { plano: 'medio', lado: 'esquerda', altura: 'olho' });
      fx.et.pasaste.em(semLegenda(mais(BANDEJA, [0, 0.5, 0])), tc - tN);
    },

    quemado(B, tc) {
      // Granos negros humeando; ella abanica el humo con cara de asco; etiqueta roja y ✗ (congela en blanco y negro)
      tueste(3);
      fx.humo.em(BANDEJA, tc, { altura: 1.6, escala: 0.55, forca: 0.8 });
      const tQ = quando('quemado', B, 0.7);
      nina.colocar(JUNTO_MESA, mais(JUNTO_MESA, [-0.4, 0, 2]));
      if (tc > tQ) { nina.reagir('empurrando', tc - tQ); nina.humor('nojo'); } else nina.reagir('bravo', B.t);
      K.filmar([granos, nina], 'chegando', B.p, { plano: 'medio', lado: 20, altura: 'olho' });
      fx.et.quemado.em(semLegenda(mais(BANDEJA, [0.1, 0.55, 0])), tc - tQ);
      const [ex, ey] = K.tela(mais(BANDEJA, [0.1, 0.55, 0]));
      fx.errado.em({ tela: [ex, Math.min(ey, 1040) - 150] }, tc - tQ - 0.2);
    },

    montana(B, tc) {
      // Humo negro sale de la chimenea y sube tapando el cielo de las montañas; ella se pone triste
      fx.fogo.em(FUEGO, tc, 0.7, 1);
      const tT = quando('tapa', B, 0.55);
      fx.humoNegro.em(CHIMENEA, tc, { altura: 2 + 6 * K.clamp((tc - B.inicio) / B.dur), escala: 0.6 + 0.8 * K.clamp((tc - tT) / 1.2), forca: 0.8, ritmo: 1.6 });
      nina.colocar(LADO, mais(LADO, [-0.5, 0, 3]));
      if (tc > tT) nina.reagir('triste', tc - tT); else nina.reagir('cansado', B.t);
      K.som('vapor', tT, 0.4);
      K.filmar([tost, nina, mais(BASE, [0, 4, -2])], 'revelando', B.p, { plano: 'aberto', lado: 25, altura: 'baixo' });
      fx.et.amargo.em(semLegenda(mais(CHIMENEA, [0.6, 0.8, 0]), 700), tc - tT);
    },

    cafeina(B, tc) {
      // Ella camina a la balanza: aparecen las dos tacitas, la barra se mece y queda pareja en "cafeína"
      const tC = quando('cafeína', B, 0.7);
      const osc = tc < tC ? 0.25 * Math.sin((tc - B.inicio) * 6) : 0.25 * Math.exp(-(tc - tC) * 4) * Math.cos((tc - tC) * 10);
      viga.rotation.z = osc;
      nina.irPara(LADO, JUNTO_BAL, K.faixa(B.p, 0, 0.4), tc, { olhar: BAL });
      if (B.p > 0.4) { nina.reagir('mostrando', tc - (B.inicio + 0.4 * B.dur)); nina.apontar(0.6); }
      K.som('ding', tC, 0.6);
      K.filmar([balanza, nina], 'girando', B.p, { plano: 'medio', altura: 'alto', angulo: 30 });
      const pI = mais(BAL, [-0.65, 1.55, 0]), pD = mais(BAL, [0.65, 1.55, 0]);
      fx.et.oscuro.em(semLegenda(pI, 900), tc - B.inicio - 0.3);
      fx.et.medio.em(semLegenda(pD, 900), tc - B.inicio - 0.5);
    },

    cuchara(B, tc) {
      // La cuchara lleva café molido de la bandeja al filtro tres veces; el molido sube. Etiqueta verde en "color"
      tueste(1.6);
      const tCo = quando('color', B, 0.8);
      const ciclo = 0.9, n = Math.floor((tc - B.inicio) / ciclo), f = ((tc - B.inicio) % ciclo) / ciclo;
      const de = [-0.18, 0.9, 0], a = [0.28, 0.76 + 0.2 * 1.6 + 0.2, 0.05];
      const x = K.suave(K.clamp(f / 0.6));
      cuchara.position.set(de[0] + (a[0] - de[0]) * x, de[1] + (a[1] - de[1]) * x + Math.sin(x * Math.PI) * 0.25, de[2] + (a[2] - de[2]) * x);
      cuchara.visible = true;
      const llenos = Math.min(3, n + (f > 0.6 ? 1 : 0));
      molido.scale.set(1, 1 + llenos * 1.4, 1);
      molido.position.y = 0.03 + llenos * 0.012;
      if (f > 0.6 && f < 0.75) K.som('pingo', B.inicio + n * ciclo + 0.6 * ciclo, 0.4);
      fx.polvo.em(TAZA_TOP, (f - 0.6) * ciclo, 0.05);
      nina.colocar(mais(MESA, [1.5, 0, -0.3]), TAZA_TOP);
      if (tc > tCo) nina.reagir('ideia', tc - tCo); else nina.reagir('segurando', B.t);
      K.filmar(filtro, 'chegando', B.p, { plano: 'perto', lado: 'direita', altura: 'alto', fora: taza });
      fx.et.fuerza.em(semLegenda(mais(TAZA_TOP, [0, 0.45, 0]), 860), tc - tCo);
    },

    paciencia(B, tc) {
      // Después del ⏪: el grano vuelve a canela-marrón, fuego suave, caen los costales con la marca; ella celebra en "todo"
      tueste(1.5);
      fx.fogo.em(FUEGO, tc, 0.4, 0.7);
      fx.vapor.em(CHIMENEA, tc, { altura: 1.2, escala: 0.35, forca: 0.4 });
      const tT = quando('todo', B, 0.85), tP = quando('paciencia', B, 0.45);
      nina.colocar(LADO, mais(LADO, [-0.6, 0, 3]));
      if (B.q > 0.7 || tc > tT) nina.reagir('vitoria', Math.max(0, tc - tT)); else nina.reagir('surpreso', B.tq);
      K.filmar([tost, costales, nina], 'subindo', B.q, { plano: 'medio', lado: 'frente', altura: 'olho' });
      fx.et.paciencia.em(semLegenda(mais(BASE, [0, 2.0, 0]), 820), tc - tP);
      const [ex, ey] = K.tela(mais(BASE, [0, 2.0, 0]));
      fx.certo.em({ tela: [ex, Math.min(ey, 820) - 150] }, tc - tP - 0.3);
    },

    origen(B, tc) {
      // Cierre: ORIGEN gigante arriba; ella llama con la mano y señala la palabra
      tueste(1.5);
      fx.fogo.em(FUEGO, tc, 0.4, 0.7);
      const tO = quando('ORIGEN', B, 0.6);
      nina.colocar(LADO, 0.2);
      if (tc > tO) { nina.humor('feliz'); nina.apontar(1); } else nina.reagir('chamando', B.t);
      K.som('ding', tO, 0.7);
      K.filmar([tost, costales, nina], 'chegando', B.p, { plano: 'medio', espacoCima: 0.4 });
      fx.escribe.em({ tela: [540, 330] }, tc - tO + 0.2);
      fx.origen.em({ tela: [540, 450] }, tc - tO);
    },

    cartao(B, tc) {
      tueste(1.5);
      nina.colocar(LADO, 0.2);
      nina.acenar(tc);
      nina.humor('feliz');
      K.som('final', B.inicio, 0.7);
      K.filmar([tost, costales, nina], 'parado', 1, { plano: 'aberto', espacoCima: 0.45 });
      fx.escribe.em({ tela: [540, 330] }, 9);
      fx.origen.em({ tela: [540, 450] }, 9);
    },

    capa(B, tc) {
      tueste(3);
      fx.humo.em(BANDEJA, 1.5, { altura: 1.2, escala: 0.4, forca: 0.6 });
      nina.colocar(mais(MESA, [1.1, 0, 0.9]), mais(MESA, [0.6, 0, 6]));
      nina.reagir('susto', 0.5);
      nina.apontar(0.3);
      K.filmar([granos, taza, nina], 'parado', 0, { plano: 'medio', lado: -10, espacoCima: 0.3 });
    }
  };

  function cena(tc, t, plano) {
    const B = plano ? { plano, p: 0.5, t: 1, dur: 2, inicio: 0, ate: 2, q: 0.5, tq: 1, bloco: { reb: 0 } } : K.blocoEm(bl, tc);
    nina.g.visible = false;
    cuchara.visible = false;
    filtro.visible = B.plano === 'cuchara';
    viga.rotation.z = 0;
    molido.scale.set(1, 1, 1);
    if (!P[B.plano]) throw new Error(`Falta el plano "${B.plano}" en cena.js`);
    P[B.plano](B, tc);
  }

  window.CENA = { montar, cena, capa: () => cena(0, 0, 'capa') };
})();
