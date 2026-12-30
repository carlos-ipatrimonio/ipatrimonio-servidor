'use strict';
// iPatrimonio · servidor HTTP + API. Sin frameworks: solo módulos de Node y mysql2.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');
const zlib = require('zlib');
const { createSeo } = require('./seo');
const { traerBcp, BCP_URL } = require('./bcp');
const { describir } = require('./cambios');
const { createAgentes } = require('./agentes');

const ROLES = ['Administrador', 'Analista', 'Lector', 'Auditor'];
const WRITE_ROLES = new Set(['Administrador', 'Analista']);
const COOKIE = 'ipat_sesion';
const DAY = 864e5;
const SESION_RECORDAR = 30 * DAY;   // "Mantener la sesión iniciada": 30 días, se renueva al usar la app
const SESION_CORTA = 12 * DAY / 24; // sin "mantener": 12 horas y la cookie se borra al cerrar el navegador
const MAX_BODY = 15 * 1024 * 1024;
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------- utilidades ----------
const pad = (n, l = 2) => String(n).padStart(l, '0');
function ts(d = new Date()) {
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + ' ' +
    pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()) + '.' + pad(d.getUTCMilliseconds(), 3);
}
function parseTs(s) { return new Date(String(s).replace(' ', 'T') + 'Z'); }
const rid = (p, n = 12) => p + crypto.randomBytes(n).toString('hex');
const b64u = b => Buffer.from(b).toString('base64url');
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');

function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return 'scrypt$16384$8$1$' + salt.toString('base64') + '$' + key.toString('base64');
}
function checkPassword(pw, stored) {
  if (!stored || !stored.startsWith('scrypt$')) return false;
  const [, N, r, p, s, k] = stored.split('$');
  const key = Buffer.from(k, 'base64');
  const got = crypto.scryptSync(pw, Buffer.from(s, 'base64'), key.length, { N: +N, r: +r, p: +p });
  return crypto.timingSafeEqual(key, got);
}
const DUMMY_HASH = hashPassword(crypto.randomBytes(8).toString('hex'));

function parseCookies(h) {
  const o = {};
  String(h || '').split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return o;
}

class HttpError extends Error { constructor(status, msg, extra) { super(msg); this.status = status; this.extra = extra; } }
const fail = (s, m, x) => { throw new HttpError(s, m, x); };

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg' };

function createApp(cfg, db, log = console) {
  const seo = createSeo(cfg);
  let portada = null; // index.html con las etiquetas SEO ya insertadas
  const publicDir = cfg.publicDir || path.join(__dirname, '..', 'public');
  const baseUrl = String(cfg.publicUrl || 'http://localhost:' + (cfg.port || 3000)).replace(/\/+$/, '');
  const secureCookie = baseUrl.startsWith('https://');
  const google = cfg.google && cfg.google.clientId && cfg.google.clientSecret ? {
    clientId: cfg.google.clientId, clientSecret: cfg.google.clientSecret,
    authUrl: cfg.google.authUrl || 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: cfg.google.tokenUrl || 'https://oauth2.googleapis.com/token',
    redirectUri: baseUrl + '/auth/google/callback'
  } : null;
  const allowSignup = cfg.allowSignup !== false;
  // Cotización del BCP: se guarda 30 minutos para no consultar al banco en cada clic.
  const bcpCfg = Object.assign({ url: (cfg.env && cfg.env.BCP_URL) || BCP_URL }, cfg.bcp || {});
  let bcpCache = null;
  const agentes = createAgentes(cfg.env, cfg.agentes, log);
  const domains = (cfg.allowedDomains || []).map(d => d.toLowerCase());
  // Supervisores: correos (variable SUPERVISORES) que pueden VER todas las cuentas y corregir sus datos.
  // Nunca actúan como el usuario: cada cambio queda en el historial a nombre del supervisor.
  const supervisores = new Set((cfg.supervisores || []).map(s => String(s).trim().toLowerCase()).filter(Boolean));
  const isSup = u => !!u && supervisores.has(String(u.email || '').toLowerCase());
  function needSup(u) { if (!isSup(u)) fail(403, 'Solo un supervisor puede ver otras cuentas.'); }
  const attempts = new Map(); // límite de intentos de contraseña: clave ip|correo

  // ---------- respuesta ----------
  function headers(res, extra) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
    if (secureCookie) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    if (extra) Object.keys(extra).forEach(k => res.setHeader(k, extra[k]));
  }
  function json(res, status, obj) {
    const body = JSON.stringify(obj);
    headers(res, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' });
    res.writeHead(status); res.end(body);
  }
  function redirect(res, to) { headers(res, { Location: to, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }); res.writeHead(302); res.end(); }
  function setSessionCookie(res, token, keep) {
    const parts = [COOKIE + '=' + token, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
    if (keep) parts.push('Max-Age=' + Math.floor(SESION_RECORDAR / 1000));
    if (secureCookie) parts.push('Secure');
    res.setHeader('Set-Cookie', parts.join('; '));
  }
  function clearSessionCookie(res) {
    res.setHeader('Set-Cookie', COOKIE + '=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' + (secureCookie ? '; Secure' : ''));
  }

  async function readBody(req) {
    return new Promise((resolve, reject) => {
      let size = 0; const chunks = [];
      req.on('data', c => { size += c.length; if (size > MAX_BODY) { reject(new HttpError(413, 'Los datos enviados son demasiado grandes.')); req.destroy(); } else chunks.push(c); });
      req.on('end', () => {
        if (!chunks.length) return resolve({});
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (e) { reject(new HttpError(400, 'JSON inválido.')); }
      });
      req.on('error', reject);
    });
  }

  // ---------- sesiones ----------
  async function createSession(res, user, keep, agent) {
    const token = b64u(crypto.randomBytes(32));
    const now = Date.now();
    await db.run('INSERT INTO sesiones (token_hash, usuario_id, recordar, creado, expira, agente) VALUES (?,?,?,?,?,?)',
      [sha256(token), user.id, keep ? 1 : 0, ts(new Date(now)), ts(new Date(now + (keep ? SESION_RECORDAR : SESION_CORTA))), String(agent || '').slice(0, 250)]);
    await db.run('UPDATE usuarios SET ultimo_acceso=? WHERE id=?', [ts(), user.id]);
    setSessionCookie(res, token, keep);
  }
  async function currentUser(req, res) {
    const token = parseCookies(req.headers.cookie)[COOKIE];
    if (!token) return null;
    const s = await db.get('SELECT s.token_hash, s.recordar, s.expira, u.id, u.org_id, u.email, u.nombre, u.rol, u.pass_hash, u.google_sub ' +
      'FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token_hash = ?', [sha256(token)]);
    if (!s) { clearSessionCookie(res); return null; }
    const exp = parseTs(s.expira).getTime();
    if (exp < Date.now()) { await db.run('DELETE FROM sesiones WHERE token_hash=?', [s.token_hash]); clearSessionCookie(res); return null; }
    if (s.recordar && exp - Date.now() < SESION_RECORDAR / 2) { // renovación deslizante
      await db.run('UPDATE sesiones SET expira=? WHERE token_hash=?', [ts(new Date(Date.now() + SESION_RECORDAR)), s.token_hash]);
      setSessionCookie(res, token, true);
    }
    return { id: s.id, org: s.org_id, email: s.email, name: s.nombre, role: s.rol, tokenHash: s.token_hash, google: !!s.google_sub, password: !!s.pass_hash };
  }
  const pubUser = u => ({ id: u.id, name: u.name, email: u.email, role: u.role, google: !!u.google, password: !!u.password, sup: isSup(u) });
  const rowUser = r => ({ id: r.id, name: r.nombre, email: r.email, role: r.rol, alta: String(r.alta).slice(0, 10), google: !!r.google_sub, password: !!r.pass_hash });

  function domainOk(email) { return !domains.length || domains.includes(email.split('@')[1]); }
  async function createOrgWithAdmin({ name, email, passHash, googleSub }) {
    const org = rid('o_'), uid = rid('u_'), now = ts();
    await db.run('INSERT INTO organizaciones (id, nombre, creado) VALUES (?,?,?)', [org, 'Espacio de ' + name, now]);
    await db.run('INSERT INTO org_modulos (org_id, instalados, actualizado, actualizado_por) VALUES (?,0,?,NULL)', [org, now]);
    await db.run('INSERT INTO usuarios (id, org_id, email, nombre, rol, pass_hash, google_sub, alta) VALUES (?,?,?,?,?,?,?,?)',
      [uid, org, email, name, 'Administrador', passHash || null, googleSub || null, now]);
    return await db.get('SELECT * FROM usuarios WHERE id=?', [uid]);
  }

  function rateKey(req, email) { return (req.socket.remoteAddress || '') + '|' + email; }
  function tooMany(key) { const a = attempts.get(key); return a && a.n >= 5 && Date.now() - a.t < 15 * 60e3; }
  function failed(key) { const a = attempts.get(key); if (!a || Date.now() - a.t > 15 * 60e3) attempts.set(key, { n: 1, t: Date.now() }); else a.n++; }

  // ---------- Google OAuth 2.0 / OpenID Connect ----------
  async function googleStart(req, res, url) {
    if (!google) return redirect(res, '/?error=google_no_configurado');
    const state = b64u(crypto.randomBytes(24)), verifier = b64u(crypto.randomBytes(48)), nonce = b64u(crypto.randomBytes(24));
    const keep = url.searchParams.get('keep') === '0' ? 0 : 1;
    await db.run('DELETE FROM oauth_estados WHERE expira < ?', [ts()]);
    await db.run('INSERT INTO oauth_estados (estado, verificador, nonce, recordar, expira) VALUES (?,?,?,?,?)', [state, verifier, nonce, keep, ts(new Date(Date.now() + 10 * 60e3))]);
    const q = new URLSearchParams({ client_id: google.clientId, redirect_uri: google.redirectUri, response_type: 'code', scope: 'openid email profile',
      state, nonce, code_challenge: b64u(crypto.createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256', prompt: 'select_account' });
    redirect(res, google.authUrl + '?' + q.toString());
  }
  async function googleCallback(req, res, url) {
    if (!google) return redirect(res, '/?error=google_no_configurado');
    const state = url.searchParams.get('state'), code = url.searchParams.get('code');
    if (url.searchParams.get('error')) return redirect(res, '/?error=google_cancelado');
    const st = state && await db.get('SELECT * FROM oauth_estados WHERE estado=?', [state]);
    if (!st || !code) return redirect(res, '/?error=google_estado');
    await db.run('DELETE FROM oauth_estados WHERE estado=?', [state]);
    if (parseTs(st.expira).getTime() < Date.now()) return redirect(res, '/?error=google_estado');
    let tok;
    try {
      const r = await fetch(google.tokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code, client_id: google.clientId, client_secret: google.clientSecret, redirect_uri: google.redirectUri,
          grant_type: 'authorization_code', code_verifier: st.verificador }).toString() });
      tok = await r.json();
      if (!r.ok || !tok.id_token) throw new Error('token ' + r.status + ' ' + (tok.error || ''));
    } catch (e) { log.error('[google] intercambio de código falló:', e.message); return redirect(res, '/?error=google_token'); }
    // El id_token llega directo de Google por TLS con nuestro client_secret (OpenID Connect 3.1.3.7):
    // se validan emisor, audiencia, vencimiento, nonce y correo verificado.
    let c;
    try { c = JSON.parse(Buffer.from(tok.id_token.split('.')[1], 'base64url').toString('utf8')); } catch (e) { return redirect(res, '/?error=google_token'); }
    const now = Date.now() / 1000;
    if (!['https://accounts.google.com', 'accounts.google.com'].includes(c.iss) || c.aud !== google.clientId || !(c.exp > now) || c.nonce !== st.nonce || !c.sub)
      return redirect(res, '/?error=google_token');
    const email = String(c.email || '').toLowerCase();
    if (!email || !(c.email_verified === true || c.email_verified === 'true')) return redirect(res, '/?error=google_correo');
    let u = await db.get('SELECT * FROM usuarios WHERE google_sub=?', [c.sub]);
    if (!u) {
      u = await db.get('SELECT * FROM usuarios WHERE email=?', [email]);
      if (u) {
        if (u.google_sub && u.google_sub !== c.sub) return redirect(res, '/?error=google_otro');
        await db.run('UPDATE usuarios SET google_sub=? WHERE id=?', [c.sub, u.id]); // vincula la cuenta existente con Google
      } else {
        if (!allowSignup || !domainOk(email)) return redirect(res, '/?error=registro_cerrado');
        const name = String(c.name || email.split('@')[0]).slice(0, 120);
        u = await createOrgWithAdmin({ name, email, googleSub: c.sub });
      }
    }
    await createSession(res, u, !!st.recordar, req.headers['user-agent']);
    redirect(res, '/');
  }

  // ---------- API ----------
  function needWrite(u) { if (!WRITE_ROLES.has(u.role)) fail(403, 'Su rol no permite modificar datos.'); }
  function needAdmin(u) { if (u.role !== 'Administrador') fail(403, 'Solo un administrador puede hacer esto.'); }

  // ---------- Agentes: Director, Brick y Legacy ----------
  // Cada consulta cuesta dinero y el registro es abierto: hay un tope por persona y otro para toda la app, por día.
  async function gastarConsulta(u) {
    const dia = new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10); // día de Paraguay (UTC-3)
    const mio = await db.get('SELECT n FROM agentes_uso WHERE usuario_id=? AND dia=?', [u.id, dia]);
    if (mio && Number(mio.n) >= agentes.cfg.porUsuario) fail(429, 'Hoy ya usaste los agentes muchas veces. Mañana podés seguir.');
    const todos = await db.get('SELECT SUM(n) AS n FROM agentes_uso WHERE dia=?', [dia]);
    if (todos && Number(todos.n) >= agentes.cfg.total) fail(429, 'Hoy los agentes ya trabajaron el máximo. Mañana siguen.');
    const sumar = () => db.run('UPDATE agentes_uso SET n=n+1 WHERE usuario_id=? AND dia=?', [u.id, dia]);
    if ((await sumar()).changes) return;
    try { await db.run('INSERT INTO agentes_uso (usuario_id, dia, n) VALUES (?,?,1)', [u.id, dia]); } catch (e) { await sumar(); }
  }
  const agente = quien => async (req, res, b, u) => {
    needWrite(u);
    if (!agentes.cfg.activo) fail(503, 'Los agentes todavía no están conectados.', { conectado: false });
    const en = agentes.entrada(b);
    if (en.error) fail(en.status, en.error, en.formato ? { formato: en.formato } : undefined);
    await gastarConsulta(u);
    const r = await agentes.preguntar(quien, en, b.tarea);
    if (r.error) fail(r.status, r.error);
    return r.ok;
  };

  // ---------- Tipos de cambio de la organización ----------
  const TC_FUENTES = ['BCP', 'Banco', 'Casa de cambios', 'Manual', 'Otra', 'Valor anterior'];
  const TC_AVISO = 7; // días por defecto para avisar que un tipo de cambio quedó viejo
  const isoDay = d => d.toISOString().slice(0, 10);
  const tcRow = r => ({ moneda: r.moneda, valor: Number(r.valor), fecha: String(r.fecha).slice(0, 10), fuente: r.fuente,
    actualizado: parseTs(r.actualizado).toISOString(), por: r.actualizado_por || '' });
  async function orgAjustes(org) {
    const r = await db.get('SELECT datos FROM org_ajustes WHERE org_id=?', [org]);
    let d = {}; try { d = r ? JSON.parse(r.datos) : {}; } catch (e) { d = {}; }
    return { tcAviso: Number.isInteger(d.tcAviso) && d.tcAviso >= 1 && d.tcAviso <= 90 ? d.tcAviso : TC_AVISO };
  }
  // La primera vez que una organización abre la app con esta versión, los tipos de cambio que cada usuario
  // tenía guardados en sus preferencias pasan a ser los de la organización (se toma el administrador más antiguo
  // que los tenga; si ninguno, el primer usuario que los tenga). Solo se pasan los valores distintos de los de ejemplo.
  async function migrarTiposCambio(org, ejemplo) {
    const ya = await db.get('SELECT COUNT(*) AS n FROM tipos_cambio WHERE org_id=?', [org]);
    if (Number(ya.n) > 0) return;
    const prefs = await db.all('SELECT p.datos, p.actualizado, u.nombre, u.rol FROM preferencias p JOIN usuarios u ON u.id=p.usuario_id WHERE u.org_id=? ORDER BY CASE WHEN u.rol=\'Administrador\' THEN 0 ELSE 1 END, u.alta', [org]);
    for (const p of prefs) {
      let d; try { d = JSON.parse(p.datos); } catch (e) { continue; }
      const r = d && d.rates; if (!r || typeof r !== 'object') continue;
      const dia = String(p.actualizado).slice(0, 10), now = ts(), quien = p.nombre + ' (valores anteriores)';
      let n = 0;
      for (const [m, v] of Object.entries(r)) {
        if (!/^[A-Z]{3}$/.test(m) || m === 'PYG' || !(Number(v) > 0) || Number(v) >= 1e9) continue;
        if (ejemplo && ejemplo[m] !== undefined && Number(ejemplo[m]) === Number(v)) continue;
        await db.run('INSERT INTO tipos_cambio (org_id, moneda, valor, fecha, fuente, actualizado, actualizado_por) VALUES (?,?,?,?,?,?,?)', [org, m, Number(v), dia, 'Valor anterior', now, quien]);
        await db.run('INSERT INTO tipos_cambio_hist (org_id, moneda, valor, fecha, fuente, registrado, usuario_txt) VALUES (?,?,?,?,?,?,?)', [org, m, Number(v), dia, 'Valor anterior', now, quien]);
        n++;
      }
      if (n) return;
    }
  }
  async function tiposCambio(org) { return (await db.all('SELECT * FROM tipos_cambio WHERE org_id=? ORDER BY moneda', [org])).map(tcRow); }

  // ---------- Módulos instalados ----------
  // Se instalan en orden: el N exige el N-1. Una organización sin fila es anterior a esta función y tiene los cinco.
  const MODULOS = ['El diagnóstico', 'La estrategia', 'La arquitectura legal', 'El plan financiero', 'La gobernanza'];
  async function modulosInstalados(org) {
    if (cfg.todosLosModulos) return MODULOS.length;
    const r = await db.get('SELECT instalados FROM org_modulos WHERE org_id=?', [org]);
    return r ? Number(r.instalados) : MODULOS.length;
  }

  async function payload(u) {
    const pats = await db.all('SELECT id, version, datos FROM patrimonios WHERE org_id=? ORDER BY creado', [u.org]);
    const hist = await db.all('SELECT usuario_txt, fecha, texto, patrimonio FROM historial WHERE org_id=? ORDER BY fecha DESC, id DESC LIMIT 1000', [u.org]);
    const pref = await db.get('SELECT datos FROM preferencias WHERE usuario_id=?', [u.id]);
    const users = await db.all('SELECT * FROM usuarios WHERE org_id=? ORDER BY alta', [u.org]);
    return {
      usuario: pubUser(u),
      patrimonios: pats.map(p => ({ id: p.id, version: Number(p.version), datos: JSON.parse(p.datos) })),
      historial: hist.map(h => ({ fecha: parseTs(h.fecha).toISOString(), u: h.usuario_txt, x: h.texto, p: h.patrimonio })),
      preferencias: pref ? JSON.parse(pref.datos) : null,
      usuarios: users.map(rowUser),
      tiposCambio: await tiposCambio(u.org),
      ajustes: await orgAjustes(u.org),
      modulos: await modulosInstalados(u.org)
    };
  }

  const routes = {
    'GET /api/config': async () => ({ google: !!google, registro: allowSignup, solo: !!cfg.soloDiagnostico, agentes: agentes.cfg.activo, agentesPrueba: agentes.cfg.prueba }),

    'POST /api/auth/register': async (req, res, b) => {
      if (!allowSignup) fail(403, 'El registro de cuentas nuevas está cerrado. Pida acceso a un administrador.');
      const name = String(b.name || '').trim().slice(0, 120), email = String(b.email || '').trim().toLowerCase(), pw = String(b.password || '');
      if (!name) fail(400, 'Escriba su nombre.', { field: 'nm' });
      if (!EMAIL_RX.test(email)) fail(400, 'Escriba un correo válido.', { field: 'em' });
      if (!domainOk(email)) fail(403, 'Ese dominio de correo no está habilitado.', { field: 'em' });
      if (pw.length < 8) fail(400, 'Use al menos 8 caracteres.', { field: 'pw' });
      if (await db.get('SELECT id FROM usuarios WHERE email=?', [email])) fail(409, 'Ya existe una cuenta con ese correo. Inicie sesión.', { field: 'em' });
      const u = await createOrgWithAdmin({ name, email, passHash: hashPassword(pw) });
      await createSession(res, u, b.keep !== false, req.headers['user-agent']);
      return { ok: true };
    },

    'POST /api/auth/login': async (req, res, b) => {
      const email = String(b.email || '').trim().toLowerCase(), pw = String(b.password || '');
      const key = rateKey(req, email);
      if (tooMany(key)) fail(429, 'Demasiados intentos. Espere 15 minutos e intente de nuevo.');
      const u = email && await db.get('SELECT * FROM usuarios WHERE email=?', [email]);
      const ok = checkPassword(pw, u ? u.pass_hash : DUMMY_HASH) && !!u;
      if (!ok) {
        failed(key);
        if (u && !u.pass_hash && u.google_sub) fail(401, 'Esta cuenta ingresa con Google. Use «Continuar con Google».');
        fail(401, 'Correo o contraseña incorrectos.');
      }
      attempts.delete(key);
      await createSession(res, u, b.keep !== false, req.headers['user-agent']);
      return { ok: true };
    },

    'POST /api/auth/logout': async (req, res, b, u) => {
      if (u) await db.run('DELETE FROM sesiones WHERE token_hash=?', [u.tokenHash]);
      clearSessionCookie(res);
      return { ok: true };
    },

    'GET /api/auth/me': async (req, res, b, u) => u ? { usuario: pubUser(u) } : fail(401, 'Sin sesión.'),

    'GET /api/datos': async (req, res, b, u) => payload(u),

    'POST /api/modulos/:id/instalar': async (req, res, b, u, id) => {
      needWrite(u);
      const n = Number(id);
      if (!Number.isInteger(n) || n < 1 || n > MODULOS.length) fail(404, 'Ese módulo no existe.');
      const tiene = await modulosInstalados(u.org);
      if (n <= tiene) return { modulos: tiene }; // ya estaba instalado
      if (n > tiene + 1) fail(409, 'Primero instale el módulo ' + (tiene + 1) + ': ' + MODULOS[tiene] + '.', { modulos: tiene, falta: tiene + 1 });
      const who = u.name + ' · ' + u.role, now = ts();
      // La condición sobre el valor anterior evita saltos o registros dobles si dos personas instalan a la vez.
      const r = await db.run('UPDATE org_modulos SET instalados=?, actualizado=?, actualizado_por=? WHERE org_id=? AND instalados=?', [n, now, who, u.org, n - 1]);
      if (r.changes) await db.run('INSERT INTO historial (org_id, usuario_id, usuario_txt, fecha, texto, patrimonio) VALUES (?,?,?,?,?,?)',
        [u.org, u.id, who, now, 'Instaló el módulo ' + n + ': ' + MODULOS[n - 1], null]);
      return { modulos: await modulosInstalados(u.org) };
    },

    // El cliente manda los valores de ejemplo para no migrar los que nunca se cambiaron.
    'POST /api/tipos-cambio/migrar': async (req, res, b, u) => {
      const ej = b && typeof b.ejemplo === 'object' ? b.ejemplo : null;
      await migrarTiposCambio(u.org, ej);
      return { tiposCambio: await tiposCambio(u.org) };
    },

    'PUT /api/tipos-cambio': async (req, res, b, u) => {
      needWrite(u);
      const lista = Array.isArray(b.cambios) ? b.cambios : [];
      if (lista.length > 60) fail(400, 'Demasiados cambios a la vez.');
      const hoy = new Date(), manana = isoDay(new Date(hoy.getTime() + DAY)), who = u.name + ' · ' + u.role, now = ts();
      const limpios = [];
      for (const c of lista) {
        const m = String(c && c.moneda || '').toUpperCase(), v = Number(c && c.valor), f = String(c && c.fecha || ''), fu = String(c && c.fuente || '');
        if (!/^[A-Z]{3}$/.test(m) || m === 'PYG') fail(400, 'Moneda inválida: ' + m, { moneda: m });
        if (!(v > 0) || v >= 1e9 || !isFinite(v)) fail(400, 'El tipo de cambio de ' + m + ' debe ser mayor que cero.', { moneda: m, campo: 'valor' });
        if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || isNaN(Date.parse(f + 'T00:00:00Z')) || f > manana || f < '2000-01-01') fail(400, 'Fecha inválida para ' + m + '.', { moneda: m, campo: 'fecha' });
        if (!TC_FUENTES.includes(fu)) fail(400, 'Fuente inválida para ' + m + '.', { moneda: m, campo: 'fuente' });
        limpios.push({ m, v: Math.round(v * 1e6) / 1e6, f, fu });
      }
      let aviso;
      if (b.tcAviso !== undefined) {
        aviso = Number(b.tcAviso);
        if (!Number.isInteger(aviso) || aviso < 1 || aviso > 90) fail(400, 'Los días para avisar deben estar entre 1 y 90.', { campo: 'aviso' });
      }
      // Todo validado: recién ahora se guarda.
      const textos = [];
      for (const c of limpios) {
        const prev = await db.get('SELECT valor, fecha, fuente FROM tipos_cambio WHERE org_id=? AND moneda=?', [u.org, c.m]);
        if (prev && Number(prev.valor) === c.v && String(prev.fecha).slice(0, 10) === c.f && prev.fuente === c.fu) continue;
        if (prev) await db.run('UPDATE tipos_cambio SET valor=?, fecha=?, fuente=?, actualizado=?, actualizado_por=? WHERE org_id=? AND moneda=?', [c.v, c.f, c.fu, now, who, u.org, c.m]);
        else await db.run('INSERT INTO tipos_cambio (org_id, moneda, valor, fecha, fuente, actualizado, actualizado_por) VALUES (?,?,?,?,?,?,?)', [u.org, c.m, c.v, c.f, c.fu, now, who]);
        await db.run('INSERT INTO tipos_cambio_hist (org_id, moneda, valor, fecha, fuente, registrado, usuario_txt) VALUES (?,?,?,?,?,?,?)', [u.org, c.m, c.v, c.f, c.fu, now, who]);
        textos.push(c.m + ' = Gs. ' + c.v.toLocaleString('es-PY') + (prev ? ' (antes ' + Number(prev.valor).toLocaleString('es-PY') + ')' : '') + ', ' + c.fu + ', ' + c.f.split('-').reverse().join('/'));
      }
      if (aviso !== undefined) {
        const d = aviso;
        const cur = await orgAjustes(u.org);
        if (cur.tcAviso !== d) {
          const t = JSON.stringify(Object.assign({}, cur, { tcAviso: d }));
          const r = await db.run('UPDATE org_ajustes SET datos=?, actualizado=? WHERE org_id=?', [t, now, u.org]);
          if (!r.changes) await db.run('INSERT INTO org_ajustes (org_id, datos, actualizado) VALUES (?,?,?)', [u.org, t, now]);
          textos.push('aviso a los ' + d + ' días');
        }
      }
      if (textos.length) await db.run('INSERT INTO historial (org_id, usuario_id, usuario_txt, fecha, texto, patrimonio) VALUES (?,?,?,?,?,?)',
        [u.org, u.id, who, now, ('Actualizó los tipos de cambio: ' + textos.join('; ')).slice(0, 1000), null]);
      return { tiposCambio: await tiposCambio(u.org), ajustes: await orgAjustes(u.org), cambiados: textos.length };
    },

    // Trae la planilla de cotizaciones del BCP. No guarda nada: el cliente completa la ventana y la persona toca «Guardar».
    'GET /api/tipos-cambio/bcp': async (req, res, b, u) => {
      needWrite(u);
      if (bcpCache && Date.now() - bcpCache.t < 30 * 60 * 1000) return bcpCache.v;
      let r;
      try { r = await traerBcp(bcpCfg); }
      catch (e) { log.error('BCP: ' + e.message); fail(502, 'No se pudo traer la cotización del BCP: ' + e.message + ' Puede cargarla a mano.'); }
      const v = { fecha: r.fecha, tasas: r.tasas, fuente: 'BCP', url: bcpCfg.url };
      bcpCache = { t: Date.now(), v };
      return v;
    },

    'GET /api/tipos-cambio/historial': async (req, res, b, u, id, url) => {
      const m = String(url && url.searchParams.get('moneda') || '').toUpperCase();
      const rows = /^[A-Z]{3}$/.test(m)
        ? await db.all('SELECT * FROM tipos_cambio_hist WHERE org_id=? AND moneda=? ORDER BY registrado DESC, id DESC LIMIT 200', [u.org, m])
        : await db.all('SELECT * FROM tipos_cambio_hist WHERE org_id=? ORDER BY registrado DESC, id DESC LIMIT 200', [u.org]);
      return rows.map(r => ({ moneda: r.moneda, valor: Number(r.valor), fecha: String(r.fecha).slice(0, 10), fuente: r.fuente, registrado: parseTs(r.registrado).toISOString(), por: r.usuario_txt }));
    },

    'PUT /api/patrimonios/:id': async (req, res, b, u, id) => {
      needWrite(u);
      const d = b.datos;
      if (!d || typeof d !== 'object' || Array.isArray(d) || typeof d.name !== 'string') fail(400, 'Patrimonio inválido.');
      if (!/^[\w.-]{1,60}$/.test(id)) fail(400, 'Identificador inválido.');
      const text = JSON.stringify(d), now = ts();
      const cur = await db.get('SELECT version, datos FROM patrimonios WHERE org_id=? AND id=?', [u.org, id]);
      const base = Number(b.version || 0);
      if (!cur) {
        if (base !== 0) fail(409, 'El patrimonio fue eliminado por otra persona.', { actual: null });
        await db.run('INSERT INTO patrimonios (org_id, id, nombre, datos, version, creado, actualizado, actualizado_por) VALUES (?,?,?,?,1,?,?,?)',
          [u.org, id, d.name.slice(0, 200), text, now, now, u.id]);
        return { version: 1 };
      }
      const r = await db.run('UPDATE patrimonios SET datos=?, nombre=?, version=version+1, actualizado=?, actualizado_por=? WHERE org_id=? AND id=? AND version=?',
        [text, d.name.slice(0, 200), now, u.id, u.org, id, base]);
      if (!r.changes) {
        const now2 = await db.get('SELECT version, datos FROM patrimonios WHERE org_id=? AND id=?', [u.org, id]);
        fail(409, 'Otra persona modificó este patrimonio.', { actual: now2 ? { version: Number(now2.version), datos: JSON.parse(now2.datos) } : null });
      }
      return { version: base + 1 };
    },

    'DELETE /api/patrimonios/:id': async (req, res, b, u, id) => {
      needWrite(u);
      await db.run('DELETE FROM patrimonios WHERE org_id=? AND id=?', [u.org, id]);
      return { ok: true };
    },

    'POST /api/historial': async (req, res, b, u) => {
      const list = Array.isArray(b.entradas) ? b.entradas.slice(0, 200) : [];
      const who = u.name + ' · ' + u.role;
      for (const e of list) {
        const x = String(e && e.x || '').slice(0, 1000); if (!x) continue;
        const f = e.fecha && !isNaN(Date.parse(e.fecha)) && Math.abs(Date.parse(e.fecha) - Date.now()) < 7 * DAY ? new Date(e.fecha) : new Date();
        await db.run('INSERT INTO historial (org_id, usuario_id, usuario_txt, fecha, texto, patrimonio) VALUES (?,?,?,?,?,?)',
          [u.org, u.id, who, ts(f), x, String(e.p || '').slice(0, 200) || null]);
      }
      return { ok: true };
    },

    'PUT /api/preferencias': async (req, res, b, u) => {
      const text = JSON.stringify(b.datos || {});
      if (text.length > 20000) fail(413, 'Preferencias demasiado grandes.');
      const r = await db.run('UPDATE preferencias SET datos=?, actualizado=? WHERE usuario_id=?', [text, ts(), u.id]);
      if (!r.changes) await db.run('INSERT INTO preferencias (usuario_id, datos, actualizado) VALUES (?,?,?)', [u.id, text, ts()]);
      return { ok: true };
    },

    // ---------- Supervisión: ver y corregir los datos de todas las cuentas ----------
    'GET /api/supervision/cuentas': async (req, res, b, u) => {
      needSup(u);
      const orgs = await db.all('SELECT id, nombre, creado FROM organizaciones ORDER BY creado', []);
      const out = [];
      for (const o of orgs) {
        const adm = await db.all("SELECT nombre, email FROM usuarios WHERE org_id=? AND rol='Administrador' ORDER BY alta", [o.id]);
        const pats = await db.all('SELECT nombre, actualizado FROM patrimonios WHERE org_id=? ORDER BY creado', [o.id]);
        let ult = null;
        for (const p of pats) { const t = parseTs(p.actualizado).toISOString(); if (!ult || t > ult) ult = t; }
        out.push({ id: o.id, nombre: o.nombre, propia: o.id === u.org, administradores: adm.map(a => ({ nombre: a.nombre, email: a.email })),
          patrimonios: pats.map(p => p.nombre), actualizado: ult });
      }
      return out;
    },

    'GET /api/supervision/cuentas/:id': async (req, res, b, u, id) => {
      needSup(u);
      const o = await db.get('SELECT id, nombre FROM organizaciones WHERE id=?', [id]);
      if (!o) fail(404, 'Cuenta no encontrada.');
      const pats = await db.all('SELECT id, version, datos FROM patrimonios WHERE org_id=? ORDER BY creado', [o.id]);
      const hist = await db.all('SELECT usuario_txt, fecha, texto, patrimonio FROM historial WHERE org_id=? ORDER BY fecha DESC, id DESC LIMIT 1000', [o.id]);
      // Queda constancia en el historial de la cuenta mirada: sus dueños ven quién la consultó y cuándo.
      if (o.id !== u.org) await db.run('INSERT INTO historial (org_id, usuario_id, usuario_txt, fecha, texto, patrimonio) VALUES (?,?,?,?,?,?)',
        [o.id, u.id, u.name + ' · Supervisor', ts(), 'Consultó la cuenta en modo supervisión', '—']);
      return {
        cuenta: { id: o.id, nombre: o.nombre },
        patrimonios: pats.map(p => ({ id: p.id, version: Number(p.version), datos: JSON.parse(p.datos) })),
        historial: hist.map(h => ({ fecha: parseTs(h.fecha).toISOString(), u: h.usuario_txt, x: h.texto, p: h.patrimonio }))
      };
    },

    // Única escritura del supervisor en una cuenta ajena: los datos de un patrimonio que ya existe. No puede crear ni
    // eliminar patrimonios, cerrar etapas, tocar usuarios, módulos ni tipos de cambio. El servidor compara lo anterior
    // con lo nuevo y anota cada diferencia a nombre del supervisor, en la misma transacción que el cambio.
    'PUT /api/supervision/cuentas/:id/patrimonios/:pid': async (req, res, b, u, ids) => {
      needSup(u);
      const [org, pid] = ids;
      if (org === u.org) fail(400, 'Esta es su propia cuenta: ábrala desde su inicio.');
      const d = b.datos;
      if (!d || typeof d !== 'object' || Array.isArray(d) || typeof d.name !== 'string') fail(400, 'Patrimonio inválido.');
      const cur = await db.get('SELECT version, datos FROM patrimonios WHERE org_id=? AND id=?', [org, pid]);
      if (!cur) fail(404, 'Ese patrimonio no existe.');
      const base = Number(b.version || 0), antes = JSON.parse(cur.datos);
      const conflicto = c => fail(409, 'Otra persona modificó este patrimonio.', { actual: { version: Number(c.version), datos: JSON.parse(c.datos) } });
      if (Number(cur.version) !== base) conflicto(cur);
      const mismo = k => JSON.stringify(antes[k] || {}) === JSON.stringify(d[k] || {});
      if (!mismo('baja') || !mismo('etapas')) fail(403, 'El supervisor corrige datos, pero no cierra etapas ni da de baja un patrimonio.');
      const cambios = describir(antes, d);
      if (!cambios.length) return { version: base, historial: [] };
      const now = ts(), who = u.name + ' · Supervisor', nom = d.name.slice(0, 200);
      const ok = await db.tx(async q => {
        const r = await q.run('UPDATE patrimonios SET datos=?, nombre=?, version=version+1, actualizado=?, actualizado_por=? WHERE org_id=? AND id=? AND version=?',
          [JSON.stringify(d), nom, now, u.id, org, pid, base]);
        if (!r.changes) return false;
        for (const x of cambios) await q.run('INSERT INTO historial (org_id, usuario_id, usuario_txt, fecha, texto, patrimonio) VALUES (?,?,?,?,?,?)', [org, u.id, who, now, x, nom]);
        return true;
      });
      if (!ok) { const c = await db.get('SELECT version, datos FROM patrimonios WHERE org_id=? AND id=?', [org, pid]); if (!c) fail(404, 'Ese patrimonio no existe.'); conflicto(c); }
      return { version: base + 1, historial: cambios.map(x => ({ fecha: parseTs(now).toISOString(), u: who, x, p: nom })) };
    },

    'GET /api/usuarios': async (req, res, b, u) => (await db.all('SELECT * FROM usuarios WHERE org_id=? ORDER BY alta', [u.org])).map(rowUser),

    'POST /api/usuarios': async (req, res, b, u) => {
      needAdmin(u);
      const name = String(b.name || '').trim().slice(0, 120), email = String(b.email || '').trim().toLowerCase(), role = String(b.role || ''), pw = String(b.password || '');
      if (!name) fail(400, 'Escriba el nombre.', { field: 'name' });
      if (!EMAIL_RX.test(email)) fail(400, 'Escriba un correo válido.', { field: 'email' });
      if (!ROLES.includes(role)) fail(400, 'Rol inválido.', { field: 'role' });
      if (pw && pw.length < 8) fail(400, 'Use al menos 8 caracteres.', { field: 'pw' });
      if (!pw && !google) fail(400, 'Use al menos 8 caracteres.', { field: 'pw' });
      if (await db.get('SELECT id FROM usuarios WHERE email=?', [email])) fail(409, 'Ya existe un usuario con ese correo.', { field: 'email' });
      const id = rid('u_');
      await db.run('INSERT INTO usuarios (id, org_id, email, nombre, rol, pass_hash, alta) VALUES (?,?,?,?,?,?,?)', [id, u.org, email, name, role, pw ? hashPassword(pw) : null, ts()]);
      return rowUser(await db.get('SELECT * FROM usuarios WHERE id=?', [id]));
    },

    'PUT /api/usuarios/:id': async (req, res, b, u, id) => {
      needAdmin(u);
      const t = await db.get('SELECT * FROM usuarios WHERE id=? AND org_id=?', [id, u.org]); if (!t) fail(404, 'Usuario no encontrado.');
      const name = String(b.name || '').trim().slice(0, 120), email = String(b.email || '').trim().toLowerCase(), role = String(b.role || ''), pw = String(b.password || '');
      if (!name) fail(400, 'Escriba el nombre.', { field: 'name' });
      if (!EMAIL_RX.test(email)) fail(400, 'Escriba un correo válido.', { field: 'email' });
      if (!ROLES.includes(role)) fail(400, 'Rol inválido.', { field: 'role' });
      if (pw && pw.length < 8) fail(400, 'Use al menos 8 caracteres.', { field: 'pw' });
      if (await db.get('SELECT id FROM usuarios WHERE email=? AND id<>?', [email, id])) fail(409, 'Ya existe un usuario con ese correo.', { field: 'email' });
      if (t.rol === 'Administrador' && role !== 'Administrador') {
        const n = await db.get("SELECT COUNT(*) AS n FROM usuarios WHERE org_id=? AND rol='Administrador'", [u.org]);
        if (Number(n.n) < 2) fail(400, 'Debe quedar al menos un administrador.', { field: 'role' });
      }
      const emailChanged = email !== t.email;
      await db.run('UPDATE usuarios SET nombre=?, email=?, rol=?' + (pw ? ', pass_hash=?' : '') + (emailChanged ? ', google_sub=NULL' : '') + ' WHERE id=?',
        pw ? [name, email, role, hashPassword(pw), id] : [name, email, role, id]);
      if (pw || emailChanged) await db.run('DELETE FROM sesiones WHERE usuario_id=? AND token_hash<>?', [id, u.tokenHash]);
      return rowUser(await db.get('SELECT * FROM usuarios WHERE id=?', [id]));
    },

    'DELETE /api/usuarios/:id': async (req, res, b, u, id) => {
      needAdmin(u);
      if (id === u.id) fail(400, 'No puede eliminar su propio usuario.');
      const t = await db.get('SELECT * FROM usuarios WHERE id=? AND org_id=?', [id, u.org]); if (!t) fail(404, 'Usuario no encontrado.');
      if (t.rol === 'Administrador') {
        const n = await db.get("SELECT COUNT(*) AS n FROM usuarios WHERE org_id=? AND rol='Administrador'", [u.org]);
        if (Number(n.n) < 2) fail(400, 'Debe quedar al menos un administrador.');
      }
      await db.run('DELETE FROM usuarios WHERE id=?', [id]); // sus sesiones y preferencias se borran en cascada
      return { ok: true };
    },

    'POST /api/agentes/director': agente('director'),
    'POST /api/agentes/brick': agente('brick'),
    'POST /api/agentes/legacy': agente('legacy'),

    'POST /api/borrar-todo': async (req, res, b, u) => {
      needAdmin(u);
      if (String(b.confirmar || '').toUpperCase() !== 'BORRAR') fail(400, 'Escriba BORRAR para confirmar.');
      await db.run('DELETE FROM patrimonios WHERE org_id=?', [u.org]);
      await db.run('DELETE FROM historial WHERE org_id=?', [u.org]);
      return { ok: true };
    }
  };
  const PUBLIC = new Set(['GET /api/config', 'POST /api/auth/register', 'POST /api/auth/login', 'POST /api/auth/logout']);

  function matchRoute(method, p) {
    if (routes[method + ' ' + p]) return [routes[method + ' ' + p], method + ' ' + p, null];
    const m = p.match(/^(\/api\/(?:patrimonios|usuarios))\/([^/]+)$/);
    if (m && routes[method + ' ' + m[1] + '/:id']) return [routes[method + ' ' + m[1] + '/:id'], method + ' ' + m[1] + '/:id', decodeURIComponent(m[2])];
    const sv = p.match(/^\/api\/supervision\/cuentas\/([^/]+)$/);
    if (sv && method === 'GET') return [routes['GET /api/supervision/cuentas/:id'], 'GET /api/supervision/cuentas/:id', decodeURIComponent(sv[1])];
    const sp = p.match(/^\/api\/supervision\/cuentas\/([^/]+)\/patrimonios\/([^/]+)$/);
    if (sp && method === 'PUT') return [routes['PUT /api/supervision/cuentas/:id/patrimonios/:pid'], 'PUT /api/supervision/cuentas/:id/patrimonios/:pid', [decodeURIComponent(sp[1]), decodeURIComponent(sp[2])]];
    const i = p.match(/^\/api\/modulos\/([^/]+)\/instalar$/);
    if (i && method === 'POST') return [routes['POST /api/modulos/:id/instalar'], 'POST /api/modulos/:id/instalar', i[1]];
    return [null];
  }

  function sameOrigin(req) {
    const o = req.headers.origin;
    if (!o) return true;
    try { const h = new URL(o).host; return h === req.headers.host || h === new URL(baseUrl).host; } catch (e) { return false; }
  }

  async function api(req, res, url) {
    const [fn, key, id] = matchRoute(req.method, url.pathname);
    if (!fn) return json(res, 404, { error: 'Ruta no encontrada.' });
    try {
      if (req.method !== 'GET') {
        // Protección CSRF: encabezado propio (un sitio ajeno no puede enviarlo sin permiso CORS) + mismo origen.
        if (req.headers['x-ipatrimonio'] !== '1' || !sameOrigin(req)) fail(403, 'Solicitud rechazada.');
      }
      const body = req.method === 'GET' ? {} : await readBody(req);
      const u = await currentUser(req, res);
      if (!u && !PUBLIC.has(key)) fail(401, 'Su sesión terminó. Vuelva a iniciar sesión.');
      const out = await fn(req, res, body, u, id, url);
      json(res, 200, out);
    } catch (e) {
      if (e instanceof HttpError) return json(res, e.status, Object.assign({ error: e.message }, e.extra || {}));
      log.error('[api]', req.method, url.pathname, e);
      json(res, 500, { error: 'Error interno del servidor. Intente de nuevo.' });
    }
  }

  const CSP_APP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self'; manifest-src 'self' data:; " +
    "frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
  function serveIndex(req, res) {
    const file = path.join(publicDir, 'index.html');
    fs.stat(file, (err, st) => {
      if (err) { res.writeHead(500); return res.end(); }
      if (!portada || portada.mtime !== st.mtimeMs) {
        const html = fs.readFileSync(file, 'utf8').replace('<!--SEO-->', seo.portadaHead());
        portada = { mtime: st.mtimeMs, html: Buffer.from(html), gz: zlib.gzipSync(html) };
      }
      const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
      const body = gz ? portada.gz : portada.html;
      headers(res, Object.assign({ 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache', 'Content-Security-Policy': CSP_APP, Vary: 'Accept-Encoding', 'Content-Length': body.length },
        gz ? { 'Content-Encoding': 'gzip' } : {}, seo.config.indexar ? {} : { 'X-Robots-Tag': 'noindex, nofollow' }));
      res.writeHead(200);
      res.end(req.method === 'HEAD' ? undefined : body);
    });
  }
  function serveStatic(req, res, url) {
    let p;
    try { p = decodeURIComponent(url.pathname); } catch (e) { return seo.notFound(req, res, headers); }
    if (p === '/' || p === '' || p === '/index.html') return serveIndex(req, res);
    const file = path.normalize(path.join(publicDir, p));
    if (!file.startsWith(publicDir + path.sep)) { res.writeHead(403); return res.end(); }
    fs.stat(file, (err, st) => {
      // Una dirección que no existe devuelve un 404 de verdad (antes devolvía la app con 200, que Google trata como «soft 404»).
      if (err || !st.isFile()) return seo.notFound(req, res, headers);
      const ext = path.extname(file);
      const isHtml = ext === '.html';
      headers(res, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': isHtml || file.endsWith('sw.js') ? 'no-cache' : 'public, max-age=86400',
        'Content-Security-Policy': CSP_APP
      });
      if (ext === '.mp3') { // Safari (iPhone) solo reproduce audio si el servidor sabe mandar una parte del archivo
        res.setHeader('Accept-Ranges', 'bytes');
        const g = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
        if (g && (g[1] || g[2])) {
          const ini = g[1] ? +g[1] : Math.max(0, st.size - +g[2]), fin = g[1] && g[2] ? Math.min(+g[2], st.size - 1) : st.size - 1;
          if (ini > fin) { res.setHeader('Content-Range', 'bytes */' + st.size); res.writeHead(416); return res.end(); }
          res.setHeader('Content-Range', 'bytes ' + ini + '-' + fin + '/' + st.size); res.setHeader('Content-Length', fin - ini + 1);
          res.writeHead(206);
          return req.method === 'HEAD' ? res.end() : fs.createReadStream(file, { start: ini, end: fin }).pipe(res);
        }
        res.setHeader('Content-Length', st.size);
      }
      res.writeHead(200);
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).pipe(res);
    });
  }

  return async function handler(req, res) {
    let url;
    try { url = new URL(req.url, 'http://x'); } catch (e) { res.writeHead(400); return res.end(); }
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      if (url.pathname === '/auth/google' && req.method === 'GET') return await googleStart(req, res, url);
      if (url.pathname === '/auth/google/callback' && req.method === 'GET') return await googleCallback(req, res, url);
      if (url.pathname === '/salud') { const r = await db.get('SELECT 1 AS ok'); return json(res, 200, { ok: !!r, base: db.kind }); }
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
      // Enlace para instalar un módulo: /instalar/1 … /instalar/5. La app pide ingresar y muestra la pantalla del módulo.
      const inst = url.pathname.match(/^\/instalar\/([1-5])\/?$/);
      if (inst) return redirect(res, '/?instalar=' + inst[1]);
      if (seo.handle(req, res, url, headers)) return;
      serveStatic(req, res, url);
    } catch (e) {
      log.error('[servidor]', e);
      if (!res.headersSent) json(res, 500, { error: 'Error interno del servidor.' });
    }
  };
}

module.exports = { createApp, hashPassword, checkPassword, ts };
