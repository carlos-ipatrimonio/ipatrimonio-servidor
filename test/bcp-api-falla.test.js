'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const { open } = require('../src/db');
const { createApp } = require('../src/app');
test('si el BCP no responde, la app lo dice en palabras simples', async () => {
  const db = await open({ driver: 'sqlite', file: ':memory:' });
  const server = http.createServer(createApp({ publicUrl: 'http://127.0.0.1', env: {}, bcp: { fetchImpl: async () => { throw new Error('sin conexión.'); } } }, db, { error() {}, log() {} }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, jar = {};
  const call = async (m, p, b) => { const res = await fetch(base + p, { method: m, headers: { 'x-ipatrimonio': '1', 'content-type': 'application/json', cookie: Object.entries(jar).map(([k, v]) => k + '=' + v).join('; ') }, body: b && JSON.stringify(b) });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv.split('='); if (v) jar[k.trim()] = v; } return { status: res.status, body: await res.json() }; };
  await call('POST', '/api/auth/register', { name: 'Ana', email: 'ana@f.py', password: 'clave-segura-1' });
  const r = await call('GET', '/api/tipos-cambio/bcp');
  assert.strictEqual(r.status, 502);
  assert.match(r.body.error || r.body.message || JSON.stringify(r.body), /No se pudo traer la cotización del BCP.*a mano/);
  await new Promise(r2 => server.close(r2)); await db.close();
});
