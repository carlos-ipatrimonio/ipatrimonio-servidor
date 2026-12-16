'use strict';
// SEO, AEO y GEO de iPatrimonio.
// - SEO: páginas públicas rápidas y sin JavaScript, títulos y descripciones, URL canónicas, hreflang,
//   Open Graph y X/Twitter, sitemap.xml, robots.txt, página 404 real y compresión gzip.
// - AEO: respuesta corta al inicio de cada página, preguntas como títulos, y datos estructurados
//   (FAQPage, HowTo, DefinedTermSet, BreadcrumbList, speakable).
// - GEO: robots.txt que permite a los buscadores de IA, llms.txt, llms-full.txt y una versión .md
//   de cada página, con la misma descripción de la entidad en todos lados.
const zlib = require('zlib');
const { ACTUALIZADO, PAGINAS } = require('./seo-contenido');

const BOTS_BUSQUEDA_IA = ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'DuckAssistBot'];
const BOTS_ENTRENAMIENTO_IA = ['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'meta-externalagent'];
const PRIVADO = ['/api/', '/auth/', '/salud'];

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const yes = v => /^(1|si|sí|true|yes)$/i.test(String(v || ''));
const no = v => /^(0|no|false)$/i.test(String(v || ''));

function seoConfig(cfg) {
  const E = cfg.env || {};
  const base = String(cfg.publicUrl || '').replace(/\/+$/, '');
  const local = !/^https:\/\//.test(base) || /\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(base);
  return {
    base,
    // Un servidor de pruebas (http o localhost) no se indexa, salvo que se pida con SEO_INDEXAR=si.
    indexar: E.SEO_INDEXAR != null && E.SEO_INDEXAR !== '' ? yes(E.SEO_INDEXAR) : !local,
    entrenamiento: !no(E.SEO_IA_ENTRENAMIENTO),
    org: E.SEO_ORG_NOMBRE || 'Multicont S.A.',
    orgUrl: E.SEO_ORG_URL || '',
    pais: E.SEO_PAIS || 'Paraguay',
    google: E.SEO_GOOGLE_VERIFICACION || '',
    bing: E.SEO_BING_VERIFICACION || ''
  };
}

const NOMBRE = 'iPatrimonio';
const ENTIDAD = 'iPatrimonio es una aplicación web para ordenar, proteger y planificar el patrimonio de familias y empresas en Paraguay, en cinco etapas: diagnóstico, estrategia, arquitectura legal, plan financiero y gobernanza.';
const DESC_PORTADA = 'Ordene, proteja y planifique el patrimonio de familias y empresas en Paraguay: bienes, deudas, flujo, riesgos, estructura legal y sucesión.';
const AVISO = 'La información de iPatrimonio es orientativa y no constituye asesoramiento legal, tributario ni financiero.';

function textoPlano(pg) {
  const out = [pg.respuesta];
  (pg.pasos || []).forEach((s, i) => out.push((i + 1) + '. ' + s.n + ': ' + s.t));
  (pg.secciones || []).forEach(s => { out.push(s.h); (s.p || []).forEach(x => out.push(x)); (s.li || []).forEach(x => out.push('- ' + x)); });
  (pg.faq || []).forEach(f => out.push(f[0] + ' ' + f[1]));
  (pg.terminos || []).forEach(t => out.push(t[0] + ': ' + t[1]));
  return out.join('\n');
}

// ---------- datos estructurados ----------
function jsonLd(S, pg) {
  const url = S.base + '/' + pg.slug;
  const org = { '@type': 'Organization', '@id': S.base + '/#organizacion', name: S.org, ...(S.orgUrl ? { url: S.orgUrl, sameAs: [S.orgUrl] } : {}), areaServed: S.pais };
  const graph = [
    { '@type': 'WebSite', '@id': S.base + '/#sitio', url: S.base + '/', name: NOMBRE, description: ENTIDAD, inLanguage: 'es-PY', publisher: { '@id': org['@id'] } },
    org,
    { '@type': 'SoftwareApplication', '@id': S.base + '/#app', name: NOMBRE, url: S.base + '/', description: ENTIDAD, applicationCategory: 'FinanceApplication',
      operatingSystem: 'Web, Android, iOS, Windows, macOS', inLanguage: 'es-PY', publisher: { '@id': org['@id'] },
      featureList: ['Panel de control del patrimonio', 'Flujo de activos y riesgos', 'Diagnóstico de bienes, deudas y flujo de caja', 'Estrategia y metas',
        'Arquitectura legal y seguridad jurídica', 'Plan financiero y negociación con acreedores', 'Gobernanza y expediente', 'Informes PDF y Excel',
        'Modo fácil con letra grande', 'Guía paso a paso', 'Modo de ejemplo con datos ficticios'] },
    { '@type': 'WebPage', '@id': url + '#pagina', url, name: pg.title, description: pg.description, inLanguage: 'es-PY',
      isPartOf: { '@id': S.base + '/#sitio' }, about: { '@id': S.base + '/#app' }, dateModified: ACTUALIZADO, publisher: { '@id': org['@id'] },
      breadcrumb: { '@id': url + '#migas' }, primaryImageOfPage: S.base + '/og-image.png',
      speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '.respuesta'] } },
    { '@type': 'BreadcrumbList', '@id': url + '#migas', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Inicio', item: S.base + '/' },
      { '@type': 'ListItem', position: 2, name: pg.menu, item: url }] }
  ];
  if (pg.faq) graph.push({ '@type': 'FAQPage', '@id': url + '#faq', mainEntity: pg.faq.map(f => ({ '@type': 'Question', name: f[0], acceptedAnswer: { '@type': 'Answer', text: f[1] } })) });
  if (pg.pasos) graph.push({ '@type': 'HowTo', '@id': url + '#pasos', name: pg.h1.replace(/[¿?]/g, ''), description: pg.respuesta, inLanguage: 'es-PY',
    step: pg.pasos.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.n, text: s.t, url: url + '#paso-' + (i + 1) })) });
  if (pg.terminos) graph.push({ '@type': 'DefinedTermSet', '@id': url + '#terminos', name: pg.h1, hasDefinedTerm: pg.terminos.map(t => ({ '@type': 'DefinedTerm', name: t[0], description: t[1], inDefinedTermSet: url + '#terminos' })) });
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

// ---------- HTML ----------
const CSS = `:root{--navy:#0B1F3A;--gold:#A8803F;--gold-soft:#F4EBDA;--fg:#1F2733;--muted:#4A5466;--line:#E2E5EB;--bg:#F6F7F9}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;font:18px/1.65 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--fg);background:var(--bg)}
a{color:#16315B}a:focus-visible,button:focus-visible{outline:3px solid var(--gold);outline-offset:2px}
.top{background:var(--navy);color:#fff}.top .in{max-width:1080px;margin:0 auto;padding:14px 20px;display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.brand{font:600 26px Georgia,'Times New Roman',serif;color:#fff;text-decoration:none;display:flex;align-items:center;gap:10px}
.brand i{width:30px;height:30px;border:1.5px solid #D4AF72;border-radius:7px;display:inline-grid;place-items:center;color:#D4AF72;font-style:normal;font-size:16px}
nav.m{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}nav.m a{color:#E9EEF7;text-decoration:none;padding:10px 12px;border-radius:8px;font-size:16px}nav.m a[aria-current]{background:#16315B}
.cta{background:#D4AF72;color:var(--navy)!important;font-weight:700}
main{max-width:860px;margin:0 auto;padding:28px 20px 48px}
.migas{font-size:15px;color:var(--muted)}.migas a{color:var(--muted)}
h1{font:600 clamp(32px,5vw,46px)/1.12 Georgia,'Times New Roman',serif;margin:10px 0 18px;color:var(--navy)}
h2{font:600 26px/1.25 Georgia,'Times New Roman',serif;margin:34px 0 10px;color:var(--navy)}
.respuesta{background:var(--gold-soft);border-left:5px solid var(--gold);padding:16px 20px;border-radius:8px;font-size:19px;margin:0 0 8px}
.respuesta b{display:block;font-size:14px;letter-spacing:.06em;text-transform:uppercase;color:#7A5A22;margin-bottom:4px}
ol.pasos{padding-left:0;list-style:none;counter-reset:p}ol.pasos li{counter-increment:p;background:#fff;border:1px solid var(--line);border-radius:10px;padding:14px 16px 14px 64px;margin:10px 0;position:relative}
ol.pasos li::before{content:counter(p);position:absolute;left:16px;top:14px;width:34px;height:34px;border-radius:50%;background:var(--navy);color:#fff;display:grid;place-items:center;font-weight:700}
details{background:#fff;border:1px solid var(--line);border-radius:10px;padding:4px 16px;margin:10px 0}summary{cursor:pointer;font-weight:700;padding:10px 0;font-size:19px}
dl.g dt{font-weight:700;margin-top:16px;font-size:19px}dl.g dd{margin:4px 0 0}
.fecha{font-size:15px;color:var(--muted);margin-top:28px}
.btn{display:inline-block;background:var(--navy);color:#fff;text-decoration:none;padding:14px 22px;border-radius:10px;font-weight:700;margin:18px 10px 0 0}
.btn.s{background:#fff;color:var(--navy);border:2px solid var(--navy)}
footer{border-top:1px solid var(--line);background:#fff}footer .in{max-width:1080px;margin:0 auto;padding:22px 20px;font-size:15px;color:var(--muted)}footer a{margin-right:14px}
@media (max-width:640px){nav.m{margin-left:0}body{font-size:17px}}`;

function head(S, o) {
  const robots = S.indexar ? 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1' : 'noindex, nofollow';
  return `<!doctype html><html lang="es-PY"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(o.title)}</title><meta name="description" content="${esc(o.description)}"><meta name="robots" content="${robots}">
${o.url ? `<link rel="canonical" href="${esc(o.url)}"><link rel="alternate" hreflang="es-PY" href="${esc(o.url)}"><link rel="alternate" hreflang="x-default" href="${esc(o.url)}">` : ''}
${o.md ? `<link rel="alternate" type="text/markdown" href="${esc(o.md)}" title="Versión en Markdown">` : ''}
<meta name="theme-color" content="#0B1F3A"><link rel="icon" type="image/png" href="/icon-192.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="website"><meta property="og:site_name" content="${NOMBRE}"><meta property="og:locale" content="es_PY">
<meta property="og:title" content="${esc(o.title)}"><meta property="og:description" content="${esc(o.description)}">${o.url ? `<meta property="og:url" content="${esc(o.url)}">` : ''}
<meta property="og:image" content="${esc(S.base)}/og-image.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="iPatrimonio: todo su patrimonio, ordenado en un solo lugar">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(o.title)}"><meta name="twitter:description" content="${esc(o.description)}"><meta name="twitter:image" content="${esc(S.base)}/og-image.png">
${S.google ? `<meta name="google-site-verification" content="${esc(S.google)}">` : ''}${S.bing ? `<meta name="msvalidate.01" content="${esc(S.bing)}">` : ''}
${o.ld ? `<script type="application/ld+json">${o.ld}</script>` : ''}
<style>${CSS}</style></head><body>`;
}
function barra(actual) {
  return `<header class="top"><div class="in"><a class="brand" href="/que-es-ipatrimonio"><i aria-hidden="true">iP</i>${NOMBRE}</a><nav class="m" aria-label="Secciones">` +
    PAGINAS.map(p => `<a href="/${p.slug}"${p.slug === actual ? ' aria-current="page"' : ''}>${esc(p.menu)}</a>`).join('') +
    `<a class="cta" href="/">Ingresar a la app</a></nav></div></header>`;
}
function pie(S) {
  return `<footer><div class="in"><p>${esc(AVISO)}</p><p>${PAGINAS.map(p => `<a href="/${p.slug}">${esc(p.menu)}</a>`).join('')}<a href="/llms.txt">llms.txt</a><a href="/sitemap.xml">Mapa del sitio</a></p><p>© ${ACTUALIZADO.slice(0, 4)} ${esc(S.org)} · ${NOMBRE}</p></div></footer></body></html>`;
}
function fechaLarga(iso) {
  const M = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const [y, m, d] = iso.split('-').map(Number); return d + ' de ' + M[m - 1] + ' de ' + y;
}
function paginaHtml(S, pg) {
  const url = S.base + '/' + pg.slug;
  let h = head(S, { title: pg.title, description: pg.description, url, md: '/' + pg.slug + '.md', ld: jsonLd(S, pg) }) + barra(pg.slug) +
    `<main id="contenido"><nav class="migas" aria-label="Ruta"><a href="/">Inicio</a> › <span>${esc(pg.menu)}</span></nav><article>` +
    `<h1>${esc(pg.h1)}</h1><p class="respuesta"><b>Respuesta corta</b>${esc(pg.respuesta)}</p>`;
  if (pg.pasos) h += `<h2>Las 5 etapas, paso a paso</h2><ol class="pasos">` + pg.pasos.map((s, i) => `<li id="paso-${i + 1}"><b>${esc(s.n)}.</b> ${esc(s.t)}</li>`).join('') + `</ol>`;
  (pg.secciones || []).forEach(s => {
    h += `<section><h2>${esc(s.h)}</h2>` + (s.p || []).map(x => `<p>${esc(x)}</p>`).join('') + (s.li ? '<ul>' + s.li.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>' : '') + `</section>`;
  });
  if (pg.faq) h += pg.faq.map((f, i) => `<details${i < 3 ? ' open' : ''}><summary><h2 style="display:inline;font:inherit;margin:0;color:inherit">${esc(f[0])}</h2></summary><p>${esc(f[1])}</p></details>`).join('');
  if (pg.terminos) h += `<dl class="g">` + pg.terminos.map(t => `<dt id="${esc(t[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-'))}">${esc(t[0])}</dt><dd>${esc(t[1])}</dd>`).join('') + `</dl>`;
  h += `<p><a class="btn" href="/">Ingresar a iPatrimonio</a><a class="btn s" href="/como-funciona">Ver cómo funciona</a></p>` +
    `<p class="fecha">Actualizado el <time datetime="${ACTUALIZADO}">${fechaLarga(ACTUALIZADO)}</time> · Publicado por ${esc(S.org)}</p></article></main>`;
  return h + pie(S);
}
function pagina404(S) {
  return head(S, { title: 'Página no encontrada · iPatrimonio', description: 'La página que busca no existe.' }).replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, follow">') +
    barra('') + `<main><h1>No encontramos esa página</h1><p class="respuesta"><b>Qué puede hacer</b>Puede que la dirección esté mal escrita o que la página ya no exista. Vuelva a la app o elija una de estas secciones.</p><ul>` +
    PAGINAS.map(p => `<li><a href="/${p.slug}">${esc(p.h1.replace(/[¿?]/g, ''))}</a></li>`).join('') + `</ul><p><a class="btn" href="/">Ir a iPatrimonio</a></p></main>` + pie(S);
}

// ---------- Markdown (GEO) ----------
function paginaMd(S, pg) {
  let m = `# ${pg.h1}\n\n> ${pg.respuesta}\n\nFuente: ${S.base}/${pg.slug} · Actualizado: ${ACTUALIZADO} · Publicado por ${S.org}\n`;
  if (pg.pasos) m += `\n## Las 5 etapas, paso a paso\n\n` + pg.pasos.map((s, i) => `${i + 1}. **${s.n}.** ${s.t}`).join('\n') + '\n';
  (pg.secciones || []).forEach(s => { m += `\n## ${s.h}\n\n` + (s.p || []).join('\n\n') + (s.li ? (s.p ? '\n\n' : '') + s.li.map(x => '- ' + x).join('\n') : '') + '\n'; });
  if (pg.faq) m += pg.faq.map(f => `\n## ${f[0]}\n\n${f[1]}\n`).join('');
  if (pg.terminos) m += '\n' + pg.terminos.map(t => `- **${t[0]}**: ${t[1]}`).join('\n') + '\n';
  return m + `\n---\n${AVISO}\n`;
}
function llmsTxt(S) {
  return `# ${NOMBRE}\n\n> ${ENTIDAD}\n\n${NOMBRE} está pensada para empresarios, familias con bienes y sus asesores (contadores, abogados y escribanos). ` +
    `Es fácil de usar: letra grande, guía paso a paso y un modo de ejemplo con datos ficticios. Los datos se guardan en un servidor con MySQL; ` +
    `cada cuenta tiene su propio espacio y roles con permisos. Publicado por ${S.org}. ${AVISO}\n\n## Páginas\n\n` +
    PAGINAS.map(p => `- [${p.h1.replace(/[¿?]/g, '')}](${S.base}/${p.slug}.md): ${p.description}`).join('\n') +
    `\n\n## Opcional\n\n- [Todo el contenido en un solo archivo](${S.base}/llms-full.txt)\n- [La aplicación (requiere ingresar)](${S.base}/)\n`;
}
function llmsFull(S) { return `# ${NOMBRE}: contenido completo\n\n> ${ENTIDAD}\n\n` + PAGINAS.map(p => paginaMd(S, p).replace(/^# /, '## ').replace(/\n## /g, '\n### ')).join('\n\n'); }

function robotsTxt(S) {
  if (!S.indexar) return `# Servidor de pruebas: no se indexa (configure PUBLIC_URL con https o SEO_INDEXAR=si).\nUser-agent: *\nDisallow: /\n`;
  const dis = PRIVADO.map(p => 'Disallow: ' + p).join('\n');
  let t = `# iPatrimonio · ${S.base}\n# Las páginas públicas se pueden leer y citar. La app y su API son privadas.\n\nUser-agent: *\nAllow: /\n${dis}\n\n` +
    `# Buscadores y asistentes de IA que citan la fuente (GEO)\n` + BOTS_BUSQUEDA_IA.map(b => `User-agent: ${b}`).join('\n') + `\nAllow: /\n${dis}\n\n`;
  t += S.entrenamiento
    ? `# Rastreadores de entrenamiento de IA: permitidos en las páginas públicas (cambie con SEO_IA_ENTRENAMIENTO=no)\n` + BOTS_ENTRENAMIENTO_IA.map(b => `User-agent: ${b}`).join('\n') + `\nAllow: /\n${dis}\n\n`
    : `# Rastreadores de entrenamiento de IA: bloqueados (SEO_IA_ENTRENAMIENTO=no)\n` + BOTS_ENTRENAMIENTO_IA.map(b => `User-agent: ${b}`).join('\n') + `\nDisallow: /\n\n`;
  return t + `Sitemap: ${S.base}/sitemap.xml\n`;
}
function sitemap(S) {
  const urls = [{ loc: S.base + '/', pr: '1.0' }].concat(PAGINAS.map(p => ({ loc: S.base + '/' + p.slug, pr: p.slug === 'que-es-ipatrimonio' ? '0.9' : '0.8' })));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
    urls.map(u => `  <url><loc>${esc(u.loc)}</loc><lastmod>${ACTUALIZADO}</lastmod><priority>${u.pr}</priority><xhtml:link rel="alternate" hreflang="es-PY" href="${esc(u.loc)}"/></url>`).join('\n') + `\n</urlset>\n`;
}
// Etiquetas para la portada de la app (index.html): se insertan en lugar de <!--SEO--> al servirla.
function portadaHead(S) {
  const title = 'iPatrimonio: todo su patrimonio, ordenado en un solo lugar', url = S.base + '/';
  const robots = S.indexar ? 'index, follow, max-snippet:-1, max-image-preview:large' : 'noindex, nofollow';
  const g = JSON.parse(jsonLd(S, { slug: '', menu: 'Inicio', title, description: ENTIDAD, respuesta: ENTIDAD, h1: NOMBRE }))['@graph'].slice(0, 3);
  const ld = JSON.stringify({ '@context': 'https://schema.org', '@graph': g }).replace(/</g, '\\u003c');
  return `<title>${esc(title)}</title><meta name="description" content="${esc(DESC_PORTADA)}"><meta name="robots" content="${robots}">` +
    `<link rel="canonical" href="${esc(url)}"><link rel="alternate" hreflang="es-PY" href="${esc(url)}"><link rel="alternate" hreflang="x-default" href="${esc(url)}">` +
    `<link rel="alternate" type="text/markdown" href="/llms.txt" title="Descripción para asistentes de IA">` +
    `<meta property="og:type" content="website"><meta property="og:site_name" content="${NOMBRE}"><meta property="og:locale" content="es_PY">` +
    `<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(DESC_PORTADA)}"><meta property="og:url" content="${esc(url)}">` +
    `<meta property="og:image" content="${esc(S.base)}/og-image.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` +
    `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(DESC_PORTADA)}"><meta name="twitter:image" content="${esc(S.base)}/og-image.png">` +
    (S.google ? `<meta name="google-site-verification" content="${esc(S.google)}">` : '') + (S.bing ? `<meta name="msvalidate.01" content="${esc(S.bing)}">` : '') +
    `<script type="application/ld+json">${ld}</script>`;
}

function createSeo(cfg) {
  const S = seoConfig(cfg);
  const cache = new Map();
  const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  const bySlug = new Map(PAGINAS.map(p => [p.slug, p]));
  function send(req, res, headers, status, type, body, extra) {
    const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '') && body.length > 600;
    const out = gz ? zlib.gzipSync(body) : Buffer.from(body);
    headers(res, Object.assign({ 'Content-Type': type, 'Cache-Control': status === 200 ? 'public, max-age=3600' : 'no-cache', Vary: 'Accept-Encoding',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      'Content-Length': out.length }, gz ? { 'Content-Encoding': 'gzip' } : {}, S.indexar ? {} : { 'X-Robots-Tag': 'noindex, nofollow' }, extra || {}));
    res.writeHead(status); res.end(req.method === 'HEAD' ? undefined : out);
    return true;
  }
  return {
    config: S,
    portadaHead: () => memo('portada', () => portadaHead(S)),
    // Devuelve true si atendió la petición.
    handle(req, res, url, headers) {
      const p = url.pathname.replace(/\/+$/, '') || '/';
      if (p === '/robots.txt') return send(req, res, headers, 200, 'text/plain; charset=utf-8', memo('robots', () => robotsTxt(S)));
      if (p === '/sitemap.xml') return send(req, res, headers, 200, 'application/xml; charset=utf-8', memo('sitemap', () => sitemap(S)));
      if (p === '/llms.txt') return send(req, res, headers, 200, 'text/plain; charset=utf-8', memo('llms', () => llmsTxt(S)));
      if (p === '/llms-full.txt') return send(req, res, headers, 200, 'text/plain; charset=utf-8', memo('llmsfull', () => llmsFull(S)));
      const md = p.match(/^\/([a-z-]+)\.md$/);
      if (md && bySlug.has(md[1])) return send(req, res, headers, 200, 'text/markdown; charset=utf-8', memo('md:' + md[1], () => paginaMd(S, bySlug.get(md[1]))), { Link: `<${S.base}/${md[1]}>; rel="canonical"` });
      const slug = p.slice(1);
      if (bySlug.has(slug)) {
        if (url.pathname.endsWith('/')) { headers(res, { Location: '/' + slug, 'Cache-Control': 'public, max-age=86400' }); res.writeHead(301); res.end(); return true; }
        return send(req, res, headers, 200, 'text/html; charset=utf-8', memo('html:' + slug, () => paginaHtml(S, bySlug.get(slug))),
          { Link: `<${S.base}/${slug}.md>; rel="alternate"; type="text/markdown"` });
      }
      return false;
    },
    notFound(req, res, headers) { return send(req, res, headers, 404, 'text/html; charset=utf-8', memo('404', () => pagina404(S)), { 'X-Robots-Tag': 'noindex' }); }
  };
}

module.exports = { createSeo, seoConfig, robotsTxt, sitemap, llmsTxt, PAGINAS };
