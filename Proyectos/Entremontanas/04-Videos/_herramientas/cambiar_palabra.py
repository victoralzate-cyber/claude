# Cambia la palabra clave del cierre de un reel (ORIGEN -> FRIO / PREPARACION / CATA ...) y su frase final.
# Regenera con Lina solo la frase final y la empalma en voz_lina.wav; parchea video.html (o fuente.js + armar), audio.py, frases.json y entrega.md.
# Uso: python3 cambiar_palabra.py <carpeta> <PALABRA> "<frase final nueva>"
import json, subprocess, base64, sys, os, re, wave, numpy as np
D = os.path.abspath(sys.argv[1]); PAL = sys.argv[2]; NUEVO = sys.argv[3]; FF = os.environ.get('FFMPEG', 'ffmpeg')
HZ = os.path.dirname(os.path.abspath(__file__)); V = 'yfUfwZTRubVrsUZWqzwp'; SR = 48000; TEMPO = 1.1; GAP = 0.12
html = open(os.path.join(D, 'video.html')).read()
guion = [json.loads(x) if x.startswith('"') else x[1:-1] for x in re.findall(r"\bt:(\"(?:[^\"\\]|\\.)*\"|'[^']*')", html[:html.index('let DUR')])]
VIEJO = guion[-1]
if VIEJO == NUEVO: print('ya cambiado', os.path.basename(D)); sys.exit(0)
def parchea(f, extra=()):
    p = os.path.join(D, f)
    if not os.path.exists(p): return
    s = o = open(p).read()
    s = s.replace(VIEJO, NUEVO)
    for a, b in extra: s = s.replace(a, b)
    if s != o: open(p, 'w').write(s)
CL = [("clave:['ORIGEN']", f"clave:['{PAL}']")]
parchea('frases.json'); parchea('audio.py', [("cuando(e, 'ORIGEN'", f"cuando(e, '{PAL}'")])
parchea('entrega.md', [('comenta ORIGEN', f'comenta {PAL}'), ('Comenta ORIGEN', f'Comenta {PAL}')])
if os.path.exists(os.path.join(D, 'fuente.js')):
    parchea('fuente.js', CL)
    s = open(os.path.join(D, 'fuente.js')).read()
    if 'PAL_CTA' not in s: s = s.replace('/*ELEM*/\n', f"/*ELEM*/\nconst PAL_CTA = '{PAL}';\n", 1); open(os.path.join(D, 'fuente.js'), 'w').write(s)
    tit = re.search(r'<title>(.*?)</title>', html).group(1)
    subprocess.run(['python3', os.path.join(HZ, 'armar.py'), D, tit], check=True, capture_output=True)
else:
    parchea('video.html', CL + [("cuando(f, 'ORIGEN', 0.7)", "cuando(f, palCTA(), 0.7)"), ("txt('ORIGEN', 6, 10, 190, ", "txt(palCTA(), 6, 10, tamCTA(), "), ("txt('ORIGEN', 0, 0, 190, ", "txt(palCTA(), 0, 0, tamCTA(), ")])
    s = open(os.path.join(D, 'video.html')).read()
    if 'function palCTA' not in s:
        s = s.replace('let GUION = [', f"const PAL_CTA = '{PAL}';\nfunction palCTA() {{ return PAL_CTA; }}\nfunction tamCTA() {{ return Math.min(190, Math.round(190 * 6.3 / palCTA().length)); }}\nlet GUION = [", 1)
        open(os.path.join(D, 'video.html'), 'w').write(s)
h = open(os.path.join(D, 'video.html')).read()
assert NUEVO in h and "cuando(f, 'ORIGEN'" not in h and "txt('ORIGEN'" not in h and 'palCTA' in h, 'parche incompleto ' + D
# voz nueva de la frase final
TMP = f'/tmp/claude-0/s/575662340167/scratchpad/palabra/{os.path.basename(D)}'; os.makedirs(TMP, exist_ok=True)
js, mp3, wv = TMP + '/f.json', TMP + '/f.mp3', TMP + '/f.wav'
if not os.path.exists(js) or json.load(open(TMP + '/txt.json')) != NUEVO:
    body = {'text': NUEVO, 'model_id': 'eleven_multilingual_v2', 'voice_settings': {'stability': 0.45, 'similarity_boost': 0.75, 'style': 0.2, 'use_speaker_boost': True, 'speed': 1.05},
            'previous_text': guion[-2], 'next_text': None}
    r = subprocess.run(['curl', '-s', '-w', '\n%{http_code}', '-X', 'POST', f'https://api.elevenlabs.io/v1/text-to-speech/{V}/with-timestamps?output_format=mp3_44100_128',
                        '-H', 'Content-Type: application/json', '-H', 'xi-api-key: proxy-injected', '--data-binary', '@-'], input=json.dumps(body).encode(), capture_output=True)
    out, code = r.stdout.rsplit(b'\n', 1)
    if code != b'200': print('error voz', code, out[:300]); sys.exit(1)
    d = json.loads(out); open(mp3, 'wb').write(base64.b64decode(d['audio_base64'])); json.dump(d['alignment'], open(js, 'w')); json.dump(NUEVO, open(TMP + '/txt.json', 'w'))
subprocess.run([FF, '-y', '-loglevel', 'error', '-i', mp3, '-af', f'atempo={TEMPO}', '-ac', '1', '-ar', str(SR), wv], check=True)
al = json.load(open(js)); ch = ''.join(al['characters'])
st = [x / TEMPO for x in al['character_start_times_seconds']]; en = [x / TEMPO for x in al['character_end_times_seconds']]
w = wave.open(wv); a = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768; w.close(); a = a[:int(min(len(a) / SR, en[-1] + 0.12) * SR)]
T = json.load(open(os.path.join(D, 'tiempos.json'))); F = T['frases']; ult = F[-1]
first = next(j for j, c in enumerate(ch) if c.isalnum())
cur = max(ult['a'], ult['pal'][0]['a'] - st[first])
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
print(os.path.basename(D), '|', VIEJO, '->', NUEVO, '| total', T['total'])
