'use strict';
// Tipos de cambio compartidos por la organización, con fecha, fuente e historial (npm test).
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const { open } = require('../src/db');
const { createApp } = require('../src/app');

let server, db, base;
class C {
  constructor() { this.jar = {}; }
  async req(method, p, body) {
    const res = await fetch(base + p, { method, redirect: 'manual', headers: { 'x-ipatrimonio': '1', 'content-type': 'application/json', cookie: Object.entries(this.jar).map(([k, v]) => k + '=' + v).join('; ') },
      body: body === undefined ? undefined : JSON.stringify(body) });
    for (const c of (res.headers.getSetCookie ? res.headers.getSetCookie() : [])) { const [kv] = c.split(';'); const [k, v] = kv.split('='); if (v) this.jar[k.trim()] = v; }
    const t = await res.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
    return { status: res.status, body: j };
  }
}
const hoy = () => new Date().toISOString().slice(0, 10);

test.before(async () => {
  db = await open({ driver: 'sqlite', file: ':memory:' });
  server = http.createServer(createApp({ publicUrl: 'http://127.0.0.1', env: {} }, db, { error() {}, log() {} }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(async () => { await new Promise(r => server.close(r)); await db.close(); });

test('los tipos de cambio son de la organización: todos ven los mismos y quedan en el historial', async () => {
  const admin = new C();
  assert.strictEqual((await admin.req('POST', '/api/auth/register', { name: 'Ana Admin', email: 'ana@tc.py', password: 'clave-segura-1' })).status, 200);
  // el administrador crea una analista y un lector en su organización
  assert.strictEqual((await admin.req('POST', '/api/usuarios', { name: 'Lía Analista', email: 'lia@tc.py', role: 'Analista', password: 'clave-segura-2' })).status, 200);
  assert.strictEqual((await admin.req('POST', '/api/usuarios', { name: 'Leo Lector', email: 'leo@tc.py', role: 'Lector', password: 'clave-segura-3' })).status, 200);
  const lia = new C(), leo = new C();
  assert.strictEqual((await lia.req('POST', '/api/auth/login', { email: 'lia@tc.py', password: 'clave-segura-2' })).status, 200);
  assert.strictEqual((await leo.req('POST', '/api/auth/login', { email: 'leo@tc.py', password: 'clave-segura-3' })).status, 200);

  let d = (await admin.req('GET', '/api/datos')).body;
  assert.deepStrictEqual(d.tiposCambio, []);
  assert.strictEqual(d.ajustes.tcAviso, 7);

  // la analista carga el dólar con fecha y fuente
  let r = await lia.req('PUT', '/api/tipos-cambio', { cambios: [{ moneda: 'USD', valor: 7350, fecha: hoy(), fuente: 'BCP' }] });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.body.cambiados, 1);
  // el administrador y el lector ven exactamente el mismo valor, con fecha, fuente y quién lo cargó
  for (const c of [admin, leo]) {
    const tc = (await c.req('GET', '/api/datos')).body.tiposCambio;
    assert.strictEqual(tc.length, 1);
    assert.strictEqual(tc[0].moneda, 'USD'); assert.strictEqual(tc[0].valor, 7350); assert.strictEqual(tc[0].fecha, hoy()); assert.strictEqual(tc[0].fuente, 'BCP');
    assert.match(tc[0].por, /Lía Analista · Analista/);
  }
  // el lector no puede modificar
  r = await leo.req('PUT', '/api/tipos-cambio', { cambios: [{ moneda: 'USD', valor: 1, fecha: hoy(), fuente: 'Manual' }] });
  assert.strictEqual(r.status, 403);
  // guardar el mismo valor no crea historial nuevo; cambiarlo sí
  r = await admin.req('PUT', '/api/tipos-cambio', { cambios: [{ moneda: 'USD', valor: 7350, fecha: hoy(), fuente: 'BCP' }] });
  assert.strictEqual(r.body.cambiados, 0);
  r = await admin.req('PUT', '/api/tipos-cambio', { cambios: [{ moneda: 'USD', valor: 7380.5, fecha: hoy(), fuente: 'Banco' }, { moneda: 'EUR', valor: 8600, fecha: '2026-12-01', fuente: 'Casa de cambios' }], tcAviso: 10 });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.body.cambiados, 3); assert.strictEqual(r.body.ajustes.tcAviso, 10);
  const h = (await leo.req('GET', '/api/tipos-cambio/historial?moneda=USD')).body;
  assert.strictEqual(h.length, 2);
  assert.strictEqual(h[0].valor, 7380.5); assert.strictEqual(h[0].fuente, 'Banco'); assert.strictEqual(h[1].valor, 7350);
  // queda anotado en el historial general
  const hist = (await admin.req('GET', '/api/datos')).body.historial.map(x => x.x).join(' | ');
  assert.match(hist, /Actualizó los tipos de cambio: USD = Gs\. 7\.380,5 \(antes 7\.350\), Banco/);
  // otra organización no ve estos valores
  const otra = new C();
  await otra.req('POST', '/api/auth/register', { name: 'Otro', email: 'otro@tc.py', password: 'clave-segura-9' });
  assert.deepStrictEqual((await otra.req('GET', '/api/datos')).body.tiposCambio, []);
  assert.strictEqual((await otra.req('GET', '/api/tipos-cambio/historial')).body.length, 0);
});

test('validaciones: valor, fecha, fuente, moneda y días de aviso', async () => {
  const c = new C();
  await c.req('POST', '/api/auth/register', { name: 'Val', email: 'val@tc.py', password: 'clave-segura-1' });
  const bad = async (x, extra) => (await c.req('PUT', '/api/tipos-cambio', Object.assign({ cambios: [Object.assign({ moneda: 'USD', valor: 7000, fecha: hoy(), fuente: 'BCP' }, x)] }, extra || {}))).status;
  assert.strictEqual(await bad({ valor: 0 }), 400);
  assert.strictEqual(await bad({ valor: -5 }), 400);
  assert.strictEqual(await bad({ valor: 'abc' }), 400);
  assert.strictEqual(await bad({ fecha: '2099-01-01' }), 400);
  assert.strictEqual(await bad({ fecha: '18/12/2026' }), 400);
  assert.strictEqual(await bad({ fuente: 'Rumor' }), 400);
  assert.strictEqual(await bad({ moneda: 'PYG' }), 400);
  assert.strictEqual(await bad({ moneda: 'US' }), 400);
  assert.strictEqual(await bad({}, { tcAviso: 0 }), 400);
  assert.strictEqual(await bad({}, { tcAviso: 91 }), 400);
  assert.strictEqual((await c.req('GET', '/api/datos')).body.tiposCambio.length, 0, 'una lista con un error no guarda nada');
  assert.strictEqual(await bad({}), 200);
});

test('los valores que cada usuario tenía guardados pasan a la organización (solo los distintos de los de ejemplo)', async () => {
  const c = new C();
  await c.req('POST', '/api/auth/register', { name: 'Mig Admin', email: 'mig@tc.py', password: 'clave-segura-1' });
  await c.req('PUT', '/api/preferencias', { datos: { pais: 'Paraguay', rates: { PYG: 1, USD: 7290, EUR: 8600, BRL: 1310 } } });
  const ejemplo = { USD: 7400, EUR: 8600, BRL: 1330 };
  let r = await c.req('POST', '/api/tipos-cambio/migrar', { ejemplo });
  assert.strictEqual(r.status, 200);
  const m = Object.fromEntries(r.body.tiposCambio.map(x => [x.moneda, x]));
  assert.deepStrictEqual(Object.keys(m).sort(), ['BRL', 'USD'], 'EUR era igual al de ejemplo: no se migra');
  assert.strictEqual(m.USD.valor, 7290); assert.strictEqual(m.USD.fuente, 'Valor anterior'); assert.match(m.USD.por, /Mig Admin/);
  // una segunda vez no cambia nada
  await c.req('PUT', '/api/preferencias', { datos: { rates: { USD: 1 } } });
  r = await c.req('POST', '/api/tipos-cambio/migrar', { ejemplo });
  assert.strictEqual(r.body.tiposCambio.find(x => x.moneda === 'USD').valor, 7290);
});
