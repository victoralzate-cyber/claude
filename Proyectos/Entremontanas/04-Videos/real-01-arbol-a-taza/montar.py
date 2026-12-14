# Arma la base de video (tomas reales) del reel "Del árbol a tu taza" -> base.mp4 + ambiente.wav
# Uso: FFMPEG=... python3 montar.py
import json, os, subprocess
FF = os.environ.get('FFMPEG', 'ffmpeg'); D = os.path.dirname(os.path.abspath(__file__)); os.chdir(D)
T = json.load(open('tiempos.json')); TOT = T['total']
# (inicio, fin, fuente, segundo de la fuente, zoom inicial, zoom final, centro x, centro y)
S = [(0.0, 3.121, 'panoramica.mp4', 3.0, 1.00, 1.12, .5, .5),
     (3.121, 4.70, 'cerezas.mp4', 5.0, 1.04, 1.14, .5, .55),
     (4.70, 6.323, 'cerezas.jpg', 0, 1.10, 1.30, .45, .55),
     (6.323, 7.55, 'tostadora.mp4', 0.5, 1.00, 1.08, .5, .5),
     (7.55, 8.638, 'grano.jpg', 0, 1.30, 1.08, .5, .5),
     (8.638, 10.0, 'tostadora.mp4', 14.6, 1.00, 1.06, .5, .6),
     (10.0, 11.038, 'pala.mp4', 0.8, 1.00, 1.08, .5, .5),
     (11.038, 13.70, 'bolsa.jpg', 0, 1.05, 1.45, .58, .60),
     (13.70, 16.52, 'tostadora.mp4', 22.5, 1.02, 1.12, .5, .55),
     (16.52, TOT, 'panoramica.mp4', 12.0, 1.10, 1.20, .5, .45)]
os.makedirs('clips', exist_ok=True); lista = []
for i, (a, b, f, ss, z0, z1, cx, cy) in enumerate(S):
    dur = b - a; n = round(b * 30) - round(a * 30); out = f'clips/c{i:02d}.mp4'
    img = f.endswith('.jpg'); fin = 'fin' if i == len(S) - 1 else ''
    ent = ['-loop', '1', '-framerate', '30', '-t', f'{dur + 0.2}', '-i', f'fuentes/{f}'] if img else ['-ss', str(ss), '-t', f'{dur + 0.2}', '-i', f'fuentes/{f}']
    z = f"{z0}+({z1}-{z0})*on/{n}"
    vf = ('fps=30,scale=2160:3840:force_original_aspect_ratio=increase:flags=lanczos,crop=2160:3840,'
          f"zoompan=z='{z}':x='(iw-iw/zoom)*{cx}':y='(ih-ih/zoom)*{cy}':d=1:s=1080x1920:fps=30,"
          'eq=contrast=1.06:saturation=1.12,unsharp=5:5:0.6')
    if fin: vf += ',boxblur=18:2,eq=brightness=-0.12'
    if not os.path.exists(out): subprocess.run([FF, '-y', '-v', 'error', *ent, '-vf', vf, '-frames:v', str(n), '-an', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', out], check=True)
    lista.append(f"file 'c{i:02d}.mp4'")
    # ambiente: sonido real de la toma (las fotos quedan en silencio)
    wav = f'clips/a{i:02d}.wav'
    if img: subprocess.run([FF, '-y', '-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', f'{n/30}', wav], check=True)
    else: subprocess.run([FF, '-y', '-v', 'error', '-ss', str(ss), '-t', f'{n/30}', '-i', f'fuentes/{f}', '-vn', '-ac', '1', '-ar', '48000',
                          '-af', f'highpass=f=80,lowpass=f=6000,dynaudnorm,afade=t=in:d=0.08,afade=t=out:st={n/30-0.1:.3f}:d=0.1,apad', '-t', f'{n/30}', wav], check=True)
open('clips/lista.txt', 'w').write('\n'.join(lista))
subprocess.run([FF, '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', 'clips/lista.txt', '-c', 'copy', 'clips/base.mp4'], check=True)
subprocess.run([FF, '-y', '-v', 'error', *sum([['-i', f'clips/a{i:02d}.wav'] for i in range(len(S))], []),
                '-filter_complex', ''.join(f'[{i}]' for i in range(len(S))) + f'concat=n={len(S)}:v=0:a=1', 'clips/ambiente.wav'], check=True)
print('base lista', TOT)
