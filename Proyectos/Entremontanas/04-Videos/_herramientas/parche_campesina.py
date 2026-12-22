# Parchea campesina(): boca que habla con la voz y formato presentadora (CAMP_GRANDE)
import sys, re
HABLA = """function hablaK(t) { if (typeof GUION === 'undefined' || !GUION.length || GUION[0].a === undefined) return 0; const f = GUION.find(f => t >= f.a && t < f.b); if (!f || !f.pal) return 0; let i = -1; for (let j = 0; j < f.pal.length; j++) if (t >= f.pal[j].a) i = j; if (i < 0) return 0; const p = f.pal[i], fin = i + 1 < f.pal.length ? f.pal[i + 1].a : f.b, d = Math.min(fin - p.a, 0.09 * p.p.length + 0.08), u = (t - p.a) / d; if (u > 1) return 0; const n = Math.max(1, Math.round(p.p.replace(/[^a-záéíóúñü]/gi, '').length / 2.6)); return Math.abs(Math.sin(u * n * Math.PI)); }
"""
for path in sys.argv[1:]:
    s = open(path).read()
    if 'function hablaK' in s: print('ya', path); continue
    s = s.replace("function campesina(x, y, pose = 'quieto', t = 0, s = 1, dir = 1, paso = -1) {\n  X.save(); X.translate(x, y); X.scale(s * dir, s);\n  sombraSuelo(0, 0, 120, 0.28);",
        HABLA + "function campesina(x, y, pose = 'quieto', t = 0, s = 1, dir = 1, paso = -1) {\n  const grande = typeof CAMP_GRANDE !== 'undefined' && CAMP_GRANDE;\n  if (grande) { x = x >= 540 ? 860 : 220; y = 2160; s = 1.5; paso = -1; }\n  X.save(); X.translate(x, y); X.scale(s * dir, s);\n  if (!grande) sombraSuelo(0, 0, 120, 0.28);", 1)
    old = "  else { X.beginPath(); X.arc(0, -490, pose === 'celebra' || pose === 'llama' ? 20 : 15, 0.15 * Math.PI, 0.85 * Math.PI); X.stroke(); }"
    new = "  else { const hk = pose === 'sorbo' ? 0 : hablaK(t); if (hk > 0.12) { elip(0, -484, 13 + hk * 4, 3 + hk * 11, '#5a1f18'); elip(0, -478 + hk * 4, 7 + hk * 2, 2 + hk * 3, '#d9706a'); } else { X.beginPath(); X.arc(0, -490, pose === 'celebra' || pose === 'llama' ? 20 : 15, 0.15 * Math.PI, 0.85 * Math.PI); X.stroke(); } }"
    assert old in s and 'const grande' in s, path
    s = s.replace(old, new, 1)
    s = s.replace("X.beginPath(); X.ellipse(-30, -548, 40, 22, 0.4, 0, Math.PI * 2); X.fill();", "X.beginPath(); X.ellipse(-24, -558, 40, 15, 0.28, 0, Math.PI * 2); X.fill();", 1)
    s = s.replace("const grande = typeof CAMP_GRANDE !== 'undefined' && CAMP_GRANDE;", "const grande = typeof CAMP_GRANDE !== 'undefined' && CAMP_GRANDE && !(typeof CAMP_FIJA !== 'undefined' && CAMP_FIJA);", 1)
    open(path, 'w').write(s); print('ok', path)
