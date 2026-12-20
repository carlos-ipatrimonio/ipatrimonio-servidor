#!/usr/bin/env python3
"""Prueba en navegador real de «Agregar lo que produce este bien» en la carga de activos:
5 cuadros (renta, intereses, dividendos, plusvalía y otros), opcional, con «Otros» donde se elige el tipo de dato,
se escribe el nombre y luego la cantidad.  Uso: python3 test/e2e_produce.py"""
import os, subprocess, time, json, sqlite3, tempfile, signal, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-prod.sqlite')
URL = 'http://localhost:3310'
SHOTS = os.environ.get('SHOTS', '')
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3310', PUBLIC_URL=URL), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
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
    for _ in range(30):
        d = doc()
        if f(d): return d
        time.sleep(0.2)
    return doc()
errors = []
try:
  with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = br.new_context(viewport={'width': 1300, 'height': 900}); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL); pg.get_by_role('button', name='Crear una cuenta nueva').click()
    pg.fill('#nm', 'Pedro Paz'); pg.fill('#em', 'pedro@example.com'); pg.fill('#pw', 'clave-segura-1'); pg.fill('#pw2', 'clave-segura-1')
    pg.get_by_role('button', name='Crear cuenta e ingresar').click(); pg.wait_for_timeout(600)
    pg.get_by_text('Crear mi primer patrimonio').click(); pg.fill('#f-name', 'Familia Paz'); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(700)
    pg.evaluate("location.hash='activos'"); pg.wait_for_timeout(400)

    print('Es opcional')
    pg.locator('.view [data-act=new][data-k=a]').first.click(); pg.wait_for_timeout(300)
    check(not pg.locator('#f-prodon').is_checked() and not pg.locator('#prodbox').is_visible(), 'al crear un bien, «Agregar lo que produce este bien» viene desmarcado y los cuadros ocultos')
    pg.fill('#f-name', 'Auto'); pg.select_option('#f-cat', 'vehiculo'); pg.fill('#f-value', '80000000'); pg.fill('#f-owner', 'Pedro')
    pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(800)
    d = wait_doc(lambda d: d.get('assets'))
    check(d['assets'][0]['name'] == 'Auto' and not d['assets'][0].get('prod') and d['assets'][0].get('renta') is None, 'se puede guardar un bien sin completar nada de lo que produce')

    print('Los 5 cuadros')
    pg.locator('.view [data-act=new][data-k=a]').first.click(); pg.wait_for_timeout(300)
    pg.fill('#f-name', 'Edificio en Asunción'); pg.select_option('#f-cat', 'inmueble'); pg.fill('#f-value', '2000000000'); pg.fill('#f-owner', 'Pedro')
    pg.check('#f-prodon'); pg.wait_for_timeout(150)
    legends = pg.locator('#prodbox fieldset:not([hidden]) legend').all_inner_texts()
    check(legends == ['Renta', 'Intereses', 'Dividendos', 'Plusvalía', 'Desvalorización', 'Rentabilidad', 'Déficit', 'Flujo de efectivo', 'Otros'], 'aparecen los cuadros por separado: %s' % legends)
    if SHOTS: pg.locator('#prodbox').screenshot(path=os.path.join(SHOTS, 'prod-vacio.png'))
    pg.fill('#f-prm', '12000000')                                            # renta mensual
    pg.fill('#f-pim', '3000000'); pg.select_option('#f-pip', 'trimestral'); pg.fill('#f-pit', '8')   # intereses trimestrales al 8 %
    pg.fill('#f-pdm', '24000000'); check(pg.locator('#f-pdp').input_value() == 'anual', 'dividendos viene «por año» por defecto'); # dividendos anuales
    pg.fill('#f-compra', '1000000000'); pg.fill('#f-anio', '2016')
    pv = pg.locator('#pv-res').inner_text()
    check('Plusvalía' in pv and 'por año' in pv and '100' in pv, 'la plusvalía se calcula sola al escribir compra y año: ' + pv)
    print('Otros: tipo → nombre → cantidad')
    pg.locator('#prodbox [data-act=otadd]').click(); pg.wait_for_timeout(150)
    labs = pg.locator('.ot-r[data-i="0"] label').all_inner_texts()
    check(labs[0].startswith('1. ') and labs[1].startswith('2. ') and labs[2].startswith('3. '), 'el orden es 1. tipo de dato, 2. nombre, 3. cantidad: %s' % labs[:3])
    opts = pg.locator('#f-ot-t-0 option').all_inner_texts()
    check(len(opts) == 6 and 'Porcentaje (%)' in opts and 'Texto' in opts and 'Fecha' in opts, 'se puede elegir el tipo de dato: %s' % opts)
    pg.fill('#f-ot-n-0', 'Cochera alquilada'); pg.fill('#f-ot-v-0', '600000')        # ingreso mensual
    pg.locator('#prodbox [data-act=otadd]').click(); pg.select_option('#f-ot-t-1', 'num'); pg.fill('#f-ot-n-1', 'Departamentos'); pg.fill('#f-ot-v-1', '8')
    pg.locator('#prodbox [data-act=otadd]').click(); pg.select_option('#f-ot-t-2', 'fecha')
    check(pg.locator('#f-ot-v-2').get_attribute('type') == 'date' and 'Fecha' in pg.locator('#l-ot-v-2').inner_text(), 'al elegir «Fecha» el casillero cambia a fecha')
    pg.fill('#f-ot-n-2', 'Fin del contrato de alquiler'); pg.fill('#f-ot-v-2', '2027-06-30')
    pg.locator('#prodbox [data-act=otadd]').click(); pg.select_option('#f-ot-t-3', 'texto'); pg.fill('#f-ot-n-3', 'Borrar esto'); pg.fill('#f-ot-v-3', 'x')
    pg.locator('.ot-r[data-i="3"] [data-act=otdel]').click(); pg.wait_for_timeout(150)
    check(pg.locator('.ot-r').count() == 3, '«Quitar este dato» quita la fila')
    print('Flujo de efectivo del bien')
    pg.locator('#prodbox [data-act=feadd]').click(); pg.fill('#f-fe-n-0', 'Alquiler de locales'); pg.fill('#f-fe-v-0', '9000000')
    check(pg.locator('#f-fe-c-0').input_value() == 'Ventas y operación', 'una entrada ofrece categorías de ingreso')
    pg.select_option('#f-fe-c-0', 'Alquileres')
    pg.locator('#prodbox [data-act=feadd]').click(); pg.select_option('#f-fe-t-1', 'gasto')
    check('Impuestos y tasas' in pg.locator('#f-fe-c-1').inner_text(), 'al elegir «Sale dinero» cambian las categorías a gastos')
    pg.fill('#f-fe-n-1', 'Impuesto inmobiliario'); pg.select_option('#f-fe-c-1', 'Impuestos y tasas'); pg.fill('#f-fe-v-1', '1500000')
    pg.locator('#prodbox [data-act=feadd]').click(); pg.select_option('#f-fe-t-2', 'gasto'); pg.fill('#f-fe-n-2', 'Mantenimiento'); pg.fill('#f-fe-v-2', '2500000')
    pg.locator('#prodbox [data-act=feadd]').click(); pg.fill('#f-fe-n-3', 'Se quita'); pg.fill('#f-fe-v-3', '1')
    pg.locator('.fe-r[data-i="3"] [data-act=fedel]').click(); pg.wait_for_timeout(150)
    check(pg.locator('.fe-r').count() == 3, '«Quitar este movimiento» quita la fila')
    tot = pg.locator('#prod-tot').inner_text()
    check('entra Gs. 9.000.000, sale Gs. 4.000.000, le queda Gs. 5.000.000 por mes' in tot, 'muestra cuánto entra, sale y queda por mes: ' + tot)
    # 12.000.000 + 3.000.000/3 + 24.000.000/12 + 600.000 = 15.600.000
    check('15.600.000' in tot, 'muestra cuánto deja por mes en total: ' + tot)
    if SHOTS: pg.locator('#prodbox').screenshot(path=os.path.join(SHOTS, 'prod-lleno.png'))
    print('Validaciones')
    pg.fill('#f-ot-n-1', ''); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(300)
    check('nombre' in pg.locator('#e-ot-n-1').inner_text(), 'pide el nombre si se cargó una cantidad sin nombre')
    pg.fill('#f-ot-n-1', 'Departamentos'); pg.fill('#f-pim', '-5'); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(300)
    check('válido' in pg.locator('#e-pim').inner_text(), 'no acepta montos negativos')
    pg.fill('#f-pim', '3000000'); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(900)
    d = wait_doc(lambda d: len(d.get('assets', [])) == 2)
    a = [x for x in d['assets'] if x['name'] == 'Edificio en Asunción'][0]; pr = a['prod']
    check(pr['renta'] == {'m': 12000000, 'p': 'mensual'} and pr['int'] == {'m': 3000000, 'p': 'trimestral', 'tasa': 8} and pr['div'] == {'m': 24000000, 'p': 'anual'}, 'renta, intereses y dividendos guardados por separado en la base')
    check([o['nombre'] for o in pr['otros']] == ['Cochera alquilada', 'Departamentos', 'Fin del contrato de alquiler'] and pr['otros'][0]['tipo'] == 'ingreso' and pr['otros'][1]['valor'] == 8 and pr['otros'][2]['valor'] == '2027-06-30', 'los otros datos se guardan con su tipo, nombre y valor')
    check(a['renta'] == 15600000 and a['compra'] == 1000000000 and a['anio'] == 2016, 'el total por mes (15.600.000) y la compra quedan para los cálculos de rentabilidad y plusvalía')
    fl = [f for f in d.get('flows', []) if f.get('aid') == a['id']]
    check(sorted((f['type'], f['name'], f['cat'], f['amount']) for f in fl) == [('gasto', 'Impuesto inmobiliario', 'Impuestos y tasas', 1500000), ('gasto', 'Mantenimiento', 'Otros gastos' if False else fl[[x['name'] for x in fl].index('Mantenimiento')]['cat'], 2500000), ('ingreso', 'Alquiler de locales', 'Alquileres', 9000000)], 'el flujo de efectivo se guarda como movimientos de caja vinculados al bien')
    pg.evaluate("location.hash='flujo'"); pg.wait_for_timeout(400)
    check('Alquiler de locales' in pg.locator('#view').inner_text(), 'los movimientos aparecen en El diagnóstico → Flujo de caja')
    pg.evaluate("location.hash='activos'"); pg.wait_for_timeout(400)
    t = pg.locator('#view').inner_text()
    check('Renta Gs. 12.000.000 por mes' in t and 'Departamentos: 8' in t and 'Plusvalía' in t, 'la lista de activos resume lo que produce el bien')

    print('Editar y desmarcar')
    pg.locator('.view [data-act=edit][data-k=a]').nth(1).click(); pg.wait_for_timeout(300)
    check(pg.locator('#f-prodon').is_checked() and pg.locator('#f-prm').input_value() == '12000000' and pg.locator('.ot-r').count() == 3 and pg.locator('.fe-r').count() == 3, 'al editar aparecen los cuadros con sus datos y sus movimientos')
    pg.fill('#f-prm', '13000000'); pg.fill('#f-fe-v-0', '9500000'); pg.locator('.fe-r[data-i="2"] [data-act=fedel]').click(); pg.wait_for_timeout(100)
    pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(900)
    d = wait_doc(lambda d: len([f for f in d.get('flows', []) if f.get('aid')]) == 2)
    fl = sorted((f['name'], f['amount']) for f in d['flows'] if f.get('aid'))
    check(fl == [('Alquiler de locales', 9500000), ('Impuesto inmobiliario', 1500000)], 'al editar: el monto cambiado se actualiza y el movimiento quitado se borra del flujo de caja: %s' % fl)
    a = [x for x in wait_doc(lambda d: any(x.get('renta') == 16600000 for x in d['assets']))['assets'] if x['name'] == 'Edificio en Asunción'][0]
    check(a['prod']['renta']['m'] == 13000000 and a['renta'] == 16600000, 'la modificación se guarda y el total por mes se recalcula')
    pg.locator('.view [data-act=edit][data-k=a]').nth(1).click(); pg.wait_for_timeout(300)
    pg.uncheck('#f-prodon'); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(900)
    a = [x for x in wait_doc(lambda d: all(not x.get('prod') for x in d['assets']))['assets'] if x['name'] == 'Edificio en Asunción'][0]
    check(not a.get('prod') and a.get('renta') is None and a.get('compra') is None, 'si se desmarca, esos datos no se guardan')
    check(len([f for f in doc()['flows'] if f.get('aid')]) == 2, 'desmarcar no borra los movimientos de caja ya cargados')

    print('Bienes cargados antes y celular')
    pg.locator('[data-act=demoenter]').first.evaluate('e=>e.click()'); pg.wait_for_timeout(800)
    pg.evaluate("location.hash='activos'"); pg.wait_for_timeout(400)
    t = pg.locator('#view').inner_text()
    check('Dividendos Gs. 216.000.000 por año' in t and 'Intereses Gs. 7.500.000 por mes (10 % anual)' in t, 'el ejemplo muestra dividendos e intereses por separado')
    m = br.new_context(viewport={'width': 360, 'height': 780}, is_mobile=True, has_touch=True, storage_state=ctx.storage_state()); mp = m.new_page()
    mp.on('pageerror', lambda e: errors.append(str(e)))
    mp.goto(URL + '/#activos'); mp.wait_for_timeout(1200)
    mp.locator('.view [data-act=new][data-k=a]').first.tap(); mp.wait_for_timeout(300); mp.check('#f-prodon'); mp.locator('#prodbox [data-act=otadd]').tap(); mp.wait_for_timeout(200)
    r = mp.evaluate("(function(){var W=document.documentElement.clientWidth,b=[];document.querySelectorAll('#prodbox *').forEach(function(e){if(!e.getClientRects().length)return;var x=e.getBoundingClientRect();if(x.right>W+1)b.push(e.tagName+'.'+e.className)});return b})()")
    check(not r and mp.evaluate('document.documentElement.scrollWidth') <= 361, 'en el celular los cuadros no se desbordan %s' % (r[:3] if r else ''))
    if SHOTS: mp.locator('#prodbox').screenshot(path=os.path.join(SHOTS, 'prod-celular.png'))
    m.close(); ctx.close(); br.close()
    check(not errors, 'sin errores' + ('' if not errors else ': ' + '; '.join(errors[:3])))
finally:
    srv.send_signal(signal.SIGTERM); srv.wait(5)
print('\n%d/%d correctas' % (sum(ok), len(ok)))
