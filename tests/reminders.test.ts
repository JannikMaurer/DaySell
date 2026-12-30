// Erinnerungen an Aufgaben, Rechnungen und Raten. Alles hier ist frei erfunden. Heute ist Montag, der 28.12.2026, 12 Uhr.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanCalendar, emptyCalendar, newEvent, type CalData } from '../src/calendar';
import { emptySettings, type Settings } from '../src/logic';
import { cleanMoney, setOff, type MoneyData } from '../src/money';
import { newTask, toggleTask, type Task, type TaskDraft } from '../src/tasks';
import { countText, dues, markHanded, pending, reminders, toReminders } from '../src/reminders';
import { toIcsAll } from '../src/ics';
import { load } from './rest';

const TODAY = '2026-12-28', NOON = 720, ON = { tasks: true, bills: true, eve: true, hour: true, work: true, timer: true };
const task = (title: string, d: Partial<TaskDraft> = {}): Task => ({ ...newTask({ title, ...d }), id: title });
const rule = (freq: 'day' | 'week' | 'month', every = 1, days: number[] = [], until: string | null = null) => ({ freq, every, days, nth: false, until });
const settings = (fixed: object[]): Settings => ({ ...emptySettings(), fixed: fixed as Settings['fixed'] });
const money = (v: object = {}): MoneyData => cleanMoney({ paid: [], debts: [], ...v });
const list = (tasks: Task[], s = settings([]), m = money(), today = TODAY, minute = NOON, cal: CalData = emptyCalendar(), remind = ON) => reminders(cal, today, minute, 'abend', dues({ tasks, settings: s, money: m, remind, today }));
const brief = (l: ReturnType<typeof list>) => l.map((i) => [i.title, i.when, i.ev.start, i.alarm]);

test('Aufgaben melden sich zur Uhrzeit, sonst um 9 Uhr am selben Tag', () => {
  assert.deepEqual(brief(list([
    task('Paket', { date: '2026-12-29', at: 1020 }), task('Antrag', { date: '2027-01-15' }), task('Heute spät', { date: TODAY, at: 1200 }),
    // Kein Tag, schon vorbei, überfällig: dafür gibt es keine Nachricht mehr.
    task('Irgendwann'), task('Heute früh', { date: TODAY, at: 480 }), task('Heute ohne Uhrzeit', { date: TODAY }), task('Überfällig', { date: '2026-12-20' }),
  ])), [['Heute spät', 'Heute, 20:00 Uhr', TODAY, 0], ['Paket', 'Morgen, 17:00 Uhr', '2026-12-29', 0], ['Antrag', 'Fr, 15. Jan. 2027, 09:00 Uhr', '2027-01-15', -540]]);
  const done = toggleTask([task('Paket', { date: '2026-12-29' })], 'Paket', '2026-12-29');
  assert.deepEqual(list(done), [], 'abgehakt');
});

test('Tägliche Aufgabe: eine Serie, und Abhaken macht sie nicht wieder neu', () => {
  let tasks = [task('Lesen', { date: '2026-12-01', at: 1260, rule: rule('day') })];
  const first = list(tasks);
  assert.deepEqual(brief(first), [['Lesen', 'Jeden Tag, 21:00 Uhr', TODAY, 0]]);
  const cal = markHanded(emptyCalendar(), first, first);
  tasks = toggleTask(tasks, 'Lesen', TODAY);
  assert.deepEqual(brief(list(tasks)), [['Lesen', 'Jeden Tag, 21:00 Uhr', '2026-12-29', 0]], 'heute schon erledigt, also ab morgen');
  assert.equal(pending(list(tasks), cal).length, 0);
  assert.equal(pending(list(tasks, undefined, undefined, '2027-01-20'), cal).length, 0, 'auch Wochen später nicht');
  assert.equal(pending(list([{ ...tasks[0], at: 1200 }]), cal).length, 1, 'eine andere Uhrzeit schon');
});

test('Rechnungen: eine Serie ab der nächsten offenen, mit dem richtigen Tag', () => {
  const s = settings([{ id: 'miete', name: 'Miete', amount: '640', day: 1 }, { id: 'handy', name: 'Handy', amount: '19,99', day: 31 }, { id: 'kfz', name: 'Auto', amount: '240', day: 15, every: 12, month: 3 }, { id: 'ohne', name: 'Ohne Tag', amount: '5' }]);
  assert.deepEqual(brief(list([], s)), [
    ['Rechnung fällig: Handy', 'Jeden Monat am 31., 09:00 Uhr', '2026-12-31', -540], ['Rechnung fällig: Miete', 'Jeden Monat am 1., 09:00 Uhr', '2027-01-01', -540], ['Rechnung fällig: Auto', 'Jedes Jahr am 15. März, 09:00 Uhr', '2027-03-15', -540],
  ]);
  // Im Voraus bezahlt: Die Serie fängt danach an, einzelne spätere Monate fallen heraus.
  const paid = list([], settings([{ id: 'miete', name: 'Miete', amount: '640', day: 1 }]), money({ paid: ['miete@2027-01', 'miete@2027-03'] }));
  assert.deepEqual([paid[0].ev.start, paid[0].ev.skip], ['2027-02-01', ['2027-03-01']]);
  // Zum Jahreswechsel und durchs Bezahlen wird nichts wieder neu.
  const cal = markHanded(emptyCalendar(), list([], s), list([], s));
  for (const day of ['2027-01-01', '2027-06-10', '2028-03-01']) assert.equal(pending(list([], s, money({ paid: ['miete@2027-01', 'handy@2027-01'] }), day), cal).length, 0, day);
});

test('Raten hören mit der letzten auf', () => {
  const m = money({ debts: [{ id: 'd', name: 'Laptop', start: 30000, since: '2026-12-01', rate: 0, monthly: 10000, day: 5, extra: [] }] });
  const [x, ...rest] = list([], undefined, m);
  assert.equal(rest.length, 0);
  assert.deepEqual([x.title, x.ev.start, x.kind], ['Rate fällig: Laptop', '2027-01-05', 'rechnung']);
  assert.match(x.when, /^Jeden Monat am 5\., bis 5\. \w+ 2027, 09:00 Uhr$/);
});

test('Kalenderdatei: Serie beginnt beim nächsten Mal, der 31. bleibt der Letzte im Monat', () => {
  const s = settings([{ id: 'h', name: 'Handy', amount: '19,99', day: 31 }, { id: 'v', name: 'Verein', amount: '12', day: 30 }]);
  const l = list([task('Lesen', { date: '2026-12-01', at: 1260, rule: rule('day'), note: 'geheim' })], s, money(), '2027-02-10');
  const ics = toIcsAll(toReminders(l), new Date('2027-02-10T10:00:00Z')).replace(/\r\n /g, '');
  const part = (t: string) => ics.split('BEGIN:VEVENT').find((x) => x.includes(`SUMMARY:${t}`))!;
  const handy = part('Rechnung fällig: Handy'), verein = part('Rechnung fällig: Verein'), lesen = part('Lesen');
  assert.ok(handy.includes('DTSTART;VALUE=DATE:20270228') && handy.includes('RRULE:FREQ=MONTHLY;BYMONTHDAY=-1\r\n') && handy.includes('TRIGGER:PT540M'), handy);
  assert.ok(verein.includes('DTSTART;VALUE=DATE:20270228') && verein.includes('BYMONTHDAY=28,29,30;BYSETPOS=-1'), verein);
  assert.ok(lesen.includes('DTSTART:20270210T210000') && lesen.includes('RRULE:FREQ=DAILY\r\n') && lesen.includes('TRIGGER:PT0M'), lesen);
  assert.ok(!/geheim|19,99|undefined|NaN/.test(ics), 'Notiz und Betrag bleiben in der App');
  assert.equal(ics.split('BEGIN:VALARM').length, ics.split('BEGIN:VEVENT').length);
});

test('Ausschalten, zählen, sichern', () => {
  const tasks = [task('Paket', { date: '2026-12-30' })], s = settings([{ id: 'm', name: 'Miete', amount: '640', day: 1 }]);
  const cal = { ...emptyCalendar(), events: [{ ...newEvent({ title: 'Arzt', cat: 'gesund', start: '2026-12-31', end: '2026-12-31', from: 600, to: 660, rule: null, place: '', note: '', cost: 0, env: null }), id: 'arzt' }] };
  const ids = (remind: typeof ON) => list(tasks, s, money(), TODAY, NOON, cal, remind).map((i) => i.id);
  assert.deepEqual(ids(ON), ['task:Paket', 'arzt', 'bill:m']);
  assert.deepEqual(ids({ ...ON, tasks: false }), ['arzt', 'bill:m']);
  assert.deepEqual(ids({ ...ON, tasks: false, bills: false }), ['arzt']);
  const all = list(tasks, s, money(), TODAY, NOON, cal);
  assert.deepEqual([countText(all), countText([all[1]]), countText([all[0]]), countText([all[2]]), countText([all[1], all[1]])], ['3 Einträge haben', 'Ein Termin hat', 'Ein To-Do hat', 'Eine Rechnung hat', '2 Termine haben']);
  // Alte Stände ohne die Einstellung: beides ist an.
  assert.deepEqual(cleanCalendar({ events: [] }).remind, ON);
  assert.deepEqual(cleanCalendar(JSON.parse(JSON.stringify({ ...cal, remind: { tasks: false, bills: true } }))).remind, { ...ON, tasks: false });
  assert.deepEqual(load({ calendar: { ...cal, remind: { ...ON, tasks: false, bills: false } } }, {}).calendar.remind, { ...ON, tasks: false, bills: false });
});

test('Eine Rechnung, die ausfällt, meldet sich in dem Monat nicht, danach wieder', () => {
  const s = settings([{ id: 'fit', name: 'Fitness', amount: '30', day: 31 }]), plain = list([], s);
  assert.deepEqual(plain.map((i) => i.ev.start), ['2026-12-31']);
  const off = list([], s, setOff(money(), 'fit', '2026-12', true));
  assert.deepEqual(off.map((i) => i.ev.start), ['2027-01-31']);
  // Im iPhone-Kalender steht sie noch wie vorher, also gehört sie neu übergeben. Zurückgeholt passt es wieder.
  const cal = markHanded(emptyCalendar(), plain, plain);
  assert.equal(pending(off, cal).length, 1); assert.equal(pending(list([], s, setOff(setOff(money(), 'fit', '2026-12', true), 'fit', '2026-12', false)), cal).length, 0);
  // Fällt ein späterer Monat aus, steht er als Lücke in der Serie.
  assert.deepEqual(list([], s, setOff(money(), 'fit', '2027-02', true))[0].ev.skip, ['2027-02-28']);
});
