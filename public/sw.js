// iPatrimonio: guarda la aplicación (no los datos) para abrirla rápido y sin conexión.
// Los datos viven en el servidor (MySQL): /api y /auth nunca se guardan en caché.
// /voces (audio) va directo a la red: el teléfono lo pide por partes.
var C='ipatrimonio-v47',F=['./','index.html','manifest.json','icon-192.png','icon-512.png','apple-touch-icon.png','multicont.png','legacy.jpg','brick.jpg'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(C).then(function(c){return c.addAll(F)}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x!==C}).map(function(x){return caches.delete(x)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  var u=new URL(e.request.url);
  if(u.origin!==location.origin||/^\/(api|auth|salud|voces)(\/|$)/.test(u.pathname))return; // siempre a la red
  e.respondWith(fetch(e.request).then(function(r){if(r.ok){var c2=r.clone();caches.open(C).then(function(c){c.put(e.request,c2)})}return r}).catch(function(){return caches.match(e.request).then(function(m){return m||caches.match('index.html')})}));
});
