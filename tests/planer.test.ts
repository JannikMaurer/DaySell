import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptySettings, greeting, listing, minutes, perMonth, totals, type Settings } from '../src/logic';
import { NATIONWIDE, cleanCalendar, daysOf, emptyCalendar, holiday, newEvent, occurrences, type Rule } from '../src/calendar';
import { board, catchUp, cleanTasks, clearDone, newTask, openNext, openNow, tasksOn, toggleTask, type Task } from '../src/tasks';
import { cleanPlans, cleanVision, countdown, isPhoto, isReached, newPlan, progress, sortPlans, toggleStep, toggleTick, unusedPhotos, type Kind, type PlanDraft } from '../src/plans';
import { billsIn, cleanMoney, dueSoon, emptyMoney, isDueIn, leftOn, ratesPerMonth, schedule, togglePaid, type Debt } from '../src/money';
import { advise, cleanTimer, emptyTimer, endRun, isOverdue, mmss, pauseRun, resumeRun, secondsLeft, startRun, weekMinutes } from '../src/timer';
import { derive } from '../src/derived';
import { describeBackup, makeBackup, parseBackup } from '../src/backupData';
import { newItem } from '../src/collection';
import { emptyDays, setWeek } from '../src/days';
import { REST, load } from './rest';

const T = '2026-12-28'; // Montag
const daily: Rule = { freq: 'day', every: 1, days: [], nth: false, until: null };
const task = (title: string, o: Partial<Task> = {}): Task => ({ ...newTask({ title }), id: title, ...o });
const names = (l: { task: Task }[]) => l.map((x) => x.task.title);

/* ---------- Aufgaben ---------- */
test('Aufgaben: Aufteilung nach Tag, Wichtiges zuerst, dann nach Uhrzeit', () => {
  const l = [task('alt', { date: '2026-12-20' }), task('heute', { date: T, at: 600 }), task('früh', { date: T, at: 480 }), task('wichtig', { date: T, prio: true }), task('später', { date: '2027-01-04' }), task('irgendwann'), task('weg', { date: T, done: [T] })];
  const b = board(l, T);
  assert.deepEqual([names(b.late), names(b.today), names(b.later), names(b.someday), names(b.done)], [['alt'], ['wichtig', 'früh', 'heute'], ['später'], ['irgendwann'], ['weg']]);
  assert.deepEqual(names(openNow(l, T)), ['alt', 'wichtig', 'früh', 'heute']);
});

test('Aufgaben: Wiederholungen hakt man je Tag ab, Verpasstes häuft sich nicht an', () => {
  let l = [task('täglich', { date: '2026-12-01', rule: daily })];
  assert.deepEqual([board(l, T).late.length, board(l, T).today.length], [0, 1]);
  l = toggleTask(l, 'täglich', T);
  assert.deepEqual([board(l, T).today.length, board(l, T).done[0].day, board(l, T).later[0].day], [0, T, '2026-12-29']);
  assert.equal(tasksOn(l, '2026-12-29')[0].done, false);
  assert.equal(toggleTask(l, 'täglich', T)[0].done.length, 0);
  assert.deepEqual(clearDone(l), l);
});

test('Aufgaben: abhaken, nachholen, aufräumen', () => {
  let l = [task('a', { date: '2026-12-20' }), task('b')];
  l = catchUp(l, T);
  assert.equal(l[0].date, T);
  l = toggleTask(toggleTask(l, 'a', T), 'b', null);
  assert.deepEqual(names(board(l, T).done), ['a', 'b']);
  assert.equal(toggleTask(l, 'b', null)[1].done.length, 0);
  assert.deepEqual(clearDone(l), []);
  assert.equal(cleanTasks([{ id: 'x', title: 'ok', at: 600, rule: daily }, { id: 'x', title: 'doppelt' }, { id: 'y' }, null])[0].at, null, 'Uhrzeit ohne Tag');
  assert.deepEqual(cleanTasks(JSON.parse(JSON.stringify(l))), l);
});

/* ---------- Pläne ---------- */
const plan = (kind: Kind, o: Partial<PlanDraft> = {}) => newPlan({ kind, title: 'P', note: '', start: null, end: null, money: 0, area: 'Persönlich', steps: [], days: 0, img: null, cover: '', ...o });
test('Pläne: Fortschritt über Schritte, Challenge-Tage oder den Haken', () => {
  let p = plan('ziel', { steps: [{ id: '1', text: 'a', done: false }, { id: '2', text: 'b', done: false }, { id: '3', text: 'c', done: false }] });
  p = toggleStep(p, '2');
  assert.deepEqual(progress(p), { done: 1, all: 3, pct: 33 });
  let c = plan('challenge', { days: 3 });
  c = toggleTick(toggleTick(toggleTick(c, 3), 1), 2);
  assert.deepEqual([c.ticks, isReached(c), isReached(toggleTick(c, 2))], [[1, 2, 3], true, false]);
  assert.equal(isReached({ ...plan('ziel'), done: true }), true);
});

test('Pläne: Reihenfolge, Countdown und Prüfung', () => {
  const rom = plan('reise', { title: 'Rom', start: '2027-05-01', end: '2027-05-05' }), alt = plan('reise', { title: 'Alt', start: '2026-06-01', end: '2026-06-03' }), jetzt = plan('reise', { title: 'Jetzt', start: '2026-12-27', end: '2026-12-30' });
  assert.deepEqual(sortPlans([alt, rom, jetzt], 'reise', T).map((p) => p.title), ['Jetzt', 'Rom', 'Alt']);
  assert.deepEqual([rom, jetzt, alt].map((p) => countdown(p, T)), ['in 124 Tagen', 'läuft gerade', 'vorbei']);
  assert.equal(countdown(plan('ziel', { end: '2026-12-29' }), T), 'morgen');
  assert.equal(countdown(plan('ziel', { end: '2026-12-25' }), T), 'seit 3 Tagen fällig');
  assert.deepEqual(cleanPlans(JSON.parse(JSON.stringify([rom]))), [rom]);
  assert.equal(cleanPlans([{ ...rom, end: '2027-04-01' }])[0].end, null);
  assert.deepEqual(cleanPlans([{ ...plan('challenge', { days: 5 }), ticks: [9, 2, 2, 'x'] }])[0].ticks, [2]);
  assert.equal(cleanVision([{ id: 'a', text: '', img: null }, { id: 'b', text: 'Meer' }]).length, 1);
  assert.deepEqual(unusedPhotos(['a', 'b', 'c', 'd', 'e'], [{ ...rom, img: 'a', pics: ['d'] }], [{ id: 'v', text: '', img: 'c', t: '' }], [{ img: 'e' }]), ['b']);
  assert.ok(isPhoto('data:image/jpeg;base64,AAAA') && !isPhoto('data:text/html;base64,AAAA') && !isPhoto('javascript:1'));
});

/* ---------- Geld ---------- */
const settings: Settings = { ...emptySettings(), income: [{ id: 'g', name: 'Gehalt', amount: '2000' }], env: [], fixed: [
  { id: 'miete', name: 'Miete', amount: '800', day: 1 }, { id: 'kfz', name: 'Kfz-Versicherung', amount: '240', day: 31, every: 6, month: 2 }, { id: 'rund', name: 'Rundfunk', amount: '55,08', every: 3, month: 1 }] };
const debt = (o: Partial<Debt> = {}): Debt => ({ id: 'kredit', name: 'Kredit', start: 100_000, since: T, rate: 0, monthly: 25_000, day: 15, extra: [], ...o });

test('Rechnungen: Anteil im Monat, Fälligkeit und bezahlt', () => {
  assert.deepEqual([perMonth(settings.fixed[1]), perMonth(settings.fixed[2])], [4000, 1836]);
  assert.equal(totals(settings, 5000).free, 200_000 - 80_000 - 4000 - 1836 - 5000);
  assert.deepEqual(['2027-01', '2027-02', '2027-05', '2027-08'].map((k) => isDueIn(settings.fixed[1], k)), [false, true, false, true]);
  const feb = billsIn(settings, emptyMoney(), '2027-02');
  assert.deepEqual(feb.map((b) => [b.id, b.date]), [['miete', '2027-02-01'], ['kfz', '2027-02-28']]);
  assert.deepEqual(billsIn(settings, emptyMoney(), '2027-01').map((b) => b.date), ['2027-01-01', null]);
  const m = togglePaid(emptyMoney(), 'miete@2027-02');
  assert.deepEqual(billsIn(settings, m, '2027-02').map((b) => b.paid), [true, false]);
  assert.deepEqual(togglePaid(m, 'miete@2027-02').paid, []);
  assert.deepEqual(dueSoon(settings, emptyMoney(), '2026-12-29').map((b) => b.key), ['miete@2027-01']);
});

test('Schulden: Raten, Zinsen, Sonderzahlung und zu kleine Rate', () => {
  const s = schedule(debt());
  assert.deepEqual(s.pays.map((p) => [p.date, p.left]), [['2027-01-15', 75_000], ['2027-02-15', 50_000], ['2027-03-15', 25_000], ['2027-04-15', 0]]);
  assert.deepEqual([leftOn(debt(), T), leftOn(debt(), '2027-02-14'), leftOn(debt(), '2027-02-15'), leftOn(debt(), '2028-01-01')], [100_000, 75_000, 50_000, 0]);
  const x = debt({ extra: [{ id: 'e', amount: 30_000, date: '2027-01-20' }] });
  assert.deepEqual([leftOn(x, '2027-01-19'), leftOn(x, '2027-01-20'), leftOn(x, '2027-02-15')], [75_000, 45_000, 20_000]);
  assert.deepEqual(schedule(x).pays.map((p) => p.pay), [25_000, 25_000, 20_000]);
  const z = schedule(debt({ rate: 12, monthly: 50_000 }));
  assert.deepEqual(z.pays.map((p) => p.pay), [50_000, 50_000, 1525]); // 1010 − 500 = 510, 515,10 − 500 = 15,10, dazu 0,15 Zinsen
  assert.equal(schedule(debt({ rate: 30, monthly: 2000 })).ok, false);
  assert.deepEqual([ratesPerMonth([debt()], T), ratesPerMonth([debt()], '2027-04-15')], [25_000, 0]);
  assert.deepEqual(billsIn({ ...settings, fixed: [] }, { ...emptyMoney(), debts: [debt({ day: 31 })] }, '2027-02').map((b) => b.date), ['2027-02-28']);
  assert.deepEqual(cleanMoney({ paid: ['a@2027-01', 'quatsch'], debts: [debt(), debt(), { ...debt(), id: 'b', monthly: 0 }] }), { paid: ['a@2027-01'], debts: [debt()], accounts: [], moves: [] });
});

/* ---------- Kalender ---------- */
test('Im Kalender stehen auch Aufgaben, Rechnungen, Raten, Reisen und Fristen', () => {
  const plans = [plan('reise', { title: 'Rom', start: '2027-02-10', end: '2027-02-12' }), { ...plan('ziel', { title: 'Fertig', end: '2027-02-11' }), done: true }, plan('ziel', { title: 'Offen', end: '2027-02-11' })];
  const input = { tasks: [task('Bad', { date: '2027-02-10', at: 600 }), task('täglich', { date: '2027-02-27', rule: daily, done: ['2027-02-27'] }), task('ohne')], plans, settings, money: { ...emptyMoney(), paid: [], debts: [debt({ day: 31 })] }, today: T };
  const show = emptyCalendar().show;
  const l = occurrences(derive({ ...input, show }), '2027-02-01', '2027-02-28').map((o) => `${o.start} ${o.ev.tag}: ${o.ev.title}`);
  assert.deepEqual(l, ['2027-02-01 Rechnung: Miete', '2027-02-10 Reise: Rom', '2027-02-10 To-Do: Bad', '2027-02-11 Ziel: Offen', '2027-02-28 Rechnung: Kfz-Versicherung', '2027-02-28 Rate: Kredit', '2027-02-28 To-Do: täglich']);
  assert.equal(derive({ ...input, show: { ...show, tasks: false, bills: false, plans: false } }).length, 0);
  // Vor dem laufenden Monat war die App noch nicht so weit: keine Rechnungen in der Vergangenheit.
  assert.equal(occurrences(derive({ ...input, tasks: [], plans: [], show }), '2026-01-01', '2026-11-30').length, 0);
  // Der Kalender und die Rechnungsliste nennen über Jahre dieselben Tage.
  const ev = derive({ ...input, tasks: [], plans: [], show });
  for (let i = 0; i < 30; i++) {
    const key = new Date(Date.UTC(2027, i, 1)).toISOString().slice(0, 7);
    const a = occurrences(ev, `${key}-01`, `${key}-31`.replace(/-31$/, `-${new Date(Date.UTC(+key.slice(0, 4), +key.slice(5), 0)).getUTCDate()}`)).map((o) => `${o.start} ${o.ev.id.split(':')[1]}`).sort();
    assert.deepEqual(a, billsIn(settings, input.money, key).filter((b) => b.date).map((b) => `${b.date} ${b.id}`).sort(), key);
  }
});

test('Feiertage 2027 je Bundesland', () => {
  const of = (land: string | null) => daysOf({ start: '2027-01-01', rule: daily, skip: [] }, '2027-01-01', '2027-12-31').filter((d) => holiday(d, land));
  assert.deepEqual(of(NATIONWIDE), ['2027-01-01', '2027-03-26', '2027-03-29', '2027-05-01', '2027-05-06', '2027-05-17', '2027-10-03', '2027-12-25', '2027-12-26']);
  assert.equal(holiday('2027-11-17', 'SN'), 'Buß- und Bettag');
  assert.equal(holiday('2027-05-27', 'NW'), 'Fronleichnam');
  assert.equal(holiday('2027-05-27', 'BE'), undefined);
  assert.deepEqual([of('NW').length, of('BY').length, of('BE').length, of('BB').length, of('SN').length], [11, 12, 10, 12, 11]);
});

test('Monatsfokus und Bundesland bleiben erhalten, Kaputtes fällt weg', () => {
  const c = cleanCalendar({ events: [], show: { tasks: false }, focus: { '2027-01': 'Ankommen', x: 'nein', '2027-02': ' ' }, land: 'NW' });
  assert.deepEqual([c.focus, c.land, c.show.tasks, c.show.bills], [{ '2027-01': 'Ankommen' }, 'NW', false, true]);
  assert.equal(cleanCalendar({ land: 'XX' }).land, null);
  assert.deepEqual(load({ calendar: { ...emptyCalendar(), focus: { '2027-03': 'Sport' } } }, { calendar: c }).calendar.focus, { '2027-03': 'Sport', '2027-01': 'Ankommen' });
});

/* ---------- Zeit für mich ---------- */
const ev = (title: string, from: number, to: number) => occurrences([newEvent({ title, cat: 'privat', start: T, end: T, from, to, rule: null, place: '', note: '', cost: 0, env: null })], T, T)[0];
test('Timer rechnet mit der Uhr: Pause, Weiter, Ende und Abbruch', () => {
  const t0 = new Date('2026-12-28T10:00:00').getTime(), min = 60_000;
  let d = startRun(emptyTimer(), 'Lesen', 25, t0);
  assert.equal(secondsLeft(d.run!, t0 + 5 * min), 1200);
  d = pauseRun(d, t0 + 5 * min);
  assert.deepEqual([secondsLeft(d.run!, t0 + 90 * min), isOverdue(d.run, t0 + 90 * min)], [1200, false]);
  d = resumeRun(d, t0 + 90 * min);
  assert.equal(isOverdue(d.run, t0 + 110 * min), true);
  // Die App war lange zu: Es zählen 25 Minuten, und zwar an dem Tag, an dem der Timer ablief.
  const e = endRun(d, t0 + 3 * 1440 * min);
  assert.deepEqual([e.min, e.data.log[0].date, e.data.run], [25, T, null]);
  assert.equal(endRun(startRun(emptyTimer(), 'x', 25, t0), t0 + 7.5 * min).min, 7);
  assert.equal(endRun(startRun(emptyTimer(), 'x', 25, t0), t0 + 30_000).data.log.length, 0);
  assert.deepEqual([weekMinutes(e.data, T), weekMinutes(e.data, '2027-01-04')], [25, 0]);
  assert.deepEqual([mmss(1500), mmss(59), mmss(3600), minutes(100), minutes(60), minutes(0)], ['25:00', '00:59', '60:00', '1 Std 40 Min', '1 Std', '0 Min']);
  assert.equal(cleanTimer({ run: { what: 'x', len: 600, left: 900, end: null } }).run, null);
});

test('Assistent findet die Lücke im Tag', () => {
  const l = [ev('Zahnarzt', 870, 915), ev('Sport', 1080, 1140)];
  const a = advise(l, T, 780);
  assert.deepEqual([a.min, a.at], [45, null]);
  assert.match(a.text, /„Zahnarzt“ um 14:30 Uhr hast du noch 1 Std 30 Min/);
  assert.deepEqual([advise(l, T, 880).at, advise(l, T, 880).min], [915, 45]);
  assert.equal(advise([ev('Kurz', 800, 860), ev('Danach', 865, 1320)], T, 795).at, null);
  assert.match(advise([ev('Voll', 600, 1320)], T, 700).text, /richtig voll/);
  assert.match(advise([], T, 700).text, /nichts im Kalender/);
  assert.match(advise(l, T, 1200).text, /alles geschafft/);
  assert.equal(advise([], T, 1430).min, 10);
});

/* ---------- Texte und Sicherung ---------- */
test('Begrüßung mit Namen', () => {
  assert.equal(greeting(' Lena ', new Date(2027, 0, 1, 8)), 'Good Morning Lena');
  assert.equal(greeting('', new Date(2027, 0, 1, 19)), 'Good Evening');
  assert.equal(listing(['a', 'b', 'c']), 'a, b und c');
});

test('Sicherung enthält alles Neue, Version 3 lässt sich weiter einlesen', () => {
  const img = 'data:image/jpeg;base64,AAAA';
  const d = { settings, months: {}, habits: { habits: [], log: {} }, goals: [], calendar: { ...emptyCalendar(), land: 'NW' }, ...REST, tasks: [task('a')], plans: [plan('reise', { img: 'f' })], vision: [{ id: 'v', text: 'Meer', img: 'f', t: '' }], money: { ...emptyMoney(), paid: [], debts: [debt()] }, name: 'Lena', photos: { f: img }, items: [newItem({ list: 'buch', title: 'Momo' })], days: setWeek(emptyDays(), T, [{ text: 'Ruhe', done: true }, { text: '', done: false }, { text: '', done: false }]) };
  const b = parseBackup(JSON.stringify(makeBackup(d)));
  assert.deepEqual({ ...b, app: 0, version: 0, exported: 0 }, { ...d, app: 0, version: 0, exported: 0 });
  assert.equal(describeBackup(b), '0 Ausgaben, 1 To-Do, 1 Plan, 1 Bild im Vision Board, 1 Buch und 1 Schuld');
  const old = parseBackup(JSON.stringify({ app: 'ausgaben', version: 3, exported: '', settings, months: {}, habits: null, goals: [], calendar: emptyCalendar() }));
  assert.deepEqual([old.tasks, old.plans, old.money, old.name, old.photos, old.items, old.days], [[], [], emptyMoney(), '', {}, [], emptyDays()]);
  assert.deepEqual(parseBackup(JSON.stringify({ ...makeBackup(d), photos: { f: 'data:text/html;base64,AAAA' } })).photos, {});
});

test('Aufgaben: Ausbildung und Privat bleiben getrennt', () => {
  const l = [
    newTask({ title: 'Heft', group: 'Arbeit', date: '2026-12-20' }), newTask({ title: 'Müll', group: 'Haushalt', date: '2026-12-20' }),
    { ...newTask({ title: 'Referat', group: 'Berufsschule', date: '2026-12-20' }), done: ['*'] }, { ...newTask({ title: 'Brot', group: 'Einkauf', date: '2026-12-20' }), done: ['*'] },
  ];
  const day = (list: Task[], t: string) => list.find((x) => x.title === t)?.date;
  const job = catchUp(l, '2026-12-28', 'job'), own = catchUp(l, '2026-12-28', 'own'), both = catchUp(l, '2026-12-28');
  assert.deepEqual([day(job, 'Heft'), day(job, 'Müll')], ['2026-12-28', '2026-12-20']);
  assert.deepEqual([day(own, 'Heft'), day(own, 'Müll')], ['2026-12-20', '2026-12-28']);
  assert.deepEqual([day(both, 'Heft'), day(both, 'Müll')], ['2026-12-28', '2026-12-28']);
  assert.deepEqual(clearDone(l, 'job').map((x) => x.title), ['Heft', 'Müll', 'Brot']);
  assert.deepEqual(clearDone(l, 'own').map((x) => x.title), ['Heft', 'Müll', 'Referat']);
  assert.deepEqual(clearDone(l).map((x) => x.title), ['Heft', 'Müll']);
});

test('Aufgaben: „Demnächst“ zeigt Kommendes und Undatiertes, aber nicht, was heute schon abgehakt ist', () => {
  const T = '2026-12-28', daily = { every: 1, freq: 'day' as const, days: [], nth: false, until: null };
  const l = [newTask({ title: 'morgen', date: '2026-12-29' }), newTask({ title: 'irgendwann' }), { ...newTask({ title: 'täglich', date: '2026-12-01', rule: daily }), done: [T] }, newTask({ title: 'heute', date: T })];
  assert.deepEqual(openNext(l, T).map((i) => i.task.title), ['morgen', 'irgendwann']);
});
