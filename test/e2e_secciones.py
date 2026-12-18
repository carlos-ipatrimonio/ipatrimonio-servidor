#!/usr/bin/env python3
"""Prueba en navegador real de «Su patrimonio, por secciones» en el Panel de control:
regalías, propiedades, acciones, herederos y beneficiarios, y criptomonedas.
Carga datos MUY largos y verifica que se guarden y que nada se desborde en computadora ni celular.
Uso: python3 test/e2e_secciones.py"""
import os, subprocess, time, json, sqlite3, tempfile, signal, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-secc.sqlite')
URL = 'http://localhost:3290'
SHOTS = os.environ.get('SHOTS', '')
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3290', PUBLIC_URL=URL), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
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
def submit(pg): pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(700)
OVER = r"""(function(){var W=document.documentElement.clientWidth,bad=[];
 document.querySelectorAll('#ps-secc *').forEach(function(e){if(!e.getClientRects().length)return;var r=e.getBoundingClientRect(),c=e.closest('.ps-card');var lim=c?c.getBoundingClientRect().right:W;
  if(r.right>lim+1)bad.push((e.className||e.tagName)+': '+(e.innerText||'').slice(0,40)+' +'+Math.round(r.right-lim));
  if(getComputedStyle(e).overflowX==='visible'&&e.scrollWidth>e.clientWidth+2&&e.children.length===0)bad.push('texto más ancho: '+(e.innerText||'').slice(0,40))});
 return {sw:document.documentElement.scrollWidth,W:W,bad:bad.slice(0,5)}})()"""
LARGO = 'Contrato de licencia de uso de la marca registrada «Sabores del Paraguay Profundo» para todas las sucursales del Departamento Central y del Alto Paraná'
PEGADO = 'Tierra_' + 'x' * 90
errors = []
try:
  with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = br.new_context(viewport={'width': 1300, 'height': 900}); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL); pg.get_by_role('button', name='Crear una cuenta nueva').click()
    pg.fill('#nm', 'Rosa Benítez'); pg.fill('#em', 'rosa@example.com'); pg.fill('#pw', 'clave-segura-1'); pg.fill('#pw2', 'clave-segura-1')
    pg.get_by_role('button', name='Crear cuenta e ingresar').click(); pg.wait_for_timeout(600)
    pg.get_by_text('Crear mi primer patrimonio').click(); pg.fill('#f-name', 'Familia Benítez'); submit(pg)
    pg.locator('[data-nav=dashboard]').first.click(); pg.wait_for_timeout(500)
    t = pg.locator('#ps-secc').inner_text()
    for s in ['Su patrimonio, por secciones', 'Regalías', 'Propiedades', 'Acciones y participaciones', 'Herederos y beneficiarios', 'Criptomonedas']:
        check(s.lower() in t.lower(), 'el Panel de control muestra «%s»' % s)

    print('Propiedad con nombre larguísimo y sin espacios')
    pg.locator('#ps-p [data-act=psnew]').click()
    check(pg.locator('#f-cat').input_value() == 'inmueble', '«Agregar propiedad» ya elige la categoría inmueble')
    pg.fill('#f-name', PEGADO[:80]); pg.fill('#f-value', '1500000000'); pg.fill('#f-owner', 'Rosa Benítez de Ortega y Herederos Sucesores')
    pg.check('#f-prodon'); pg.fill('#f-compra', '900000000'); pg.fill('#f-anio', '2015'); pg.fill('#f-finca', '12.345'); pg.fill('#f-distrito', 'San Juan Bautista de las Misiones')
    submit(pg)
    d = wait_doc(lambda d: d.get('assets'))
    check(d['assets'][0]['cat'] == 'inmueble' and d['assets'][0]['tit']['finca'] == '12.345', 'propiedad guardada en la base con sus datos del título')

    print('Regalía con textos largos')
    pg.locator('#ps-y [data-act=new][data-k=y]').click()
    pg.fill('#f-name', LARGO[:120]); pg.fill('#f-pagador', 'Franquicias Gastronómicas Internacionales del Mercosur S.A.'); pg.fill('#f-benef', 'Rosa Benítez')
    pg.select_option('#f-modo', 'pct'); pg.fill('#f-pct', '5'); pg.fill('#f-amount', '12000000'); pg.select_option('#f-peri', 'trimestral')
    pg.fill('#f-ven', time.strftime('%Y-%m-%d', time.localtime(time.time() + 20 * 86400)))
    submit(pg)
    d = wait_doc(lambda d: d.get('reg'))
    check(len(d.get('reg', [])) == 1 and d['reg'][0]['peri'] == 'trimestral', 'regalía guardada en la base')
    t = pg.locator('#ps-y').inner_text()
    check('4.000.000' in t, 'la regalía trimestral se muestra también por mes (12.000.000 ÷ 3)')
    check('Vence en' in t, 'avisa que el contrato vence pronto')
    pg.locator('[data-act=bell]').click(); pg.wait_for_timeout(300)
    check('Regalía:' in pg.locator('#ndrop').inner_text(), 'la campana avisa que el contrato de la regalía vence pronto')
    pg.locator('[data-act=bell]').click(); pg.wait_for_timeout(200)

    print('Acciones, herederos y criptomonedas')
    pg.locator('#ps-a [data-act=psacc]').click()
    check(pg.locator('#f-tipo').input_value() == 'acc', '«Agregar acciones» ya elige el tipo acciones')
    pg.fill('#f-name', 'Distribuidora de Alimentos y Bebidas del Paraguay Sociedad Anónima Emisora de Capital Abierto'); pg.fill('#f-titular', 'Rosa Benítez'); pg.fill('#f-capital', '800000000'); pg.fill('#f-cant', '4500'); pg.fill('#f-benef', 'Ana, Diego y Lucía Benítez Ortega en partes iguales')
    submit(pg)
    pg.locator('#ps-h [data-act=new][data-k=h]').click(); pg.wait_for_timeout(300)
    pg.fill('#f-name', 'María Fernanda de los Ángeles Benítez Ortega de Giménez'); pg.fill('#f-pct', '60'); submit(pg)
    pg.locator('#ps-c [data-act=psnew]').click()
    check(pg.locator('#f-cat').input_value() == 'cripto', '«Agregar criptomoneda» ya elige la categoría criptomonedas')
    check(pg.locator('#cribox').is_visible() and 'nunca escriba' in pg.locator('#cribox').inner_text().lower(), 'el formulario de cripto advierte no escribir claves')
    pg.fill('#f-name', 'Bitcoin'); pg.fill('#f-csym', 'btc'); pg.fill('#f-cqty', '0.25'); pg.fill('#f-cprc', '90000'); pg.select_option('#f-cur', 'USD')
    pg.locator('#f-ccalc').click(); check(pg.locator('#f-value').input_value() == '22500', 'calcula el valor: 0,25 × 90.000 = 22.500')
    pg.fill('#f-owner', 'Rosa Benítez'); pg.fill('#f-cdonde', 'Billetera de hardware guardada en la caja fuerte del banco')
    submit(pg)
    d = wait_doc(lambda d: any(a['cat'] == 'cripto' for a in d.get('assets', [])) and d.get('heirs') and any(s.get('tipo') == 'acc' for s in d.get('seg', [])))
    c = [a for a in d['assets'] if a['cat'] == 'cripto'][0]
    check(c['cri']['sym'] == 'BTC' and c['cri']['qty'] == 0.25, 'criptomoneda guardada con símbolo y cantidad')
    check(any(s.get('tipo') == 'acc' for s in d['seg']) and d['heirs'][0]['pct'] == 60, 'acciones y heredero guardados')
    t = pg.locator('#ps-c').inner_text(); check('Falta plan de acceso' in t, 'avisa si falta quién sabe cómo acceder a la cripto')
    t = pg.locator('#ps-h').inner_text(); check('60 %' in t and 'debería dar 100' in t, 'herederos: muestra el porcentaje asignado y avisa que falta llegar a 100 %')
    check('Ana, Diego y Lucía' in t, 'beneficiarios de las acciones aparecen en Herederos y beneficiarios')
    kp = pg.locator('.view .kpi').nth(1).inner_text()
    check('1.666.500.000' in kp, 'la cripto suma al total de activos (1.500 millones + 22.500 USD): ' + kp.split(chr(10))[1] if len(kp.split(chr(10)))>1 else kp)

    print('Editar, dar de baja y reactivar desde la tarjeta')
    pg.locator('#ps-y [data-act=edit][data-k=y]').click(); pg.select_option('#f-peri', 'mensual'); submit(pg)
    check(wait_doc(lambda d: d['reg'][0]['peri'] == 'mensual')['reg'][0]['peri'] == 'mensual', 'modificación de la regalía guardada')
    pg.locator('#ps-y [data-act=baja][data-k=y]').click(); submit(pg)
    check(not wait_doc(lambda d: not d.get('reg')).get('reg'), 'baja de la regalía guardada')
    pg.evaluate("location.hash='altasbajas'"); pg.wait_for_timeout(400)
    pg.locator('[data-act=reac][data-k=y]').first.click()
    check(len(wait_doc(lambda d: d.get('reg')).get('reg', [])) == 1, 'regalía reactivada')

    print('Nada se desborda')
    for w in (1300, 1024, 390, 360, 320):
        cx = br.new_context(viewport={'width': w, 'height': 860}, is_mobile=w < 900, has_touch=w < 900, storage_state=ctx.storage_state())
        pp = cx.new_page(); pp.on('pageerror', lambda e: errors.append(str(e)))
        pp.goto(URL + '/#dashboard'); pp.wait_for_timeout(1200)
        r = pp.evaluate(OVER)
        check(r['sw'] <= r['W'] + 1 and not r['bad'], 'sin desbordes a %d px %s' % (w, r['bad'] or ''))
        if SHOTS and w in (1300, 360):
            pp.locator('#ps-secc').screenshot(path=os.path.join(SHOTS, 'secc-%d.png' % w))
        if w == 360:
            pp.locator('[data-act=demoenter]').first.evaluate('e=>e.click()'); pp.wait_for_timeout(800)
            r = pp.evaluate(OVER); check(r['sw'] <= r['W'] + 1 and not r['bad'], 'con los datos de ejemplo, sin desbordes a 360 px')
            pp.locator('#ps-h [data-act=psmore]').first.evaluate('e=>e.click()') if pp.locator('#ps-h [data-act=psmore]').count() else None
            if SHOTS: pp.locator('#ps-secc').screenshot(path=os.path.join(SHOTS, 'secc-ejemplo-360.png'))
        cx.close()
    ctx.close(); br.close()
    check(not errors, 'sin errores' + ('' if not errors else ': ' + '; '.join(errors[:3])))
finally:
    srv.send_signal(signal.SIGTERM); srv.wait(5)
print('\n%d/%d correctas' % (sum(ok), len(ok)))
