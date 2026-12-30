// Offline-Speicher: Die App startet auch ohne Internet.
// Seite: erst aus dem Netz (für Updates), sonst aus dem Speicher.
// Alles andere trägt eine Prüfsumme im Namen und kommt aus dem Speicher.
const CACHE = 'planer-b-v1';
/** Welche Bilder die aktuelle Version braucht. */
const LIST = 'bilderliste.json';
// Ordner, in dem die App liegt: „/“ bei Netlify, „/DaySell/“ bei GitHub Pages.
const ROOT = new URL('./', self.location).pathname;
/** Gehört diese Adresse zur App? Andere Ordner darunter sind eigene Seiten mit eigenem Speicher. */
const mine = (path) => path.startsWith(ROOT) && /^([^/]*$|_expo\/|assets\/)/.test(path.slice(ROOT.length));
/** Die Seite der App selbst, nicht eine andere Seite in einem Unterordner. */
const isPage = (path) => path === ROOT || path === ROOT + 'index.html';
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
  let fresh = false;
  const known = await cache.match(LIST);
  const list = [], add = (images) => Promise.all(images.map(async (i) => { if (!(await cache.match(i))) await cache.add(i).catch(() => {}); }));
  for (const src of scripts) {
    const hit = await cache.match(src);
    if (hit && known) continue;
    fresh = true;
    const js = hit ?? (await fetch(src));
    if (!js.ok) throw new Error('Programm nicht geladen: ' + src);
    const code = await js.clone().text();
    const images = [...new Set([...code.matchAll(/"([^"\s]*\/assets\/[^"\s]+\.(?:png|jpg|webp|svg|ttf|woff2))"/g)].map((m) => m[1]))];
    list.push(...images);
    // Ein fehlendes Bild darf den Offline-Start nicht verhindern. Was schon da ist, wird nicht noch einmal geladen.
    await add(images);
    // Erst die Liste, dann das Programm: Liegt das Programm im Speicher, passt die Liste schon dazu.
    await cache.put(LIST, new Response(JSON.stringify(list)));
    await cache.put(src, js);
  }
  await cache.put(ROOT, res);
  // Programme früherer Versionen wegräumen.
  const keep = scripts.map((src) => new URL(src, self.location).href);
  for (const old of await cache.keys()) {
    if (old.url.includes('/_expo/static/js/') && !keep.includes(old.url)) await cache.delete(old);
  }
  // Alte Bilder erst beim nächsten Start wegräumen: Bis dahin ist noch die vorige Version offen und braucht sie.
  if (!fresh) {
    const used = await (await cache.match(LIST))?.json();
    if (used?.length) {
      const urls = new Set(used.map((i) => new URL(i, self.location).href));
      for (const old of await cache.keys()) if (old.url.includes('/assets/') && !urls.has(old.url)) await cache.delete(old);
      // Was beim ersten Mal nicht geladen werden konnte, kommt jetzt nach.
      await add(used);
    }
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const res = await fetch(ROOT, { cache: 'no-cache' });
    if (!res.ok) throw new Error('Seite nicht geladen');
    await remember(res);
    const cache = await caches.open(CACHE);
    await cache.addAll(['manifest.webmanifest', 'favicon.ico', 'schwan-180.png', 'schwan-192.png'].map((f) => new Request(ROOT + f, { cache: 'no-cache' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('planer-b-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || !mine(url.pathname)) return;

  if (req.mode === 'navigate') {
    if (!isPage(url.pathname)) return;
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

// Mitteilungen: Der Dienst schickt sie verschlüsselt, der Browser entschlüsselt sie. Neuere iPhones zeigen sie auch ohne dieses Skript.
self.addEventListener('push', (e) => {
  let n = {};
  try { n = e.data.json().notification || {}; } catch { /* unlesbar: Eine Mitteilung muss trotzdem erscheinen. */ }
  e.waitUntil((async () => {
    const tag = n.tag || 'planer', title = n.title || 'Dein Planer B';
    // Ohne Internet hat sich die App schon selbst gemeldet: Dann kommt dieselbe Mitteilung später ohne Ton nach.
    const known = await self.registration.getNotifications({ tag }).then((l) => l.some((x) => x.title === title), () => false);
    await self.registration.showNotification(title, { body: n.body || '', tag, renotify: !known, silent: known, lang: 'de', icon: ROOT + 'schwan-192.png', badge: ROOT + 'schwan-192.png' });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find((c) => isPage(new URL(c.url).pathname));
    return open ? open.focus() : self.clients.openWindow(ROOT);
  })());
});
