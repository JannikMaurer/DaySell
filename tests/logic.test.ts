import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calc, emptySettings, type Entry, type Settings } from '../src/logic';
import {
  ALL_DAYS, addDays, bestStreak, cleanHabits, daysLabel, emptyHabits, monthGrid, newHabit, putHabit,
  rate, removeHabit, streak, todayState, toggleDay, type Habit,
} from '../src/habits';
import { addMove, canRemoveMove, cleanGoals, left, monthsToGo, percent, saved, type Goal } from '../src/goals';
import { lastMonths, replaceEntry, review, search, suggestions } from '../src/stats';
import { emptyCalendar } from '../src/calendar';
import { describeBackup, makeBackup, parseBackup } from '../src/backupData';
import { REST, load } from './rest';

const settings: Settings = {
  income: [{ id: 'i', name: 'Gehalt', amount: '2.500' }],
  fixed: [{ id: 'f', name: 'Miete', amount: '900' }],
  env: [{ id: 'food', name: 'Lebensmittel', amount: '310' }, { id: 'fun', name: 'Freizeit', amount: '' }],
};
let n = 0;
const entry = (date: string, amount: number, what = '', env = 'food'): Entry => ({ id: 'e' + ++n, amount, what, env, date, t: `${date}T10:00:00.${String(n).padStart(3, '0')}Z` });
const habit = (days = ALL_DAYS, created = '2026-12-01'): Habit => ({ id: 'h', name: 'Lesen', icon: '📚', days, created });

/* ---------- Gewohnheiten ---------- */
test('Tage zählen über Monatsende, Jahreswechsel und Zeitumstellung', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-29', 1), '2026-03-30');
  assert.equal(addDays('2026-10-25', -1), '2026-10-24');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
});

test('Serie: heute offen unterbricht nicht, eine Lücke schon', () => {
  const h = habit();
  assert.equal(streak(h, new Set(), '2026-12-28'), 0);
  assert.equal(streak(h, new Set(['2026-12-27', '2026-12-26']), '2026-12-28'), 2);
  assert.equal(streak(h, new Set(['2026-12-28', '2026-12-27', '2026-12-26']), '2026-12-28'), 3);
  assert.equal(streak(h, new Set(['2026-12-28', '2026-12-26']), '2026-12-28'), 1);
  assert.equal(streak(h, new Set(['2026-12-26']), '2026-12-28'), 0);
});

test('Serie überspringt Tage, an denen die Gewohnheit nicht dran ist', () => {
  const h = habit([1, 3, 5]); // Mo, Mi, Fr; der 28.12.2026 ist ein Montag
  assert.equal(streak(h, new Set(['2026-12-28', '2026-12-25', '2026-12-23']), '2026-12-28'), 3);
  assert.equal(streak(h, new Set(['2026-12-28', '2026-12-23']), '2026-12-28'), 1);
  assert.equal(streak(h, new Set(['2026-12-28', '2026-12-26', '2026-12-25']), '2026-12-28'), 3); // freiwilliger Samstag zählt mit
});

test('Beste Serie und Quote', () => {
  const h = habit();
  const done = new Set(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-10', '2026-12-11']);
  assert.equal(bestStreak(h, done, '2026-12-12'), 3);
  assert.equal(bestStreak(h, new Set(), '2026-12-12'), 0);
  assert.deepEqual(rate(h, done, '2026-12-12'), { done: 5, due: 11 }); // heute ist noch offen und zählt nicht als verpasst
  assert.deepEqual(rate(habit(ALL_DAYS, '2026-12-28'), new Set(), '2026-12-28'), { done: 0, due: 0 });
});

test('Abhaken, heute offen, löschen', () => {
  let d = putHabit(emptyHabits(), habit());
  d = putHabit(d, { ...habit([2]), id: 'di' });
  assert.deepEqual(todayState(d, '2026-12-28'), { due: 1, done: 0, open: 1 });
  d = toggleDay(d, 'h', '2026-12-28');
  d = toggleDay(d, 'h', '2026-12-26');
  assert.deepEqual(d.log.h, ['2026-12-26', '2026-12-28']);
  assert.deepEqual(todayState(d, '2026-12-28'), { due: 1, done: 1, open: 0 });
  d = toggleDay(d, 'h', '2026-12-28');
  assert.deepEqual(d.log.h, ['2026-12-26']);
  d = removeHabit(d, 'h');
  assert.deepEqual(d.habits.map((h) => h.id), ['di']);
  assert.equal(d.log.h, undefined);
});

test('Beschriftung der Wochentage und Kalender', () => {
  assert.equal(daysLabel([0, 1, 2, 3, 4, 5, 6]), 'Jeden Tag');
  assert.equal(daysLabel([5, 4, 3, 2, 1]), 'Montag bis Freitag');
  assert.equal(daysLabel([0, 6]), 'Am Wochenende');
  assert.equal(daysLabel([5, 1]), 'Mo, Fr');
  const g = monthGrid(2026, 11); // 1.12.2026 ist ein Dienstag
  assert.equal(g[0], null);
  assert.equal(g[1], '2026-12-01');
  assert.equal(g.length, 32);
  assert.equal(monthGrid(2027, 1)[0], '2027-02-01');
  assert.equal(newHabit({ name: ' Lesen ', icon: '📚', days: [0, 1] }, '2026-12-28').name, 'Lesen');
});

test('Kaputte Gewohnheiten werden aussortiert, Stände zusammengeführt', () => {
  assert.deepEqual(cleanHabits(null), emptyHabits());
  assert.deepEqual(cleanHabits({ habits: 'x' }), emptyHabits());
  const c = cleanHabits({ habits: [habit(), habit(), { id: 3 }, { id: 'z', name: 'Z', days: [9] }], log: { h: ['2026-12-02', 'quatsch', '2026-12-01', '2026-12-02'] } });
  assert.deepEqual(c.habits.map((h) => h.id), ['h', 'z']);
  assert.deepEqual(c.log.h, ['2026-12-01', '2026-12-02']);
  assert.equal(c.habits[1].days.length, 7);
  const m = load({ habits: { habits: [habit()], log: { h: ['2026-12-03'] } } }, { habits: c }).habits;
  assert.deepEqual(m.log.h, ['2026-12-01', '2026-12-02', '2026-12-03']);
  assert.equal(m.habits.length, 2);
});

/* ---------- Sparziele ---------- */
test('Sparziele rechnen', () => {
  let g: Goal = { id: 'g', name: 'Urlaub', icon: '🌴', target: 60000, moves: [] };
  g = addMove(g, 20000);
  g = addMove(g, -5000);
  assert.equal(saved(g), 15000);
  assert.equal(left(g), 45000);
  assert.equal(percent(g), 25);
  assert.equal(canRemoveMove(g, g.moves[0].id), false);
  assert.equal(canRemoveMove(g, g.moves[1].id), true);
  assert.equal(percent({ ...g, target: 100 }), 100);
  assert.equal(left({ ...g, target: 100 }), 0);
  assert.equal(monthsToGo(45000, 20000), 3);
  assert.equal(monthsToGo(45000, 0), null);
  assert.equal(monthsToGo(0, 20000), null);
  assert.equal(cleanGoals([g, { id: 'x', name: 'x', target: -1 }, null, { ...g }]).length, 1);
  const merged = load({ goals: [g] }, { goals: [{ ...g, name: 'Italien', moves: [g.moves[0], { ...g.moves[1], id: 'neu', amount: 700 }] }] }).goals;
  assert.equal(merged.length, 1);
  assert.equal(merged[0].name, 'Italien');
  assert.equal(merged[0].moves.length, 3);
});

/* ---------- Auswertungen ---------- */
test('Rückblick vergleicht den laufenden Monat nur bis zum selben Tag', () => {
  const months = {
    '2026-11': [entry('2026-11-05', 1000, 'Rewe'), entry('2026-11-29', 9000, 'Rewe')],
    '2026-12': [entry('2026-12-02', 500, 'Bäcker'), entry('2026-12-02', 700, 'bäcker'), entry('2026-12-10', 3000, 'Kino', 'fun')],
  };
  const now = new Date(2026, 11, 12, 9);
  const r = review(settings, months, 2026, 11, now);
  assert.equal(r.spent, 4200);
  assert.equal(r.prev, 1000);
  assert.equal(r.prevDay, 12);
  assert.equal(r.days, 12);
  assert.equal(r.freeDays, 10);
  assert.equal(r.okDays, 10); // Tagesbudget 10 €: 12 € und 30 € liegen drüber
  assert.equal(r.biggest?.what, 'Kino');
  assert.deepEqual(r.top.map((x) => [x.what, x.count, x.sum]), [['Kino', 1, 3000], ['bäcker', 2, 1200]]);
  assert.deepEqual(r.envs.map((e) => e.id), ['fun', 'food']);
  const nov = review(settings, months, 2026, 10, now);
  assert.equal(nov.prev, null);
  assert.equal(nov.days, 26); // erst ab der ersten Ausgabe am 5.
  const leer = review(settings, months, 2026, 9, now);
  assert.equal(leer.days, 0);
  assert.equal(leer.perDay, 0);
  assert.deepEqual(lastMonths(months, 2026, 11).map((x) => x.sum), [0, 0, 0, 0, 10000, 4200]);
  assert.equal(lastMonths(months, 2027, 0)[0].m, 7);
});

test('Vorschläge und Suche', () => {
  const all = [
    entry('2026-12-01', 1, 'Bäckerei'), entry('2026-12-02', 1, 'bäckerei'), entry('2026-12-03', 1, 'Kino', 'fun'),
    entry('2026-12-04', 1, 'Tanken', 'weg'), entry('2026-12-05', 1, ''),
  ];
  assert.deepEqual(suggestions(all, '', settings).map((x) => x.what), ['bäckerei', 'Tanken', 'Kino']);
  assert.deepEqual(suggestions(all, 'ki', settings), [{ what: 'Kino', env: 'fun' }]);
  assert.deepEqual(suggestions(all, 'Kino', settings), []);
  assert.equal(suggestions(all, 'tan', settings)[0].env, null); // Umschlag gibt es nicht mehr
  assert.equal(search(all, 'BÄCK', settings).length, 2);
  assert.equal(search(all, 'freizeit', settings).length, 1);
  assert.equal(search(all, '  ', settings).length, 0);
});

test('Ausgabe bearbeiten, auch über den Monat hinweg', () => {
  const a = entry('2026-11-30', 100, 'A'), b = entry('2026-11-30', 200, 'B');
  assert.deepEqual(replaceEntry({ '2026-11': [a, b] }, a, { ...a, amount: 150 }), { '2026-11': [b, { ...a, amount: 150 }] });
  const moved = { ...a, date: '2026-12-01' };
  assert.deepEqual(replaceEntry({ '2026-11': [a, b] }, a, moved), { '2026-11': [b], '2026-12': [moved] });
});

/* ---------- Sicherung ---------- */
test('Sicherung: hin und zurück, alte Version, falsche Dateien', () => {
  const months = { '2026-12': [entry('2026-12-01', 1250, 'Bäcker')], '2026-10': [] };
  const habits = { habits: [habit()], log: { h: ['2026-12-01'] } };
  const goals: Goal[] = [{ id: 'g', name: 'Urlaub', icon: '🌴', target: 100, moves: [{ id: 'm', amount: 50, date: '2026-12-01', t: 'x' }] }];
  const b = makeBackup({ settings, months, habits, goals, calendar: emptyCalendar(), ...REST });
  const back = parseBackup(JSON.stringify(b));
  assert.deepEqual(back, b);
  assert.equal(describeBackup(back), '1 Ausgabe, 1 Gewohnheit und 1 Sparziel');
  const { habits: _h, goals: _g, calendar: _c, ...old } = b;
  const v1 = parseBackup(JSON.stringify({ ...old, version: 1 }));
  assert.deepEqual(v1.months, back.months);
  assert.deepEqual(v1.habits, emptyHabits());
  assert.deepEqual(v1.goals, []);
  assert.equal(describeBackup(v1), '1 Ausgabe');
  assert.throws(() => parseBackup('kaputt'), /keine Sicherung/);
  assert.throws(() => parseBackup('{"app":"x"}'), /keine Sicherung/);
  assert.throws(() => parseBackup(JSON.stringify({ ...b, version: 6 })), /neueren/);
  assert.throws(() => parseBackup(JSON.stringify({ ...b, settings: {} })), /beschädigt/);
});

test('Einlesen verdoppelt nichts, auch wenn eine Ausgabe den Monat gewechselt hat', () => {
  const a = entry('2026-11-30', 100, 'A');
  const moved = { ...a, date: '2026-12-01' };
  const m = load({ months: { '2026-12': [moved] } }, { months: { '2026-11': [a] } }).months;
  assert.equal(Object.values(m).flat().length, 1);
  assert.equal(m['2026-12'], undefined); // der Eintrag liegt wieder im November
  assert.equal(m['2026-11'][0].id, a.id);
});

test('Übersicht rechnet wie bisher', () => {
  const c = calc(settings, [entry('2026-12-01', 1000)], 2026, 11, new Date(2026, 11, 1, 9));
  assert.equal(c.budget, 31000);
  assert.equal(c.allow, 1000);
  assert.equal(c.todayLeft, 0);
  assert.equal(emptySettings().env.length, 4);
});
