// Version A und Version B sind getrennt: Die App im Hauptordner darf nichts aus version-b/ benutzen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..');
const files = (dir: string): string[] => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.(tsx?|jsx?|json)$/.test(f.name) ? [join(dir, f.name)] : []));

test('Version A benutzt nichts aus Version B', () => {
  const list = ['App.tsx', 'index.ts', 'app.json', 'app.config.js', 'package.json', ...files('src'), ...files('public'), ...files('mitteilungen')];
  assert.ok(list.length > 50);
  assert.deepEqual(list.filter((f) => readFileSync(join(root, f), 'utf8').includes('version-b')), []);
});
