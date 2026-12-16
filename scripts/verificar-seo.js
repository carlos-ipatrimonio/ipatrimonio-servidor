'use strict';
// Verifica el SEO, AEO y GEO de un servidor de iPatrimonio en marcha.
// Uso:  npm run verificar-seo                 (usa PUBLIC_URL del archivo .env)
//       npm run verificar-seo -- https://su-dominio.com.py
const fs = require('fs');
const path = require('path');
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) for (const l of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2'); }
const BASE = String(process.argv[2] || process.env.PUBLIC_URL || 'http://localhost:' + (process.env.PORT || 3000)).replace(/\/+$/, '');
const { PAGINAS } = require('../src/seo-contenido');

let bien = 0, mal = 0, avisos = 0;
const ok = (c, m, aviso) => { if (c) { bien++; console.log('  ✔ ' + m); } else if (aviso) { avisos++; console.log('  ! ' + m); } else { mal++; console.log('  ✖ ' + m); } return c; };
const get = async (u, h) => { const r = await fetch(BASE + u, { redirect: 'manual', headers: h || {} }); return { r, t: await r.text() }; };
const attr = (html, re) => { const m = html.match(re); return m ? m[1] : null; };
const words = s => String(s || '').replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
const strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

async function pagina(u, tipos) {
  console.log('\n' + u);
  const { r, t } = await get(u, { 'Accept-Encoding': 'gzip' });
  ok(r.status === 200, 'responde 200 (' + r.status + ')');
  ok(/<html lang="es-PY"/.test(t), 'idioma declarado (es-PY)');
  const title = strip(attr(t, /<title>([^<]*)<\/title>/));
  ok(title && title.length >= 30 && title.length <= 65, 'título de 30 a 65 caracteres: ' + (title ? title.length : 0));
  const desc = strip(attr(t, /<meta name="description" content="([^"]*)"/));
  ok(desc && desc.length >= 70 && desc.length <= 165, 'descripción de 70 a 165 caracteres: ' + (desc ? desc.length : 0));
  const can = attr(t, /<link rel="canonical" href="([^"]*)"/);
  ok(!!can && /^https?:\/\/[^/]+/.test(can) && can.replace(/^https?:\/\/[^/]+/, '') === (u === '/' ? '/' : u), 'URL canónica absoluta y correcta: ' + can);
  ok(!!can && can.startsWith('https://'), 'la URL canónica usa https', true);
  ok(/hreflang="es-PY"/.test(t) && /hreflang="x-default"/.test(t), 'hreflang es-PY y x-default');
  ok(/property="og:title"/.test(t) && /property="og:image"/.test(t) && /name="twitter:card"/.test(t), 'Open Graph y X/Twitter');
  const rob = attr(t, /<meta name="robots" content="([^"]*)"/) || '';
  ok(/^index/.test(rob), 'se permite indexar (' + rob + ')', true);
  const h1 = (t.replace(/<script[\s\S]*?<\/script>/g, '').match(/<h1[\s>]/g) || []).length;
  ok(h1 === 1, 'un solo título principal h1 (' + h1 + ')');
  const ld = [...t.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => m[1]);
  let types = [];
  try { ld.forEach(x => (JSON.parse(x)['@graph'] || []).forEach(g => types.push(g['@type']))); ok(ld.length > 0, 'datos estructurados válidos: ' + types.join(', ')); }
  catch (e) { ok(false, 'datos estructurados: JSON inválido'); }
  tipos.forEach(tp => ok(types.includes(tp), 'incluye ' + tp));
  if (u !== '/') {
    const resp = attr(t, /<p class="respuesta"><b>[^<]*<\/b>([^<]*)<\/p>/);
    const n = words(resp);
    ok(n >= 30 && n <= 70, 'respuesta corta al inicio de 30 a 70 palabras (AEO): ' + n);
    ok(/<time datetime="\d{4}-\d\d-\d\d">/.test(t), 'fecha de actualización visible');
    const md = await get(u + '.md'); ok(md.r.status === 200 && /^# /.test(md.t), 'versión Markdown ' + u + '.md (GEO)');
    ok(!/<script(?! type="application\/ld\+json")/.test(t), 'página sin JavaScript (carga inmediata)');
  }
  ok(r.headers.get('content-encoding') === 'gzip', 'comprimida con gzip');
}

(async () => {
  console.log('Verificando ' + BASE);
  try { await fetch(BASE + '/salud'); } catch (e) { console.log('✖ No se pudo conectar con ' + BASE + '. ¿Está el servidor en marcha?'); process.exit(1); }
  await pagina('/', ['WebSite', 'Organization', 'SoftwareApplication']);
  const tipos = { 'que-es-ipatrimonio': [], 'como-funciona': ['HowTo'], 'preguntas-frecuentes': ['FAQPage'], glosario: ['DefinedTermSet'] };
  for (const p of PAGINAS) await pagina('/' + p.slug, ['WebPage', 'BreadcrumbList'].concat(tipos[p.slug] || []));

  console.log('\nArchivos técnicos');
  const rb = await get('/robots.txt');
  ok(rb.r.status === 200, 'robots.txt responde');
  ok(/Sitemap: https?:\/\//.test(rb.t), 'robots.txt indica el sitemap', true);
  ok(/Disallow: \/api\//.test(rb.t), 'robots.txt protege /api/', true);
  ok(/OAI-SearchBot/.test(rb.t) && /Claude-SearchBot/.test(rb.t) && /PerplexityBot/.test(rb.t), 'robots.txt permite buscadores de IA (GEO)', true);
  const sm = await get('/sitemap.xml');
  const locs = [...sm.t.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  ok(sm.r.status === 200 && locs.length === PAGINAS.length + 1, 'sitemap.xml con ' + locs.length + ' direcciones');
  for (const l of locs) { const rr = await fetch(l.replace(/^https?:\/\/[^/]+/, BASE), { redirect: 'manual' }); ok(rr.status === 200, 'el sitemap apunta a una página que existe: ' + l); }
  const ll = await get('/llms.txt'); ok(ll.r.status === 200 && /^# iPatrimonio/.test(ll.t) && /^> /m.test(ll.t), 'llms.txt con título y resumen (GEO)');
  const lf = await get('/llms-full.txt'); ok(lf.r.status === 200 && lf.t.length > 5000, 'llms-full.txt con todo el contenido');
  const og = await fetch(BASE + '/og-image.png'); ok(og.status === 200 && og.headers.get('content-type') === 'image/png', 'imagen para redes og-image.png');
  const nf = await fetch(BASE + '/esta-pagina-no-existe'); ok(nf.status === 404, 'una dirección inexistente devuelve 404 real (' + nf.status + ')');
  const api = await fetch(BASE + '/api/config'); ok(/noindex/.test(api.headers.get('x-robots-tag') || ''), 'la API no se indexa (X-Robots-Tag)');
  const sl = await fetch(BASE + '/glosario/', { redirect: 'manual' }); ok(sl.status === 301, 'barra final redirige con 301 (sin contenido duplicado)');

  console.log('\nResultado: ' + bien + ' correctas, ' + mal + ' con error, ' + avisos + ' avisos');
  if (avisos) console.log('Los avisos son normales en un servidor de pruebas (http o localhost): ahí no se indexa a propósito.');
  process.exit(mal ? 1 : 0);
})();
