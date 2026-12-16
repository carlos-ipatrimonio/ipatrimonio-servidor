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
