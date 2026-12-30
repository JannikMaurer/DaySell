// Version A und Version B sind getrennt: Die App im Hauptordner darf nichts aus version-b/ benutzen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..');
const files = (dir: string): string[] => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.(tsx?|jsx?|json)$/.test(f.name) ? [join(dir, f.name)] : []));

/** Führt public/sw.js mit einem nachgebauten Browser aus: Fasst die App diese Adresse an? */
const touches = (dir: string, path: string, mode = 'navigate') => {
  const on: Record<string, (e: any) => void> = {}, at = 'https://beispiel.de' + dir, self = { location: new URL(at + 'sw.js'), addEventListener: (n: string, f: (e: any) => void) => { on[n] = f; } };
  const caches = { open: async () => ({ match: async () => undefined, put: async () => {}, keys: async () => [] }), match: async () => new Response('') }, none = async () => new Response('', { status: 503 });
  new Function('self', 'location', 'caches', 'fetch', readFileSync(join(root, 'public/sw.js'), 'utf8'))(self, self.location, caches, none);
  let hit = false;
  on.fetch({ request: { url: 'https://beispiel.de' + path, method: 'GET', mode }, respondWith: (p: Promise<unknown>) => { hit = true; p.catch(() => {}); }, waitUntil: (p: Promise<unknown>) => { p.catch(() => {}); } });
  return hit;
};

test('Version A benutzt nichts aus Version B', () => {
  const list = ['App.tsx', 'index.ts', 'app.json', 'app.config.js', 'package.json', ...files('src'), ...files('public'), ...files('mitteilungen')];
  assert.ok(list.length > 50);
  assert.deepEqual(list.filter((f) => readFileSync(join(root, f), 'utf8').includes('version-b')), []);
});

test('Der Offline-Speicher von Version A lässt Version B in Ruhe', () => {
  const t = (path: string, mode?: string) => touches('/DaySell/', '/DaySell/' + path, mode);
  assert.deepEqual([t(''), t('?x=1'), t('index.html'), t('_expo/static/js/web/x.js', 'script'), t('assets/x.webp', 'image'), t('schwan-192.png', 'image')], [true, true, true, true, true, true]);
  assert.deepEqual([t('version-b/'), t('version-b'), t('version-b/index.html'), t('version-b/_expo/static/js/web/x.js', 'script'), t('version-b/assets/x.webp', 'image'), t('kalender/')], [false, false, false, false, false, false]);
});
