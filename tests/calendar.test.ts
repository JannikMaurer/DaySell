import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  byDay, cleanCalendar, columns, dayNum, editEvent, emptyCalendar, holiday, isBanner, isoWeek, lanes, lastDay, monday, monthWeeks,
  nearest, newEvent, numDay, occAt, occurrences, paidKeys, plannedCost, plusDays, plusMonths, removeEvent, ruleText, searchEvents, timeOn, weekday, whenText,
  dayNotes, NATIONWIDE, type CalEvent, type Draft, type Rule,
} from '../src/calendar';
import { describeBackup, makeBackup, parseBackup } from '../src/backupData';
import { REST, load } from './rest';
import { emptyHabits } from '../src/habits';
import { emptySettings, parseIso, iso } from '../src/logic';

const draft = (o: Partial<Draft> = {}): Draft => ({ title: 'Test', cat: 'privat', start: '2026-12-28', end: o.start ?? '2026-12-28', from: 600, to: 660, rule: null, place: '', note: '', cost: 0, env: null, ...o });
const rule = (o: Partial<Rule>): Rule => ({ freq: 'week', every: 1, days: [], nth: false, until: null, ...o });
const make = (o: Partial<Draft> = {}, id = 'a'): CalEvent => ({ ...newEvent(draft(o)), id });
const days = (e: CalEvent | CalEvent[], a: string, b: string) => occurrences(Array.isArray(e) ? e : [e], a, b).map((o) => o.start);

test('Tagesrechnung stimmt mit dem Gerätekalender überein, auch bei Zeitumstellung und Schalttag', () => {
  for (let n = dayNum('1999-12-25'); n < dayNum('2032-03-05'); n += 1) {
    const s = numDay(n), d = parseIso(s);
    assert.equal(iso(d), s);
    assert.equal(weekday(s), d.getDay());
  }
  assert.equal(monday('2027-01-03'), '2026-12-28');
  assert.equal(plusMonths('2027-01-31', 1), '2027-02-28');
  assert.equal(plusMonths('2026-12-31', 2), '2027-02-28');
  assert.equal(plusMonths('2027-01-15', -1), '2026-12-15');
});

test('Kalenderwochen nach ISO', () => {
  assert.equal(isoWeek('2026-12-28'), 53);
  assert.equal(isoWeek('2027-01-03'), 53);
  assert.equal(isoWeek('2027-01-04'), 1);
  assert.equal(isoWeek('2024-12-30'), 1);
  assert.equal(isoWeek('2026-01-01'), 1);
  assert.equal(isoWeek('2023-01-01'), 52);
});

test('Monatsraster: volle Wochen, jeder Tag genau einmal', () => {
  for (let i = 0; i < 48; i++) {
    const y = 2026 + Math.floor(i / 12), m = i % 12, w = monthWeeks(y, m), all = w.flat();
    const key = `${y}-${String(m + 1).padStart(2, '0')}`;
    assert.ok(w.every((x) => x.length === 7 && weekday(x[0]) === 1));
    assert.equal(all.filter((d) => d.startsWith(key)).length, new Date(y, m + 1, 0).getDate());
    assert.ok(w[0].some((d) => d.startsWith(key)) && w[w.length - 1].some((d) => d.startsWith(key)));
  }
});

test('Wiederholungen: täglich, wöchentlich, alle zwei Wochen, mit Ende', () => {
  assert.deepEqual(days(make({ rule: rule({ freq: 'day', every: 3 }) }), '2027-01-01', '2027-01-10'), ['2027-01-03', '2027-01-06', '2027-01-09']);
  assert.deepEqual(days(make({ rule: rule({ days: [1, 3] }) }), '2027-01-01', '2027-01-12'), ['2027-01-04', '2027-01-06', '2027-01-11']);
  assert.deepEqual(days(make({ rule: rule({ every: 2, days: [1, 0] }) }), '2026-12-20', '2027-01-25'), ['2026-12-28', '2027-01-03', '2027-01-11', '2027-01-17', '2027-01-25']);
  assert.deepEqual(days(make({ rule: rule({ freq: 'day', until: '2026-12-30' }) }), '2026-12-01', '2027-02-01'), ['2026-12-28', '2026-12-29', '2026-12-30']);
});

test('Monatlich am 31. und jährlich am 29. Februar fallen nie aus', () => {
  assert.deepEqual(days(make({ start: '2026-12-31', rule: rule({ freq: 'month' }) }), '2027-01-01', '2027-05-31'), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31']);
  assert.deepEqual(days(make({ start: '2024-02-29', rule: rule({ freq: 'year' }) }), '2025-01-01', '2028-12-31'), ['2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']);
  assert.deepEqual(days(make({ start: '2026-11-30', rule: rule({ freq: 'month', every: 3 }) }), '2026-11-01', '2027-08-31'), ['2026-11-30', '2027-02-28', '2027-05-30', '2027-08-30']);
});

test('Monatlich am 2. Dienstag und am letzten Donnerstag', () => {
  assert.deepEqual(days(make({ start: '2026-12-08', rule: rule({ freq: 'month', nth: true }) }), '2026-12-01', '2027-03-31'), ['2026-12-08', '2027-01-12', '2027-02-09', '2027-03-09']);
  const last = make({ start: '2026-12-31', rule: rule({ freq: 'month', nth: true }) });
  assert.deepEqual(days(last, '2026-12-01', '2027-04-30'), ['2026-12-31', '2027-01-28', '2027-02-25', '2027-03-25', '2027-04-29']);
  assert.equal(ruleText(last.rule!, last.start), 'Jeden Monat am letzten Donnerstag');
});

test('Der Sprung mitten in eine Serie liefert dasselbe wie das Zählen von vorn', () => {
  const rules = (['day', 'week', 'month', 'year'] as const).flatMap((freq) => [1, 2, 3, 5].flatMap((every) => [
    rule({ freq, every }), rule({ freq, every, days: [2, 5, 0], nth: true }), rule({ freq, every, until: '2031-06-15' }),
  ]));
  for (const r of rules) for (const start of ['2026-12-31', '2027-01-29', '2028-02-29']) {
    const e = make({ start, end: plusDays(start, 2), rule: r });
    const all = days(e, '2026-01-01', '2034-12-31');
    assert.equal(new Set(all).size, all.length);
    for (const [a, b] of [['2029-02-10', '2029-04-02'], ['2030-12-20', '2031-01-10'], ['2031-06-01', '2031-07-01']]) {
      assert.deepEqual(days(e, a, b), all.filter((d) => plusDays(d, 2) >= a && d <= b), JSON.stringify(r) + start);
    }
  }
});

test('Mehrtägig und über Mitternacht', () => {
  const trip = make({ start: '2026-12-30', end: '2027-01-02', from: null, to: null });
  const party = make({ start: '2026-12-31', end: '2027-01-01', from: 1200, to: 120 }, 'b');
  const late = make({ start: '2026-12-31', end: '2027-01-01', from: 1320, to: 0 }, 'c');
  const map = byDay(occurrences([trip, party, late], '2026-12-31', '2027-01-03'), '2026-12-31', '2027-01-03');
  assert.deepEqual(Object.keys(map).sort(), ['2026-12-31', '2027-01-01', '2027-01-02']);
  assert.equal(map['2026-12-31'].length, 3);
  assert.deepEqual(map['2027-01-01'].map((o) => o.ev.id).sort(), ['a', 'b']);
  assert.deepEqual(occurrences([late], '2027-01-01', '2027-01-05'), []);
  const o = occAt(party, '2026-12-31')!;
  assert.equal(timeOn(o, '2026-12-31'), 'ab 20:00');
  assert.equal(timeOn(o, '2027-01-01'), 'bis 02:00');
  assert.equal(timeOn(occAt(late, '2026-12-31')!, '2026-12-31'), '22:00 bis 00:00');
  assert.equal(isBanner(o), false);
  assert.equal(isBanner(occAt(trip, '2026-12-30')!), true);
  assert.equal(whenText(occAt(trip, '2026-12-30')!, '2026-12-28'), 'Mittwoch, 30. Dezember bis Samstag, 2. Januar 2027');
  assert.equal(whenText(occAt(make(), '2026-12-28')!, '2026-12-28'), 'Montag, 28. Dezember\n10:00 bis 11:00 Uhr');
});

test('Überlappende Termine stehen nebeneinander und verdecken sich nie', () => {
  const list = [[540, 660], [600, 630], [600, 720], [650, 700], [720, 780], [1435, 1435], [1430, 1439]].map(([from, to], i) => make({ from, to }, 'e' + i));
  const c = columns(occurrences(list, '2026-12-28', '2026-12-28'), '2026-12-28');
  assert.equal(c.length, list.length);
  for (const x of c) for (const y of c) {
    assert.ok(x.col < x.cols && x.b <= 1440 && x.b - x.a >= 30);
    if (x !== y && x.a < y.b && y.a < x.b) { assert.notEqual(x.col, y.col); assert.equal(x.cols, y.cols); }
  }
  assert.equal(c.find((x) => x.o.ev.id === 'e4')!.cols, 1);
});

test('Balken einer Woche überschneiden sich nicht', () => {
  const week = monthWeeks(2026, 11)[4];
  const list = [make({ start: '2026-12-26', end: '2026-12-29' }, 'a'), make({ start: '2026-12-29', end: '2026-12-29' }, 'b'), make({ start: '2026-12-30', end: '2027-01-09' }, 'c'), make({ start: '2026-12-28', rule: rule({ freq: 'day' }) }, 'd')];
  const l = lanes(occurrences(list, week[0], week[6]), week);
  for (const x of l) for (const y of l) if (x !== y && x.lane === y.lane) assert.ok(x.b < y.a || y.b < x.a);
  assert.deepEqual(l.filter((x) => x.o.ev.id === 'a').map((x) => [x.a, x.b, x.begins, x.ends]), [[0, 1, false, true]]);
  assert.deepEqual(l.filter((x) => x.o.ev.id === 'c').map((x) => [x.a, x.b, x.begins, x.ends]), [[2, 6, true, false]]);
});

test('Serie ändern: nur dieser, dieser und folgende, alle', () => {
  const e = make({ rule: rule({ days: [1] }) });
  const range = ['2026-12-01', '2027-01-31'] as const;
  const d = draft({ title: 'Neu', start: '2027-01-12', end: '2027-01-12', rule: rule({ days: [2] }) });

  const one = editEvent([e], 'a', '2027-01-11', d, 'one');
  assert.deepEqual(days(one.events, ...range), ['2026-12-28', '2027-01-04', '2027-01-12', '2027-01-18', '2027-01-25']);
  assert.equal(one.events.filter((x) => x.title === 'Neu' && !x.rule).length, 1);
  assert.equal(one.move('a@2027-01-11'), `${one.key.id}@2027-01-12`);
  assert.equal(one.move('a@2027-01-18'), 'a@2027-01-18');

  const fol = editEvent([e], 'a', '2027-01-11', d, 'following');
  assert.deepEqual(days(fol.events, ...range), ['2026-12-28', '2027-01-04', '2027-01-12', '2027-01-19', '2027-01-26']);
  assert.equal(fol.move('a@2027-01-04'), 'a@2027-01-04');
  assert.equal(fol.move('a@2027-01-18'), `${fol.key.id}@2027-01-19`);

  const all = editEvent([e], 'a', '2027-01-11', d, 'all');
  assert.equal(all.events.length, 1);
  assert.deepEqual(days(all.events, ...range), ['2026-12-29', '2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26']);
  assert.deepEqual(all.key, { id: 'a', at: '2027-01-12' });

  // Ab dem ersten Termin heißt „folgende“ dasselbe wie „alle“: keine leere Serie bleibt zurück.
  assert.equal(editEvent([e], 'a', '2026-12-28', { ...d, start: '2026-12-28', end: '2026-12-28', rule: e.rule }, 'following').events.length, 1);
});

test('Serie mit zwei Wochentagen: Verschieben eines Tages lässt den anderen in Ruhe', () => {
  const e = { ...make({ rule: rule({ days: [1, 3] }) }), skip: ['2027-01-06', '2027-01-11'] };
  const go = (at: string, to: string, d: number[]) => editEvent([e], 'a', at, draft({ start: to, end: to, rule: rule({ days: d }) }), 'all');
  // Mittwoch auf Donnerstag: Der erste Montag bleibt erhalten.
  const r = go('2027-01-13', '2027-01-14', [1, 4]);
  assert.deepEqual(days(r.events, '2026-12-01', '2027-01-19'), ['2026-12-28', '2026-12-31', '2027-01-04', '2027-01-14', '2027-01-18']);
  assert.equal(r.move('a@2026-12-28'), 'a@2026-12-28');
  assert.equal(r.move('a@2026-12-30'), 'a@2026-12-31');
  assert.deepEqual(r.key, { id: 'a', at: '2027-01-14' });
  // Mittwoch auf Dienstag, und alles zwei Wochen später.
  assert.deepEqual(days(go('2027-01-13', '2027-01-12', [1, 2]).events, '2026-12-01', '2027-01-13'), ['2026-12-28', '2026-12-29', '2027-01-04', '2027-01-12']);
  assert.deepEqual(days(go('2026-12-28', '2027-01-11', [1, 3]).events, '2026-12-01', '2027-01-26'), ['2027-01-11', '2027-01-13', '2027-01-18']);
});

test('Ausgelassene Tage wandern mit und kommen nicht zurück', () => {
  const e = { ...make({ rule: rule({ days: [1] }) }), skip: ['2027-01-11'] };
  const d = draft({ start: '2027-01-05', end: '2027-01-05', rule: rule({ days: [2] }) });
  assert.deepEqual(days(editEvent([e], 'a', '2027-01-04', d, 'all').events, '2026-12-01', '2027-01-20'), ['2026-12-29', '2027-01-05', '2027-01-19']);
  assert.deepEqual(days(editEvent([e], 'a', '2027-01-04', d, 'following').events, '2026-12-01', '2027-01-20'), ['2026-12-28', '2027-01-05', '2027-01-19']);
});

test('Serie beenden: aus einer Serie wird ein einzelner Termin am bearbeiteten Tag', () => {
  const e = make({ rule: rule({ days: [1] }) });
  const r = editEvent([e], 'a', '2027-01-11', draft({ start: '2027-01-11', end: '2027-01-11' }), 'all');
  assert.deepEqual(days(r.events, '2026-01-01', '2028-01-01'), ['2027-01-11']);
});

test('Löschen: einzeln, ab hier, alle, und leere Serien verschwinden', () => {
  const e = make({ rule: rule({ freq: 'day', until: '2026-12-30' }) });
  assert.deepEqual(days(removeEvent([e], 'a', '2026-12-29', 'one'), '2026-12-01', '2027-01-31'), ['2026-12-28', '2026-12-30']);
  assert.deepEqual(days(removeEvent([e], 'a', '2026-12-29', 'following'), '2026-12-01', '2027-01-31'), ['2026-12-28']);
  assert.deepEqual(removeEvent([e], 'a', '2026-12-28', 'following'), []);
  assert.deepEqual(removeEvent([e], 'a', '2026-12-29', 'all'), []);
  let l = [e];
  for (const d of ['2026-12-28', '2026-12-30', '2026-12-29']) l = removeEvent(l, 'a', d, 'one');
  assert.deepEqual(l, []);
});

test('Wöchentliche Serie beginnt am ersten passenden Wochentag', () => {
  const e = make({ start: '2026-12-28', end: '2026-12-29', rule: rule({ days: [4] }) });
  assert.deepEqual([e.start, e.end], ['2026-12-31', '2027-01-01']);
});

test('Suche findet Titel, Ort, Notiz und Kategorie; Serien einmal mit dem nächsten Termin', () => {
  const list = [
    make({ title: 'Zahnarzt', place: 'Marktplatz', cat: 'gesund', start: '2026-11-02' }, 'z'),
    make({ title: 'Chor', note: 'Noten mitnehmen', start: '2020-01-07', rule: rule({ days: [2] }) }, 'c'),
    make({ title: 'Kurs', start: '2025-01-01', rule: rule({ freq: 'day', until: '2025-02-01' }) }, 'k'),
  ];
  const find = (q: string) => searchEvents(list, q, '2026-12-28').map((o) => o.key);
  assert.deepEqual(find('markt'), ['z@2026-11-02']);
  assert.deepEqual(find('noten CHOR'), ['c@2026-12-29']);
  assert.deepEqual(find('gesundheit'), ['z@2026-11-02']);
  assert.deepEqual(find('kurs'), ['k@2025-02-01']);
  assert.deepEqual(find('  '), []);
  assert.equal(nearest({ ...list[1], skip: ['2026-12-29', '2027-01-05'] }, '2026-12-28').start, '2027-01-12');
});

test('Feiertage', () => {
  const y = (n: number) => { const out: string[] = []; for (let d = `${n}-01-01`; d.startsWith(String(n)); d = plusDays(d, 1)) if (holiday(d, NATIONWIDE)) out.push(d.slice(5)); return out; };
  assert.deepEqual(y(2027), ['01-01', '03-26', '03-29', '05-01', '05-06', '05-17', '10-03', '12-25', '12-26']);
  assert.deepEqual(y(2026), ['01-01', '04-03', '04-06', '05-01', '05-14', '05-25', '10-03', '12-25', '12-26']);
  assert.equal(holiday('2008-05-01', NATIONWIDE), 'Tag der Arbeit, Christi Himmelfahrt');
});

test('Geplante Kosten zählen nur, solange keine Ausgabe dazu erfasst ist', () => {
  const e = make({ cost: 2500, rule: rule({ days: [1] }) });
  const o = occurrences([e], '2026-12-28', '2027-01-11');
  const paid = paidKeys([{ id: 'x', amount: 2500, what: '', env: 'e', date: '2026-12-28', t: '', ev: 'a@2026-12-28' }]);
  assert.equal(plannedCost(o, new Set()), 7500);
  assert.equal(plannedCost(o, paid), 5000);
});

test('Beschädigte Daten werden repariert oder weggelassen', () => {
  const c = cleanCalendar({
    show: { habits: false },
    events: [
      null, { id: 'x' }, { id: 'a', title: 'Ohne Datum', start: '2026-02-31' }, { id: 'b', title: 'Gut', start: '2026-12-28', end: '2026-12-01', from: 60, to: 9999, cat: '??', rule: { freq: 'nie' }, cost: -4 },
      { id: 'b', title: 'Doppelt', start: '2026-12-28' }, { id: 'c', title: 'Nacht', start: '2026-12-28', end: '2026-12-28', from: 1380, to: 60, rule: { freq: 'day', every: 0, until: '2020-01-01' } },
    ],
  });
  assert.deepEqual(c.events.map((e) => e.id), ['b', 'c']);
  assert.deepEqual([c.events[0].end, c.events[0].from, c.events[0].cat, c.events[0].rule, c.events[0].cost], ['2026-12-28', null, 'privat', null, 0]);
  assert.deepEqual([c.events[1].end, c.events[1].rule!.every, c.events[1].rule!.until], ['2026-12-29', 1, null]);
  assert.deepEqual(c.show, { holidays: true, habits: false, spending: true, tasks: true, bills: true, plans: true });
  assert.deepEqual(cleanCalendar('kaputt'), emptyCalendar());
});

test('Sicherung enthält Termine, ältere Dateien bleiben lesbar', () => {
  const data = { settings: emptySettings(), months: { '2026-12': [{ id: 'x', amount: 5, what: 'K', env: 'e', date: '2026-12-28', t: 't', ev: 'a@2026-12-28' }] }, habits: emptyHabits(), goals: [], calendar: { ...emptyCalendar(), events: [make({ rule: rule({ days: [1] }) })] }, ...REST };
  const b = parseBackup(JSON.stringify(makeBackup(data)));
  assert.deepEqual(b.calendar, data.calendar);
  assert.equal(b.months['2026-12'][0].ev, 'a@2026-12-28');
  assert.equal(describeBackup(b), '1 Ausgabe und 1 Termin');
  const { calendar, ...old } = JSON.parse(JSON.stringify(makeBackup(data)));
  assert.deepEqual(parseBackup(JSON.stringify({ ...old, version: 2 })).calendar.events, []);
  assert.throws(() => parseBackup(JSON.stringify({ ...old, version: 6 })), /neueren Version/);
  const m = load({ calendar: { ...emptyCalendar(), events: [make({ title: 'Alt' }), make({ title: 'Neu' }, 'z')] } }, { calendar: b.calendar }).calendar;
  assert.deepEqual(m.events.map((e) => e.id + e.title), ['aTest', 'zNeu']);
});

test('Schnell genug: 1.000 Termine und 200 lange Serien in einem Monat', () => {
  const list = [
    ...Array.from({ length: 1000 }, (_, i) => make({ start: plusDays('2024-01-01', i) }, 'n' + i)),
    ...Array.from({ length: 200 }, (_, i) => make({ start: '2000-01-01', rule: rule({ freq: (['day', 'week', 'month', 'year'] as const)[i % 4] }) }, 's' + i)),
  ];
  const t = performance.now();
  for (let i = 0; i < 10; i++) byDay(occurrences(list, '2026-11-30', '2027-01-03'), '2026-11-30', '2027-01-03');
  assert.ok((performance.now() - t) / 10 < 50, `${(performance.now() - t) / 10} ms`);
});

test('Feiertage in Hessen gelten, solange kein Bundesland gewählt ist', () => {
  const y = (land: string | null) => { const out: string[] = []; for (let d = '2027-01-01'; d <= '2027-12-31'; d = plusDays(d, 1)) { const n = holiday(d, land); if (n) out.push(`${d.slice(5)} ${n}`); } return out; };
  assert.deepEqual(y(null), ['01-01 Neujahr', '03-26 Karfreitag', '03-28 Ostersonntag', '03-29 Ostermontag', '05-01 Tag der Arbeit', '05-06 Christi Himmelfahrt', '05-16 Pfingstsonntag', '05-17 Pfingstmontag', '05-27 Fronleichnam', '10-03 Tag der Deutschen Einheit', '12-25 1. Weihnachtstag', '12-26 2. Weihnachtstag']);
  assert.deepEqual(y('HE'), y(null));
  assert.equal(y(NATIONWIDE).length, 9);
  assert.equal(cleanCalendar({ land: NATIONWIDE }).land, NATIONWIDE, 'die Wahl „nur bundesweite“ bleibt');
  assert.equal(cleanCalendar({ land: null }).land, null);
});

test('Zettel im Monat: Termine nach Uhrzeit, dann Reisen, zuletzt Aufgaben und Rechnungen', () => {
  const D = '2027-01-01';
  const ev = (id: string, o: Partial<Draft>, x: Partial<CalEvent> = {}): CalEvent => ({ ...newEvent(draft({ title: id, start: D, end: D, ...o })), id, ...x });
  const all = { from: null, to: null };
  const list = [
    ev('Miete', all, { kind: 'bill' }), ev('spät', { from: 1000, to: 1060 }), ev('Ausflug', all, { kind: 'plan' }), ev('früh', { from: 500, to: 560 }),
    ev('Ferien', { ...all, start: '2026-12-30', end: '2027-01-03' }), ev('Lesen', { ...all, start: '2026-12-01', end: '2026-12-01', rule: rule({ freq: 'day' }) }, { kind: 'task' }),
    ev('Putzen', { ...all, start: '2026-12-25', end: '2026-12-25', rule: rule({ freq: 'week', days: [5] }) }, { kind: 'task' }),
  ];
  assert.deepEqual(dayNotes(byDay(occurrences(list, D, D), D, D)[D]).map((o) => o.ev.title).slice(0, 3), ['früh', 'spät', 'Ausflug']);
  assert.deepEqual(dayNotes(byDay(occurrences(list, D, D), D, D)[D]).map((o) => o.ev.title).slice(3).sort(), ['Miete', 'Putzen'], 'Mehrtägiges und Tägliches fehlen');
});
