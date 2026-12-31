/* Offline support for Guns N' Sofas.
 * Bump VERSION whenever app files change so phones pick up the update. */
const VERSION = 'gns-v1.1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/styles.css', 'data/chords.js', 'data/songs.js', 'js/app.js', 'js/arcade.js', 'js/audio.js', 'js/chord-changes.js', 'js/coach.js', 'js/core.js', 'js/game.js', 'js/hear-pattern.js', 'js/play-view.js', 'js/player.js', 'js/shell.js', 'js/theme.js', 'js/tuner.js', 'js/tv-mode.js', 'js/views.js', 'samples/As2.mp3', 'samples/As3.mp3', 'samples/As4.mp3', 'samples/Cs3.mp3', 'samples/Cs4.mp3', 'samples/E2.mp3', 'samples/E3.mp3', 'samples/E4.mp3', 'samples/G2.mp3', 'samples/G3.mp3', 'samples/G4.mp3', 'icons/favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* App code (pages, scripts, styles, song data) comes from the network first, so updates show up on the next open.
 * The saved copy is used only when offline. Samples, icons, and fonts come from the cache first because they rarely change. */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameSite = url.origin === location.origin;
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameSite && !isFont) return;
  const isAsset = isFont || /\/(samples|icons)\//.test(url.pathname);
  e.respondWith(caches.open(VERSION).then(async cache => {
    if (isAsset) {
      const cached = await cache.match(req, { ignoreSearch: sameSite });
      if (cached) return cached;
      const res = await fetch(req);
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      throw err;
    }
  }));
});
