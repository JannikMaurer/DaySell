import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NoAnswer, best, choices, coverUrl, coverless, findCovers, readHits, sameAuthor, sameTitle, searchUrl, type Hit, type Want } from '../src/covers';
import { newItem } from '../src/collection';

const hit = (title: string, by: string, cover: number, rank = 1): Hit => ({ title, by: [by], cover, rank });

test('Cover: Titel passen auch mit Untertitel, aber nicht bei Teilwörtern', () => {
  for (const [a, b] of [['Momo', 'MOMO'], ['Momo', 'Momo: Ein Märchenroman'], ['Krabat', 'Krabat (Sonderausgabe)'], ['Does It Hurt?', 'Does it Hurt'], ['Leder & Lerche', 'Leder and Lerche'], ["Teufel's Nacht", 'Teufel’s Nacht'], ['L.O.R.D.', 'LORD'], ['Café', 'Cafe – Roman']]) assert.ok(sameTitle(a, b), `${a} = ${b}`);
  for (const [a, b] of [['Momo', 'Momos Reise'], ['Krabat', 'Krabat zwei'], ['Emil', 'Emilia'], ['', 'Emil'], ['Emil und die Detektive', 'Emil']]) assert.ok(!sameTitle(a, b), `${a} ≠ ${b}`);
});

test('Cover: Autor passt über Nachname und Anfangsbuchstabe', () => {
  for (const [a, b] of [['Michael Ende', 'Michael Ende'], ['M. Ende', 'Michael Ende'], ['J. K. Rowling', 'Joanne K. Rowling'], ['Otfried Preussler', 'Otfried Preußler'], ['', 'Irgendwer']]) assert.ok(sameAuthor(a, [b]), `${a} = ${b}`);
  assert.ok(!sameAuthor('Michael Ende', ['Anna Ende']));
  assert.ok(!sameAuthor('Michael Ende', []));
});

test('Cover: bester Treffer, ohne Autor nur bei eindeutigem Titel', () => {
  const l = [hit('Momo: Das Hörbuch', 'Michael Ende', 1, 90), hit('Momo', 'Michael Ende', 2, 5), hit('Momo', 'Michael Ende', 3, 40), hit('Momo', 'Anna Fremd', 4, 99)];
  assert.equal(best({ title: 'Momo', by: 'Michael Ende' }, l)?.cover, 3);
  assert.equal(best({ title: 'Momo', by: '' }, l), null);
  assert.equal(best({ title: 'Momo', by: '' }, l.slice(0, 3))?.cover, 3);
  assert.equal(best({ title: 'Emil', by: '' }, l), null);
  assert.deepEqual(choices({ title: 'Momo', by: 'Michael Ende' }, [hit('Jim Knopf', 'Michael Ende', 9, 500), ...l, l[1]], 4).map((h) => h.cover), [1, 3, 2, 4]);
  assert.deepEqual(readHits({ docs: [{ title: 'A', cover_i: 7, author_name: ['B'], edition_count: 2 }, { title: 'Ohne Bild' }, { title: 'C', cover_i: -1 }, null] }), [{ title: 'A', by: ['B'], cover: 7, rank: 2 }]);
  assert.deepEqual(readHits('kaputt'), []);
  assert.ok(searchUrl({ title: 'Leder & Lerche', by: 'Ida B.' }, 5).includes('title=Leder%20%26%20Lerche&author=Ida%20B.&'));
});

const wants: Want[] = [{ id: 'a', title: 'Eins', by: 'Ida Beispiel' }, { id: 'b', title: 'Zwei', by: 'Ida Beispiel' }, { id: 'c', title: 'Drei', by: 'Ida Beispiel' }, { id: 'd', title: 'Vier', by: 'Udo Muster' }, { id: 'e', title: 'Fünf', by: '' }];
const world = (over: Partial<Parameters<typeof findCovers>[1]> = {}) => {
  const got: [string, string][] = [], asked: string[] = [], steps: number[] = [];
  const docs = [['Eins', 'Ida Beispiel', 1], ['Zwei', 'Ida Beispiel', 2], ['Vier', 'Udo Muster', 4], ['Fünf', 'Ada Eins', 5], ['Fünf', 'Bea Zwei', 6]].map(([title, by, cover_i]) => ({ title, author_name: [by], cover_i }));
  return { got, asked, steps, tools: { search: async (u: string) => { asked.push(u); return { docs }; }, load: async (u: string) => 'bild ' + u, onFound: async (id: string, d: string) => { got.push([id, d]); }, onStep: (n: number) => { steps.push(n); }, stopped: () => false, pause: async () => {}, ...over } };
};
test('Cover: sammelt je Autor, sucht den Rest einzeln und sagt, was fehlt', async () => {
  const w = world(), r = await findCovers(wants, w.tools);
  assert.deepEqual([r.found, r.missed.map((x) => x.id)], [3, ['e', 'c']]);
  assert.deepEqual(w.got.map((x) => x[0]).sort(), ['a', 'b', 'd']);
  assert.equal(w.got.find((x) => x[0] === 'd')![1], 'bild ' + coverUrl(4));
  // Ida einmal für alle, dann Drei, Vier und Fünf einzeln.
  assert.equal(w.asked.length, 4);
  assert.deepEqual(w.steps, [1, 2, 3, 4, 5]);
});

test('Cover: kein Netz, kaputte Bilder und Anhalten', async () => {
  const off = world({ search: async () => { throw new Error('offline'); } });
  await assert.rejects(findCovers(wants, off.tools), NoAnswer);
  let n = 0;
  const shaky = world(), old = shaky.tools.search;
  const r = await findCovers(wants, { ...shaky.tools, search: async (u) => { if (n++ === 0) throw new Error('429'); return old(u); } });
  assert.equal(r.found, 3);
  const empty = await findCovers(wants, world({ load: async () => { throw new Error('weg'); } }).tools);
  assert.deepEqual([empty.found, empty.missed.length], [0, 5]);
  let stop = false;
  const s = world({ stopped: () => stop }), f = s.tools.onFound;
  await findCovers(wants, { ...s.tools, onFound: async (a, b) => { stop = true; return f(a, b); } });
  assert.ok(s.got.length < 3 && s.asked.length === 1);
  await assert.rejects(findCovers(wants, world({ onFound: async () => { throw new Error('voll'); } }).tools), /voll/);
});

test('Cover: nur Bücher ohne Bild', () => {
  const l = [newItem({ list: 'buch', title: 'A' }), newItem({ list: 'buch', title: 'B', img: 'x' }), newItem({ list: 'wunsch', title: 'C' })];
  assert.deepEqual(coverless(l).map((x) => x.title), ['A']);
});
