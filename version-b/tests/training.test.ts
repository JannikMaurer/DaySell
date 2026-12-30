// Ausbildung und Erinnerungen. Alle Termine hier sind frei erfunden.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanCalendar, emptyCalendar, newEvent, plusDays, weekday, type Art, type CalData, type CalEvent, type Draft } from '../src/calendar';
import { dayLooks, applyPlan, dayKind, daysLeft, isPlanFile, nextPhase, notices, parsePlanFile, planLines, phaseAt, phases, schoolDays, vacations, workDay } from '../src/training';
import { markHanded, pending, reminders, toReminders } from '../src/reminders';
import { toIcsAll } from '../src/ics';
import { scriptSize, scriptWidth } from '../src/script';

const base: Draft = { title: '', cat: 'arbeit', start: '', end: '', from: null, to: null, rule: null, place: '', note: '', cost: 0, env: null };
const ev = (id: string, art: Art | undefined, start: string, end = start, o: Partial<CalEvent> = {}): CalEvent => ({ ...newEvent({ ...base, title: id, start, end, ...(art ? { art } : {}) }), id, ...o });
const cal = (events: CalEvent[], land: string | null = null): CalData => ({ ...emptyCalendar(), events, land });
const NOON = 720;

test('Berufsschule: Wochenenden und Feiertage trennen einen Block nicht', () => {
  // Zwei Wochen Schule, dazwischen liegt nur ein Wochenende. Der 26.10.2026 ist ein Montag.
  const c = cal([ev('e', 'einsatz', '2026-10-01', '2026-12-31', { place: 'Werk Nord' }), ev('a', 'schule', '2026-10-26', '2026-10-30'), ev('b', 'schule', '2026-11-02', '2026-11-06')]);
  assert.equal(schoolDays(c).length, 10);
  assert.deepEqual(phases(c), [{ kind: 'arbeit', from: '2026-10-01', to: '2026-10-23' }, { kind: 'schule', from: '2026-10-26', to: '2026-11-06' }, { kind: 'arbeit', from: '2026-11-09', to: null }]);
  // Karfreitag und Ostermontag 2027 unterbrechen auch nicht.
  const easter = cal([ev('a', 'schule', '2027-03-22', '2027-03-25'), ev('b', 'schule', '2027-03-30', '2027-04-02')]);
  assert.deepEqual(phases(easter)[0], { kind: 'schule', from: '2027-03-22', to: '2027-04-02' });
  // Fronleichnam gilt nur in manchen Ländern: Dort ist es ein Block, sonst ist der Donnerstag ein Arbeitstag dazwischen.
  const corpus = [ev('a', 'schule', '2027-05-24', '2027-05-26'), ev('b', 'schule', '2027-05-28')];
  assert.equal(phases(cal(corpus, 'HE')).filter((p) => p.kind === 'schule').length, 1);
  assert.equal(phases(cal(corpus, 'BE')).filter((p) => p.kind === 'schule').length, 2);
  assert.deepEqual(phases(emptyCalendar()), []);
});

test('Welche Phase gerade ist und wie viele Tage noch bleiben', () => {
  const c = cal([ev('e', 'einsatz', '2026-10-01', '2026-12-31', { place: 'Werk Nord' }), ev('a', 'schule', '2026-10-26', '2026-10-30'), ev('s', 'seminar', '2026-11-10')]);
  const l = phases(c), set = new Set(schoolDays(c));
  assert.equal(phaseAt(l, '2026-10-28')?.kind, 'schule');
  assert.equal(phaseAt(l, '2026-10-24'), null, 'Wochenende vor dem Wechsel');
  assert.equal(nextPhase(l, '2026-10-24')?.from, '2026-10-26');
  assert.equal(daysLeft(l[1], c, '2026-10-28'), 3);
  assert.equal(daysLeft(l[2], c, '2026-11-10'), null);
  assert.deepEqual(dayKind(c, l, set, '2026-10-28'), { kind: 'schule', text: 'Berufsschule', place: '' });
  assert.deepEqual(dayKind(c, l, set, '2026-10-12'), { kind: 'arbeit', text: 'Arbeit, Werk Nord', place: 'Werk Nord' });
  assert.equal(dayKind(c, l, set, '2026-10-11'), null, 'Sonntag');
  assert.equal(dayKind(c, l, set, '2026-11-10'), null, 'Seminar statt Arbeit');
});

test('Start: Arbeit oder Berufsschule mit dem Ort aus dem Kalender', () => {
  const c = cal([ev('e', 'einsatz', '2026-10-01', '2026-11-30', { place: 'Werk Nord' }), ev('a', 'schule', '2026-10-26', '2026-10-30', { place: 'Musterstadt' }), ev('b', 'schule', '2027-01-18', '2027-01-22'), ev('s', 'seminar', '2026-11-10', '2026-11-10', { place: 'Raum 5' })]);
  const l = phases(c), set = new Set(schoolDays(c)), on = (d: string) => { const w = workDay(c, l, set, d); return w && [w.kind, w.title, w.place, w.sub]; };
  assert.deepEqual(on('2026-10-12'), ['arbeit', 'Arbeit', 'Werk Nord', '']);
  assert.deepEqual(on('2026-10-28'), ['schule', 'Berufsschule', 'Musterstadt', '']);
  assert.deepEqual(on('2027-01-19'), ['schule', 'Berufsschule', 'Musterstadt', ''], 'Ort fehlt: der letzte bekannte');
  assert.deepEqual(on('2027-02-03'), ['arbeit', 'Arbeit', 'Werk Nord', ''], 'Einsatz zu Ende: der letzte bekannte Ort');
  assert.deepEqual(on('2026-11-10'), ['termin', 'Seminar', 'Raum 5', '']);
  assert.deepEqual(on('2026-10-24'), ['frei', 'Heute frei', '', 'Ab Montag, 26. Oktober Berufsschule.']);
  assert.deepEqual(on('2026-11-01'), ['frei', 'Heute frei', '', 'Morgen wieder Arbeit.']);
  assert.deepEqual(on('2026-09-30'), ['frei', 'Heute frei', '', 'Morgen Arbeit.'], 'vor dem Beginn');
  assert.equal(workDay(emptyCalendar(), [], new Set(), '2026-10-12'), null, 'ohne Ausbildung keine Karte');
  // Ein neuer Einsatz löst den alten Ort ab.
  const two = cal([...c.events, ev('f', 'einsatz', '2027-02-01', '2027-04-30', { place: 'Werk Süd' })]);
  assert.equal(workDay(two, phases(two), new Set(schoolDays(two)), '2027-02-03')?.place, 'Werk Süd');
});

test('Urlaub: ersetzt die Arbeit, nicht die Schule, und meldet sich zum Wechsel', () => {
  // Urlaub von Montag bis Sonntag, zwei Einträge hintereinander zählen als einer.
  const c = cal([ev('e', 'einsatz', '2026-10-01', '2026-12-31', { place: 'Werk Nord' }), ev('a', 'schule', '2026-11-16', '2026-11-20'), ev('u2', 'urlaub', '2026-10-15', '2026-10-18'), ev('u1', 'urlaub', '2026-10-12', '2026-10-14')]);
  assert.deepEqual(vacations(c), [{ from: '2026-10-12', to: '2026-10-18' }]);
  const l = phases(c), set = new Set(schoolDays(c));
  assert.deepEqual(l.slice(0, 4), [{ kind: 'arbeit', from: '2026-10-01', to: '2026-10-09' }, { kind: 'urlaub', from: '2026-10-12', to: '2026-10-18' }, { kind: 'arbeit', from: '2026-10-19', to: '2026-11-13' }, { kind: 'schule', from: '2026-11-16', to: '2026-11-20' }]);
  assert.deepEqual(notices(l).slice(0, 3).map((n) => [n.date, n.title]), [['2026-09-30', 'Ab morgen hast du Arbeit'], ['2026-10-09', 'Letzter Arbeitstag vor deinem Urlaub'], ['2026-10-18', 'Ab morgen hast du wieder Arbeit']]);
  assert.equal(workDay(c, l, set, '2026-10-13')?.sub, 'Noch bis Sonntag, 18. Oktober. Ab Montag, 19. Oktober wieder Arbeit.');
  assert.equal(workDay(c, l, set, '2026-10-18')?.sub, 'Heute ist dein letzter Urlaubstag. Morgen wieder Arbeit.');
  assert.equal(dayKind(c, l, set, '2026-10-17')?.kind, 'urlaub', 'auch am Wochenende');
  // Reicht der Urlaub in die Schulzeit hinein, bleibt es dort bei der Schule. Davor endet er am Sonntag.
  const into = cal([...c.events, ev('u3', 'urlaub', '2026-11-11', '2026-11-17')]), m = phases(into);
  assert.deepEqual(m.slice(3, 5), [{ kind: 'urlaub', from: '2026-11-11', to: '2026-11-15' }, { kind: 'schule', from: '2026-11-16', to: '2026-11-20' }]);
  assert.equal(dayKind(into, m, new Set(schoolDays(into)), '2026-11-17')?.kind, 'schule');
  assert.ok(notices(m).some((n) => n.date === '2026-11-15' && n.title === 'Ab morgen hast du Berufsschule'));
  // Nur ein Wochenende trennt die Arbeit nicht, und ohne Ausbildung ist Urlaub keine Phase.
  assert.equal(phases(cal([...c.events, ev('w', 'urlaub', '2026-10-24', '2026-10-25')])).filter((p) => p.kind === 'urlaub').length, 1);
  assert.deepEqual(phases(cal([ev('u', 'urlaub', '2026-10-12', '2026-10-16')])), []);
  // Der Urlaub selbst braucht keine Erinnerung, und er übersteht Sicherung und Einlesen.
  assert.ok(!reminders(c, '2026-10-01', NOON, 'abend').some((r) => r.title === 'u1'));
  assert.equal(cleanCalendar(JSON.parse(JSON.stringify(c))).events.filter((e) => e.art === 'urlaub').length, 2);
});

test('Nur ein Praxiseinsatz ohne Schule gilt genau so lange, wie er eingetragen ist', () => {
  const c = cal([ev('e', 'einsatz', '2026-10-01', '2026-10-31', { place: 'Werk Nord' })]);
  assert.deepEqual(phases(c), [{ kind: 'arbeit', from: '2026-10-01', to: '2026-10-30' }]);
  assert.equal(workDay(c, phases(c), new Set(), '2026-11-03'), null);
});

test('Nachrichten nur zum Wechsel: am Abend vor dem ersten und am Morgen des letzten Tages', () => {
  const far = notices(phases(cal([ev('e', 'einsatz', '2026-10-01', '2026-12-31'), ev('a', 'schule', '2026-10-26', '2026-10-30')])));
  assert.deepEqual(far.map((n) => [n.date, n.at, n.title]), [
    ['2026-09-30', 1080, 'Ab morgen hast du Arbeit'],
    ['2026-10-23', 420, 'Letzter Arbeitstag, ab morgen hast du keine Arbeit mehr'],
    ['2026-10-25', 1080, 'Ab morgen hast du Berufsschule'],
    ['2026-10-30', 420, 'Letzter Berufsschultag'],
    ['2026-11-01', 1080, 'Ab morgen hast du wieder Arbeit'],
  ]);
  // Ohne Wochenende dazwischen reicht eine Nachricht am Tag.
  const near = notices(phases(cal([ev('e', 'einsatz', '2026-10-01', '2026-12-31'), ev('a', 'schule', '2026-10-21', '2026-10-28')])));
  assert.deepEqual(near.slice(1).map((n) => [n.date, n.title]), [['2026-10-20', 'Letzter Arbeitstag, ab morgen hast du Berufsschule'], ['2026-10-28', 'Letzter Berufsschultag, ab morgen hast du wieder Arbeit']]);
  assert.equal(new Set(far.map((n) => n.id)).size, far.length);
});

test('Plan einlesen: prüfen, übernehmen, neuer Stand ersetzt den alten', () => {
  const file = (events: CalEvent[]) => JSON.parse(JSON.stringify({ app: 'planer-b', plan: 'ausbildung', stand: '2026-10-01', land: 'HE', name: 'Lena', events }));
  assert.ok(isPlanFile(file([])) && !isPlanFile({ app: 'planer-b' }) && !isPlanFile(null));
  assert.throws(() => parsePlanFile(file([])), /keine Termine/);
  assert.throws(() => parsePlanFile({ app: 'planer-b' }), /kein Ausbildungsplan/);
  const one = parsePlanFile(file([ev('plan-1', 'seminar', '2026-11-10'), ev('fremd', 'seminar', '2026-11-11'), ev('plan-2', undefined, '2026-11-12')]));
  assert.deepEqual(one.events.map((e) => e.id), ['plan-1'], 'nur Einträge des Plans');
  const own = cal([ev('arzt', undefined, '2026-11-09'), ev('eigen', 'sonst', '2026-11-09')]);
  const a = applyPlan(own, one), b = applyPlan(a, parsePlanFile(file([ev('plan-9', 'schule', '2026-11-16')])));
  assert.deepEqual(a.events.map((e) => e.id), ['arzt', 'eigen', 'plan-1']);
  assert.deepEqual(b.events.map((e) => e.id), ['arzt', 'eigen', 'plan-9']);
  assert.equal(b.land, 'HE');
  assert.equal(applyPlan({ ...own, land: 'BY' }, one).land, 'BY', 'eigene Wahl bleibt');
  assert.deepEqual(cleanCalendar(JSON.parse(JSON.stringify(b))).events, b.events);
});

test('Erinnerungen: jeder Termin genau einmal, Schultage gar nicht', () => {
  const c = cal([
    ev('e', 'einsatz', '2026-10-01', '2026-12-31'), ev('a', 'schule', '2026-10-26', '2026-10-30'), ev('b', 'schule', '2026-11-02', '2026-11-06'),
    ev('seminar', 'seminar', '2026-11-10', '2026-11-11'), ev('arzt', undefined, '2026-10-20', '2026-10-20', { from: 600, to: 630, note: 'privat' }), ev('vorbei', undefined, '2026-10-01'),
    ev('kurs', undefined, '2026-09-07', '2026-09-07', { from: 1080, to: 1140, rule: { freq: 'week', every: 1, days: [1], nth: false, until: null } }),
  ]);
  const l = reminders(c, '2026-10-12', NOON, 'abend');
  assert.deepEqual(l.map((i) => i.id).filter((i) => !i.startsWith('wechsel')), ['kurs', 'arzt', 'seminar']);
  assert.equal(l.filter((i) => i.id.startsWith('wechsel')).length, 4);
  assert.equal(new Set(l.map((i) => i.id)).size, l.length);
  const alarm = (when: 'abend' | 'morgen' | 'kurz', id: string) => reminders(c, '2026-10-12', NOON, when).find((i) => i.id === id)!.alarm;
  assert.deepEqual([alarm('abend', 'seminar'), alarm('morgen', 'seminar'), alarm('kurz', 'seminar')], [360, -420, 360]);
  assert.deepEqual([alarm('abend', 'arzt'), alarm('morgen', 'arzt'), alarm('kurz', 'arzt')], [960, 180, 60]);
  assert.equal(l.find((i) => i.id === 'arzt')!.ev.note, '', 'Notizen bleiben in der App');
  // Der Abend vorher ist schon vorbei: dann eine Stunde vorher, notfalls zum Beginn.
  const late = cal([ev('heute', undefined, '2026-10-12', '2026-10-12', { from: 900, to: 960 }), ev('gleich', undefined, '2026-10-12', '2026-10-12', { from: 750, to: 800 })]);
  assert.deepEqual(reminders(late, '2026-10-12', NOON, 'abend').map((i) => [i.id, i.alarm]), [['gleich', 0], ['heute', 60]]);
});

test('Erinnerungen: nur Neues und Geändertes wird noch einmal übergeben', () => {
  let c = cal([ev('arzt', undefined, '2026-10-20', '2026-10-20', { from: 600, to: 630 }), ev('kino', undefined, '2026-10-21')]);
  const all = reminders(c, '2026-10-12', NOON, 'abend');
  assert.equal(pending(all, c).length, 2);
  c = markHanded(c, all, all);
  assert.equal(pending(reminders(c, '2026-10-12', NOON, 'kurz'), c).length, 0, 'ein anderer Zeitpunkt ist keine Änderung');
  c = { ...c, events: [...c.events.map((e) => (e.id === 'arzt' ? { ...e, from: 660, to: 690 } : e)), ev('neu', undefined, '2026-10-22')] };
  const next = reminders(c, '2026-10-12', NOON, 'abend');
  assert.deepEqual(pending(next, c).map((i) => i.id), ['arzt', 'neu']);
  c = markHanded({ ...c, events: c.events.filter((e) => e.id !== 'kino') }, [], next.filter((i) => i.id !== 'kino'));
  assert.deepEqual(Object.keys(c.handed), ['arzt'], 'Gelöschtes wird vergessen');
  assert.deepEqual(cleanCalendar(JSON.parse(JSON.stringify(c))).handed, c.handed);
});

test('Kalenderdatei mit mehreren Terminen: je Termin genau eine Erinnerung', () => {
  const c = cal([ev('a', 'schule', '2026-10-26', '2026-10-30'), ev('seminar', 'seminar', '2026-11-10'), ev('arzt', undefined, '2026-10-20', '2026-10-20', { from: 600, to: 630 })]);
  const items = reminders(c, '2026-10-12', NOON, 'abend'), ics = toIcsAll(toReminders(items), new Date('2026-10-12T10:00:00Z'));
  const count = (s: string) => ics.split(s).length - 1;
  assert.deepEqual([count('BEGIN:VCALENDAR'), count('BEGIN:VEVENT'), count('BEGIN:VALARM'), count('UID:')], [1, items.length, items.length, items.length]);
  assert.equal(new Set(ics.match(/UID:.*/g)).size, items.length);
  assert.ok(ics.includes('SUMMARY:Ab morgen hast du Berufsschule') && !ics.includes('SUMMARY:a\r\n'));
});

test('Zusammenfassung vor dem Eintragen', () => {
  const p = (events: CalEvent[]) => planLines({ stand: '', name: '', land: null, events });
  assert.deepEqual(p([ev('plan-e', 'einsatz', '2026-08-03', '2026-12-18'), ev('plan-1', 'schule', '2026-09-07', '2026-09-11'), ev('plan-2', 'schule', '2026-09-14', '2026-09-18'), ev('plan-3', 'schule', '2026-11-16', '2026-11-20'), ev('plan-4', 'seminar', '2026-10-06'), ev('plan-5', 'pruefung', '2026-12-01'), ev('plan-6', 'pruefung', '2026-12-02')]),
    ['2 Blöcke Berufsschule, dazwischen Arbeit', '1 Seminar', '2 Prüfungstermine']);
  assert.deepEqual(p([ev('plan-7', 'sonst', '2026-12-01')]), ['1 weiterer Termin']);
});

test('Begrüßung passt in jede Breite', () => {
  for (const name of ['', 'Lena', 'Maximiliane', 'Wilhelmina-Mathilda Wxyz', 'Żółć 你好']) for (const w of [280, 350, 500]) {
    const text = `Good Afternoon ${name}`, size = scriptSize(text, w);
    assert.ok(size >= 12 && size <= 40 && (size === 12 || scriptWidth(text) * size <= w), `${name} ${w} ${size}`);
  }
});

test('Ein ganzes Ausbildungsjahr bleibt schnell', () => {
  const list: CalEvent[] = [ev('e', 'einsatz', '2026-07-06', '2029-06-29')];
  for (let i = 0, d = '2026-08-10'; i < 60; i++, d = plusDays(d, 21)) { assert.equal(weekday(d), 1); list.push(ev('s' + i, 'schule', d, plusDays(d, 4)), ev('x' + i, 'seminar', plusDays(d, 8))); }
  const c = cal(list, 'BY'), t0 = performance.now();
  const l = phases(c); schoolDays(c); reminders(c, '2026-08-01', NOON, 'abend');
  assert.equal(l.filter((p) => p.kind === 'schule').length, 60);
  assert.ok(performance.now() - t0 < 400, `${performance.now() - t0} ms`);
});

test('Farben der Tage: Schule, Arbeit, Seminar, Prüfung, Urlaub', () => {
  const c = cal([
    ev('e', 'einsatz', '2027-05-03', '2027-05-28'), ev('s', 'schule', '2027-05-10', '2027-05-21'), ev('sem', 'seminar', '2027-05-05', '2027-05-05', { from: 540, to: 750 }),
    ev('p', 'pruefung', '2027-05-12', '2027-05-12', { from: 540, to: 660 }), ev('u', 'urlaub', '2027-05-24', '2027-05-25'),
  ]);
  const days = Array.from({ length: 28 }, (_, i) => `2027-05-${String(i + 1).padStart(2, '0')}`), looks = dayLooks(c, days);
  const of = (id: string) => days.filter((d) => looks[d] === id).map((d) => +d.slice(8));
  // Christi Himmelfahrt (6.), Pfingstmontag (17.) und Fronleichnam (27.) sind in Hessen frei.
  assert.deepEqual(of('arbeit'), [3, 4, 7, 26, 28]);
  assert.deepEqual(of('seminar'), [5], 'auch ein halber Tag');
  assert.deepEqual(of('pruefung'), [12]);
  assert.deepEqual(of('urlaub'), [24, 25]);
  assert.deepEqual(of('schule'), [10, 11, 13, 14, 18, 19, 20, 21]);
  assert.deepEqual([looks['2027-05-08'], looks['2027-05-16'], looks['2027-05-27']], [undefined, undefined, undefined]);
  assert.deepEqual(dayLooks(emptyCalendar(), days), {});
  assert.deepEqual(dayLooks(c, []), {});
});
