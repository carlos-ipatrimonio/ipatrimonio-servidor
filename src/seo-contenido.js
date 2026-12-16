'use strict';
// Contenido de las páginas públicas de iPatrimonio (SEO, AEO y GEO).
// Una sola fuente: de aquí salen las páginas HTML, sus versiones .md, llms.txt, llms-full.txt,
// el sitemap y los datos estructurados (JSON-LD). Para cambiar un texto, cámbielo solo aquí.
// Regla de estilo: cada página y cada pregunta empiezan con una respuesta corta y directa
// (40 a 60 palabras), que es lo que leen los buscadores y los asistentes de IA.

const ACTUALIZADO = '2026-12-16';

const PAGINAS = [
  {
    slug: 'que-es-ipatrimonio',
    menu: 'Qué es',
    title: 'iPatrimonio: app para ordenar y proteger su patrimonio',
    description: 'iPatrimonio es una aplicación web para ordenar, proteger y planificar el patrimonio de familias y empresas en Paraguay, en cinco etapas.',
    h1: '¿Qué es iPatrimonio?',
    respuesta: 'iPatrimonio es una aplicación web para ordenar, proteger y planificar el patrimonio de familias y empresas, pensada para la legislación de Paraguay. Reúne en un solo lugar bienes, deudas, flujo de efectivo, riesgos, estructura legal y sucesión, y guía el trabajo en cinco etapas: diagnóstico, estrategia, arquitectura legal, plan financiero y gobernanza.',
    secciones: [
      { h: '¿Para quién es iPatrimonio?', p: ['Para empresarios, familias con bienes y los asesores que los acompañan (contadores, abogados y escribanos). Sirve en dos situaciones: la reestructuración de una empresa, por deudas o por expansión, y la protección familiar o personal, para cuidar los bienes o preparar la herencia.'] },
      { h: '¿Qué incluye?', li: [
        'Panel de control con patrimonio neto, activos, pasivos, dinero disponible y su evolución mes a mes.',
        'Flujo de activos y riesgos: cuánto deja cada bien por mes y qué riesgos tiene.',
        'El diagnóstico: bienes con datos del título (finca, cuenta corriente catastral, Registro Público), deudas, flujo de caja y mapa de riesgos.',
        'La estrategia: objetivos, metas con plazo, qué bienes conservar o vender y figuras jurídicas.',
        'La arquitectura legal: titularidad, multiempresa, vehículos jurídicos, impacto tributario, sucesión y seguridad jurídica (sociedades, fideicomiso, seguros, acciones, hipotecas y herederos forzosos).',
        'El plan financiero: proyecciones, negociación con acreedores y simulador de reperfilamiento de deudas.',
        'La gobernanza: hoja de ruta, responsables, reglas y un expediente con todo el caso.',
        'Informes para imprimir o exportar a PDF y Excel, en 34 monedas.'] },
      { h: '¿Es fácil de usar?', p: ['Sí. Viene con letra grande, botones grandes y palabras simples. Tiene una guía paso a paso que muestra cómo funciona, una tarjeta «¿Qué hago ahora?» y un modo de ejemplo con datos ficticios para practicar sin tocar los datos reales.'] },
      { h: '¿Cómo cuida los datos?', p: ['Los datos se guardan en un servidor con base de datos MySQL, no en el navegador. Se ingresa con Google o con correo y contraseña; las contraseñas se guardan cifradas. Cada cuenta tiene su propio espacio y hay roles (Administrador, Analista, Lector y Auditor) con permisos distintos. Cada cambio queda en un historial.'] },
      { h: '¿Reemplaza a un abogado o a un contador?', p: ['No. iPatrimonio ordena la información y muestra cálculos orientativos para conversar mejor con sus asesores. Las decisiones legales, tributarias y financieras deben confirmarse con un profesional.'] }
    ]
  },
  {
    slug: 'como-funciona',
    menu: 'Cómo funciona',
    title: 'Cómo funciona iPatrimonio: las 5 etapas del plan patrimonial',
    description: 'Paso a paso: diagnóstico, estrategia, arquitectura legal, plan financiero y gobernanza. Cómo ordenar su patrimonio con iPatrimonio.',
    h1: '¿Cómo funciona iPatrimonio?',
    respuesta: 'iPatrimonio funciona en cinco etapas, en orden: primero se anota la situación actual (diagnóstico), luego se define qué se quiere lograr (estrategia), se diseña quién será dueño de qué (arquitectura legal), se comprueba que los números cierran (plan financiero) y se fija quién hace cada cosa y cuándo (gobernanza).',
    pasos: [
      { n: 'El diagnóstico', t: 'Anote lo que tiene, lo que debe, el dinero que entra y sale cada mes y los riesgos. Es una fotografía exacta de hoy, con los datos de los títulos de cada inmueble.' },
      { n: 'La estrategia', t: 'Elija el objetivo principal (por ejemplo, proteger los bienes o preparar la sucesión), fije metas con plazo y decida qué bienes conservar o vender.' },
      { n: 'La arquitectura legal', t: 'Diseñe la titularidad: sociedades, fideicomiso, holding, seguros, acciones, hipotecas y herederos forzosos, y estime el costo tributario de cada cambio.' },
      { n: 'El plan financiero', t: 'Compruebe que el plan es realista: proyecciones a varios años, flujo de cada activo y propuestas a cada acreedor.' },
      { n: 'La gobernanza', t: 'Fije la hoja de ruta con fechas y responsables, las reglas de la familia o del directorio, y guarde todo en el expediente del caso.' }
    ],
    secciones: [
      { h: '¿Hay que seguir las etapas en orden?', p: ['Se puede elegir. En el modo encadenado cada etapa se habilita al cerrar la anterior; en el modo independiente todas quedan abiertas.'] },
      { h: '¿Se pueden corregir los datos?', p: ['Sí. En todos los módulos hay altas, bajas y modificaciones: «Editar» corrige, «Dar de baja» saca un dato de los cálculos sin borrarlo (se puede reactivar) y «Borrar» lo elimina para siempre, después de pedir confirmación.'] },
      { h: '¿Se puede probar antes de cargar datos propios?', p: ['Sí. El modo de ejemplo carga dos casos ficticios, una familia y un grupo empresarial, con datos en todos los módulos. Lo que se cambie en el ejemplo no se guarda ni toca los datos reales.'] }
    ]
  },
  {
    slug: 'preguntas-frecuentes',
    menu: 'Preguntas frecuentes',
    title: 'Preguntas frecuentes sobre iPatrimonio y el patrimonio',
    description: 'Respuestas cortas: qué es la estructuración patrimonial, cómo se calcula el patrimonio neto y el flujo de efectivo, fideicomiso, herederos forzosos y más.',
    h1: 'Preguntas frecuentes',
    respuesta: 'Aquí están las preguntas más comunes sobre iPatrimonio y sobre cómo ordenar un patrimonio, cada una con una respuesta corta. Las respuestas son orientativas y no reemplazan el consejo de un abogado, un escribano o un contador.',
    faq: [
      ['¿Qué es la estructuración patrimonial?', 'Es ordenar quién es dueño de cada bien, qué deudas y riesgos tiene, y cómo se va a administrar y heredar, para proteger el patrimonio y que pase a la siguiente generación con el menor costo y conflicto posible.'],
      ['¿Qué es el patrimonio neto?', 'Es lo que una persona o empresa tiene menos lo que debe: el total de los activos (bienes, cuentas, inversiones, participaciones) menos el total de los pasivos (préstamos, hipotecas, tarjetas y otras deudas).'],
      ['¿Qué es el patrimonio líquido?', 'Es la parte del patrimonio que se puede usar enseguida: efectivo, cuentas bancarias e inversiones fáciles de vender. En iPatrimonio se muestra como «dinero disponible».'],
      ['¿Cómo se calcula el flujo de efectivo mensual?', 'Flujo de efectivo mensual = ingresos del mes − gastos del mes − cuotas de deudas − primas de seguros (las anuales divididas por 12). Si da positivo, sobra dinero cada mes; si da negativo, falta.'],
      ['¿Qué es el flujo de activos?', 'Es cuánto dinero deja cada bien por mes: lo que produce (alquiler, dividendos, intereses) menos lo que cuesta (mantenimiento, impuestos, seguros). Sirve para ver qué bienes rinden y cuáles cuestan más de lo que dejan.'],
      ['¿Qué es un fideicomiso patrimonial?', 'Es un contrato por el cual una persona (fiduciante) entrega bienes a un fiduciario para que los administre con una finalidad, en beneficio de quien se designe (beneficiario). Se usa para proteger bienes o para ordenar una sucesión. Debe diseñarse con un profesional.'],
      ['¿Qué son los herederos forzosos?', 'Son las personas a quienes la ley reserva una parte de la herencia que no se puede asignar libremente; en general, descendientes, ascendientes y cónyuge. Los porcentajes exactos deben confirmarse con un abogado.'],
      ['¿Qué es la plusvalía de una propiedad?', 'Es cuánto subió de valor una propiedad desde que se compró. iPatrimonio la calcula por año a partir del valor de compra, el año de compra y el valor actual.'],
      ['¿iPatrimonio sirve para empresas o solo para familias?', 'Para las dos. Tiene un enfoque empresarial (liquidez, deudas con acreedores, escisión, nuevos socios) y uno familiar (protección de bienes, carga tributaria, sucesión), y se pueden combinar.'],
      ['¿Dónde se guardan mis datos?', 'En un servidor con base de datos MySQL. Cada cuenta tiene su propio espacio, las contraseñas se guardan cifradas y cada cambio queda en un historial. Los datos no dependen del navegador ni del equipo.'],
      ['¿Puedo probar la app sin cargar mis datos?', 'Sí. El modo de ejemplo muestra dos casos ficticios con datos en todos los módulos. Lo que se cambie ahí no se guarda y no toca los datos reales.'],
      ['¿Funciona en el celular?', 'Sí. Se adapta a celular, tablet y computadora, y se puede instalar como aplicación en el celular cuando el sitio se publica con HTTPS.'],
      ['¿Es fácil de usar para personas mayores?', 'Sí. Tiene letra grande, botones grandes, palabras simples, una guía paso a paso y una tarjeta «¿Qué hago ahora?» que indica el siguiente paso.'],
      ['¿iPatrimonio reemplaza a un abogado o a un contador?', 'No. Ordena la información y muestra cálculos orientativos. Las decisiones legales, tributarias y financieras deben confirmarse con un profesional.']
    ]
  },
  {
    slug: 'glosario',
    menu: 'Glosario',
    title: 'Glosario del patrimonio: palabras explicadas en simple',
    description: 'Qué significan activo, pasivo, patrimonio neto, flujo de efectivo, fideicomiso, holding, heredero forzoso, plusvalía, prima y otras palabras.',
    h1: 'Glosario: palabras del patrimonio explicadas en simple',
    respuesta: 'Este glosario explica con palabras simples los términos que usa iPatrimonio y que aparecen al ordenar un patrimonio: activo, pasivo, patrimonio neto, flujo de efectivo, riesgo, fideicomiso, holding, heredero forzoso, plusvalía, prima y otros.',
    terminos: [
      ['Activo', 'Algo que se tiene y vale dinero: una casa, un terreno, un auto, una cuenta bancaria, una inversión o una participación en una empresa.'],
      ['Pasivo', 'Dinero que se debe pagar: préstamos, hipotecas, tarjetas de crédito, leasing y otras obligaciones.'],
      ['Patrimonio neto', 'Lo que se tiene menos lo que se debe. Es lo que realmente le pertenece a la persona o a la empresa.'],
      ['Patrimonio líquido', 'Dinero que se puede usar enseguida: efectivo, cuentas e inversiones fáciles de vender.'],
      ['Flujo de efectivo', 'El dinero que entra menos el que sale en un período, normalmente un mes.'],
      ['Flujo de activos', 'Cuánto deja cada bien por mes: lo que produce menos lo que cuesta.'],
      ['Rentabilidad', 'Lo que rinde un bien en un año dividido por su valor, expresado en porcentaje.'],
      ['Plusvalía', 'Cuánto subió de valor una propiedad desde que se compró.'],
      ['Riesgo', 'Algo malo que podría pasar y costar dinero: un juicio, una garantía firmada por otra persona, una deuda que vence pronto.'],
      ['Endeudamiento', 'Qué parte de los activos está financiada con deudas: pasivos divididos por activos.'],
      ['Fideicomiso', 'Contrato por el que se entregan bienes a un fiduciario para que los administre con una finalidad, en beneficio de quien se designe.'],
      ['Holding', 'Sociedad que reúne las participaciones en otras empresas, y a veces los bienes de la familia, para administrarlos desde un solo lugar.'],
      ['Heredero forzoso', 'Persona a quien la ley reserva una parte de la herencia; en general, descendientes, ascendientes y cónyuge.'],
      ['Hipoteca', 'Garantía sobre un inmueble: si la deuda no se paga, el acreedor puede cobrarse con ese bien.'],
      ['Usufructo', 'Derecho a usar un bien y quedarse con lo que produce, aunque la propiedad sea de otra persona.'],
      ['Prima', 'Lo que se paga por un seguro, por mes o por año.'],
      ['Capital asegurado', 'El monto máximo que paga un seguro si ocurre lo que cubre.'],
      ['Finca', 'Número con el que un inmueble está inscripto en el Registro Público.'],
      ['Cuenta corriente catastral', 'Número que identifica al inmueble en el catastro para el pago de impuestos inmobiliarios.'],
      ['RUC', 'Registro Único de Contribuyentes de Paraguay; termina en un dígito verificador.'],
      ['Dar de baja', 'En iPatrimonio, sacar un dato de los cálculos sin borrarlo. Se puede volver a activar.']
    ]
  }
];

module.exports = { ACTUALIZADO, PAGINAS };
