// Konten: Stand, Buchungen, Rechnungen vom Konto, Löschen, Abgleich. Alle Namen und Beträge sind erfunden. Heute ist der 30.12.2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NO_ACCOUNT, balances, cleanBook, counts, dropAccount, flowAll, freeColor, incomeIdeas, labelled, lastUsed, legsOf, linesOf, makeLegs, nearName, routeOf, stopsOf, transfers, wayText, type Account, type Move } from '../src/accounts';
import { billsByAccount, billsIn, bookedElsewhere, cleanMoney, emptyMoney, isOff, nextDue, offMonths, openPerAccount, payBill, setOff, type MoneyData } from '../src/money';
import { describeBackup, makeBackup, parseBackup } from '../src/backupData';
import { build, flatten, join, merge, stamp, texts } from '../src/sync';
import { emptySettings, type Entry, type Settings } from '../src/logic';
import { costsFrom } from '../src/salary';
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

/* Zwei Banken, beide mit einem Tagesgeld, eine dazu mit Flexgeld. */
const tree = () => [acc('a', 100000), acc('b', 5000), acc('ta', 300000, '2026-12-20', { name: 'Tagesgeld', parent: 'a', color: 'arbeit' }), acc('fa', 20000, '2026-12-20', { name: 'Bank A Flexgeld', parent: 'a' }), acc('tb', 7000, '2026-12-20', { name: 'Tagesgeld', parent: 'b' })];

test('Unterkonten stehen hinter ihrer Bank und tragen ihren Namen', () => {
  const l = labelled(tree());
  assert.deepEqual(l.map((a) => [a.id, a.name, a.short]), [['a', 'Bank A', 'Bank A'], ['ta', 'Bank A Tagesgeld', 'Tagesgeld'], ['fa', 'Bank A Flexgeld', 'Flexgeld'], ['b', 'Bank B', 'Bank B'], ['tb', 'Bank B Tagesgeld', 'Tagesgeld']]);
  assert.equal(l[1].color, 'privat', 'Farbe wie die Bank');
  assert.deepEqual([nearName(l, 'ta', 'a'), nearName(l, 'ta', 'fa'), nearName(l, 'ta', 'b'), nearName(l, 'weg', 'b')], ['Tagesgeld', 'Tagesgeld', 'Bank A Tagesgeld', '']);
});

test('Vom Tagesgeld zu einer anderen Bank geht es über die normalen Konten', () => {
  const t = tree(), l = labelled(t), way = (x: string, y: string) => routeOf(t, x, y);
  assert.deepEqual([way('ta', 'b'), way('ta', 'tb'), way('a', 'tb'), way('ta', 'a'), way('ta', 'fa'), way('a', 'b')], [['ta', 'a', 'b'], ['ta', 'a', 'b', 'tb'], ['a', 'b', 'tb'], ['ta', 'a'], ['ta', 'fa'], ['a', 'b']]);
  assert.deepEqual([way('ta', 'b'), ['ta', 'b'], way('ta', 'tb'), ['ta', 'fa'], ['a', 'fa']].map((s) => wayText(l, s)), ['Tagesgeld → Bank A → Bank B', 'Bank A Tagesgeld → Bank B', 'Tagesgeld → Bank A → Bank B → Tagesgeld', 'Bank A Tagesgeld → Flexgeld', 'Bank A → Flexgeld']);
  const legs = makeLegs({ id: 'x', stops: way('ta', 'b'), amount: 25000, what: '', date: '2026-12-29', t: at('2026-12-29') });
  assert.deepEqual(legs.map((m) => [m.id, m.acc, m.to, m.amount]), [['x~1', 'ta', 'a', -25000], ['x~2', 'a', 'b', -25000]]);
  assert.ok(legs[0].t < legs[1].t, 'Reihenfolge bleibt erkennbar');
  // Jedes Konto stimmt für sich, das Konto dazwischen bleibt gleich, zusammen ist es genauso viel wie vorher.
  const b = balances(t, legs, [], TODAY);
  assert.deepEqual(b, { a: 100000, b: 30000, ta: 275000, fa: 20000, tb: 7000 });
  assert.deepEqual(flowAll(t, legs, [], '2026-12'), { in: 0, out: 0 });
  assert.deepEqual(linesOf('a', legs, []).map((x) => [x.amount, x.other]), [[25000, 'ta'], [-25000, 'b']]);
  // Ein direkter Schritt behält die alte Kennung, auch wenn die Buchung vorher mehrere hatte.
  assert.deepEqual(makeLegs({ id: 'x~2', stops: ['ta', 'b'], amount: 1, what: '', date: TODAY, t: at(TODAY) }).map((m) => m.id), ['x']);
});

test('Die Schritte einer Überweisung gehören zusammen, aber nur solange sie zusammenpassen', () => {
  const legs = makeLegs({ id: 'x', stops: ['ta', 'a', 'b', 'tb'], amount: 500, what: 'Sparen', date: TODAY, t: at(TODAY) }), other = move('y', 'a', -100, TODAY, { to: 'b' }), pay = move('z', 'a', -100, TODAY), all = [legs[2], other, legs[0], pay, legs[1]];
  assert.deepEqual(transfers(all).map((l) => l.map((m) => m.id)), [['x~1', 'x~2', 'x~3'], ['y']]);
  assert.deepEqual(stopsOf(legsOf(all, legs[1])), ['ta', 'a', 'b', 'tb']);
  assert.deepEqual([legsOf(all, other), legsOf(all, pay)], [[other], [pay]]);
  // Fehlt ein Schritt oder ist einer anders, steht jeder für sich.
  assert.deepEqual(transfers([legs[0], legs[2]]).map((l) => l.length), [1, 1]);
  assert.deepEqual(legsOf([legs[0], { ...legs[1], amount: -700 }], legs[0]), [legs[0]]);
  // Das Konto in der Mitte wird gelöscht: Alle anderen Stände bleiben, wie sie waren.
  const m = { accounts: tree(), moves: legs }, before = balances(m.accounts, m.moves, [], TODAY), cut = dropAccount(m, 'a'), after = balances(cut.accounts, cut.moves, [], TODAY);
  assert.deepEqual(after, { b: before.b, ta: before.ta, fa: before.fa, tb: before.tb });
  assert.deepEqual(cut.accounts.map((a) => [a.id, a.name, a.parent]), [['b', 'Bank B', undefined], ['ta', 'Bank A Tagesgeld', undefined], ['fa', 'Bank A Flexgeld', undefined], ['tb', 'Tagesgeld', 'b']]);
  assert.deepEqual(cleanBook(cut), cut);
});

test('Unterkonten überstehen Aufräumen, Sicherung und Abgleich', () => {
  assert.deepEqual(cleanBook({ accounts: tree(), moves: [] }).accounts, tree());
  const p = (list: Account[]) => cleanBook({ accounts: list, moves: [] }).accounts.map((a) => a.parent ?? null);
  assert.deepEqual(p([acc('a', 0, TODAY, { parent: 'weg' }), acc('b', 0, TODAY, { parent: 'b' })]), [null, null], 'ohne Bank stehen sie für sich');
  assert.deepEqual(p([acc('a', 0, TODAY, { parent: 'b' }), acc('b', 0, TODAY, { parent: 'a' })]), [null, null], 'kein Kreis');
  assert.deepEqual(p([acc('a', 0), acc('b', 0, TODAY, { parent: 'a' }), acc('c', 0, TODAY, { parent: 'b' })]), [null, 'a', null], 'nur eine Ebene');
  const legs = makeLegs({ id: 'x', stops: ['ta', 'a', 'b'], amount: 500, what: '', date: TODAY, t: at(TODAY) });
  const data = app({ money: money({ accounts: tree(), moves: legs }) });
  assert.deepEqual(parseBackup(JSON.stringify(makeBackup({ ...REST, ...data, name: '' }))).money, data.money);
  assert.deepEqual(build(stamp({}, {}, flatten(data), 0, 'g').cells, REST).money.accounts.map((a) => a.parent), tree().map((a) => a.parent));
  // Beide Geräte haben dieselben Konten getrennt angelegt: Danach gibt es jedes einmal, und jedes Tagesgeld bei seiner Bank.
  const twin = (x: string) => x + '2', theirs = tree().map((a) => ({ ...a, id: twin(a.id), ...(a.parent ? { parent: twin(a.parent) } : {}) })), there = stamp({}, {}, flatten(app({ money: money({ accounts: theirs }) })), 0, 'g').cells;
  const both = build(join(data, there, 9, 'h').cells, REST).money;
  assert.deepEqual(both.accounts.map((a) => [a.id, a.parent]), [['a2', undefined], ['b2', undefined], ['ta2', 'a2'], ['fa2', 'a2'], ['tb2', 'b2']]);
  assert.deepEqual(transfers(both.moves).map(stopsOf), [['ta2', 'a2', 'b2']]);
});

test('Wechselt eine Rechnung das Konto, findet sich die letzte Zahlung auf dem alten', () => {
  const l = [move('miete@2026-12', 'a', -64000, '2026-12-01'), move('miete@2026-11', 'a', -64000, '2026-11-01'), move('miete2@2026-12', 'a', -1, TODAY), move('miete', 'a', -1, TODAY), move('gehalt:miete:b', 'a', -1, TODAY, { to: 'b' })];
  const m: MoneyData = { ...emptyMoney(), accounts: [acc('a', 0), acc('b', 0)], moves: l }, ids = (id: string, k: string) => bookedElsewhere(m, id, k, TODAY).map((x) => x.id);
  assert.deepEqual([ids('miete', 'b'), ids('miete', 'a'), ids('miete', '-'), ids('miete', 'weg'), ids('strom', 'b')], [['miete@2026-12'], [], [], [], []]);
});

/** Was an einem Tag abgezogen wird und was erst noch kommt, je Konto. */
const open = (s: Settings, m: MoneyData, day: string) => Object.fromEntries(Object.entries(openPerAccount(s, m, day)).map(([id, o]) => [id, [o.count, o.sum, ...o.later.map((b) => b.name)]]));

test('Offene Rechnungen je Konto: Jedes Konto wird für sich gerechnet', () => {
  const s: Settings = { ...emptySettings(), income: [], env: [], fixed: [
    { id: 'miete', name: 'Miete', amount: '640', day: 1, acc: 'a' }, { id: 'strom', name: 'Strom', amount: '55,50', acc: 'a' }, { id: 'handy', name: 'Handy', amount: '19,99', day: 28, acc: 'b' },
    { id: 'verein', name: 'Verein', amount: '12', day: 30 }, { id: 'bar', name: 'Bar bezahlt', amount: '8', acc: NO_ACCOUNT }, { id: 'weg', name: 'Konto gelöscht', amount: '5', acc: 'gibtsnicht' }, { id: 'kfz', name: 'Versicherung', amount: '240', day: 15, every: 12, month: 1, acc: 'b' },
  ] };
  const debt = { id: 'rate', name: 'Laptop', start: 60000, since: '2026-10-01', rate: 0, monthly: 5000, day: 5, extra: [], acc: 'b' };
  let m = money({ debts: [debt] });
  const names = (key: string) => billsByAccount(billsIn(s, m, key), m).map((g) => [g.acc?.name ?? null, ...g.bills.map((b) => b.name)]);
  assert.deepEqual(names('2026-12'), [['Bank A', 'Miete', 'Strom'], ['Bank B', 'Laptop', 'Handy'], [null, 'Verein', 'Bar bezahlt', 'Konto gelöscht']]);
  assert.deepEqual(open(s, m, TODAY), { a: [2, 69550], b: [2, 6999] });
  // Abgezogen wird erst ab dem Tag der Rechnung. Vorher steht sie nur dabei. Ohne Tag zählt sie ab Monatsanfang.
  assert.deepEqual(open(s, m, '2027-01-01'), { a: [2, 69550], b: [0, 0, 'Laptop', 'Versicherung', 'Handy'] });
  assert.deepEqual(open(s, m, '2027-01-04').b, [0, 0, 'Laptop', 'Versicherung', 'Handy']); assert.deepEqual(open(s, m, '2027-01-05').b, [1, 5000, 'Versicherung', 'Handy']);
  assert.deepEqual(open(s, m, '2027-01-14').b, [1, 5000, 'Versicherung', 'Handy']); assert.deepEqual(open(s, m, '2027-01-15').b, [2, 29000, 'Handy']); assert.deepEqual(open(s, m, '2027-01-31').b, [3, 30999]);
  // Beim Abhaken wandert der Betrag vom Abzug in den Kontostand. Was am Ende bleibt, ändert sich nicht.
  const rest = (id: string) => balances(m.accounts, m.moves, [], TODAY)[id] - (openPerAccount(s, m, TODAY)[id]?.sum ?? 0);
  const before = [rest('a'), rest('b')]; assert.deepEqual(before, [30450, -1999]);
  m = payBill(s, m, 'handy@2026-12', TODAY); m = payBill(s, m, 'strom@2026-12', TODAY);
  assert.deepEqual([rest('a'), rest('b')], before); assert.deepEqual(open(s, m, TODAY), { a: [1, 64000], b: [1, 5000] });
  // War sie schon im eingetragenen Stand, fällt nur der Abzug weg.
  m = payBill(s, m, 'miete@2026-12', TODAY); assert.equal(rest('a'), before[0] + 64000); assert.equal(openPerAccount(s, m, TODAY).a, undefined);
  // Bezahltes bleibt bei dem Konto stehen, von dem es abging, auch wenn die Rechnung inzwischen zu einem anderen gehört.
  s.fixed[2] = { ...s.fixed[2], acc: 'a' };
  assert.deepEqual(names('2026-12')[1], ['Bank B', 'Laptop', 'Handy']); assert.deepEqual(names('2027-01')[0], ['Bank A', 'Miete', 'Handy', 'Strom']);
  // Ohne Konten gibt es nichts aufzuteilen.
  assert.deepEqual(billsByAccount(billsIn(s, emptyMoney(), '2026-12'), emptyMoney()).map((g) => g.acc), [null]); assert.deepEqual(openPerAccount(s, emptyMoney(), TODAY), {});
});

test('Eine Rechnung fällt einen Monat aus und zählt dann nirgends mit', () => {
  const s: Settings = { ...emptySettings(), income: [], env: [], fixed: [{ id: 'fit', name: 'Fitness', amount: '30', day: 28, acc: 'a' }, { id: 'miete', name: 'Miete', amount: '640', day: 30, acc: 'a' }, { id: 'kfz', name: 'Versicherung', amount: '240', day: 15, every: 12, month: 1, acc: 'b' }] };
  const names = (m: MoneyData, key: string, off = false) => billsIn(s, m, key, off).map((b) => b.name);
  let m = setOff(money(), 'fit', '2026-12', true);
  assert.deepEqual(names(m, '2026-12'), ['Miete']); assert.deepEqual(names(m, '2026-12', true), ['Fitness']);
  assert.deepEqual(names(m, '2027-01'), ['Versicherung', 'Fitness', 'Miete']); assert.deepEqual(names(m, '2027-01', true), []);
  assert.deepEqual(open(s, m, '2026-12-28'), { a: [0, 0, 'Miete'] }); assert.deepEqual(open(s, m, TODAY), { a: [1, 64000] }); assert.deepEqual(m.moves, [], 'der Kontostand bleibt');
  // Gehaltsplan: der Betrag wird frei. Eine jährliche, die ausfällt, braucht auch keine Rücklage.
  const costs = (x: MoneyData) => costsFrom(s, x, '2026-12-28').map((c) => [c.id, c.amount]).sort();
  assert.deepEqual(costs(money()), [['fit', 3000], ['kfz', 24000], ['miete', 64000]]);
  assert.deepEqual(costs(m), [['kfz', 24000], ['miete', 64000]]); assert.deepEqual(costs(setOff(m, 'kfz', '2027-01', true)), [['miete', 64000]]);
  // Zweimal dasselbe ändert nichts, zurückholen auch in beliebiger Reihenfolge.
  assert.deepEqual(setOff(m, 'fit', '2026-12', true), m); assert.deepEqual(offMonths(setOff(m, 'fit', '2027-02', true), 'fit'), ['2026-12', '2027-02']);
  assert.deepEqual(setOff(m, 'fit', '2026-12', false).paid, []);
  // Hat ein anderes Gerät sie inzwischen bezahlt, zählt die Zahlung.
  m = payBill(s, m, 'fit@2026-12', TODAY); assert.ok(!isOff(m, 'fit', '2026-12')); assert.deepEqual(names(m, '2026-12'), ['Fitness', 'Miete']); assert.equal(m.moves.length, 1);
  // Der Monat, um den es geht, wenn man die Rechnung ohne Monat öffnet.
  assert.equal(nextDue(s.fixed[0], m, '2026-12'), '2027-01'); assert.equal(nextDue(s.fixed[1], m, '2026-12'), '2026-12'); assert.equal(nextDue(s.fixed[2], m, '2026-12'), '2027-01');
  // Aufräumen, Sicherung und Abgleich nehmen es mit.
  m = setOff(money(), 'miete', '2027-01', true);
  assert.deepEqual(cleanMoney(JSON.parse(JSON.stringify(m))).paid, m.paid);
  assert.deepEqual(parseBackup(JSON.stringify(makeBackup({ ...REST, ...app(), money: m, name: '' }))).money.paid, m.paid);
  assert.deepEqual(build(stamp({}, {}, flatten({ ...app(), money: m }), 0, 'g').cells, REST).money.paid, m.paid);
});
