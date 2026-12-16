/* Работа без сети. Сначала берём свежий файл, без связи отдаём сохранённый. */
var VENUE = new URL(self.location).searchParams.get('venue') || 'demo', CACHE = 'trainer-1-' + VENUE;
var FILES = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'venue.js', 'storage.js', 'logic.js', 'engine.js', 'player.js', 'app.js', 'screens-learner.js', 'screens-test.js', 'screens-lead.js',
  'fonts/geologica-cyrillic-wght-normal.woff2', 'fonts/geologica-latin-wght-normal.woff2', 'icons/icon.svg', 'icons/icon-32.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png']
  .concat(['brand', 'drinks', 'lessons', 'questions', 'course', 'team'].map(function (f) { return 'venues/' + VENUE + '/' + f + '.js'; }));
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (n) { return n.indexOf('trainer-') === 0 && n !== CACHE; }).map(function (n) { return caches.delete(n); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); }
    return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || caches.match('index.html'); }); }));
});
