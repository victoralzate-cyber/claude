#!/usr/bin/env python3
"""Imports the website pages written for GHL "Code" elements into crm/site/.

Usage:  python3 crm/site/tools/importar.py <archivo.txt>

What it does, page by page:
  * splits the file at each "TONY VALDES LOANS · <PÁGINA>" header comment;
  * moves every embedded base64 image to site/assets/img/<hash>.<ext> (deduplicated);
  * moves every inline <script> to site/assets/js/<page>.js (the app's security policy blocks inline scripts);
  * sends the contact form to the CRM (/api/public/web-lead) instead of the GHL webhook;
  * rewrites internal links (/, /inversionistas, /terminos…) to live under BASE;
  * wraps the fragment in a complete HTML document with title, description and favicon.
Run it again whenever the pages change; it overwrites the generated files.
"""
import base64, hashlib, html, json, os, re, sys

BASE = '/web'  # where the site is published on the temporary domain; '' once it lives at the domain root
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = {  # header text / form origin -> output name
    'TÉRMINOS': 'terminos', 'POLÍTICA DE PRIVACIDAD': 'privacidad',
    'web-inicio': 'inicio', 'web-inversionistas': 'inversionistas', 'web-realtors': 'realtors', 'web-primeros-compradores': 'primeros-compradores',
}
SITE_PAGES = ['inversionistas', 'realtors', 'primeros-compradores', 'terminos', 'privacidad']


def split_pages(text):
    parts = re.split(r'(?m)^(?=<!-- ===== TONY VALDES LOANS · )', text)
    out = []
    for p in parts:
        if not p.strip():
            continue
        head = p.split('\n', 1)[0]
        name = next((v for k, v in PAGES.items() if k in head), None)
        if not name:
            m = re.search(r"origen:'(web-[a-z-]+)'", p)
            name = PAGES.get(m.group(1)) if m else None
        if not name:
            raise SystemExit(f'No reconozco la página que empieza con: {head[:90]}')
        out.append((name, p))
    return out


def extract_images(src, img_dir):
    def repl(m):
        mime, data = m.group(1), m.group(2)
        raw = base64.b64decode(data)
        ext = {'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'image/gif': 'gif'}.get(mime, 'bin')
        name = f'{hashlib.sha256(raw).hexdigest()[:12]}.{ext}'
        path = os.path.join(img_dir, name)
        if not os.path.exists(path):
            with open(path, 'wb') as f:
                f.write(raw)
        return f'{BASE}/assets/img/{name}'
    return re.sub(r'data:(image/[a-z+]+);base64,([A-Za-z0-9+/=]+)', repl, src)


def rewrite_links(src):
    pages = '|'.join(map(re.escape, SITE_PAGES))
    # href="/" and href="/#anchor"  (also inside JSON strings: href=\"/\")
    src = re.sub(r'href=(\\?")/(#[^"\\]*)?(\\?")', lambda m: f'href={m.group(1)}{BASE or "/"}{m.group(2) or ""}{m.group(3)}', src)
    src = re.sub(rf'href=(\\?")/({pages})(?=[#"\\?])', lambda m: f'href={m.group(1)}{BASE}/{m.group(2)}', src)
    return fix_options(src)


def fix_options(src):
    # Two different investor options shared one value; each now feeds its own flow in the CRM.
    return re.sub(r'value="Invertir: Multifamily o nueva construcción">(\s*)Nueva construcción',
                  r'value="Invertir: Nueva construcción">\1Nueva construcción', src)


FORM_SEND = re.compile(r"fetch\(GHL_WEBHOOK,\{method:'POST',mode:'no-cors',keepalive:true,body:new URLSearchParams\(payload\)\}\)\s*\.then\(showSuccess,showSuccess\);?")


def wire_form(js):
    js = re.sub(r"var GHL_WEBHOOK='[^']*';", "var GHL_WEBHOOK='/api/public/web-lead';", js)
    js = js.replace("if(GHL_WEBHOOK.indexOf('http')===0){", 'if(GHL_WEBHOOK){')
    js, n = FORM_SEND.subn('TVLCRM.send(payload,showSuccess,form);', js)
    return js, n


def write_page(name, src, js):
    """Wraps a page fragment in a complete HTML document and writes site/<name>.html. Returns its size."""
    m = re.search(r'"es"\s*:\s*\{.*?"_title"\s*:\s*"((?:[^"\\]|\\.)*)".*?"_desc"\s*:\s*"((?:[^"\\]|\\.)*)"', js, flags=re.S)
    title = json.loads(f'"{m.group(1)}"') if m else {'terminos': 'Términos y Condiciones', 'privacidad': 'Política de Privacidad'}.get(name, 'Tony Valdes Loans')
    if 'Tony Valdes' not in title:
        title += ' | Tony Valdes Loans'
    desc = json.loads(f'"{m.group(2)}"') if m else 'Tony Valdes Loans: préstamos hipotecarios para comprar, refinanciar e invertir en Estados Unidos.'
    doc = f'''<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:type" content="website">
<meta property="og:image" content="/brand/logo.png">
<meta name="theme-color" content="#03002E">
<link rel="icon" type="image/png" href="/brand/favicon-64.png">
<link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">
<style>html,body{{margin:0;padding:0}}</style>
</head>
<body data-page="web-{name}">
{src.strip()}
<script src="{BASE}/assets/js/tvl-crm.js"></script>
<script src="{BASE}/assets/js/{name}.js"></script>
</body>
</html>
'''
    with open(os.path.join(ROOT, f'{name}.html'), 'w', encoding='utf-8') as f:
        f.write(doc)
    return len(doc)


def main(path):
    text = open(path, encoding='utf-8').read().replace('\r\n', '\n')
    img_dir, js_dir = os.path.join(ROOT, 'assets', 'img'), os.path.join(ROOT, 'assets', 'js')
    os.makedirs(img_dir, exist_ok=True)
    os.makedirs(js_dir, exist_ok=True)
    report = []
    for name, src in split_pages(text):
        src = re.sub(r'^<!-- ===== TONY VALDES LOANS[^\n]*-->\n', '', src)
        src = extract_images(src, img_dir)
        src = rewrite_links(src)
        scripts = re.findall(r'<script>(.*?)</script>', src, flags=re.S)
        js = '\n;\n'.join(s.strip() for s in scripts)
        js, wired = wire_form(js)
        src = re.sub(r'\s*<script>.*?</script>', '', src, flags=re.S)
        with open(os.path.join(js_dir, f'{name}.js'), 'w', encoding='utf-8') as f:
            f.write(f'/* Generado por site/tools/importar.py desde la página "{name}". */\n{js}\n')
        size = write_page(name, src, js)
        report.append((name, size, len(scripts), wired))
    print('Páginas generadas:')
    for name, size, n_js, wired in report:
        print(f'  {name:22} {size/1024:7.1f} KB · {n_js} script(s) · formulario conectado: {"sí" if wired else "—"}')
    print(f'Imágenes únicas: {len(os.listdir(img_dir))}')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(sys.argv[1])
