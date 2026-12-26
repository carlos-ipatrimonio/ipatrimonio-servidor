#!/usr/bin/env python3
"""Prueba en navegador real: supervisión de cuentas en solo lectura.
Una cuenta con datos ficticios se mira desde el usuario supervisor; se verifica que se ven los datos,
que no sale ninguna escritura hacia el servidor y que al volver aparecen los datos propios.
Uso: python3 test/e2e_supervision.py respaldo.txt   (requiere Playwright para Python y Chrome)"""
import os, sys, subprocess, time, json, sqlite3, tempfile, urllib.request, http.cookiejar
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-sup.sqlite')
URL = 'http://localhost:3240'
SHOTS = os.environ.get('SHOTS', '')
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
ENV = dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3240', PUBLIC_URL=URL, SUPERVISORES='supervisora@example.com')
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

class Cli:
    def __init__(s): s.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    def req(s, m, p, b=None):
        r = urllib.request.Request(URL + p, method=m, data=None if b is None else json.dumps(b).encode(), headers={'x-ipatrimonio': '1', 'content-type': 'application/json'})
        try: return json.loads(s.op.open(r).read() or b'{}')
        except urllib.error.HTTPError as e: return {'_status': e.code}
def cuenta(nombre, email, pats):
    c = Cli(); c.req('POST', '/api/auth/register', {'name': nombre, 'email': email, 'password': 'clave-segura-1'})
    for n in range(1, 6): c.req('POST', '/api/modulos/%d/instalar' % n, {})
    for pid, datos in pats.items(): c.req('PUT', '/api/patrimonios/' + pid, {'version': 0, 'datos': datos})
    return c

errors, writes = [], []
try:
    if len(sys.argv) < 2: raise SystemExit('Indique un archivo de respaldo con datos ficticios, por ejemplo: python3 test/e2e_supervision.py respaldo.txt')
    otro = json.load(open(sys.argv[1]))['DB']
    nombre_otro = list(otro.values())[0]['name']
    cuenta('Saul', 'saul@example.com', otro)
    cuenta('Supervisora', 'supervisora@example.com', {'mio': {'name': 'Mi patrimonio propio', 'caso': 'Familiar', 'moneda': 'PYG', 'assets': [], 'liabs': []}})
    antes = q("SELECT org_id, id, version, datos FROM patrimonios ORDER BY id")

    with sync_playwright() as p:
        br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = br.new_context(viewport={'width': 1300, 'height': 900}); pg = ctx.new_page()
        pg.on('console', lambda m: m.type == 'error' and errors.append(m.text)); pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('request', lambda r: r.method != 'GET' and '/api/' in r.url and writes.append((r.method, r.url)))
        pg.goto(URL); pg.wait_for_timeout(500)
        pg.fill('#em', 'supervisora@example.com'); pg.fill('#pw', 'clave-segura-1')
        pg.get_by_role('button', name='Ingresar', exact=True).click(); pg.wait_for_timeout(1200)

        print('1. Menú y lista de cuentas')
        if pg.locator('#menubtn').count() and not pg.locator('#nav-sup').is_visible(): pg.locator('#menubtn').click(); pg.wait_for_timeout(300)
        check(pg.locator('#nav-sup').count() == 1, 'el supervisor ve «Supervisión de cuentas» en el menú')
        pg.locator('#nav-sup').click(); pg.wait_for_timeout(900)
        txt = pg.locator('#overlay .modal').inner_text()
        check('saul@example.com' in txt and nombre_otro in txt, 'la lista muestra la cuenta de Saul con su patrimonio')
        check('es su propia cuenta' in txt, 'marca la cuenta propia')
        if SHOTS: pg.screenshot(path=os.path.join(SHOTS, 'sup-lista.png'))

        print('2. Mirar la cuenta de Saul')
        fila = pg.locator('#overlay tr', has_text='saul@example.com')
        fila.locator('[data-act=supver]').click(); pg.wait_for_timeout(1200)
        check(all('/patrimonios/mio' in w[1] or '/auth/login' in w[1] for w in writes), 'antes de mirar solo se guarda lo propio: %s' % writes)
        writes.clear()
        check(pg.locator('.demo-bar', has_text='Supervisión').count() == 1, 'aparece el aviso de supervisión en solo lectura')
        tst = pg.locator('.toast').inner_text() if pg.locator('.toast').count() else ''
        check('No se pudo guardar' not in tst, 'no aparece el aviso falso de «No se pudo guardar»: %s' % tst)
        opts = pg.locator('#psel option').all_inner_texts() if pg.locator('#psel').count() else [pg.locator('main').inner_text()[:300]]
        check(any(nombre_otro in o for o in opts) and not any('propio' in o for o in opts), 'solo se ven los patrimonios de Saul: %s' % opts[:3])
        if SHOTS: pg.screenshot(path=os.path.join(SHOTS, 'sup-panel.png'))
        for v in ['diagnostico', 'objetivos', 'estructuracion', 'financiero', 'gobernanza']:
            pg.goto(URL + '/#' + v); pg.wait_for_timeout(500)
            t = pg.locator('main').inner_text()
            check(nombre_otro in t and 'NaN' not in t and 'undefined' not in t, 'módulo %s se ve con los datos de Saul' % v)
        pg.goto(URL + '/#activos'); pg.wait_for_timeout(500)
        pg.locator('main [data-act=new]:visible').first.dispatch_event('click'); pg.wait_for_timeout(500)
        check(pg.locator('#mf').count() == 0, 'el botón «Nuevo» no abre el formulario')
        check('no permite modificar' in pg.locator('.toast').inner_text(), 'avisa que no se puede modificar')
        pg.wait_for_timeout(800)
        check(writes == [], 'no salió ninguna escritura al servidor: %s' % writes)

        print('3. Volver a la cuenta propia')
        pg.locator('.demo-bar [data-act=demoexit]').click(); pg.wait_for_timeout(900)
        check(pg.locator('.demo-bar').count() == 0, 'desaparece el aviso de supervisión')
        opts = pg.locator('#psel option').all_inner_texts() if pg.locator('#psel').count() else [pg.locator('main').inner_text()[:200]]
        check(any('propio' in o for o in opts), 'vuelven los datos propios: %s' % opts[:3])
        br.close()

    despues = q("SELECT org_id, id, version, datos FROM patrimonios ORDER BY id")
    ajenos = lambda rows: [r for r in rows if r[1] != 'mio']
    check(ajenos(antes) == ajenos(despues), 'los patrimonios de Saul quedaron idénticos en la base')
    h = q("SELECT texto, usuario_txt FROM historial WHERE texto LIKE '%supervisión%'")
    check(len(h) == 1 and 'Supervisor' in h[0][1], 'quedó anotada la consulta en el historial de Saul')
    errs = [e for e in errors if '401' not in e]; check(not errs, 'sin errores de JavaScript: %s' % errs[:3])
    print('\n%d/%d correctas' % (sum(ok), len(ok)))
finally:
    srv.terminate()
