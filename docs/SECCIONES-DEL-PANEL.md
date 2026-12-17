# Panel de control: «Su patrimonio, por secciones» (17/12/2026)

En el Panel de control, debajo de «¿Qué hago ahora?», hay cinco tarjetas. Cada una muestra el total, cuántos datos hay,
un botón «Agregar…», las primeras 5 filas (con «Ver todos» para el resto) y en cada fila «Editar», «Dar de baja» y «Borrar».
Los textos largos bajan de línea; en el celular cada fila se apila (nombre, datos, monto, botones). Probado sin desbordes a 1300, 1024, 390, 360 y 320 px.

| Tarjeta | De dónde salen los datos | Qué muestra |
|---|---|---|
| **Regalías** (nuevo) | Dato nuevo `reg` del patrimonio | Concepto, tipo, quién paga, quién cobra, % sobre ventas, fin del contrato, monto por período y su equivalente por mes |
| **Propiedades** | Activos de categoría «Bienes inmuebles» | Titular y %, finca, distrito, superficie, plusvalía y renta por año, valor |
| **Acciones y participaciones** | Acciones de Seguridad jurídica + activos «Empresas y participaciones» | Titular, cantidad de acciones, beneficiario si falta el titular, valor |
| **Herederos y beneficiarios** | Herederos de la sucesión + beneficiarios de seguros, acciones, figuras jurídicas, obligaciones y regalías | Porcentaje con barra, heredero forzoso, aviso si no suma 100 % |
| **Criptomonedas** (nuevo) | Activos de la categoría nueva «Criptomonedas» | Símbolo, cantidad, dónde está guardada, titular, quién sabe cómo acceder, valor |

## Regalías
- Formulario: qué regalía es, tipo (marca/franquicia/licencia, derechos de autor, patente, recursos naturales, otra),
  quién paga, quién cobra, monto fijo o % sobre ventas, monto, cada cuánto se cobra (mes, 3 meses, 6 meses, año),
  moneda, bien del que sale (opcional), inicio y fin del contrato, notas.
- Suman al **flujo de efectivo mensual** (el monto se pasa a mensual) y, si están vinculadas a un bien, al **flujo de ese activo**.
- La campana avisa cuando el contrato vence en 60 días o menos.
- Altas, bajas y modificaciones también en El diagnóstico y El plan financiero («Altas, bajas y modificaciones»).

## Criptomonedas
- Categoría nueva de activo: cuenta en el **total de activos, el patrimonio neto y el patrimonio líquido**.
- Datos propios: símbolo, cantidad, precio de una unidad (botón para calcular el valor total), dónde está guardada
  (exchange, billetera fría, billetera en el celular o la computadora), nombre del exchange o billetera, y **quién sabe cómo acceder si el titular falta**.
- El formulario avisa: **nunca escribir contraseñas, claves privadas ni palabras de recuperación**.
- La tarjeta y la campana avisan si falta el plan de acceso.

## Otros cambios
- La guía tiene un paso nuevo «Su patrimonio, por secciones» (ahora son 22 pasos).
- Los datos de ejemplo incluyen 3 regalías y 3 criptomonedas en la familia Benítez Ortega, y 1 de cada una en el grupo Agro Guaraní.
- Prueba nueva: `python3 test/e2e_secciones.py` (32/32): carga datos muy largos en cada tarjeta, verifica que se guarden en la base,
  edición, baja y reactivación, avisos, y que nada se desborde en 5 anchos de pantalla.
