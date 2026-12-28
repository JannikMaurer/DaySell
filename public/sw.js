// Offline-Speicher: Die App startet auch ohne Internet.
// Seite: erst aus dem Netz (für Updates), sonst aus dem Speicher.
// Alles andere trägt eine Prüfsumme im Namen und kommt aus dem Speicher.
const CACHE = 'ausgaben-v4';
// Ordner, in dem die App liegt: „/“ bei Netlify, „/DaySell/“ bei GitHub Pages.
const ROOT = new URL('./', self.location).pathname;
// Bei schlechtem Netz nicht ewig auf die Seite warten.
const PATIENCE = 4000;

/**
 * Legt eine Seite erst dann in den Speicher, wenn auch ihr Programm und ihre Bilder dort liegen.
 * So passt der gespeicherte Stand immer zusammen und startet offline.
 */
async function remember(res) {
  const cache = await caches.open(CACHE);
  const html = await res.clone().text();
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
  for (const src of scripts) {
    if (await cache.match(src)) continue;
    const js = await fetch(src);
    if (!js.ok) throw new Error('Programm nicht geladen: ' + src);
    const code = await js.clone().text();
    const images = [...new Set([...code.matchAll(/"([^"\s]*\/assets\/[^"\s]+\.(?:png|jpg|webp|svg|ttf|woff2))"/g)].map((m) => m[1]))];
    // Ein fehlendes Bild darf den Offline-Start nicht verhindern.
    await Promise.all(images.map((i) => cache.add(i).catch(() => {})));
    await cache.put(src, js);
  }
  await cache.put(ROOT, res);
  // Programme früherer Versionen wegräumen.
  const keep = scripts.map((src) => new URL(src, self.location).href);
  for (const old of await cache.keys()) {
    if (old.url.includes('/_expo/static/js/') && !keep.includes(old.url)) await cache.delete(old);
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const res = await fetch(ROOT, { cache: 'no-cache' });
    if (!res.ok) throw new Error('Seite nicht geladen');
    await remember(res);
    const cache = await caches.open(CACHE);
    await cache.addAll(['manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png'].map((f) => new Request(ROOT + f, { cache: 'no-cache' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('ausgaben-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(ROOT)) return;
  // Die Übergabe von Terminen ist eine eigene kleine Seite und gehört nicht in den Speicher der App.
  if (url.pathname.startsWith(ROOT + 'kalender/')) return;

  if (req.mode === 'navigate') {
    const net = fetch(req);
    // Im Hintergrund merken, auch wenn die Seite schon aus dem Speicher kam.
    e.waitUntil(net.then((res) => (res.ok ? remember(res.clone()) : undefined)).catch(() => {}));
    e.respondWith((async () => {
      const cached = await caches.match(ROOT);
      if (!cached) return net;
      const slow = new Promise((resolve) => setTimeout(() => resolve(null), PATIENCE));
      const res = await Promise.race([net.catch(() => null), slow]);
      return res && res.ok ? res : cached;
    })());
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy))); }
      return res;
    })),
  );
});
