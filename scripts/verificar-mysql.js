'use strict';
// Verifica la conexión REAL con MySQL y que los datos persistan:
//   npm run verificar-mysql
// 1) conecta con los datos de .env  2) crea/actualiza las tablas  3) escribe un registro de prueba
// 4) cierra la conexión y abre una NUEVA (como si el servidor se reiniciara)  5) lee el registro
// 6) lo edita y lo elimina  7) borra todo lo de prueba.  No toca los datos reales.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { open } = require('../src/db');
const { ts } = require('../src/app');

const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) for (const l of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
}
const E = process.env;
const cfg = { driver: 'mysql', host: E.DB_HOST || '127.0.0.1', port: Number(E.DB_PORT || 3306), user: E.DB_USER || 'ipatrimonio',
  password: E.DB_PASSWORD || '', database: E.DB_NAME || 'ipatrimonio', ssl: /^(1|si|sí|true)$/i.test(E.DB_SSL || ''), allowPublicKeyRetrieval: true };
const ok = m => console.log('  ✔ ' + m);

(async () => {
  console.log('Verificando MySQL en ' + cfg.user + '@' + cfg.host + ':' + cfg.port + '/' + cfg.database + '\n');
  const org = 'o_verif_' + crypto.randomBytes(4).toString('hex'), uid = 'u_verif_' + crypto.randomBytes(4).toString('hex');
  let db = await open(cfg);
  ok('conexión correcta y tablas creadas o ya existentes');
  const v = await db.get('SELECT VERSION() AS v'); ok('versión del servidor: ' + v.v);
  for (const t of ['organizaciones', 'usuarios', 'sesiones', 'oauth_estados', 'patrimonios', 'historial', 'preferencias'])
    if (!(await db.get('SELECT COUNT(*) AS n FROM ' + t))) throw new Error('falta la tabla ' + t);
  ok('las 7 tablas responden');
  await db.run('INSERT INTO organizaciones (id, nombre, creado) VALUES (?,?,?)', [org, 'Verificación', ts()]);
  await db.run('INSERT INTO usuarios (id, org_id, email, nombre, rol, alta) VALUES (?,?,?,?,?,?)', [uid, org, uid + '@verificacion.local', 'Prueba ñandú', 'Administrador', ts()]);
  const datos = { name: 'Patrimonio de verificación ñ €', assets: [{ id: 'a1', name: 'Casa', value: 123456789 }] };
  await db.run('INSERT INTO patrimonios (org_id, id, nombre, datos, version, creado, actualizado) VALUES (?,?,?,?,1,?,?)', [org, 'p1', datos.name, JSON.stringify(datos), ts(), ts()]);
  ok('registro de prueba escrito');
  await db.close();
  db = await open(cfg); // conexión nueva = como después de reiniciar
  const r = await db.get('SELECT datos, version FROM patrimonios WHERE org_id=? AND id=?', [org, 'p1']);
  if (!r || JSON.parse(r.datos).assets[0].value !== 123456789 || JSON.parse(r.datos).name !== datos.name) throw new Error('el registro no persistió igual');
  ok('después de reconectar, el registro sigue ahí (acentos y símbolos intactos)');
  const u = await db.run('UPDATE patrimonios SET datos=?, version=version+1 WHERE org_id=? AND id=? AND version=1', [JSON.stringify({ name: 'editado' }), org, 'p1']);
  if (u.changes !== 1) throw new Error('la edición no se aplicó');
  ok('edición con control de versión');
  await db.run('DELETE FROM patrimonios WHERE org_id=? AND id=?', [org, 'p1']);
  if (await db.get('SELECT id FROM patrimonios WHERE org_id=?', [org])) throw new Error('la eliminación no se aplicó');
  ok('eliminación');
  await db.run('DELETE FROM organizaciones WHERE id=?', [org]);
  if (await db.get('SELECT id FROM usuarios WHERE id=?', [uid])) throw new Error('las claves foráneas (borrado en cascada) no funcionan');
  ok('claves foráneas y borrado en cascada; datos de prueba eliminados');
  await db.close();
  console.log('\nMySQL listo para iPatrimonio.');
})().catch(e => { console.error('\n  ✖ ' + e.message + '\n'); process.exit(1); });
