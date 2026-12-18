# Carga de activos: lo que produce el bien y su flujo de efectivo (18/12/2026)

En el formulario de cada activo hay una casilla **«Agregar lo que produce este bien» (opcional)**. Viene desmarcada al crear un bien;
al marcarla aparecen 6 cuadros. Se completan solo los que correspondan. Los montos van en la moneda del bien.

| Cuadro | Qué se carga |
|---|---|
| **Renta** | Monto que cobra por alquilarlo o arrendarlo y cada cuánto (mes, 3 meses, 6 meses, año) |
| **Intereses** | Monto, cada cuánto y la tasa anual (opcional) |
| **Dividendos** | Monto y cada cuánto (viene «por año») |
| **Plusvalía** | Valor y año de compra; la app calcula la plusvalía por año y la total mientras escribe |
| **Flujo de efectivo** | Dinero que entra y sale por ese bien cada mes: ¿entra o sale?, concepto, categoría y monto por mes. Cada fila es un **movimiento de caja vinculado al bien**: aparece también en El diagnóstico → Flujo de caja y en el Flujo de activos |
| **Otros** | Cualquier otro dato, en 3 pasos: **1. tipo de dato** (dinero que entra, monto de dinero, porcentaje, cantidad o número, texto, fecha), **2. nombre**, **3. cantidad**. El casillero cambia según el tipo (por ejemplo, calendario para «Fecha»). Se pueden agregar varios y quitarlos |

Abajo se ve el resumen: **lo que produce por mes** (y cuánto rinde por año sobre el valor) y el **flujo de efectivo** (entra, sale, le queda).

## Cómo se guarda y se usa
- `a.prod` guarda renta, intereses, dividendos y otros por separado. `a.renta` pasa a ser **el total por mes** (renta + intereses + dividendos + otros ingresos),
  así la rentabilidad, el Flujo de activos, el Panel y La gobernanza siguen calculando igual.
- Los bienes cargados antes no pierden nada: su «renta neta mensual» aparece en el cuadro Renta.
- La lista de activos muestra un resumen debajo del nombre (por ejemplo «Renta Gs. 12.000.000 por mes · Plusvalía 6,6 % por año · Departamentos: 8»).
- Al editar, los movimientos vinculados aparecen en el cuadro; si cambia un monto se actualiza, si lo quita se borra del flujo de caja.
- Si se desmarca la casilla, renta, intereses, dividendos, otros y plusvalía no se guardan. **Los movimientos de caja ya cargados no se borran.**
- Si el alquiler se anota en Flujo de efectivo, no hace falta repetirlo en Renta: el Flujo de activos usa primero los movimientos.

_Orden de los cuadros (cambiado el 18/12/2026): 1 Renta, 2 Intereses, 3 Dividendos, 4 Plusvalía, 5 Flujo de efectivo, 6 Otros._

## Pruebas
`python3 test/e2e_produce.py` 30/30: es opcional, los 6 cuadros, «Otros» con tipo → nombre → cantidad, cambio de casillero según el tipo,
flujo de efectivo (categorías de ingreso o gasto, totales, se guarda como movimientos vinculados y aparece en Flujo de caja),
validaciones, edición y desmarcado, bienes anteriores y celular sin desbordes. Todas las demás pruebas siguen pasando.
