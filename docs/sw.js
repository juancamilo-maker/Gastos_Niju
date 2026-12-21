// Guarda la app en el celular para que abra sin internet.
// Si cambias cualquier archivo de la app, sube también el número de VERSION.
const VERSION = 'gastos-v6';

const ARCHIVOS = [
  './',
  'index.html',
  'manifest.json',
  'css/estilos.css',
  'js/tema.js',
  'js/reglas.js',
  'js/deudas.js',
  'js/datos.js',
  'js/graficos.js',
  'js/app.js',
  'icons/icono-192.png',
  'icons/icono-512.png',
  'icons/icono-iphone-180.png'
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(
        claves.filter((c) => c.startsWith('gastos-') && c !== VERSION).map((c) => caches.delete(c))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  // Las peticiones a Google nunca pasan por la caché.
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  const buscada = request.mode === 'navigate' ? 'index.html' : request;
  evento.respondWith(
    caches.open(VERSION)
      .then((cache) => cache.match(buscada, { ignoreSearch: true }))
      .then((guardada) => guardada || fetch(request))
  );
});
