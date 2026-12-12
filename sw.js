// Nobel Lights offline support. Bump V when the file list changes.
const V = 'nl-v12';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './favicon.svg', './favicon-32.png',
  './img/logo-son-nguyen.svg',
  './fonts/inter-latin-wght-normal.woff2', './fonts/inter-latin-ext-wght-normal.woff2',
  './fonts/cinzel-latin-400-normal.woff2', './fonts/cinzel-latin-ext-400-normal.woff2',
  './fonts/cinzel-latin-700-normal.woff2', './fonts/cinzel-latin-ext-700-normal.woff2',
  './img/map-stops.jpg', './img/route-9-13.jpg', './img/route-palace.jpg',
  './audio/00-v2.mp3', './audio/01.mp3', './audio/02-v2.mp3', './audio/03.mp3', './audio/04.mp3',
  './audio/05.mp3', './audio/06.mp3', './audio/07.mp3', './audio/08-v2.mp3', './audio/09.mp3', './audio/10.mp3',
  './audio/11.mp3', './audio/12.mp3', './audio/13.mp3', './audio/14-v2.mp3',
  './img/stops/09.jpg',
  './img/stops/09-th.jpg',
  './img/stops/10.jpg',
  './img/stops/10-th.jpg',
  './img/stops/11.jpg',
  './img/stops/11-th.jpg',
  './img/stops/12.jpg',
  './img/stops/12-th.jpg',
  './img/stops/13.jpg',
  './img/stops/13-th.jpg',
  './img/stops/14.jpg',
  './img/stops/14-th.jpg',
  './img/stops/01.jpg',
  './img/stops/01-th.jpg',
  './img/stops/02.jpg',
  './img/stops/02-th.jpg',
  './img/stops/03.jpg',
  './img/stops/03-th.jpg',
  './img/stops/04.jpg',
  './img/stops/04-th.jpg',
  './img/stops/05.jpg',
  './img/stops/05-th.jpg',
  './img/stops/06.jpg',
  './img/stops/06-th.jpg',
  './img/stops/07.jpg',
  './img/stops/07-th.jpg',
  './img/stops/08.jpg',
  './img/stops/08-th.jpg'];

self.addEventListener('install', e => {
  // cache: 'reload' skips the browser's own HTTP cache, so a new version never copies stale files.
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // The page itself: network first so updates show up, cached copy when offline.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put('./index.html', copy)); }
      return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }

  // Recorded narration: served from the cache, including the partial (Range)
  // requests Safari makes for audio, so it also plays offline.
  if (url.origin === location.origin && url.pathname.includes('/audio/')) {
    e.respondWith(audio(req));
    return;
  }

  // Maps, icons, manifest and the Inter font: cached copy first, refreshed in the background.
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin === location.origin || fonts) {
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(V).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    }));
  }
});

async function audio(req) {
  const cache = await caches.open(V);
  let res = await cache.match(req.url, { ignoreSearch: true });
  if (!res) {
    try {
      res = await fetch(req.url);                   // whole file, no Range
      if (res.ok) await cache.put(req.url, res.clone());
    } catch (e) { return fetch(req); }
  }
  const range = req.headers.get('range');
  if (!range || !res.ok) return res;
  const buf = await res.arrayBuffer(), size = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let start = m[1] ? +m[1] : 0, end = m[2] ? +m[2] : size - 1;
  if (!m[1] && m[2]) { start = size - +m[2]; end = size - 1; }   // suffix range
  end = Math.min(end, size - 1);
  return new Response(buf.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg',
    'Content-Range': `bytes ${start}-${end}/${size}`,
    'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}
