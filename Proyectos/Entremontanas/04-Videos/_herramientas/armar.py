# Arma video.html de un episodio de la Escuela de Café a partir de <carpeta>/fuente.js
# fuente.js tiene tres bloques: /*GUION*/ (let GUION = [...]), /*ELEM*/ (dibujos propios) y /*ESC*/ (const ESC y const HUD).
# Base: la librería de dibujo de serie-10-nevera + escuela_comun.js. Uso: python3 armar.py <carpeta> "<título>"
import sys, os, re, json, shutil
D = os.path.abspath(sys.argv[1]); TIT = sys.argv[2]
HZ = os.path.dirname(os.path.abspath(__file__)); BASE = os.path.join(HZ, '..', 'serie-10-nevera')
for f in ('render.js', '.gitignore', 'audio.py'):
    if not os.path.exists(os.path.join(D, f)): shutil.copy(os.path.join(BASE, f), D)
if not os.path.exists(os.path.join(D, 'assets')): shutil.copytree(os.path.join(BASE, 'assets'), os.path.join(D, 'assets'))
b = open(os.path.join(BASE, 'video.html')).read(); s = open(os.path.join(D, 'fuente.js')).read()
g = s[s.index('/*GUION*/') + 9:s.index('/*ELEM*/')].strip()
el = s[s.index('/*ELEM*/') + 8:s.index('/*ESC*/')].strip()
es = s[s.index('/*ESC*/') + 7:].strip()
fr = json.load(open(os.path.join(D, 'frases.json')))
ts = [json.loads(x) for x in re.findall(r't:("(?:[^"\\]|\\.)*")', g)]
assert ts == fr, ('frases distintas', [(a, b2) for a, b2 in zip(ts, fr) if a != b2])
head = re.sub(r'<title>.*?</title>', '<title>' + TIT + '</title>', b[:b.index('let GUION = [')])
head = re.sub(r'(?m)^(const PAL_CTA|function palCTA\(\) \{ return PAL_CTA|function tamCTA\(\)).*\n', '', head)  # la palabra del reel base no se hereda
head = re.sub(r'(?m)^const PLANOS.*\n', '', head)  # los planos del reel base tampoco
lib = b[b.index('let DUR = 0;'):b.index('// ---------- escenas ----------')]
tail = b[b.index('function escenaEn'):]
comun = open(os.path.join(HZ, 'escuela_comun.js')).read()
fondo = "const est = {};\nconst fondoV = (c1, c2) => { const g = X.createRadialGradient(540, 1000, 100, 540, 1000, 1100); g.addColorStop(0, c1); g.addColorStop(1, c2); X.fillStyle = g; X.fillRect(0, 0, W, H); };\n"
open(os.path.join(D, 'video.html'), 'w').write(head + g + '\n' + lib + comun + '\n' + el + '\n// ---------- escenas ----------\n' + fondo + es + '\n' + tail)
print('ok', os.path.basename(D))
