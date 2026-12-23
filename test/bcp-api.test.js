'use strict';
// Botón «Traer cotización del BCP»: el servidor lee la planilla del BCP y la devuelve sin guardar (npm test).
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { open } = require('../src/db');
const { createApp } = require('../src/app');
const HTML = fs.readFileSync(path.join(__dirname, 'fixtures', 'bcp-monedas.html'), 'utf8');

let server, db, base, llamadas = 0, falla = false;
async function req(jar, method, p, body) {
  const res = await fetch(base + p, { method, headers: { 'x-ipatrimonio': '1', 'content-type': 'application/json', cookie: Object.entries(jar).map(([k, v]) => k + '=' + v).join('; ') }, body: body === undefined ? undefined : JSON.stringify(body) });
  for (const c of (res.headers.getSetCookie ? res.headers.getSetCookie() : [])) { const [kv] = c.split(';'); const [k, v] = kv.split('='); if (v) jar[k.trim()] = v; }
  return { status: res.status, body: await res.json().catch(() => null) };
}
test.before(async () => {
  db = await open({ driver: 'sqlite', file: ':memory:' });
  const fetchImpl = async () => { llamadas++; if (falla) throw new Error('sin conexión'); return { ok: true, text: async () => HTML }; };
  server = http.createServer(createApp({ publicUrl: 'http://127.0.0.1', env: {}, bcp: { fetchImpl } }, db, { error() {}, log() {} }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(async () => { await new Promise(r => server.close(r)); await db.close(); });

test('trae la planilla del BCP, la guarda 30 minutos y no cambia nada hasta que se guarde', async () => {
  const a = {}, l = {};
  assert.strictEqual((await req(a, 'GET', '/api/tipos-cambio/bcp')).status, 401);
  assert.strictEqual((await req(a, 'POST', '/api/auth/register', { name: 'Ana', email: 'ana@bcp.py', password: 'clave-segura-1' })).status, 200);
  let r = await req(a, 'GET', '/api/tipos-cambio/bcp');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.fecha, '2026-12-18');
  assert.strictEqual(r.body.fuente, 'BCP');
  assert.strictEqual(r.body.tasas.USD, 6241.03);
  assert.strictEqual(r.body.tasas.EUR, 6661.68);
  // no guardó nada en los tipos de cambio de la organización
  assert.deepStrictEqual((await req(a, 'GET', '/api/datos')).body.tiposCambio, []);
  // la segunda consulta usa la copia guardada (no vuelve a llamar al BCP)
  falla = true;
  r = await req(a, 'GET', '/api/tipos-cambio/bcp');
  assert.strictEqual(r.status, 200); assert.strictEqual(llamadas, 1);
  // un lector no puede usarlo
  assert.strictEqual((await req(a, 'POST', '/api/usuarios', { name: 'Leo', email: 'leo@bcp.py', role: 'Lector', password: 'clave-segura-3' })).status, 200);
  assert.strictEqual((await req(l, 'POST', '/api/auth/login', { email: 'leo@bcp.py', password: 'clave-segura-3' })).status, 200);
  assert.strictEqual((await req(l, 'GET', '/api/tipos-cambio/bcp')).status, 403);
});
