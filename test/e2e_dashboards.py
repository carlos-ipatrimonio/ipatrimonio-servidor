#!/usr/bin/env python3
"""Prueba en navegador real de la pestaña «Dashboard» de los 5 módulos.
Verifica que cada gráfico se dibuje, con datos de ejemplo y sin datos, que el detalle aparezca al tocar
y que nada se desborde en computadora ni celular.
Uso: python3 test/e2e_dashboards.py"""
import os, subprocess, time, tempfile, signal, urllib.request, json
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-dash.sqlite')
URL = 'http://localhost:3291'
SHOTS = os.environ.get('SHOTS', '')
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3291', PUBLIC_URL=URL), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
for _ in range(50):
    try: urllib.request.urlopen(URL + '/salud', timeout=1); break
    except Exception: time.sleep(0.1)
ok, errors = [], []
def check(c, m):
    print(('  ✔ ' if c else '  ✖ ') + m); ok.append(bool(c))
MODS = [('diagnostico', 'Barras,Histograma,Columnas en cascada,Burbujas'), ('estrategia', 'Barras,Columnas,Burbujas,Columnas apiladas'),
        ('legal', 'Barras,Columnas,Barras dobles,Burbujas'), ('financiero', 'Burbujas,Barras,Histograma,Columnas'), ('gobernanza', 'Columnas apiladas,Barras apiladas,Barras,Columnas')]
STATE = r"""(function(){var W=document.documentElement.clientWidth,D=document.querySelector('#dash-mod'),bad=[],out=[];if(!D)return null;
 D.querySelectorAll('*').forEach(function(e){if(e.closest('svg')||e.closest('.tbl-wrap')||!e.getClientRects().length||e.closest('.dbox'))return;var r=e.getBoundingClientRect();if(r.right>W+1)bad.push(e.className||e.tagName)});
 D.querySelectorAll('.dbox svg').forEach(function(s){var S=s.getBoundingClientRect();s.querySelectorAll('text').forEach(function(t){var r=t.getBoundingClientRect();if(r.left<S.left-1.5||r.right>S.right+1.5||r.bottom>S.bottom+2||r.top<S.top-2)out.push(t.textContent)});});
 return {sw:document.documentElement.scrollWidth,W:W,bad:bad.slice(0,5),out:out.slice(0,5),nan:/NaN|undefined|Infinity/.test(D.innerHTML),relojes:D.querySelectorAll('#tablero .tg').length,agujas:D.querySelectorAll('.tneedle').length,cards:D.querySelectorAll('.dcard').length,svgs:D.querySelectorAll('.dbox svg').length,
  marks:[].map.call(D.querySelectorAll('.dbox'),function(b){return b.querySelectorAll('.dm').length}),chips:[].map.call(D.querySelectorAll('.dhd .chip'),function(c){return c.textContent}).join(','),vacios:D.querySelectorAll('.empty-st').length}})()"""
def ver(pg, m):
    pg.evaluate("h=>{location.hash=h}", 'tablero-' + m); pg.wait_for_timeout(1150); return pg.evaluate(STATE)
def shot(pg, n):
    if SHOTS:
        pg.add_style_tag(content='.top{position:static!important}'); pg.locator('#dash-mod').screenshot(path=os.path.join(SHOTS, n + '.png'))
try:
  with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = br.new_context(viewport={'width': 1300, 'height': 900}); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL); pg.get_by_role('button', name='Crear una cuenta nueva').click()
    pg.fill('#nm', 'Rosa Benítez'); pg.fill('#em', 'rosa@example.com'); pg.fill('#pw', 'clave-segura-1'); pg.fill('#pw2', 'clave-segura-1')
    pg.get_by_role('button', name='Crear cuenta e ingresar').click(); pg.wait_for_timeout(600)
    pg.get_by_text('Crear mi primer patrimonio').click(); pg.fill('#f-name', 'Familia Benítez'); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(700)

    print('Patrimonio vacío: avisa qué falta cargar, sin errores')
    pg.locator('[data-act=modo][data-v=ind]').click(); pg.wait_for_timeout(300)
    for m, _ in MODS:
        r = ver(pg, m); check(r and r['cards'] == 4 and r['relojes'] == 4 and not r['nan'] and r['vacios'] + r['svgs'] == 4 and not r['bad'], '%s: %d avisos y %d gráficos' % (m, r['vacios'], r['svgs']))
    pg.wait_for_timeout(1500); shot(pg, 'vacio')

    print('La pestaña está en los 5 módulos y se abre al tocarla')
    pg.evaluate("location.hash='dashboard'"); pg.wait_for_timeout(300)
    pg.locator('[data-act=demoenter]').first.click(); pg.wait_for_timeout(700)
    for v in ('diagnostico', 'objetivos', 'estructuracion', 'financiero', 'gobernanza'):
        pg.evaluate("h=>{location.hash=h}", v); pg.wait_for_timeout(250)
        b = pg.locator('.view .chips button', has_text='Dashboard'); n = b.count(); b.first.click(); pg.wait_for_timeout(250)
        check(n == 1 and pg.locator('#dash-mod').count() == 1 and pg.locator('.view .chips button.on').first.inner_text() == 'Dashboard', v)

    pg.wait_for_timeout(2500)
    print('Gráficos, detalle y tabla con datos de ejemplo')
    for pat in ('demo1', 'demo2'):
        pg.locator('#psel').select_option(pat); pg.wait_for_timeout(300)
        for m, tipos in MODS:
            r = ver(pg, m); check(r['svgs'] + r['vacios'] == 4 and all(r['marks']) and r['relojes'] == 4 and r['agujas'] >= 3 and not r['nan'] and r['chips'] == tipos and not r['out'], '%s · %s: %s' % (pat, m, r if r['out'] or r['nan'] or r['chips'] != tipos else r['marks']))
            shot(pg, '%s-%s' % (pat, m))
    pg.locator('#psel').select_option('demo1'); ver(pg, 'diagnostico')
    g = pg.locator('#tablero .tg').first.inner_text(); check('13,5 %' in g and 'Bien' in g, 'tablero: endeudamiento 13,5 % en verde')
    pg.locator('#tablero .tg').nth(2).click(); pg.wait_for_timeout(300); check('Nuevo movimiento' in pg.locator('#view').inner_text(), 'tocar un reloj lleva a sus datos'); ver(pg, 'diagnostico')
    k = pg.locator('#db-cat .dm').first; k.scroll_into_view_if_needed(); pg.wait_for_timeout(200); k.hover(); pg.wait_for_timeout(150)
    check(pg.locator('#dtip').is_visible() and 'Gs.' in pg.locator('#dtip').inner_text(), 'el detalle aparece al pasar por una barra')
    pg.locator('#dc-cat summary').click(); check(pg.locator('#dc-cat tbody tr').count() > 2, '«Ver los números» abre la tabla')
    pg.locator('#cursel').select_option('USD'); pg.wait_for_timeout(300); pg.locator('#dc-cat summary').click()
    check('US$' in pg.locator('#dc-cat table').inner_text(), 'los montos siguen la moneda elegida')
    ver(pg, 'financiero'); pg.locator('#dc-deu .dft [data-act=nav]').click(); pg.wait_for_timeout(300)
    check('Mapa de acreedores' in pg.locator('#view').inner_text(), 'el botón de cada gráfico lleva a sus datos')
    pg.locator('#cursel').select_option('PYG')
    if SHOTS:
        pg.evaluate("document.documentElement.setAttribute('data-theme','dark')")
        for m, _ in MODS: ver(pg, m); shot(pg, 'oscuro-' + m)

    print('Nada se desborda')
    for w in (1300, 1024, 768, 390, 320):
        cx = br.new_context(viewport={'width': w, 'height': 860}, is_mobile=w < 900, has_touch=w < 900, storage_state=ctx.storage_state())
        pp = cx.new_page(); pp.on('pageerror', lambda e: errors.append(str(e)))
        pp.goto(URL + '/#dashboard'); pp.wait_for_timeout(900)
        pp.locator('[data-act=demoenter]').first.evaluate('e=>e.click()'); pp.wait_for_timeout(3200 if w == 390 else 500); mal = []
        for m, _ in MODS:
            r = ver(pp, m)
            if r['sw'] > r['W'] + 1 or r['bad'] or r['out']: mal.append((m, r['bad'], r['out'], r['sw']))
            if w == 390: shot(pp, 'cel-' + m)
        if w == 390:
            k = pp.locator('#db-cro .dm').first; k.scroll_into_view_if_needed(); pp.wait_for_timeout(300); k.tap(); pp.wait_for_timeout(150); check(pp.locator('#dtip').is_visible(), 'en el celular el detalle aparece al tocar')
        check(not mal, '%d px %s' % (w, mal or ''))
        cx.close()
    ctx.close(); br.close()
    check(not errors, 'sin errores ' + '; '.join(errors[:3]))
finally:
    srv.send_signal(signal.SIGTERM); srv.wait(5)
print('\n%d/%d correctas' % (sum(ok), len(ok)))
raise SystemExit(0 if all(ok) else 1)
