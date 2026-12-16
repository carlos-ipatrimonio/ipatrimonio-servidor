# Modo fácil y Flujo de activos y riesgos (16/12/2026)

Cambios solo en `public/index.html` y `public/sw.js`. No cambia la base de datos: todo se guarda dentro del
documento JSON de cada patrimonio (tabla `patrimonios`).

## 1. Modo fácil (para personas mayores o que no conocen mucho de tecnología)
Viene **activado** para todos. Se apaga o prende con el botón **«Aa Letra grande»** de la barra de arriba;
la elección se recuerda (en el navegador y en las preferencias del servidor).
- Letra base de 17 px, títulos sin mayúsculas forzadas, más contraste en los textos grises.
- Botones de al menos 44 px de alto (fáciles de tocar en el celular) y campos de formulario grandes.
- Los íconos de cada fila muestran su nombre: **Editar**, **Dar de baja**, **Borrar**.
- Los avisos duran más en pantalla (4,5 s).
- Panel de control:
  - Tarjeta **«¿Qué hago ahora?»** con 5 pasos en palabras simples (anote lo que tiene, lo que debe, el dinero
    que entra y sale, los riesgos, y mire el resultado). Marca los pasos hechos y resalta el siguiente con un botón.
  - **«¿Qué quiere decir cada palabra?»**: glosario desplegable (activo, pasivo, patrimonio neto, flujo de efectivo, riesgo, dar de baja, prima, plusvalía…).
  - Las cifras principales se explican: «lo que tiene», «lo que debe», «lo que tiene menos lo que debe», «dinero disponible».
- Con el modo fácil apagado la app se ve como antes (vista compacta).

## 2. Flujo de activos y riesgos
**Dónde:** tarjeta en el **Panel de control** y pestaña nueva en **El plan financiero** (ruta `#flujoactivos`).
- **Flujo de cada activo**: por bien, cuánto entra por mes, cuánto sale, cuánto le queda, cuánto rinde por año
  (lo que le queda en un año ÷ valor del bien) y sus riesgos abiertos con su gravedad.
  - «Entra por mes» suma los ingresos anotados para ese bien; si no hay ninguno, usa la renta cargada en el bien.
  - Los ingresos y gastos que no son de un bien se muestran aparte como «generales».
- **Riesgos**: lista ordenada por gravedad (los detectados solos por la app y los cargados a mano), con el bien afectado y el monto en juego.
- **Indicadores**: flujo de efectivo mensual, lo que dejan los bienes, riesgos abiertos y riesgos graves.
- **¿Qué significa?** (solo en El plan financiero): lectura en frases simples (si le sobra o le falta dinero
  cada mes, qué bienes cuestan más de lo que dejan, si lo disponible alcanza para cubrir los riesgos graves).
- En el panel se muestran los 6 bienes de más valor y los 5 riesgos más graves; «Ver todo el detalle» abre la pestaña.

### Altas, bajas y modificaciones
- Debajo del nombre de cada bien: **Dinero** (agrega un ingreso o gasto ya vinculado a ese bien), **Riesgo**
  (agrega un riesgo de ese bien) y **Editar**.
- Los formularios de movimiento de caja y de riesgo tienen un campo nuevo opcional para elegir el bien
  (`aid` en `flows` y `risks`).
- Cada riesgo se edita, se da de baja o se borra desde su fila. El Plan financiero suma los movimientos de caja y los riesgos a su pestaña «Altas, bajas y modificaciones».

## Pruebas
- `python3 test/e2e_facil_flujo.py`: 29/29 correctas (navegador real, PC y celular, cada alta, modificación, baja y reactivación verificada en la base).
- `python3 test/e2e_seguridad_tab.py`: 21/21. `npm test`: 17/17. Todas con SQLite; con MySQL real todavía no se probó.
