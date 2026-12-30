// Carátula del reel (1080x1920, título dentro de la zona 3:4 que muestra la cuadrícula de Instagram).
// Uso: node _herramientas/caratula.js <carpeta>   · lee <carpeta>/caratula.json { escena, l1, l2, sub, cam:[z,x,y] }
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch();
  for (const d of process.argv.slice(2)) {
    const D = path.resolve(d), cfg = JSON.parse(fs.readFileSync(path.join(D, 'caratula.json'))), tj = JSON.parse(fs.readFileSync(path.join(D, 'tiempos.json')));
    const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    await pg.goto('file://' + path.join(D, 'video.html')); await pg.evaluate(() => window.listo());
    await pg.evaluate(([a, t]) => window.setTiempos(a, t), [tj.frases, tj.total]);
    await pg.evaluate(cfg => {
      const f = GUION.find(g => g.id === cfg.escena), t = f.b - 0.05;
      if (cfg.cam) camara = function () { const [z, x, y] = cfg.cam; CAMZ = z; X.save(); X.translate(540, 960); X.scale(z, z); X.translate(-x, -y); };
      X.setTransform(1, 0, 0, 1, 0, 0); X.clearRect(0, 0, W, H); ESC[f.id](f, t, 1); X.setTransform(1, 0, 0, 1, 0, 0); grano(160);
      let g = X.createLinearGradient(0, 240, 0, 1100); g.addColorStop(0, 'rgba(30,20,12,0.78)'); g.addColorStop(0.75, 'rgba(30,20,12,0.35)'); g.addColorStop(1, 'rgba(30,20,12,0)'); X.fillStyle = g; X.fillRect(0, 0, W, 1100);
      const tam = (s, max, w) => { let n = max; X.font = `900 ${n}px Mont`; while (X.measureText(s).width > w && n > 40) { n -= 4; X.font = `900 ${n}px Mont`; } return n; };
      const linea = (s, y, caja) => { const n = tam(s, 130, 900); X.font = `900 ${n}px Mont`; X.textAlign = 'center'; X.textBaseline = 'middle'; const w = X.measureText(s).width;
        if (caja) { rr(540 - w / 2 - 28, y - n * 0.62, w + 56, n * 1.24, 22, M.dorado); X.fillStyle = M.profundo; X.fillText(s, 540, y + 4); }
        else { X.lineJoin = 'round'; X.lineWidth = 16; X.strokeStyle = '#2a1a10'; X.strokeText(s, 540, y + 4); X.fillStyle = M.crema; X.fillText(s, 540, y + 4); } return n; };
      pildora(cfg.tag || 'TENDENCIA 2027', 540, 400, M.rojo, 44, 1);
      const n1 = linea(cfg.l1, 540, false); linea(cfg.l2, 540 + n1 * 0.62 + 80, true);
      if (cfg.sub) pildora(cfg.sub, 540, 820, M.verde, 42, 1);
      circ(110, 400, 62, M.crema); X.drawImage(logo, 110 - 56, 400 - 56, 112, 112);
      const v = X.createRadialGradient(540, 960, 650, 540, 960, 1200); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.3)'); X.fillStyle = v; X.fillRect(0, 0, W, H);
    }, cfg);
    const c = await pg.$('canvas'); await c.screenshot({ path: path.join(D, 'caratula.png') }); await pg.close(); console.log('carátula', path.basename(D));
  }
  await b.close();
})();
