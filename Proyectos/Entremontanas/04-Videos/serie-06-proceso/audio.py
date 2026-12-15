# Efectos suaves (senoidales) sincronizados con las escenas -> audio.wav
# Uso: python3 audio.py [voz.wav]   (si se pasa la voz de Lina, se mezcla encima y baja la música)
import json, os, sys, unicodedata, wave
import numpy as np

SR = 48000
DIR = os.path.dirname(os.path.abspath(__file__))
FR = [
    ('gancho', '¿Por qué el mismo grano de café sabe distinto según cómo se seca?'),
    ('tres', 'Puede salir limpio, dulce como miel o a fruta madura.'),
    ('depende', 'Todo depende de cuánta fruta le dejas pegada.'),
    ('cereza', 'El grano vive dentro de una cereza, envuelto en una capa dulce y pegajosa: el mucílago.'),
    ('lavado', 'En el lavado, le quitan toda la fruta y lo lavan con agua.'),
    ('limpia', 'Sale una taza limpia, con acidez brillante, como de mandarina.'),
    ('honey', 'En el honey, le quitan la cáscara, pero el mucílago se seca pegado al grano.'),
    ('miel', 'Se pega como miel, de ahí su nombre, y le da más dulzor y cuerpo.'),
    ('natural', 'En el natural, la cereza se seca entera al sol, hasta un mes,'),
    ('vino', 'y el grano sale con notas de frutos rojos, casi a vino.'),
    ('mismo', 'No es otro café: es el mismo grano con más o menos fruta encima.'),
    ('castillo', 'Por eso nuestro Castillo Honey se seca con su miel puesta.'),
    ('comparte', 'Mándaselo a ese amigo que no arranca sin su café.'),
    ('origen', 'Y si quieres aprender a notar esa diferencia en tu taza, comenta CATA.'),
]
def norm(s): return ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if c.isalnum() and not unicodedata.combining(c))

tj = os.path.join(DIR, 'tiempos.json')
if os.path.exists(tj):
    d = json.load(open(tj)); ESC = d['frases']; TOTAL = d['total']
else:  # mismos tiempos estimados que video.html
    ESC, t = [], 0.2
    for _, tx in FR:
        pal = tx.split(); dur = len(pal) / 2.8 + 0.3; tot = sum(len(p) + 2 for p in pal); c = 0; ps = []
        for p in pal: ps.append({'p': p, 'a': t + 0.1 + (dur - 0.3) * c / tot}); c += len(p) + 2
        ESC.append({'a': t, 'b': t + dur, 'pal': ps}); t += dur
    TOTAL = t + 1.4
for (i, _), e in zip(FR, ESC): e['id'] = i

N = int(TOTAL * SR) + SR
mus = np.zeros(N); fx = np.zeros(N)
rng = np.random.default_rng(7)
def cuando(e, w, frac=0.5):
    for p in e['pal']:
        if norm(p['p']).startswith(norm(w)): return p['a']
    return e['a'] + frac * (e['b'] - e['a'])
def add(buf, t, s, g=1.0):
    i = int(t * SR); j = min(N, i + len(s))
    if i < N and j > i: buf[i:j] += s[:j - i] * g
def env(n, a=0.005, r=0.1):
    e = np.ones(n); na = max(1, int(a * SR)); nr = max(1, int(r * SR))
    e[:na] = np.linspace(0, 1, na); e[-nr:] *= np.linspace(1, 0, nr); return e
def sq(f, d, duty=0.5):
    t = np.arange(int(d * SR)) / SR; return np.sin(2 * np.pi * f * t)  # senoidal: efectos suaves para la ilustración plana
def tri(f, d):
    t = np.arange(int(d * SR)) / SR; return 2 * np.abs(2 * ((t * f) % 1) - 1) - 1
def ruido(d): return rng.uniform(-1, 1, int(d * SR))
def barrido(f0, f1, d, duty=0.5):
    n = int(d * SR); f = np.linspace(f0, f1, n); ph = np.cumsum(f) / SR; return np.sin(2 * np.pi * ph)
def nota(m): return 440 * 2 ** ((m - 69) / 12)

# ---------- Música campesina colombiana: aire de bambuco en 6/8 (tiple, guitarra, requinto, guacharaca) ----------
def ks(f, d, decay=0.995, brillo=0.5):
    n = int(d * SR); p = max(2, int(SR / f)); buf = rng.uniform(-1, 1, p); out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]; buf[i % p] = decay * ((1 - brillo) * buf[i % p] + brillo * 0.5 * (buf[i % p] + buf[(i + 1) % p]))
    return out
_cache = {}
def cuerda(m, d, decay=0.995, brillo=0.5):
    k = (m, round(d, 3), decay, brillo)
    if k not in _cache: _cache[k] = ks(nota(m), d, decay, brillo)
    return _cache[k]
def rasgueo(t, notas, d, g, abajo=True, sep=0.012, brillo=0.6):
    ns = notas if abajo else notas[::-1]
    for j, m in enumerate(ns):
        add(mus, t + j * sep, cuerda(m, d, 0.993, brillo), g)
        add(mus, t + j * sep + 0.003, cuerda(m + 12, d, 0.990, brillo), g * 0.45)   # cuerdas en octava del tiple
def guacharaca(t, d, g):
    n = int(d * SR); r = ruido(d); tt = np.arange(n) / SR
    add(mus, t, r * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 70 * tt))) * np.linspace(1, 0.2, n), g)
negra_p = 60 / 70; corch = negra_p / 3            # compás de 6/8 a 70 negras con puntillo
# D  G  A7  D  /  D  Bm  G  A7
prog = [(50, [62, 66, 69]), (43, [62, 67, 71]), (45, [61, 64, 67, 69]), (50, [62, 66, 69]),
        (50, [62, 66, 69]), (47, [62, 66, 71]), (43, [62, 67, 71]), (45, [61, 64, 67, 69])]
mel = [[74, 0, 78, 76, 0, 74], [74, 0, 71, 74, 0, 79], [76, 0, 73, 76, 0, 79], [78, 0, 0, 74, 0, 0],
       [74, 0, 78, 81, 0, 78], [78, 0, 74, 71, 0, 74], [74, 0, 71, 79, 0, 76], [73, 0, 76, 0, 0, 0]]
t = 0.0; c = 0
while t < TOTAL:
    raiz, ac = prog[c % 8]
    add(mus, t, cuerda(raiz, negra_p * 1.4, 0.996, 0.35), 0.55)                       # bajo de guitarra
    add(mus, t + 3 * corch, cuerda(raiz + 7, negra_p * 1.2, 0.996, 0.35), 0.45)
    for k, (ab, g) in enumerate([(None, 0), (True, 0.16), (False, 0.12), (None, 0), (True, 0.16), (False, 0.10)]):
        if ab is not None: rasgueo(t + k * corch, ac, corch * 2.2, g, ab)
        guacharaca(t + k * corch, corch * 0.7, 0.05 if k in (0, 3) else 0.028)
    for k, m in enumerate(mel[c % 8]):
        if m: add(mus, t + k * corch, cuerda(m, corch * 3, 0.9965, 0.75), 0.22)        # requinto
    t += 6 * corch; c += 1
# fade de la música al final
fo = int(1.0 * SR); fin = int(TOTAL * SR); mus[fin - fo:fin] *= np.linspace(1, 0, fo); mus[fin:] = 0

# ---------- Efectos ----------
def whoosh(): d = 0.18; return ruido(d) * np.sin(np.linspace(0, np.pi, int(d * SR))) * 0.6
def golpe(): d = 0.25; return (barrido(160, 40, d) * 0.7 + ruido(d) * 0.3) * np.linspace(1, 0, int(d * SR)) ** 2
def tic(): d = 0.03; return sq(1800, d, 0.5) * np.linspace(1, 0, int(d * SR))
def pop(): d = 0.08; return barrido(900, 300, d) * np.linspace(1, 0, int(d * SR))
def alarma(): return np.concatenate([sq(880, 0.08, 0.5), np.zeros(int(0.04 * SR)), sq(660, 0.08, 0.5)]) * 0.6
def tos(): d = 0.16; return ruido(d) * np.sin(np.linspace(0, np.pi, int(d * SR))) ** 0.5 * 0.7
def ding(f=1320): d = 0.5; return (sq(f, d, 0.5) * 0.5 + sq(f * 2, d, 0.5) * 0.2) * np.exp(-np.linspace(0, 6, int(d * SR)))
def clink(): d = 0.12; return sq(2600, d, 0.3) * np.exp(-np.linspace(0, 10, int(d * SR)))
def rebobina(): return barrido(1500, 200, 0.6, 0.3) * np.linspace(0.8, 0.2, int(0.6 * SR))
def fuego(d): r = ruido(d); m = (rng.uniform(0, 1, len(r)) > 0.9965).astype(float); return np.convolve(m, np.exp(-np.linspace(0, 8, 400)), 'same') * r * 0.8
def fanfarria():
    out = np.zeros(0)
    for m, d in [(72, 0.1), (76, 0.1), (79, 0.1), (84, 0.35)]:
        s = sq(nota(m), d, 0.5) * env(int(d * SR), 0.002, 0.04); out = np.concatenate([out, s])
    return out

E = {e['id']: e for e in ESC}
for i, e in enumerate(ESC):
    if i > 0: add(fx, e['a'] - 0.06, whoosh(), 0.35)
def hervor(d): r = ruido(d); m = (rng.uniform(0, 1, len(r)) > 0.997).astype(float); return np.convolve(m, np.exp(-np.linspace(0, 6, 600)), 'same') * np.sin(np.linspace(0, 40 * np.pi * d, len(r)) * 9) * 0.6
def agua(d): r = ruido(d); return np.convolve(r, np.ones(30) / 30, 'same') * 2.0
def lluvia(d): r = ruido(d); m = (rng.uniform(0, 1, len(r)) > 0.996).astype(float); return np.convolve(m, np.exp(-np.linspace(0, 9, 300)), 'same') * r
def hojas(d): r = ruido(d); return np.convolve(r, np.ones(60) / 60, 'same') * 3 * np.sin(np.linspace(0, np.pi, len(r)))
def agua(d): r = ruido(d); return np.convolve(r, np.ones(30) / 30, 'same') * 2.0
def maquina(d): n = int(d * SR); tt = np.arange(n) / SR; return np.sin(2 * np.pi * 70 * tt) * (0.5 + 0.5 * np.sin(2 * np.pi * 6 * tt)) * 0.6
e = E['gancho']; add(fx, e['a'], maquina(e['b'] - e['a']), 0.25); add(fx, cuando(e, 'seca', 0.8), golpe(), 0.8)
e = E['tres']
for w in ('limpio', 'miel', 'fruta'): add(fx, cuando(e, w, 0.4), pop(), 0.45)
e = E['depende']
for k in range(3): add(fx, e['a'] + 0.2 + k * 0.3, pop(), 0.4)
e = E['cereza']; add(fx, cuando(e, 'cereza', 0.4), pop(), 0.5); add(fx, cuando(e, 'mucílago', 0.7), ding(1320), 0.35)
e = E['lavado']; add(fx, e['a'], agua(e['b'] - e['a']), 0.3)
e = E['limpia']; add(fx, cuando(e, 'limpia', 0.3), ding(2093), 0.25); add(fx, cuando(e, 'mandarina', 0.7), pop(), 0.5)
e = E['honey']; add(fx, e['a'], maquina(e['b'] - e['a']), 0.35); add(fx, cuando(e, 'honey', 0.2), pop(), 0.4)
e = E['miel']
for w in ('miel', 'dulzor', 'cuerpo'): add(fx, cuando(e, w, 0.5), pop(), 0.4)
e = E['natural']; add(fx, cuando(e, 'sol', 0.4), ding(1568), 0.3); add(fx, cuando(e, 'mes', 0.9), clink(), 0.4)
e = E['vino']; add(fx, cuando(e, 'rojos', 0.5), pop(), 0.5); add(fx, cuando(e, 'vino', 0.85), clink(), 0.5)
e = E['mismo']; add(fx, cuando(e, 'mismo', 0.6), pop(), 0.4); add(fx, cuando(e, 'fruta', 0.85), ding(), 0.35)
e = E['castillo']; add(fx, e['a'] + 0.1, golpe(), 0.5); add(fx, cuando(e, 'miel', 0.6), fanfarria(), 0.25)
e = E['comparte']; add(fx, e['a'] + 0.1, pop(), 0.5); d = cuando(e, 'amigo', 0.4); add(fx, d, clink(), 0.4); add(fx, d + 0.6, clink(), 0.4)
e = E['origen']
for k in range(4): add(fx, e['a'] + 0.2 + k * 0.1 + 0.3, golpe(), 0.3)
add(fx, cuando(e, 'CATA', 0.7), ding(1568), 0.5); add(fx, e['b'] + 0.1, fanfarria(), 0.4)

voz = None
if len(sys.argv) > 1:
    import subprocess, tempfile
    tmp = tempfile.mktemp(suffix='.wav')
    subprocess.run([os.environ.get('FFMPEG', 'ffmpeg'), '-y', '-loglevel', 'error', '-i', sys.argv[1], '-ac', '1', '-ar', str(SR), tmp], check=True)
    w = wave.open(tmp); voz = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768.0; w.close()
# Efectos suaves: se les quita el brillo agudo (filtro pasabajos) y van muy por debajo de la voz
fx = np.convolve(fx, np.ones(12) / 12, 'same')
if voz is not None: fx *= float(os.environ.get('FX', '0.2')) * np.max(np.abs(voz)) / max(1e-9, np.max(np.abs(fx)))
mix = mus * float(os.environ.get('MUSICA', '0.42' if voz is not None else '1')) + fx
if voz is not None: mix[:len(voz)] += voz[:N] * 1.0
mix = mix[:int(TOTAL * SR)]
mix /= max(1e-9, np.max(np.abs(mix))) / 0.89
pcm = (mix * 32767).astype(np.int16)
with wave.open(os.path.join(DIR, os.environ.get('OUT', 'audio.wav')), 'w') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('audio.wav', round(TOTAL, 2), 's')
