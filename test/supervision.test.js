'use strict';
// Supervisión: los correos de SUPERVISORES ven todas las cuentas en solo lectura; nadie más puede.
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

test('el supervisor ve todas las cuentas y sus datos, sin poder cambiarlos', async () => {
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

test('el asesor abre los pasos de una cuenta; nadie más puede', async () => {
  const eva = await cuenta('Eva', 'eva@x.com');
  await eva.req('POST', '/api/modulos/1/instalar', {});
  const sup = new Client();
  assert.strictEqual((await sup.req('POST', '/api/auth/login', { email: 'supervisora@ejemplo.com', password: 'clave-segura-1' })).status, 200);
  const lista = (await sup.req('GET', '/api/supervision/cuentas')).body;
  const deEva = lista.find(c => c.administradores.some(a => a.email === 'eva@x.com'));
  assert.strictEqual(deEva.pasos, 1);
  const url = '/api/supervision/cuentas/' + encodeURIComponent(deEva.id) + '/pasos';
  assert.strictEqual((await sup.req('POST', url, { pasos: 2 })).body.pasos, 2);
  assert.strictEqual((await eva.req('GET', '/api/datos')).body.modulos, 2, 'Eva ve el paso 2 abierto');
  assert.strictEqual((await sup.req('POST', url, { pasos: 4 })).body.pasos, 4);
  for (const v of [0, 6, 'x', 1.5]) assert.strictEqual((await sup.req('POST', url, { pasos: v })).status, 400);
  assert.strictEqual((await eva.req('POST', url, { pasos: 5 })).status, 403, 'el usuario no puede abrirse pasos');
  assert.strictEqual((await sup.req('POST', '/api/supervision/cuentas/no-existe/pasos', { pasos: 2 })).status, 404);
  const h = (await eva.req('GET', '/api/datos')).body.historial;
  assert.ok(h.some(x => /Abrió el paso 2/.test(x.x)) && h.some(x => /Abrió el paso 4/.test(x.x)));
  // En su propia cuenta el supervisor instala todos los pasos.
  for (let n = 1; n <= 5; n++) assert.strictEqual((await sup.req('POST', '/api/modulos/' + n + '/instalar', {})).status, 200);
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
