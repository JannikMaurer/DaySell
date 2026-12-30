import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asLines, cleanItems, newItem, readLines, seriesOf, setState, sortItems, split, sums, takeOver, tick, webLink, type Item } from '../src/collection';
import { cleanDays, emptyDays, noteOf, setNote, setWeek, tickTop, tops, until, weekOf, writeTop } from '../src/days';
import { cleanPrefs, emptyPrefs } from '../src/prefs';
import { CLOSED, GROUPS, SECTIONS, groupOf, planerName, sectionById } from '../src/sections';
import { cleanPlans, coverFor, newCost, newPlan, tripDates, tripMoney, type PlanDraft } from '../src/plans';
import { find, matches, type Pool } from '../src/search';
import { emptySettings } from '../src/logic';
import { newEvent } from '../src/calendar';
import { newTask } from '../src/tasks';
import { emptyMoney } from '../src/money';
import { load } from './rest';

const T = '2026-12-28';
const item = (list: Item['list'], title: string, o: Partial<Item> = {}): Item => ({ ...newItem({ list, title }), ...o });

/* ---------- Listen ---------- */
test('Listen: Titel und Autor, Name und Preis werden getrennt', () => {
  const s = (l: Item['list'], t: string) => { const x = split(l, t); return [x.title, x.by, x.price]; };
  assert.deepEqual(s('buch', 'Momo – Michael Ende'), ['Momo', 'Michael Ende', 0]);
  assert.deepEqual(s('buch', 'Der Schwarm von Frank Schätzing'), ['Der Schwarm', 'Frank Schätzing', 0]);
  assert.deepEqual(s('buch', 'Das Parfum von gestern'), ['Das Parfum von gestern', '', 0]);
  assert.deepEqual(s('buch', 'Spider-Man'), ['Spider-Man', '', 0]);
  assert.deepEqual(s('wunsch', 'Kopfhörer 89,90'), ['Kopfhörer', '', 8990]);
  assert.deepEqual(s('wunsch', 'Laptop: 1.299 €'), ['Laptop', '', 129900]);
  assert.deepEqual(s('wunsch', 'Sneaker (120 Euro)'), ['Sneaker', '', 12000]);
  assert.deepEqual(s('wunsch', 'iPhone 17'), ['iPhone 17', '', 0]);
  assert.deepEqual(s('bucket', 'Marathon in 3,50 Stunden'), ['Marathon in 3,50 Stunden', '', 0]);
});

test('Listen: Text aus den Notizen, mit Haken, Punkten und Doppelten', () => {
  const r = readLines('buch', '✓ Momo – Michael Ende\r\n\n- [x] Krabat\n- [ ] Tintenherz – Cornelia Funke\n☑️ Emil\n◦ Ronja ✅\n1. 1984\n• 1984\n☐ Sofies Welt\n   \n');
  assert.deepEqual(r.map((x) => [x.title, x.done]), [['Momo', true], ['Krabat', true], ['Tintenherz', false], ['Emil', true], ['Ronja', true], ['1984', false], ['Sofies Welt', false]]);
  assert.equal(r[2].by, 'Cornelia Funke');
  const own = [item('buch', 'momo', { by: 'michael ende' })];
  assert.deepEqual(takeOver(own, 'buch', r).added.map((x) => x.title).slice(0, 2), ['Krabat', 'Tintenherz']);
  assert.equal(takeOver([item('bucket', 'Krabat')], 'buch', r).added.length, 7);
  assert.deepEqual(readLines('buch', asLines([{ text: 'Krabat', done: true }, { text: '1984', done: false }])).map((x) => [x.title, x.done]), [['Krabat', true], ['1984', false]]);
});

const REIHEN = 'Meine Bücher 📚\nDie Nordsaga (Ida Beispiel)\n\t✓\tErster Sturm\n\t✓\tZweiter Sturm \n\t◦\tLetzter Sturm\n\nMondreihe\n\t◦\tHalbmond (2)\n\t◦\tNeumond (1)\n\n\t◦\tEinzelband (jeder hier liest das)\n\t◦\tletzter sturm\n\t✓\tHalbmond\n\t◦\t(Station 7)\n\t◦\tMomo (Michael Ende)\n\t◦\tAtlas (Illustrierte Ausgabe)';
test('Bücher: Reihen mit Autor kommen aus den Notizen, Doppeltes wird eins', () => {
  const r = readLines('buch', REIHEN);
  assert.deepEqual(r.map((x) => [x.title, x.by, x.series, x.part, x.done]), [
    ['Erster Sturm', 'Ida Beispiel', 'Die Nordsaga', 1, true], ['Zweiter Sturm', 'Ida Beispiel', 'Die Nordsaga', 2, true], ['Letzter Sturm', 'Ida Beispiel', 'Die Nordsaga', 3, false],
    ['Halbmond', '', 'Mondreihe', 2, true], ['Neumond', '', 'Mondreihe', 1, false],
    ['Einzelband', '', '', 0, false], ['Station 7', '', '', 0, false], ['Momo', 'Michael Ende', '', 0, false], ['Atlas (Illustrierte Ausgabe)', '', '', 0, false],
  ]);
  assert.equal(r[5].note, 'Jeder hier liest das');
  // Alles gelesen, aber eingerückt: die Zeile darüber ist trotzdem die Reihe.
  assert.deepEqual(readLines('buch', 'Trio – Ida Beispiel\n\t✓\tEins\n\t✓\tZwei').map((x) => [x.title, x.by, x.series]), [['Eins', 'Ida Beispiel', 'Trio'], ['Zwei', 'Ida Beispiel', 'Trio']]);
  // Nur Gelesenes markiert: keine Reihen.
  assert.deepEqual(readLines('buch', '1984\n✓ Krabat\nMomo').map((x) => [x.title, x.series]), [['1984', ''], ['Krabat', ''], ['Momo', '']]);
  assert.deepEqual(readLines('wunsch', 'Technik\n- Kopfhörer 89,90').map((x) => [x.title, x.price, x.series]), [['Technik', 0, ''], ['Kopfhörer', 8990, '']]);
});

test('Bücher: Übernehmen ergänzt Vorhandenes, Reihen sind nach Platz sortiert', () => {
  const r = readLines('buch', REIHEN), own = [item('buch', 'Neumond', { id: 'n', stars: 4 }), item('buch', 'zweiter sturm', { id: 'z', state: 2, doneAt: '2026-05-01', by: 'Ida Beispiel' })];
  const x = takeOver(own, 'buch', r);
  assert.deepEqual([x.items.length, x.added.length, x.filled], [9, 7, 2]);
  assert.deepEqual([x.items[0].stars, x.items[0].series, x.items[1].doneAt, x.items[1].title], [4, 'Mondreihe', '2026-05-01', 'zweiter sturm']);
  assert.deepEqual(own[0].series, '');
  const again = takeOver(x.items, 'buch', r);
  assert.deepEqual([again.items.length, again.added.length, again.filled], [9, 0, 0]);
  const s = seriesOf(x.items);
  assert.deepEqual(s.map((y) => [y.name, y.by, y.done, y.books.map((b) => b.title)]), [['Mondreihe', '', 1, ['Neumond', 'Halbmond']], ['Die Nordsaga', 'Ida Beispiel', 2, ['Erster Sturm', 'zweiter sturm', 'Letzter Sturm']]]);
  assert.deepEqual(cleanItems(JSON.parse(JSON.stringify(x.items))), x.items);
  assert.deepEqual(cleanItems([{ id: 'a', list: 'buch', title: 'Alt' }]).map((i) => [i.series, i.part]), [['', 0]]);
  assert.equal(x.items.find((i) => i.title === 'Halbmond')!.doneAt, null);
});

test('Listen: Abhaken merkt sich den Tag, Summen und Reihenfolge stimmen', () => {
  let l = [item('buch', 'A', { id: 'a', t: '1' }), item('buch', 'B', { id: 'b', t: '2', state: 2, doneAt: '2025-03-01' }), item('buch', 'C', { id: 'c', t: '3', state: 1 }), item('wunsch', 'W', { id: 'w', price: 500 }), item('wunsch', 'X', { id: 'x', price: 900, state: 2, doneAt: T })];
  l = tick(l, 'a', T);
  assert.deepEqual([l[0].state, l[0].doneAt], [2, T]);
  assert.deepEqual(setState(l[0], 2, '2027-01-01').doneAt, T);
  assert.deepEqual(sortItems(l, 'buch').map((i) => i.id), ['c', 'a', 'b']);
  assert.deepEqual(sums(l, 'buch', T), { all: 3, done: 2, open: 1, now: 1, year: 1, money: 0 });
  assert.deepEqual([sums(l, 'wunsch', T).money, sums(l, 'wunsch', T).open], [500, 1]);
  l = tick(l, 'a', T);
  assert.deepEqual([l[0].state, l[0].doneAt], [0, null]);
});

test('Listen: nur echte Internetadressen lassen sich öffnen', () => {
  assert.deepEqual(['shop.de/abc', 'https://www.shop.de/a?b=1', 'HTTP://x.de', 'shop.de:8080/a'].map(webLink), ['https://shop.de/abc', 'https://www.shop.de/a?b=1', 'HTTP://x.de', 'https://shop.de:8080/a']);
  for (const x of ['', 'javascript:alert(1)', 'data:text/html,x', 'file:///etc', 'zwei wörter.de', 'shop', 'https://', 'mailto:a@b.de']) assert.equal(webLink(x), null, x);
});

test('Listen: beschädigte Einträge fallen weg, Rest wird gerade gezogen', () => {
  const l = cleanItems([null, 5, { id: 'a' }, { id: 'a', list: 'buch', title: 'Ok', state: 1, stars: 9, price: -4, doneAt: T }, { id: 'a', list: 'buch', title: 'doppelt' }, { id: 'b', list: 'weg', title: 'x' }, { id: 'c', list: 'wunsch', title: 'W', state: 1, price: 12.5 }, { id: 'd', list: 'bucket', title: 'B', state: 2, doneAt: 'morgen' }]);
  assert.deepEqual(l.map((i) => [i.id, i.state, i.stars, i.price, i.doneAt]), [['a', 1, 0, 0, null], ['c', 0, 0, 0, null], ['d', 2, 0, 0, null]]);
  assert.deepEqual(cleanItems('x'), []);
  const own = [item('wunsch', 'W', { price: 5, link: 'a.de', img: 'f' })];
  assert.deepEqual(cleanItems(JSON.parse(JSON.stringify(own))), own);
});

/* ---------- Tag und Woche ---------- */
test('Tagesseite: drei Prioritäten, Leeres verschwindet wieder', () => {
  let d = emptyDays();
  d = setNote(d, T, { ...noteOf(d, T), top: writeTop(tops(), 1, 'Sport') });
  assert.deepEqual(noteOf(d, T).top.map((x) => x.text), ['', 'Sport', '']);
  d = setNote(d, T, { ...noteOf(d, T), top: tickTop(tickTop(noteOf(d, T).top, 0), 1) });
  assert.deepEqual(noteOf(d, T).top.map((x) => x.done), [false, true, false]);
  assert.equal(writeTop(noteOf(d, T).top, 1, ' ')[1].done, false);
  d = setNote(d, T, { mood: '', top: writeTop(noteOf(d, T).top, 1, '') });
  assert.deepEqual(d, emptyDays());
  d = setWeek(d, T, writeTop(weekOf(d, T), 0, 'Ruhe'));
  assert.equal(weekOf(d, T)[0].text, 'Ruhe');
  assert.deepEqual(cleanDays(JSON.parse(JSON.stringify(d))), d);
  assert.deepEqual(cleanDays({ days: { kaputt: {}, [T]: { top: [{ text: 5 }, null], mood: 7 } }, weeks: { [T]: 'x' } }), emptyDays());
  const other = setNote(emptyDays(), T, { mood: 'ruhig', top: tops() });
  const both = load({ days: d }, { days: other }).days;
  assert.deepEqual([noteOf(both, T).mood, weekOf(both, T)[0].text], ['ruhig', 'Ruhe']);
});

test('Countdown zerlegt die Zeit bis Mitternacht', () => {
  assert.deepEqual(until('2026-12-30', new Date(2026, 11, 28, 12, 20, 30).getTime()), { d: 1, h: 11, m: 39, s: 30 });
  assert.equal(until('2026-12-28', new Date(2026, 11, 28, 0, 0, 0).getTime()), null);
});

/* ---------- Reisen ---------- */
const trip = (title: string, o: Partial<PlanDraft> = {}) => newPlan({ kind: 'reise', title, note: '', start: null, end: null, money: 0, area: 'Persönlich', steps: [], days: 0, img: null, cover: '', ...o });
test('Reisen: Kosten je Bereich, Titelbild und alte Pläne ohne Kosten', () => {
  const p = { ...trip('Rom', { money: 50_000 }), costs: [newCost('Flug', 12_000, 'Anreise'), newCost('Pizza', 1_500, 'Essen'), newCost('Eis', 500, 'Essen')] };
  assert.deepEqual(tripMoney(p), { spent: 14_000, left: 36_000, cats: [{ cat: 'Anreise', sum: 12_000 }, { cat: 'Essen', sum: 2_000 }] });
  assert.deepEqual([coverFor({ title: 'Rom', cover: '' }), coverFor({ title: 'Romantikhotel', cover: 'japan' }), coverFor({ title: 'Mallorca mit Mama', cover: 'gibtsnicht' })], ['altstadt', 'japan', 'kueste']);
  assert.equal(coverFor({ title: 'Xyz', cover: '' }), coverFor({ title: 'Xyz', cover: '' }));
  assert.deepEqual(cleanPlans(JSON.parse(JSON.stringify([p]))), [p]);
  const when = (start: string | null, end: string | null) => tripDates(trip('X', { start, end }), T);
  assert.deepEqual([when('2027-10-02', '2027-10-16'), when('2026-12-30', '2027-01-03'), when('2026-05-30', '2026-06-02'), when('2027-04-10', null), when(null, null)], ['2. bis 16. Okt. 2027', '30. Dez. 2026 bis 3. Jan. 2027', '30. Mai bis 2. Juni', '10. Apr. 2027', '']);
  const { cover, costs, pics, ...old } = p;
  const [c] = cleanPlans([old]);
  assert.deepEqual([c.cover, c.costs, c.pics, c.title, c.money], ['', [], [], 'Rom', 50_000]);
  assert.deepEqual(cleanPlans([{ ...p, costs: [{ id: 'a', amount: -5 }, { id: 'b', amount: 5, cat: 'Quatsch', text: 3 }, null], pics: ['x', 'x', 4] }])[0].costs, [{ id: 'b', text: '', amount: 5, cat: 'Sonstiges' }]);
});

/* ---------- Menü und Suche ---------- */
test('Menü: jede Seite kommt genau einmal vor, Einstellungen des Geräts sind robust', () => {
  assert.equal(new Set(SECTIONS.map((s) => s.id)).size, SECTIONS.length);
  for (const g of GROUPS) for (const s of g.items) assert.equal(groupOf(s.id), g.id);
  assert.equal(groupOf('settings'), null);
  assert.equal(sectionById('buch').title, 'Buchliste');
  assert.deepEqual(['Lena', 'Jonas', ' ', 'Max'].map(planerName), ['Lenas Planer', 'Jonas’ Planer', 'Mein Planer', 'Max’ Planer']);
  assert.deepEqual(cleanPrefs(null), emptyPrefs());
  assert.deepEqual(cleanPrefs({ look: 'pink', closed: ['geld', 'x', 5], week: 'jahr', menu: false }), { look: 'auto', closed: ['geld'], week: null, menu: false, ring: true, note: true });
  assert.deepEqual(cleanPrefs({}).closed, CLOSED); assert.equal(cleanPrefs({ ring: false }).ring, false); assert.equal(cleanPrefs({ note: false }).note, false);
});

test('Suche findet alles, auch ohne Umlautpunkte und in Schritten', () => {
  assert.ok(matches('Müller Straße', 'strasse MULLER') && !matches('Müller', 'maier'));
  const base = { note: '', place: '', from: null, to: null, cat: 'privat', rule: null, skip: [], cost: 0 };
  const p: Pool = {
    events: [{ ...newEvent({ ...base, title: 'Zahnärztin', start: '2027-01-05', end: '2027-01-05' } as never) }], tasks: [newTask({ title: 'Zahnbürste kaufen' })], plans: [{ ...trip('Lissabon'), steps: [{ id: '1', text: 'Zahnpasta', done: false }] }], vision: [],
    items: [item('buch', 'Weiße Zähne', { by: 'Zadie Smith' }), item('wunsch', 'Kopfhörer', { price: 8990 })], habits: { habits: [], log: {} }, goals: [], money: emptyMoney(), today: T,
    settings: { ...emptySettings(), fixed: [{ id: 'z', name: 'Zahnzusatz', amount: '12' }] }, entries: [{ id: 'e', amount: 300, what: 'Zahnseide', env: '', date: T, t: '' }],
  };
  assert.deepEqual(find('zahn', p).map((g) => [g.group, g.hits.map((h) => h.label)]), [['Termine', ['Zahnärztin']], ['To-Dos', ['Zahnbürste kaufen']], ['Ziele, Reisen und Projekte', ['Lissabon']], ['Buchliste', ['Weiße Zähne']], ['Rechnungen und Schulden', ['Zahnzusatz']], ['Ausgaben', ['Zahnseide']]]);
  assert.deepEqual(find('zadie', p)[0].hits[0].label, 'Weiße Zähne');
  assert.equal(find('wochen', p)[0].hits[0].label, 'Wochenplaner');
  assert.ok(find('', p)[0].hits.length > 5);
  assert.deepEqual(find('qqqq', p), []);
});
