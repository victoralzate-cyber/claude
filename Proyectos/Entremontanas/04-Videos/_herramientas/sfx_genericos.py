# Reemplaza en audio.py la lista FR y los eventos por un esquema genérico:
# pop suave en cada palabra clave de cada escena, golpe en el gancho, cierre ORIGEN con ding y fanfarria.
# Uso: python3 sfx_genericos.py <carpeta_video>   (lee frases.json y los ids/claves de video.html)
import json, re, sys, os
D = sys.argv[1]; p = os.path.join(D, 'audio.py'); s = open(p).read()
fr = json.load(open(os.path.join(D, 'frases.json')))
html = open(os.path.join(D, 'video.html')).read()
g = re.findall(r"\{ id:'(\w+)', t:.*?clave:\[(.*?)\] \}", html)
ids = [i for i, _ in g]; claves = {i: re.findall(r"'([^']+)'", c) for i, c in g}
s = s[:s.index('FR = [')] + 'FR = [\n' + ''.join(f'    ({i!r}, {t!r}),\n' for i, t in zip(ids, fr)) + ']\n' + s[s.index('def norm'):]
m = [k for k in ("CLAVES = ", "def viento", "def agua", "def hojas", "def lluvia", "def hervor", "e = E['gancho']") if k in s]
a = min(s.index(k) for k in m); b = s.index('voz = None')
ev = f"CLAVES = {json.dumps(claves, ensure_ascii=False)}\n" + '''for i, e in enumerate(ESC):
    ws = CLAVES.get(e['id'], [])
    if e['id'] == 'origen':
        for k in range(4): add(fx, e['a'] + 0.5 + k * 0.1, golpe(), 0.3)
        add(fx, cuando(e, 'ORIGEN', 0.7), ding(1568), 0.5); add(fx, e['b'] + 0.1, fanfarria(), 0.4); continue
    if i == 0: add(fx, cuando(e, ws[-1], 0.8) + 0.1, golpe(), 0.8)
    for j, w in enumerate(ws): add(fx, cuando(e, w, 0.5), pop() if j < len(ws) - 1 or i == 0 else ding(1320 if i % 2 else 1568), 0.35)

'''
s = s[:a] + ev + s[b:]
open(p, 'w').write(s); print('ok', ids)
