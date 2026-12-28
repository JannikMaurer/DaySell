// Gibt den übergebenen Termin unter einer echten Adresse aus. Sonst greift er nirgends ein.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !new URL(e.request.url).pathname.endsWith('.ics')) return;
  e.respondWith(
    caches.open('kalender-uebergabe').then((box) => box.match(e.request, { ignoreSearch: true }))
      .then((hit) => hit || new Response('Der Termin ist nicht mehr da. Bitte übergib ihn in der App noch einmal.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })),
  );
});
