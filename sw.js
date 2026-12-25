// 온라인이면 새 파일을 받고, 끊기면 저장해 둔 파일로 연다.
const NAME = 'studyroom-1';
const CORE = ['./', 'style.css', 'store.js', 'audio.js', 'city.js', 'room.js', 'panels.js', 'main.js', 'vendor/three.js', 'vendor/pdf.js', 'manifest.webmanifest', 'icons/icon-180.png'];
const PHOTOS = ['seoul', 'busan', 'tokyo', 'paris', 'london', 'newyork', 'sydney'].flatMap(c => ['day', 'dusk', 'night'].map(t => `photos/${c}-${t}.jpg`));
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(CORE))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('studyroom-') && k !== NAME) await caches.delete(k);
  await clients.claim();
  const c = await caches.open(NAME); for (const p of PHOTOS) if (!await c.match(p)) await c.add(p).catch(() => { });
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), mine = u.origin === location.origin, font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || !(mine || font)) return;
  e.respondWith((async () => {
    const c = await caches.open(NAME), key = mine && e.request.mode === 'navigate' ? './' : e.request, old = await c.match(key, { ignoreSearch: mine });
    const fresh = fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(key, r.clone()); return r; });
    if (old && (font || /\/(photos|vendor|icons)\//.test(u.pathname))) { fresh.catch(() => { }); return old; }
    if (!old) return fresh;
    return Promise.race([fresh, new Promise(ok => setTimeout(() => ok(old), 2500))]).catch(() => old);
  })());
});
