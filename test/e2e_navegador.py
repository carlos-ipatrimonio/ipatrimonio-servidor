#!/usr/bin/env python3
"""Prueba de extremo a extremo en un navegador real (Chrome) contra el servidor:
registro, guardado desde la interfaz, cierre y reapertura del navegador, reinicio del
servidor, cierre de sesión, nuevo ingreso, ingreso con Google (simulado) y aislamiento.
Uso:  python3 test/e2e_navegador.py      (requiere Playwright para Python y Chrome)"""
import os, subprocess, sys, time, json, sqlite3, tempfile, signal
from playwright.sync_api import sync_playwright, expect

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-e2e.sqlite')
URL = 'http://localhost:3200'
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
ENV = dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3200', PUBLIC_URL=URL,
           GOOGLE_CLIENT_ID='cid-e2e', GOOGLE_CLIENT_SECRET='sec-e2e',
           GOOGLE_AUTH_URL='http://127.0.0.1:3901/auth', GOOGLE_TOKEN_URL='http://127.0.0.1:3901/token')
procs = {}
def start_server():
    procs['srv'] = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=ENV, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    for _ in range(50):
        try:
            import urllib.request; urllib.request.urlopen(URL + '/salud', timeout=1); return
        except Exception: time.sleep(0.1)
    raise SystemExit('el servidor no arrancó')
def stop_server():
    procs['srv'].send_signal(signal.SIGTERM); procs['srv'].wait(5)
def q(sql, *a):
    c = sqlite3.connect(DBF); r = c.execute(sql, a).fetchall(); c.close(); return r

ok = []
def check(cond, msg):
    print(('  ✔ ' if cond else '  ✖ ') + msg); ok.append(cond)
    if not cond: raise SystemExit('FALLÓ: ' + msg)

procs['g'] = subprocess.Popen(['node', 'test/fake-google.js', '3901'], cwd=ROOT, stdout=subprocess.DEVNULL)
start_server()
errors = []
try:
  with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    def new_ctx(state=None):
        c = br.new_context(storage_state=state, viewport={'width': 1300, 'height': 850})
        pg = c.new_page(); pg.on('console', lambda m: m.type == 'error' and errors.append(m.text)); pg.on('pageerror', lambda e: errors.append(str(e)))
        return c, pg

    print('1. Registro con correo y contraseña')
    ctx, pg = new_ctx(); pg.goto(URL)
    expect(pg.locator('#gbtn')).to_be_visible()
    pg.get_by_role('button', name='Crear una cuenta nueva').click()
    pg.fill('#nm', 'Ana Pérez'); pg.fill('#em', 'ana.perez@gmail.com'); pg.fill('#pw', 'clave-segura-1'); pg.fill('#pw2', 'clave-segura-1')
    pg.get_by_role('button', name='Crear cuenta e ingresar').click()
    expect(pg.get_by_text('Crear mi primer patrimonio')).to_be_visible()
    check(q("SELECT email, rol FROM usuarios") == [('ana.perez@gmail.com', 'Administrador')], 'usuario guardado en la base como Administrador')

    print('2. Crear patrimonio y activo desde la interfaz')
    pg.get_by_text('Crear mi primer patrimonio').click()
    pg.fill('#f-name', 'Familia Pérez Prueba'); pg.locator('#mf [type=submit]').click()
    expect(pg.locator('#uemail')).to_have_text('ana.perez@gmail.com')
    check(True, 'correo de la cuenta visible en la app')
    pg.wait_for_timeout(1500)
    rows = q("SELECT nombre, version FROM patrimonios")
    check(len(rows) == 1 and rows[0][0] == 'Familia Pérez Prueba', 'patrimonio guardado en la base: %s' % rows)
    pg.goto(URL + '/#diagnostico'); pg.wait_for_timeout(500)
    btn = pg.locator('[data-act=new][data-k=a]').first
    if btn.count() == 0:
        pg.goto(URL + '/#activos'); pg.wait_for_timeout(500); btn = pg.locator('[data-act=new][data-k=a]').first
    btn.click()
    pg.fill('#f-name', 'Casa en Asunción'); pg.fill('#f-value', '850000000')
    if pg.locator('#f-owner').count(): pg.fill('#f-owner', 'Ana Pérez')
    pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(1500)
    d = json.loads(q("SELECT datos FROM patrimonios")[0][0])
    check(any(a['name'] == 'Casa en Asunción' for a in d['assets']), 'activo guardado en la base (dentro del patrimonio)')
    check(any('Casa en Asunción' in r[0] for r in q("SELECT texto FROM historial")), 'historial de cambios guardado en la base')

    print('3. Editar y eliminar desde la interfaz')
    aid = [a for a in d['assets'] if a['name'] == 'Casa en Asunción'][0]['id']
    pg.locator('[data-act=edit][data-k=a][data-id="%s"]' % aid).first.click()
    pg.fill('#f-value', '900000000'); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(1500)
    d = json.loads(q("SELECT datos FROM patrimonios")[0][0])
    check([a for a in d['assets'] if a['id'] == aid][0]['value'] == 900000000, 'edición guardada en la base (850M → 900M)')
    pg.locator('[data-act=new][data-k=a]').first.click()
    pg.fill('#f-name', 'Auto para borrar'); pg.fill('#f-value', '1000')
    if pg.locator('#f-owner').count(): pg.fill('#f-owner', 'Ana')
    pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(1200)
    d = json.loads(q("SELECT datos FROM patrimonios")[0][0]); bid = [a for a in d['assets'] if a['name'] == 'Auto para borrar'][0]['id']
    pg.locator('[data-act=del][data-k=a][data-id="%s"]' % bid).first.click(); pg.locator('[data-act=delok]').click(); pg.wait_for_timeout(1500)
    d = json.loads(q("SELECT datos FROM patrimonios")[0][0])
    check(not any(a['name'] == 'Auto para borrar' for a in d['assets']), 'eliminación guardada en la base')

    print('4. Cerrar el navegador y volver a abrir (sesión mantenida)')
    state = ctx.storage_state(); ctx.close()
    check(not any(o['name'].startswith('ipatrimonio.data') for orig in state.get('origins', []) for o in orig.get('localStorage', [])), 'los datos ya no dependen de localStorage')
    ctx, pg = new_ctx(state); pg.goto(URL)
    expect(pg.locator('#uemail')).to_have_text('ana.perez@gmail.com')
    check(pg.get_by_text('Casa en Asunción').count() > 0 or 'Familia Pérez Prueba' in pg.content(), 'sigue con la sesión iniciada y ve sus datos')

    print('5. Reiniciar el servidor')
    stop_server(); start_server(); pg.reload()
    expect(pg.locator('#uemail')).to_have_text('ana.perez@gmail.com')
    pg.goto(URL + '/#diagnostico'); pg.wait_for_timeout(700)
    check('Casa en Asunción' in pg.content(), 'después del reinicio los datos siguen ahí')

    print('6. Cerrar sesión')
    pg.locator('.side-foot [data-act=logout]').click()
    expect(pg.get_by_role('heading', name='Iniciar sesión')).to_be_visible()
    check('Casa en Asunción' not in pg.content(), 'al cerrar sesión no queda nada en pantalla')
    check(q("SELECT COUNT(*) FROM sesiones")[0][0] == 0, 'la sesión se borró del servidor')
    pg.reload(); expect(pg.get_by_role('heading', name='Iniciar sesión')).to_be_visible()
    check(True, 'al recargar sigue fuera (la sesión no revive)')
    check(len(q("SELECT id FROM patrimonios")) == 1, 'cerrar sesión no borra los datos')

    print('7. Iniciar sesión de nuevo: recupera los registros')
    pg.fill('#em', 'ana.perez@gmail.com'); pg.fill('#pw', 'mala-clave'); pg.locator('#lf [type=submit]').click()
    expect(pg.get_by_text('Correo o contraseña incorrectos.')).to_be_visible()
    pg.fill('#pw', 'clave-segura-1'); pg.locator('#lf [type=submit]').click()
    expect(pg.locator('#uemail')).to_have_text('ana.perez@gmail.com')
    pg.goto(URL + '/#diagnostico'); pg.wait_for_timeout(700)
    check('Casa en Asunción' in pg.content(), 'los registros se recuperan automáticamente')
    pg.screenshot(path=os.path.join(tempfile.gettempdir(), 'e2e-app.png'))
    ctx.close()

    print('8. Ingreso con Google (cuenta nueva) y aislamiento')
    ctx, pg = new_ctx(); pg.goto(URL)
    pg.locator('#gbtn').click()
    pg.locator('#cuenta').click()
    expect(pg.locator('text=Crear mi primer patrimonio')).to_be_visible()
    check(q("SELECT nombre, google_sub IS NOT NULL FROM usuarios WHERE email='bruno.gomez@gmail.com'") == [('Bruno Gómez', 1)], 'Google identificó al usuario (nombre y correo de Google)')
    check('Familia Pérez Prueba' not in pg.content(), 'la cuenta de Google tiene su propio espacio vacío')
    pg.get_by_text('Crear mi primer patrimonio').click(); pg.fill('#f-name', 'Empresa de Bruno'); pg.locator('#mf [type=submit]').click()
    expect(pg.locator('#uemail')).to_have_text('bruno.gomez@gmail.com'); pg.wait_for_timeout(1200)
    check(len(q("SELECT id FROM patrimonios")) == 2, 'el patrimonio de Bruno se guardó aparte')
    state = ctx.storage_state(); ctx.close()
    ctx, pg = new_ctx(state); pg.goto(URL)
    expect(pg.locator('#uemail')).to_have_text('bruno.gomez@gmail.com')
    check('Empresa de Bruno' in pg.content() and 'Familia Pérez Prueba' not in pg.content(), 'sesión de Google mantenida al reabrir y solo ve lo suyo')
    pg.locator('.side-foot [data-act=logout]').click(); expect(pg.get_by_role('heading', name='Iniciar sesión')).to_be_visible()
    check(True, 'cierre de sesión de la cuenta de Google')
    pg.screenshot(path=os.path.join(tempfile.gettempdir(), 'e2e-login.png'))
    ctx.close(); br.close()
finally:
    stop_server(); procs['g'].terminate()
real = [e for e in errors if 'favicon' not in e and '401' not in e]
print('Errores de consola:', real or 'ninguno')
print('\nRESULTADO: %d/%d verificaciones correctas' % (sum(ok), len(ok)))
sys.exit(0 if all(ok) and not real else 1)
