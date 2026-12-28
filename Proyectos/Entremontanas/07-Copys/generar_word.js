const fs = require('fs');
const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, PageBreak, Footer, PageNumber, BorderStyle, TableOfContents } = require('docx');
const D = JSON.parse(fs.readFileSync(__dirname + '/copys.json', 'utf8'));
const F = 'Arial', VERDE = '354A27', DORADO = 'B99A42', CAFE = '553C2D', ROJO = '722F2B';
const P = [];
P.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun('Entremontañas · Café de Origen')] }));
P.push(new Paragraph({ children: [new TextRun({ text: 'Copys para redes sociales: reels y carruseles', size: 30, color: CAFE, bold: true })], spacing: { after: 120 } }));
P.push(new Paragraph({ children: [new TextRun({ text: 'Encendemos tu día sorbo a sorbo', italics: true, color: DORADO, size: 24 })], spacing: { after: 240 } }));
P.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun('Cómo usar este documento')] }));
[['Cada pieza trae su ', 'texto para publicar', ' y sus ', 'hashtags', '. Copia y pega tal cual en Instagram, Facebook o TikTok.'],
 ['El nombre del archivo de cada video o carrusel aparece debajo del título para que encuentres la pieza correcta.'],
 ['Cada copy cierra con la palabra de su guía: ', 'FRIO, PREPARACION, CATA u ORIGEN (tienda)', '. El bot responde con el enlace de la guía; acepta las palabras con y sin tilde.']]
  .forEach(ps => P.push(new Paragraph({ numbering: { reference: 'vinetas', level: 0 }, children: ps.map((t, i) => new TextRun({ text: t, bold: i % 2 === 1 })), spacing: { after: 80 } })));
P.push(new Paragraph({ spacing: { before: 200 }, children: [new TextRun({ text: 'Contenido: 10 reels Mitos y Verdades · 9 reels Escuela de Café · 10 reels de tendencia · 2 reels de Navidad · 1 reel de Año Nuevo · 2 reels de recetas · 2 reels para cafeterías · 1 reel del Club · 1 resumen del mes · 2 videos reales de la finca · 15 carruseles', color: CAFE, size: 22, bold: true })] }));
const seccion = (titulo, sub, lista, pref) => {
  P.push(new Paragraph({ children: [new PageBreak()] }));
  P.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(titulo)] }));
  P.push(new Paragraph({ children: [new TextRun({ text: sub, color: CAFE, italics: true })], spacing: { after: 200 } }));
  lista.forEach((x, i) => {
    const n = String(x.num || i + 1).padStart(2, '0');
    P.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(`${pref} ${n} · ${x.titulo}`)] }));
    P.push(new Paragraph({ keepNext: true, spacing: { after: 120 }, children: [new TextRun({ text: 'Archivo: ', bold: true, size: 18, color: '7A7A7A' }), new TextRun({ text: x.archivo, size: 18, color: '7A7A7A' }), new TextRun({ text: '   ·   Palabra: ', bold: true, size: 18, color: '7A7A7A' }), new TextRun({ text: x.palabra || 'ORIGEN', bold: true, size: 18, color: '722F2B' })] }));
    P.push(new Paragraph({ keepNext: true, spacing: { after: 60 }, children: [new TextRun({ text: 'TEXTO PARA PUBLICAR', bold: true, size: 18, color: VERDE })] }));
    x.texto.forEach(l => P.push(new Paragraph({ keepNext: true, spacing: { after: 40 }, children: [new TextRun({ text: l })] })));
    P.push(new Paragraph({ keepNext: true, spacing: { before: 120, after: 60 }, children: [new TextRun({ text: 'HASHTAGS', bold: true, size: 18, color: VERDE })] }));
    P.push(new Paragraph({ spacing: { after: 280 }, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'D9C9A3', space: 10 } }, children: [new TextRun({ text: x.hashtags, color: ROJO })] }));
  });
};
seccion('Reels · Serie Mitos y Verdades', '10 videos verticales con la voz de Lina, en ilustración plana.', D.mitos, 'Mito');
seccion('Reels · Serie Escuela de Café', '9 videos sobre variedades, molienda e historia del café.', D.escuela, 'Escuela');
seccion('Reels · Tendencias', 'Recetas en casa que están en tendencia, con la campesina y la voz de Lina.', D.tendencias, 'Tendencia');
seccion('Videos reales · La finca', 'Tomas reales de la finca y el tueste, con la campesina como anfitriona.', D.reales, 'Real');
seccion('Reel · Resumen del mes', 'Cierre del mes 1: lo que aprendimos y gracias a la comunidad.', D.resumenes, 'Resumen');
seccion('Reels · Año Nuevo', 'Para el 31 de diciembre: buenos deseos para el 2027.', D.especiales, 'Especial');
seccion('Reels · Recetas', 'Recetas con café que piden la guía RECETAS.', D.recetas, 'Receta');
seccion('Reels · Cafeterías', 'Para dueños de cafetería y negocios: piden la guía CAFETERIA.', D.cafeteria, 'Cafeteria');
seccion('Reels · Club', 'Suscripción mensual: piden la guía CLUB. Publicar solo cuando el Club esté activo.', D.club, 'Club');
seccion('Reels · Especial Navidad', 'Piezas de temporada que piden la guía REGALO.', D.regalos, 'Regalo');
seccion('Carruseles', '9 carruseles de 1080x1350. Sube las láminas en orden.', D.carruseles, 'Carrusel');
const doc = new Document({
  creator: 'Entremontañas', title: 'Entremontañas · Copys para redes sociales',
  styles: {
    default: { document: { run: { font: F, size: 22 } } },
    paragraphStyles: [
      { id: 'Title', name: 'Title', basedOn: 'Normal', run: { font: F, size: 48, bold: true, color: VERDE }, paragraph: { spacing: { before: 0, after: 120 }, keepNext: true } },
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', run: { font: F, size: 36, bold: true, color: VERDE }, paragraph: { spacing: { before: 120, after: 120 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', run: { font: F, size: 26, bold: true, color: CAFE }, paragraph: { spacing: { before: 240, after: 60 }, keepNext: true, outlineLevel: 1 } }
    ]
  },
  numbering: { config: [{ reference: 'vinetas', levels: [{ level: 0, format: require('docx').LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 300 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1300, bottom: 1300, left: 1300, right: 1300 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Entremontañas · Copys para redes · Página ', size: 16, color: '7A7A7A' }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '7A7A7A' })] })] }) },
    children: P
  }]
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(process.argv[2], b); console.log('ok'); });
