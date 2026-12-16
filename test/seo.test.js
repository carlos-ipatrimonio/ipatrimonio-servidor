'use strict';
// Pruebas del SEO, AEO y GEO (npm test).
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const { open } = require('../src/db');
const { createApp } = require('../src/app');
const { PAGINAS } = require('../src/seo-contenido');

async function server(publicUrl, env) {
  const db = await open({ driver: 'sqlite', file: ':memory:' }); await db.migrate();
  const s = http.createServer(createApp({ publicUrl, env: env || {} }, db, { error() {}, log() {} }));
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + s.address().port;
  return { base, close: () => new Promise(r => s.close(() => db.close().then(r))) };
}

test('producción (https): páginas públicas, datos estructurados y archivos técnicos', async () => {
  const S = await server('https://ipatrimonio.ejemplo.com.py');
  try {
    for (const p of PAGINAS) {
      const r = await fetch(S.base + '/' + p.slug); const t = await r.text();
      assert.strictEqual(r.status, 200, p.slug);
      assert.match(t, /<html lang="es-PY">/);
      assert.match(t, new RegExp('<link rel="canonical" href="https://ipatrimonio.ejemplo.com.py/' + p.slug + '">'));
      assert.match(t, /<meta name="robots" content="index, follow/);
      const ld = JSON.parse(t.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
      const types = ld['@graph'].map(g => g['@type']);
      ['WebSite', 'Organization', 'SoftwareApplication', 'WebPage', 'BreadcrumbList'].forEach(x => assert.ok(types.includes(x), p.slug + ' ' + x));
      assert.strictEqual((t.match(/<h1[\s>]/g) || []).length, 1);
      const md = await fetch(S.base + '/' + p.slug + '.md'); assert.strictEqual(md.status, 200);
    }
    const faq = await (await fetch(S.base + '/preguntas-frecuentes')).text();
    assert.ok(faq.includes('"@type":"FAQPage"'));
    assert.ok((await (await fetch(S.base + '/como-funciona')).text()).includes('"@type":"HowTo"'));
    assert.ok((await (await fetch(S.base + '/glosario')).text()).includes('"@type":"DefinedTermSet"'));
    const home = await (await fetch(S.base + '/')).text();
    assert.ok(home.indexOf('<title>') < home.indexOf('</head>'), 'el título está dentro de <head>');
    assert.ok(home.includes('"@type":"SoftwareApplication"') && !home.includes('<!--SEO-->'));
    const rb = await (await fetch(S.base + '/robots.txt')).text();
    assert.match(rb, /Sitemap: https:\/\/ipatrimonio\.ejemplo\.com\.py\/sitemap\.xml/);
    assert.match(rb, /User-agent: OAI-SearchBot/); assert.match(rb, /Disallow: \/api\//);
    const sm = await (await fetch(S.base + '/sitemap.xml')).text();
    assert.strictEqual((sm.match(/<loc>/g) || []).length, PAGINAS.length + 1);
    assert.match(await (await fetch(S.base + '/llms.txt')).text(), /^# iPatrimonio\n\n> /);
    assert.strictEqual((await fetch(S.base + '/no-existe')).status, 404);
    assert.strictEqual((await fetch(S.base + '/glosario/', { redirect: 'manual' })).status, 301);
    assert.match((await fetch(S.base + '/api/config')).headers.get('x-robots-tag'), /noindex/);
    const gz = await fetch(S.base + '/preguntas-frecuentes', { headers: { 'Accept-Encoding': 'gzip' } });
    assert.strictEqual(gz.headers.get('content-encoding'), 'gzip');
  } finally { await S.close(); }
});

test('servidor de pruebas (localhost): no se indexa', async () => {
  const S = await server('http://localhost:3000');
  try {
    assert.match(await (await fetch(S.base + '/robots.txt')).text(), /User-agent: \*\nDisallow: \//);
    const r = await fetch(S.base + '/glosario');
    assert.match(r.headers.get('x-robots-tag'), /noindex/);
    assert.match(await r.text(), /<meta name="robots" content="noindex, nofollow">/);
  } finally { await S.close(); }
});

test('SEO_IA_ENTRENAMIENTO=no bloquea solo a los rastreadores de entrenamiento', async () => {
  const S = await server('https://ipatrimonio.ejemplo.com.py', { SEO_IA_ENTRENAMIENTO: 'no' });
  try {
    const rb = await (await fetch(S.base + '/robots.txt')).text();
    assert.match(rb, /User-agent: GPTBot[\s\S]*?Disallow: \/\n/);
    assert.match(rb, /User-agent: OAI-SearchBot[\s\S]*?Allow: \//);
  } finally { await S.close(); }
});
