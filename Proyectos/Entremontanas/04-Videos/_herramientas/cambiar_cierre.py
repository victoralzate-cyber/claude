# Cambia el cierre "escríbenos/escribe ORIGEN" por "comenta ORIGEN" en un reel ya hecho y corrige el cabello de la campesina.
# Solo regenera con Lina la última frase y la empalma en voz_lina.wav (el resto de la voz y los tiempos quedan iguales).
# Uso: python3 cambiar_cierre.py <carpeta>
import json, subprocess, base64, sys, os, re, wave, numpy as np
D = os.path.abspath(sys.argv[1]); FF = os.environ.get('FFMPEG', 'ffmpeg')
V = 'yfUfwZTRubVrsUZWqzwp'; SR = 48000; TEMPO = 1.1; GAP = 0.12
CAMBIOS = [('escríbenos ORIGEN', 'comenta ORIGEN'), ('Y escribe ORIGEN.', 'Y comenta ORIGEN.'), ('Escribe ORIGEN.', 'Comenta ORIGEN.'),
           ("'Escríbenos la palabra'", "'Comenta la palabra'"), ("'Escribe la palabra'", "'Comenta la palabra'")]
PELO_V = "  elip(0, -500, 76, 82, M.pelo);                        // cabello detrás\n  rr(-76, -500, 152, 90, 30, M.pelo);\n"
PELO_N = "  // cabello largo por detrás del cuerpo\n  elip(0, -500, 76, 82, M.pelo);\n  rr(-76, -500, 152, 120, 34, M.pelo);\n"
def textos(f):
    p = os.path.join(D, f)
    if not os.path.exists(p): return
    s = o = open(p).read()
    for a, b in CAMBIOS: s = s.replace(a, b)
    if f == 'video.html' and PELO_V in s:
        s = s.replace(PELO_V, '').replace('  // trenza por detrás', PELO_N + '  // trenza por detrás', 1)
    if s != o: open(p, 'w').write(s)
# textos del guion (antes del cambio) para saber la frase final vieja y la anterior
html = open(os.path.join(D, 'video.html')).read()
guion = [json.loads(x) if x.startswith('"') else x[1:-1] for x in re.findall(r"\bt:(\"(?:[^\"\\]|\\.)*\"|'[^']*')", html[:html.index('let DUR')])]
viejo = guion[-1]; nuevo = viejo
for a, b in CAMBIOS[:3]: nuevo = nuevo.replace(a, b)
for f in ('video.html', 'frases.json', 'audio.py', 'fuente.js', 'entrega.md'): textos(f)
assert 'Comenta la palabra' in open(os.path.join(D, 'video.html')).read() and 'cabello largo por detrás' in open(os.path.join(D, 'video.html')).read(), 'parche incompleto'
if nuevo == viejo: print('sin cambio de frase', viejo); sys.exit(0)
# voz nueva de la frase final
TMP = f'/tmp/claude-0/s/575662340167/scratchpad/cierre/{os.path.basename(D)}'; os.makedirs(TMP, exist_ok=True)
js, mp3, wv = TMP + '/f.json', TMP + '/f.mp3', TMP + '/f.wav'
if not os.path.exists(js):
    body = {'text': nuevo, 'model_id': 'eleven_multilingual_v2', 'voice_settings': {'stability': 0.45, 'similarity_boost': 0.75, 'style': 0.2, 'use_speaker_boost': True, 'speed': 1.05},
            'previous_text': guion[-2], 'next_text': None}
    r = subprocess.run(['curl', '-s', '-w', '\n%{http_code}', '-X', 'POST', f'https://api.elevenlabs.io/v1/text-to-speech/{V}/with-timestamps?output_format=mp3_44100_128',
                        '-H', 'Content-Type: application/json', '-H', 'xi-api-key: proxy-injected', '--data-binary', '@-'], input=json.dumps(body).encode(), capture_output=True)
    out, code = r.stdout.rsplit(b'\n', 1)
    if code != b'200': print('error voz', code, out[:300]); sys.exit(1)
    d = json.loads(out); open(mp3, 'wb').write(base64.b64decode(d['audio_base64'])); json.dump(d['alignment'], open(js, 'w'))
subprocess.run([FF, '-y', '-loglevel', 'error', '-i', mp3, '-af', f'atempo={TEMPO}', '-ac', '1', '-ar', str(SR), wv], check=True)
al = json.load(open(js)); ch = ''.join(al['characters'])
st = [x / TEMPO for x in al['character_start_times_seconds']]; en = [x / TEMPO for x in al['character_end_times_seconds']]
w = wave.open(wv); a = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768; w.close(); a = a[:int(min(len(a) / SR, en[-1] + 0.12) * SR)]
T = json.load(open(os.path.join(D, 'tiempos.json'))); F = T['frases']; ult = F[-1]
first = next(j for j, c in enumerate(ch) if c.isalnum())
cur = max(ult['a'], ult['pal'][0]['a'] - st[first])        # la primera palabra cae casi donde estaba
pal = []
for m in re.finditer(r'\S+', ch):
    k = m.start()
    while k < m.end() and not ch[k].isalnum(): k += 1
    pal.append({'p': m.group(), 'a': round(cur + st[min(k, len(st) - 1)], 3)})
ult['pal'] = pal; ult['a'] = round(cur + st[first] - 0.12, 3); F[-2]['b'] = ult['a']
ult['b'] = round(cur + en[-1] + GAP, 3); T['total'] = round(ult['b'] + 1.5, 3)
json.dump(T, open(os.path.join(D, 'tiempos.json'), 'w'), ensure_ascii=False, indent=1)
w = wave.open(os.path.join(D, 'voz_lina.wav')); vz = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768; w.close()
outv = np.zeros(int((T['total'] + 0.5) * SR)); i0 = int(cur * SR); outv[:i0] = vz[:i0]; outv[i0:i0 + len(a)] += a
w = wave.open(os.path.join(D, 'voz_lina.wav'), 'w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(outv, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
print(os.path.basename(D), '|', viejo, '->', nuevo, '| total', T['total'])
