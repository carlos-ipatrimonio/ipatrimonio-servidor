# Agentes: el Director, Brick y Legacy

## Opción gratis: Gemini, de Google (solo para probar)
En la versión gratis, Google puede leer y usar lo que se manda: use **solo documentos inventados**. La app lo avisa en la pantalla.
1. Entre a https://aistudio.google.com/apikey con una cuenta de Google y toque **Create API key**. Copie la clave.
2. En Render: el servicio de iPatrimonio → **Environment** → agregar `GEMINI_API_KEY` con esa clave → guardar.
3. Abra la app: aparece el aviso «Versión de prueba».

Modelo: `gemini-3.5-flash-lite` (se cambia con `AGENTES_MODELO`). Si también está `ANTHROPIC_API_KEY`, se usa Claude.
Si más adelante el proyecto de Google tiene facturación activa, agregue `GEMINI_DE_PAGO=si` para sacar el aviso.

## Opción de pago: Claude (para documentos reales)
1. Cree una cuenta en https://platform.claude.com, cargue saldo y cree una clave (API key). Conviene poner también un límite de gasto mensual ahí.
2. En Render: el servicio de iPatrimonio → **Environment** → agregar `ANTHROPIC_API_KEY` con esa clave → guardar. Render reinicia la app.
3. Abra la app: el aviso «Todavía no estamos conectados» desaparece.

La clave nunca va en GitHub, en un archivo de la carpeta ni en un chat.

## Cómo trabajan
1. El usuario elige PDF, imagen, voz o manual (lo escribe). Recién ahí se prende el botón.
2. Si llega otro formato, la app pregunta «Dijiste PDF y mandaste una imagen, ¿lo cambio?» y no manda nada hasta la respuesta. El servidor lo vuelve a comprobar.
3. El Director lee y reparte. No carga nada.
4. Con el OK del usuario, Brick (bienes, deudas, regalías de recursos naturales) y Legacy (testamentos, herederos, obras, regalías de autor y marca) sacan los datos.
5. Lo completo se carga. Lo que tiene un dato faltante queda en «Falta un dato», en El diagnóstico. Lo que ya estaba no se repite.
6. Todo queda en el historial y se puede deshacer desde la pantalla del resultado.

La voz la pasa a texto el navegador (Chrome y Safari). Si el navegador no puede, el usuario lo escribe.

## Seguridad y gasto
- iPatrimonio no guarda el documento. Pasa por el servidor hacia la inteligencia artificial (Google o Anthropic, según la clave).
- Los agentes no tienen acceso a la base: devuelven datos y `src/agentes.js` revisa cada campo.
- Máximo 10 MB y 60 páginas por archivo.
- Topes por día: 30 consultas por persona y 300 en toda la app (`AGENTES_LIMITE_USUARIO`, `AGENTES_LIMITE_TOTAL`). Un documento usa hasta 3.

## Pruebas
`npm test` y `python3 test/e2e_agentes.py`. Usan una inteligencia artificial de mentira (`test/fake-ia.js`): no gastan.
