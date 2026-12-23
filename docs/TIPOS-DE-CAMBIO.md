# Tipos de cambio compartidos, con fecha, fuente e historial (18/12/2026)

## Cómo funciona
- Cada dato guarda su propia moneda. El guaraní es la base: para cada moneda se guarda **cuántos guaraníes vale 1 unidad**.
- La conversión se hace solo para mostrar: monto × valor de su moneda ÷ valor de la moneda elegida arriba.

## A. Un solo tipo de cambio para toda la organización
- Antes cada usuario tenía su propia tabla (en sus preferencias). Ahora hay **una tabla por organización** en el servidor (tabla `tipos_cambio`).
  Todo el equipo ve los mismos valores y los mismos totales.
- Solo **Administrador** y **Analista** pueden cambiarla. Lector y Auditor la ven con los campos bloqueados.
- **Paso de los valores anteriores:** la primera vez que alguien de la organización entra con esta versión, los tipos de cambio que estaban
  guardados en las preferencias pasan a la organización (se toma el administrador más antiguo que los tenga). Solo se pasan los que eran distintos
  de los valores de ejemplo, con fuente «Valor anterior» y la fecha en que se guardaron. Las monedas nunca cargadas siguen usando el valor de ejemplo.
- El país y «usar siempre la moneda de mi país» siguen siendo de cada usuario.

## B. Fecha, fuente, estado, historial y avisos
- Cada moneda tiene **valor**, **fecha de la cotización** y **fuente** (BCP, Banco, Casa de cambios, Manual, Otra), y muestra **quién la cargó y cuándo**.
- Al cambiar un valor, la fecha se pone sola en el día de hoy (se puede corregir; no se aceptan fechas futuras ni valores en cero).
- Estado de cada moneda: **«Al día»**, **«Desactualizado: hace N días»** o **«Valor de ejemplo, sin fecha»**.
- **Historial** por moneda (tabla `tipos_cambio_hist`), botón «Ver historial»: valor, fecha, fuente, quién y cuándo. Guardar el mismo valor no crea registros repetidos.
  Cada cambio también queda en el historial general.
- **Avisos en la campana**, solo para las monedas que se usan en los patrimonios: valor de ejemplo, o más viejo que N días.
  N lo fija el Administrador o el Analista (1 a 90; por defecto 7, tabla `org_ajustes`). Tocar el aviso abre la tabla.
- **Informes:** debajo del título dicen qué tipos de cambio se usaron, con su fuente y fecha.

## Pantalla
Botón **«Tipo de cambio»** en la barra de arriba (con la letra grande se ve el texto; si no, el ícono). Ventana «Moneda y tipos de cambio»:
primero las monedas que usa en sus patrimonios; las demás en «Otras monedas». La guía tiene un paso nuevo que lo explica (23 pasos).

## Servidor
- Tablas nuevas: `tipos_cambio`, `tipos_cambio_hist`, `org_ajustes` (se crean solas al arrancar).
- API: `PUT /api/tipos-cambio` (valida todo antes de guardar: si un dato está mal, no se guarda nada), `GET /api/tipos-cambio/historial?moneda=USD`,
  `POST /api/tipos-cambio/migrar`. `GET /api/datos` ahora devuelve `tiposCambio` y `ajustes`.

## Corrección incluida
Los avisos de la hoja de ruta decían «Flujo de efectivo en N días»; ahora dicen «Hito en N días» / «Hito atrasado N días».

## Pruebas
`npm test` 23/23 (3 nuevas: organización compartida, roles, historial, validaciones y paso de valores anteriores) ·
`python3 test/e2e_tipo_cambio.py` 22/22 (navegador, dos usuarios, computadora y celular) · todas las demás pruebas y la revisión de desbordes siguen pasando.
Probado con SQLite. **Falta probar con su MySQL**: al arrancar, el servidor crea las 3 tablas nuevas; ejecute también `npm run verificar-mysql`.

## C. Botón «Traer cotización del BCP» (21/12/2026)
- En la ventana **Tipo de cambio** hay un botón **«Traer cotización del BCP»** (solo Administrador y Analista).
- El servidor lee la *Planilla de cotizaciones* de https://www.bcp.gov.py/webapps/web/cotizacion/monedas
  (columna «₲ / ME» y la fecha de la planilla) en `src/bcp.js`, y la guarda 30 minutos en memoria.
- **No guarda nada solo:** completa en la ventana el valor, la fecha de la planilla y la fuente «BCP» de cada moneda
  (las tarjetas completadas quedan marcadas en verde). La persona revisa y toca **«Guardar»**; recién ahí se guarda
  para toda la organización y queda en el historial.
- Si el BCP no responde o cambia el diseño de su página, la app lo dice («No se pudo traer la cotización del BCP… Puede cargarla a mano»).
- Ruta: `GET /api/tipos-cambio/bcp` → `{ fecha, tasas: { USD: 6241.03, EUR: … }, fuente: 'BCP', url }`.
- Variable opcional `BCP_URL` en `.env` por si el BCP cambia la dirección.
- Pruebas: `test/bcp.test.js` (lectura de la planilla), `test/bcp-api.test.js` y `test/bcp-api-falla.test.js` (servidor),
  `python3 test/e2e_bcp.py` 10/10 (navegador, con una copia local de la planilla en `test/fixtures/`).
- **Falta probarlo contra la página real del BCP** desde Render: el entorno de pruebas no tiene salida a internet.
