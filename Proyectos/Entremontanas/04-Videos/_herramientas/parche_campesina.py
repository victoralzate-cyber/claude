# Parchea campesina(): planos por escena (PLANOS = {id: 'pequena'|'grande'|'medio'|'asoma-der'|'asoma-izq'})
# Las escenas de cierre (CAMP_FIJA) siempre quedan en tamaño normal. Sin movimiento de boca.
import sys
AYUDA = """function campF(t) { if (typeof GUION === 'undefined' || !GUION.length || GUION[0].a === undefined) return null; let f = null; for (const g of GUION) if (t >= g.a) f = g; return f; }
function campPlano(t) { if ((typeof CAMP_FIJA !== 'undefined' && CAMP_FIJA) || typeof PLANOS === 'undefined') return null; const f = campF(t); return f ? PLANOS[f.id] || null : null; }
"""
VIEJO = "function campesina(x, y, pose = 'quieto', t = 0, s = 1, dir = 1, paso = -1) {\n  X.save(); X.translate(x, y); X.scale(s * dir, s);\n  sombraSuelo(0, 0, 120, 0.28);"
NUEVO = AYUDA + """function campesina(x, y, pose = 'quieto', t = 0, s = 1, dir = 1, paso = -1) {
  const pl = campPlano(t); let rot = 0;
  if (pl === 'medio') { x = x >= 540 ? 860 : 220; y = 2160; s = 1.5; paso = -1; }
  else if (pl === 'grande') { x = x >= 540 ? 790 : 290; y = 1900; s = 1.15; }
  else if (pl === 'asoma-der' || pl === 'asoma-izq') { const der = pl === 'asoma-der', f = campF(t), k = ease(cl((t - f.a) / 0.6)); x = der ? 1140 + (1 - k) * 500 : -60 - (1 - k) * 500; y = 1760; s = 1.5; rot = der ? -0.42 : 0.42; dir = der ? -1 : 1; paso = -1; }
  X.save(); X.translate(x, y); X.rotate(rot); X.scale(s * dir, s);
  if (!pl || pl === 'pequena' || pl === 'grande') sombraSuelo(0, 0, 120, 0.28);"""
for path in sys.argv[1:]:
    s = open(path).read()
    if 'function campPlano' in s: print('ya', path); continue
    assert VIEJO in s, path
    s = s.replace(VIEJO, NUEVO, 1)
    s = s.replace("X.beginPath(); X.ellipse(-30, -548, 40, 22, 0.4, 0, Math.PI * 2); X.fill();", "X.beginPath(); X.ellipse(-24, -558, 40, 15, 0.28, 0, Math.PI * 2); X.fill();", 1)
    s = s.replace("function escComparte(f, t) { degradado(M.verde, M.profundo); campesina(860, 1860, 'llama', t, 0.75, -1); }", "let CAMP_FIJA = false;\nfunction escComparte(f, t) { degradado(M.verde, M.profundo); CAMP_FIJA = true; campesina(860, 1860, 'llama', t, 0.75, -1); CAMP_FIJA = false; }", 1)
    s = s.replace("  campesina(920, 1880, t > cuando(f, palCTA(), 0.7) ? 'senala' : 'llama', t, 0.6, -1);", "  CAMP_FIJA = true; campesina(920, 1880, t > cuando(f, palCTA(), 0.7) ? 'senala' : 'llama', t, 0.6, -1); CAMP_FIJA = false;", 1)
    open(path, 'w').write(s); print('ok', path)
