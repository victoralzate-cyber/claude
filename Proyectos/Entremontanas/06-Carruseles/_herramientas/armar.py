# Arma carrusel.html (1080x1350) de un carrusel a partir de <carpeta>/fuente.js (define const SLIDES = [ (t) => {...}, ... ])
# Reutiliza la librería de dibujo de los videos (serie-10-nevera) + escuela_comun.js + carrusel_comun.js
# Uso: python3 armar.py <carpeta> "<título>"
import sys, os, re, shutil
D = os.path.abspath(sys.argv[1]); TIT = sys.argv[2]
HZ = os.path.dirname(os.path.abspath(__file__)); V = os.path.join(HZ, '..', '..', '04-Videos')
BASE = os.path.join(V, 'serie-10-nevera')
if not os.path.exists(os.path.join(D, 'assets')): shutil.copytree(os.path.join(BASE, 'assets'), os.path.join(D, 'assets'))
b = open(os.path.join(BASE, 'video.html')).read()
head = re.sub(r'<title>.*?</title>', '<title>' + TIT + '</title>', b[:b.index('let GUION = [')])
head = re.sub(r'(?m)^(const PAL_CTA|function palCTA\(\) \{ return PAL_CTA|function tamCTA\(\)).*\n', '', head)  # la palabra del reel base no se hereda
head = re.sub(r'(?m)^const PLANOS.*\n', '', head)  # los planos del reel base tampoco
head = head.replace('height="1920"', 'height="1350"').replace('const W = 1080, H = 1920;', 'const W = 1080; let H = 1350;')
lib = b[b.index('let DUR = 0;'):b.index('// ---------- escenas ----------')]
comun = open(os.path.join(V, '_herramientas', 'escuela_comun.js')).read() + open(os.path.join(HZ, 'carrusel_comun.js')).read()
src = open(os.path.join(D, 'fuente.js')).read()
# '// usa: carpeta1 carpeta2' trae los dibujos (bloque /*ELEM*/) de esos episodios de video
m = re.search(r'// usa: (.*)', src)
if m:
    vistas = set()  # una constante repetida entre episodios (SUELO, etc.) se declara una sola vez
    def una_vez(mm):
        n = mm.group(1)
        if n in ('PAL_CTA', 'PLANOS') or n in vistas: return ''
        vistas.add(n); return mm.group(0)
    for c in m.group(1).split():
        f = open(os.path.join(V, c, 'fuente.js')).read(); comun += '\n' + re.sub(r'(?m)^const (\w+).*\n', una_vez, f[f.index('/*ELEM*/') + 8:f.index('/*ESC*/')])
fondo = "const fondoV = (c1, c2) => { const g = X.createRadialGradient(540, 700, 100, 540, 700, 900); g.addColorStop(0, c1); g.addColorStop(1, c2); X.fillStyle = g; X.fillRect(0, 0, W, H); };\n"
tail = """window.n = () => SLIDES.length;
window.slide = i => { X.setTransform(1, 0, 0, 1, 0, 0); X.clearRect(0, 0, W, H); SLIDES[i](1.0); grano(120); marco(i, SLIDES.length); };
window.listo = () => Promise.all(['900 92px Mont', '800 40px Mont', '600 40px Mont', '700 40px Corm', '400 40px Allura'].map(f => document.fonts.load(f, 'ÁÉÑ¿?abc'))).then(() => document.fonts.ready).then(() => logo.decode());
</script></body></html>
"""
open(os.path.join(D, 'carrusel.html'), 'w').write(head + 'let GUION = [];\n' + lib + comun + '\n' + fondo + src + '\n' + tail)
print('ok', os.path.basename(D))
