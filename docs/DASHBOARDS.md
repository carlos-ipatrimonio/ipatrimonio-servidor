# Pestaña «Dashboard» en cada módulo (23/12/2026)

Los cinco módulos tienen una primera pestaña, «Dashboard», con un tablero de control y cuatro gráficos propios.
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
- La guía de la app tiene un paso nuevo (24 en total). La caché pasó a `ipatrimonio-v29`.
- Prueba: `python3 test/e2e_dashboards.py` (33/33), a 1300, 1024, 768, 390 y 320 px.

## Tablero de control (velocímetros con semáforo)

Arriba de los gráficos. Cada reloj muestra el valor, una aguja y un estado escrito: Bien, Atención, Revisar o Sin datos. Al tocarlo se abre la pestaña de esos datos.

| Módulo | Reloj | Verde | Amarillo | Rojo |
|---|---|---|---|---|
| El diagnóstico | Endeudamiento (deuda sobre bienes) | menos de 35 % | 35 a 60 % | 60 % o más |
| | Cobertura (disponible sobre deudas a 12 meses) | 1,5 veces o más | 1 a 1,5 | menos de 1 |
| | Lo que queda (del ingreso mensual) | 10 % o más | 0 a 10 % | negativo |
| | Concentración (bien más grande) | menos de 35 % | 35 a 50 % | 50 % o más |
| La estrategia | Avance promedio de las metas | 90 % o más | 50 a 90 % | menos de 50 % |
| | Fondo de emergencia | la meta de meses o más | desde la mitad | menos de la mitad |
| | Desvío del perfil de riesgo | menos de 5 puntos | 5 a 10 | 10 o más |
| La arquitectura legal | Herencia asignada | 100 % | 50 a 99 % | menos de 50 % o más de 100 % |
| | Inmuebles con finca y cuenta catastral | todos | la mitad o más | menos de la mitad |
| | Seguros vigentes | todos | la mitad o más | menos de la mitad |
| El plan financiero | Peso de las cuotas (sobre ingresos) | menos de 30 % | 30 a 40 % | 40 % o más |
| | Alcanza el año próximo (disponible sobre pagos) | 1,5 veces o más | 1 a 1,5 | menos de 1 |
| | Vence en 12 meses (de la deuda) | menos de 25 % | 25 a 50 % | 50 % o más |
| | Deuda con propuesta | 90 % o más | 50 a 90 % | menos de 50 % |
| La gobernanza | Tareas con responsable | todas | la mitad o más | menos de la mitad |
| | Tareas al día | todas | 80 a 99 % | menos de 80 % |
| | Gasto sobre ingreso | menos de 80 % | 80 a 100 % | 100 % o más |
| Estrategia, legal y gobernanza | Pasos listos de la etapa | 90 % o más | 50 a 90 % | menos de 50 % |

Endeudamiento, cobertura y concentración usan los límites que ya tenía el Panel de control. Los demás son valores de referencia generales
y conviene revisarlos con el asesor. Se cambian en `public/index.html`, objeto `TABL`, en `c:[corte1, corte2]`.
