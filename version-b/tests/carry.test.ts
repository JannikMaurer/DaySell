// Von einem Gerät oder Symbol aufs andere: kopieren, einfügen, zusammenführen. Alles hier ist frei erfunden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { unwrap, wrap } from '../src/carry';
import { describeBackup, makeBackup, parseBackup, type AppData } from '../src/backupData';
import { newEvent, emptyCalendar } from '../src/calendar';
import { newTask } from '../src/tasks';
import { emptySettings, type Settings } from '../src/logic';
import { app, load } from './rest';

const ev = (title: string, start: string, x = {}) => newEvent({ title, cat: 'privat', start, end: start, from: 600, to: 660, rule: null, place: '', note: '', cost: 0, env: null, ...x });
const cal = (...events: ReturnType<typeof ev>[]) => ({ ...emptyCalendar(), events });
const todo = (title: string, date: string | null = null) => newTask({ title, date } as never);
const budget = (amount: string): Settings => { const s = emptySettings(); return { ...s, income: s.income.map((r, i) => (i ? r : { ...r, amount })) }; };

test('Kopieren und Einfügen: heraus kommt genau das, was hineinging', async () => {
  const photo = 'data:image/jpeg;base64,' + 'QUJD'.repeat(40_000);
  const data: AppData = { ...app({ calendar: cal(ev('Zahnärztin 🦷', '2027-01-04')), tasks: [todo('Größe „M“ bestellen')] }), name: 'Ada', photos: { p1: photo } };
  const json = JSON.stringify(makeBackup(data)), s = await wrap(json);
  assert.match(s, /^PLANERB-DATEN1\.z[\w+/=]+$/);
  assert.ok(s.length < json.length, 'kleiner als vorher');
  assert.equal(await unwrap(s), json);
  assert.equal(await unwrap(`  Hier:\n${s.match(/.{1,76}/g)!.join('\n')}\n`), json); // mit Umbrüchen und Text davor
  assert.equal(describeBackup(parseBackup((await unwrap(s))!)), '0 Ausgaben, 1 Termin und 1 To-Do');
  assert.equal(await unwrap(json), json); // der Inhalt einer Sicherungsdatei geht auch
  assert.equal(await unwrap('Milch, Eier, Brot'), null);
  assert.equal(await unwrap(''), null);
  await assert.rejects(unwrap(s.slice(0, 900)), /nicht vollständig/);
});

test('In eine leere App kommt alles, samt Budget, Name und Bundesland', () => {
  const there = { settings: budget('1.500'), calendar: { ...cal(ev('Friseur', '2027-01-04')), land: 'HE' }, tasks: [todo('Müll', '2027-01-02')], name: 'Ada' };
  const out = load({}, there);
  assert.deepEqual([out.calendar.events, out.tasks, out.settings, out.name, out.calendar.land], [there.calendar.events, there.tasks, there.settings, 'Ada', 'HE']);
});

test('Schon neu Eingetipptes bleibt, und doppelt ist danach nichts', () => {
  const old = [ev('Friseur', '2027-01-04', { place: 'Am Markt' }), ev('Brunch', '2027-01-05')];
  const here = { calendar: cal(ev('friseur ', '2027-01-04', { note: 'Gutschein' }), ev('Kino', '2027-01-06')), tasks: [todo('Müll', '2027-01-02'), todo('Neu')], name: 'Ada' };
  const out = load(here, { calendar: cal(...old), tasks: [todo('Müll', '2027-01-02'), todo('Alt')] });
  assert.deepEqual(out.calendar.events.map((e) => [e.title, e.place, e.note]).sort(), [['Brunch', '', ''], ['Friseur', 'Am Markt', 'Gutschein'], ['Kino', '', '']]);
  assert.deepEqual(out.tasks.map((t) => t.title).sort(), ['Alt', 'Müll', 'Neu']);
  assert.equal(out.name, 'Ada'); // dort ohne Namen
  // Noch einmal einfügen ändert nichts mehr
  assert.deepEqual(load(out, { calendar: cal(...old) }).calendar.events.length, 3);
});

test('Ein leeres Budget überschreibt kein ausgefülltes', () => {
  assert.equal(load({ settings: budget('900') }, {}).settings.income[0].amount, '900');
  assert.equal(load({ settings: budget('900') }, { settings: budget('1.500') }).settings.income[0].amount, '1.500');
});
