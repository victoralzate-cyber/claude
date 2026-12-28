# Voz de Lina (ElevenLabs) por frase -> tiempos.json + voz_lina.wav en la carpeta del video.
# Uso: python3 voz.py <carpeta_video>   (lee <carpeta>/frases.json: lista de frases)
# La llave la inyecta el proxy del entorno: nunca se escribe aquí.
import json, subprocess, base64, sys, os, re, wave, numpy as np
D = os.path.abspath(sys.argv[1]); FR = json.load(open(os.path.join(D, 'frases.json')))
TMP = os.path.join(os.environ.get('TMPDIR_VOZ', '/tmp/claude-0/s/575662340167/scratchpad/voz'), os.path.basename(D)); os.makedirs(TMP, exist_ok=True)
FF = os.environ.get('FFMPEG', 'ffmpeg'); V = 'yfUfwZTRubVrsUZWqzwp'; SR = 48000; TEMPO = float(os.environ.get('TEMPO', '1.1'))
for i, t in enumerate(FR):
    mp3 = os.path.join(TMP, f'f{i}.mp3'); js = os.path.join(TMP, f'f{i}.json'); wv = os.path.join(TMP, f'f{i}.wav')
    if not os.path.exists(js):
        body = {'text': t, 'model_id': 'eleven_multilingual_v2', 'voice_settings': {'stability': float(os.environ.get('ESTAB', '0.45')), 'similarity_boost': 0.75, 'style': 0.2, 'use_speaker_boost': True, 'speed': float(os.environ.get('VEL', '1.05'))},
                'previous_text': FR[i-1] if i else None, 'next_text': FR[i+1] if i < len(FR)-1 else None}
        r = subprocess.run(['curl', '-s', '-w', '\n%{http_code}', '-X', 'POST', f'https://api.elevenlabs.io/v1/text-to-speech/{V}/with-timestamps?output_format=mp3_44100_128',
                            '-H', 'Content-Type: application/json', '-H', 'xi-api-key: proxy-injected', '--data-binary', '@-'], input=json.dumps(body).encode(), capture_output=True)
        out, code = r.stdout.rsplit(b'\n', 1)
        if code != b'200': print(i, code, out[:300]); sys.exit(1)
        d = json.loads(out); open(mp3, 'wb').write(base64.b64decode(d['audio_base64'])); json.dump(d['alignment'], open(js, 'w'))
    subprocess.run([FF, '-y', '-loglevel', 'error', '-i', mp3, '-af', f'atempo={TEMPO}', '-ac', '1', '-ar', str(SR), wv], check=True)
cur = 0.25; GAP = 0.12; frases = []; partes = []
for i in range(len(FR)):
    al = json.load(open(os.path.join(TMP, f'f{i}.json'))); ch = ''.join(al['characters'])
    st = [x / TEMPO for x in al['character_start_times_seconds']]; en = [x / TEMPO for x in al['character_end_times_seconds']]
    w = wave.open(os.path.join(TMP, f'f{i}.wav')); a = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768; w.close()
    fin = min(len(a) / SR, en[-1] + 0.12); partes.append((cur, a[:int(fin * SR)]))
    pal = []
    for m in re.finditer(r'\S+', ch):
        k = m.start()
        while k < m.end() and not ch[k].isalnum(): k += 1
        pal.append({'p': m.group(), 'a': round(cur + st[min(k, len(st) - 1)], 3)})
    first = next(j for j, c in enumerate(ch) if c.isalnum())
    frases.append({'a': round(cur + st[first] - 0.12 if i else 0, 3), 'pal': pal})
    cur += en[-1] + GAP
for i, f in enumerate(frases): f['b'] = frases[i+1]['a'] if i < len(frases) - 1 else round(cur, 3)
total = round(cur + 1.5, 3)
json.dump({'frases': frases, 'total': total}, open(os.path.join(D, 'tiempos.json'), 'w'), ensure_ascii=False, indent=1)
out = np.zeros(int((total + 0.5) * SR))
for t, a in partes: i = int(t * SR); out[i:i+len(a)] += a
w = wave.open(os.path.join(D, 'voz_lina.wav'), 'w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
print('total', total, 's')
