/* Rutina Arnold - modo sin conexión.
   Si algún día cambias la app, sube un número nuevo en VERSION para que los teléfonos se actualicen. */
const VERSION = 'v11';
const CACHE = 'rutina-arnold-' + VERSION;
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'favicon.svg',
              'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('rutina-arnold-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // La app: primero internet (para recibir cambios), y si no hay señal, la copia guardada.
    e.respondWith(
      fetch(req, { cache: 'no-cache' }).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req).then(r => r || caches.match('index.html')))
    );
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    // Tipografías: se guardan la primera vez y después salen del teléfono.
    e.respondWith(
      caches.match(req).then(cached => {
        const net = fetch(req).then(res => {
          const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res;
        }).catch(() => cached);
        return cached || net;
      })
    );
  }
});

/* Aviso del descanso: si el teléfono mantiene vivo este proceso, avisa aunque la app esté cerrada. */
let restTimer=null,restDone=null;
self.addEventListener('message',e=>{
  const d=e.data||{};
  clearTimeout(restTimer);if(restDone){restDone();restDone=null}
  if(d.t!=='rest')return;
  e.waitUntil(new Promise(res=>{
    restDone=res;
    restTimer=setTimeout(()=>{
      restDone=null;
      self.registration.showNotification('¡Termina el descanso!',{body:d.msg,tag:'rest-end',vibrate:[200,100,200],icon:'icon-192.png'}).then(res,res);
    },Math.max(0,d.end-Date.now()));
  }));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(clients.matchAll({type:'window'}).then(l=>l.length?l[0].focus():clients.openWindow('./')));
});
