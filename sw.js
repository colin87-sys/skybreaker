const CACHE_NAME = 'skybreaker-v1';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.webmanifest',
  './icon-180.png',
  './icon-512.png',
  './vendor/three.module.min.js',
  './src/main.js',
  './src/sim/rng.js',
  './src/sim/constants.js',
  './src/sim/tricks.js',
  './src/sim/course.js',
  './src/sim/rivals.js',
  './src/sim/game.js',
  './src/sim/bot.js',
  './src/render/riderMesh.js',
  './src/render/camera.js',
  './src/render/world.js',
  './src/render/fx.js',
  './src/ui/audio.js',
  './src/ui/input.js',
  './src/ui/hud.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request))
  );
});
