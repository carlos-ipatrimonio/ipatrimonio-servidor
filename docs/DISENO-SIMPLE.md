# Diseño simple para el usuario normal

Fecha: 28 de diciembre de 2026 · Pedido de Silvio Meza

## Qué cambia

La primera parte de iPatrimonio quedó pensada para personas mayores: una acción por pantalla, botones grandes, letra grande y pocos datos.

| Pantalla | Usuario normal | Supervisor (asesor) |
|---|---|---|
| Al entrar por primera vez | «Hola, nombre», Brick explica qué hacer y hay un solo botón: **Empezar mi diagnóstico**. | La bienvenida de siempre, con un botón **Supervisión de cuentas**. |
| Panel | Solo los tres cuadros azules: total de activos, total de pasivos y patrimonio neto. Todo lo demás queda en **Ver el detalle**, cerrado. | Igual, y dentro del detalle además la ruta de las cinco etapas y sus botones. |
| Menú | Inicio, **El diagnóstico** y el paso siguiente con candado y sin nombre («Paso 2 · lo abre tu asesor»). Ayuda: guía, ejemplo, instalar y respaldo. | Todos los módulos y todas las opciones, como antes. |
| Barra de arriba | El nombre **iPatrimonio**, el botón Menú y la inicial del usuario. | Completa: buscador, moneda, tipo de cambio, avisos, etc. |
| Guía de la app | 8 pasos cortos, sin nombrar los pasos cerrados. | La guía completa. |

En todas las pantallas, abajo aparece el logo de Multicont con «Un producto de Multicont».

La Señorita Legacy y Brick aparecen como guías, en foto chica. No son el nombre de la app.

Las pantallas nuevas hablan de **vos**. El resto de la app todavía habla de **usted**.

## Cómo se abren los pasos

1. El usuario nuevo toca **Empezar mi diagnóstico**. La app instala el paso 1, crea su patrimonio («Patrimonio de Carlos») y abre el formulario del primer bien, con el titular ya escrito.
2. El usuario **no puede** abrirse los pasos 2 a 5: el servidor lo rechaza con «Este paso lo abre tu asesor».
3. El supervisor entra a **Supervisión de cuentas**. En la columna **Pasos abiertos** ve «1 de 5» y toca **Abrir el paso 2**. También puede hacerlo desde la franja amarilla mientras mira la cuenta.
4. El usuario vuelve a entrar y ve **La estrategia** en el menú, y el paso 3 con candado. La Señorita Legacy le avisa en el panel.
5. **Dejar solo el diagnóstico** vuelve una cuenta a 1 paso. Los datos no se borran: solo se ocultan los pasos 2 a 5.

Cada vez que el asesor abre un paso, queda anotado en el historial de esa cuenta.

Las cuentas creadas antes de los módulos tienen los cinco pasos abiertos. El asesor puede dejarlas en 1 con el botón anterior.

## Colores

- Azul `#143f9e` y azul profundo `#0f3180`: los tres cuadros y el botón «Seguir».
- Ladrillo `#c24a2a` con borde tierra `#97472f`: el botón principal y el ladrillo del paso actual.
- Arena `#efd3a0`: el marco del patrimonio neto y de las fotos.

## Archivos

- `public/index.html`: `verTodo()`, `navSimple()`, `vDash()` y `vDashDet()`, `renderSxWelcome()`, `sxStart()`, guía corta `TOURS` y estilos `.sx-*`.
- `public/legacy.jpg`, `public/brick.jpg`: fotos de las guías.
- `src/app.js`: el paso 2 en adelante solo lo abre un supervisor; ruta `POST /api/supervision/cuentas/:id/pasos`.
- Pruebas: `test/modulos.test.js` y `test/supervision.test.js` (dentro de `npm test`), y `test/e2e_simple.py` (navegador, 41 comprobaciones).

## Pruebas viejas que ya no aplican

`test/e2e_menu.py`, `test/e2e_dashboards.py`, `test/e2e_secciones.py` y `test/e2e_guia_ejemplo.py` ya fallaban antes de este cambio, desde que las cuentas nuevas empiezan sin módulos instalados. Además esperan la pantalla completa para cualquier usuario, que ahora es solo del supervisor. Para volver a usarlas hay que adaptarlas para que entren como supervisor.

## Ideas tomadas de otras apps (28/12/2026)

Después de comparar iPatrimonio con Patrimonial, Kubera, Trustworthy, Everplans, Wealnest y Asora, se sumaron dos ideas.

### Nota de orden de 0 a 100 (de Patrimonial y de las listas de Everplans)

En el panel, la Señorita Legacy dice «Tu patrimonio está ordenado en 45 de 100». Dentro de **Ver el detalle**, la primera tarjeta muestra la nota y la lista de lo que falta, cada punto con su botón para cargarlo.

| Punto | Puntos | Cómo se completa |
|---|---|---|
| Tus bienes anotados | 20 | Al menos un bien. |
| Los títulos de tus inmuebles | 15 | Proporcional a los inmuebles con número de finca y cuenta catastral. Sin inmuebles, cuenta completo. |
| El dinero que entra y sale | 15 | Al menos un ingreso o gasto. |
| Los riesgos | 10 | Al menos un riesgo. |
| Deudas bajo control | 10 | Deuda menor al 35 % de lo que tiene: 10. Entre 35 % y 60 %: 5. Más: 0. |
| Herederos asignados al 100 % | 15 | Proporcional al porcentaje asignado. |
| Seguros anotados | 15 | Al menos un seguro (no cuentan las acciones). |

Herederos y seguros están en un paso que el usuario todavía no tiene abierto. Por eso, en lugar de botón, dicen «Lo completás con tu asesor», sin nombrar el módulo.

### Aviso de cuentas quietas (del aviso por inactividad de Kubera)

En **Supervisión de cuentas**, una cuenta que tiene patrimonios y lleva 60 días o más sin cambios aparece marcada en rojo: «Sin cambios hace 90 días: conviene llamar». Arriba de la lista se cuenta cuántas hay. Los 60 días están en `SUP_DIAS` dentro de `public/index.html`.

No se copió el envío automático a los herederos de Kubera: necesita mandar correos y una decisión legal sobre a quién se entrega qué. Queda para más adelante.

Prueba: `test/e2e_orden.py` (navegador, 11 comprobaciones).
