'use strict';
// Capa de acceso a datos. En producción usa MySQL (paquete mysql2).
// Para pruebas automáticas puede usar SQLite (incluido en Node 22+) con el MISMO esquema
// y las MISMAS consultas: el esquema MySQL se traduce de forma mecánica.
const fs = require('fs');
const path = require('path');

const SCHEMA = fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.mysql.sql'), 'utf8');

function statements(sql) {
  return sql.split('\n').filter(l => !/^\s*--/.test(l)).join('\n')
    .split(';').map(s => s.trim()).filter(Boolean);
}

function toSqlite(stmt) {
  return stmt
    .replace(/\)\s*ENGINE=[^]*$/i, ')')
    .replace(/BIGINT\s+NOT NULL\s+AUTO_INCREMENT\s+PRIMARY KEY/i, 'INTEGER PRIMARY KEY AUTOINCREMENT')
    .replace(/UNIQUE KEY \w+ \(([^)]+)\)/g, 'UNIQUE ($1)')
    .replace(/,\s*\n\s*KEY \w+ \([^)]+\)/g, '');
}

async function openMysql(cfg) {
  let mysql;
  try { mysql = require('mysql2/promise'); }
  catch (e) { throw new Error('Falta el paquete mysql2. Ejecute "npm install" en la carpeta del servidor.'); }
  const pool = mysql.createPool({
    host: cfg.host, port: cfg.port, user: cfg.user, password: cfg.password, database: cfg.database,
allowPublicKeyRetrieval: true,
    charset: 'utf8mb4', dateStrings: true, connectionLimit: 10, waitForConnections: true,
    ssl: cfg.ssl ? { rejectUnauthorized: true } : undefined
  });
  const c = await pool.getConnection(); c.release(); // falla temprano si la conexión no es válida
  return {
    kind: 'mysql',
    async all(sql, p = []) { const [rows] = await pool.query(sql, p); return rows; },
    async get(sql, p = []) { const [rows] = await pool.query(sql, p); return rows[0] || null; },
    async run(sql, p = []) { const [r] = await pool.query(sql, p); return { changes: r.affectedRows, insertId: r.insertId }; },
    // Todo o nada: si algo falla, no queda un cambio sin su registro.
    async tx(fn) {
      const cn = await pool.getConnection();
      try {
        await cn.beginTransaction();
        const out = await fn({ async run(sql, p = []) { const [r] = await cn.query(sql, p); return { changes: r.affectedRows }; } });
        await cn.commit(); return out;
      } catch (e) { try { await cn.rollback(); } catch (x) {} throw e; } finally { cn.release(); }
    },
    async migrate() { for (const s of statements(SCHEMA)) await pool.query(s); },
    async close() { await pool.end(); }
  };
}

function openSqlite(file) {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(file || ':memory:');
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  const norm = p => p.map(v => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v));
  return {
    kind: 'sqlite',
    async all(sql, p = []) { return db.prepare(sql).all(...norm(p)); },
    async get(sql, p = []) { return db.prepare(sql).get(...norm(p)) || null; },
    async run(sql, p = []) { const r = db.prepare(sql).run(...norm(p)); return { changes: Number(r.changes), insertId: Number(r.lastInsertRowid) }; },
    async tx(fn) {
      db.exec('BEGIN');
      try { const out = await fn(this); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    async migrate() { for (const s of statements(SCHEMA)) db.exec(toSqlite(s)); },
    async close() { db.close(); }
  };
}

async function open(cfg) {
  const db = cfg.driver === 'sqlite' ? openSqlite(cfg.file) : await openMysql(cfg);
  await db.migrate();
  return db;
}

module.exports = { open, toSqlite, statements, SCHEMA };
