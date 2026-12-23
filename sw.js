const CACHE = 'my-planner-v2';
const PROPIOS = ['./', './index.html', './firebase-config.js', './nube.js', './manifest.json', './cheque.png'];
const EXTERNOS = [
  'https://unpkg.com/react@18.3.1/umd/react.production.min.js',
  'https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js',
  'https://unpkg.com/@babel/standalone@7.29.21/babel.min.js',
  'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js',
  'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js',
];
const HOSTS = ['unpkg.com', 'cdn.tailwindcss.com', 'www.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled([
    ...PROPIOS.map((u) => c.add(u)),
    ...EXTERNOS.map((u) => c.add(u)),
    fetch('https://cdn.tailwindcss.com', { mode: 'no-cors' }).then((r) => c.put('https://cdn.tailwindcss.com/', r)),
  ])));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(
    ks.filter((k) => k.startsWith('my-planner') && k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const propio = url.origin === location.origin;
  // Las llamadas de login y base de datos nunca se guardan aquí
  if (!propio && !HOSTS.includes(url.hostname)) return;

  const red = () => fetch(e.request).then((r) => {
    if (r.ok || r.type === 'opaque') {
      const copia = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copia));
    }
    return r;
  });
  // Lo tuyo: primero internet (así llegan tus cambios). Librerías: primero la copia.
  e.respondWith(propio
    ? red().catch(() => caches.match(e.request, { ignoreSearch: true }))
    : caches.match(e.request).then((c) => c || red()));
});
