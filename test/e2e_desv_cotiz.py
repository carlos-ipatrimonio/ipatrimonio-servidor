#!/usr/bin/env python3
"""Prueba en navegador real de los cuadros pedidos por Silvio Meza (18/12/2026) en la carga de activos:
Desvalorización (debajo de Plusvalía), Déficit (debajo de Rentabilidad) y Cotización en alza / en baja.
Uso: python3 test/e2e_desv_cotiz.py"""
import os, subprocess, time, json, sqlite3, tempfile, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-desv.sqlite')
URL = 'http://localhost:3311'
SHOTS = os.environ.get('SHOTS', '')
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3311', PUBLIC_URL=URL), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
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
def wait_doc(f):
    for _ in range(25):
        d = doc()
        if f(d): return d
        time.sleep(0.2)
    return doc()
def legends(pg): return pg.locator('#prodbox fieldset:not([hidden]) legend').all_inner_texts()
errors = []
try:
  with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = br.new_context(viewport={'width': 1300, 'height': 900}); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL); pg.get_by_role('button', name='Crear una cuenta nueva').click()
    pg.fill('#nm', 'Rosa Gómez'); pg.fill('#em', 'rosa@example.com'); pg.fill('#pw', 'clave-segura-1'); pg.fill('#pw2', 'clave-segura-1')
    pg.get_by_role('button', name='Crear cuenta e ingresar').click(); pg.wait_for_timeout(600)
    pg.get_by_text('Crear mi primer patrimonio').click(); pg.fill('#f-name', 'Familia Gómez'); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(700)
    pg.evaluate("location.hash='activos'"); pg.wait_for_timeout(400)

    print('Orden de los cuadros')
    pg.locator('.view [data-act=new][data-k=a]').first.click(); pg.wait_for_timeout(300)
    pg.fill('#f-name', 'Camioneta'); pg.select_option('#f-cat', 'vehiculo'); pg.fill('#f-value', '250000000'); pg.fill('#f-owner', 'Rosa')
    pg.check('#f-prodon'); pg.wait_for_timeout(150)
    L = legends(pg)
    check(L.index('Desvalorización') == L.index('Plusvalía') + 1, 'Desvalorización va debajo de Plusvalía: %s' % L)
    check(L.index('Déficit') == L.index('Rentabilidad') + 1, 'Déficit va debajo de Rentabilidad')
    check('Cotización en alza' not in L and 'Cotización en baja' not in L, 'un vehículo no muestra Cotización (no tiene precio de mercado)')

    print('Desvalorización')
    check('Se calcula' in pg.locator('#dv-res').inner_text(), 'sin compra y año, explica cómo se calcula')
    pg.fill('#f-compra', '400000000'); pg.fill('#f-anio', str(time.localtime().tm_year - 3))
    dv = pg.locator('#dv-res').inner_text(); pv = pg.locator('#pv-res').inner_text()
    check('Desvalorización' in dv and 'por año' in dv and '150.000.000' in dv, 'calcula la pérdida por año y en total: ' + dv)
    check('bajó' in pv, 'el cuadro Plusvalía avisa que bajó de valor: ' + pv)
    pg.fill('#f-dvm', 'Desgaste por uso')

    print('Rentabilidad y déficit')
    check('Se calcula' in pg.locator('#rt-res').inner_text(), 'Rentabilidad sin ingresos explica cómo se calcula')
    pg.fill('#f-prm', '2000000')
    rt = pg.locator('#rt-res').inner_text()
    check('Rentabilidad' in rt and 'por año' in rt and 'Rendimiento total' in rt and 'desvalorización' in rt, 'Rentabilidad se calcula y suma la desvalorización: ' + rt)
    check('Flujo de efectivo' in pg.locator('#df-res').inner_text(), 'sin salidas, Déficit pide cargar los gastos en Flujo de efectivo')
    pg.locator('#prodbox [data-act=feadd]').click(); pg.select_option('#f-fe-t-0', 'gasto'); pg.fill('#f-fe-n-0', 'Combustible y seguro'); pg.fill('#f-fe-v-0', '3500000')
    df = pg.locator('#df-res').inner_text()
    check('Tiene déficit' in df and '1.500.000' in df, 'cuando cuesta más de lo que deja, muestra el déficit por mes: ' + df)
    if SHOTS: pg.locator('#prodbox').screenshot(path=os.path.join(SHOTS, 'desv-deficit.png'))
    pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(800)
    d = wait_doc(lambda d: d.get('assets'))
    a = d['assets'][0]
    check(a.get('desvm') == 'Desgaste por uso' and a.get('compra') == 400000000 and not a.get('cot'), 'guarda el motivo de la desvalorización')
    row = pg.locator('tr', has_text='Camioneta').first.inner_text()
    check('Desvalorización' in row and 'Déficit' in row, 'la lista de activos muestra desvalorización y déficit: ' + row.replace('\n', ' | '))
    pg.locator('tr', has_text='Camioneta').locator('[data-act=edit][data-k=a]').first.click(); pg.wait_for_timeout(300)
    pg.fill('#f-fe-v-0', '1000000'); pg.wait_for_timeout(100)
    check('Sin déficit' in pg.locator('#df-res').inner_text(), 'si los gastos bajan, dice «Sin déficit»')
    pg.locator('[data-act=mclose2]').click(); pg.wait_for_timeout(200)

    print('Cotización en alza y en baja')
    pg.locator('.view [data-act=new][data-k=a]').first.click(); pg.wait_for_timeout(300)
    pg.fill('#f-name', 'Acciones del Banco Ejemplo'); pg.select_option('#f-cat', 'inversion'); pg.fill('#f-value', '50000000'); pg.fill('#f-owner', 'Rosa')
    pg.check('#f-prodon'); pg.wait_for_timeout(150)
    L = legends(pg)
    check(L == ['Renta', 'Intereses', 'Dividendos', 'Plusvalía', 'Desvalorización', 'Rentabilidad', 'Déficit', 'Cotización en alza', 'Cotización en baja', 'Flujo de efectivo', 'Otros'], 'orden en pares: %s' % L)
    ys = [pg.locator('#prodbox fieldset:not([hidden]) > legend').nth(i).bounding_box()['y'] for i in range(len(L))]
    check(all(ys[i] < ys[i + 1] for i in range(len(ys) - 1)), 'cada cuadro queda debajo del anterior (uno por fila)')
    pg.fill('#f-cqa', '10000'); pg.fill('#f-cqfa', '2026-11-01'); pg.fill('#f-cqb', '12500'); pg.fill('#f-cqfb', '2026-12-01')
    cq = pg.locator('#cq-res').inner_text()
    check('Cotización en alza' in cq and '25' in cq, 'precio que sube → «Cotización en alza» con el porcentaje: ' + cq)
    check('No está en baja' in pg.locator('#cqd-res').inner_text(), 'y el cuadro «Cotización en baja» dice que no está en baja')
    pg.click('#f-cqnew'); pg.wait_for_timeout(100)
    check(pg.input_value('#f-cqa') == '12500' and pg.input_value('#f-cqb') == '' and pg.input_value('#f-cqfa') == '2026-12-01', '«Anotar un precio nuevo» pasa el actual a anterior')
    pg.fill('#f-cqb', '11000')
    cq = pg.locator('#cqd-res').inner_text()
    check('Cotización en baja' in cq and '12' in cq and 'No está en alza' in pg.locator('#cq-res').inner_text(), 'precio que baja → «Cotización en baja»: ' + cq)
    pg.fill('#f-cqfa', '2027-01-01'); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(300)
    check('antes' in pg.locator('#e-cqfa').inner_text(), 'no deja guardar si la fecha anterior es después de la actual')
    pg.fill('#f-cqfa', '2026-12-01'); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(800)
    d = wait_doc(lambda d: len(d.get('assets', [])) == 2)
    c = d['assets'][1].get('cot') or {}
    check(c.get('ant') == 12500 and c.get('act') == 11000 and c.get('fant') == '2026-12-01', 'guarda los precios y fechas: %s' % c)

    print('Panel de control')
    pg.evaluate("location.hash='dashboard'"); pg.wait_for_timeout(500)
    card = pg.locator('#ps-q')
    check(card.count() == 1 and '▼ Cotización en baja' in card.inner_text() and 'Acciones del Banco Ejemplo' in card.inner_text(), 'el panel tiene la sección «Cotización en alza y en baja»')

    print('Ejemplo')
    pg.locator('[data-act=demoenter]').first.evaluate('e=>e.click()'); pg.wait_for_timeout(800); pg.evaluate("location.hash='dashboard'"); pg.wait_for_timeout(500)
    t = pg.locator('#ps-q').inner_text()
    check('▲ Cotización en alza' in t and '▼ Cotización en baja' in t and 'Bitcoin' in t and 'Ethereum' in t, 'los datos de ejemplo traen cotizaciones en alza y en baja')
    tp = pg.locator('#ps-p').inner_text()
    check('Déficit' in tp, 'la sección Propiedades del ejemplo marca un déficit')
    pg.evaluate("location.hash='activos'"); pg.wait_for_timeout(400)
    check('Desvalorización' in pg.locator('tr', has_text='Camioneta Hilux').first.inner_text(), 'en el ejemplo, la camioneta muestra desvalorización')

    print('Celular: sin desbordes')
    m = br.new_context(viewport={'width': 360, 'height': 800}, is_mobile=True, has_touch=True, storage_state=ctx.storage_state()).new_page()
    m.on('pageerror', lambda e: errors.append(str(e)))
    m.goto(URL + '/#dashboard'); m.wait_for_timeout(1200); m.locator('[data-act=demoenter]').first.evaluate('e=>e.click()'); m.wait_for_timeout(800)
    m.evaluate("location.hash='activos'"); m.wait_for_timeout(400)
    m.locator('tr', has_text='Fondo de inversión').locator('[data-act=edit][data-k=a]').first.evaluate('e=>e.click()'); m.wait_for_timeout(300)
    over = m.evaluate("""() => [...document.querySelectorAll('#prodbox *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1) }).length""")
    if SHOTS: m.locator('#pc-cq').screenshot(path=os.path.join(SHOTS, 'cotizacion-celular.png'))
    check(over == 0 and m.locator('#pc-cq').is_visible(), 'en el celular, los cuadros nuevos no se salen de la pantalla')
    check(not errors, 'sin errores de JavaScript: %s' % errors[:3])
finally:
    srv.terminate()
print('\n%d/%d comprobaciones correctas' % (sum(ok), len(ok)))
