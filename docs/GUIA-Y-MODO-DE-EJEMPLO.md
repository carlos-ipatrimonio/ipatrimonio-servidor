# Guía de la app y modo de ejemplo (16/12/2026)

Cambios solo en `public/index.html` y `public/sw.js`. No cambia la base de datos ni el servidor.

## 1. Guía de la app
Recorrido de 14 pasos que muestra cómo funciona iPatrimonio. En cada paso la app abre la pantalla que
explica y la marca con un borde dorado. El recuadro de la guía tiene «Anterior», «Siguiente» y ✕ para cerrar.
- Dónde se abre: menú → **Aprender → Guía de la app**, botón **«Guía de la app»** del Panel de control,
  y botón **«Ver cómo funciona la app»** en la tarjeta «¿Qué hago ahora?».
- Al empezar ofrece hacerla **con datos de ejemplo** (recomendado, las pantallas se ven llenas) o con los datos propios.
- Pasos: bienvenida, menú, Panel de control, ¿Qué hago ahora?, Flujo de activos y riesgos, las 5 etapas
  (diagnóstico, estrategia, arquitectura legal con Seguridad jurídica, plan financiero, gobernanza),
  botones Editar / Dar de baja / Borrar, barra de arriba, Informes y cierre.
- En el celular el recuadro ocupa el ancho de la pantalla y lo marcado queda debajo de la barra superior.

## 2. Modo de ejemplo (datos ficticios)
Dos patrimonios ficticios con datos en **todos los módulos**:
- **Familia Benítez Ortega (ejemplo)**, caso familiar: 10 bienes (con títulos, compra, renta), 4 deudas,
  10 ingresos y gastos (vinculados a sus bienes), 5 riesgos, metas, objetivo propio, figuras jurídicas
  (fideicomiso y donación con cláusulas), vehículos, operación con costo fiscal, multiempresa,
  relaciones de titularidad, herederos, modelos de persona jurídica, seguros (convencional, médico, de vida,
  de vida inmobiliaria) y acciones, obligaciones, negociación con acreedores, hoja de ruta, roles y reglas,
  y 12 meses de evolución.
- **Grupo Agro Guaraní (ejemplo)**, caso empresarial, con los mismos módulos.
- Las fechas se calculan desde el día de hoy, para que siempre haya vencimientos próximos y avisos.

Dónde se abre: menú → **Aprender → Ver un ejemplo**, botón **«Ver un ejemplo»** del Panel de control,
la tarjeta «¿Qué hago ahora?» y la pantalla de bienvenida de una cuenta nueva.
Mientras está activo se ve el aviso **«Modo de ejemplo»** con el botón **«Salir del ejemplo y volver a mis datos»**.

### Por qué no interfiere con los datos reales
- Al entrar, los patrimonios reales y el historial se **apartan** sin tocarlos, y la app trabaja con una copia ficticia que vive solo en la memoria del navegador.
- Mientras dura el ejemplo **no se envía nada al servidor**: el guardado automático no encuentra cambios,
  el historial no se envía, y cualquier escritura al servidor se rechaza (usuarios, preferencias del modo, respaldos).
- No se recargan datos del servidor durante el ejemplo.
- Al salir (o al cerrar sesión) se devuelven los datos reales tal como estaban. Recargar la página también vuelve a los datos reales.
- En el ejemplo se puede tocar todo, con cualquier rol: agregar, editar, dar de baja y borrar. Nada se guarda.
- Restaurar un respaldo no está permitido dentro del ejemplo.

## Pruebas
- `python3 test/e2e_guia_ejemplo.py`: 24/24 correctas. Recorre todas las pantallas y pestañas del ejemplo sin errores;
  hace altas, ediciones, bajas y borrados en el ejemplo y comprueba que **la base real queda idéntica**
  (mismo contenido y versión), que el historial real no cambia y que **no sale ninguna escritura al servidor**,
  incluso pasado el guardado periódico de 15 s. Al salir, los cambios reales se siguen guardando normalmente.
- `e2e_facil_flujo.py` 29/29, `e2e_seguridad_tab.py` 21/21, `npm test` 17/17. Todas con SQLite.

## 3. Menú de la izquierda y guía detallada (16/12/2026, tarde)
Pensado para personas de 50 o 60 años que no usan mucho la tecnología.

### Botón ☰ Menú
- Ahora está **también en la computadora**, arriba a la izquierda, con la palabra «Menú».
- Dentro del menú, arriba, hay un botón **«Cerrar menú»** (en la computadora con menú fijo dice «Ocultar menú»).
- **Computadora**: interruptor **«Mantener el menú abierto»**, encendido por defecto.
  - Encendido: el menú queda fijo a la izquierda y no se cierra al entrar a un módulo. ☰ Menú lo oculta para usar todo el ancho y lo vuelve a mostrar. Se recuerda en esa computadora.
  - Apagado: el menú se abre encima de la pantalla con ☰ y se cierra solo al elegir un módulo o al tocar afuera.
- **Celular**: el menú se abre con ☰ y **se cierra siempre solo** al elegir un módulo, para aprovechar la pantalla.
  También se cierra con «Cerrar menú» o tocando la parte oscura. El interruptor no aparece en el celular.

### Guía de 21 pasos
Cada paso tiene una explicación con palabras simples y una lista **«Cómo hacerlo»**. La guía marca con borde dorado
lo que explica y **abre el menú sola** cuando habla de él (y lo vuelve a cerrar después).
Pasos: bienvenida · botón ☰ Menú · mantener el menú abierto · las partes del menú · elegir el patrimonio · letra grande ·
Panel de control · ¿Qué hago ahora? · flujo de activos y riesgos · el diagnóstico y cómo agregar un dato (Nuevo, casilleros, asterisco, Guardar) ·
la estrategia · la arquitectura legal · el plan financiero · la gobernanza · Editar / Dar de baja / Borrar · el buscador ·
los avisos (campana) · la moneda · informes · guardado automático y «Cerrar sesión» · ¡Listo!
El recuadro tiene letra grande, botones de 48 px, ✕ para cerrar, barra de avance, y en el celular ocupa el ancho y se desplaza si el texto es largo.

Pruebas: `python3 test/e2e_menu.py` 24/24 (computadora y celular, y la guía completa en el celular),
`e2e_guia_ejemplo.py` 24/24, `desborde_celular.py` sin desbordes, `npm test` 20/20.
