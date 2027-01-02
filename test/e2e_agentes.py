#!/usr/bin/env python3
"""Prueba en navegador real: Director, Brick y Legacy, en celular y computadora, con una IA de mentira.
Uso: python3 test/e2e_agentes.py   (requiere Playwright para Python y Chrome). Datos ficticios."""
import os, subprocess, time, json, sqlite3, tempfile, urllib.request, struct, zlib
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = tempfile.gettempdir()
DBF = os.path.join(T, 'ipat-agentes.sqlite'); URL = 'http://localhost:3251'; SIN = 'http://localhost:3252'; SHOTS = os.environ.get('SHOTS', '')
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
null = dict(stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
def srv(port, url, **x): return subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT=str(port), PUBLIC_URL=url, **x), **null)
procs = [subprocess.Popen(['node', 'test/fake-ia.js'], cwd=ROOT, env=dict(os.environ, PORT='3299', ESPERA='900'), **null),
         srv(3251, URL, ANTHROPIC_API_KEY='prueba', AGENTES_URL='http://127.0.0.1:3299', AGENTES_LIMITE_USUARIO='90'), ]
def listo(u):
    for _ in range(60):
        try: urllib.request.urlopen(u + '/salud', timeout=1); return
        except Exception: time.sleep(0.1)
listo(URL); procs.append(srv(3252, SIN, ANTHROPIC_API_KEY='')); listo(SIN)
GEM = 'http://localhost:3253'; procs.append(srv(3253, GEM, ANTHROPIC_API_KEY='', GEMINI_API_KEY='prueba', AGENTES_URL='http://127.0.0.1:3299')); listo(GEM)
pdf = os.path.join(T, 'titulo.pdf'); open(pdf, 'wb').write(b'%PDF-1.4\n1 0 obj<</Type/Page>>endobj\n%%EOF')
def ch(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
png = os.path.join(T, 'foto.pdf.png'); open(png, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', 60, 40, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress((b'\0' + b'\xaa' * 180) * 40)) + ch(b'IEND', b''))
otro = os.path.join(T, 'hoja.txt'); open(otro, 'w').write('hola ' * 40)
ok = []
def check(c, m): print(('  ✔ ' if c else '  ✖ ') + m); ok.append(bool(c))
def datos(n):
    c = sqlite3.connect(DBF); r = c.execute('SELECT datos FROM patrimonios WHERE nombre=?', (n,)).fetchall() if 0 else [x for x in c.execute('SELECT datos FROM patrimonios').fetchall()]; c.close()
    return next((d for d in (json.loads(x[0]) for x in r) if d['name'] == n), None)
errors = []
def pagina(br, w, h, u=URL):
    cx = br.new_context(viewport={'width': w, 'height': h}, color_scheme='light', service_workers='block'); pg = cx.new_page()
    pg.on('console', lambda m: m.type == 'error' and 'status of 4' not in m.text and 'fonts.g' not in m.text + str(m.location) and errors.append(m.text)); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.add_init_script("(()=>{const A=window.Audio;window.__dijo=[];window.Audio=function(u){const a=window.__au=new A(u);a.addEventListener('playing',()=>{__dijo.push(a.src.split('/').pop().split('.mp3')[0]);a.playbackRate=window.__vel||1});return a};if(sessionStorage.voz==='no'){delete window.SpeechRecognition;window.SpeechRecognition=window.webkitSpeechRecognition=undefined}else{window.SpeechRecognition=function(){const t=this;t.start=()=>setTimeout(()=>t.onresult({results:[Object.assign([{transcript:'mi papá dejó una casa en Luque'}],{isFinal:true})]}),100);t.stop=()=>t.onend&&t.onend()}}})()")
    pg.calls = []; pg.on('request', lambda r: '/api/agentes/' in r.url and pg.calls.append((r.url.split('/')[-1], json.loads(r.post_data)['formato'])))
    pg.goto(u); pg.wait_for_timeout(500); return pg
def shot(pg, n):
    if SHOTS: pg.wait_for_timeout(150); pg.screenshot(path=os.path.join(SHOTS, n + '.png'))
def cuenta(pg, n):
    pg.get_by_role('button', name='Crear una cuenta nueva').click()
    for k, v in (('nm', n), ('em', n.lower() + '@example.com'), ('pw', 'clave-segura-1'), ('pw2', 'clave-segura-1')): pg.fill('#' + k, v)
    pg.get_by_role('button', name='Crear cuenta e ingresar').click(); pg.wait_for_timeout(900)
    if pg.locator('[data-act=modinst]').count(): pg.locator('[data-act=modinst]').click(); pg.wait_for_timeout(500)
    pg.get_by_text('Crear mi primer patrimonio').click(); pg.wait_for_timeout(200)
A = lambda pg, a, x='': pg.locator('#ag [data-act=%s]%s' % (a, x))
def adjuntar(pg, f):
    with pg.expect_file_chooser() as fc: A(pg, 'agsend').click()
    fc.value.set_files(f); pg.wait_for_timeout(300)
def espera(pg, js):
    for _ in range(200):
        if pg.evaluate(js): return
        pg.wait_for_timeout(100)
def sin_desborde(pg): return pg.evaluate("(()=>{const d=document.querySelector('#ag');return d.scrollWidth<=d.clientWidth})()")
def recorrido(br, w, h, n):
    print('%s (%d px)' % (n, w)); N = 'P ' + n
    pg = pagina(br, w, h); cuenta(pg, n)
    # 1. entrada desde Nuevo patrimonio: pide el nombre
    pg.locator('#mf [data-act=agnew]').click(); check(pg.locator('#e-name').inner_text() == 'Primero escribí el nombre.' and not pg.locator('#ag').count(), 'Nuevo patrimonio: sin nombre no sigue')
    shot(pg, n + '-0-nuevo'); pg.fill('#f-name', N); pg.locator('#mf [data-act=agnew]').click(); pg.wait_for_timeout(300)
    check(pg.locator('#ag h1').inner_text() == '¿Qué me vas a mandar?', 'con nombre crea el patrimonio y abre los agentes')
    # 2. botón apagado hasta elegir
    check(A(pg, 'agsend').is_disabled() and 'Se prende cuando elijas arriba' in pg.locator('#ag').inner_text() and sin_desborde(pg), 'el botón empieza apagado'); shot(pg, n + '-1-formato')
    A(pg, 'agfmt', '[data-v=pdf]').click(); check(A(pg, 'agsend').is_enabled() and A(pg, 'agsend').inner_text() == 'Adjuntar PDF' and 'El Director espera un PDF' in pg.locator('#ag').inner_text(), 'al elegir PDF se prende'); shot(pg, n + '-2-elegido')
    # 3. archivo equivocado
    adjuntar(pg, otro); check('no es un PDF ni una imagen' in pg.locator('#ag').inner_text(), 'rechaza un archivo que no es PDF ni imagen')
    adjuntar(pg, png); check(pg.locator('.ag-w h2').inner_text() == 'Dijiste PDF y mandaste una imagen, ¿lo cambio?' and pg.calls == [], 'avisa y no manda nada al servidor'); shot(pg, n + '-3-aviso')
    pg.wait_for_timeout(900); check(pg.calls == [], 'sigue sin procesar mientras espera la respuesta')
    with pg.expect_file_chooser() as fc: A(pg, 'agotro').click()
    fc.value.set_files(png); pg.wait_for_timeout(300); check(pg.calls == [] and pg.locator('.ag-w').count() == 1, '«No, busco el PDF» vuelve a pedir el archivo')
    A(pg, 'agcambia').click(); pg.wait_for_timeout(250); check('Estoy leyendo tu imagen' in pg.locator('#ag').inner_text(), 'al confirmar, el Director lee'); shot(pg, n + '-4-leyendo')
    pg.locator('#ag h1', has_text='Así reparto').wait_for(); x = pg.locator('#ag').inner_text()
    check(pg.calls == [('director', 'imagen')] and 'Hay una casa en Luque' in x and 'Carga la casa de Luque' in x and sin_desborde(pg), 'reparte y todavía no carga nada'); shot(pg, n + '-5-reparto')
    # 4. voces
    dijo = lambda: pg.evaluate('__dijo'); calla = lambda: pg.evaluate('!window.__au||__au.paused')
    pg.wait_for_timeout(300); espera(pg, "__dijo.includes('b-reparto')"); check(pg.locator('.ag-k.br.ha').count() == 1 and pg.locator('.ag-k.ha').count() == 1, 'Brick habla solo después del Director, y se marca quién habla'); shot(pg, n + '-5b-habla')
    espera(pg, "__dijo.includes('l-reparto')"); espera(pg, '__au.ended||__au.paused'); pg.wait_for_timeout(200)
    d = dijo(); check(d[-3:] == ['d-reparto', 'b-reparto', 'l-reparto'] and d[0] == 'd-hola' and 'd-pdf' in d and 'd-aviso-imagen' in d, 'hablan de corrido, sin tocar nada: ' + ' '.join(d))
    check(A(pg, 'agvoz').inner_text() == 'Oír', 'al terminar queda «Oír»'); A(pg, 'agvoz').click(); pg.wait_for_timeout(500); check(not calla() and A(pg, 'agvoz').inner_text() == 'Parar', '«Oír» lo repite')
    A(pg, 'agvoz').click(); pg.wait_for_timeout(300); check(calla(), '«Parar» los calla'); A(pg, 'agoir', '[data-v=l-reparto]').click(); pg.wait_for_timeout(500); check(not calla() and dijo()[-1] == 'l-reparto', 'también se puede oír a uno solo')
    # 5. OK, trabajan y cargan
    A(pg, 'agok').click(); pg.wait_for_timeout(400); check('Ya están trabajando' in pg.locator('#ag').inner_text() and dijo()[-1] == 'd-trabajando', 'empiezan y el Director lo dice'); shot(pg, n + '-6-trabajando')
    pg.locator('#ag h1', has_text='Listo').wait_for(); x = pg.locator('#ag').inner_text()
    check(sorted(pg.calls) == [('brick', 'imagen'), ('director', 'imagen'), ('legacy', 'imagen')], 'trabajan los dos agentes'); check('cargamos 4 datos' in x and 'Falta: valor' in x and 'Falta: tasa, vencimiento' in x and sin_desborde(pg), 'muestra lo cargado y lo que falta'); shot(pg, n + '-7-listo')
    pg.wait_for_timeout(1200); d = datos(N)
    check([a['name'] for a in d['assets']] == ['Casa en Luque'] and d['assets'][0]['tit']['finca'] == '12345' and len(d['heirs']) == 2 and d['tests'][0]['persona'] == 'Ramón Benítez' and len(d['agp']) == 2, 'quedó guardado en la base')
    espera(pg, "__dijo.includes('l-listo')"); d = dijo(); check(d[-3:] == ['d-listo', 'b-listo', 'l-listo'], 'al terminar presentan de corrido lo que cargaron')
    # 6. deshacer
    A(pg, 'agundo').click(); pg.wait_for_timeout(1300); d = datos(N); check(not d['assets'] and not d['heirs'] and not d['tests'] and not d['agp'], '«Deshacer» deja todo como estaba'); check(calla(), 'y se callan')
    # 7. de nuevo, con PDF, desde Diagnóstico
    A(pg, 'agclose').click(); pg.wait_for_timeout(300); check(not pg.locator('#ag').count() and pg.locator('main [data-act=agopen]:visible').count() == 1, 'vuelve a El diagnóstico, con el botón'); shot(pg, n + '-8-diagnostico')
    def pasar():
        pg.locator('main [data-act=agopen]:visible').click(); A(pg, 'agfmt', '[data-v=pdf]').click(); adjuntar(pg, pdf); A(pg, 'agok').click(); A(pg, 'agvolver').wait_for(); pg.locator('#ag h1:has-text("Listo"),#ag h1:has-text("No hubo")').wait_for()
    pasar(); check(set(A(pg, 'agcomp').all_inner_texts()) == {'Editar'}, 'el botón de lo que falta dice Editar'); A(pg, 'agcomp').first.click(); pg.wait_for_timeout(300)
    check(pg.input_value('#f-name') == 'Terreno en Areguá' and pg.input_value('#f-owner') == 'Ramón Benítez' and 'Falta: valor' in pg.locator('#mf').inner_text(), '«Editar» abre el formulario ya escrito'); shot(pg, n + '-9-completar')
    pg.fill('#f-value', '120000000'); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(1200); d = datos(N)
    check(len(d['assets']) == 2 and len(d['agp']) == 1, 'al guardar sale de pendientes'); check(pg.locator('.ag-pen [data-act=agcomp]').inner_text() == 'Editar' and 'Falta un dato para terminar' in pg.locator('main').inner_text() and pg.evaluate('document.documentElement.scrollWidth') <= w, 'el pendiente se ve en El diagnóstico'); shot(pg, n + '-10-pendiente')
    pasar(); x = pg.locator('#ag').inner_text(); check('No hubo nada nuevo' in x and x.count('No lo repetí') == 6, 'mandar lo mismo no duplica'); A(pg, 'agclose').click()
    pg.wait_for_timeout(900); d = datos(N); check(len(d['assets']) == 2 and len(d['heirs']) == 2 and len(d['tests']) == 1, 'sigue sin duplicados')
    # 8. testamento editable
    pg.evaluate("location.hash='dashboard'"); pg.wait_for_timeout(500); pg.locator('#dashdet > summary').click(); k = pg.locator('main [data-act=edit][data-k=w]:visible').first; k.scroll_into_view_if_needed(); k.click(); pg.wait_for_timeout(200)
    pg.fill('#f-donde', 'Caja fuerte'); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(1000)
    check('Caja fuerte' in pg.evaluate("document.querySelector('main').textContent") and datos(N)['tests'][0]['donde'] == 'Caja fuerte', 'el testamento se ve y se edita')
    pg.evaluate("document.querySelector('#dashdet').open=true"); pg.locator('main [data-act=baja][data-k=w]:visible').first.click(); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(1000); d = datos(N); check(not d['tests'] and d['bajas'][0]['k'] == 'w', 'el testamento se da de baja')
    c = sqlite3.connect(DBF); t = ' | '.join(r[0] for r in c.execute('SELECT texto FROM historial WHERE patrimonio=?', (N,)).fetchall()); c.close()
    check(all(s in t for s in ('El Director leyó una imagen', 'Brick cargó el activo «Casa en Luque»', 'Legacy cargó el testamento', 'Deshizo lo que cargaron')), 'todo queda en el historial')
    pg.reload(); pg.wait_for_timeout(900); pg.evaluate("location.hash='diagnostico'"); pg.wait_for_timeout(400); check('Total:' in pg.locator('main').inner_text() and '2 bienes' in pg.locator('main').inner_text(), 'sigue ahí al volver a entrar')
    return pg
try:
  with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    recorrido(br, 390, 844, 'Celular'); pg = recorrido(br, 1366, 820, 'Computadora')
    print('Voz')
    abrir = lambda: pg.locator('main [data-act=agopen]:visible').click(); abrir()
    A(pg, 'agfmt', '[data-v=voz]').click(); check(A(pg, 'agsend').inner_text() == 'Grabar mi voz', 'el botón cambia a grabar'); A(pg, 'agsend').click(); pg.wait_for_timeout(400)
    check(pg.input_value('#ag-txt').strip() == 'mi papá dejó una casa en Luque', 'escribe lo que oye'); shot(pg, 'Voz-1'); A(pg, 'agmicoff').click(); check('¿Está bien así?' in pg.locator('#ag').inner_text() and not [c for c in pg.calls if c[1] == 'voz'], 'deja revisar antes de mandar'); shot(pg, 'Voz-2')
    A(pg, 'agtxt').click(); pg.locator('#ag h1', has_text='Así reparto').wait_for(); check(pg.calls[-1] == ('director', 'voz'), 'manda el texto al Director'); A(pg, 'agvolver').click()
    pg.evaluate("sessionStorage.voz='no'"); pg.reload(); pg.wait_for_timeout(900); abrir(); A(pg, 'agfmt', '[data-v=voz]').click(); A(pg, 'agsend').click(); check('Este navegador no sabe escuchar' in pg.locator('#ag').inner_text() and pg.locator('#ag-txt').is_editable(), 'si el navegador no escucha, deja escribir')
    pg.go_back(); pg.wait_for_timeout(300); check(not pg.locator('#ag').count(), 'el botón Atrás cierra la pantalla')
    n0 = len(pg.evaluate('__dijo')); abrir(); pg.wait_for_timeout(300); A(pg, 'agvoz').click(); A(pg, 'agfmt', '[data-v=imagen]').click(); pg.wait_for_timeout(600); check(pg.evaluate('__au.paused') and len(pg.evaluate('__dijo')) == n0 + 1, 'si toca «Parar», no vuelven a hablar solos'); A(pg, 'agclose').click()
    print('Manual'); abrir()
    for w in (390, 800, 1366):
        pg.set_viewport_size({'width': w, 'height': 844}); pg.wait_for_timeout(150); b = A(pg, 'agsend').bounding_box(); check(sin_desborde(pg) and A(pg, 'agfmt').count() == 4 and b['y'] + b['height'] <= 844, 'cuatro opciones y el botón a la vista en %d px' % w); shot(pg, 'Manual-0-%d' % w)
    check(pg.locator('#ag .ag-b b').all_inner_texts() == ['Manual', 'PDF', 'Imagen', 'Voz'], 'el orden es Manual, PDF, Imagen, Voz')
    pg.set_viewport_size({'width': 390, 'height': 844}); A(pg, 'agfmt', '[data-v=manual]').click(); check(A(pg, 'agsend').inner_text() == 'Escribir', 'el botón cambia a Escribir'); pg.wait_for_timeout(500); A(pg, 'agsend').click(); pg.wait_for_timeout(400); k = pg.evaluate('__dijo'); check(k.count('d-manual') == 1, 'el Director lo dice una sola vez')
    A(pg, 'agtxt').click(); check('Todavía no hay nada escrito' in pg.locator('#ag').inner_text(), 'vacío no se manda'); pg.fill('#ag-txt', 'Tengo una casa en Luque'); shot(pg, 'Manual-1'); m = len(pg.calls); A(pg, 'agtxt').click(); pg.locator('#ag h1', has_text='Así reparto').wait_for(); check(pg.calls[m:] == [('director', 'manual')] and 'Recibí lo que escribiste' in pg.locator('#ag').inner_text(), 'manda lo escrito al Director'); A(pg, 'agok').click(); pg.locator('#ag h1:has-text("No hubo"),#ag h1:has-text("Listo")').wait_for(); check(pg.calls[-1][1] == 'manual', 'y los agentes trabajan con eso'); A(pg, 'agclose').click()
    print('Valor sentimental'); pg.evaluate("location.hash='diagnostico'"); pg.wait_for_timeout(300); pg.locator('main [data-act=new][data-k=a]:visible').first.click(); pg.wait_for_timeout(150)
    check('vale para vos' not in pg.locator('#mf').inner_text() and pg.locator('#f-emov').is_visible(), 'el formulario dice Valor sentimental y deja escribirlo')
    for k, v in (('name', 'Reloj del abuelo'), ('value', '3000000'), ('owner', 'Ana'), ('emov', '-5')): pg.fill('#f-' + k, v)
    pg.locator('#mf [type=submit]').click(); check('mayor que cero' in pg.locator('#e-emov').inner_text(), 'no acepta un valor negativo'); pg.fill('#f-emov', '50000000'); pg.select_option('#f-emo', 'Alto'); pg.locator('#f-emov').scroll_into_view_if_needed(); shot(pg, 'Sent-1')
    pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(1200); N = 'P Computadora'; x = [i for i in datos(N)['assets'] if i['name'] == 'Reloj del abuelo'][0]; check(x['emov'] == 50000000 and x['emo'] == 'Alto' and x['value'] == 3000000, 'se guarda en la base, aparte del valor en plata')
    pg.locator('[data-act=glo][data-v=per]:visible').first.click(); pg.wait_for_timeout(300); t = pg.locator('.gl-pi').inner_text(); check('50.000.000 · Alto' in t and 'Valor sentimental' in t, 'se ve en la ficha del bien'); r = pg.locator('.gl-r', has_text='Reloj del abuelo'); r.scroll_into_view_if_needed(); shot(pg, 'Sent-2')
    r.locator('[data-act=edit]').click(); pg.wait_for_timeout(150); check(pg.input_value('#f-emov') == '50000000', 'al corregir, el dato sigue ahí'); pg.fill('#f-emov', ''); pg.locator('#mf [type=submit]').click(); pg.wait_for_timeout(1200); check('emov' not in [i for i in datos(N)['assets'] if i['name'] == 'Reloj del abuelo'][0], 'y se puede borrar')
    print('Botón fijo'); F = pg.locator('[data-act=agopen]:visible')
    for w, h in ((390, 844), (1366, 820)):
        pg.set_viewport_size({'width': w, 'height': h}); mal = []
        for v in ('dashboard', 'diagnostico', 'objetivos', 'estructuracion', 'financiero', 'gobernanza', 'informes', 'altasbajas'):
            pg.evaluate("v=>{location.hash=v}", v); pg.wait_for_timeout(350); pg.evaluate('scrollTo(0,0)'); n_ = F.count(); y0 = F.first.bounding_box()['y'] if n_ else -1; shot(pg, 'Fijo-%s-%d' % (v, w))
            pg.evaluate('scrollTo(0,60)'); pg.wait_for_timeout(60); dy = pg.evaluate('scrollY'); y1 = F.first.bounding_box()['y'] if n_ else -1
            if n_ != 1 or y0 > h or abs(y0 - dy - y1) > 1 or pg.evaluate('document.documentElement.scrollWidth') > w: mal.append((v, n_, y0, y1, dy))
        check(not mal, 'hay un solo botón en cada una de las ocho pantallas, a la vista, y no flota (%d px) %s' % (w, mal or ''))
    pg.evaluate("location.hash='altasbajas'"); pg.wait_for_timeout(300); F.click(); pg.wait_for_timeout(200); check(pg.locator('#ag h1').inner_text() == '¿Qué me vas a mandar?', 'abre los agentes desde otra pantalla'); A(pg, 'agclose').click(); pg.wait_for_timeout(300); check(pg.evaluate('location.hash') == '#altasbajas', '«Volver» deja donde estaba')
    F.click(); A(pg, 'agfmt', '[data-v=pdf]').click(); adjuntar(pg, pdf); A(pg, 'agok').click(); pg.locator('#ag h1:has-text("No hubo"),#ag h1:has-text("Listo")').wait_for(); A(pg, 'agclose').click(); pg.wait_for_timeout(400); check(pg.evaluate('location.hash') == '#diagnostico' and not pg.locator('#ag').count(), '«Ver mi patrimonio» lleva a El diagnóstico')
    print('Pantallas livianas'); TX = "()=>{const m=document.querySelector('main').cloneNode(true);m.querySelectorAll('.ali,.pl>summary,svg').forEach(e=>e.remove());return m.textContent.replace(/\\s+/g,' ').trim()}"
    pg.set_viewport_size({'width': 390, 'height': 844})
    for v in ('objetivos', 'financiero', 'gobernanza', 'altasbajas'):
        pg.evaluate("v=>{location.hash=v}", v); pg.wait_for_timeout(350); a_, h_ = pg.evaluate(TX), pg.evaluate("document.querySelector('main').scrollHeight"); pg.locator('[data-act=vertodo]').click(); pg.wait_for_timeout(200)
        b_, k_ = pg.evaluate(TX), pg.evaluate("document.querySelector('main').scrollHeight"); pg.locator('[data-act=vertodo]').click(); pg.wait_for_timeout(200); check(a_ == b_ and h_ < k_ * .75, '%s: mismos datos en menos espacio (%d en vez de %d)' % (v, h_, k_))
    pg.evaluate("location.hash='objetivos'"); pg.wait_for_timeout(300); pg.locator('.card > .pl > summary').nth(1).click(); pg.wait_for_timeout(250); check(pg.locator('.card > .pl[open]').count() == 1, 'tocar un título abre sus datos')
    pg.evaluate("location.hash='informes'"); pg.wait_for_timeout(300); pg.evaluate("location.hash='objetivos'"); pg.wait_for_timeout(300); check(pg.locator('.card > .pl[open]').count() == 1, 'y queda abierto al volver')
    print('Sin conectar')
    pg = pagina(br, 390, 844, SIN); cuenta(pg, 'Sinclave'); pg.fill('#f-name', 'P sin'); pg.locator('#mf [data-act=agnew]').click(); pg.wait_for_timeout(300); A(pg, 'agfmt', '[data-v=pdf]').click()
    check('Todavía no estamos conectados' in pg.locator('#ag').inner_text() and A(pg, 'agsend').is_disabled(), 'avisa que falta conectar y no deja mandar'); shot(pg, 'Sin-conectar')
    print('Con Gemini'); pg = pagina(br, 390, 844, GEM); cuenta(pg, 'Gemi'); pg.fill('#f-name', 'P gem'); pg.locator('#mf [data-act=agnew]').click(); pg.wait_for_timeout(300)
    check('Versión de prueba: mandá solo documentos inventados' in pg.locator('#ag').inner_text() and sin_desborde(pg), 'avisa que es de prueba'); A(pg, 'agfmt', '[data-v=pdf]').click(); shot(pg, 'Gemini'); adjuntar(pg, pdf); A(pg, 'agok').click(); pg.locator('#ag h1', has_text='Listo').wait_for(); check('cargamos 4 datos' in pg.locator('#ag').inner_text(), 'el recorrido completo funciona igual')
    check(not errors, 'sin errores en la consola ' + str(errors[:3])); br.close()
finally:
    for x in procs: x.terminate()
print('\n%d de %d' % (sum(ok), len(ok))); raise SystemExit(0 if all(ok) else 1)
