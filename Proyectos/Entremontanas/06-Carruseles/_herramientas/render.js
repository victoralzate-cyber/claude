// Uso: node render.js <carpeta>  -> <carpeta>/slides/slide-XX.png + <carpeta>/hoja.jpg
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const D = path.resolve(process.argv[2]), FFMPEG = process.env.FFMPEG || 'ffmpeg';
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + path.join(D, 'carrusel.html')); await pg.evaluate(() => window.listo());
  const n = await pg.evaluate(() => window.n()); const cnv = await pg.$('canvas');
  const out = path.join(D, 'slides'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
  for (let i = 0; i < n; i++) { await pg.evaluate(i => window.slide(i), i); await cnv.screenshot({ path: path.join(out, `slide-${String(i + 1).padStart(2, '0')}.png`) }); }
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', path.join(out, 'slide-%02d.png'), '-vf', 'scale=360:-2,tile=' + Math.ceil(n / 2) + 'x2:padding=10:color=white', '-frames:v', '1', path.join(D, 'hoja.jpg')]);
  if (errs.length) console.log('ERRORES', errs); console.log('listo', n, 'láminas');
  await b.close();
})();
