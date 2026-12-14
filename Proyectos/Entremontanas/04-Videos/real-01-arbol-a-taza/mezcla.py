# audio.wav = voz de Lina + sonido real de las tomas, con el ambiente a -14 dB (pico) bajo la voz. Sin música.
import wave, numpy as np, os, subprocess
D = os.path.dirname(os.path.abspath(__file__))
def lee(p):
    w = wave.open(p); a = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768; r = w.getframerate(); w.close(); return a, r
v, r = lee(os.path.join(D, 'voz_lina.wav')); amb, r2 = lee(os.path.join(D, 'clips/ambiente.wav')); assert r == r2 == 48000
n = len(v); amb = np.pad(amb, (0, max(0, n - len(amb))))[:n]
amb *= np.max(np.abs(v)) * 10 ** (-14 / 20) / np.max(np.abs(amb))
fade = int(1.2 * r); amb[-fade:] *= np.linspace(1, 0, fade)
mix = v + amb; mix *= min(1, 0.95 / np.max(np.abs(mix)))
w = wave.open(os.path.join(D, 'audio.wav'), 'w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(r); w.writeframes((mix * 32767).astype(np.int16).tobytes()); w.close()
print('audio listo')
