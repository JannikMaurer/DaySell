import test from 'node:test';
import assert from 'node:assert/strict';
import { AREA_IDS, cleanFolders, folderOrder, place, type AreaId } from '../src/folders';
import { makeBackup, parseBackup, type AppData } from '../src/backupData';
import { build, flatten, merge, stamp, texts, type Shared } from '../src/sync';
import { emptyTimer } from '../src/timer';
import { app, load } from './rest';

const prev = { timer: emptyTimer(), name: null };
const own = (...ids: AreaId[]) => cleanFolders(ids);

test('Ohne eigene Reihenfolge: am Handy wie im Verzeichnis, am iPad und Laptop die drei großen zuerst', () => {
  assert.deepEqual(folderOrder([], false), [...AREA_IDS]);
  assert.deepEqual(folderOrder([], true).slice(0, 5), ['reise', 'projekt', 'challenge', 'calendar', 'training']);
  for (const page of [true, false]) assert.deepEqual([...folderOrder([], page)].sort(), [...AREA_IDS].sort());
});

test('Eigene Reihenfolge gilt überall, Unbekanntes fällt weg, Fehlendes steht hinten', () => {
  const l = own('buch', 'liste');
  assert.deepEqual(l.slice(0, 4), ['buch', 'liste', 'calendar', 'training']); assert.equal(l.length, AREA_IDS.length);
  assert.deepEqual(folderOrder(l, true), l); assert.deepEqual(folderOrder(l, false), l);
  assert.deepEqual(cleanFolders(['buch', 'gibtsnicht', 'buch', 7, null, 'liste']), l);
  for (const v of [null, undefined, 'buch', {}, [], ['gibtsnicht'], 5]) assert.deepEqual(cleanFolders(v), []);
});

test('Umstellen: nach vorne, nach hinten, dazwischen, und nie über den Rand', () => {
  const l = [...AREA_IDS], n = l.length - 1;
  assert.deepEqual(place(l, 'buch', 0), ['buch', ...l.filter((x) => x !== 'buch')]);
  assert.equal(place(l, 'calendar', n)[n], 'calendar'); assert.equal(place(l, 'calendar', 99)[n], 'calendar'); assert.equal(place(l, 'buch', -3)[0], 'buch');
  assert.deepEqual(place(l, 'calendar', 2).slice(0, 4), ['training', 'tasks', 'calendar', 'overview']);
  assert.deepEqual(place(l, 'overview', 1).slice(0, 4), ['calendar', 'overview', 'training', 'tasks']);
  for (const id of l) for (let i = 0; i <= n; i++) { const r = place(l, id, i); assert.equal(r[i], id); assert.deepEqual([...r].sort(), [...l].sort()); }
});

test('Die Reihenfolge steht in der Sicherung. Fehlt sie dort, bleibt die von hier', () => {
  const data: AppData = { ...app({ folders: own('buch') }), name: '', photos: {} };
  assert.deepEqual(parseBackup(JSON.stringify(makeBackup(data))).folders, own('buch'));
  const { folders: _, ...old } = makeBackup(data); assert.deepEqual(parseBackup(JSON.stringify(old)).folders, []);
  assert.deepEqual(load({ folders: own('timer') }, {}).folders, own('timer'));
  assert.deepEqual(load({ folders: own('timer') }, { folders: own('buch') }).folders, own('buch'));
  assert.deepEqual(load({}, { folders: own('buch') }).folders, own('buch'));
});

test('Abgleich: Die spätere Reihenfolge gilt auf allen Geräten, auch „wie am Anfang“', () => {
  const a: Shared = app({ folders: own('buch') }), first = stamp({}, {}, flatten(a), 1, 'A').cells, base = texts(flatten(a));
  assert.deepEqual(build(first, prev).folders, own('buch'));
  const onA = stamp(first, base, flatten({ ...a, folders: own('timer') }), 100, 'A').cells, onB = stamp(first, base, flatten({ ...a, folders: own('liste') }), 200, 'B').cells;
  for (const [x, y] of [[onA, onB], [onB, onA]]) assert.deepEqual(build(merge(x, y).cells, prev).folders, own('liste'));
  const reset = stamp(onB, texts(flatten({ ...a, folders: own('liste') })), flatten({ ...a, folders: [] }), 300, 'A').cells;
  assert.deepEqual(build(merge(onB, reset).cells, prev).folders, []);
  // Ein Gerät mit einer älteren Fassung der App kennt die Reihenfolge nicht und löscht sie auch nicht.
  const { 'x/ordner': _, ...known } = texts(flatten(a)), later = stamp(first, known, flatten({ ...a, folders: [] }), 400, 'C');
  assert.equal(later.count, 0); assert.deepEqual(build(later.cells, prev).folders, own('buch'));
});
