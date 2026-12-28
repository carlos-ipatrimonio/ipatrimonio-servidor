'use strict';
// Instalación de los cinco módulos: siempre en orden, por organización, y sin quitarle nada a quien ya usaba la app.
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
  server.on('request', createApp({ publicUrl: base }, db, { error() {}, log() {} }));
});
test.after(async () => { await new Promise(r => server.close(r)); await db.close(); });

class Client {
  async req(method, p, body) {
    const r = await fetch(base + p, { method, redirect: 'manual', headers: { 'x-ipatrimonio': '1', 'content-type': 'application/json', cookie: this.cookie || '' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const c = r.headers.getSetCookie()[0]; if (c) this.cookie = c.split(';')[0];
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
    return { status: r.status, body: j, headers: r.headers };
  }
  inst(n) { return this.req('POST', '/api/modulos/' + n + '/instalar', {}); }
  async tiene() { return (await this.req('GET', '/api/datos')).body.modulos; }
}
async function cuenta(email) {
  const c = new Client();
  assert.strictEqual((await c.req('POST', '/api/auth/register', { name: 'Prueba', email, password: 'clave-segura-1' })).status, 200);
  return c;
}

test('una cuenta nueva empieza sin módulos; el usuario instala solo el 1 y del 2 en adelante los abre el asesor', async () => {
  const c = await cuenta('orden@x.com');
  assert.strictEqual(await c.tiene(), 0);
  for (let n = 2; n <= 5; n++) {
    const r = await c.inst(n);
    assert.strictEqual(r.status, 403, `el ${n} no debe instalarlo el usuario`);
    assert.strictEqual(r.body.asesor, true);
  }
  const r = await c.inst(1);
  assert.strictEqual(r.status, 200); assert.strictEqual(r.body.modulos, 1);
  assert.strictEqual((await c.inst(2)).status, 403);
  assert.match((await c.inst(2)).body.error, /asesor/);
  assert.strictEqual(await c.tiene(), 1);
});

test('repetir una instalación no cambia nada ni la anota dos veces', async () => {
  const c = await cuenta('repetir@x.com');
  await c.inst(1); await c.inst(1);
  assert.deepStrictEqual((await c.inst(1)).body, { modulos: 1 });
  const h = (await c.req('GET', '/api/datos')).body.historial.filter(x => /^Instaló el módulo/.test(x.x));
  assert.strictEqual(h.length, 1);
});

test('módulos inexistentes, sin sesión y roles de lectura se rechazan', async () => {
  const c = await cuenta('roles@x.com');
  for (const n of ['0', '6', '1.5', 'x']) assert.strictEqual((await c.inst(n)).status, 404);
  assert.strictEqual((await new Client().inst(1)).status, 401);
  await c.req('POST', '/api/usuarios', { name: 'Lector', email: 'lector@x.com', role: 'Lector', password: 'clave-segura-1' });
  const l = new Client(); await l.req('POST', '/api/auth/login', { email: 'lector@x.com', password: 'clave-segura-1' });
  assert.strictEqual((await l.inst(1)).status, 403);
  await c.inst(1);
  assert.strictEqual(await l.tiene(), 1, 'toda la organización comparte los módulos');
});

test('cada organización tiene sus propios módulos', async () => {
  const a = await cuenta('a@x.com'), b = await cuenta('b@x.com');
  await a.inst(1);
  assert.strictEqual(await b.tiene(), 0);
});

test('las cuentas anteriores a esta función conservan los cinco módulos', async () => {
  const c = await cuenta('vieja@x.com');
  const u = await db.get('SELECT org_id FROM usuarios WHERE email=?', ['vieja@x.com']);
  await db.run('DELETE FROM org_modulos WHERE org_id=?', [u.org_id]); // así queda una organización creada antes
  assert.strictEqual(await c.tiene(), 5);
  assert.strictEqual((await c.inst(5)).status, 200);
});

test('cada módulo tiene su enlace', async () => {
  const c = new Client();
  for (let n = 1; n <= 5; n++) {
    const r = await c.req('GET', '/instalar/' + n);
    assert.strictEqual(r.status, 302); assert.strictEqual(r.headers.get('location'), '/?instalar=' + n);
  }
  assert.strictEqual((await c.req('GET', '/instalar/6')).status, 404);
});
