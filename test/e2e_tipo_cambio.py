#!/usr/bin/env python3
"""Prueba en navegador real de los tipos de cambio compartidos por la organización (opciones A y B):
dos usuarios ven los mismos valores, fecha y fuente, avisos de valor de ejemplo y desactualizado,
historial, roles, informes y el paso de los valores viejos de cada usuario.  Uso: python3 test/e2e_tipo_cambio.py"""
import os, subprocess, time, json, sqlite3, tempfile, signal, urllib.request, datetime
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-tc.sqlite')
URL = 'http://localhost:3300'
SHOTS = os.environ.get('SHOTS', '')
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3300', PUBLIC_URL=URL), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
for _ in range(50):
    try: urllib.request.urlopen(URL + '/salud', timeout=1); break
    except Exception: time.sleep(0.1)
ok = []
def check(c, m):
    print(('  ✔ ' if c else '  ✖ ') + m); ok.append(c)
    if not c: raise SystemExit('FALLÓ: ' + m)
def q(sql, p=()):
    c = sqlite3.connect(DBF); r = c.execute(sql, p).fetchall(); c.close(); return r
def submit(pg): pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(900)
def bell(pg):
    pg.locator('[data-act=bell]').click(); pg.wait_for_timeout(250); t = pg.locator('#ndrop').inner_text(); pg.locator('[data-act=bell]').click(); pg.wait_for_timeout(150); return t
hoy = datetime.date.today().isoformat()
errors = []
try:
  with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ca = br.new_context(viewport={'width': 1300, 'height': 900}); pa = ca.new_page()
    pa.on('pageerror', lambda e: errors.append(str(e)))
    pa.goto(URL); pa.get_by_role('button', name='Crear una cuenta nueva').click()
    pa.fill('#nm', 'Ana Admin'); pa.fill('#em', 'ana@example.com'); pa.fill('#pw', 'clave-segura-1'); pa.fill('#pw2', 'clave-segura-1')
    pa.get_by_role('button', name='Crear cuenta e ingresar').click(); pa.wait_for_timeout(700)
    # valores viejos guardados por usuario (como en la versión anterior): deben pasar a la organización
    pa.evaluate("""fetch('/api/preferencias',{method:'PUT',headers:{'X-iPatrimonio':'1','Content-Type':'application/json'},body:JSON.stringify({datos:{pais:'Paraguay',auto:true,rates:{PYG:1,USD:7290,EUR:8600}}})})""")
    pa.wait_for_timeout(400); pa.reload(); pa.wait_for_timeout(1500)
    r = q("SELECT moneda, valor, fuente FROM tipos_cambio")
    check(r == [('USD', 7290, 'Valor anterior')], 'el valor viejo del dólar pasó a la organización (el euro era el de ejemplo y no se pasa): %s' % r)
    pa.get_by_text('Crear mi primer patrimonio').click(); pa.fill('#f-name', 'Familia Gómez'); submit(pa)
    pa.evaluate("location.hash='activos'"); pa.wait_for_timeout(400)
    pa.locator('.view [data-act=new][data-k=a]').first.click()
    pa.fill('#f-name', 'Departamento en Miami'); pa.select_option('#f-cat', 'inmueble'); pa.select_option('#f-cur', 'USD'); pa.fill('#f-value', '100000'); pa.fill('#f-owner', 'Ana'); submit(pa)
    pa.locator('.view [data-act=new][data-k=a]').first.click()
    pa.fill('#f-name', 'Cuenta en euros'); pa.select_option('#f-cat', 'cuenta'); pa.select_option('#f-cur', 'EUR'); pa.fill('#f-value', '1000'); pa.fill('#f-owner', 'Ana'); submit(pa)

    print('Avisos y estado')
    t = bell(pa)
    check('Tipo de cambio de ejemplo: Euro' in t, 'la campana avisa que el euro usa un valor de ejemplo')
    check('Dólar' not in t, 'el dólar (cargado hace poco) no tiene aviso')
    check(pa.locator('#tcbtn').is_visible() and 'Tipo de cambio' in pa.locator('#tcbtn').inner_text(), 'el botón dice «Tipo de cambio» con la letra grande')
    pa.locator('#tcbtn').click(); pa.wait_for_timeout(300)
    m = pa.locator('#mf').inner_text()
    check('Monedas que usa en sus patrimonios' in m and 'mismos para todo su equipo' in m, 'la ventana explica que la tabla es de toda la organización')
    check(pa.locator('.tc-r[data-m=USD]').count() == 1 and pa.locator('.tc-r[data-m=EUR]').count() == 1 and pa.locator('.tc-sec ~ .tc-r').count() == 2, 'muestra primero las monedas en uso (dólar y euro)')
    check('Valor de ejemplo' in pa.locator('.tc-r[data-m=EUR]').inner_text(), 'el euro dice «Valor de ejemplo, sin fecha»')
    check('Al día' in pa.locator('.tc-r[data-m=USD]').inner_text() and 'Valor anterior' in pa.locator('#tc-s-USD').inner_text(), 'el dólar dice «Al día» y su fuente «Valor anterior»')
    if SHOTS: pa.locator('#mf').screenshot(path=os.path.join(SHOTS, 'tc-modal.png'))

    print('Cargar valores')
    pa.fill('#tc-v-USD', '7350')
    check(pa.locator('#tc-d-USD').input_value() == hoy, 'al cambiar el valor, la fecha se pone sola en hoy')
    pa.select_option('#tc-s-USD', 'BCP')
    pa.fill('#tc-v-EUR', '8450'); pa.fill('#tc-d-EUR', (datetime.date.today() - datetime.timedelta(days=20)).isoformat()); pa.select_option('#tc-s-EUR', 'Banco')
    pa.fill('#f-tcav', '10')
    submit(pa)
    r = dict((m, (v, f, s)) for m, v, f, s in q("SELECT moneda, valor, fecha, fuente FROM tipos_cambio"))
    check(r['USD'] == (7350, hoy, 'BCP') and r['EUR'][0] == 8450 and r['EUR'][2] == 'Banco', 'valores, fechas y fuentes guardados en la base de la organización')
    check(q("SELECT COUNT(*) FROM tipos_cambio_hist WHERE moneda='USD'")[0][0] == 2, 'el historial del dólar tiene el valor anterior y el nuevo')
    check(any('Actualizó los tipos de cambio' in x[0] for x in q("SELECT texto FROM historial")), 'queda anotado en el historial general')
    kp = pa.locator('.view .kpi').nth(1).inner_text()
    check('743.450.000' in kp, 'los totales usan los valores nuevos: 100.000 × 7.350 + 1.000 × 8.450 = 743.450.000 (%s)' % kp.split('\n')[1])
    t = bell(pa)
    check('Tipo de cambio desactualizado: Euro' in t and 'hace 20 días' in t, 'la campana avisa que el euro tiene 20 días (más de 10)')
    pa.locator('[data-act=bell]').click(); pa.wait_for_timeout(200); pa.locator('#ndrop [data-v=tipocambio]').first.click(); pa.wait_for_timeout(300)
    check(pa.locator('.tc-r').count() > 0, 'tocar el aviso abre la tabla de tipos de cambio')
    pa.locator('.tc-r[data-m=USD] [data-act=tchist]').click(); pa.wait_for_timeout(600)
    h = pa.locator('#tch-b').inner_text()
    check('7.350' in h and '7.290' in h and 'BCP' in h and 'Ana Admin' in h, 'el historial muestra los dos valores, la fuente y quién los cargó')
    if SHOTS: pa.locator('#mf').screenshot(path=os.path.join(SHOTS, 'tc-historial.png'))
    pa.locator('[data-act=tcvolver]').click(); pa.wait_for_timeout(300)
    pa.fill('#tc-v-USD', '0'); submit(pa)
    check('mayor que cero' in pa.locator('#e-tc-v-USD').inner_text(), 'no acepta un tipo de cambio en cero')
    pa.locator('[data-act=mclose2]').click()

    print('Informes')
    pa.evaluate("location.hash='informes'"); pa.wait_for_timeout(500)
    t = pa.locator('#view').inner_text()
    check('Tipos de cambio usados' in t and 'US$ = Gs. 7.350 (BCP' in t, 'los informes dicen qué tipo de cambio se usó y de qué fecha')

    print('Otra persona del mismo equipo')
    pa.evaluate("""fetch('/api/usuarios',{method:'POST',headers:{'X-iPatrimonio':'1','Content-Type':'application/json'},body:JSON.stringify({name:'Leo Lector',email:'leo@example.com',role:'Lector',password:'clave-segura-3'})})""")
    pa.wait_for_timeout(500)
    cl = br.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); pl = cl.new_page()
    pl.on('pageerror', lambda e: errors.append(str(e)))
    pl.goto(URL); pl.fill('#em', 'leo@example.com'); pl.fill('#pw', 'clave-segura-3'); pl.get_by_role('button', name='Ingresar').click(); pl.wait_for_timeout(1500)
    kp2 = pl.locator('.view .kpi').nth(1).inner_text()
    check('743.450.000' in kp2, 'el lector ve exactamente los mismos totales que la administradora')
    pl.locator('#tcbtn').tap(); pl.wait_for_timeout(300)
    check(pl.locator('#tc-v-USD').is_disabled() and 'no cambiarlos' in pl.locator('#mf').inner_text(), 'el lector ve los tipos de cambio pero no puede cambiarlos')
    check(pl.evaluate("document.documentElement.scrollWidth") <= 391, 'en el celular la ventana no se desborda')
    if SHOTS: pl.screenshot(path=os.path.join(SHOTS, 'tc-celular.png'), full_page=True)
    cl.close(); ca.close(); br.close()
    check(not errors, 'sin errores' + ('' if not errors else ': ' + '; '.join(errors[:3])))
finally:
    srv.send_signal(signal.SIGTERM); srv.wait(5)
print('\n%d/%d correctas' % (sum(ok), len(ok)))
