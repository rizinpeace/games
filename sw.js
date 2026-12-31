// Network first, so a new upload shows up right away; the last copy is used when offline.
const CACHE = 'game-night';
const FILES = ['./', 'css/base.css', 'css/games.css', 'fonts/lilita-one.woff2', 'fonts/rubik.woff2', 'js/main.js', 'js/games.js', 'js/config.js',
  ...['core', 'sound', 'art', 'fx', 'ui', 'room', 'content'].map((n) => `js/lib/${n}.js`),
  ...['quiz', 'phrase', 'memory', 'math', 'doodle', 'act', 'bomb', 'frog', 'henyo', 'sungka', 'snakes', 'bingo', 'customise'].map((n) => `js/games/${n}.js`),
  'vendor/qrcode.js', 'js/data/quizzes.js', 'js/data/words.js', 'js/data/henyo.js'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), base = new URL(self.registration.scope);
  if (e.request.method !== 'GET' || u.origin !== base.origin || !u.pathname.startsWith(base.pathname) || u.pathname.includes('/wp-')) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
