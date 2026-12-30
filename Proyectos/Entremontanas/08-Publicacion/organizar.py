# Arma 08-Publicacion/ en el orden del calendario del CMO (02-Oferta-y-Copy/PLAN-CONTENIDO-30-DIAS.md):
# una carpeta por semana, cada pieza numerada por día con su copy al lado. Uso: python3 organizar.py
import json, os, shutil, glob
R = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); OUT = os.path.join(R, '08-Publicacion')
C = json.load(open(os.path.join(R, '07-Copys', 'copys.json')))
V = os.path.join(R, '04-Videos'); K = os.path.join(R, '06-Carruseles')
MITO = {1: 'serie-01-agua-hirviendo', 2: 'serie-02-azucar', 3: 'serie-03-recoleccion', 4: 'serie-04-altura', 5: 'mito-05-flat', 6: 'serie-06-proceso',
        7: 'serie-07-fruta', 8: 'serie-08-igual', 9: 'serie-09-molido', 10: 'serie-10-nevera'}
ESC = {i: d for i, d in enumerate(sorted(os.path.basename(x) for x in glob.glob(V + '/escuela-0*')), 1)}
CAR = {int(os.path.basename(x)[9:11]): os.path.basename(x) for x in glob.glob(K + '/carrusel-[0-9]*') if os.path.isdir(x)}
def m(n): return ('reel', f'Mito{n:02d}', MITO[n], C['mitos'][n - 1])
def e(n): return ('reel', f'Escuela{n:02d}', ESC[n], C['escuela'][n - 1])
def k(n): return ('carrusel', f'Carrusel{n:02d}', CAR[n], next((c for c in C['carruseles'] if c.get('num') == n), None) or C['carruseles'][n - 1])
def r(n): return ('reel', f'Real{n:02d}', ['real-01-arbol-a-taza', 'real-02-tueste'][n - 1], C['reales'][n - 1])
def tn(n): return ('reel', f'Tendencia{n:02d}', sorted(os.path.basename(x) for x in glob.glob(V + '/tendencia-[0-9][0-9]-*'))[n - 1], C['tendencias'][n - 1])
def g(n): return ('reel', f'Regalo{n:02d}', sorted(os.path.basename(x) for x in glob.glob(V + '/regalo-0*'))[n - 1], C['regalos'][n - 1])
def rs(n): return ('reel', f'Resumen{n:02d}', sorted(os.path.basename(x) for x in glob.glob(V + '/resumen-0*'))[n - 1], C['resumenes'][n - 1])
def rc(n): return ('reel', f'Receta{n:02d}', sorted(os.path.basename(x) for x in glob.glob(V + '/receta-0*'))[n - 1], C['recetas'][n - 1])
def cf(n): return ('reel', f'Cafeteria{n:02d}', sorted(os.path.basename(x) for x in glob.glob(V + '/cafeteria-0*'))[n - 1], C['cafeteria'][n - 1])
def cl(n): return ('reel', f'Club{n:02d}', sorted(os.path.basename(x) for x in glob.glob(V + '/club-0*'))[n - 1], C['club'][n - 1])
def es(n): return ('reel', f'Especial{n:02d}', sorted(os.path.basename(x) for x in glob.glob(V + '/especial-0*'))[n - 1], C['especiales'][n - 1])
def p(t): return ('pendiente', t, None, None)
DIAS = ['1-Lun', '2-Mar', '3-Mie', '4-Jue', '5-Vie', '6-Sab', '7-Dom']
SEM = {
 # temporada: publicar ya, del miércoles 16 al domingo 20 de diciembre, antes de retomar el plan
 'Especial-Navidad': [None, None, g(1), None, k(11), None, g(2)],
 # temporada: recetas para las fiestas, miércoles 23, viernes 25 y domingo 27 de diciembre
 'Especial-Recetas': [None, None, rc(1), None, k(12), None, rc(2)],
 # temporada: jueves 31 de diciembre (buenos deseos) y viernes 1 de enero (propósitos 2027)
 'Especial-Ano-Nuevo': [None, None, None, es(1), k(15), None, None],
 'Semana-1': [m(5), tn(1), k(2), e(7), r(1), tn(2), m(10)],
 'Semana-2': [e(8), tn(3), k(1), m(2), r(2), tn(4), e(5)],
 'Semana-3': [e(9), tn(5), k(10), m(7), p('REAL Cosecha'), tn(6), e(1)],
 'Semana-4': [m(4), tn(7), k(7), e(4), p('REAL Empaque de un pedido'), rs(1), m(1)],
 # mes 2: el material de reserva, en el mismo ritmo (lunes, miércoles, jueves, domingo); martes, viernes y sábado quedan para piezas nuevas
 'Semana-5': [m(9), cf(1), k(3), e(2), p('REAL C.A.F.E. Practices (cuando llegue el certificado)'), k(13), m(8)],
 'Semana-6': [e(3), cf(2), k(5), m(6), None, tn(8), e(6)],
 # CLUB: publicar solo cuando el Club esté activo (margen validado y entrega mensual garantizada)
 'Semana-7': [m(3), cl(1), k(6), None, tn(9), k(14), tn(11)],
 'Semana-8': [None, tn(10), k(4), tn(12), None, k(16), k(8)],
 'Semana-9': [None, tn(13), None, tn(15), None, tn(14), None],
 'Semana-10': [None, tn(16), None, tn(17), None, tn(18), None],
 'Semana-11': [None, tn(19), None, tn(20), None, tn(21), None],
 'Semana-12': [None, tn(22), None, None, None, None, None],
}
if os.path.exists(OUT):
    for x in os.listdir(OUT):
        if x.startswith(('Semana-', 'Especial-')): shutil.rmtree(os.path.join(OUT, x))
idx = ['# Orden de publicación · Entremontañas', '', 'Según el calendario del Director CMO (02-Oferta-y-Copy/PLAN-CONTENIDO-30-DIAS.md). Semanas 1–4: mes 1. Semanas 5–8: material de reserva para el mes 2.',
       'Cada pieza trae su copy en un .txt con el mismo nombre (y su carátula -caratula.png cuando la tiene). Los carruseles son carpetas: sube las láminas en orden (slide-01, slide-02…).', '']
listo = pend = 0; orden = []
for sem, dias in SEM.items():
    os.makedirs(os.path.join(OUT, sem)); idx += [f'## {sem.replace("-", " ")}', '', '| Día | Pieza | Palabra |', '|---|---|---|']
    for dia, it in zip(DIAS, dias):
        if it is None: continue
        tipo, nom, carp, cp = it; dn = dia.split('-')[1]
        if tipo == 'pendiente':
            idx.append(f'| {dn} | {nom} (pendiente por producir) | — |'); pend += 1; orden.append({'semana': sem, 'dia': dn, 'tipo': 'Pendiente', 'titulo': nom, 'archivo': '', 'texto': [], 'hashtags': ''}); continue
        slug = 'cafe-oscuro' if carp == 'mito-05-flat' else carp.split('-', 2)[2]
        base = f'{dia}-{tipo.upper()}-{nom}-{slug}'; dst = os.path.join(OUT, sem, base)
        if tipo == 'reel':
            src = [f for f in glob.glob(os.path.join(V, carp, 'Entremontanas-*.mp4'))][0]; shutil.copy(src, dst + '.mp4')
            if os.path.exists(os.path.join(V, carp, 'caratula.png')): shutil.copy(os.path.join(V, carp, 'caratula.png'), dst + '-caratula.png')
        else:
            shutil.copytree(os.path.join(K, carp, 'slides'), dst)
        txt = '\n'.join(cp['texto']) + '\n\n' + cp['hashtags'] + '\n'
        open(dst + '.txt', 'w').write(txt)
        orden.append({'semana': sem, 'dia': dn, 'tipo': tipo.capitalize(), 'titulo': cp['titulo'], 'archivo': f'{sem}/{base}' + ('.mp4' if tipo == 'reel' else '/'), 'texto': cp['texto'], 'hashtags': cp['hashtags'], 'palabra': cp.get('palabra', 'ORIGEN')})
        idx.append(f'| {dn} | {tipo.capitalize()} · {cp["titulo"]} (`{base}`) | {cp.get("palabra", "ORIGEN")} |'); listo += 1
    idx.append('')
idx += [f'**Listas: {listo} piezas · Pendientes por producir: {pend}.**', '', 'Cada pieza pide la palabra de su guía (FRIO, PREPARACION, CATA, REGALO, RECETAS) u ORIGEN para la tienda: el bot debe aceptarlas con y sin tilde.']
open(os.path.join(OUT, 'ORDEN-DE-PUBLICACION.md'), 'w').write('\n'.join(idx) + '\n')
json.dump(orden, open(os.path.join(OUT, 'orden.json'), 'w'), ensure_ascii=False, indent=1)
print('listo', listo, 'pendientes', pend)
