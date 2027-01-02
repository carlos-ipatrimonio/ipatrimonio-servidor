'use strict';
// Compara dos versiones de un patrimonio y describe, en palabras simples, qué se agregó, corrigió o borró.
// Lo usa la supervisión: el historial lo escribe el servidor, no la pantalla del supervisor.
const LISTAS = {
  assets: 'el bien', liabs: 'la deuda', flows: 'el movimiento de caja', risks: 'el riesgo', reg: 'la regalía', heirs: 'al beneficiario',
  goals: 'la meta', road: 'el paso de la hoja de ruta', gov: 'el elemento de gobernanza', links: 'la relación de titularidad', ents: 'la entidad',
  pj: 'la persona jurídica', seg: 'el seguro o acción', obl: 'la obligación', figs: 'la figura jurídica', cobj: 'el objetivo propio',
  taxops: 'la operación', nego: 'la propuesta a un acreedor', holds: 'el holding', tests: 'el testamento', agp: 'el dato pendiente de los agentes'
};
const CLAVE = { a: 'assets', l: 'liabs', f: 'flows', r: 'risks', y: 'reg', h: 'heirs', g: 'goals', m: 'road', v: 'gov', j: 'pj', s: 'seg', o: 'obl', x: 'figs', c: 'cobj', t: 'taxops', w: 'tests' };
const CAMPOS = { name: 'nombre', value: 'monto', cur: 'moneda', pct: 'porcentaje', owner: 'titular', cat: 'categoría', country: 'país', lug: 'lugares y porcentajes',
  emo: 'nivel del valor sentimental', emov: 'valor sentimental', balance: 'saldo', rate: 'tasa', end: 'vencimiento', creditor: 'acreedor', guarantee: 'garantía', amount: 'monto', type: 'tipo',
  compra: 'valor de compra', anio: 'año de compra', renta: 'renta mensual', socs: 'sociedades', capital: 'capital', prima: 'prima', benef: 'beneficiario',
  persona: 'persona', donde: 'dónde está guardado', deja: 'qué deja' };
const GENERAL = { name: 'el nombre del patrimonio', caso: 'el tipo de caso', objetivo: 'el objetivo principal', proposito: 'el propósito', fam: 'los datos familiares',
  plan: 'la proyección', estr: 'los ajustes de la estrategia', vehicles: 'los vehículos jurídicos', pais: 'el país', moneda: 'la moneda base' };
const LUGAR = { per: 'a su nombre', soc: 'sociedad', fid: 'fideicomiso', suc: 'en sucesión' };

const vacio = v => v == null || v === '' || (Array.isArray(v) ? !v.length : typeof v === 'object' && !Object.keys(v).length);
const igual = (a, b) => (vacio(a) && vacio(b)) || JSON.stringify(a) === JSON.stringify(b);
const nombre = x => String((x && (x.name || x.nombre || (x.from && x.from + ' → ' + x.to) || x.tipo)) || 'sin nombre').slice(0, 120);
const lista = v => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object');
const idDe = (x, i) => String(x.id != null ? x.id : x.from != null ? x.from + '→' + x.to : 'pos' + i);

function texto(k, v) {
  if (vacio(v)) return 'vacío';
  if (k === 'lug') return lista(v).map(l => l.p + ' % ' + (LUGAR[l.t] || l.t) + (l.n ? ' ' + l.n : '')).join(', ').slice(0, 200);
  if (Array.isArray(v) && v.every(x => typeof x === 'string')) return v.join(', ').slice(0, 200);
  if (typeof v === 'number') return v.toLocaleString('es-PY', { maximumFractionDigits: 6 });
  return typeof v === 'object' ? null : String(v).slice(0, 120);
}
function campos(a, b) {
  const out = [], otros = new Set();
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (k === 'id' || igual(a[k], b[k])) continue;
    const x = texto(k, a[k]), y = texto(k, b[k]);
    if (CAMPOS[k] && x !== null && y !== null) out.push(CAMPOS[k] + ': de ' + x + ' a ' + y);
    else otros.add('otros datos');
  }
  return out.concat([...otros]);
}

function describir(antes, despues) {
  const out = [], iniciales = [];
  const bajaA = new Map(lista(antes.bajas).map(b => [b.k + '|' + (b.it && b.it.id), b])), bajaD = new Map(lista(despues.bajas).map(b => [b.k + '|' + (b.it && b.it.id), b]));
  const letra = key => Object.keys(CLAVE).find(l => CLAVE[l] === key);
  for (const key of new Set([...Object.keys(antes), ...Object.keys(despues)])) {
    if (key === 'hist' || key === 'bajas' || igual(antes[key], despues[key])) continue; // hist: foto mensual automática
    if (LISTAS[key]) {
      const l = letra(key), q = LISTAS[key];
      const A = new Map(lista(antes[key]).map((x, i) => [idDe(x, i), x])), D = new Map(lista(despues[key]).map((x, i) => [idDe(x, i), x]));
      for (const [id, x] of A) if (!D.has(id)) out.push((bajaD.has(l + '|' + id) && !bajaA.has(l + '|' + id) ? 'Dio de baja ' : 'Borró ') + q + ' «' + nombre(x) + '»');
      for (const [id, x] of D) {
        if (!A.has(id)) out.push(bajaA.has(l + '|' + id) ? 'Reactivó ' + q + ' «' + nombre(x) + '»'
          : 'Agregó ' + q + ' «' + nombre(x) + '»' + (key === 'assets' || key === 'flows' ? ': ' + (x.cur || '') + ' ' + texto('value', x.value != null ? x.value : x.amount) : ''));
        else { const c = campos(A.get(id), x); if (c.length) out.push('Corrigió ' + q + ' «' + nombre(x) + '»: ' + c.join('; ')); }
      }
    } else {
      const t = 'Cambió ' + (GENERAL[key] || 'otros datos del patrimonio');
      // Algunas pantallas completan valores iniciales con solo abrirse: eso no es una corrección.
      if (antes[key] === undefined && typeof despues[key] === 'object') { iniciales.push(t); continue; }
      const c = typeof despues[key] !== 'object' && typeof antes[key] !== 'object' ? ': de ' + texto(key, antes[key]) + ' a ' + texto(key, despues[key]) : '';
      if (!out.some(o => o === t)) out.push(t + c);
    }
  }
  for (const [id, b] of bajaA) {
    if (bajaD.has(id)) continue;
    const key = CLAVE[id.split('|')[0]], sigue = lista(despues[key]).some(x => String(x.id) === String(b.it && b.it.id));
    if (!sigue) out.push('Borró definitivamente ' + (LISTAS[key] || 'el elemento') + ' «' + nombre(b.it) + '»');
  }
  return (out.length ? out : iniciales).map(t => t.slice(0, 1000));
}
module.exports = { describir };
