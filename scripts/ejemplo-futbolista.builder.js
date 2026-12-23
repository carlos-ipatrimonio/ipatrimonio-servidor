// Se ejecuta DENTRO de la app (en el navegador) para armar el patrimonio de ejemplo con las mismas funciones de la app.
// Persona y datos 100 % ficticios.  Devuelve el objeto del patrimonio.
(function(){
  function d(n){var x=new Date(TODAY);x.setDate(x.getDate()+n);return iso(x)}
  function ruc(n){return n+'-'+rucDv(n)}
  function tit(f,c,di,su,re,r,fe,es){return {finca:f,cta:c,distrito:di,sup:su,reg:re,run:r,fecha:fe,escr:es,doc:''}}
  var P1='Matías Ferreyra', P2='Valentina Ríos';
  var p=blankPat({name:'Matías Ferreyra, futbolista (ejemplo ficticio)',caso:'Familiar',objetivo:'sucesion',
    proposito:'Ordenar el patrimonio ganado en la carrera deportiva, proteger a la familia y dejar todo preparado para el retiro y la sucesión de los hijos.',pais:'Paraguay',moneda:'PYG'});

  // ---------- El diagnóstico: activos ----------
  var a=[
    A('a1','Casa familiar en Asunción','inmueble','USD',1850000,P1,100,'Paraguay'),
    A('a2','Departamento frente al mar en Punta del Este','inmueble','USD',920000,'Ferreyra Inversiones S.A.',100,'Uruguay'),
    A('a3','Estancia en San Pedro, 1.500 ha','inmueble','USD',4200000,'Ferreyra Inversiones S.A.',100,'Paraguay'),
    A('a4','Hotel boutique en Encarnación','inmueble','USD',2600000,'Hotel del Sur S.A.',60,'Paraguay'),
    A('a5','Penthouse en Miami','inmueble','USD',3100000,P1,100,'Estados Unidos'),
    A('a6','Camioneta blindada','vehiculo','USD',145000,P1,100,'Paraguay'),
    A('a7','Cuenta en dólares','cuenta','USD',780000,P1,100,'Paraguay'),
    A('a8','Fondo de inversión internacional','inversion','USD',2400000,P1,100,'Estados Unidos'),
    A('a9','Escuela de fútbol Ferreyra S.R.L.','empresa','PYG',3800000000,'Ferreyra Inversiones S.A.',80,'Paraguay'),
    A('a10','Bitcoin','cripto','USD',270000,P1,100,'Paraguay')
  ];
  a[0].compra=1200000;a[0].anio=2016;a[0].tit=tit('21.904','15-0877-03','Asunción','1.100 m²','Matrícula A04/9981',ruc('4123456'),'2016-07-14','Escritura N° 221');
  a[0].prod={renta:null,int:null,div:null,otros:[{tipo:'num',nombre:'Dormitorios',valor:5}]};
  a[1].compra=750000;a[1].anio=2018;a[1].tit=tit('—','','Punta del Este','140 m²','Registro de Maldonado 3321','','2018-01-22','Escribanía Ejemplo Uruguay');
  a[1].prod={renta:{m:4500,p:'mensual'},int:null,div:null,otros:[{tipo:'texto',nombre:'Uso',valor:'Alquiler por temporada (diciembre a marzo)'}]};a[1].renta=4500;
  a[2].compra=2900000;a[2].anio=2015;a[2].tit=tit('7.712','33-0021-09','San Pedro','1.500 ha','Matrícula SP2/0456',ruc('80111222'),'2015-11-03','Escritura N° 98');
  a[2].prod={renta:{m:180000,p:'anual'},int:null,div:null,otros:[{tipo:'num',nombre:'Cabezas de ganado',valor:1300},{tipo:'ingreso',nombre:'Venta de soja',valor:120000,p:'semestral'}]};a[2].renta=35000;
  a[3].compra=2800000;a[3].anio=2021;a[3].desvm='Baja del turismo en la zona y obras en la costanera';a[3].tit=tit('15.330','27-0560-11','Encarnación','2.300 m²','Matrícula E09/7781',ruc('80133444'),'2021-04-10','Escritura N° 412');
  a[3].prod={renta:null,int:null,div:{m:96000,p:'anual'},otros:[{tipo:'num',nombre:'Habitaciones',valor:24},{tipo:'pct',nombre:'Ocupación promedio',valor:58}]};a[3].renta=8000;
  a[4].compra=2400000;a[4].anio=2019;a[4].tit=tit('—','','Miami, Florida','310 m²','Miami-Dade County Recorder','','2019-06-30','Escribanía internacional');
  a[4].prod={renta:{m:12000,p:'mensual'},int:null,div:null,otros:[]};a[4].renta=12000;
  a[5].compra=190000;a[5].anio=2022;a[5].desvm='Desgaste por uso y kilometraje';
  a[6].prod={renta:null,int:{m:2600,p:'mensual',tasa:4},div:null,otros:[]};a[6].renta=2600;
  a[7].prod={renta:null,int:null,div:{m:84000,p:'anual'},otros:[{tipo:'texto',nombre:'Perfil del fondo',valor:'Moderado: acciones y bonos de EE. UU.'}]};a[7].renta=7000;
  a[7].cot={ant:118.4,fant:d(-90),act:126.9,fact:d(-1)};
  a[8].compra=1500000000;a[8].anio=2017;a[8].prod={renta:null,int:null,div:{m:420000000,p:'anual'},otros:[{tipo:'num',nombre:'Alumnos',valor:640}]};a[8].renta=35000000;
  a[8].cot={ant:41000,fant:d(-180),act:47500,fact:d(-2)};
  a[9].cri={sym:'BTC',qty:3,precio:90000,cust:CUSTO[1],donde:'Billetera fría en la caja fuerte del banco',acceso:'Valentina Ríos tiene las instrucciones en un sobre cerrado en la escribanía'};
  a[9].cot={ant:98000,fant:d(-30),act:90000,fact:d(-1)};
  p.assets=a;

  // ---------- Pasivos ----------
  p.liabs=[L('l1','Hipoteca del penthouse en Miami','hipoteca','USD',1150000,6.2,d(5200),'Banco Ejemplo Miami','Penthouse en Miami'),
    L('l2','Préstamo para la remodelación del hotel','prestamo','USD',620000,8.5,d(1300),'Banco Ejemplo','Hotel boutique en Encarnación'),
    L('l3','Leasing de la camioneta blindada','obligacion','USD',48000,7.9,d(420),'Leasing Demo','Camioneta blindada'),
    L('l4','Tarjeta de crédito internacional','deuda','USD',18500,24,d(15),'Banco Ejemplo','Sin garantía')];

  // ---------- Flujo de caja ----------
  p.flows=[
    {id:'f1',name:'Salario del club',type:'ingreso',cat:'Honorarios o salario',amount:350000,cur:'USD',proof:'Documentado',aid:''},
    {id:'f2',name:'Alquiler del penthouse en Miami',type:'ingreso',cat:'Alquileres',amount:12000,cur:'USD',proof:'Documentado',aid:'a5'},
    {id:'f3',name:'Expensas e impuestos del penthouse',type:'gasto',cat:'Mantenimiento y seguros',amount:3800,cur:'USD',proof:'Documentado',aid:'a5'},
    {id:'f4',name:'Mantenimiento de la casa familiar',type:'gasto',cat:'Mantenimiento y seguros',amount:4200,cur:'USD',proof:'Estimado',aid:'a1'},
    {id:'f5',name:'Personal y seguridad de la casa',type:'gasto',cat:'Personal',amount:9500,cur:'USD',proof:'Documentado',aid:'a1'},
    {id:'f6',name:'Peones y veterinario de la estancia',type:'gasto',cat:'Personal',amount:14000,cur:'USD',proof:'Documentado',aid:'a3'},
    {id:'f7',name:'Gastos del hotel que no cubren las ventas',type:'gasto',cat:'Costos operativos',amount:11500,cur:'USD',proof:'Estimado',aid:'a4'},
    {id:'f8',name:'Combustible, chofer y seguro de la camioneta',type:'gasto',cat:'Mantenimiento y seguros',amount:3200,cur:'USD',proof:'Estimado',aid:'a6'},
    {id:'f9',name:'Gastos de la familia',type:'gasto',cat:'Gastos familiares',amount:28000,cur:'USD',proof:'Estimado',aid:''},
    {id:'f10',name:'Colegio de los hijos',type:'gasto',cat:'Gastos familiares',amount:6500,cur:'USD',proof:'Documentado',aid:''},
    {id:'f11',name:'Honorarios de representante y abogados',type:'gasto',cat:'Otros gastos',amount:22000,cur:'USD',proof:'Documentado',aid:''},
    {id:'f12',name:'Impuestos personales',type:'gasto',cat:'Impuestos y tasas',amount:41000,cur:'USD',proof:'Documentado',aid:''}];

  // ---------- Riesgos ----------
  p.risks=[
    {id:'k1',type:'Vencimiento crítico',name:'Fin del contrato con el club',detail:'El contrato vence y el salario es el ingreso principal',amount:4200000,cur:'USD',prob:'Alta',impact:'Alto',status:'abierto',aid:''},
    {id:'k2',type:'Litigio pendiente',name:'Reclamo de un ex representante por comisiones',detail:'Juicio en primera instancia',amount:350000,cur:'USD',prob:'Media',impact:'Medio',status:'abierto',aid:''},
    {id:'k3',type:'Riesgo sucesorio',name:'Sin testamento firmado',detail:'Bienes en tres países sin plan de sucesión',amount:null,cur:'USD',prob:'Alta',impact:'Alto',status:'abierto',aid:''},
    {id:'k4',type:'Otro',name:'Lesión que termine la carrera antes de tiempo',detail:'Cubierto en parte por el seguro de vida',amount:null,cur:'USD',prob:'Baja',impact:'Alto',status:'abierto',aid:''},
    {id:'k5',type:'Aval personal',name:'Aval del préstamo del hotel',detail:'Matías firmó como garante del préstamo de Hotel del Sur S.A.',amount:620000,cur:'USD',prob:'Media',impact:'Medio',status:'mitigado',aid:'a4'}];

  // ---------- Regalías (5) ----------
  p.reg=[
    {id:'y1',name:'Uso de su imagen en la marca deportiva «Golazo»',tipo:REGT[0],pagador:'Golazo Sports Ejemplo',benef:'Ferreyra Inversiones S.A.',aid:'',modo:'fijo',pct:null,amount:1200000,cur:'USD',peri:'anual',ini:'2020-01-01',ven:d(400),nota:'Contrato de imagen mundial'},
    {id:'y2',name:'Botines con su nombre «MF10»',tipo:REGT[0],pagador:'Calzados Ejemplo',benef:'Ferreyra Inversiones S.A.',aid:'',modo:'pct',pct:6,amount:85000,cur:'USD',peri:'trimestral',ini:'2021-07-01',ven:d(45),nota:'Renovación a negociar'},
    {id:'y3',name:'Videojuego de fútbol: uso de su personaje',tipo:REGT[0],pagador:'Juegos Ejemplo',benef:P1,aid:'',modo:'fijo',pct:null,amount:300000,cur:'USD',peri:'anual',ini:'2019-09-01',ven:d(250),nota:''},
    {id:'y4',name:'Libro autobiográfico «Del potrero al mundo»',tipo:REGT[1],pagador:'Editorial Ejemplo',benef:P1,aid:'',modo:'pct',pct:12,amount:40000,cur:'USD',peri:'semestral',ini:'2022-05-01',ven:'',nota:''},
    {id:'y5',name:'Franquicias de la escuela de fútbol en otras ciudades',tipo:REGT[0],pagador:'Franquiciados de la escuela',benef:'Escuela de fútbol Ferreyra S.R.L.',aid:'a9',modo:'pct',pct:5,amount:60000000,cur:'PYG',peri:'mensual',ini:'2023-02-01',ven:d(900),nota:'Tres sedes: Ciudad del Este, Encarnación y Concepción'}];

  // ---------- La arquitectura legal ----------
  p.heirs=[{id:'h1',name:'Tomás Ferreyra Ríos',rel:'Hijo/a',pct:30,forz:true},{id:'h2',name:'Lucas Ferreyra Ríos',rel:'Hijo/a',pct:30,forz:true},{id:'h3',name:'Emma Ferreyra Ríos',rel:'Hijo/a',pct:20,forz:true},{id:'h4',name:P2,rel:'Cónyuge',pct:20,forz:true}];
  p.links=[{from:P1,to:'Ferreyra Inversiones S.A.',pct:90},{from:P2,to:'Ferreyra Inversiones S.A.',pct:10},{from:'Ferreyra Inversiones S.A.',to:'Escuela de fútbol Ferreyra S.R.L.',pct:80},{from:P1,to:'Hotel del Sur S.A.',pct:60},{from:P1,to:'Fideicomiso Familia Ferreyra',pct:100}];
  p.ents=[{id:'e1',name:'Ferreyra Inversiones S.A.',kind:'Empresa',parent:'',pais:'Paraguay',ciudad:'Asunción',cur:'PYG',pct:100,ruc:ruc('80122333'),alta:'2016-02-15',baja:null},
    {id:'e2',name:'Escuela de fútbol Ferreyra S.R.L.',kind:'Empresa',parent:'e1',pais:'Paraguay',ciudad:'Luque',cur:'PYG',pct:80,ruc:ruc('80144555'),alta:'2017-03-01',baja:null},
    {id:'e3',name:'Sede Ciudad del Este',kind:'Sucursal',parent:'e2',pais:'Paraguay',ciudad:'Ciudad del Este',cur:'PYG',pct:100,ruc:'',alta:'2023-02-01',baja:null},
    {id:'e4',name:'Hotel del Sur S.A.',kind:'Empresa',parent:'',pais:'Paraguay',ciudad:'Encarnación',cur:'PYG',pct:60,ruc:ruc('80133444'),alta:'2021-04-10',baja:null},
    {id:'e5',name:'Fideicomiso Familia Ferreyra',kind:'Fideicomiso',parent:'',pais:'Paraguay',ciudad:'Asunción',cur:'USD',pct:100,ruc:'',alta:d(-60),baja:null}];
  p.fam={regimen:'Separación de bienes'};
  p.pj=[{id:'j1',cat:'sa_neg',name:'Escuela de fútbol Ferreyra S.R.L.',ruc:ruc('80144555'),fecha:'2017-03-01',capital:800000000,cur:'PYG',socios:'Ferreyra Inversiones S.A. 80 % · socio local 20 %',objeto:'Formación deportiva de niños y jóvenes',estado:'Inscripta'},
    {id:'j2',cat:'sa_ind',name:'Ferreyra Inversiones S.A.',ruc:ruc('80122333'),fecha:'2016-02-15',capital:2500000000,cur:'PYG',socios:P1+' 90 % · '+P2+' 10 %',objeto:'Tenencia de bienes, inversiones y derechos de imagen',estado:'Inscripta'},
    {id:'j3',cat:'fide',name:'Fideicomiso Familia Ferreyra',ruc:'',fecha:d(-60),capital:2400000,cur:'USD',socios:'Fiduciario: Banco Ejemplo · Beneficiarios: Tomás, Lucas y Emma',objeto:'Administrar el fondo de inversión para los hijos',estado:'Constituida'},
    {id:'j4',cat:'otra',name:'Hotel del Sur S.A.',ruc:ruc('80133444'),fecha:'2021-04-10',capital:1200000000,cur:'PYG',socios:P1+' 60 % · Grupo Hotelero Ejemplo 40 %',objeto:'Hotelería y turismo',estado:'Inscripta'}];
  // Seguros (4) y acciones (5)
  p.seg=[{id:'s1',tipo:'conv',name:'Aseguradora Ejemplo · casa familiar',titular:P1,ini:d(-200),ven:d(165),capital:1850000,prima:6800,peri:'anual',cur:'USD',cobra:P1,benef:P2},
    {id:'s2',tipo:'med',name:'Medicina Internacional Ejemplo · plan familiar',titular:P1,ini:d(-100),ven:d(265),capital:5000000,prima:2400,peri:'mensual',cur:'USD',cobra:'Prestadores del plan',benef:'Valentina, Tomás, Lucas y Emma'},
    {id:'s3',tipo:'vida',name:'Vida Segura Ejemplo · póliza deportista V-1010',titular:P1,ini:'2020-03-01',ven:d(1900),capital:10000000,prima:3900,peri:'mensual',cur:'USD',cobra:'Beneficiarios designados',benef:'Tomás 30 % · Lucas 30 % · Emma 20 % · Valentina 20 %'},
    {id:'s4',tipo:'vinm',name:'Seguro de vida de la hipoteca de Miami',titular:P1,ini:'2019-06-30',ven:d(5200),capital:1150000,prima:520,peri:'mensual',cur:'USD',cobra:'Banco Ejemplo Miami',benef:'Cancela la hipoteca del penthouse'},
    {id:'s5',tipo:'acc',name:'Ferreyra Inversiones S.A.',titular:P1,capital:2250000000,cant:22500,cur:'PYG',benef:'Tomás, Lucas y Emma en partes iguales'},
    {id:'s6',tipo:'acc',name:'Escuela de fútbol Ferreyra S.R.L.',titular:'Ferreyra Inversiones S.A.',capital:640000000,cant:6400,cur:'PYG',benef:'Ferreyra Inversiones S.A.'},
    {id:'s7',tipo:'acc',name:'Hotel del Sur S.A.',titular:P1,capital:720000000,cant:7200,cur:'PYG',benef:P2},
    {id:'s8',tipo:'acc',name:'Club deportivo local (acciones de socio)',titular:P1,capital:85000,cant:50,cur:'USD',benef:'Tomás Ferreyra Ríos'},
    {id:'s9',tipo:'acc',name:'Acciones de empresas de EE. UU. (cartera)',titular:P1,capital:650000,cant:3200,cur:'USD',benef:'Fideicomiso Familia Ferreyra'}];
  p.obl=[{id:'o1',figura:'Hipoteca',bien:'a5',name:'Penthouse en Miami',persona:P1,benef:'Tomás, Lucas y Emma Ferreyra Ríos',acreedor:'Banco Ejemplo Miami',fecha:'2019-06-30',monto:1150000,cur:'USD',destino:'Alquiler; pasa a los hijos'},
    {id:'o2',figura:'Hipoteca',bien:'a4',name:'Hotel boutique en Encarnación',persona:'Hotel del Sur S.A.',benef:'Accionistas',acreedor:'Banco Ejemplo',fecha:'2023-02-15',monto:620000,cur:'USD',destino:'Sigue en la sociedad'},
    {id:'o3',figura:'Transferencia programada',bien:'a1',name:'Casa familiar en Asunción',persona:P1,benef:'Fideicomiso Familia Ferreyra',acreedor:'',fecha:d(120),monto:1850000,cur:'USD',destino:'Vivienda de la familia; protegida en el fideicomiso'}];
  p.figs=[{id:'x1',name:'Fideicomiso para los hijos',tipo:'Fideicomiso de administración',estado:'Constituida',partes:{a:P1,b:'Banco Ejemplo',c:'Tomás, Lucas y Emma Ferreyra Ríos',d:P2},bienes:['a8'],cl:{incom:true,inemb:true}},
    {id:'x2',name:'Donación de la estancia con reserva de usufructo',tipo:'Donación con cláusulas',estado:'En evaluación',partes:{a:P1,b:'Tomás, Lucas y Emma Ferreyra Ríos',c:'Tomás, Lucas y Emma Ferreyra Ríos',d:P2},bienes:['a3'],cl:{incom:true,inal:true,rev:true}}];

  // ---------- Los objetivos ----------
  p.goals=[{id:'g1',name:'Mantener el endeudamiento por debajo del 15 %',metric:'lev',target:15,due:d(500),manual:0},
    {id:'g2',name:'Tener liquidez para 3 años sin salario del club',metric:'liq',target:15000000000,due:d(700),manual:0},
    {id:'g3',name:'Asignar el 100 % del patrimonio a beneficiarios',metric:'heirs',target:100,due:d(180),manual:0},
    {id:'g4',name:'Firmar el testamento y el protocolo familiar',metric:'man',target:100,due:d(240),manual:30}];
  p.cobj=[{id:'c1',name:'Que los ingresos sigan después del retiro',caso:'Familiar',ind:'Avance manual'}];

  // ---------- La estrategia ----------
  p.estr={perfil:'moderado',infl:4,fondo:12,cara:12,cv:{},dec:{a1:'conservar',a2:'vender',a3:'conservar',a4:'conservar',a5:'conservar',a6:'vender'}};
  p.vehicles={holding:'elegido',fideicomiso:'elegido',capitulaciones:'elegido',accionistas:'evaluando'};
  p.taxops=[{id:'t1',name:'Aporte de la estancia a Ferreyra Inversiones S.A.',type:'Aporte de inmueble a una sociedad',value:31000000000,basis:21500000000,gainRate:10,regRate:1.5,fee:90000000,benefit:400000000}];
  p.nego=[{id:'l2',tipo:'Período de gracia',estado:'En negociación',detalle:'6 meses sin cuotas mientras se renueva el hotel',fecha:d(-12)},
    {id:'l4',tipo:'Ampliación de plazo',estado:'Propuesta enviada',detalle:'Pasar la tarjeta a un préstamo personal a 12 meses',fecha:d(-4)}];

  // ---------- El plan financiero ----------
  p.plan={g:5,flow:2500000000,h:8};
  p.road=[{id:'m1',name:'Firmar el contrato del fideicomiso',type:'Contrato',date:d(-60),owner:P1,status:'hecho'},
    {id:'m2',name:'Reunión con asesores por la renovación del contrato con el club',type:'Otro',date:d(5),owner:'Representante',status:'en curso'},
    {id:'m3',name:'Firmar el testamento',type:'Escritura',date:d(45),owner:'Escribanía Ejemplo',status:'pendiente'},
    {id:'m4',name:'Escritura del aporte de la estancia a la sociedad',type:'Escritura',date:d(90),owner:'Escribanía Ejemplo',status:'pendiente'},
    {id:'m5',name:'Inscribir los cambios en el Registro Público',type:'Registro público',date:d(120),owner:'Escribanía Ejemplo',status:'pendiente'}];

  // ---------- La gobernanza ----------
  p.gov=[{id:'v1',kind:'rol',name:P1,detail:'Decide sobre las inversiones y la sociedad de tenencia',freq:'Alcance completo'},
    {id:'v2',kind:'rol',name:P2,detail:'Firma conjunta en cuentas y en el fideicomiso',freq:'Alcance limitado'},
    {id:'v3',kind:'rol',name:'Asesor financiero de la familia',detail:'Prepara el informe y controla los gastos',freq:'Alcance limitado'},
    {id:'v4',kind:'regla',name:'Reunión familiar trimestral',detail:'Revisar el flujo, las rentas y las regalías',freq:'Trimestral'},
    {id:'v5',kind:'regla',name:'Ningún gasto mayor a US$ 50.000 sin dos firmas',detail:'Matías y Valentina',freq:'Siempre'},
    {id:'v6',kind:'regla',name:'Revisión ante cambios de ley',detail:'Asesores legales y tributarios de Paraguay, Uruguay y EE. UU.',freq:'Cuando cambie la normativa'}];

  // Las 4 primeras etapas cerradas: así la gobernanza queda habilitada también en el modo encadenado.
  p.etapas={diagnostico:{fecha:d(-50)},objetivos:{fecha:d(-35)},estructuracion:{fecha:d(-20)},financiero:{fecha:d(-7)}};
  var t=totPYG(p),h={};
  for(var i=11;i>=1;i--){var x=new Date(TODAY.getFullYear(),TODAY.getMonth()-i,1);h[ym(x)]={A:Math.round(t.A*(1-i*0.008)),L:Math.round(t.L*(1+i*0.01))}}
  p.hist=h;
  return p;
})()
