# Robot de fotos reales: baja fotos de Wikimedia Commons (licencias libres), las recorta,
# arma la vista previa para compartir el enlace (img/og.jpg) y los íconos de la app.
# Vibras Positivas HM · Taller Pro
import json, io, os, sys, urllib.request, urllib.parse
from PIL import Image, ImageDraw, ImageFont, ImageOps

UA = {'User-Agent': 'VibrasPositivasHM-TallerPro/1.0 (haroldco45@users.noreply.github.com)'}
SITIO = os.environ.get('SITIO', 'taller-pro-vibras.netlify.app')
LICENCIAS_OK = ('cc0', 'public domain', 'cc by', 'cc-by', 'pdm', 'no restrictions')

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()

def api(params):
    params.update(format='json', formatversion=2)
    return json.loads(get('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(params)))

def candidatos(q, n=20):
    d = api(dict(action='query', generator='search', gsrsearch=q + ' filetype:bitmap', gsrnamespace=6, gsrlimit=n,
                 prop='imageinfo', iiprop='url|size|mime|extmetadata', iiurlwidth=2000))
    return sorted(d.get('query', {}).get('pages', []), key=lambda p: p.get('index', 99))

def info_archivo(nombre):
    d = api(dict(action='query', titles='File:' + nombre, prop='imageinfo', iiprop='url|size|mime|extmetadata', iiurlwidth=2000))
    return d['query']['pages']

fotos = json.load(open('fotos.json'))
creditos = {}
try:
    creditos = json.load(open('img/creditos.json'))
except Exception:
    pass
usados = set(v['archivo'] for v in creditos.values() if isinstance(v, dict) and v.get('archivo'))
os.makedirs('img', exist_ok=True)
forzar = os.environ.get('FORZAR') == '1'

for clave, c in fotos.items():
    if clave.startswith('_'):
        continue
    if not forzar and os.path.exists(f'img/{clave}.jpg') and clave in creditos and not c.get('archivo') and not creditos[clave].get('respaldo'):
        continue
    if c.get('archivo') and creditos.get(clave, {}).get('archivo') == 'File:' + c['archivo'] and os.path.exists(f'img/{clave}.jpg'):
        continue
    usados.discard(creditos.get(clave, {}).get('archivo'))
    try:
        pages = info_archivo(c['archivo']) if c.get('archivo') else candidatos(c['buscar'])
    except Exception as e:
        print('fallo búsqueda', clave, e, file=sys.stderr); continue
    salto = int(c.get('saltar', 0)); ok = False
    for p in pages:
        ii = (p.get('imageinfo') or [{}])[0]
        if ii.get('mime') not in ('image/jpeg', 'image/png') or ii.get('width', 0) < 800:
            continue
        meta = ii.get('extmetadata', {})
        lic = (meta.get('LicenseShortName', {}).get('value') or '').lower()
        if not any(x in lic for x in LICENCIAS_OK) or 'nc' in lic.split() or '-nc' in lic or ' nd' in lic or '-nd' in lic:
            continue
        if p['title'] in usados:
            continue
        if salto:
            salto -= 1; continue
        try:
            im = Image.open(io.BytesIO(get(ii.get('thumburl') or ii['url']))).convert('RGB')
        except Exception as e:
            print('fallo', p['title'], e); continue
        im = ImageOps.fit(im, (c['ancho'], c['alto']), Image.LANCZOS, centering=(0.5, 0.45))
        im.save(f'img/{clave}.jpg', quality=82, optimize=True, progressive=True)
        creditos[clave] = {'archivo': p['title'], 'pagina': ii.get('descriptionurl'),
                           'autor': (meta.get('Artist', {}).get('value') or '')[:300],
                           'licencia': meta.get('LicenseShortName', {}).get('value')}
        usados.add(p['title']); ok = True
        print(clave, '<-', p['title']); break
    if not ok:
        print('SIN FOTO para', clave, file=sys.stderr)

# Respaldo: ninguna foto queda vacía (se recorta una foto buena ya bajada)
RESPALDO = ['hero2', 'motor', 'hero1', 'hero3', 'panel', 'galeria1', 'motos', 'aceite', 'paso3', 'galeria4']
buenas = [k for k in RESPALDO if os.path.exists(f'img/{k}.jpg') and k in creditos]
for i, (clave, c) in enumerate([x for x in fotos.items() if not x[0].startswith('_')]):
    if os.path.exists(f'img/{clave}.jpg') or not buenas:
        continue
    src = buenas[i % len(buenas)]
    im = ImageOps.fit(Image.open(f'img/{src}.jpg').convert('RGB'), (c['ancho'], c['alto']), Image.LANCZOS)
    im.save(f'img/{clave}.jpg', quality=82, optimize=True, progressive=True)
    creditos[clave] = dict(creditos[src]); creditos[clave]['respaldo'] = True
    print(clave, '<- respaldo', src)

json.dump(creditos, open('img/creditos.json', 'w'), ensure_ascii=False, indent=1)

# ---------- Vista previa para compartir el enlace (1200x630) ----------
def fuente(url, tam):
    try:
        return ImageFont.truetype(io.BytesIO(get(url)), tam)
    except Exception:
        return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', tam)

BARLOW = 'https://github.com/google/fonts/raw/main/ofl/barlowcondensed/BarlowCondensed-ExtraBold.ttf'
BARLOW_M = 'https://github.com/google/fonts/raw/main/ofl/barlowcondensed/BarlowCondensed-SemiBold.ttf'
HEROE = next((f'img/{k}.jpg' for k in ('hero1', 'hero2', 'motor') if os.path.exists(f'img/{k}.jpg')), None)
if HEROE:
    base = Image.open(HEROE).convert('RGB')
    og = ImageOps.fit(base, (1200, 630), Image.LANCZOS)
    sombra = Image.new('L', (1200, 630)); ds = ImageDraw.Draw(sombra)
    for x in range(1200):
        ds.line([(x, 0), (x, 630)], fill=int(248 * max(0, 1 - x / 1000) ** 0.6))
    og = Image.composite(Image.new('RGB', (1200, 630), (13, 16, 21)), og, sombra)
    d = ImageDraw.Draw(og)
    d.rectangle((0, 0, 1200, 10), fill=(255, 122, 26))
    f1 = fuente(BARLOW, 128); f2 = fuente(BARLOW_M, 44); f3 = fuente(BARLOW_M, 32)
    d.text((60, 70), 'TALLER', font=f1, fill=(240, 244, 248))
    d.text((60, 190), 'PRO', font=f1, fill=(255, 122, 26))
    d.text((62, 335), 'Órdenes · Repuestos · Mecánicos · Caja', font=f2, fill=(233, 238, 245))
    d.text((62, 390), 'Tu taller de mecánica en el celular', font=f2, fill=(255, 160, 87))
    w = d.textlength(SITIO, font=f3)
    d.rounded_rectangle((60, 478, 60 + w + 52, 538), 30, fill=(255, 122, 26))
    d.text((86, 484), SITIO, font=f3, fill=(22, 10, 0))
    d.text((62, 560), 'Vibras Positivas HM', font=f3, fill=(154, 166, 182))
    og.save('img/og.jpg', quality=86, optimize=True)

# ---------- Íconos: foto real con marco naranja ----------
src = 'img/motor.jpg' if os.path.exists('img/motor.jpg') else ('img/hero1.jpg' if os.path.exists('img/hero1.jpg') else None)
if src:
    for n in (192, 512):
        ic = ImageOps.fit(Image.open(src).convert('RGB'), (n, n), Image.LANCZOS)
        dd = ImageDraw.Draw(ic); w = max(5, n // 22)
        dd.rectangle((0, 0, n - 1, n - 1), outline=(255, 122, 26), width=w)
        ic.save(f'img/icono-{n}.png', optimize=True)
print('listo')
