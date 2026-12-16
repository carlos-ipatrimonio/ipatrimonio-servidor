#!/usr/bin/env python3
"""Busca textos que se desbordan en el celular: recorre la pantalla de ingreso, todas las pantallas,
pestañas y formularios (con datos de ejemplo) en 320, 360 y 390 px de ancho.
Uso: python3 test/desborde_celular.py [--antes]   (requiere Playwright para Python y Chrome)"""
import os, sys, subprocess, time, tempfile, signal, urllib.request, json, collections
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DBF = os.path.join(tempfile.gettempdir(), 'ipat-desb.sqlite')
URL = 'http://localhost:3260'
for f in (DBF, DBF + '-wal', DBF + '-shm'):
    if os.path.exists(f): os.remove(f)
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=dict(os.environ, DB_DRIVER='sqlite', SQLITE_FILE=DBF, PORT='3260', PUBLIC_URL=URL), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
for _ in range(50):
    try: urllib.request.urlopen(URL + '/salud', timeout=1); break
    except Exception: time.sleep(0.1)

# Elementos cuyo contenido sale de su caja o de la pantalla, salvo dentro de zonas con desplazamiento lateral a propósito (tablas).
JS = r"""(function(){
 var W=document.documentElement.clientWidth,out=[];
 function scrollAnc(e){for(var p=e.parentElement;p;p=p.parentElement){var o=getComputedStyle(p).overflowX;if(o==='auto'||o==='scroll'||o==='hidden')return p}return null}
 function name(e){var s=e.tagName.toLowerCase();if(e.id)s+='#'+e.id;var c=(e.className&&e.className.baseVal===undefined?String(e.className):'').trim().split(/\s+/).filter(Boolean).slice(0,2);if(c.length)s+='.'+c.join('.');var p=e.parentElement;var ps=p?(p.tagName.toLowerCase()+(p.className&&p.className.baseVal===undefined&&String(p.className).trim()?'.'+String(p.className).trim().split(/\s+/)[0]:'')):'';return ps+' > '+s}
 document.querySelectorAll('#app *, #overlay *, .tour *, main *').forEach(function(e){
   if(!e.getClientRects().length)return;var cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none')return;
   var r=e.getBoundingClientRect();if(r.width===0||r.height===0)return;
   var sa=scrollAnc(e),txt=(e.innerText||e.value||'').trim().replace(/\s+/g,' ').slice(0,60);
   var lim=sa?sa.getBoundingClientRect().right:W;
   if(!sa&&r.right>W+1&&cs.position!=='fixed'){out.push({k:'sale de la pantalla',n:name(e),t:txt,d:Math.round(r.right-W)});return}
   if((cs.overflowX==='visible')&&e.scrollWidth>e.clientWidth+2&&e.clientWidth>0&&!/^(svg|path|g|canvas|table|tbody|thead|tr)$/i.test(e.tagName)){
     if(e.children.length===0||e.innerText&&e.innerText.length<200)out.push({k:'texto más ancho que su caja',n:name(e),t:txt,d:e.scrollWidth-e.clientWidth})}
   if(/^(input|select|textarea)$/i.test(e.tagName)&&r.right>lim+1)out.push({k:'campo cortado',n:name(e),t:txt,d:Math.round(r.right-lim)});
 });
 return {sw:document.documentElement.scrollWidth,W:W,out:out};
})()"""

res = collections.OrderedDict()
def scan(pg, where, w):
    r = pg.evaluate(JS)
    if r['sw'] > r['W'] + 1:
        res.setdefault(('la página entera se corre de costado', where, ''), set()).add('@%d (+%dpx)' % (w, r['sw'] - r['W']))
    for o in r['out']:
        key = (o['k'], o['n'], o['t'])
        res.setdefault(key, set()).add('%s @%d (+%dpx)' % (where, w, o['d']))

try:
  with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    # cuenta
    c0 = br.new_context(viewport={'width': 390, 'height': 844}); p0 = c0.new_page(); p0.goto(URL)
    p0.get_by_role('button', name='Crear una cuenta nueva').click()
    p0.fill('#nm', 'Prueba Celular'); p0.fill('#em', 'cel@example.com'); p0.fill('#pw', 'clave-segura-1'); p0.fill('#pw2', 'clave-segura-1')
    p0.get_by_role('button', name='Crear cuenta e ingresar').click(); p0.wait_for_timeout(800)
    state = c0.storage_state(); c0.close()
    for w in (320, 360, 390):
        anon = br.new_context(viewport={'width': w, 'height': 760}, is_mobile=True, has_touch=True, device_scale_factor=2); ap = anon.new_page()
        ap.goto(URL); ap.wait_for_timeout(800); scan(ap, 'ingreso', w)
        ap.get_by_role('button', name='Crear una cuenta nueva').click(); ap.wait_for_timeout(200); scan(ap, 'crear cuenta', w)
        for s in ('que-es-ipatrimonio', 'como-funciona', 'preguntas-frecuentes', 'glosario', 'no-existe'):
            ap.goto(URL + '/' + s); ap.wait_for_timeout(150); scan(ap, 'pública /' + s, w)
        anon.close()
        ctx = br.new_context(viewport={'width': w, 'height': 760}, is_mobile=True, has_touch=True, device_scale_factor=2, storage_state=state)
        pg = ctx.new_page(); pg.goto(URL + '/#dashboard'); pg.wait_for_timeout(1200)
        scan(pg, 'bienvenida sin patrimonio', w)
        pg.locator('[data-act=demoenter]').first.evaluate('e=>e.click()'); pg.wait_for_timeout(700)
        for vw in ['dashboard', 'diagnostico', 'objetivos', 'estructuracion', 'financiero', 'gobernanza', 'informes', 'altasbajas', 'usuarios', 'historial', 'install']:
            pg.evaluate("location.hash=%r" % vw); pg.wait_for_timeout(300)
            hn = pg.locator('h1').first.inner_text() if pg.locator('h1').count() else vw
            scan(pg, hn, w)
            n = pg.locator('.view .chips').first.locator('button').count() if pg.locator('.view .chips').count() else 0
            for i in range(n):
                b = pg.locator('.view .chips').first.locator('button').nth(i); tn = b.inner_text().strip()
                b.evaluate('e=>e.click()'); pg.wait_for_timeout(220); scan(pg, hn + ' → ' + tn, w)
                if pg.locator('.view .chips').count() > 1:
                    sub = pg.locator('.view .chips').nth(1)
                    for j in range(sub.locator('button').count()):
                        sb = sub.locator('button').nth(j); st = sb.inner_text().strip(); sb.evaluate('e=>e.click()'); pg.wait_for_timeout(180); scan(pg, hn + ' → ' + tn + ' → ' + st, w)
        # formularios de alta
        for k in ['a', 'l', 'f', 'r', 's', 'j', 'o']:
            pg.evaluate("location.hash='altasbajas'"); pg.wait_for_timeout(250)
            b = pg.locator('[data-act=new][data-k=%s]' % k)
            if b.count():
                b.first.evaluate('e=>e.click()'); pg.wait_for_timeout(300)
                if pg.locator('#overlay .modal').count(): scan(pg, 'formulario ' + (pg.locator('#overlay h2').first.inner_text() if pg.locator('#overlay h2').count() else k), w)
                pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
        # menú abierto, guía, avisos
        pg.evaluate("location.hash='dashboard'"); pg.wait_for_timeout(300)
        mb = pg.locator('[aria-label="Abrir menú"]')
        if mb.count() and mb.first.is_visible(): mb.first.evaluate('e=>e.click()'); pg.wait_for_timeout(300); scan(pg, 'menú abierto', w); pg.locator('#scrim').evaluate('e=>e.click()') if pg.locator('#scrim').count() else None; pg.wait_for_timeout(200)
        pg.locator('.view [data-act=tourstart]').first.evaluate('e=>e.click()'); pg.wait_for_timeout(300)
        for i in range(4): scan(pg, 'guía paso %d' % (i + 1), w); pg.locator('#tour [data-act=tournext]').first.evaluate('e=>e.click()'); pg.wait_for_timeout(350)
        pg.locator('#tour [data-act=tourend]').first.evaluate('e=>e.click()') if pg.locator('#tour [data-act=tourend]').count() else None
        nb = pg.locator('[data-act=bell]')
        if nb.count() and nb.first.is_visible(): nb.first.evaluate('e=>e.click()'); pg.wait_for_timeout(250); scan(pg, 'avisos', w)
        ctx.close()
    br.close()
finally:
    srv.send_signal(signal.SIGTERM); srv.wait(5)

if not res: print('Sin desbordes.')
for (k, n, t), ws in res.items():
    ws = sorted(ws); print('- %s | %s | «%s» | %d lugares, ej.: %s' % (k, n, t, len(ws), '; '.join(ws[:3])))
print('\nTOTAL distintos:', len(res))
