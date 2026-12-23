#!/usr/bin/env python3
"""Prueba en navegador real del botón «Traer cotización del BCP» (opción C).
Usa una copia local de la planilla del BCP (test/fixtures/bcp-monedas.html) para no depender de internet.
Uso: python3 test/e2e_bcp.py"""
import os, subprocess, time, sqlite3, tempfile, threading, urllib.request, http.server
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-bcp.sqlite')
URL = 'http://localhost:3340'
SHOTS = os.environ.get('SHOTS', '')
HTML = open(os.path.join(ROOT, 'test', 'fixtures', 'bcp-monedas.html'), 'rb').read()
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.end_headers(); self.wfile.write(HTML)
    def log_message(self, *a): pass
fake = http.server.HTTPServer(('127.0.0.1', 0), H); threading.Thread(target=fake.serve_forever, daemon=True).start()
BCP = 'http://127.0.0.1:%d/webapps/web/cotizacion/monedas' % fake.server_address[1]
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3340', PUBLIC_URL=URL, BCP_URL=BCP), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
for _ in range(50):
    try: urllib.request.urlopen(URL + '/salud', timeout=1); break
    except Exception: time.sleep(0.1)
ok = []
def check(c, m):
    print(('  ✔ ' if c else '  ✖ ') + m); ok.append(c)
    if not c: raise SystemExit('FALLÓ: ' + m)
def q(sql):
    c = sqlite3.connect(DBF); r = c.execute(sql).fetchall(); c.close(); return r
errors = []
try:
  with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = br.new_page(viewport={'width': 1300, 'height': 900}); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL); pg.get_by_role('button', name='Crear una cuenta nueva').click()
    pg.fill('#nm', 'Ana Admin'); pg.fill('#em', 'ana@example.com'); pg.fill('#pw', 'clave-segura-1'); pg.fill('#pw2', 'clave-segura-1')
    pg.get_by_role('button', name='Crear cuenta e ingresar').click(); pg.wait_for_timeout(700)
    pg.get_by_text('Crear mi primer patrimonio').click(); pg.fill('#f-name', 'Familia Gómez'); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(800)
    pg.evaluate("location.hash='activos'"); pg.wait_for_timeout(400)
    pg.locator('.view [data-act=new][data-k=a]').first.click()
    pg.fill('#f-name', 'Departamento en Madrid'); pg.select_option('#f-cat', 'inmueble'); pg.select_option('#f-cur', 'EUR'); pg.fill('#f-value', '100000'); pg.fill('#f-owner', 'Ana')
    pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(900)

    print('Ventana de tipos de cambio')
    pg.locator('#tcbtn').click(); pg.wait_for_timeout(300)
    b = pg.locator('#tc-bcp')
    check(b.is_visible() and 'Traer cotización del BCP' in b.inner_text(), 'está el botón «Traer cotización del BCP»')
    b.click(); pg.wait_for_timeout(1500)
    msg = pg.locator('#tc-bcpmsg').inner_text()
    check('Listo' in msg and '18/12/2026' in msg and 'Guardar' in msg, 'avisa cuántas monedas completó y de qué fecha: ' + msg)
    check(pg.input_value('#tc-v-EUR') == '6661.68' and pg.input_value('#tc-d-EUR') == '2026-12-18' and pg.input_value('#tc-s-EUR') == 'BCP', 'el euro quedó con el valor, la fecha y la fuente del BCP')
    check(pg.input_value('#tc-v-USD') == '6241.03' and pg.input_value('#tc-v-ARS') == '5.29', 'también completó el dólar y el peso argentino')
    check(q("SELECT COUNT(*) FROM tipos_cambio")[0][0] == 0, 'todavía no guardó nada (hay que tocar «Guardar»)')
    if SHOTS: pg.locator('.modal').first.screenshot(path=os.path.join(SHOTS, 'bcp.png'))
    pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(1200)
    r = dict((m, (v, f, s)) for m, v, f, s in q("SELECT moneda, valor, fecha, fuente FROM tipos_cambio"))
    check(r.get('EUR', (0,))[0] == 6661.68 and str(r['EUR'][1])[:10] == '2026-12-18' and r['EUR'][2] == 'BCP', 'al guardar, el euro queda con la cotización del BCP: ' + str(r.get('EUR')))
    check(len(r) >= 6, 'se guardaron todas las monedas que trae la planilla (%d)' % len(r))
    check(q("SELECT COUNT(*) FROM historial WHERE texto LIKE '%BCP%'")[0][0] >= 1, 'queda en el historial de cambios')

    print('Celular')
    m = br.new_context(viewport={'width': 360, 'height': 780}, is_mobile=True, has_touch=True, storage_state=pg.context.storage_state()).new_page()
    m.goto(URL + '/#dashboard'); m.wait_for_timeout(1500); m.locator('#tcbtn').click(); m.wait_for_timeout(300)
    over = m.evaluate("() => [...document.querySelectorAll('.tc-bcp, .tc-bcp *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length")
    check(over == 0 and m.locator('#tc-bcp').is_visible(), 'en el celular el botón entra en la pantalla')
    check(not errors, 'sin errores de JavaScript: %s' % errors[:3])
finally:
    srv.terminate(); fake.shutdown()
print('\n%d/%d comprobaciones correctas' % (sum(ok), len(ok)))
