// Version B ist von Version A im Hauptordner getrennt: eigene Dateien, eigener Speicher, eigener Abgleich.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { makeBackup, parseBackup } from '../src/backupData';
import { unwrap, wrap } from '../src/carry';
import { fromCode, toCode } from '../src/syncBox';
import { app } from './rest';

const root = join(__dirname, '..');
const files = (dir: string): string[] => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.(tsx?|jsx?|json|html|webmanifest)$/.test(f.name) ? [join(dir, f.name)] : []));
const list = ['App.tsx', 'index.ts', 'app.json', 'app.config.js', 'package.json', 'tsconfig.json', ...files('src'), ...files('public'), ...files('mitteilungen')], text = (f: string) => readFileSync(join(root, f), 'utf8');
/** Führt public/sw.js mit einem nachgebauten Browser aus: Fasst die App diese Adresse an? */
const touches = (dir: string, path: string, mode = 'navigate') => {
  const on: Record<string, (e: any) => void> = {}, at = 'https://beispiel.de' + dir, self = { location: new URL(at + 'sw.js'), addEventListener: (n: string, f: (e: any) => void) => { on[n] = f; } };
  const caches = { open: async () => ({ match: async () => undefined, put: async () => {}, keys: async () => [] }), match: async () => new Response('') }, none = async () => new Response('', { status: 503 });
  new Function('self', 'location', 'caches', 'fetch', readFileSync(join(root, 'public/sw.js'), 'utf8'))(self, self.location, caches, none);
  let hit = false;
  on.fetch({ request: { url: 'https://beispiel.de' + path, method: 'GET', mode }, respondWith: (p: Promise<unknown>) => { hit = true; p.catch(() => {}); }, waitUntil: (p: Promise<unknown>) => { p.catch(() => {}); } });
  return hit;
};

test('Version B benutzt keine Datei außerhalb ihres Ordners', () => {
  assert.ok(list.length > 50);
  const out = list.flatMap((f) => [...text(f).matchAll(/(?:from|import|require\()\s*\(?['"](\.[^'"]+)['"]/g)].map((m) => normalize(join(dirname(f), m[1]))).filter((x) => x.startsWith('..')).map((x) => `${f}: ${x}`));
  assert.deepEqual(out, []);
  assert.ok(existsSync(join(root, 'package-lock.json')) && existsSync(join(root, 'assets/icon.png')));
});
test('Version B benutzt keinen Speicher und keinen Abgleich von Version A', () => {
  const theirs = /['"`](?:ausgaben\b|kalender-uebergabe)|\balten? App\b|PLANER-DATEN1|Mein Planer: |\bPLANER1\b|\bDIENST1\b|planer-mitteilungen/;
  assert.deepEqual(list.filter((f) => theirs.test(text(f))), []);
});
test('Der Offline-Speicher von Version B fasst nur ihren eigenen Ordner an', () => {
  const t = (path: string, mode?: string) => touches('/DaySell/version-b/', '/DaySell/' + path, mode);
  assert.deepEqual([t('version-b/'), t('version-b/index.html'), t('version-b/_expo/static/js/web/x.js', 'script')], [true, true, true]);
  assert.deepEqual([t(''), t('index.html'), t('_expo/static/js/web/x.js', 'script'), t('version-b/kalender/')], [false, false, false, false]);
});
test('Version B nimmt keine Sicherung, keine kopierten Daten und keinen Code von Version A', async () => {
  const json = JSON.stringify(makeBackup({ ...app(), name: '', photos: {} })), theirs = json.replace('"app":"planer-b"', '"app":"ausgaben"');
  assert.ok(parseBackup(json) && theirs !== json);
  assert.throws(() => parseBackup(theirs), /keine Sicherung dieser App/);
  const text = await wrap(json);
  assert.equal(await unwrap(text), json);
  assert.equal(await unwrap(text.replace('PLANERB-', 'PLANER-')), null);
  const l = { gist: 'a'.repeat(32), key: 'k'.repeat(43), token: 't'.repeat(40) }, code = toCode(l as Parameters<typeof toCode>[0]);
  assert.ok(fromCode(code) && !fromCode(code.replace('PLANERB1', 'PLANER1')));
});
