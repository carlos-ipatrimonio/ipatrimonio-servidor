#!/usr/bin/env python3
"""Prueba en navegador real del diseño simple (usuario normal) y de los pasos que abre el asesor.
Recorre en celular: bienvenida → «Empezar mi diagnóstico» → primer bien → panel con 3 cuadros y detalle cerrado,
menú solo con El diagnóstico, el asesor abre el paso 2 y el usuario lo ve.
Uso: python3 test/e2e_simple.py   (requiere Playwright para Python y Chrome)"""
import os, sys, subprocess, time, json, tempfile, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-simple.sqlite')
URL = 'http://localhost:3270'
SHOTS = os.environ.get('SHOTS', '')
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
ENV = dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3270', PUBLIC_URL=URL, SUPERVISORES='asesor@example.com')
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=ENV, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
for _ in range(50):
    try: urllib.request.urlopen(URL + '/salud', timeout=1); break
    except Exception: time.sleep(0.1)

ok = []
def check(c, m):
    print(('  ✔ ' if c else '  ✖ ') + m); ok.append(c)
    if not c: raise SystemExit('FALLÓ: ' + m)
OTROS = ['La estrategia', 'La arquitectura', 'El plan financiero', 'La gobernanza']
def shot(pg, n):
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, n + '.png'))
def registrar(pg, nombre, email):
    pg.goto(URL); pg.wait_for_timeout(500)
    pg.get_by_role('button', name='Crear una cuenta nueva').click(); pg.wait_for_timeout(300)
    pg.fill('#nm', nombre); pg.fill('#em', email); pg.fill('#pw', 'clave-segura-1')
    if pg.locator('#pw2').count(): pg.fill('#pw2', 'clave-segura-1')
    pg.get_by_role('button', name='Crear cuenta e ingresar').click(); pg.wait_for_timeout(1500)
def ver_menu(pg):
    if not pg.locator('#side.open').count(): pg.locator('#menubtn').click(); pg.wait_for_timeout(300)
    t = pg.locator('#side nav').inner_text(); pg.mouse.click(375, 420); pg.wait_for_timeout(300); return t
def ancho(pg): return pg.evaluate('document.documentElement.scrollWidth')

errors = []
try:
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        cel = br.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = cel.new_page()
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and '401' not in m.text and '403' not in m.text and errors.append(m.text))

        print('1. Bienvenida del usuario nuevo')
        registrar(pg, 'Carlos Guzmán', 'carlos@example.com')
        t = pg.locator('#view').inner_text()
        check('Hola, Carlos.' in t and 'Empezar mi diagnóstico' in t, 'saluda y muestra un solo botón grande')
        check(pg.locator('.sx-guia img[src="/brick.jpg"]').count() == 1, 'Brick aparece como guía, en foto chica')
        check(not any(o in pg.locator('body').inner_text() for o in OTROS), 'no nombra los otros módulos')
        check('Un producto de Multicont' in pg.locator('body').inner_text() and pg.locator('img[src="/multicont.png"]').count() >= 1, 'abajo está el logo de Multicont')
        check(pg.locator('.topbrand').inner_text().strip() == 'iPatrimonio', 'arriba dice iPatrimonio')
        check(ancho(pg) <= 392, 'nada se sale del ancho del celular (%d)' % ancho(pg))
        shot(pg, 'simple-1-bienvenida')

        print('2. Empezar mi diagnóstico')
        pg.locator('#sx-start').click(); pg.wait_for_timeout(1200)
        check(pg.locator('#mf').count() == 1, 'se abre directo el formulario del primer bien')
        pg.fill('#f-name', 'Casa de la familia')
        pg.fill('#f-value', '800000000')
        pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(900)
        if pg.locator('#mf').count():
            if SHOTS: pg.screenshot(path=os.path.join(SHOTS, 'form-error.png'), full_page=True)
            print('    errores del formulario:', [x for x in pg.locator('#mf .err').all_inner_texts() if x.strip()])
        check('Casa de la familia' in pg.locator('#view').inner_text(), 'el bien quedó cargado en El diagnóstico')

        print('3. Panel simple')
        pg.goto(URL + '/#dashboard'); pg.wait_for_timeout(900)
        cards = pg.locator('.sx-c').all_inner_texts()
        check(len(cards) == 3 and 'activos' in cards[0] and 'pasivos' in cards[1] and 'neto' in cards[2], 'solo tres cuadros: activos, pasivos y patrimonio neto')
        check('800.000.000' in cards[0], 'el cuadro de activos muestra el bien cargado: %s' % cards[0])
        det = pg.locator('#dashdet')
        check(det.get_attribute('open') is None, '«Ver el detalle» empieza cerrado')
        vis = pg.locator('#view').inner_text()
        check('Indicadores financieros' not in vis and 'Evolución patrimonial' not in vis, 'el detalle no se ve hasta tocarlo')
        check(pg.locator('.sx-guia img[src="/legacy.jpg"]').count() == 1, 'la Señorita Legacy acompaña en el panel')
        for sel in ['#gs', '#tcbtn', '#cursel', '.top .bell']:
            check(not pg.locator(sel).first.is_visible(), 'arriba no aparece %s' % sel)
        check(ancho(pg) <= 392, 'el panel entra en el ancho del celular (%d)' % ancho(pg))
        shot(pg, 'simple-2-panel')
        pg.locator('#dashdet > summary').click(); pg.wait_for_timeout(600)
        vis = pg.locator('#view').inner_text()
        check('Indicadores financieros' in vis and 'NaN' not in vis, 'al tocar «Ver el detalle» se despliega todo, sin errores')
        check(not any(o in vis for o in OTROS), 'el detalle tampoco nombra los otros módulos')
        check(ancho(pg) <= 392, 'el detalle abierto entra en el celular (%d)' % ancho(pg))
        shot(pg, 'simple-3-detalle')
        pg.locator('#dashdet > summary').click(); pg.wait_for_timeout(300)

        print('4. Menú del usuario normal')
        m = ver_menu(pg)
        check('El diagnóstico' in m and 'Paso 2 · lo abre tu asesor' in m, 'el menú muestra El diagnóstico y el paso 2 con candado')
        check(not any(o in m for o in OTROS), 'el menú no nombra los otros módulos: %s' % m.replace('\n', ' | '))
        pg.goto(URL + '/#objetivos'); pg.wait_for_timeout(700)
        check('Este paso todavía no está abierto' in pg.locator('#view').inner_text(), 'si entra por la dirección, le explica que el paso no está abierto')
        r = pg.evaluate("fetch('/api/modulos/2/instalar',{method:'POST',headers:{'x-ipatrimonio':'1','content-type':'application/json'},body:'{}'}).then(r=>r.status)")
        check(r == 403, 'el servidor tampoco deja que el usuario se abra el paso 2 (%s)' % r)

        print('5. El asesor abre el paso 2')
        pc = br.new_context(viewport={'width': 1280, 'height': 900}); ap = pc.new_page()
        ap.on('pageerror', lambda e: errors.append('asesor: ' + str(e)))
        registrar(ap, 'Asesora Multicont', 'asesor@example.com')
        check(ap.locator('#wel-sup').count() == 1, 'el asesor sin patrimonio propio llega a la supervisión desde la bienvenida')
        ap.locator('#wel-sup').click(); ap.wait_for_timeout(900)
        fila = ap.locator('#overlay tr', has_text='carlos@example.com')
        check('1 de 5' in fila.inner_text(), 'la lista muestra 1 de 5 pasos abiertos')
        fila.locator('[data-act=suppaso][data-n="2"]').click(); ap.wait_for_timeout(900)
        check('2 de 5' in ap.locator('#overlay tr', has_text='carlos@example.com').inner_text(), 'después de tocar, figura 2 de 5')
        if SHOTS: ap.screenshot(path=os.path.join(SHOTS, 'simple-4-asesor.png'))
        ap.locator('#overlay tr', has_text='carlos@example.com').locator('[data-act=supver]').click(); ap.wait_for_timeout(1000)
        t = ap.locator('#side nav').inner_text()
        check(all(o in t for o in OTROS), 'mirando la cuenta, el asesor ve los cinco módulos')
        check(ap.locator('#gs').is_visible() and ap.locator('#tcbtn').is_visible(), 'el asesor ve la barra completa')
        check('Abrir el paso 3' in ap.locator('.demo-bar').inner_text(), 'en la franja de supervisión puede abrir el paso 3')

        print('6. El usuario ve el paso 2')
        pg.goto(URL + '/#dashboard'); pg.reload(); pg.wait_for_timeout(1300)
        m = ver_menu(pg)
        check('La estrategia' in m and 'Paso 3 · lo abre tu asesor' in m, 'ahora el menú muestra La estrategia y el paso 3 con candado')
        check(not any(o in m for o in OTROS[1:]), 'sigue sin nombrar los pasos 3, 4 y 5')
        shot(pg, 'simple-5-paso2')

        print('7. Guía corta y modo de ejemplo')
        pg.goto(URL + '/#dashboard'); pg.wait_for_timeout(700)
        if not pg.locator('#side.open').count(): pg.locator('#menubtn').click(); pg.wait_for_timeout(300)
        pg.locator('#nav-tour').click(); pg.wait_for_timeout(600)
        import re; total = int(re.search(r'de\s+(\d+)', pg.locator('#tour .tour-c').inner_text(), re.I).group(1))
        check(total <= 8, 'la guía del usuario normal es corta (%d pasos)' % total)
        pg.locator('#tour [data-act=tournext]').click(); pg.wait_for_timeout(500)
        sin_marca, nombres = [], []
        for i in range(2, total):
            txt = pg.locator('#tour').inner_text()
            nombres += [o for o in OTROS[1:] if o in txt]
            if pg.locator('.tour-hl').count() == 0: sin_marca.append(pg.locator('#tour h2').inner_text())
            pg.locator('#tour [data-act=tournext]').click(); pg.wait_for_timeout(500)
        check(not sin_marca, 'cada paso de la guía marca algo en pantalla: faltan %s' % sin_marca)
        check(not nombres, 'la guía no nombra pasos cerrados: %s' % nombres)
        check('¡Listo!' in pg.locator('#tour').inner_text(), 'la guía llega al final')
        pg.locator('#tour [data-act=tourend]').first.click(); pg.wait_for_timeout(300)
        pg.evaluate("document.querySelector('[data-act=demoenter]') ? 1 : 0")
        if not pg.locator('#side.open').count(): pg.locator('#menubtn').click(); pg.wait_for_timeout(300)
        pg.locator('#nav-demo').click(); pg.wait_for_timeout(900)
        t = pg.locator('#view').inner_text()
        check(pg.locator('.demo-bar').count() == 1 and len(pg.locator('.sx-c').all()) == 3, 'el ejemplo se abre con el panel simple')
        m = ver_menu(pg)
        check(not any(o in m for o in OTROS), 'en el ejemplo el menú también muestra solo El diagnóstico')
        pg.locator('.demo-bar [data-act=demoexit]').first.click(); pg.wait_for_timeout(800)
        check('800.000.000' in pg.locator('.sx-c').first.inner_text(), 'al salir del ejemplo vuelven sus datos')
        br.close()
    check(not errors, 'sin errores de JavaScript: %s' % errors[:3])
    print('\n%d/%d correctas' % (sum(ok), len(ok)))
finally:
    srv.terminate()
