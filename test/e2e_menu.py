#!/usr/bin/env python3
"""Prueba en navegador real del menú de la izquierda (botón ☰ Menú) en computadora y celular,
y de la guía que lo explica.  Uso: python3 test/e2e_menu.py"""
import os, subprocess, time, tempfile, signal, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-menu.sqlite')
URL = 'http://localhost:3280'
SHOTS = os.environ.get('SHOTS', '')
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3280', PUBLIC_URL=URL), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
for _ in range(50):
    try: urllib.request.urlopen(URL + '/salud', timeout=1); break
    except Exception: time.sleep(0.1)
ok = []
def check(c, m):
    print(('  ✔ ' if c else '  ✖ ') + m); ok.append(c)
    if not c: raise SystemExit('FALLÓ: ' + m)
def shot(pg, n):
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, n))
def side_visible(pg):
    return pg.evaluate("(function(){var r=document.getElementById('side').getBoundingClientRect();return r.right>20&&r.width>0&&getComputedStyle(document.getElementById('side')).display!=='none'})()")
errors = []
try:
  with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = br.new_context(viewport={'width': 1300, 'height': 860}); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL); pg.get_by_role('button', name='Crear una cuenta nueva').click()
    pg.fill('#nm', 'Elsa Mayor'); pg.fill('#em', 'elsa@example.com'); pg.fill('#pw', 'clave-segura-1'); pg.fill('#pw2', 'clave-segura-1')
    pg.get_by_role('button', name='Crear cuenta e ingresar').click(); pg.wait_for_timeout(800)
    pg.locator('[data-act=demoenter]').first.click(); pg.wait_for_timeout(800)

    print('Computadora')
    check(pg.locator('#menubtn').is_visible() and 'Menú' in pg.locator('#menubtn').inner_text(), 'el botón ☰ Menú se ve también en la computadora')
    check(side_visible(pg), 'el menú está abierto a la izquierda')
    check(pg.locator('#menufijo').get_attribute('aria-checked') == 'true', '«Mantener el menú abierto» viene encendido en la computadora')
    pg.locator('[data-nav=objetivos]').click(); pg.wait_for_timeout(300)
    check(side_visible(pg), 'al entrar a un módulo el menú sigue abierto')
    pg.locator('#menubtn').click(); pg.wait_for_timeout(300)
    check(not side_visible(pg), '☰ Menú oculta el menú')
    vw = pg.evaluate("document.getElementById('view').getBoundingClientRect().width")
    check(vw > 1200, 'con el menú oculto la pantalla usa todo el ancho (%d px)' % vw)
    shot(pg, 'menu-pc-oculto.png')
    pg.reload(); pg.wait_for_timeout(1200); pg.locator('[data-act=demoenter]').first.click(); pg.wait_for_timeout(800)
    check(not side_visible(pg), 'se recuerda oculto al recargar')
    pg.locator('#menubtn').click(); pg.wait_for_timeout(300)
    check(side_visible(pg), '☰ Menú lo vuelve a mostrar')
    shot(pg, 'menu-pc-abierto.png')
    pg.locator('#menufijo').click(); pg.wait_for_timeout(400)
    check(pg.locator('#menufijo').get_attribute('aria-checked') == 'false' and side_visible(pg), 'al apagar el interruptor el menú queda abierto encima')
    pg.locator('#side [data-nav=riesgos], #side [data-nav=diagnostico]').first.click(); pg.wait_for_timeout(400)
    check(not side_visible(pg), 'con el interruptor apagado, el menú se cierra solo al elegir un módulo')
    pg.locator('#menubtn').click(); pg.wait_for_timeout(300)
    check(side_visible(pg), '☰ lo abre encima de la pantalla')
    pg.locator('#scrim').click(position={'x': 1200, 'y': 400}); pg.wait_for_timeout(300)
    check(not side_visible(pg), 'tocando afuera se cierra')
    pg.locator('#menubtn').click(); pg.wait_for_timeout(300); pg.locator('#menufijo').click(); pg.wait_for_timeout(300)
    check(pg.locator('#menufijo').get_attribute('aria-checked') == 'true' and side_visible(pg), 'al encenderlo de nuevo vuelve a quedar fijo')

    print('Celular')
    m = br.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, storage_state=ctx.storage_state()); mp = m.new_page()
    mp.on('pageerror', lambda e: errors.append(str(e)))
    mp.goto(URL + '/#dashboard'); mp.wait_for_timeout(1200)
    mp.locator('[data-act=demoenter]').first.tap(); mp.wait_for_timeout(800)
    check(not side_visible(mp), 'en el celular el menú empieza cerrado')
    mp.locator('#menubtn').tap(); mp.wait_for_timeout(400)
    check(side_visible(mp), '☰ Menú lo abre')
    check(not mp.locator('#menufijo').is_visible(), 'en el celular no aparece el interruptor (el menú siempre se cierra solo)')
    shot(mp, 'menu-cel-abierto.png')
    mp.locator('#side [data-nav=objetivos]').tap(); mp.wait_for_timeout(500)
    check(not side_visible(mp) and 'estrategia' in mp.locator('h1').first.inner_text().lower(), 'al elegir un módulo el menú se cierra solo y muestra el módulo')
    mp.locator('#menubtn').tap(); mp.wait_for_timeout(400); mp.locator('#sideclose').tap(); mp.wait_for_timeout(400)
    check(not side_visible(mp), '«Cerrar menú» lo cierra')

    print('Guía en el celular')
    mp.evaluate("location.hash='dashboard'"); mp.wait_for_timeout(400)
    mp.locator('.view [data-act=tourstart]').first.tap(); mp.wait_for_timeout(400)
    titles = []
    for i in range(30):
        t = mp.locator('#tour h2').inner_text(); titles.append(t)
        if 'Mantener el menú' in t or 'partes del menú' in t:
            check(side_visible(mp), 'la guía abre el menú sola en «%s»' % t)
            if 'partes' in t: shot(mp, 'guia-cel-menu.png')
        if 'Elegir el patrimonio' in t:
            check(not side_visible(mp), 'la guía cierra el menú cuando ya no lo explica')
        box = mp.evaluate("(function(){var r=document.getElementById('tour').getBoundingClientRect();return [r.top,r.bottom,r.left,r.right]})()")
        if box[0] < 0 or box[1] > 845 or box[2] < 0 or box[3] > 391: check(False, 'el recuadro de la guía entra en la pantalla en «%s»' % t)
        if not mp.locator('#tour [data-act=tournext]').count(): break
        mp.locator('#tour [data-act=tournext]').tap(); mp.wait_for_timeout(350)
    check(len(titles) == 23 and titles[-1] == '¡Listo!', 'la guía completa tiene 23 pasos y termina en «¡Listo!»')
    check('El botón ☰ Menú' in titles and 'Mantener el menú abierto (computadora)' in titles, 'la guía explica el botón ☰ Menú y mantener el menú abierto')
    m.close(); ctx.close(); br.close()
    check(not errors, 'sin errores' + ('' if not errors else ': ' + '; '.join(errors[:3])))
finally:
    srv.send_signal(signal.SIGTERM); srv.wait(5)
print('\n%d/%d correctas' % (sum(ok), len(ok)))
