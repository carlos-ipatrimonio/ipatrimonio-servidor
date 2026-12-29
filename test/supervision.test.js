'use strict';
// Supervisión: los correos de SUPERVISORES ven y corrigen todas las cuentas; nadie más puede.
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const { open } = require('../src/db');
const { createApp } = require('../src/app');

let server, db, base;
test.before(async () => {
  db = await open({ driver: 'sqlite', file: ':memory:' });
  server = http.createServer();
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
  server.on('request', createApp({ publicUrl: base, supervisores: [' Supervisora@Ejemplo.com '] }, db, { error() {}, log() {} }));
});
test.after(async () => { await new Promise(r => server.close(r)); await db.close(); });

class Client {
  async req(method, p, body) {
    const r = await fetch(base + p, { method, redirect: 'manual', headers: { 'x-ipatrimonio': '1', 'content-type': 'application/json', cookie: this.cookie || '' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const c = r.headers.getSetCookie()[0]; if (c) this.cookie = c.split(';')[0];
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
    return { status: r.status, body: j };
  }
}
async function cuenta(name, email) {
  const c = new Client();
  assert.strictEqual((await c.req('POST', '/api/auth/register', { name, email, password: 'clave-segura-1' })).status, 200);
  return c;
}

test('el supervisor ve todas las cuentas, y por la ruta normal solo escribe en la suya', async () => {
  const ana = await cuenta('Ana', 'ana@x.com');
  const pat = { name: 'Familia de Ana (datos ficticios)', assets: [{ id: 'a1', name: 'Casa', value: 100 }] };
  assert.strictEqual((await ana.req('PUT', '/api/patrimonios/p1', { version: 0, datos: pat })).status, 200);
  const beto = await cuenta('Beto', 'beto@x.com');

  const sup = await cuenta('Supervisora', 'supervisora@ejemplo.com');
  assert.strictEqual((await sup.req('GET', '/api/datos')).body.usuario.sup, true, 'el correo se compara sin mayúsculas ni espacios');
  assert.strictEqual((await ana.req('GET', '/api/datos')).body.usuario.sup, false);

  const lista = await sup.req('GET', '/api/supervision/cuentas');
  assert.strictEqual(lista.status, 200);
  assert.strictEqual(lista.body.length, 3);
  const deAna = lista.body.find(c => c.administradores.some(a => a.email === 'ana@x.com'));
  assert.deepStrictEqual(deAna.patrimonios, ['Familia de Ana (datos ficticios)']);
  assert.ok(lista.body.find(c => c.propia), 'marca la cuenta propia');

  const ver = await sup.req('GET', '/api/supervision/cuentas/' + encodeURIComponent(deAna.id));
  assert.strictEqual(ver.status, 200);
  assert.strictEqual(ver.body.patrimonios[0].datos.assets[0].name, 'Casa');

  // Queda constancia en el historial de Ana.
  const histAna = (await ana.req('GET', '/api/datos')).body.historial;
  assert.ok(histAna.some(h => /supervisión/.test(h.x) && /Supervisor/.test(h.u)));

  // Los datos de Ana siguen siendo inaccesibles para escribir: el supervisor solo escribe en su propia cuenta.
  await sup.req('PUT', '/api/patrimonios/p1', { version: 0, datos: { name: 'Intento' } });
  const despues = (await ana.req('GET', '/api/datos')).body.patrimonios;
  assert.strictEqual(despues.length, 1);
  assert.strictEqual(despues[0].datos.name, 'Familia de Ana (datos ficticios)');

  // Nadie más puede usar la supervisión.
  assert.strictEqual((await beto.req('GET', '/api/supervision/cuentas')).status, 403);
  assert.strictEqual((await beto.req('GET', '/api/supervision/cuentas/' + encodeURIComponent(deAna.id))).status, 403);
  assert.strictEqual((await new Client().req('GET', '/api/supervision/cuentas')).status, 401);
  assert.strictEqual((await sup.req('GET', '/api/supervision/cuentas/no-existe')).status, 404);
});

test('sin la variable SUPERVISORES nadie es supervisor', async () => {
  const d2 = await open({ driver: 'sqlite', file: ':memory:' });
  const s2 = http.createServer(createApp({ publicUrl: 'http://127.0.0.1' }, d2, { error() {}, log() {} }));
  await new Promise(r => s2.listen(0, '127.0.0.1', r));
  const b2 = 'http://127.0.0.1:' + s2.address().port;
  const reg = await fetch(b2 + '/api/auth/register', { method: 'POST', headers: { 'x-ipatrimonio': '1', 'content-type': 'application/json' }, body: JSON.stringify({ name: 'X', email: 'supervisora@ejemplo.com', password: 'clave-segura-1' }) });
  const ck = reg.headers.getSetCookie()[0].split(';')[0];
  const r = await fetch(b2 + '/api/supervision/cuentas', { headers: { cookie: ck } });
  assert.strictEqual(r.status, 403);
  await new Promise(r => s2.close(r)); await d2.close();
});

test('el supervisor agrega, corrige y borra bienes, y todo queda anotado a su nombre', async () => {
  const eva = await cuenta('Eva', 'eva@x.com');
  const datos = { name: 'Eva', assets: [{ id: 'a1', name: 'Casa', cur: 'PYG', value: 100 }, { id: 'a2', name: 'Auto', cur: 'PYG', value: 50 }], liabs: [] };
  await eva.req('PUT', '/api/patrimonios/pe', { version: 0, datos });
  const sup = new Client(); await sup.req('POST', '/api/auth/login', { email: 'supervisora@ejemplo.com', password: 'clave-segura-1' });
  const org = (await sup.req('GET', '/api/supervision/cuentas')).body.find(c => c.administradores.some(a => a.email === 'eva@x.com')).id;
  const ruta = '/api/supervision/cuentas/' + org + '/patrimonios/';
  const nuevo = { name: 'Eva', assets: [{ id: 'a1', name: 'Casa', cur: 'PYG', value: 250 }, { id: 'a3', name: 'Anillo', cur: 'PYG', value: 5 }], liabs: [] };
  const r = await sup.req('PUT', ruta + 'pe', { version: 1, datos: nuevo });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.body.version, 2);
  const e = (await eva.req('GET', '/api/datos')).body;
  assert.deepStrictEqual(e.patrimonios[0].datos.assets.map(a => a.name + a.value), ['Casa250', 'Anillo5']);
  const h = e.historial.filter(x => x.u === 'Supervisora · Supervisor').map(x => x.x);
  assert.ok(h.includes('Corrigió el bien «Casa»: monto: de 100 a 250'), h.join('|'));
  assert.ok(h.some(x => /^Agregó el bien «Anillo»/.test(x)) && h.includes('Borró el bien «Auto»'));
  assert.ok(e.historial.every(x => x.fecha));

  // Sin cambios no escribe ni anota; con una versión vieja no pisa.
  assert.deepStrictEqual((await sup.req('PUT', ruta + 'pe', { version: 2, datos: Object.assign({ hist: { '2026-12': { A: 1 } } }, nuevo) })).body, { version: 2, historial: [] });
  assert.strictEqual((await sup.req('PUT', ruta + 'pe', { version: 1, datos: nuevo })).status, 409);
  // No crea ni borra patrimonios, no da de baja, no cierra etapas, no usa esta ruta en su propia cuenta.
  assert.strictEqual((await sup.req('PUT', ruta + 'otro', { version: 0, datos: nuevo })).status, 404);
  assert.strictEqual((await sup.req('DELETE', ruta + 'pe')).status, 404);
  assert.strictEqual((await sup.req('PUT', ruta + 'pe', { version: 2, datos: Object.assign({}, nuevo, { baja: { fecha: 'x' } }) })).status, 403);
  assert.strictEqual((await sup.req('PUT', ruta + 'pe', { version: 2, datos: Object.assign({}, nuevo, { etapas: { diagnostico: {} } }) })).status, 403);
  const propia = (await sup.req('GET', '/api/supervision/cuentas')).body.find(c => c.propia).id;
  assert.strictEqual((await sup.req('PUT', '/api/supervision/cuentas/' + propia + '/patrimonios/p1', { version: 1, datos: nuevo })).status, 400);
  // Nadie más puede.
  assert.strictEqual((await eva.req('PUT', ruta + 'pe', { version: 2, datos: nuevo })).status, 403);
  assert.strictEqual((await new Client().req('PUT', ruta + 'pe', { version: 2, datos: nuevo })).status, 401);
});

test('el historial distingue dar de baja, reactivar y porcentajes', () => {
  const { describir } = require('../src/cambios');
  const a = { id: 'a1', name: 'Campo', value: 10 }, b = { k: 'a', it: a };
  assert.deepStrictEqual(describir({ assets: [a] }, { assets: [], bajas: [b] }), ['Dio de baja el bien «Campo»']);
  assert.deepStrictEqual(describir({ assets: [], bajas: [b] }, { assets: [a], bajas: [] }), ['Reactivó el bien «Campo»']);
  assert.deepStrictEqual(describir({ bajas: [b] }, { bajas: [] }), ['Borró definitivamente el bien «Campo»']);
  const l = Object.assign({}, a, { emo: 'Alto', lug: [{ t: 'per', p: 50 }, { t: 'soc', n: 'Sur S.A.', p: 50 }] });
  assert.match(describir({ assets: [a] }, { assets: [l] })[0], /50 % a su nombre, 50 % sociedad Sur S\.A\./);
  assert.deepStrictEqual(describir({ assets: [a] }, { assets: [a], links: [], hist: { x: 1 } }), []);
});
