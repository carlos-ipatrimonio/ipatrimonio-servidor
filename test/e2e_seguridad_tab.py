#!/usr/bin/env python3
"""Prueba en navegador real: Seguridad jurídica es una pestaña de La arquitectura legal.
Uso: python3 test/e2e_seguridad_tab.py   (requiere Playwright para Python y Chrome)"""
import os, subprocess, time, json, sqlite3, tempfile, signal
from playwright.sync_api import sync_playwright, expect

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-seg.sqlite')
URL = 'http://localhost:3210'
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
ENV = dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3210', PUBLIC_URL=URL)
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=ENV, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
import urllib.request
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

errors = []
try:
  with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = br.new_context(viewport={'width': 1300, 'height': 850}); pg = ctx.new_page()
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text)); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL)
    pg.get_by_role('button', name='Crear una cuenta nueva').click()
    pg.fill('#nm', 'Prueba Seg'); pg.fill('#em', 'seg@example.com'); pg.fill('#pw', 'clave-segura-1'); pg.fill('#pw2', 'clave-segura-1')
    pg.get_by_role('button', name='Crear cuenta e ingresar').click()
    pg.get_by_text('Crear mi primer patrimonio').click()
    pg.fill('#f-name', 'Patrimonio Prueba'); pg.locator('#mf [type=submit]').click()
    pg.wait_for_timeout(800)

    nav = pg.locator('.nav').inner_text()
    check('Seguridad jurídica' not in nav, 'Seguridad jurídica ya no aparece como módulo en el menú')

    pg.locator('.nav [data-act=modo][data-v=ind]').click()
    pg.locator('[data-nav=estructuracion]').click(); pg.wait_for_timeout(300)
    chips = pg.locator('.chips').first.inner_text()
    check('Seguridad jurídica' in chips, 'La arquitectura legal tiene la pestaña «Seguridad jurídica»')
    check(chips.index('Seguridad jurídica') < chips.index('Altas, bajas'), 'la pestaña está antes de «Altas, bajas y modificaciones»')

    pg.locator('.chips button[data-s=stab][data-v=seg]').click(); pg.wait_for_timeout(300)
    v = pg.locator('#view').inner_text().lower()
    for t in ['Modelo de persona jurídica', 'Arquitectura jurídica del patrimonio', 'Obligaciones sobre el patrimonio', 'Herederos forzosos']:
        check(t.lower() in v, 'la pestaña muestra «' + t + '»')
    check('La arquitectura legal' in pg.locator('h1').inner_text(), 'sigue dentro de La arquitectura legal')

    # alta de un seguro desde la pestaña
    pg.locator('.chips button[data-s=jtab][data-v=arq]').click(); pg.wait_for_timeout(200)
    pg.locator('#view [data-act=new][data-k=s]').first.click()
    pg.select_option('#f-tipo', 'vida'); pg.fill('#f-name', 'Aseguradora X · 123'); pg.fill('#f-titular', 'Titular Uno')
    pg.fill('#f-ini', '2026-01-01'); pg.fill('#f-ven', '2027-12-31'); pg.fill('#f-prima', '500000'); pg.fill('#f-capital', '100000000')
    pg.fill('#f-cobra', 'Cónyuge'); pg.fill('#f-benef', 'Hijos')
    pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(1500)
    check('Aseguradora X · 123' in pg.locator('#view').inner_text(), 'el seguro aparece en la tabla')
    check('La arquitectura legal' in pg.locator('h1').inner_text() and pg.locator('.chips button[data-v=seg].on').count() == 1, 'después del alta sigue en la pestaña Seguridad jurídica')
    d = doc(); check(any(s.get('name') == 'Aseguradora X · 123' for s in d.get('seg', [])), 'el seguro quedó guardado en la base')

    # editar
    pg.locator('#view [data-act=edit][data-k=s]').first.click()
    pg.fill('#f-benef', 'Hijos y nietos'); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(1500)
    for _ in range(25):
        if doc()['seg'][0]['benef'] == 'Hijos y nietos': break
        time.sleep(0.2)
    check(doc()['seg'][0]['benef'] == 'Hijos y nietos', 'modificación guardada en la base')

    # ABM de La arquitectura legal incluye los elementos de seguridad jurídica
    pg.locator('.chips button[data-s=stab][data-v=abm]').click(); pg.wait_for_timeout(300)
    v = pg.locator('#view').inner_text().lower()
    for t in ['Modelos de persona jurídica', 'Seguros y acciones', 'Obligaciones sobre el patrimonio']:
        check(t.lower() in v, 'ABM de La arquitectura legal incluye «' + t + '»')

    # baja y reactivación
    pg.locator('#view [data-act=baja][data-k=s]').first.click(); pg.fill('#f-motivo', 'Prueba'); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(1500)
    d = doc(); check(not d.get('seg') and any(b['k'] == 's' for b in d.get('bajas', [])), 'baja guardada en la base')
    pg.locator('#view [data-act=reac][data-k=s]').first.click(); pg.wait_for_timeout(1500)
    check(len(doc().get('seg', [])) == 1, 'reactivación guardada en la base')

    # enlace viejo #seguridad abre la pestaña
    pg.goto(URL + '/#dashboard'); pg.wait_for_timeout(800)
    pg.evaluate("location.hash='seguridad'"); pg.wait_for_timeout(500)
    check('La arquitectura legal' in pg.locator('h1').inner_text() and pg.locator('.chips button[data-v=seg].on').count() == 1, 'el enlace #seguridad abre La arquitectura legal → Seguridad jurídica')

    # expediente de la gobernanza
    pg.locator('[data-nav=gobernanza]').click(); pg.wait_for_timeout(300)
    gt = pg.locator('.chips button[data-s=gtab][data-v=exp]')
    if gt.count(): gt.click(); pg.wait_for_timeout(300)
    v = pg.locator('#view').inner_text().lower()
    check('seguridad jurídica · seguros y acciones' in v, 'el expediente muestra Seguridad jurídica dentro de La arquitectura legal')

    # modo encadenado: queda bloqueada junto con La arquitectura legal
    pg.locator('.nav [data-act=modo][data-v=enc]').click(); pg.wait_for_timeout(300)
    pg.evaluate("location.hash='estructuracion'"); pg.wait_for_timeout(400)
    check('se habilita al cerrar' in pg.locator('#view').inner_text(), 'en modo encadenado la pestaña se bloquea junto con La arquitectura legal')
    pg.locator('.nav [data-act=modo][data-v=ind]').click(); pg.wait_for_timeout(300)
    pg.locator('[data-nav=estructuracion]').click(); pg.wait_for_timeout(300)
    pg.locator('.chips button[data-s=stab][data-v=seg]').click(); pg.wait_for_timeout(400)
    pg.screenshot(path='/tmp/seg_tab.png', full_page=True)
    ctx.close(); br.close()
    errors[:] = [e for e in errors if '401' not in e]  # 401 esperado: consulta de sesión antes de ingresar
    check(not errors, 'sin errores de consola' + ('' if not errors else ': ' + '; '.join(errors[:3])))
finally:
    srv.send_signal(signal.SIGTERM); srv.wait(5)
print('\n%d/%d correctas' % (sum(ok), len(ok)))
