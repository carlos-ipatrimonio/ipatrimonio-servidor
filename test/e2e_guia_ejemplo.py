#!/usr/bin/env python3
"""Prueba en navegador real: guía de la app y modo de ejemplo con datos ficticios.
Verifica sobre todo que el ejemplo NO toca los datos reales: ni la base, ni el historial, ni el servidor.
Uso: python3 test/e2e_guia_ejemplo.py   (requiere Playwright para Python y Chrome)"""
import os, subprocess, time, json, sqlite3, tempfile, signal, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-guia.sqlite')
URL = 'http://localhost:3230'
SHOTS = os.environ.get('SHOTS', '')
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
ENV = dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3230', PUBLIC_URL=URL)
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=ENV, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
for _ in range(50):
    try: urllib.request.urlopen(URL + '/salud', timeout=1); break
    except Exception: time.sleep(0.1)

ok = []
def check(c, m):
    print(('  ✔ ' if c else '  ✖ ') + m); ok.append(c)
    if not c: raise SystemExit('FALLÓ: ' + m)
def q(sql):
    c = sqlite3.connect(DBF); r = c.execute(sql).fetchall(); c.close(); return r
def shot(pg, n, full=False):
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, n), full_page=full)
def submit(pg): pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(1300)

errors, writes = [], []
try:
  with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = br.new_context(viewport={'width': 1300, 'height': 900}); pg = ctx.new_page()
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text)); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('request', lambda r: r.method != 'GET' and '/api/' in r.url and writes.append((r.method, r.url)))
    pg.goto(URL)
    pg.get_by_role('button', name='Crear una cuenta nueva').click()
    pg.fill('#nm', 'Juan Real'); pg.fill('#em', 'juan@example.com'); pg.fill('#pw', 'clave-segura-1'); pg.fill('#pw2', 'clave-segura-1')
    pg.get_by_role('button', name='Crear cuenta e ingresar').click(); pg.wait_for_timeout(600)

    print('1. Pantalla de bienvenida sin patrimonios')
    check(pg.get_by_text('Ver primero un ejemplo con datos ficticios').count() == 1, 'la bienvenida ofrece ver un ejemplo')
    pg.get_by_text('Crear mi primer patrimonio').click()
    pg.fill('#f-name', 'Mi patrimonio real'); submit(pg)
    pg.goto(URL + '/#activos'); pg.wait_for_timeout(600)
    pg.locator('.view [data-act=new][data-k=a]').first.click()
    pg.fill('#f-name', 'Mi casa real'); pg.fill('#f-value', '500000000')
    if pg.locator('#f-owner').count(): pg.fill('#f-owner', 'Juan Real')
    submit(pg); pg.wait_for_timeout(1200)
    before = q("SELECT id, version, datos FROM patrimonios")
    hist_before = q("SELECT count(*) FROM historial")[0][0]
    check(len(before) == 1 and 'Mi casa real' in before[0][2], 'datos reales guardados en la base antes del ejemplo')

    print('2. Entrar al modo de ejemplo')
    writes.clear()
    pg.locator('#nav-demo').click(); pg.wait_for_timeout(800)
    check(pg.locator('.demo-bar').count() == 1, 'se ve el aviso «Modo de ejemplo»')
    opts = pg.locator('#psel option').all_inner_texts()
    check(any('Benítez' in o for o in opts) and any('Agro' in o for o in opts) and not any('real' in o for o in opts), 'el selector muestra solo los patrimonios de ejemplo: %s' % opts)
    v = pg.locator('#view').inner_text()
    check('Casa Villa Morra' in v, 'el panel muestra datos ficticios')
    shot(pg, '10-ejemplo-panel.png')

    print('3. Recorrer todos los módulos y pestañas con datos de ejemplo')
    views = ['dashboard', 'diagnostico', 'objetivos', 'estructuracion', 'financiero', 'gobernanza', 'informes', 'altasbajas']
    empty_tabs = []
    for vw in views:
        pg.evaluate("location.hash=%r" % vw); pg.wait_for_timeout(350)
        chips = pg.locator('.view .chips').first
        n = chips.locator('button').count() if pg.locator('.view .chips').count() else 0
        for i in range(n):
            b = pg.locator('.view .chips').first.locator('button').nth(i)
            name = b.inner_text(); b.click(); pg.wait_for_timeout(250)
            # sub-pestañas (Seguridad jurídica)
            if pg.locator('.view .chips').count() > 1:
                sub = pg.locator('.view .chips').nth(1)
                for j in range(sub.locator('button').count()):
                    sub.locator('button').nth(j).click(); pg.wait_for_timeout(200)
            if 'Todavía no' in pg.locator('#view').inner_text() and 'Altas' not in name:
                empty_tabs.append(vw + ' → ' + name)
    print(errors[:5])
    check(not [e for e in errors if '401' not in e], 'todas las pantallas de todos los módulos abren sin errores')
    print('     pestañas con alguna lista vacía:', empty_tabs or 'ninguna')
    check(len(empty_tabs) <= 2, 'casi todas las pestañas tienen datos de ejemplo')
    pg.evaluate("location.hash='seguridad'"); pg.wait_for_timeout(400); shot(pg, '11-ejemplo-seguridad.png', True)
    pg.evaluate("location.hash='flujoactivos'"); pg.wait_for_timeout(400); shot(pg, '12-ejemplo-flujo.png', True)

    print('4. Cambiar datos en el ejemplo (alta, modificación, baja, borrado, nuevo patrimonio)')
    pg.evaluate("location.hash='activos'"); pg.wait_for_timeout(400)
    pg.locator('.view [data-act=new][data-k=a]').first.click()
    pg.fill('#f-name', 'Bien inventado en el ejemplo'); pg.fill('#f-value', '1000')
    if pg.locator('#f-owner').count(): pg.fill('#f-owner', 'Nadie')
    submit(pg)
    pg.locator('.view [data-act=edit][data-k=a]').first.click(); pg.fill('#f-value', '999'); submit(pg)
    pg.evaluate("location.hash='pasivos'"); pg.wait_for_timeout(400)
    pg.locator('.view [data-act=baja][data-k=l]').first.click(); submit(pg)
    pg.evaluate("location.hash='riesgos'"); pg.wait_for_timeout(400)
    pg.locator('.view [data-act=del][data-k=r]').first.click(); pg.wait_for_timeout(300)
    pg.locator('[data-act=delok]').click(); pg.wait_for_timeout(600)
    pg.evaluate("Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.visibilityState"); pg.wait_for_timeout(16500)   # más que el guardado periódico (15 s)
    after = q("SELECT id, version, datos FROM patrimonios")
    check(after == before, 'la base de datos real quedó exactamente igual')
    check(q("SELECT count(*) FROM historial")[0][0] == hist_before, 'el historial real no recibió nada del ejemplo')
    check(not [w for w in writes if '/api/patrimonios' in w[1] or '/api/historial' in w[1]], 'no se envió ningún cambio al servidor durante el ejemplo: %s' % writes)

    print('5. Guía de la app (con datos de ejemplo)')
    pg.locator('#nav-tour').click(); pg.wait_for_timeout(400)
    check(pg.locator('#tour').count() == 1 and 'Bienvenido' in pg.locator('#tour').inner_text(), 'la guía empieza con la bienvenida')
    shot(pg, '13-guia-inicio.png')
    steps = 1; hl = 0
    while pg.locator('#tour [data-act=tournext]').count():
        pg.locator('#tour [data-act=tournext]').click(); pg.wait_for_timeout(450); steps += 1
        if pg.locator('.tour-hl').count(): hl += 1
        if steps == 3: shot(pg, '14-guia-paso.png')
        if steps > 30: break
    t = pg.locator('#tour').inner_text()
    check('¡Listo!' in t, 'la guía llega al último paso')
    check(steps == 23, 'la guía tiene 23 pasos (%d)' % steps)
    check(hl >= 17, 'la guía resalta en pantalla lo que explica (%d pasos resaltados)' % hl)
    pg.locator('#tour [data-act=tourprev]').click(); pg.wait_for_timeout(300)
    check('Cerrar sesión' in pg.locator('#tour').inner_text(), 'el botón «Anterior» vuelve un paso')
    pg.locator('#tour [data-act=tournext]').click(); pg.wait_for_timeout(300)
    pg.locator('#tour [data-act=tourexit]').click(); pg.wait_for_timeout(800)

    print('6. Volver a los datos reales')
    check(pg.locator('.demo-bar').count() == 0 and pg.locator('#tour').count() == 0, 'se cierran la guía y el aviso de ejemplo')
    opts = pg.locator('#psel option').all_inner_texts()
    check(opts == ['Mi patrimonio real'], 'vuelve a mostrar solo los patrimonios reales: %s' % opts)
    pg.evaluate("location.hash='activos'"); pg.wait_for_timeout(400)
    v = pg.locator('#view').inner_text()
    check('Mi casa real' in v and 'Bien inventado' not in v and 'Casa Villa Morra' not in v, 'los datos reales están intactos y no quedó nada del ejemplo')
    pg.wait_for_timeout(1500)
    check(q("SELECT id, version, datos FROM patrimonios") == before, 'al salir no se envió nada del ejemplo a la base')
    pg.locator('.view [data-act=edit][data-k=a]').first.click(); pg.fill('#f-value', '550000000'); submit(pg); pg.wait_for_timeout(1500)
    t0 = time.time()
    for _ in range(25):
        d = json.loads(q("SELECT datos FROM patrimonios")[0][0])
        if d['assets'][0]['value'] == 550000000: break
        time.sleep(0.2)
    print('     guardado confirmado %.1f s después de la espera inicial' % (time.time() - t0))
    if d['assets'][0]['value'] != 550000000: print('DBG valor en base', d['assets'][0]['value'], 'escrituras', writes[-5:], 'modal', pg.locator('#overlay').inner_text()[:200], 'vista', pg.locator('#view').inner_text()[:300])
    check(d['assets'][0]['value'] == 550000000 and len(d['assets']) == 1, 'después del ejemplo, los cambios reales se siguen guardando normalmente')

    print('7. Guía con mis datos y cierre')
    pg.locator('[data-nav=dashboard]').first.click(); pg.wait_for_timeout(300)
    pg.locator('.view [data-act=tourstart]').first.click(); pg.wait_for_timeout(300)
    pg.locator('#tour [data-act=tournext]').click(); pg.wait_for_timeout(300)
    check(pg.locator('.demo-bar').count() == 0 and 'paso 2' in pg.locator('#tour').inner_text().lower(), 'la guía también funciona con los datos propios')
    pg.locator('#tour .tour-x').click(); pg.wait_for_timeout(200)
    check(pg.locator('#tour').count() == 0, 'la guía se cierra con ✕')

    print('8. Celular')
    m = br.new_context(viewport={'width': 390, 'height': 844}, storage_state=ctx.storage_state(), is_mobile=True, has_touch=True)
    mp = m.new_page(); mp.on('pageerror', lambda e: errors.append(str(e)))
    mp.goto(URL + '/#dashboard'); mp.wait_for_timeout(1500)
    mp.locator('.view [data-act=demoenter]').first.click(); mp.wait_for_timeout(800)
    mp.locator('.view [data-act=tourstart]').first.click(); mp.wait_for_timeout(400)
    mp.locator('#tour [data-act=tournext]').click(); mp.wait_for_timeout(300)
    mp.locator('#tour [data-act=tournext]').click(); mp.wait_for_timeout(500)
    box = mp.evaluate("(function(){var r=document.getElementById('tour').getBoundingClientRect();return [r.left,r.right,r.bottom]})()")
    check(box[0] >= 0 and box[1] <= 390 and box[2] <= 844, 'en el celular la guía entra completa en la pantalla')
    shot(mp, '15-celular-guia.png')
    m.close(); ctx.close(); br.close()
    errors[:] = [e for e in errors if '401' not in e]
    check(not errors, 'sin errores de consola' + ('' if not errors else ': ' + '; '.join(errors[:3])))
finally:
    srv.send_signal(signal.SIGTERM); srv.wait(5)
print('\n%d/%d correctas' % (sum(ok), len(ok)))
