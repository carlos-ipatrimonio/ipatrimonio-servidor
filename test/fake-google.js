'use strict';
// Google simulado SOLO para pruebas locales en navegador (no se usa en producción).
// /auth  → pantalla de "elegir cuenta" que vuelve a la app con un código
// /token → devuelve un id_token con el nonce recibido y el correo elegido
const http = require('http');
const port = Number(process.argv[2] || 3901);
const nonces = new Map();
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/auth') {
    const q = u.searchParams, email = q.get('login_hint') || 'bruno.gomez@gmail.com';
    const code = 'codigo-' + Math.random().toString(36).slice(2);
    nonces.set(code, { nonce: q.get('nonce'), aud: q.get('client_id') });
    const back = q.get('redirect_uri') + '?code=' + code + '&state=' + encodeURIComponent(q.get('state'));
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end('<!doctype html><title>Google (simulado)</title><h1>Elegir una cuenta</h1>' +
      '<a id="cuenta" href="' + back.replace(/"/g, '&quot;') + '&email=bruno.gomez@gmail.com">Bruno Gómez · bruno.gomez@gmail.com</a>');
  }
  if (u.pathname === '/token' && req.method === 'POST') {
    let b = ''; req.on('data', c => b += c); req.on('end', () => {
      const q = new URLSearchParams(b), n = nonces.get(q.get('code'));
      if (!n || !q.get('code_verifier')) { res.writeHead(400); return res.end('{"error":"invalid_grant"}'); }
      nonces.delete(q.get('code'));
      const claims = { iss: 'https://accounts.google.com', aud: n.aud, sub: 'google-sub-bruno', email: 'bruno.gomez@gmail.com', email_verified: true,
        name: 'Bruno Gómez', nonce: n.nonce, exp: Math.floor(Date.now() / 1000) + 3600 };
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ id_token: 'h.' + Buffer.from(JSON.stringify(claims)).toString('base64url') + '.s' }));
    });
    return;
  }
  res.writeHead(u.pathname === '/favicon.ico' ? 204 : 404); res.end();
}).listen(port, '127.0.0.1', () => console.log('Google simulado en ' + port));
