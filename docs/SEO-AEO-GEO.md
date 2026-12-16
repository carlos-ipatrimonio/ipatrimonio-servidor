# SEO, AEO y GEO de iPatrimonio (16/12/2026)

- **SEO** (buscadores como Google y Bing): que la app aparezca y se vea bien en los resultados.
- **AEO** (motores de respuesta): que Google y los asistentes muestren una respuesta directa tomada de iPatrimonio.
- **GEO** (IA generativa como ChatGPT, Claude, Perplexity o Gemini): que puedan leer el sitio y citarlo como fuente.

La app es privada (requiere ingresar), así que lo que se posiciona son **páginas públicas** nuevas y la portada.
Nada de esto toca los datos de los usuarios: la API y la app siguen bloqueadas para buscadores.

## 1. Páginas públicas (sin JavaScript, cargan al instante)
| Dirección | Para qué | Datos estructurados |
|---|---|---|
| `/` | Portada e inicio de sesión | WebSite, Organization, SoftwareApplication |
| `/que-es-ipatrimonio` | Qué es, para quién, qué incluye, cómo cuida los datos | WebPage, BreadcrumbList |
| `/como-funciona` | Las 5 etapas paso a paso | HowTo |
| `/preguntas-frecuentes` | 14 preguntas con respuesta corta | FAQPage |
| `/glosario` | 21 términos explicados en simple | DefinedTermSet |

Cada página tiene: título y descripción a medida, URL canónica, `hreflang` es-PY, Open Graph y X/Twitter
con imagen (`og-image.png`, 1200×630), un solo `h1`, migas de pan, fecha de actualización visible y
**«Respuesta corta»** de 30 a 70 palabras al inicio (lo que extraen Google y los asistentes), con preguntas como títulos.
El texto se edita en un solo lugar: `src/seo-contenido.js`.

## 2. Archivos técnicos
- `/robots.txt`: permite las páginas públicas, bloquea `/api/`, `/auth/` y `/salud`, indica el sitemap.
  Permite a los buscadores de IA que citan la fuente (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User,
  PerplexityBot, Perplexity-User, DuckAssistBot) y, salvo `SEO_IA_ENTRENAMIENTO=no`, a los de entrenamiento.
- `/sitemap.xml`: portada y las 4 páginas, con fecha de actualización.
- `/llms.txt` y `/llms-full.txt`: resumen y contenido completo en Markdown para modelos de IA.
  Es una propuesta de estándar, todavía sin apoyo oficial de los grandes proveedores: no hace daño y prepara el sitio.
- Versión **Markdown** de cada página (`/glosario.md`, etc.), enlazada desde la página.
- **404 real** para direcciones que no existen (antes devolvía la app con 200, un «soft 404» para Google).
- Barra final redirige con **301** (`/glosario/` → `/glosario`) para no duplicar contenido.
- `X-Robots-Tag: noindex` en la API y en el inicio de sesión con Google.
- **Compresión gzip**: la portada baja de 374 KB a 110 KB.
- `index.html` corregido: el título y las etiquetas estaban dentro de `<body>`; ahora están en `<head>`, con `lang="es-PY"`
  y un texto de respaldo con enlaces para buscadores que no ejecutan JavaScript. La pantalla de ingreso enlaza a las 4 páginas.
- `manifest.json` con descripción, idioma y categorías.

## 3. Protección del servidor de pruebas
Si `PUBLIC_URL` no es `https://` (o es localhost), el sitio **no se indexa**: robots.txt bloquea todo y las páginas
llevan `noindex`. Así Google no indexa una copia de prueba. Al arrancar, el servidor muestra el estado del SEO.

## 4. Qué hacer al publicar
1. En `.env`: `PUBLIC_URL=https://su-dominio` (y opcionalmente `SEO_ORG_URL`, `SEO_GOOGLE_VERIFICACION`).
2. Reiniciar el servidor y ejecutar `npm run verificar-seo` (106 comprobaciones; deben dar 0 errores).
3. Dar de alta el sitio en **Google Search Console** y **Bing Webmaster Tools** (Bing alimenta a Copilot y a ChatGPT search) y enviar `https://su-dominio/sitemap.xml`.
4. Probar una página en la «Prueba de resultados enriquecidos» de Google y en el validador de schema.org.
5. Pedir que la web de la empresa enlace a `/que-es-ipatrimonio`: los enlaces y las menciones en otros sitios son lo que más pesa para buscadores e IA.

## Pruebas
- `npm test`: 20 correctas (incluye 3 pruebas nuevas de SEO).
- `npm run verificar-seo`: 106/106 con `PUBLIC_URL` en https.
- Navegador: páginas públicas en PC y celular sin errores ni desplazamiento lateral; las pruebas de la app siguen pasando.

## Corrección incluida
Al terminar cada guardado, la app revisa si quedó algún cambio sin enviar (por ejemplo, uno hecho mientras se enviaba
el anterior) y lo envía enseguida, en vez de esperar al guardado periódico de 15 segundos.
