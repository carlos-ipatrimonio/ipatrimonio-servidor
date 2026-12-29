'use strict';
// iPatrimonio · punto de entrada.  Uso:  npm start   (lee la configuración de .env)
const fs = require('fs');
const path = require('path');
const http = require('http');
const { open } = require('./src/db');
const { createApp, ts } = require('./src/app');

function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
loadEnv(path.join(__dirname, '.env'));
const E = process.env;
const yes = v => /^(1|si|sí|true|yes)$/i.test(String(v || ''));

const cfg = {
  env: E,
  port: Number(E.PORT || 3000),
  host: E.HOST || '0.0.0.0',
  publicUrl: E.PUBLIC_URL || 'http://localhost:' + (E.PORT || 3000),
  allowSignup: E.PERMITIR_REGISTRO === undefined ? true : yes(E.PERMITIR_REGISTRO),
  allowedDomains: (E.DOMINIOS_PERMITIDOS || '').split(',').map(s => s.trim()).filter(Boolean),
  supervisores: (E.SUPERVISORES || '').split(',').map(s => s.trim()).filter(Boolean),
  // Todos ven los cinco módulos, ya habilitados. SOLO_DIAGNOSTICO=si deja al usuario normal solo con El diagnóstico;
  // MODULOS_EN_ORDEN=si vuelve a pedir que se instalen de a uno.
  soloDiagnostico: yes(E.SOLO_DIAGNOSTICO),
  todosLosModulos: !yes(E.MODULOS_EN_ORDEN),
  google: { clientId: E.GOOGLE_CLIENT_ID, clientSecret: E.GOOGLE_CLIENT_SECRET, authUrl: E.GOOGLE_AUTH_URL, tokenUrl: E.GOOGLE_TOKEN_URL },
  db: E.DB_DRIVER === 'sqlite'
    ? { driver: 'sqlite', file: E.SQLITE_FILE || path.join(__dirname, 'datos-prueba.sqlite') }
    : { driver: 'mysql', host: E.DB_HOST || '127.0.0.1', port: Number(E.DB_PORT || 3306), user: E.DB_USER || 'ipatrimonio',
        password: E.DB_PASSWORD || '', database: E.DB_NAME || 'ipatrimonio', ssl: yes(E.DB_SSL) }
};

(async () => {
  let db;
  try { db = await open(cfg.db); }
  catch (e) {
    console.error('\n✖ No se pudo conectar a la base de datos (' + cfg.db.driver + '): ' + e.message);
    console.error('  Revise DB_HOST, DB_PORT, DB_USER, DB_PASSWORD y DB_NAME en el archivo .env.\n');
    process.exit(1);
  }
  const server = http.createServer(createApp(cfg, db));
  server.listen(cfg.port, cfg.host, () => {
    console.log('iPatrimonio en ' + cfg.publicUrl + '  ·  base: ' + db.kind + '  ·  Google: ' + (cfg.google.clientId ? 'activo' : 'no configurado'));
    const S = require('./src/seo').seoConfig(cfg);
    console.log('SEO: ' + (S.indexar ? 'los buscadores pueden indexar las páginas públicas' : 'NO se indexa (servidor de pruebas). Para publicar: PUBLIC_URL con https://, o SEO_INDEXAR=si') +
      '  ·  IA: ' + (S.entrenamiento ? 'búsqueda y entrenamiento permitidos' : 'solo búsqueda'));
  });
  // Limpieza de sesiones vencidas cada hora.
  setInterval(() => { db.run('DELETE FROM sesiones WHERE expira < ?', [ts()]).catch(() => {}); }, 3600e3).unref();
  const stop = () => server.close(() => db.close().finally(() => process.exit(0)));
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
})();
