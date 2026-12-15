#!/usr/bin/env python3
"""Imports the landing funnels and webinars written for GHL "Code" elements into crm/site/.

Usage:  python3 -I crm/site/tools/importar_landings.py <carpeta>

<carpeta> holds one file per page, named with the page's GHL path (for example
primeros-compradores-webinar.html), each with the code pasted in its GHL "Code" element.

What it does, page by page:
  * gives each page its own address under /web (see PAGES) and fixes every link between the pages;
  * moves the embedded base64 images to site/assets/img and the inline script to site/assets/js;
  * sends every form to the CRM (/api/public/web-lead) instead of the GHL webhook;
  * replaces the GHL calendars with the CRM booking page (/agendar), which then shows the "cita" page;
  * webinars: the date, the replay and the WhatsApp group come from the website panel, and the Zoom link
    is no longer in the page: the "sala" asks the CRM for it with the registrant's personal link.
Run it again whenever the pages change; it overwrites the generated files.
"""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # -I leaves the tools folder out
from importar import BASE, ROOT, extract_images, write_page

# GHL path -> address under /web
PAGES = {
    'inversionistas-empresarios-landing': 'inversion-empresarios',
    'inversionistas-empresarios-diagnostico': 'inversion-diagnostico',
    'inversionistas-empresarios-plan': 'inversion-plan',
    'inversionistas-empresarios-cita': 'inversion-cita',
    'masterclass-inversionistas-registro': 'masterclass',
    'masterclass-inversionistas-confirmado': 'masterclass-confirmado',
    'masterclass-inversionistas-sala': 'masterclass-sala',
    'primeros-compradores': 'test-compradores',
    'primeros-compradores-resultado': 'test-compradores-resultado',
    'primeros-compradores-guia': 'compradores-guia',
    'primeros-compradores-cita': 'compradores-cita',
    'primeros-compradores-webinar': 'webinar-compradores',
    'primeros-compradores-webinar-confirmado': 'webinar-compradores-confirmado',
    'primeros-compradores-webinar-sala': 'webinar-compradores-sala',
}
# Other paths the code used for the same pages (some never existed in GHL and gave 404).
ALIASES = {
    'diagnostico-financiamiento': 'inversion-diagnostico',
    'diagnostico-financiamiento-plan': 'inversion-plan',
    'masterclass-inversionistas': 'masterclass',
}
# After booking from a page, the client lands on the "cita confirmada" page of the same funnel.
CITA = {
    'inversion': 'inversion-cita', 'masterclass': 'inversion-cita',
    'test-compradores': 'compradores-cita', 'compradores': 'compradores-cita', 'webinar-compradores': 'compradores-cita',
}
WEBINAR_KEY = {'masterclass': 'masterclass', 'webinar-compradores': 'compradores'}
GHL_CALENDARS = [
    'https://api.leadconnectorhq.com/widget/bookings/calendario-tony-valdes-loans',
    'https://api.leadconnectorhq.com/widget/booking/ThrthngO5Or3QFqeWH0j',
]


def cita_of(page):
    return next(v for k, v in sorted(CITA.items(), key=lambda kv: -len(kv[0])) if page.startswith(k))


def webinar_of(page):
    return next((v for k, v in WEBINAR_KEY.items() if page == k or page.startswith(k + '-')), None)


def rewrite_paths(src):
    paths = {**ALIASES, **PAGES}
    alt = '|'.join(re.escape(p) for p in sorted(paths, key=len, reverse=True))
    src = re.sub(rf'''(['"])/({alt})(?=['"?#\\])''', lambda m: f'{m.group(1)}{BASE}/{paths[m.group(2)]}', src)
    return re.sub(r'https://(?:www\.)?valdesloans\.com/(privacidad|terminos)', rf'{BASE}/\1', src)


def booking(page, sep):
    return f'/agendar?from=web-{page}{sep}next={cita_of(page)}'


def fix_html(src, page):
    src = re.sub(r'\s*<script src="https://link\.msgsndr\.com/js/form_embed\.js"></script>', '', src)
    for cal in GHL_CALENDARS:
        src = re.sub(rf'(<iframe\b[^>]*?)\s(?:scrolling="no"\s)?src="{re.escape(cal)}"', lambda m: f'{m.group(1)} src="{booking(page, "&amp;")}&amp;embed=1"', src)
        src = src.replace(cal, booking(page, '&amp;'))
    return src


FETCH = re.compile(r"fetch\(GHL_WEBHOOK,\{method:'POST',mode:'no-cors',keepalive:true,body:new URLSearchParams\(payload\)\}\)\.then\((\w+),\1\);")


def fix_js(js, page):
    for cal in GHL_CALENDARS:
        js = js.replace(cal, booking(page, '&'))
    js = re.sub(r"\s*var GHL_WEBHOOK='[^']*';", '', js)
    js, sends = FETCH.subn(lambda m: f'TVLCRM.send(payload,{m.group(1)},form);', js)
    js = re.sub(r'\n\s*setTimeout\(go,\d+\);', '', js)  # the CRM answers; no blind redirect
    js = re.sub(r"origen:'[a-z-]+'", f"origen:'web-{page}'", js)
    key = webinar_of(page)
    if key:
        # The date, replay and group come from the panel (the server rewrites this line); never a Zoom link here.
        js = re.sub(r'var EV=\{.*?\};', 'var EV={"start": "", "tz": "America/New_York", "minutes": 60, "zoom": "", "replay": "", "whatsapp_group": ""};', js)
        js = js.replace("function go(){if(!gone){gone=true;location.href=url}}",
                        "function go(j){if(!gone){gone=true;location.href=url+(j&&j.wt?'&t='+encodeURIComponent(j.wt):'')}}")
        # Personal link: remember the registrant's token so the calendar and the "sala" use it.
        js = re.sub(r"(  if\(location\.protocol==='file:'\)\{URLS=[^\n]*\n)",
                    rf"\1  var WT=TVLCRM.webinarToken('{key}'); if(WT) URLS.sala+='?t='+encodeURIComponent(WT);\n", js)
        js = js.replace("if(EV.zoom){zb.href=EV.zoom}else{zb.style.display='none'}",
                        "if(EV.zoom){zb.href=EV.zoom}else{zb.style.display='none'}\n"
                        f"  TVLCRM.webinarJoin('{key}',function(z){{EV.zoom=z;zb.href=z;zb.style.display='';setLang(LANG)}});")
    return js, sends


def main(folder):
    img_dir, js_dir = os.path.join(ROOT, 'assets', 'img'), os.path.join(ROOT, 'assets', 'js')
    os.makedirs(img_dir, exist_ok=True)
    os.makedirs(js_dir, exist_ok=True)
    report = []
    for ghl, page in PAGES.items():
        path = os.path.join(folder, ghl + '.html')
        if not os.path.exists(path):
            raise SystemExit(f'Falta {path}')
        src = open(path, encoding='utf-8').read().replace('\r\n', '\n')
        src = re.sub(r'^<!-- ===== TONY VALDES LOANS[^\n]*-->\n', '', src)
        src = rewrite_paths(extract_images(src, img_dir))
        scripts = re.findall(r'<script>(.*?)</script>', src, flags=re.S)
        js, sends = fix_js('\n;\n'.join(s.strip() for s in scripts), page)
        src = fix_html(re.sub(r'\s*<script>.*?</script>', '', src, flags=re.S), page)
        left = [u for u in ('leadconnectorhq', 'msgsndr', 'zoom.us/j/') if u in src or u in js]
        if left:
            raise SystemExit(f'{page}: quedó una referencia a {", ".join(left)}')
        with open(os.path.join(js_dir, f'{page}.js'), 'w', encoding='utf-8') as f:
            f.write(f'/* Generado por site/tools/importar_landings.py desde la página "{ghl}" de GHL. */\n{js}\n')
        size = write_page(page, src, js)
        report.append((page, size, sends))
    print('Páginas generadas:')
    for page, size, sends in report:
        print(f'  {page:32} {size/1024:7.1f} KB · formulario conectado: {"sí" if sends else "—"}')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(sys.argv[1])
