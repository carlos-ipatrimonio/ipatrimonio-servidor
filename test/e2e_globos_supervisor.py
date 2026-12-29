#!/usr/bin/env python3
"""Prueba en navegador real: globos de El diagnóstico, usuario normal con los cinco módulos y supervisor que corrige.
Uso: python3 test/e2e_globos_supervisor.py   (requiere Playwright para Python y Chrome). Datos ficticios."""
import os, subprocess, time, json, sqlite3, tempfile, urllib.request
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-globos.sqlite'); URL = 'http://localhost:3250'; SHOTS = os.environ.get('SHOTS', '')
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3250', PUBLIC_URL=URL, SUPERVISORES='silvio@example.com'), stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
for _ in range(50):
    try: urllib.request.urlopen(URL + '/salud', timeout=1); break
    except Exception: time.sleep(0.1)
ok = []
def check(c, m):
    print(('  ✔ ' if c else '  ✖ ') + m); ok.append(bool(c))
def q(s):
    c = sqlite3.connect(DBF); r = c.execute(s).fetchall(); c.close(); return r
def shot(pg, n):
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, n))
errors, writes = [], []
def pagina(br, w, h):
    pg = br.new_context(viewport={'width': w, 'height': h}, color_scheme='light').new_page()
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text)); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('request', lambda r: r.method != 'GET' and '/api/' in r.url and writes.append((r.method, r.url)))
    pg.goto(URL); pg.wait_for_timeout(400); return pg
def registrar(pg, n, e):
    pg.get_by_role('button', name='Crear una cuenta nueva').click()
    aviso = pg.locator('#av-sup').inner_text()
    for k, v in (('nm', n), ('em', e), ('pw', 'clave-segura-1'), ('pw2', 'clave-segura-1')): pg.fill('#' + k, v)
    pg.get_by_role('button', name='Crear cuenta e ingresar').click(); pg.wait_for_timeout(900)
    if pg.locator('[data-act=modinst]').count(): pg.locator('[data-act=modinst]').click(); pg.wait_for_timeout(500)
    pg.get_by_text('Crear mi primer patrimonio').click(); pg.fill('#f-name', 'Patrimonio de ' + n); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(1200)
    return aviso
def bien(pg, nombre, valor, titular, partes=(), emo=''):
    pg.locator('main [data-act=new][data-k=a]:visible').first.click(); pg.wait_for_timeout(120)  # la ventana enfoca «Nombre» a los 30 ms
    pg.fill('#f-name', nombre); pg.fill('#f-value', str(valor)); pg.fill('#f-owner', titular)
    if emo: pg.select_option('#f-emo', emo)
    for i, (t, n, p) in enumerate(partes):
        if i != 1: pg.locator('[data-act=lugadd]').click()
        r = pg.locator('.lug-r').nth(i); r.locator('[data-l=t]').select_option(t); r.locator('[data-l=n]').fill(n); r.locator('[data-l=p]').fill(str(p))
    pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(250)
def globo(pg, k): pg.locator('.gl [data-act=glo][data-v=%s]' % k).click(); pg.wait_for_timeout(200); return pg.locator('.gl-pi').inner_text()
try:
  with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    print('1. Usuario normal, celular')
    pg = pagina(br, 390, 844)
    a = registrar(pg, 'Rosa', 'rosa@example.com')
    check('supervisor de Multicont puede ver y corregir tus datos' in a, 'aviso al crear la cuenta')
    nav = pg.locator('#side .nav').inner_text() if pg.locator('#side .nav').count() else ''
    nav = pg.evaluate("document.querySelector('#side .nav').textContent")
    check(all(x in nav for x in ('El diagnóstico', 'La estrategia', 'La arquitectura legal', 'El plan financiero', 'La gobernanza')), 'el usuario normal tiene los cinco módulos en el menú')
    check(pg.locator('#side .nav .nlock').count() == 0, 'los cinco están abiertos, sin candado')
    for v in ('objetivos', 'estructuracion', 'financiero', 'gobernanza', 'dashboard'):
        pg.evaluate("v=>location.hash=v", v); pg.wait_for_timeout(250)
        x = pg.locator('main.view').inner_text(); check(len(x) > 150 and 'NaN' not in x and 'undefined' not in x and 'Instalá el módulo' not in x and pg.evaluate('document.documentElement.scrollWidth') <= 390, 'abre ' + v + ': ' + pg.locator('main h1').inner_text())
    pg.evaluate("location.hash='globos'"); pg.wait_for_timeout(200)
    bien(pg, 'El campo', 2400000000, 'Rosa', [('per', '', 20), ('soc', 'Sociedad Ganadera', 40), ('fid', 'Fideicomiso Familiar', 20), ('suc', '', 20)], 'Alto')
    bien(pg, 'El local del centro', 900000000, 'Rosa', [('per', '', 50), ('soc', 'Sociedad Inmobiliaria', 50)], 'Bajo')
    bien(pg, 'El depósito', 480000000, 'Depósitos del Sur S.A.', emo='Bajo')
    bien(pg, 'El anillo de la abuela', 2000000, 'Rosa', emo='Altísimo')
    check('3.782.000.000' in pg.locator('.gl-tot').inner_text(), 'el total cuenta cada bien una sola vez: ' + pg.locator('.gl-tot').inner_text())
    pg.wait_for_timeout(4600); pg.evaluate('scrollTo(0,0)'); shot(pg, 'm1.png'); pg.evaluate('scrollTo(0,420)'); shot(pg, 'm7.png')
    t = globo(pg, 'cru'); check('El campo' in t and '40 % Sociedad Ganadera' in t and '20 % en sucesión' in t and 'El depósito' not in t, 'Entreverado muestra porcentajes y solo los repartidos'); shot(pg, 'm2.png')
    pg.locator('.gl-x').click(); check(not pg.locator('.gl-pi').is_visible(), '«Volver a los globos» cierra la hoja')
    globo(pg, 'hol'); pg.locator('[data-act=holdnew]').click(); pg.fill('#f-name', 'Holding Familiar')
    pg.get_by_label('Sociedad Inmobiliaria').check(); pg.get_by_label('Depósitos del Sur S.A.').check(); shot(pg, 'm3.png'); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(300)
    t = pg.locator('.gl-pi').inner_text(); check('Holding Familiar' in t and 'Fuera del holding' in t and 'Sociedad Ganadera' in t, 'el holding separa las que están y las que no'); shot(pg, 'm4.png')
    pg.locator('.gl-x').click(); t = globo(pg, 'soc'); check('Fuera del holding' in t and 'En el holding' in t, 'cada bien dice si su sociedad está en el holding'); pg.locator('.gl-x').click()
    t = globo(pg, 'per'); check('anillo' in t and 'El campo' not in t and 'Altísimo' in t, 'solo a tu nombre'); pg.locator('.gl-x').click()
    t = globo(pg, 'si'); check('Tus acciones' in t and 'Siguen en la sociedad' in t, 'si te pasa algo: las acciones pasan, los bienes siguen'); shot(pg, 'm5.png'); pg.locator('.gl-x').click()
    print('2. Porcentajes que no suman 100')
    globo(pg, 'cru'); pg.locator('.gl-pi [data-act=edit]').first.click(); pg.wait_for_timeout(120); pg.locator('.lug-r').first.locator('[data-l=p]').fill('30'); pg.locator('#lugbox').scroll_into_view_if_needed(); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(200)
    check('110' in pg.locator('#e-lug').inner_text(), 'avisa y no guarda'); pg.locator('#lugbox').scroll_into_view_if_needed(); shot(pg, 'm6.png')
    check(pg.evaluate('document.documentElement.scrollWidth') <= 390, 'sin desborde en el celular')
    pg.locator('[data-act=mclose2]').click(); pg.wait_for_timeout(1200)
    d = json.loads(q("SELECT datos FROM patrimonios")[0][0]); check(d['assets'][0]['lug'][0]['p'] == 20 and len(d['holds']) == 1, 'quedó guardado en la base')
    pg.reload(); pg.wait_for_timeout(1000); check('El campo' in globo(pg, 'cru'), 'al volver a entrar sigue todo')

    print('3. Supervisor, computador')
    sp = pagina(br, 1366, 900); registrar(sp, 'Silvio', 'silvio@example.com')
    check('La gobernanza' in sp.evaluate("document.querySelector('#side .nav').textContent"), 'el supervisor ve todos los módulos')
    sp.locator('#nav-sup').click(); sp.wait_for_timeout(500); sp.locator('#overlay tr', has_text='rosa@example.com').locator('[data-act=supver]').click(); sp.wait_for_timeout(1500)
    writes.clear(); v0 = q("SELECT version FROM patrimonios WHERE nombre LIKE '%Rosa%'")[0][0]
    for v in ('dashboard', 'objetivos', 'estructuracion', 'financiero', 'gobernanza', 'globos'):
        sp.evaluate("v=>location.hash=v", v); sp.wait_for_timeout(200)
        x = sp.locator('main.view').inner_text(); check('NaN' not in x and 'undefined' not in x, 've ' + v)
    sp.wait_for_timeout(700); check(not writes, 'mirar no escribe nada: %s' % writes); shot(sp, 'd1.png')
    globo(sp, 'soc'); shot(sp, 'd2.png')
    f = sp.locator('.gl-r', has_text='El depósito'); f.locator('[data-act=edit]').click(); sp.wait_for_timeout(120); sp.fill('#f-value', '500000000'); sp.locator('#mf [type=submit]').click(); sp.wait_for_timeout(700)
    bien(sp, 'Reloj de oro', 15000000, 'Rosa', emo='Medio'); sp.wait_for_timeout(700)
    globo(sp, 'per'); sp.locator('.gl-r', has_text='anillo').locator('[data-act=del]').click(); sp.locator('[data-act=delok]').click(); sp.wait_for_timeout(1000)
    h = q("SELECT texto,usuario_txt,fecha FROM historial WHERE usuario_txt LIKE '%Supervisor'"); print('    ', *h, sep='\n     ')
    tx = ' | '.join(x[0] for x in h)
    check('Corrigió el bien «El depósito»: monto: de 480.000.000 a 500.000.000' in tx and 'Agregó el bien «Reloj de oro»' in tx and 'Borró el bien «El anillo de la abuela»' in tx, 'historial con lo que corrigió, agregó y borró')
    check(all(x[1] == 'Silvio · Supervisor' and x[2] for x in h), 'a nombre de Silvio y con fecha')
    check(all('/api/supervision/' in w[1] for w in writes), 'solo escribe por la ruta del supervisor')
    sp.evaluate("location.hash='activos'"); sp.wait_for_timeout(200)
    b = sp.locator('[data-act=stageclose]'); b.first.click(force=True); sp.wait_for_timeout(200)
    check('no hacer esto por el usuario' in sp.locator('.toast').inner_text(), 'no cierra etapas por el usuario')
    # corrige y sale enseguida: no se pierde
    sp.evaluate("location.hash='globos'"); sp.wait_for_timeout(200); globo(sp, 'per'); sp.locator('.gl-r', has_text='Reloj').locator('[data-act=edit]').click(); sp.wait_for_timeout(120); sp.fill('#f-value', '16000000'); sp.locator('#mf [type=submit]').click(); sp.locator('.demo-bar [data-act=demoexit]').click(); sp.wait_for_timeout(1200)
    check('Silvio' in sp.locator('#psel').inner_text() and '16000000' in q("SELECT datos FROM patrimonios WHERE nombre LIKE '%Rosa%'")[0][0], 'si sale enseguida, la corrección se guarda y vuelve a su cuenta')
    n = q("SELECT datos FROM patrimonios WHERE nombre LIKE '%Silvio%'")[0][0]; check('Reloj' not in n, 'su propia cuenta no se mezcla')
    print('4. Rosa ve la corrección, en computador')
    pg.set_viewport_size({'width': 1366, 'height': 900}); pg.reload(); pg.wait_for_timeout(1000); t = globo(pg, 'per'); check('Reloj de oro' in t and 'anillo' not in t, 'Rosa ve los datos corregidos'); globo(pg, 'cru'); check(not pg.locator('.gl-x').is_visible(), 'en computador el detalle queda al lado'); pg.evaluate('scrollTo(0,0)'); pg.wait_for_timeout(100); shot(pg, 'd3.png')
    br.close()
  e = [x for x in errors if '401' not in x]; check(not e, 'sin errores de JavaScript: %s' % e[:3])
  print('\n%d/%d correctas' % (sum(ok), len(ok)))
finally:
    srv.terminate()
raise SystemExit(0 if all(ok) else 1)
