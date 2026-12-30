// Konten: Stand, Buchungen, Rechnungen vom Konto, Löschen, Abgleich. Alle Namen und Beträge sind erfunden. Heute ist der 30.12.2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { balances, cleanBook, counts, dropAccount, flowAll, freeColor, incomeIdeas, lastUsed, linesOf, type Account, type Move } from '../src/accounts';
import { cleanMoney, emptyMoney, payBill, type MoneyData } from '../src/money';
import { describeBackup, makeBackup, parseBackup } from '../src/backupData';
import { build, flatten, join, merge, stamp, texts } from '../src/sync';
import { emptySettings, type Entry, type Settings } from '../src/logic';
import { app, REST } from './rest';

const TODAY = '2026-12-30', at = (d: string, h = 12) => `${d}T${String(h).padStart(2, '0')}:00:00.000Z`;
const acc = (id: string, start: number, since = '2026-12-20', x: Partial<Account> = {}): Account => ({ id, name: id === 'a' ? 'Bank A' : id === 'b' ? 'Bank B' : 'Bargeld', color: 'privat', start, since, at: at(since), ...x });
const move = (id: string, k: string, amount: number, date: string, x: Partial<Move> = {}): Move => ({ id, acc: k, amount, what: id, date, t: at(date, 18), ...x });
const spend = (id: string, amount: number, date: string, x: Partial<Entry> = {}): Entry => ({ id, amount, what: id, env: 'essen', date, t: at(date, 18), ...x });

test('Der Stand rechnet mit Einnahmen, Ausgaben und Umbuchungen, jedes Konto für sich', () => {
  const list = [acc('a', 100000), acc('b', -2500), acc('c', 0)];
  const moves = [move('gehalt', 'a', 185000, '2026-12-28'), move('sparen', 'a', -50000, '2026-12-29', { to: 'b' }), move('gebuehr', 'b', -199, '2026-12-29')];
  const entries = [spend('markt', 2345, '2026-12-29', { acc: 'a' }), spend('kiosk', 350, '2026-12-30', { acc: 'c' }), spend('ohne', 9999, '2026-12-29'), spend('fremd', 700, '2026-12-29', { acc: 'weg' })];
  assert.deepEqual(balances(list, moves, entries, TODAY), { a: 100000 + 185000 - 50000 - 2345, b: -2500 + 50000 - 199, c: -350 });
  // Umbuchungen sind für alle Konten zusammen weder Einnahme noch Ausgabe.
  assert.deepEqual(flowAll(list, moves, entries, '2026-12'), { in: 185000, out: 199 + 2345 + 350 });
  assert.deepEqual(linesOf('b', moves, entries).map((l) => [l.what, l.amount, l.other]), [['sparen', 50000, 'a'], ['gebuehr', -199, undefined]]);
});

test('Was vor dem eingetragenen Stand war, wird nicht doppelt gerechnet', () => {
  const a = acc('a', 100000, '2026-12-28');
  assert.equal(counts(a, { date: '2026-12-27', t: at('2026-12-30') }, TODAY), false, 'früherer Tag, später nachgetragen');
  assert.equal(counts(a, { date: '2026-12-28', t: at('2026-12-28', 9) }, TODAY), false, 'selber Tag, vorher erfasst');
  assert.equal(counts(a, { date: '2026-12-28', t: at('2026-12-28', 13) }, TODAY), true, 'selber Tag, nachher erfasst');
  assert.equal(counts(a, { date: '2026-12-29', t: at('2026-12-29', 1) }, TODAY), true);
  assert.equal(counts(a, { date: '2026-12-31', t: at('2026-12-29', 1) }, TODAY), false, 'liegt noch vor uns');
  assert.equal(counts(a, { date: '2026-12-31', t: at('2026-12-29', 1) }, '2026-12-31'), true);
});

const settings: Settings = { ...emptySettings(), income: [], env: [], fixed: [{ id: 'miete', name: 'Miete', amount: '640', day: 1, acc: 'a' }, { id: 'handy', name: 'Handy', amount: '19,99', day: 28, acc: 'b' }, { id: 'strom', name: 'Strom', amount: '55', day: 15 }] };
const money = (x: Partial<MoneyData> = {}): MoneyData => ({ ...emptyMoney(), accounts: [acc('a', 100000), acc('b', 5000)], ...x });

test('Eine Rechnung geht beim Abhaken vom Konto ab und kommt beim Aufheben zurück', () => {
  const m = payBill(settings, money(), 'handy@2026-12', TODAY, at(TODAY));
  assert.deepEqual(m.paid, ['handy@2026-12']);
  assert.deepEqual(m.moves, [{ id: 'handy@2026-12', acc: 'b', amount: -1999, what: 'Handy', date: '2026-12-28', t: at(TODAY) }]);
  assert.equal(balances(m.accounts, m.moves, [], TODAY).b, 3001);
  // Ändert sich die Rechnung später, bleibt das schon Abgebuchte, wie es war.
  const dearer = { ...settings, fixed: settings.fixed.map((r) => (r.id === 'handy' ? { ...r, amount: '29,99', acc: 'a' } : r)) };
  assert.equal(balances(m.accounts, m.moves, [], TODAY).b, 3001);
  const back = payBill(dearer, m, 'handy@2026-12', TODAY);
  assert.deepEqual([back.paid, back.moves], [[], []]);
  // Im Voraus bezahlt zählt ab heute, vor dem Stand Fälliges steckt schon darin.
  assert.equal(payBill(settings, money(), 'miete@2027-01', TODAY).moves[0].date, TODAY);
  const early = payBill(settings, money(), 'miete@2026-12', TODAY);
  assert.equal(early.moves[0].date, '2026-12-01');
  assert.equal(balances(early.accounts, early.moves, [], TODAY).a, 100000);
  // Ohne Konto oder mit einem gelöschten wird nur abgehakt.
  assert.deepEqual(payBill(settings, money(), 'strom@2026-12', TODAY).moves, []);
  assert.deepEqual([payBill(settings, money({ accounts: [] }), 'handy@2026-12', TODAY)].map((x) => [x.paid.length, x.moves.length]), [[1, 0]]);
  // Auch Raten.
  const debt = { id: 'laptop', name: 'Laptop', start: 60000, since: '2026-10-01', rate: 0, monthly: 5000, day: 29, extra: [], acc: 'b' };
  assert.equal(balances(money().accounts, payBill(settings, money({ debts: [debt] }), 'laptop@2026-12', TODAY).moves, [], TODAY).b, 0);
});

test('Ein Konto löschen lässt die anderen stimmen', () => {
  const m = money({ moves: [move('gehalt', 'a', 1000, '2026-12-28'), move('hin', 'a', -300, '2026-12-28', { to: 'b' }), move('her', 'b', -100, '2026-12-29', { to: 'a', what: '' })] });
  const before = balances(m.accounts, m.moves, [], TODAY), next = dropAccount(m, 'a');
  assert.equal(balances(next.accounts, next.moves, [], TODAY).b, before.b);
  assert.deepEqual(next.moves.map((x) => [x.id, x.acc, x.amount, x.what, x.to]), [['hin', 'b', 300, 'hin', undefined], ['her', 'b', -100, 'An Bank A', undefined]]);
  assert.deepEqual(cleanMoney(next), next);
  assert.equal(freeColor(m.accounts), 'freizeit');
});

test('Vorschläge: Einkommen aus dem Budget, dann frühere Einnahmen, zuletzt benutztes Konto', () => {
  const moves = [move('Flohmarkt', 'a', 2000, '2026-12-21'), move('Gehalt', 'a', 185000, '2026-12-22'), move('Gebühr', 'b', -100, '2026-12-23'), move('miete@2026-12', 'a', -64000, '2026-12-24')];
  assert.deepEqual(incomeIdeas([{ name: 'Gehalt', cents: 185000 }, { name: ' ', cents: 5 }], moves, ''), [{ what: 'Gehalt', amount: 185000 }, { what: 'Flohmarkt', amount: null }]);
  assert.deepEqual(incomeIdeas([{ name: 'Gehalt', cents: 0 }], moves, 'geh'), [{ what: 'Gehalt', amount: null }]);
  const list = money().accounts;
  assert.equal(lastUsed(list, moves, []), 'b', 'Rechnungen zählen nicht als benutzt');
  assert.equal(lastUsed(list, moves, [spend('x', 1, '2026-12-25', { acc: 'a' }), spend('y', 1, '2026-12-26')]), 'a');
  assert.equal(lastUsed(list, [], []), 'a');
  assert.equal(lastUsed([], [], []), null);
});

test('Unstimmiges fällt beim Laden weg, der Rest bleibt', () => {
  const ok = move('m1', 'a', -500, '2026-12-21', { to: 'b' });
  const r = cleanBook({
    accounts: [acc('a', 1), acc('a', 2), acc('b', -3, '2026-12-20', { color: 'quatsch' as never }), { ...acc('c', 1), start: 1.5 }, { ...acc('d', 1), since: '2026-13-01' }, { ...acc('x:y', 1) }, null, 'nein'],
    moves: [ok, ok, move('m2', 'weg', 5, '2026-12-21'), move('m3', 'a', 0, '2026-12-21'), move('m4', 'a', 700, '2026-12-21', { to: 'b' }), move('m5', 'a', -7, '2026-12-21', { to: 'a' }), move('m6', 'a', -8, '2026-12-21', { to: 'weg' }), { ...move('m7', 'a', 9, 'gestern') }],
  });
  assert.deepEqual(r.accounts.map((a) => [a.id, a.start, a.color]), [['a', 1, 'privat'], ['b', -3, 'privat']]);
  assert.deepEqual(r.moves.map((m) => [m.id, m.amount, m.to]), [['m1', -500, 'b'], ['m4', 700, undefined], ['m5', -7, undefined], ['m6', -8, undefined]]);
  for (const v of [null, undefined, 5, [], { accounts: {}, moves: 'x' }]) assert.deepEqual(cleanBook(v), { accounts: [], moves: [] });
  assert.deepEqual(cleanMoney({ paid: [], debts: [] }), emptyMoney(), 'alte Daten ohne Konten');
});

test('Sicherung und Abgleich nehmen Konten, Buchungen und die Zuordnung mit', () => {
  const m = payBill(settings, money({ moves: [move('gehalt', 'a', 185000, '2026-12-28')] }), 'handy@2026-12', TODAY, at(TODAY));
  const s = app({ settings, money: m, months: { '2026-12': [spend('markt', 2345, '2026-12-29', { acc: 'a' })] } });
  const b = parseBackup(JSON.stringify(makeBackup({ ...REST, ...s, name: '' })));
  assert.deepEqual([b.money, b.settings.fixed, b.months['2026-12'][0].acc], [m, settings.fixed, 'a']);
  assert.match(describeBackup({ ...REST, ...s, name: '' }), /2 Konten/);
  // Beide Geräte haken offline dieselbe Rechnung ab: Sie geht nur einmal ab.
  const start = app({ settings, money: money() }), cells = stamp({}, {}, flatten(start), 1000, 'x').cells, base = texts(flatten(start));
  const one = { ...start, money: payBill(settings, start.money, 'handy@2026-12', TODAY, at(TODAY, 8)) }, two = { ...start, money: { ...payBill(settings, start.money, 'handy@2026-12', TODAY, at(TODAY, 9)), moves: [...payBill(settings, start.money, 'handy@2026-12', TODAY, at(TODAY, 9)).moves, move('oma', 'a', 5000, TODAY)] } };
  const r = build(merge(stamp(cells, base, flatten(one), 2000, 'x').cells, stamp(cells, base, flatten(two), 2000, 'y').cells).cells, start);
  assert.deepEqual(balances(r.money.accounts, r.money.moves, [], TODAY), { a: 105000, b: 3001 });
});

test('Kommt ein Gerät dazu, gibt es ein gleichnamiges Konto danach nur einmal', () => {
  const there = app({ settings, money: money({ accounts: [acc('a', 0)], moves: [move('m1', 'a', 1000, '2026-12-28', { what: 'Oma' })] }) });
  const here = app({ money: { ...emptyMoney(), accounts: [{ ...acc('q', 7700, '2026-12-25'), name: 'bank a ' }, { ...acc('z', 900), name: 'Bargeld' }], moves: [move('n1', 'q', 1000, '2026-12-28', { what: 'oma' }), move('n2', 'q', -400, '2026-12-29', { to: 'z' })] }, months: { '2026-12': [spend('e', 100, '2026-12-29', { acc: 'q' })] } });
  const s = stamp({}, {}, flatten(there), 1000, 'x'), r = build(join(here, s.cells, s.clock, 'y').cells, here);
  assert.deepEqual(r.money.accounts.map((a) => [a.id, a.name, a.start, a.since]), [['a', 'Bank A', 0, '2026-12-20'], ['z', 'Bargeld', 900, '2026-12-20']]);
  assert.deepEqual(r.money.moves.map((m) => [m.acc, m.amount, m.to]), [['a', 1000, undefined], ['a', -400, 'z']]);
  assert.equal(r.months['2026-12'][0].acc, 'a');
  assert.deepEqual(balances(r.money.accounts, r.money.moves, r.months['2026-12'], TODAY), { a: 1000 - 400 - 100, z: 1300 });
});
