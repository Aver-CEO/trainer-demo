/* Работа без сети. Сначала берём свежий файл, без связи отдаём сохранённый.
   На одном домене может лежать несколько демо, поэтому имя кэша содержит адрес
   папки, и каждый service worker читает и чистит только свой кэш.
   В сборке список файлов и версию подставляет tools/build.js. */
var VENUE = new URL(self.location).searchParams.get('venue') || 'demo';
var BUILD = self.BUILD || {
  version: '4',
  files: ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'venue.js', 'storage.js', 'logic.js', 'demo.js', 'engine.js', 'player.js', 'app.js', 'screens-learner.js', 'screens-test.js', 'screens-lead.js',
    'fonts/golos-cyrillic.woff2', 'fonts/golos-latin.woff2', 'fonts/yeseva-cyrillic.woff2', 'fonts/yeseva-latin.woff2', 'icons/icon.svg', 'icons/icon-32.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png']
    .concat(['americano', 'bowl', 'cappuccino', 'glass', 'head', 'ice', 'jug', 'latte', 'matcha', 'whisk'].map(function (f) { return 'art/' + f + '.webp'; }))
    .concat(['brand', 'drinks', 'lessons', 'questions', 'course', 'team'].map(function (f) { return 'venues/' + VENUE + '/' + f + '.js'; }))
};
var FOLDER = new URL('./', self.location).pathname, MINE = 'trainer:' + FOLDER + ':', CACHE = MINE + BUILD.version;
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(BUILD.files); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (n) { return n.indexOf(MINE) === 0 && n !== CACHE; }).map(function (n) { return caches.delete(n); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.indexOf(FOLDER) !== 0) return;
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); }
    return r;
  }).catch(function () { return caches.open(CACHE).then(function (c) { return c.match(e.request, { ignoreSearch: true }).then(function (r) { return r || c.match('index.html'); }); }); }));
});
