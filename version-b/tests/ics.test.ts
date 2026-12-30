import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newEvent, type CalEvent, type Draft, type Rule } from '../src/calendar';
import { ALARMS, defaultAlarm, fold, icsName, pack, toIcs } from '../src/ics';

const make = (o: Partial<Draft> = {}): CalEvent => ({
  ...newEvent({ title: 'Zahnarzt', cat: 'gesund', start: '2026-12-28', end: o.start ?? '2026-12-28', from: 870, to: 915, rule: null, place: '', note: '', cost: 0, env: null, ...o }), id: 'a1',
});
const rule = (o: Partial<Rule>): Rule => ({ freq: 'week', every: 1, days: [], nth: false, until: null, ...o });
const lines = (e: CalEvent, alarm: number | null = 60) => toIcs(e, alarm, new Date('2026-12-28T11:00:00.123Z')).replace(/\r\n /g, '').split('\r\n');
const has = (l: string[], ...want: string[]) => { for (const w of want) assert.ok(l.includes(w), `fehlt: ${w}\n${l.join('\n')}`); };

test('Termin mit Uhrzeit, Ort, Notiz und Erinnerung', () => {
  const l = lines(make({ place: 'Markt 3; Hof', note: 'Karte, Brille\nnüchtern \\ früh' }));
  has(l, 'UID:a1@planer-b', 'DTSTAMP:20261228T110000Z', 'DTSTART:20261228T143000', 'DTEND:20261228T151500', 'SUMMARY:Zahnarzt', 'LOCATION:Markt 3\\; Hof', 'DESCRIPTION:Karte\\, Brille\\nnüchtern \\\\ früh', 'TRIGGER:-PT60M', 'CATEGORIES:Gesundheit');
  assert.deepEqual([l[0], l.at(-2), l.at(-1)], ['BEGIN:VCALENDAR', 'END:VCALENDAR', '']);
  assert.ok(!lines(make(), null).includes('BEGIN:VALARM'));
});

test('Ganztägig endet am Tag danach, Erinnerung am Vortag oder am Tag selbst', () => {
  const e = make({ start: '2026-12-30', end: '2027-01-04', from: null, to: null });
  has(lines(e, defaultAlarm(e)), 'DTSTART;VALUE=DATE:20261230', 'DTEND;VALUE=DATE:20270105', 'TRIGGER:-PT360M');
  has(lines(e, ALARMS.allDay[0].id), 'TRIGGER:PT540M');
});

test('Über Mitternacht und ohne Dauer', () => {
  has(lines(make({ start: '2026-12-31', end: '2027-01-01', from: 1380, to: 180 })), 'DTSTART:20261231T230000', 'DTEND:20270101T030000');
  has(lines(make({ from: 600, to: 600 })), 'DTSTART:20261228T100000', 'DTEND:20261228T101500');
  has(lines(make({ from: 1435, to: 1435 })), 'DTSTART:20261228T235500', 'DTEND:20261229T001000');
});

test('Wiederholungen', () => {
  const r = (o: Partial<Draft>) => lines(make(o)).find((x) => x.startsWith('RRULE:'));
  assert.equal(r({ rule: rule({ days: [1, 3], every: 2, until: '2027-02-28' }) }), 'RRULE:FREQ=WEEKLY;INTERVAL=2;UNTIL=20270228T235959;BYDAY=MO,WE;WKST=MO');
  assert.equal(r({ from: null, to: null, rule: rule({ freq: 'day', until: '2027-02-28' }) }), 'RRULE:FREQ=DAILY;UNTIL=20270228');
  assert.equal(r({ start: '2026-12-31', rule: rule({ freq: 'month' }) }), 'RRULE:FREQ=MONTHLY;BYMONTHDAY=-1');
  assert.equal(r({ start: '2026-12-31', rule: rule({ freq: 'month', nth: true }) }), 'RRULE:FREQ=MONTHLY;BYDAY=-1TH');
  assert.equal(r({ start: '2024-02-29', rule: rule({ freq: 'year' }) }), 'RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1');
  has(lines({ ...make({ rule: rule({ days: [1] }) }), skip: ['2027-01-04'] }), 'EXDATE:20270104T143000');
  has(lines({ ...make({ from: null, to: null, rule: rule({ days: [1] }) }), skip: ['2027-01-04'] }), 'EXDATE;VALUE=DATE:20270104');
});

test('Lange Zeilen: höchstens 75 Byte, Umlaute und Emoji bleiben ganz', () => {
  const text = 'SUMMARY:' + 'Größe 🎂 übermäßig '.repeat(20);
  const parts = fold(text).split('\r\n');
  assert.ok(parts.length > 3 && parts.every((p) => Buffer.byteLength(p) <= 75));
  assert.equal(parts.join('\r\n').replace(/\r\n /g, ''), text);
});

test('Dateiname und Übergabe', () => {
  assert.equal(icsName('Müllers Geburtstag!'), 'Muellers-Geburtstag.ics');
  assert.equal(icsName('🎂'), 'Termin.ics');
  assert.equal(icsName('../../x'), 'x.ics');
  const v = { title: 'Größe 🎂', when: 'Montag\n10 Uhr', name: 'x.ics', ics: toIcs(make(), 60) };
  const p = pack(v);
  assert.match(p, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(JSON.parse(Buffer.from(p, 'base64url').toString('utf8')), v);
});
