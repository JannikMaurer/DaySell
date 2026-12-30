// Gehaltsplan: Fixkosten abziehen, Vorschlag je Spartopf, verteilen und zurücknehmen. Alle Namen und Beträge sind erfunden. Heute ist der 30.12.2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { costsFrom, doneFor, isSalary, lastSplit, potKind, reason, salaryPlan, shareOut, shortfall, split, suggestTotal, takeBack, type Pot } from '../src/salary';
import { balances, labelled, transfers, type Account, type Move } from '../src/accounts';
import { emptyMoney, togglePaid, type MoneyData } from '../src/money';
import { cleanGoals, saved, type Goal } from '../src/goals';
import { build, flatten, join, stamp } from '../src/sync';
import { emptySettings, type Entry, type Settings } from '../src/logic';
import { app, REST } from './rest';

const TODAY = '2026-12-30', at = (d: string, h = 12) => `${d}T${String(h).padStart(2, '0')}:00:00.000Z`;
const acc = (id: string, name: string, start: number, x: Partial<Account> = {}): Account => ({ id, name, color: 'privat', start, since: '2026-12-01', at: at('2026-12-01'), ...x });
const move = (id: string, k: string, amount: number, date: string, x: Partial<Move> = {}): Move => ({ id, acc: k, amount, what: id, date, t: at(date, 18), ...x });
const goal = (id: string, target: number, have = 0, x: Partial<Goal> = {}): Goal => ({ id, name: id, icon: '🎯', target, moves: have ? [{ id: 'm' + id, amount: have, date: '2026-11-01', t: at('2026-11-01') }] : [], ...x });
const spend = (id: string, amount: number, date: string, x: Partial<Entry> = {}): Entry => ({ id, amount, what: id, env: 'essen', date, t: at(date, 18), ...x });
const settings: Settings = {
  ...emptySettings(), income: [{ id: 'i', name: 'Gehalt', amount: '2.000' }],
  fixed: [{ id: 'miete', name: 'Miete', amount: '640', day: 1, acc: 'giro' }, { id: 'handy', name: 'Handy', amount: '20', day: 28 }, { id: 'auto', name: 'Versicherung', amount: '240', day: 15, every: 12, month: 1 }, { id: 'rad', name: 'Radclub', amount: '60', day: 3, every: 12, month: 6 }],
  env: [{ id: 'essen', name: 'Essen', amount: '400' }],
};
const banks = [acc('giro', 'Bank A', 10000), acc('tg', 'Tagesgeld', 50000, { parent: 'giro' }), acc('dep', 'Depot', 100000, { parent: 'giro' })];
const money = (x: Partial<MoneyData> = {}): MoneyData => ({ ...emptyMoney(), accounts: banks, ...x });
const plan = (x: { m?: MoneyData; s?: Settings; goals?: Goal[]; entries?: Entry[]; today?: string } = {}) => { const m = x.m ?? money(), entries = x.entries ?? [], today = x.today ?? TODAY; return salaryPlan({ settings: x.s ?? settings, money: m, goals: x.goals ?? [], entries, balance: balances(m.accounts, m.moves, entries, today), today }); };
const PAY = move('lohn', 'giro', 210000, '2026-12-28', { what: 'Gehalt' });

test('Von einem Gehalt bis zum nächsten zählt jede Rechnung genau einmal', () => {
  for (const day of ['2026-12-28', '2027-01-30', '2027-01-31', '2027-02-28', '2028-02-29', '2027-03-01', '2027-08-15']) {
    const monthly: Settings = { ...settings, fixed: [1, 15, 28, 29, 30, 31].map((d) => ({ id: 'd' + d, name: 'd' + d, amount: '10', day: d })).concat([{ id: 'ohne', name: 'ohne', amount: '10' } as any]) };
    const l = costsFrom(monthly, emptyMoney(), day);
    assert.equal(l.length, 7, day); assert.ok(l.every((c) => c.due && c.amount === 1000 && (!c.date || c.date >= day)), day);
  }
  const l = costsFrom(settings, money({ paid: ['handy@2026-12'] }), '2026-12-28');
  assert.deepEqual(l.map((c) => [c.id, c.date, c.amount, c.due, c.paid]), [['handy', '2026-12-28', 2000, true, true], ['miete', '2027-01-01', 64000, true, false], ['auto', '2027-01-15', 24000, true, false], ['rad', '2027-06-03', 500, false, false]]);
  // Schon angespart: Dann geht nur der Anteil ab, und der Schalter gilt nur für dieses eine Mal.
  const key = l.find((c) => c.id === 'auto')!.ready!.key, on = costsFrom(settings, togglePaid(money(), key), '2026-12-28').find((c) => c.id === 'auto')!;
  assert.deepEqual([on.amount, on.full, on.ready!.on, on.paid], [2000, 24000, true, false]);
  assert.equal(costsFrom(settings, togglePaid(money(), key), '2027-12-28').find((c) => c.id === 'auto')!.amount, 24000);
  // Raten zählen mit, bis nichts mehr offen ist.
  const debt = { id: 'pc', name: 'Laptop', start: 6000, since: '2026-12-01', rate: 0, monthly: 5000, day: 5, extra: [] };
  assert.deepEqual(['2026-12-28', '2027-01-28', '2027-02-28'].map((d) => costsFrom({ ...settings, fixed: [] }, money({ debts: [debt] }), d).map((c) => c.amount)), [[1000], [], []]);
});

test('Das Gehalt wird erkannt, alles andere nicht', () => {
  const is = (what: string, x: Partial<Move> = {}) => isSalary(settings, move('x', 'giro', 5000, TODAY, { what, ...x }));
  assert.deepEqual([is('Gehalt'), is('Ausbildungsvergütung Dezember'), is('Lohn'), is('Zinsen'), is('Oma'), is(''), is('Gehalt', { to: 'tg' }), is('Gehalt', { amount: -1 })], [true, true, true, false, false, false, false, false]);
  const named = { ...settings, income: [{ id: 'k', name: 'Kindergeld', amount: '250' }, { id: 'c', name: 'Café', amount: '900' }] };
  assert.deepEqual([isSalary(named, move('x', 'giro', 1, TODAY, { what: 'café ' })), isSalary(named, move('x', 'giro', 1, TODAY, { what: 'Kindergeld' }))], [true, false]);
  const kinds = labelled([acc('a', 'Sparkasse', 0), acc('b', 'Tagesgeld', 0, { parent: 'a' }), acc('c', 'Kreditkarte', 0, { parent: 'a' }), acc('d', 'Festgeld', 0, { parent: 'a' }), acc('e', 'ETF Depot', 0), acc('f', 'Extra', 0, { parent: 'a' }), acc('g', 'Bargeld', 0), acc('h', 'Bank B Sparkonto', 0)]);
  assert.deepEqual(kinds.map((a) => [a.id, potKind(a)]), [['a', null], ['b', 'ruhig'], ['c', null], ['d', 'fest'], ['f', 'ruhig'], ['e', 'depot'], ['g', null], ['h', 'ruhig']]);
});

test('Nach dem Gehalt stimmt, was bleibt und was noch verfügbar ist', () => {
  const m = money({ moves: [PAY, move('oma', 'giro', 5000, '2026-12-29'), move('zinsen', 'tg', 100, '2026-12-29'), move('bar', 'giro', -3000, '2026-12-29'), move('handy@2026-12', 'giro', -2000, '2026-12-28'), move('alt', 'giro', -9900, '2026-12-20'), move('tg1', 'giro', -4000, '2026-12-29', { to: 'tg' }), move('tg2', 'tg', -1000, '2026-12-30', { to: 'giro' })] });
  const p = plan({ m, entries: [spend('markt', 2500, '2026-12-29'), spend('vorher', 7700, '2026-12-27')] });
  assert.deepEqual([p.pay?.id, p.key, p.start, p.until, p.days], ['lohn', 'lohn', '2026-12-28', '2027-01-27', 29]);
  assert.deepEqual(p.income, [{ name: 'Gehalt', amount: 210000, date: '2026-12-28' }, { name: 'oma', amount: 5000, date: '2026-12-29' }]);
  assert.deepEqual([p.sum, p.fix, p.rest, p.living, p.spent, p.aside], [215000, 90500, 124500, 40000, 5500, 3000]);
  // Andere feste Einnahmen aus dem Budget zählen mit, einmal geplant und einmal, wie sie kamen.
  const s = { ...settings, income: [...settings.income, { id: 'k', name: 'Kindergeld', amount: '250' }] };
  assert.deepEqual(plan({ s, m: money({ moves: [PAY] }) }).income.map((x) => [x.name, x.amount, x.date]), [['Gehalt', 210000, '2026-12-28'], ['Kindergeld', 25000, null]]);
  assert.deepEqual(plan({ s, m: money({ moves: [PAY, move('k', 'giro', 25500, '2026-12-29', { what: 'kindergeld' })] }) }).income.map((x) => [x.name, x.amount, x.date]), [['Gehalt', 210000, '2026-12-28'], ['Kindergeld', 25500, '2026-12-29']]);
  // Noch kein Gehalt oder ein altes: Es wird mit dem Budget vorausgerechnet, verteilt wird erst, wenn es da ist.
  for (const x of [plan(), plan({ m: money({ moves: [{ ...PAY, date: '2026-11-20' }] }) })]) assert.deepEqual([x.pay, x.key, x.sum, x.spent], [null, null, 200000, 0]);
  // Ganz ohne Konten geht es mit Sparzielen, einmal im Monat.
  assert.equal(plan({ m: emptyMoney() }).key, '2026-12');
  assert.equal(plan({ m: emptyMoney(), s: { income: [], fixed: [], env: [] } }).sum, 0);
});

const pot = (id: string, x: Partial<Pot> = {}): Pot => ({ id, goal: true, name: id, left: 1e6, need: null, kind: null, safe: false, ...x });
test('Vorschlag: insgesamt', () => {
  const p = (sum: number, rest: number, living = 0) => (['wenig', 'mittel', 'viel'] as const).map((l) => suggestTotal({ sum, rest, living }, l));
  assert.deepEqual(p(210000, 140000), [21000, 42000, 63000]);
  assert.deepEqual(p(210000, 140000, 100000), [20000, 32000, 40000], 'mit Umschlägen');
  assert.deepEqual([p(210000, 50000), p(210000, 0), p(210000, -5), p(210000, 30000, 40000), p(10000, 4000)], [[21000, 30000, 30000], [0, 0, 0], [0, 0, 0], [0, 0, 0], [1000, 2000, 2400]]);
});
test('Vorschlag: je Topf, erst Notgroschen, dann Ziele mit Datum, dann der Rest', () => {
  const tg = pot('tg', { goal: false, left: null, kind: 'ruhig', safe: true }), dep = pot('dep', { goal: false, left: null, kind: 'depot' }), fest = pot('fest', { goal: false, left: null, kind: 'fest' });
  const low = { goal: 300000, have: 50000 }, full = { goal: 300000, have: 300000 };
  assert.deepEqual(split({ pots: [tg, dep, fest], safe: low }, 30000), { tg: 30000, dep: 0, fest: 0 });
  assert.deepEqual(split({ pots: [pot('urlaub'), tg, dep], safe: low }, 30000), { urlaub: 15000, tg: 15000, dep: 0 });
  assert.deepEqual(split({ pots: [pot('urlaub'), tg, dep], safe: full }, 30000), { urlaub: 12000, tg: 6000, dep: 12000 });
  assert.deepEqual(split({ pots: [pot('auto', { need: 12000 }), pot('urlaub'), tg], safe: low }, 30000), { auto: 12000, urlaub: 3000, tg: 15000 });
  assert.deepEqual(split({ pots: [pot('auto', { left: 1200 }), pot('urlaub', { left: 3000 }), tg], safe: full }, 30000), { auto: 1200, urlaub: 3000, tg: 25800 }, 'kein Ziel bekommt zu viel');
  assert.deepEqual(split({ pots: [pot('auto', { left: 1200 })], safe: null }, 30000), { auto: 1200 }, 'der Rest bleibt frei');
  assert.deepEqual(split({ pots: [tg], safe: { goal: 300000, have: 299000 } }, 30000), { tg: 30000 });
  assert.deepEqual(split({ pots: [pot('urlaub'), pot('not', { safe: true }), { ...tg, safe: false }], safe: low }, 30000), { urlaub: 10000, not: 15000, tg: 5000 }, 'der Notgroschen als Sparziel bekommt nicht doppelt');
  assert.deepEqual(split({ pots: [pot('urlaub', { left: 2000 }), pot('not', { safe: true })], safe: low }, 30000), { urlaub: 2000, not: 28000 });
  assert.deepEqual([split({ pots: [], safe: null }, 5000), split({ pots: [tg], safe: low }, 0)], [{}, { tg: 0 }]);
  // Zufällige Töpfe: nie mehr als da ist, nie unter null, nie über dem Ziel.
  let z = 7; const r = (n: number) => (z = (z * 48271) % 2147483647) % n;
  for (let i = 0; i < 400; i++) {
    const pots = Array.from({ length: r(7) }, (_, k) => { const g = r(2) === 0, left = g ? 1 + r(90000) : null; return pot('p' + k, { goal: g, left, need: g && r(2) ? Math.ceil(left! / (1 + r(12))) : null, kind: g ? null : (['ruhig', 'fest', 'depot'] as const)[r(3)], safe: r(3) === 0 }); }), total = r(300000), out = split({ pots, safe: r(2) ? { goal: 100000, have: r(150000) } : null }, total), sum = Object.values(out).reduce((a, b) => a + b, 0);
    assert.ok(sum <= total && pots.every((x) => out[x.id] >= 0 && Number.isInteger(out[x.id]) && out[x.id] <= (x.left ?? Infinity)), JSON.stringify({ pots, total, out }));
    if (pots.some((x) => x.kind === 'ruhig' || x.kind === 'depot')) assert.equal(sum, total);
  }
  assert.match(reason({ safe: low }, tg, 100), /Notgroschen: 500,00.€ von 3\.000,00/); assert.match(reason({ safe: low }, dep, 0), /Erst dran/);
  assert.match(reason({ safe: null }, pot('a', { left: 30000 }), 10000), /in 3 Monaten geschafft/); assert.match(reason({ safe: null }, pot('a', { left: 30000, need: 5000, by: '2027-07' }), 4000), /Bis Juli 2027 wären 50,00/);
  const t0 = Date.now(); split({ pots: Array.from({ length: 40 }, (_, i) => pot('p' + i)), safe: null }, 1e9); assert.ok(Date.now() - t0 < 1000);
});

test('Verteilen bucht um und zahlt ein, einmal je Gehalt, und lässt sich zurücknehmen', () => {
  const goals = [goal('urlaub', 100000, 20000, { acc: 'tg' }), goal('rad', 50000)], m = money({ moves: [PAY] }), p = plan({ m, goals });
  assert.deepEqual(p.pots.map((x) => x.id), ['urlaub', 'rad', 'tg', 'dep']);
  assert.equal(p.safe!.have, 30000, 'auf dem Tagesgeld liegt auch das Geld für den Urlaub');
  const r = shareOut(p, { urlaub: 10000, rad: 5000, tg: 7500, dep: 0 }, m, goals, TODAY, at(TODAY)), next = { ...m, moves: r.moves };
  assert.deepEqual(r.goals.map(saved), [30000, 5000]);
  assert.deepEqual(balances(banks, r.moves, [], TODAY), { giro: 10000 + 210000 - 17500, tg: 50000 + 17500, dep: 100000 });
  const q = plan({ m: next, goals: r.goals });
  assert.deepEqual(q.done.map((x) => [x.id, x.amount]), [['urlaub', 10000], ['rad', 5000], ['tg', 7500]]);
  assert.deepEqual([q.put, q.spent, q.aside, q.rest], [22500, 0, 0, p.rest]);
  assert.deepEqual([q.pots, q.safe, q.before], [p.pots, p.safe, balances(banks, m.moves, [], TODAY)], 'beim zweiten Anlauf gilt derselbe Ausgangsstand');
  // Noch einmal verteilen ersetzt, statt zu verdoppeln. Zurücknehmen stellt alles wieder her.
  assert.deepEqual(shareOut(q, { tg: 1000 }, next, r.goals, TODAY, at(TODAY)).goals, goals);
  assert.deepEqual(takeBack('lohn', next, r.goals), { moves: m.moves, goals });
  assert.deepEqual(shareOut({ ...p, key: null }, { tg: 1000 }, m, goals, TODAY), { moves: m.moves, goals });
  // Beim nächsten Gehalt gibt es „wie letztes Mal“.
  assert.deepEqual([lastSplit(next, r.goals, 'neu'), lastSplit(next, r.goals, 'lohn'), doneFor(next, r.goals, null)], [{ urlaub: 10000, rad: 5000, tg: 7500 }, null, []]);
  assert.deepEqual(shortfall(p, 160000, { giro: 220000 }), { left: 60000, bills: 64000 }); assert.equal(shortfall(p, 150000, { giro: 220000 }), null);
});

test('Über mehrere Konten, Abgleich und zwei Geräte', () => {
  const list = [acc('sk', 'Bank B', 0), ...banks], pay = { ...PAY, acc: 'sk' }, m = money({ accounts: list, moves: [pay] }), goals = [goal('urlaub', 100000, 0, { by: '2027-06', acc: 'tg' })], p = plan({ m, goals });
  assert.equal(p.pots[0].need, Math.ceil(100000 / 6));
  const give = (amount: number, t: string) => { const r = shareOut(p, { urlaub: 3000, tg: amount }, m, goals, TODAY, t); return app({ settings, money: { ...m, moves: r.moves }, goals: r.goals }); }, a = give(9000, at(TODAY, 9));
  assert.deepEqual(transfers(a.money.moves).map((l) => l.length), [2, 2]);
  assert.deepEqual(doneFor(a.money, a.goals, 'lohn').map((x) => [x.id, x.amount]), [['urlaub', 3000], ['tg', 9000]]);
  const cells = stamp({}, {}, flatten(a), 0, 'g').cells, back = build(cells, REST);
  assert.deepEqual([back.goals, back.money.moves.length], [a.goals, 5]);
  // Auf dem zweiten Gerät wurde dasselbe Gehalt auch schon verteilt: Es bleibt bei einmal.
  const both = build(join(give(9000, at(TODAY, 10)), cells, 99, 'h').cells, REST);
  assert.deepEqual([both.money.moves.length, saved(both.goals[0])], [5, 3000]);
  // Getrennt angelegte Konten: Die Töpfe werden trotzdem wiedererkannt.
  const mine = JSON.parse(JSON.stringify(a).replace(/"tg"/g, '"tg9"').replace(/:tg~/g, ':tg9~')), one = build(join(mine, stamp({}, {}, flatten(app({ settings, money: money({ accounts: list }) })), 0, 'g').cells, 99, 'h').cells, REST);
  assert.deepEqual(doneFor(one.money, one.goals, 'lohn').map((x) => x.id), ['urlaub', 'tg']);
  assert.deepEqual(cleanGoals([{ ...goals[0], by: '2027-13', acc: 5 }]).map((g) => [g.by, g.acc]), [[undefined, undefined]]);
});
