// Uso: node render.js [fotos]  -> cuadros con alfa del overlay + reel final (base real + overlay + audio.wav)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const DIR = __dirname, FFMPEG = process.env.FFMPEG || 'ffmpeg', NOMBRE = 'Entremontanas-Real01-del-arbol-a-tu-taza.mp4';
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await pg.goto('file://' + path.join(DIR, 'overlay.html')); await pg.evaluate(() => window.listo());
  const tj = JSON.parse(fs.readFileSync(path.join(DIR, 'tiempos.json'), 'utf8'));
  await pg.evaluate(([a, d]) => window.setTiempos(a, d), [tj.frases, tj.total]);
  const cnv = await pg.$('canvas'), out = path.join(DIR, 'cuadros'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
  const N = Math.round(tj.total * 30);
  for (let n = 0; n < N; n++) { await pg.evaluate(t => window.renderAt(t), n / 30); await cnv.screenshot({ path: path.join(out, `f${String(n).padStart(5, '0')}.png`), omitBackground: true }); }
  await b.close();
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', path.join(DIR, 'clips/base.mp4'), '-framerate', '30', '-i', path.join(out, 'f%05d.png'), '-i', path.join(DIR, 'audio.wav'),
    '-filter_complex', '[0:v][1:v]overlay=0:0:format=auto,format=yuv420p[v]', '-map', '[v]', '-map', '2:a', '-c:v', 'libx264', '-crf', '18', '-preset', 'slow', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', path.join(DIR, NOMBRE)]);
  fs.rmSync(out, { recursive: true, force: true }); console.log('listo', NOMBRE, N, 'cuadros');
})();
