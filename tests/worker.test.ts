// Der Offline-Speicher (public/sw.js) fasst nur die Dateien der App an, nicht andere Seiten in Unterordnern.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..');

/** Führt public/sw.js mit einem nachgebauten Browser aus: Fasst die App diese Adresse an? */
const touches = (dir: string, path: string, mode = 'navigate') => {
  const on: Record<string, (e: any) => void> = {}, at = 'https://beispiel.de' + dir, self = { location: new URL(at + 'sw.js'), addEventListener: (n: string, f: (e: any) => void) => { on[n] = f; } };
  const caches = { open: async () => ({ match: async () => undefined, put: async () => {}, keys: async () => [] }), match: async () => new Response('') }, none = async () => new Response('', { status: 503 });
  new Function('self', 'location', 'caches', 'fetch', readFileSync(join(root, 'public/sw.js'), 'utf8'))(self, self.location, caches, none);
  let hit = false;
  on.fetch({ request: { url: 'https://beispiel.de' + path, method: 'GET', mode }, respondWith: (p: Promise<unknown>) => { hit = true; p.catch(() => {}); }, waitUntil: (p: Promise<unknown>) => { p.catch(() => {}); } });
  return hit;
};

test('Der Offline-Speicher lässt andere Seiten in Ruhe', () => {
  const t = (path: string, mode?: string) => touches('/DaySell/', '/DaySell/' + path, mode);
  assert.deepEqual([t(''), t('?x=1'), t('index.html'), t('_expo/static/js/web/x.js', 'script'), t('assets/x.webp', 'image'), t('schwan-192.png', 'image')], [true, true, true, true, true, true]);
  assert.deepEqual([t('andere-seite/'), t('andere-seite'), t('andere-seite/index.html'), t('andere-seite/_expo/static/js/web/x.js', 'script'), t('andere-seite/assets/x.webp', 'image'), t('kalender/')], [false, false, false, false, false, false]);
});
