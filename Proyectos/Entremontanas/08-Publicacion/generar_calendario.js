// Word del calendario de publicación (en orden) con el copy de cada pieza. Uso: node generar_calendario.js <salida.docx>
const fs = require('fs');
const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, PageBreak, Footer, PageNumber, BorderStyle, ShadingType } = require('docx');
const O = JSON.parse(fs.readFileSync(__dirname + '/orden.json', 'utf8'));
const F = 'Arial', VERDE = '354A27', DORADO = 'B99A42', CAFE = '553C2D', ROJO = '722F2B', GRIS = '7A7A7A';
const DIA = { Lun: 'Lunes', Mar: 'Martes', Mie: 'Miércoles', Jue: 'Jueves', Vie: 'Viernes', Sab: 'Sábado', Dom: 'Domingo' };
const P = [];
P.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun('Entremontañas · Calendario de publicación')] }));
P.push(new Paragraph({ children: [new TextRun({ text: 'Orden del Director CMO, con el copy de cada pieza', size: 28, color: CAFE, bold: true })], spacing: { after: 120 } }));
P.push(new Paragraph({ children: [new TextRun({ text: 'Encendemos tu día sorbo a sorbo', italics: true, color: DORADO, size: 24 })], spacing: { after: 240 } }));
[['Semanas 1 a 4: ', 'mes 1', '. Semanas 5 a 12: material de reserva para el mes 2.'],
 ['Horario de prueba: ', '12:00–13:00 o 19:00–21:00', '. Cada reel también va a TikTok, Facebook Reels y YouTube Shorts.'],
 ['Cada pieza pide la palabra de su guía: ', 'FRIO, PREPARACION, CATA u ORIGEN (tienda)', '. El bot debe aceptarlas con y sin tilde.'],
 ['Los archivos están en la carpeta ', '08-Publicacion', ', una carpeta por semana y con el día en el nombre.']]
  .forEach(ps => P.push(new Paragraph({ numbering: { reference: 'v', level: 0 }, children: ps.map((t, i) => new TextRun({ text: t, bold: i % 2 === 1 })), spacing: { after: 80 } })));
const listas = O.filter(x => x.tipo !== 'Pendiente').length;
P.push(new Paragraph({ spacing: { before: 200 }, children: [new TextRun({ text: `${listas} piezas listas · ${O.length - listas} pendientes por producir`, color: CAFE, size: 22, bold: true })] }));
let sem = '';
O.forEach(x => {
  if (x.semana !== sem) {
    sem = x.semana; P.push(new Paragraph({ children: [new PageBreak()] }));
    const n = +sem.split('-')[1];
    P.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(sem.replace('-', ' ') + (n > 4 ? ' · mes 2 (reserva)' : ''))] }));
  }
  const pend = x.tipo === 'Pendiente';
  P.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: `${DIA[x.dia]} · `, color: DORADO }), new TextRun(pend ? x.titulo : `${x.tipo} · ${x.titulo}`)] }));
  if (pend) { P.push(new Paragraph({ spacing: { after: 240 }, children: [new TextRun({ text: 'Pendiente por producir.', italics: true, color: ROJO })] })); return; }
  P.push(new Paragraph({ keepNext: true, spacing: { after: 120 }, children: [new TextRun({ text: 'Archivo: ', bold: true, size: 18, color: GRIS }), new TextRun({ text: x.archivo, size: 18, color: GRIS }), new TextRun({ text: '   ·   Palabra: ', bold: true, size: 18, color: GRIS }), new TextRun({ text: x.palabra || 'ORIGEN', bold: true, size: 18, color: ROJO })] }));
  x.texto.forEach(l => P.push(new Paragraph({ keepNext: true, spacing: { after: 40 }, children: [new TextRun({ text: l })] })));
  P.push(new Paragraph({ spacing: { before: 100, after: 260 }, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'D9C9A3', space: 10 } }, children: [new TextRun({ text: x.hashtags, color: ROJO })] }));
});
const doc = new Document({
  creator: 'Entremontañas', title: 'Entremontañas · Calendario de publicación',
  styles: { default: { document: { run: { font: F, size: 22 } } }, paragraphStyles: [
    { id: 'Title', name: 'Title', basedOn: 'Normal', run: { font: F, size: 44, bold: true, color: VERDE }, paragraph: { spacing: { after: 120 } } },
    { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', run: { font: F, size: 34, bold: true, color: VERDE }, paragraph: { spacing: { before: 120, after: 160 }, keepNext: true, outlineLevel: 0 } },
    { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', run: { font: F, size: 25, bold: true, color: CAFE }, paragraph: { spacing: { before: 240, after: 60 }, keepNext: true, outlineLevel: 1 } }] },
  numbering: { config: [{ reference: 'v', levels: [{ level: 0, format: require('docx').LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 300 } } } }] }] },
  sections: [{ properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1300, bottom: 1300, left: 1300, right: 1300 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Entremontañas · Calendario de publicación · Página ', size: 16, color: GRIS }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: GRIS })] })] }) },
    children: P }]
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(process.argv[2], b); console.log('ok'); });
