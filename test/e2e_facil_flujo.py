#!/usr/bin/env python3
"""Prueba en navegador real: modo fácil (letra grande, guía, botones con texto) y
«Flujo de activos y riesgos» en el Panel de control y en El plan financiero.
Uso: python3 test/e2e_facil_flujo.py   (requiere Playwright para Python y Chrome)"""
import os, subprocess, time, json, sqlite3, tempfile, signal, urllib.request
from playwright.sync_api import sync_playwright, expect

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-facil.sqlite')
URL = 'http://localhost:3220'
SHOTS = os.environ.get('SHOTS', '')
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
ENV = dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3220', PUBLIC_URL=URL)
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=ENV, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
for _ in range(50):
    try: urllib.request.urlopen(URL + '/salud', timeout=1); break
    except Exception: time.sleep(0.1)

ok = []
def check(c, m):
    print(('  ✔ ' if c else '  ✖ ') + m); ok.append(c)
    if not c: raise SystemExit('FALLÓ: ' + m)
def doc():
    c = sqlite3.connect(DBF); r = c.execute('SELECT datos FROM patrimonios').fetchall(); c.close()
    return json.loads(r[0][0]) if r else {}
def shot(pg, n, full=True):
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, n), full_page=full)
def submit(pg): pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(1300)

errors = []
try:
  with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = br.new_context(viewport={'width': 1300, 'height': 900}); pg = ctx.new_page()
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text)); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL)
    check(pg.evaluate("document.documentElement.classList.contains('facil')"), 'el modo fácil viene activado desde el inicio de sesión')
    pg.get_by_role('button', name='Crear una cuenta nueva').click()
    pg.fill('#nm', 'Rosa Gómez'); pg.fill('#em', 'rosa@example.com'); pg.fill('#pw', 'clave-segura-1'); pg.fill('#pw2', 'clave-segura-1')
    pg.get_by_role('button', name='Crear cuenta e ingresar').click()
    pg.get_by_text('Crear mi primer patrimonio').click()
    pg.fill('#f-name', 'Familia Gómez'); submit(pg)

    fs = pg.evaluate("parseFloat(getComputedStyle(document.body).fontSize)")
    check(fs >= 17, 'letra base grande (%spx)' % fs)
    h = pg.evaluate("document.querySelector('.btn').getBoundingClientRect().height")
    check(h >= 44, 'botones grandes, fáciles de tocar (%dpx de alto)' % h)
    pg.locator('[data-nav=dashboard]').first.click(); pg.wait_for_timeout(500)
    v = pg.locator('#view').inner_text()
    check('¿Qué hago ahora?' in v, 'el panel muestra la guía «¿Qué hago ahora?»')
    check('lo que tiene menos lo que debe' in v, 'las cifras del panel se explican con palabras simples')
    check('Flujo de activos y riesgos'.lower() in v.lower(), 'el Panel de control tiene «Flujo de activos y riesgos»')
    shot(pg, '01-panel-vacio.png')

    # paso 1 de la guía: agregar un bien
    pg.locator('.guia [data-act=new][data-k=a]').click()
    pg.fill('#f-name', 'Casa de alquiler'); pg.fill('#f-value', '600000000')
    if pg.locator('#f-owner').count(): pg.fill('#f-owner', 'Rosa Gómez')
    submit(pg)
    d = doc(); aid = d['assets'][0]['id']
    check(d['assets'][0]['name'] == 'Casa de alquiler', 'bien agregado desde la guía y guardado en la base')
    check('Anote lo que tiene · hecho' in pg.locator('.guia').inner_text(), 'la guía marca el paso como hecho')

    # botón «Dinero» de la fila del bien: ingreso vinculado
    pg.locator('#far-dash [data-act=newflowa][data-id="%s"]' % aid).click()
    check(pg.locator('#f-aid').input_value() == aid, 'el formulario de dinero ya trae elegido el bien')
    pg.fill('#f-name', 'Alquiler de la casa'); pg.fill('#f-amount', '4000000'); submit(pg)
    pg.locator('#far-dash [data-act=newflowa][data-id="%s"]' % aid).click()
    pg.fill('#f-name', 'Mantenimiento'); pg.select_option('#f-type', 'gasto'); pg.fill('#f-amount', '1000000'); submit(pg)
    d = doc()
    check(len([f for f in d['flows'] if f.get('aid') == aid]) == 2, 'ingreso y gasto del bien guardados en la base, vinculados al bien')
    t = pg.locator('#far-dash').inner_text()
    check('3.000.000' in t, 'el panel muestra lo que le queda por mes del bien (4.000.000 − 1.000.000)')

    # gasto general (no vinculado)
    pg.locator('#far-dash [data-act=new][data-k=f]').click()
    pg.fill('#f-name', 'Gastos de la casa'); pg.select_option('#f-type', 'gasto'); pg.fill('#f-amount', '2500000'); submit(pg)
    check('generales' in pg.locator('#far-dash').inner_text().lower(), 'los ingresos y gastos generales se muestran aparte')

    # botón «Riesgo» de la fila: riesgo vinculado
    pg.locator('#far-dash [data-act=newriska][data-id="%s"]' % aid).click()
    check(pg.locator('#f-aid').input_value() == aid, 'el formulario de riesgo ya trae elegido el bien')
    pg.fill('#f-name', 'Inquilino que no paga'); pg.select_option('#f-prob', 'Alta'); pg.select_option('#f-impact', 'Alto'); pg.fill('#f-amount', '24000000'); submit(pg)
    d = doc(); check(d['risks'][0].get('aid') == aid, 'riesgo guardado en la base, vinculado al bien')
    t = pg.locator('#far-dash').inner_text()
    check('Inquilino que no paga' in t and 'Crítico' in t, 'el panel muestra el riesgo y su gravedad')
    shot(pg, '02-panel-con-datos.png')

    # editar riesgo con botón con texto «Editar»
    btn = pg.locator('#far-dash [data-act=edit][data-k=r]').first
    check('Editar' in btn.inner_text(), 'los botones dicen «Editar», «Dar de baja» y «Borrar» con palabras')
    btn.click(); pg.select_option('#f-prob', 'Media'); submit(pg)
    check(doc()['risks'][0]['prob'] == 'Media', 'modificación del riesgo guardada en la base')

    # El plan financiero → pestaña
    pg.locator('.nav [data-act=modo][data-v=ind]').click(); pg.wait_for_timeout(300)
    pg.locator('[data-nav=financiero]').click(); pg.wait_for_timeout(300)
    chips = pg.locator('.chips').first.inner_text()
    check('Flujo de activos y riesgos' in chips, 'El plan financiero tiene la pestaña «Flujo de activos y riesgos»')
    pg.locator('.chips button[data-s=ftab][data-v=far]').click(); pg.wait_for_timeout(300)
    v = pg.locator('#view').inner_text()
    check('¿Qué significa?' in v and 'Flujo de cada activo' in v and 'Riesgos del patrimonio' in v, 'la pestaña muestra flujo por activo, riesgos y una lectura simple')
    check('le sobra' in v or 'le falta' in v, 'la lectura explica si le sobra o le falta dinero cada mes')
    shot(pg, '03-plan-financiero.png')

    # dar de baja el riesgo y reactivar desde ABM del plan financiero
    pg.locator('#view [data-act=baja][data-k=r]').first.click(); pg.fill('#f-motivo', 'Pagó'); submit(pg)
    d = doc(); check(not d.get('risks') and any(b['k'] == 'r' for b in d.get('bajas', [])), 'baja del riesgo guardada')
    pg.locator('.chips button[data-s=ftab][data-v=abm]').click(); pg.wait_for_timeout(300)
    v = pg.locator('#view').inner_text().lower()
    check('movimientos de caja' in v and 'riesgos' in v, 'ABM del plan financiero incluye movimientos y riesgos')
    pg.locator('#view [data-act=reac][data-k=r]').first.click(); pg.wait_for_timeout(1300)
    check(len(doc().get('risks', [])) == 1, 'riesgo reactivado y guardado')

    # el «Ver todo el detalle» del panel abre la pestaña
    pg.locator('[data-nav=dashboard]').first.click(); pg.wait_for_timeout(300)
    pg.locator('#far-dash [data-act=nav][data-v=flujoactivos]').click(); pg.wait_for_timeout(400)
    check(pg.locator('.chips button[data-v=far].on').count() == 1, '«Ver todo el detalle» abre El plan financiero → Flujo de activos y riesgos')

    # apagar y volver a prender el modo fácil; se recuerda al volver a entrar
    pg.locator('#facilbtn').click(); pg.wait_for_timeout(400)
    check(not pg.evaluate("document.documentElement.classList.contains('facil')"), 'el botón «Aa» apaga la letra grande')
    pg.wait_for_timeout(800); pg.reload(); pg.wait_for_timeout(1500)
    check(not pg.evaluate("document.documentElement.classList.contains('facil')"), 'la elección se recuerda al recargar')
    pg.locator('#facilbtn').click(); pg.wait_for_timeout(600)
    check(pg.evaluate("document.documentElement.classList.contains('facil')"), 'el botón «Aa» la vuelve a prender')

    # celular
    m = br.new_context(viewport={'width': 390, 'height': 844}, storage_state=ctx.storage_state(), is_mobile=True, has_touch=True)
    mp = m.new_page(); mp.on('pageerror', lambda e: errors.append(str(e)))
    mp.goto(URL + '/#dashboard'); mp.wait_for_timeout(1500)
    sw = mp.evaluate("document.documentElement.scrollWidth")
    check(sw <= 392, 'en el celular la página no se corre de costado (%dpx)' % sw)
    shot(mp, '04-celular-panel.png')
    mp.goto(URL + '/#flujoactivos'); mp.wait_for_timeout(800); shot(mp, '05-celular-plan.png')
    m.close(); ctx.close(); br.close()
    errors[:] = [e for e in errors if '401' not in e]
    check(not errors, 'sin errores de consola' + ('' if not errors else ': ' + '; '.join(errors[:3])))
finally:
    srv.send_signal(signal.SIGTERM); srv.wait(5)
print('\n%d/%d correctas' % (sum(ok), len(ok)))
