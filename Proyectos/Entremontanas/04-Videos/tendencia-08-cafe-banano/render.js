// Uso: node render.js fotos            -> storyboard/escena-XX.png (un cuadro por escena) + storyboard/hoja.jpg
//      node render.js video [ini fin]   -> cuadros/ + video.mp4 (con voz.mp3 y tiempos.json si existen)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const DIR = __dirname, FFMPEG = process.env.FFMPEG || 'ffmpeg';
(async () => {
  const modo = process.argv[2] || 'fotos';
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await pg.goto('file://' + path.join(DIR, 'video.html'));
  await pg.evaluate(() => window.listo());
  if (fs.existsSync(path.join(DIR, 'tiempos.json'))) {
    const tj = JSON.parse(fs.readFileSync(path.join(DIR, 'tiempos.json'), 'utf8'));
    await pg.evaluate(([a, d]) => window.setTiempos(a, d), [tj.frases, tj.total]);
  }
  const info = await pg.evaluate(() => window.info());
  const cnv = await pg.$('canvas');
  if (modo === 'fotos') {
    const out = path.join(DIR, 'storyboard'); fs.mkdirSync(out, { recursive: true });
    const fr = Number(process.argv[3] || 0.8);
    for (let i = 0; i < info.escenas.length; i++) {
      const e = info.escenas[i], t = e.a + (e.b - e.a) * fr;
      await pg.evaluate(t => window.renderAt(t), t);
      await cnv.screenshot({ path: path.join(out, `escena-${String(i + 1).padStart(2, '0')}.png`) });
    }
    execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', path.join(out, 'escena-%02d.png'), '-vf', 'scale=270:-2,tile=' + Math.ceil(info.escenas.length / 2) + 'x2:padding=8:color=white', '-frames:v', '1', path.join(out, 'hoja.jpg')]);
    console.log('listo', out, info.DUR.toFixed(1) + 's');
  } else {
    const fps = 30, ini = Number(process.argv[3] || 0), fin = Number(process.argv[4] || info.DUR);
    const out = path.join(DIR, 'cuadros'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
    let n = 0;
    for (let t = ini; t < fin; t += 1 / fps) {
      await pg.evaluate(t => window.renderAt(t), t);
      await cnv.screenshot({ path: path.join(out, `f${String(n++).padStart(5, '0')}.png`) });
    }
    const voz = path.join(DIR, 'audio.wav');
    const args = ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(out, 'f%05d.png')];
    if (fs.existsSync(voz)) args.push('-ss', String(ini), '-t', String(fin - ini), '-i', voz, '-c:a', 'aac', '-b:a', '192k', '-shortest');
    const nombre = process.argv[5] || 'video.mp4';
    args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', path.join(DIR, nombre));
    execFileSync(FFMPEG, args);
    fs.rmSync(out, { recursive: true, force: true });
    console.log('video', nombre, n, 'cuadros');
  }
  await b.close();
})();
