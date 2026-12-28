#!/usr/bin/env python3
"""Prueba en navegador real de la nota de orden (0 a 100) y del aviso de inactividad para el asesor.
Uso: python3 test/e2e_orden.py   (requiere Playwright para Python y Chrome)"""
import os, re, subprocess, time, json, sqlite3, tempfile, urllib.request, http.cookiejar
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-orden.sqlite')
URL = 'http://localhost:3275'
SHOTS = os.environ.get('SHOTS', '')
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
ENV = dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3275', PUBLIC_URL=URL, SUPERVISORES='asesor@example.com')
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=ENV, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
for _ in range(50):
    try: urllib.request.urlopen(URL + '/salud', timeout=1); break
    except Exception: time.sleep(0.1)

ok = []
def check(c, m):
    print(('  ✔ ' if c else '  ✖ ') + m); ok.append(c)
    if not c: raise SystemExit('FALLÓ: ' + m)
def cliente():
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    return lambda m, p, b=None: json.loads(op.open(urllib.request.Request(URL + p, method=m, data=None if b is None else json.dumps(b).encode(), headers={'x-ipatrimonio': '1', 'content-type': 'application/json'})).read() or b'{}')
def entrar(pg, email):
    pg.goto(URL); pg.wait_for_timeout(400); pg.fill('#em', email); pg.fill('#pw', 'clave-segura-1')
    pg.get_by_role('button', name='Ingresar', exact=True).click(); pg.wait_for_timeout(1400)

PAT = {'name': 'Familia Ejemplo (datos ficticios)', 'caso': 'Familiar', 'pais': 'Paraguay', 'moneda': 'PYG',
       'assets': [{'id': 'a1', 'name': 'Casa', 'cat': 'inmueble', 'cur': 'PYG', 'value': 900000000, 'owner': 'Ana', 'pct': 100, 'country': 'Paraguay'}],
       'liabs': [], 'flows': [], 'risks': [], 'heirs': [], 'seg': []}
errors = []
try:
    c = cliente(); c('POST', '/api/auth/register', {'name': 'Ana Ruiz', 'email': 'ana@example.com', 'password': 'clave-segura-1'})
    c('POST', '/api/modulos/1/instalar', {}); c('PUT', '/api/patrimonios/p1', {'version': 0, 'datos': PAT})
    a = cliente(); a('POST', '/api/auth/register', {'name': 'Asesora', 'email': 'asesor@example.com', 'password': 'clave-segura-1'})
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = br.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True).new_page()
        pg.on('pageerror', lambda e: errors.append(str(e)))

        print('1. La nota de orden')
        entrar(pg, 'ana@example.com')
        g = pg.locator('.sx-next .sx-guia').inner_text()
        n = int(re.search(r'ordenado en (\d+) de 100', g).group(1))
        check(n == 30, 'con un inmueble sin título y nada más, Legacy dice 30 de 100 (dijo %d)' % n)
        check(pg.locator('#orden').count() == 1 and not pg.locator('#orden').is_visible(), 'el detalle de la nota está dentro de «Ver el detalle», cerrado')
        pg.locator('#dashdet > summary').click(); pg.wait_for_timeout(500)
        card = pg.locator('#orden').inner_text()
        check(re.search(r'\b30\s*de 100', card) is not None, 'la tarjeta muestra el mismo 30 de 100')
        check('Lo completás con tu asesor' in card, 'herederos y seguros, que están en un paso cerrado, dicen «Lo completás con tu asesor»')
        check(not any(o in card for o in ['La estrategia', 'La arquitectura', 'El plan financiero', 'La gobernanza']), 'la tarjeta no nombra módulos cerrados')
        check(pg.evaluate('document.documentElement.scrollWidth') <= 392, 'la tarjeta entra en el ancho del celular')
        if SHOTS: pg.locator('#orden').screenshot(path=os.path.join(SHOTS, 'orden-tarjeta.png'))

        print('2. Completar un punto sube la nota')
        pg.locator('#orden button', has_text='Agregar ingreso o gasto').click(); pg.wait_for_timeout(600)
        check(pg.locator('#mf').count() == 1, 'el botón abre el formulario de ingreso o gasto')
        pg.fill('#f-name', 'Sueldo'); pg.fill('#f-amount', '9000000')
        pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(900)
        if pg.locator('#mf').count(): print('    errores:', [x for x in pg.locator('#mf .err').all_inner_texts() if x.strip()])
        pg.goto(URL + '/#dashboard'); pg.wait_for_timeout(800)
        n2 = int(re.search(r'ordenado en (\d+) de 100', pg.locator('.sx-next .sx-guia').inner_text()).group(1))
        check(n2 == 45, 'con el flujo cargado la nota sube a 45 (dio %d)' % n2)

        print('3. El asesor ve las cuentas quietas')
        viejo = time.strftime('%Y-%m-%d %H:%M:%S', time.gmtime(time.time() - 90 * 86400))
        con = sqlite3.connect(DBF); con.execute("UPDATE patrimonios SET actualizado=?", (viejo,)); con.commit(); con.close()
        ap = br.new_context(viewport={'width': 1280, 'height': 900}).new_page()
        ap.on('pageerror', lambda e: errors.append('asesor: ' + str(e)))
        entrar(ap, 'asesor@example.com')
        ap.locator('#wel-sup').click(); ap.wait_for_timeout(900)
        fila = ap.locator('#overlay tr', has_text='ana@example.com').inner_text()
        check(re.search(r'Sin cambios hace (89|90|91) días', fila) is not None, 'la cuenta de Ana aparece marcada: %s' % fila.replace('\n', ' | '))
        check('1 cuenta lleva 60 días o más sin cambios' in ap.locator('#overlay .modal').inner_text(), 'arriba de la lista avisa cuántas cuentas están quietas')
        if SHOTS: ap.screenshot(path=os.path.join(SHOTS, 'orden-asesor.png'))
        br.close()
    check(not errors, 'sin errores de JavaScript: %s' % errors[:3])
    print('\n%d/%d correctas' % (sum(ok), len(ok)))
finally:
    srv.terminate()
