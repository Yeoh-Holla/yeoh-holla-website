/* Yeoh Holla AI phone edition - makes the app open instantly and work offline (quiz, games, notes). */
const CACHE = 'yh-phone-2026-12-15-p2';
const FILES = ['./', 'index.html', 'app.css', 'config.js', 'sense.js', 'app.js', 'more.js', 'alarms.js', 'bible.js', 'class.js', 'files.js', 'debate.js', 'apps.js', 'manifest.webmanifest', 'data/quiz.json', 'img/logo.png', 'img/hero.jpg', 'img/icon-192.png', 'img/icon-512.png', 'img/favicon.png',
  'games/snake.html', 'games/space_soldiers.html', 'games/street_racer.html', 'games/football.html', 'games/blocks.html', 'games/memory_match.html', 'games/beat_tap.html'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== CACHE + '-lib' && !/webllm|mlc/i.test(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin !== location.origin) {                                           // the offline-brain library: keep a copy for offline use. Everything else goes straight to the internet.
    if (!/^(esm\.run|cdn\.jsdelivr\.net)$/.test(url.hostname)) return;
    e.respondWith(caches.open(CACHE + '-lib').then(c => fetch(req).then(res => { if (res && res.ok) c.put(req, res.clone()); return res; }).catch(() => c.match(req))));
    return;
  }           // the AI brains, pictures and GIFs always go straight to the internet
  e.respondWith(caches.match(req, {ignoreSearch: true}).then(hit => {
    const fresh = fetch(req).then(res => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; }).catch(() => hit);
    return hit || fresh;                                                         // open from the phone first, refresh quietly in the background
  }));
});
