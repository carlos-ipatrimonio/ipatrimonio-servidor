# Seguridad jurídica, indicadores de gobernanza y altas, bajas y modificaciones

Cambios del 15 de diciembre de 2026 (solo en `public/index.html` y `public/sw.js`; no cambia la base de datos:
todo se guarda dentro del documento JSON de cada patrimonio, en la tabla `patrimonios`).

## 1. Seguridad jurídica (La arquitectura legal → pestaña «Seguridad jurídica», ruta `#seguridad`)
1. **Modelo de persona jurídica** (`pj`): categoría (sociedad anónima del negocio, sociedad anónima
   independiente del negocio, fideicomiso patrimonial, otras sociedades), nombre, RUC con control del dígito
   verificador, fecha de constitución, capital, moneda, socios/fiduciario/beneficiarios, objeto y estado.
2. **Arquitectura jurídica del patrimonio** (`seg`):
   - Seguro convencional, médico, de vida y de vida inmobiliaria: fecha de inicio y de vencimiento, capital
     asegurado, prima y su periodicidad, quién cobra y beneficiarios en ausencia del titular.
   - Acciones: sociedad emisora, cantidad, monto, titular y beneficiario.
   - Aviso en la campana cuando una póliza vence en 60 días o menos.
3. **Obligaciones sobre el patrimonio** (`obl`): figura jurídica (hipoteca, transferencia programada, prenda,
   usufructo, otra), bien afectado, nombre de la persona, beneficiario en caso de fallecimiento, a favor de,
   fecha, monto y destino del patrimonio.
4. **Herederos forzosos**: cada beneficiario tiene el campo «Heredero forzoso» (por defecto Sí para cónyuge,
   hijos, nietos y padres; se puede cambiar).

## 2. Gobernanza → pestaña «Flujo, plusvalía, rentabilidad y gastos» (ruta `#indicadores`)
1. Flujo de efectivo mensual = ingresos − gastos − cuotas de deuda − primas de seguros (anuales ÷ 12).
2. Plusvalía de propiedades: anual (%), anual en moneda y acumulada, por inmueble.
3. Rentabilidad: renta neta anual ÷ valor actual, y rendimiento total (rentabilidad + plusvalía).
4. Gastos: lista de gastos mensuales (los mismos del flujo de caja del diagnóstico) más cuotas y primas calculadas.

## 3. Altas, bajas y modificaciones en todos los módulos
- Cada fila tiene **Editar** (lápiz), **Dar de baja** (archivo, reversible, con fecha y motivo) y **Eliminar** (papelera, definitivo).
- Cada módulo tiene la tarjeta «Altas, bajas y modificaciones» con vigentes, de baja, botón de alta por tipo,
  y la lista de bajas con **Reactivar** y **Eliminar definitivamente**.
- Lo dado de baja se guarda en `bajas` del patrimonio y deja de contar en cálculos e informes.
- «Altas y bajas» muestra todas las bajas de los módulos juntas; todo queda en la bitácora e historial.
- Los roles Lector y Auditor no pueden dar de baja, reactivar ni eliminar.

| Módulo | Elementos con altas, bajas y modificaciones |
|---|---|
| El diagnóstico | Activos, pasivos, movimientos de caja, riesgos |
| La estrategia | Metas, figuras jurídicas |
| La arquitectura legal | Modelos de persona jurídica, seguros y acciones, obligaciones, beneficiarios y herederos, operaciones con costo fiscal |
| El plan financiero | Pasivos |
| La gobernanza | Hitos, roles y reglas, movimientos de caja (gastos) |

## 4. Carga, edición y borrado completos (15/12/2026, segunda parte)
- **Fincas, catastro y RUC**: además de editar, «Borrar título» quita los datos del título (el inmueble se conserva); también dar de baja y eliminar el inmueble.
- **Mapa de titularidad**: nueva tabla «Relaciones de titularidad» con editar (titular, entidad y porcentaje) y eliminar.
- **Acreedores y negociación**: botón «Nuevo pasivo»; en cada deuda, cargar o editar la propuesta, «Borrar propuesta», «Editar deuda», dar de baja y eliminar.

## 5. Textos y metas parametrizables (15/12/2026, tercera parte)
- «Alta de patrimonio» pasa a decir **«Nuevo patrimonio»**.
- En toda la app, «hito» pasa a decir **«flujo de efectivo»** (solo cambia el texto; la Hoja de ruta funciona igual).
- **Objetivos propios** (La estrategia → Objetivo y metas): crear, editar, dar de baja y borrar objetivos además de los de la lista;
  se pueden elegir como objetivo principal (opción «+ Escribir otro objetivo…»). Se guardan en `cobj` del patrimonio.
- **Indicadores de cada meta**: patrimonio neto, patrimonio líquido, flujo de efectivo mensual, gastos mensuales, deuda total,
  endeudamiento, cobertura, rentabilidad, plusvalía, beneficiarios, avance manual o **indicador propio**
  (nombre, unidad, si debe ser mayor o menor, valor objetivo y valor actual).
- **Plazos por horizonte** (La estrategia → Metas por horizonte): cada usuario define hasta cuántos años es corto y mediano plazo.

## 6. Pestaña «Altas, bajas y modificaciones» en cada módulo (15/12/2026, cuarta parte)
Cada uno de los cinco módulos tiene ahora una pestaña propia «Altas, bajas y modificaciones» (la última de la fila de pestañas)
con todos sus elementos en un solo lugar: botones «Nuevo» para cada tipo, la lista completa con editar, dar de baja y eliminar,
y los elementos dados de baja con «Reactivar». La tarjeta del pie de cada módulo lleva a esa pestaña («Ver todos los elementos»).
En La arquitectura legal se sumaron las entidades del grupo (multiempresa).

## 7. Seguridad jurídica como módulo propio (15/12/2026, quinta parte)
Seguridad jurídica deja de ser una pestaña de La arquitectura legal y pasa a ser un **módulo propio** en el menú
(debajo de La gobernanza, ruta `#seguridad`). Pestañas: Resumen, Modelo de persona jurídica, Arquitectura jurídica del
patrimonio, Obligaciones y herederos forzosos, y Altas, bajas y modificaciones. No forma parte de la cadena de cinco
etapas, así que nunca queda bloqueado. Tiene su propia sección en el expediente de La gobernanza y su fila en la tabla de
permisos por rol. Los datos ya cargados no cambian de lugar: siguen en el mismo patrimonio.

## 8. Objetivo escrito al crear el patrimonio y más monedas (15/12/2026, sexta parte)
- El formulario se llama «Nuevo patrimonio». En «Objetivo principal» la primera opción es **«✎ Escribir mi propio objetivo»**
  (viene elegida al crear): la persona lo escribe con sus palabras. Es opcional; también puede elegir uno de la lista.
  El objetivo escrito se guarda como objetivo propio (`cobj`) y queda como principal; se edita desde el mismo formulario
  o desde La estrategia.
- Monedas: de 12 a 34. Nuevas: CHF, CAD, AUD, JPY, CNY, KRW, INR, DOP, CRC, GTQ, HNL, NIO, CUP, VES, AED, ILS, ZAR, RUB, TRY,
  SEK, NOK, DKK. Países nuevos con su moneda: Canadá, Costa Rica, Cuba, Ecuador, El Salvador, Guatemala, Honduras, Nicaragua,
  Panamá, República Dominicana, Venezuela, Francia, Italia, Portugal, Países Bajos, Suiza, Suecia, Noruega, Dinamarca, Turquía,
  Rusia, Israel, Emiratos Árabes Unidos, Japón, China, Corea del Sur, India, Australia y Sudáfrica.
- Los tipos de cambio de las monedas nuevas son de ejemplo (guaraníes por unidad) y se corrigen desde el ícono de moneda.

## 9. Seguridad jurídica vuelve a ser una pestaña de La arquitectura legal (16/12/2026)
Reemplaza el punto 7. Seguridad jurídica ya no es un módulo del menú: es la pestaña **«Seguridad jurídica»** de
La arquitectura legal (entre «Sucesión y beneficiarios» y «Altas, bajas y modificaciones»). Dentro tiene sus propias
pestañas: Resumen, 1. Modelo de persona jurídica, 2. Arquitectura jurídica del patrimonio y 3. Obligaciones y herederos forzosos.
- Modelos de persona jurídica, seguros y acciones, y obligaciones se dan de alta, baja y modificación desde la pestaña
  y también desde «Altas, bajas y modificaciones» de La arquitectura legal.
- Sigue las reglas de la etapa 3: en modo encadenado se habilita al cerrar La estrategia.
- En el expediente de La gobernanza sus datos aparecen dentro de La arquitectura legal («Seguridad jurídica · …»).
- La tabla de permisos por rol la incluye en la fila de La arquitectura legal.
- Los enlaces viejos `#seguridad` y los avisos de pólizas por vencer abren esta pestaña.
- Los datos ya cargados no cambian: siguen en el mismo patrimonio (`pj`, `seg`, `obl`). No cambia la base de datos.
- Prueba en navegador: `python3 test/e2e_seguridad_tab.py` (21/21 correctas). `npm test`: 17/17.
