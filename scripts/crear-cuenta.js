'use strict';
// iPatrimonio · crea una cuenta de administrador directamente en la base de datos (lee la configuración de .env).
// Uso:   npm run crear-cuenta -- correo@ejemplo.com "Nombre Apellido" [contraseña]
// Si no escribe contraseña, se genera una segura y se muestra en pantalla (cámbiela después en Configuración).
// Si el correo ya existe, solo le pone la contraseña nueva (sirve para recuperar el acceso).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { open } = require('../src/db');
const { hashPassword, ts } = require('../src/app');

const ROOT = path.join(__dirname, '..');
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
const E = process.env;
const yes = v => /^(1|si|sí|true|yes)$/i.test(String(v || ''));
const dbCfg = E.DB_DRIVER === 'sqlite'
  ? { driver: 'sqlite', file: E.SQLITE_FILE || path.join(ROOT, 'datos-prueba.sqlite') }
  : { driver: 'mysql', host: E.DB_HOST || '127.0.0.1', port: Number(E.DB_PORT || 3306), user: E.DB_USER || 'ipatrimonio',
      password: E.DB_PASSWORD || '', database: E.DB_NAME || 'ipatrimonio', ssl: yes(E.DB_SSL) };

const [emailArg, nameArg, pwArg] = process.argv.slice(2);
const email = String(emailArg || '').trim().toLowerCase();
const name = String(nameArg || '').trim().slice(0, 120) || email.split('@')[0];
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('\nUso:  npm run crear-cuenta -- correo@ejemplo.com "Nombre Apellido" [contraseña]\n');
  process.exit(1);
}
// Contraseña legible: sin letras que se confunden (l, 1, O, 0).
function generar() {
  const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (const b of crypto.randomBytes(12)) s += abc[b % abc.length];
  return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8, 12);
}
const pw = pwArg || generar();
if (pw.length < 8) { console.error('\nLa contraseña debe tener al menos 8 caracteres.\n'); process.exit(1); }

(async () => {
  let db;
  try { db = await open(dbCfg); }
  catch (e) {
    console.error('\n✖ No se pudo conectar a la base de datos (' + dbCfg.driver + '): ' + e.message);
    console.error('  Revise DB_HOST, DB_PORT, DB_USER, DB_PASSWORD y DB_NAME en el archivo .env.\n');
    process.exit(1);
  }
  try {
    const now = ts(), hash = hashPassword(pw);
    const u = await db.get('SELECT id, nombre FROM usuarios WHERE email=?', [email]);
    if (u) {
      await db.run('UPDATE usuarios SET pass_hash=? WHERE id=?', [hash, u.id]);
      await db.run('DELETE FROM sesiones WHERE usuario_id=?', [u.id]).catch(() => {});
      console.log('\n✔ La cuenta ya existía (' + u.nombre + '). Se le puso la contraseña nueva.');
    } else {
      const org = 'o_' + crypto.randomBytes(12).toString('hex'), uid = 'u_' + crypto.randomBytes(12).toString('hex');
      await db.run('INSERT INTO organizaciones (id, nombre, creado) VALUES (?,?,?)', [org, 'Espacio de ' + name, now]);
      await db.run('INSERT INTO usuarios (id, org_id, email, nombre, rol, pass_hash, google_sub, alta) VALUES (?,?,?,?,?,?,?,?)',
        [uid, org, email, name, 'Administrador', hash, null, now]);
      console.log('\n✔ Cuenta creada (Administrador).');
    }
    console.log('  Correo:      ' + email);
    console.log('  Contraseña:  ' + pw);
    console.log('  Ingrese en ' + (E.PUBLIC_URL || 'http://localhost:' + (E.PORT || 3000)) + ' con «Iniciar sesión».\n');
  } catch (e) {
    console.error('\n✖ No se pudo crear la cuenta: ' + e.message + '\n');
    process.exitCode = 1;
  } finally {
    await db.close();
  }
})();
