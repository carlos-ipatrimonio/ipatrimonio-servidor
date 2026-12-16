'use strict';
// Pruebas de extremo a extremo del servidor: autenticación (contraseña y Google simulado),
// sesión persistente, cierre de sesión, guardado real, aislamiento por usuario, roles,
// conflictos de versión y persistencia después de reiniciar el servidor.
// Usa SQLite en un archivo temporal con el MISMO esquema y consultas que MySQL.
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const os = require('os');
const fs = require('fs');
const path = require('path');
const { open } = require('../src/db');
const { createApp } = require('../src/app');

const FILE = path.join(os.tmpdir(), 'ipat-test-' + process.pid + '.sqlite');
const quiet = { error() {}, log() {} };
let fakeGoogle, fakeClaims = {}, server, db, base;

function listen(handler) { return new Promise(r => { const s = http.createServer(handler); s.listen(0, '127.0.0.1', () => r(s)); }); }
async function start() {
  db = await open({ driver: 'sqlite', file: FILE });
  const port = 0;
  server = http.createServer();
  await new Promise(r => server.listen(port, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
  const g = 'http://127.0.0.1:' + fakeGoogle.address().port;
  server.on('request', createApp({ publicUrl: base, google: { clientId: 'cid-test', clientSecret: 'sec-test', authUrl: g + '/auth', tokenUrl: g + '/token' } }, db, quiet));
}
async function stop() { await new Promise(r => server.close(r)); await db.close(); }

class Client {
  constructor() { this.jar = {}; }
  cookie() { return Object.entries(this.jar).map(([k, v]) => k + '=' + v).join('; '); }
  store(res) {
    const sc = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const c of sc) { const [kv, ...attrs] = c.split(';'); const [k, v] = kv.split('='); if (/max-age=0/i.test(attrs.join(';')) || !v) delete this.jar[k.trim()]; else this.jar[k.trim()] = v; this.last = c; }
  }
  async req(method, p, body, headers = {}) {
    const res = await fetch(base + p, { method, redirect: 'manual', headers: Object.assign({ 'x-ipatrimonio': '1', 'content-type': 'application/json', cookie: this.cookie() }, headers),
      body: body === undefined ? undefined : JSON.stringify(body) });
    this.store(res);
    const t = await res.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
    return { status: res.status, body: j, headers: res.headers };
  }
}

test.before(async () => {
  try { fs.unlinkSync(FILE); } catch (e) {}
  // Google simulado: endpoint de token que devuelve un id_token con los datos que fije la prueba.
  fakeGoogle = await listen((req, res) => {
    let b = ''; req.on('data', c => b += c); req.on('end', () => {
      const q = new URLSearchParams(b);
      if (q.get('client_secret') !== 'sec-test' || q.get('code') !== 'codigo-ok' || !q.get('code_verifier')) { res.writeHead(400); return res.end('{"error":"invalid_grant"}'); }
      const payload = Buffer.from(JSON.stringify(fakeClaims)).toString('base64url');
      res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ id_token: 'x.' + payload + '.y', access_token: 'a' }));
    });
  });
  await start();
});
test.after(async () => { await stop(); fakeGoogle.close(); try { fs.unlinkSync(FILE); } catch (e) {} });

async function googleLogin(c, claims, keep = 1) {
  const r1 = await c.req('GET', '/auth/google?keep=' + keep);
  assert.strictEqual(r1.status, 302);
  const loc = new URL(r1.headers.get('location'));
  for (const k of ['client_id', 'redirect_uri', 'state', 'nonce', 'code_challenge']) assert.ok(loc.searchParams.get(k), 'falta ' + k);
  assert.strictEqual(loc.searchParams.get('code_challenge_method'), 'S256');
  assert.strictEqual(loc.searchParams.get('redirect_uri'), base + '/auth/google/callback');
  fakeClaims = Object.assign({ iss: 'https://accounts.google.com', aud: 'cid-test', exp: Date.now() / 1000 + 3600, nonce: loc.searchParams.get('nonce'), email_verified: true }, claims);
  return c.req('GET', '/auth/google/callback?code=codigo-ok&state=' + loc.searchParams.get('state'));
}

const A = new Client(), B = new Client();

test('registro con correo y contraseña crea sesión e identifica al usuario', async () => {
  const r = await A.req('POST', '/api/auth/register', { name: 'Ana Pérez', email: 'Ana@Gmail.com', password: 'clave-segura-1', keep: true });
  assert.strictEqual(r.status, 200);
  assert.match(A.last, /HttpOnly/); assert.match(A.last, /SameSite=Lax/); assert.match(A.last, /Max-Age=2592000/);
  const me = await A.req('GET', '/api/auth/me');
  assert.strictEqual(me.body.usuario.email, 'ana@gmail.com');
  assert.strictEqual(me.body.usuario.role, 'Administrador');
});

test('la contraseña se guarda con scrypt, nunca en texto', async () => {
  const u = await db.get('SELECT pass_hash FROM usuarios WHERE email=?', ['ana@gmail.com']);
  assert.match(u.pass_hash, /^scrypt\$/); assert.ok(!u.pass_hash.includes('clave-segura-1'));
});

test('correo repetido y contraseña corta se rechazan', async () => {
  const c = new Client();
  assert.strictEqual((await c.req('POST', '/api/auth/register', { name: 'X', email: 'ana@gmail.com', password: 'otra-clave-9' })).status, 409);
  assert.strictEqual((await c.req('POST', '/api/auth/register', { name: 'X', email: 'x@y.com', password: 'corta' })).status, 400);
});

test('crear, editar y eliminar patrimonios se guarda en la base', async () => {
  let r = await A.req('PUT', '/api/patrimonios/p100', { version: 0, datos: { name: 'Familia Pérez', assets: [{ id: 'a1', name: 'Casa', value: 100 }], liabs: [] } });
  assert.deepStrictEqual(r.body, { version: 1 });
  r = await A.req('PUT', '/api/patrimonios/p100', { version: 1, datos: { name: 'Familia Pérez', assets: [{ id: 'a1', name: 'Casa', value: 250 }], liabs: [] } });
  assert.deepStrictEqual(r.body, { version: 2 });
  await A.req('PUT', '/api/patrimonios/p200', { version: 0, datos: { name: 'Temporal', assets: [], liabs: [] } });
  assert.strictEqual((await A.req('DELETE', '/api/patrimonios/p200')).status, 200);
  const row = await db.get('SELECT datos, version FROM patrimonios WHERE id=?', ['p100']);
  assert.strictEqual(JSON.parse(row.datos).assets[0].value, 250); assert.strictEqual(Number(row.version), 2);
  assert.strictEqual(await db.get('SELECT id FROM patrimonios WHERE id=?', ['p200']), null);
  r = await A.req('POST', '/api/historial', { entradas: [{ fecha: new Date().toISOString(), x: 'Dio de alta el activo «Casa»', p: 'Familia Pérez' }] });
  assert.strictEqual(r.status, 200);
});

test('edición simultánea: la versión vieja recibe 409 con la versión actual', async () => {
  const r = await A.req('PUT', '/api/patrimonios/p100', { version: 1, datos: { name: 'Familia Pérez', assets: [], liabs: [] } });
  assert.strictEqual(r.status, 409); assert.strictEqual(r.body.actual.version, 2);
});

test('cierre de sesión invalida la sesión en el servidor', async () => {
  const c = new Client();
  await c.req('POST', '/api/auth/login', { email: 'ana@gmail.com', password: 'clave-segura-1', keep: false });
  assert.ok(!/Max-Age/.test(c.last), 'sin "mantener" la cookie es de sesión del navegador');
  const stolen = c.cookie();
  assert.strictEqual((await c.req('GET', '/api/auth/me')).status, 200);
  assert.strictEqual((await c.req('POST', '/api/auth/logout', {})).status, 200);
  assert.match(c.last, /Max-Age=0/);
  const again = await fetch(base + '/api/auth/me', { headers: { cookie: stolen } });
  assert.strictEqual(again.status, 401, 'la cookie anterior ya no sirve');
});

test('contraseña incorrecta y límite de intentos', async () => {
  const c = new Client();
  for (let i = 0; i < 5; i++) assert.strictEqual((await c.req('POST', '/api/auth/login', { email: 'ana@gmail.com', password: 'mala' })).status, 401);
  assert.strictEqual((await c.req('POST', '/api/auth/login', { email: 'ana@gmail.com', password: 'clave-segura-1' })).status, 429);
});

test('protección CSRF: sin el encabezado propio o desde otro origen se rechaza', async () => {
  const r1 = await A.req('PUT', '/api/patrimonios/p100', { version: 2, datos: { name: 'x' } }, { 'x-ipatrimonio': '' });
  assert.strictEqual(r1.status, 403);
  const r2 = await A.req('PUT', '/api/patrimonios/p100', { version: 2, datos: { name: 'x' } }, { origin: 'https://sitio-malicioso.com' });
  assert.strictEqual(r2.status, 403);
});

test('Google: primer ingreso crea la cuenta con el correo de Google y sesión persistente', async () => {
  const r = await googleLogin(B, { sub: 'g-123', email: 'Bruno.Gomez@gmail.com', name: 'Bruno Gómez' });
  assert.strictEqual(r.status, 302); assert.strictEqual(r.headers.get('location'), '/');
  assert.match(B.last, /Max-Age=2592000/);
  const me = await B.req('GET', '/api/auth/me');
  assert.strictEqual(me.body.usuario.email, 'bruno.gomez@gmail.com');
  assert.strictEqual(me.body.usuario.name, 'Bruno Gómez');
  assert.strictEqual(me.body.usuario.google, true);
});

test('Google: el segundo ingreso reconoce al mismo usuario (no duplica)', async () => {
  const c = new Client();
  await googleLogin(c, { sub: 'g-123', email: 'bruno.gomez@gmail.com', name: 'Bruno' });
  const me = await c.req('GET', '/api/auth/me'), me0 = await B.req('GET', '/api/auth/me');
  assert.strictEqual(me.body.usuario.id, me0.body.usuario.id);
  const n = await db.get('SELECT COUNT(*) AS n FROM usuarios WHERE email=?', ['bruno.gomez@gmail.com']);
  assert.strictEqual(Number(n.n), 1);
});

test('Google: cuenta existente con el mismo correo se vincula', async () => {
  const c = new Client();
  await googleLogin(c, { sub: 'g-ana', email: 'ana@gmail.com', name: 'Ana' });
  const me = await c.req('GET', '/api/auth/me');
  assert.strictEqual(me.body.usuario.email, 'ana@gmail.com'); assert.strictEqual(me.body.usuario.google, true);
  const d = await c.req('GET', '/api/datos');
  assert.ok(d.body.patrimonios.some(p => p.id === 'p100'), 've sus propios datos');
});

test('Google: token con nonce, audiencia o correo no verificado se rechaza', async () => {
  for (const bad of [{ nonce: 'otro' }, { aud: 'otra-app' }, { email_verified: false }, { exp: 1 }]) {
    const c = new Client();
    const r1 = await c.req('GET', '/auth/google');
    const st = new URL(r1.headers.get('location')).searchParams;
    fakeClaims = Object.assign({ iss: 'https://accounts.google.com', aud: 'cid-test', exp: Date.now() / 1000 + 3600, nonce: st.get('nonce'), email_verified: true, sub: 'g-x', email: 'x@gmail.com' }, bad);
    const r = await c.req('GET', '/auth/google/callback?code=codigo-ok&state=' + st.get('state'));
    assert.match(r.headers.get('location'), /\?error=google_/);
    assert.strictEqual((await c.req('GET', '/api/auth/me')).status, 401);
  }
  const c = new Client();
  const r = await c.req('GET', '/auth/google/callback?code=codigo-ok&state=inventado');
  assert.match(r.headers.get('location'), /error=google_estado/);
});

test('cada usuario tiene sus propios registros (aislamiento)', async () => {
  const d = await B.req('GET', '/api/datos');
  assert.strictEqual(d.body.patrimonios.length, 0, 'Bruno no ve los datos de Ana');
  await B.req('PUT', '/api/patrimonios/p100', { version: 0, datos: { name: 'Empresa Gómez', assets: [], liabs: [] } });
  const a = await A.req('GET', '/api/datos');
  assert.strictEqual(a.body.patrimonios.find(p => p.id === 'p100').datos.name, 'Familia Pérez', 'mismo id, espacios separados');
  assert.strictEqual(a.body.usuarios.some(u => u.email === 'bruno.gomez@gmail.com'), false);
});

test('roles: un Lector agregado por el administrador puede leer pero no modificar', async () => {
  const r = await A.req('POST', '/api/usuarios', { name: 'Luis Lector', email: 'luis@empresa.com', role: 'Lector', password: 'lector-1234' });
  assert.strictEqual(r.status, 200);
  const L = new Client();
  await L.req('POST', '/api/auth/login', { email: 'luis@empresa.com', password: 'lector-1234' });
  const d = await L.req('GET', '/api/datos');
  assert.ok(d.body.patrimonios.some(p => p.datos.name === 'Familia Pérez'), 've los datos del espacio de Ana');
  assert.strictEqual((await L.req('PUT', '/api/patrimonios/p100', { version: 2, datos: { name: 'hack' } })).status, 403);
  assert.strictEqual((await L.req('POST', '/api/usuarios', { name: 'z', email: 'z@z.com', role: 'Administrador', password: '12345678' })).status, 403);
  assert.strictEqual((await A.req('DELETE', '/api/usuarios/' + r.body.id)).status, 200);
  assert.strictEqual((await L.req('GET', '/api/auth/me')).status, 401, 'al borrar el usuario se cierran sus sesiones');
});

test('no se puede dejar el espacio sin administrador', async () => {
  const me = await A.req('GET', '/api/auth/me');
  const r = await A.req('PUT', '/api/usuarios/' + me.body.usuario.id, { name: 'Ana Pérez', email: 'ana@gmail.com', role: 'Analista' });
  assert.strictEqual(r.status, 400);
});

test('los datos y la sesión siguen después de REINICIAR el servidor', async () => {
  await A.req('PUT', '/api/preferencias', { datos: { pais: 'Paraguay', auto: true, modo: 'ind' } });
  await stop();
  await start(); // misma base, proceso nuevo del servidor
  const me = await A.req('GET', '/api/auth/me');
  assert.strictEqual(me.status, 200, 'la sesión "mantener iniciada" sobrevive al reinicio');
  const d = await A.req('GET', '/api/datos');
  const p = d.body.patrimonios.find(x => x.id === 'p100');
  assert.strictEqual(p.datos.assets[0].value, 250); assert.strictEqual(p.version, 2);
  assert.ok(d.body.historial.some(h => /Casa/.test(h.x)));
  assert.strictEqual(d.body.preferencias.modo, 'ind');
  const c = new Client();
  await c.req('POST', '/api/auth/login', { email: 'bruno.gomez@gmail.com', password: 'x' }).catch(() => {});
  await googleLogin(c, { sub: 'g-123', email: 'bruno.gomez@gmail.com', name: 'Bruno' });
  const db2 = await c.req('GET', '/api/datos');
  assert.strictEqual(db2.body.patrimonios[0].datos.name, 'Empresa Gómez');
});

test('el esquema MySQL se traduce completo (todas las tablas)', async () => {
  const rows = await db.all("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name");
  const names = rows.map(r => r.name);
  for (const t of ['organizaciones', 'usuarios', 'sesiones', 'oauth_estados', 'patrimonios', 'historial', 'preferencias']) assert.ok(names.includes(t), t);
});
