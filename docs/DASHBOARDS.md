# Pestaña «Dashboard» en cada módulo (23/12/2026)

Los cinco módulos tienen una primera pestaña, «Dashboard», con cuatro cifras y cuatro gráficos propios.
Todo se calcula con los datos ya cargados: no hay campos nuevos ni cambios en la base de datos.

| Módulo | Gráfico | Tipo | Pregunta que responde |
|---|---|---|---|
| El diagnóstico | Bienes por tipo | Barras | ¿En qué está su patrimonio? |
| | Bienes por rango de valor | Histograma | ¿Tiene muchos bienes chicos o pocos grandes? |
| | Caja mensual | Columnas en cascada | ¿Cuánto entra, cuánto sale y cuánto queda por mes? |
| | Riesgos por probabilidad, impacto y monto | Burbujas | ¿Qué riesgos atender primero? |
| La estrategia | Avance de cada meta | Barras | ¿Cuánto falta para cada meta? |
| | Distribución actual y meta del perfil | Columnas | ¿Su dinero está repartido como quiere? |
| | Cambio de valor, renta y tamaño de cada bien | Burbujas | ¿Qué bienes rinden más? |
| | Metas por plazo y estado | Columnas apiladas | ¿Para cuándo son sus metas? |
| La arquitectura legal | Valor por titular | Barras | ¿A nombre de quién están los bienes? |
| | Porcentaje por heredero | Columnas | ¿Cómo se reparte la herencia? |
| | Costo y beneficio a 5 años | Barras dobles | ¿Vale la pena cada cambio legal? |
| | Vencimiento, prima y capital de los seguros | Burbujas | ¿Qué seguros vencen antes y cuánto cubren? |
| El plan financiero | Vencimiento, tasa y saldo | Burbujas | ¿Qué deuda conviene atender primero? |
| | Saldo por acreedor | Barras | ¿A quién le debe más? |
| | Deudas por rango de interés | Histograma | ¿Sus deudas son caras o baratas? |
| | Dinero disponible y pagos por año | Columnas | ¿Alcanza el dinero para pagar las deudas cada año? |
| La gobernanza | Hoja de ruta por fecha y estado | Columnas apiladas | ¿Qué hay que hacer y cuándo? |
| | Tareas por responsable | Barras apiladas | ¿Quién tiene tareas pendientes? |
| | Gastos por tipo | Barras | ¿En qué se va el dinero cada mes? |
| | Patrimonio neto por mes | Columnas | ¿Su patrimonio crece mes a mes? |

- Cada tarjeta trae una frase con la conclusión, el detalle al tocar, «Ver los números» y un botón a la pestaña de origen.
- Si faltan datos, la tarjeta dice qué cargar y dónde.
- En «¿Qué bienes rinden más?» solo aparecen los bienes con precio y año de compra. Si no tienen renta cargada, se dibujan en 0 y se avisa.
- Código: `public/index.html`, bloque «Pestaña «Dashboard» de cada módulo» (objeto `DASH`). Sin librerías externas.
- La guía de la app tiene un paso nuevo (24 en total). La caché pasó a `ipatrimonio-v27`.
- Prueba: `python3 test/e2e_dashboards.py` (31/31), a 1300, 1024, 768, 390 y 320 px.
