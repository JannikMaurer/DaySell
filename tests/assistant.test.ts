// Assistent: Aus Sätzen werden Einträge. Alle Beispiele sind frei erfunden. Heute ist Montag, der 28.12.2026, 12:20 Uhr.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toDraft, toTask, understand, type Said } from '../src/assistant';
import { clock, ruleText } from '../src/calendar';

const NOW = 740, TODAY = '2026-12-28';
const brief = (x: Said) => [x.what === 'aufgabe' ? 'aufgabe' : x.what === 'ausbildung' ? x.art : x.cat, x.title, x.start ?? '?', x.end && x.end !== x.start ? x.end : '', x.from == null ? '' : clock(x.from) + (x.to == null ? '' : `-${clock(x.to)}`), x.place, x.rule && x.start ? ruleText(x.rule, x.start) : ''].join('|').replace(/\|+$/, '');
const say = (s: string, ...want: string[]) => assert.deepEqual(understand(s, TODAY, NOW).map(brief), want, s);

test('Art, Tag, Uhrzeit und Ort', () => {
  say('Seminar am 3. Februar', 'seminar|Seminar|2027-02-03');
  say('Klausur Mathe am 3. Februar um 9 Uhr', 'pruefung|Klausur Mathe|2027-02-03||09:00');
  say('Klausur am 12.02. um 8:30 Uhr in Raum 204', 'pruefung|Klausur|2027-02-12||08:30|Raum 204');
  say('Klausur am 12.2. in Raum 2.04', 'pruefung|Klausur|2027-02-12|||Raum 2.04');
  say('Ich habe am dritten Februar eine Klausur in Mathe', 'pruefung|Klausur in Mathe|2027-02-03');
  say('Am zwölften zweiten Klausur', 'pruefung|Klausur|2027-02-12');
  say('Ja zum Beispiel Seminar am 5. Februar', 'seminar|Seminar|2027-02-05');
  say('Kannst du mir eine Klausur in Deutsch am 4.2. eintragen', 'pruefung|Klausur in Deutsch|2027-02-04');
  say('Klausur findet am 3. Februar statt', 'pruefung|Klausur|2027-02-03');
  say('klausur mathe morgen', 'pruefung|Klausur Mathe|2026-12-29');
  say('Zwischenprüfung am 10. März von neun bis elf Uhr in der IHK Musterstadt', 'pruefung|Zwischenprüfung|2027-03-10||09:00-11:00|IHK Musterstadt');
  say('In Musterstadt Seminar Verkauf am 3. Februar', 'seminar|Seminar Verkauf|2027-02-03|||Musterstadt');
  say('Übermorgen 14 Uhr Besprechung in der Zentrale', 'sonst|Besprechung|2026-12-30||14:00|Zentrale');
  say('Prüfung am 15. um 10 Uhr', 'pruefung|Prüfung|2027-01-15||10:00');
});

test('Tage: von bis, und, Wochentage, nächste Woche', () => {
  say('Seminar vom 3. bis 5. Februar in Musterstadt', 'seminar|Seminar|2027-02-03|2027-02-05||Musterstadt');
  say('Seminar am 10., 11. und 12. Februar', 'seminar|Seminar|2027-02-10|2027-02-12');
  say('Trag mir bitte ein Seminar am 3. und 4. Februar von 9 bis 16 Uhr in Musterstadt ein', 'seminar|Seminar|2027-02-03||09:00-16:00|Musterstadt', 'seminar|Seminar|2027-02-04||09:00-16:00|Musterstadt');
  say('Berufsschule vom 28. Februar bis 5. März', 'schule|Berufsschule|2027-02-28|2027-03-05');
  say('Seminar vom 28. bis 2. März', 'seminar|Seminar|2027-02-28|2027-03-02');
  say('Am Montag, dem 11. Januar, um 10 Uhr Zahnarzt', 'gesund|Zahnarzt|2027-01-11||10:00');
  say('Montag bis Mittwoch Seminar', 'seminar|Seminar|2027-01-04|2027-01-06');
  say('Klausur nächste Woche Donnerstag um 8', 'pruefung|Klausur|2027-01-07||08:00');
  say('Klausur am Montag in einer Woche', 'pruefung|Klausur|2027-01-11');
  say('Telefonseminar in 2 Wochen von 14 bis 15:30 Uhr', 'seminar|Telefonseminar|2027-01-11||14:00-15:30');
  say('Ausflug nächstes Wochenende', 'freizeit|Ausflug|2027-01-02|2027-01-03');
});

test('Urlaub: auch wenn er schon läuft', () => {
  say('Urlaub bis 3. Januar', 'urlaub|Urlaub|2026-12-28|2027-01-03');
  say('Urlaub vom 20. Dezember bis 3. Januar', 'urlaub|Urlaub|2026-12-20|2027-01-03');
  say('Urlaub nächste Woche', 'urlaub|Urlaub|2027-01-04|2027-01-10');
});

test('Uhrzeiten, wie man sie sagt', () => {
  say('Zahnarzt morgen um halb drei', 'gesund|Zahnarzt|2026-12-29||14:30');
  say('Zahnarzt nächsten Mittwoch um viertel nach acht', 'gesund|Zahnarzt|2026-12-30||08:15');
  say('Zahnarzt am 7. Januar 9 Uhr 30', 'gesund|Zahnarzt|2027-01-07||09:30');
  say('Arzt am 5.1. um 9.30 Uhr', 'gesund|Arzt|2027-01-05||09:30');
  say('Heute Abend um 8 Kino mit Mia', 'freizeit|Kino mit Mia|2026-12-28||20:00');
  say('Morgen früh Zahnarzt', 'gesund|Zahnarzt|2026-12-29||08:00');
  say('Zahnarzt am 5. Januar um 15 Uhr für eine Stunde', 'gesund|Zahnarzt|2027-01-05||15:00-16:00');
  say('Flug nach Lissabon am 10. April um 6:15 Uhr', 'privat|Flug nach Lissabon|2027-04-10||06:15');
  say('Nachtschicht am Freitag von 22 bis 6 Uhr', 'sonst|Nachtschicht|2027-01-01|2027-01-02|22:00-06:00');
  say('Zahnarzt um 15 Uhr', 'gesund|Zahnarzt|2026-12-28||15:00');
  say('Zahnarzt um 9 Uhr', 'gesund|Zahnarzt|?||09:00');
});

test('Aufgaben und Wiederholungen', () => {
  say('Kindle lesen jeden Tag 30 Minuten', 'aufgabe|Kindle lesen 30 Minuten|2026-12-28||||Jeden Tag');
  say('Jeden Abend um 21 Uhr Kindle lesen', 'aufgabe|Kindle lesen|2026-12-28||21:00||Jeden Tag');
  say('Erinnere mich morgen daran, dass ich den Müll rausbringen muss', 'aufgabe|Müll rausbringen|2026-12-29');
  say('Ich muss bis Freitag das Berichtsheft schreiben', 'aufgabe|Berichtsheft schreiben|2027-01-01');
  say('Für die Klausur lernen am Sonntag', 'aufgabe|Klausur lernen|2027-01-03');
  say('In zwei Stunden Wäsche aufhängen', 'aufgabe|Wäsche aufhängen|2026-12-28||14:20');
  say('Mama anrufen', 'aufgabe|Mama anrufen|?');
  say('Jeden zweiten Dienstag Training von 18 bis 20 Uhr', 'freizeit|Training|2026-12-29||18:00-20:00||Alle 2 Wochen am Di');
  say('Montags und mittwochs um 17 Uhr Fitness bis 30. Juni', 'freizeit|Fitness|2026-12-28||17:00||Jede Woche am Mo, Mi, bis 30. Juni 2027');
  say('Jeden ersten Montag im Monat Teamrunde um 9 Uhr', 'sonst|Teamrunde|2027-01-04||09:00||Jeden Monat am 1. Montag');
  say('Jeden letzten Freitag im Monat Teamessen um 12 Uhr', 'freizeit|Teamessen|2027-01-29||12:00||Jeden Monat am letzten Freitag');
  say('Geburtstag von Mia am 5. März', 'geburtstag|Geburtstag von Mia|2027-03-05||||Jedes Jahr am 5. März');
  assert.equal(understand('Wichtig: Antrag abgeben bis zum 15. Januar', TODAY, NOW)[0].prio, true);
});

test('Was nach dem Komma kommt, wird eine Notiz', () => {
  const [a, b] = understand('Seminar Verkauf am 3. und 5. Februar von 9 bis 16 Uhr in der Akademie Musterstadt, bitte Laptop und Unterlagen mitnehmen', TODAY, NOW);
  assert.deepEqual([a.what, a.title, a.place, a.note, b.start, b.note], ['ausbildung', 'Seminar Verkauf', 'Akademie Musterstadt', 'Laptop und Unterlagen mitnehmen', '2027-02-05', 'Laptop und Unterlagen mitnehmen']);
  assert.equal(toDraft(a, a.start!).note, 'Laptop und Unterlagen mitnehmen');
  assert.equal(understand('Konzert am 3. Februar um 20 Uhr im Stadion, Karten kosten 50 Euro', TODAY, NOW)[0].note, 'Karten kosten 50 Euro');
  say('Milch, Brot und Eier kaufen', 'aufgabe|Milch, Brot und Eier kaufen|?');
});

test('Mehreres auf einmal', () => {
  say('Seminar am 3. Februar und Klausur am 10. Februar um 9 Uhr', 'seminar|Seminar|2027-02-03', 'pruefung|Klausur|2027-02-10||09:00');
  say('Seminar am 3. Februar Klausur am 10. Februar', 'seminar|Seminar|2027-02-03', 'pruefung|Klausur|2027-02-10');
  say('Klausur in Mathe am 3. Februar, Deutsch am 5. Februar und Englisch am 9. Februar', 'pruefung|Klausur in Mathe|2027-02-03', 'pruefung|Klausur Deutsch|2027-02-05', 'pruefung|Klausur Englisch|2027-02-09');
  say('Am 5. Februar ist Klausur in Wirtschaft und am 8. Februar ist Klausur in Politik', 'pruefung|Klausur in Wirtschaft|2027-02-05', 'pruefung|Klausur in Politik|2027-02-08');
  say('Am Montag Zahnarzt um 10 und Kino um 20 Uhr', 'gesund|Zahnarzt|2027-01-04||10:00', 'freizeit|Kino|2027-01-04||20:00');
  say('Seminar Verkauf am 9. und 10. Februar in Musterstadt und Klausur Recht am 15. Februar um 8 Uhr', 'seminar|Seminar Verkauf|2027-02-09|2027-02-10||Musterstadt', 'pruefung|Klausur Recht|2027-02-15||08:00');
  say('Klausur Deutsch 5. Februar\nYoga', 'pruefung|Klausur Deutsch|2027-02-05', 'freizeit|Yoga|?');
  say('Klausur in Mathe und Deutsch am 5. Februar', 'pruefung|Klausur in Mathe und Deutsch|2027-02-05');
});

test('Reden wie im Alltag: Füllwörter, Verbessern, ohne Komma', () => {
  const heft = 'sonst|Berichtsheft|2027-01-09', kl = 'pruefung|Klausur|2027-02-05';
  for (const s of ['Berichtsheft äh nächste Woche ähm Samstag', 'Berichtsheft, und zwar nächste Woche Samstag', 'Berichtsheft nächste Woche und zwar am Samstag', 'Berichtsheft am Samstag, also nächste Woche', 'Berichtsheft nächste Woche Freitag, nein, Samstag',
    'Berichtsheft nicht diese, sondern nächste Woche Samstag', 'Setz Berichtsheft auf nächste Woche Samstag', 'Schreib mir für nächste Woche Samstag Berichtsheft rein']) say(s, heft);
  for (const s of ['Hm, Klausur am 5.2.', 'Klausur am 6.2., nein, am 5.2.', 'Klausur am 5.2. statt am 3.2.', 'Pack Klausur am 5.2. in den Kalender', 'Die Klausur ist am 5.2., trag das bitte ein', 'Hey, kannst du Klausur am 5.2. eintragen, danke', 'Klausur wird am 5.2. geschrieben', 'Eintragen: Klausur am 5.2.', 'Ich hab da am 5.2. ne Klausur']) say(s, kl);
  for (const s of ['Klausur am 5.2. Berichtsheft nächste Woche Samstag', 'Am 5.2. Klausur nächste Woche Samstag Berichtsheft', 'Trag Klausur am 5.2. ein. Trag Berichtsheft nächste Woche Samstag ein.', 'Trag Klausur am 5.2. ein und Berichtsheft nächste Woche Samstag ein', 'Klausur am 5.2. trag Berichtsheft nächste Woche Samstag ein']) say(s, kl, heft);
  say('Klausur am 5.2. um 9 Uhr in Raum 12 Berichtsheft nächste Woche Samstag um 10', 'pruefung|Klausur|2027-02-05||09:00|Raum 12', 'sonst|Berichtsheft|2027-01-09||10:00');
  say('Am 5.2. schreiben wir Mathe', 'pruefung|Klausur Mathe|2027-02-05');
  say('Am Samstag lernen für die Klausur am 5.2.', 'aufgabe|Lernen für die Klausur|2027-01-02');
  say('Berichtsheft nächste Woche Samstag als Aufgabe', 'aufgabe|Berichtsheft|2027-01-09');
  say('Berichtsheft nächste Woche Samstag als To-Do', 'aufgabe|Berichtsheft|2027-01-09'); say('To-Do: Berichtsheft nächste Woche Samstag', 'aufgabe|Berichtsheft|2027-01-09'); say('Todo Berichtsheft nächste Woche Samstag', 'aufgabe|Berichtsheft|2027-01-09');
  say('Lade Mia am Samstag ein', 'privat|Lade Mia ein|2027-01-02');
});

/** Nur die Tage: „2027-01-09“ oder „2027-02-05..2027-02-07“. */
const days = (s: string, today = TODAY) => understand(s, today, NOW).map((x) => (x.start ?? '?') + (x.end && x.end !== x.start ? `..${x.end}` : '')).join(' ');
const each = (want: string, list: string[], today = TODAY) => { for (const s of list) assert.equal(days(s, today), want, `${s} (heute ${today})`); };

test('Wochentag und Woche in jeder Reihenfolge', () => {
  each('2027-01-09', ['Berichtsheft nächste Woche Samstag', 'Berichtsheft nächste Woche, Samstag', 'berichtsheft nächste woche samstag.', 'Berichtsheft nächste Woche am Samstag', 'Berichtsheft in der nächsten Woche am Samstag',
    'Berichtsheft Samstag nächste Woche', 'Berichtsheft am Samstag nächster Woche', 'Berichtsheft am Samstag in der nächsten Woche', 'Berichtsheft kommende Woche Samstag', 'Berichtsheft nächste Woche Sa', 'Berichtsheft für nächste Woche Samstag',
    'Nächste Woche Samstag Berichtsheft', 'Nächste Woche, Samstag, Berichtsheft.', 'Nächste Woche ist am Samstag Berichtsheft dran', 'Nächste Woche um 10 Uhr am Samstag Berichtsheft', 'Kannst du bitte Berichtsheft für nächste Woche Samstag eintragen?',
    'Berichtsheft nächste Woche Samstag, den 9. Januar', 'Berichtsheft Sa. 9.1.', 'Berichtsheft in einer Woche am Samstag', 'Berichtsheft KW 1 Samstag', 'Berichtsheft Samstag in KW 1', 'Ich muss nächste Woche Samstag mein Berichtsheft abgeben']);
  each('2027-01-02', ['Berichtsheft Samstag', 'Berichtsheft am Sa', 'Berichtsheft diese Woche Samstag', 'Berichtsheft am Samstag dieser Woche', 'Berichtsheft diesen Samstag', 'Berichtsheft nächsten Samstag', 'Berichtsheft bis Samstag']);
  each('2027-01-16', ['Berichtsheft übernächste Woche Samstag', 'Berichtsheft in zwei Wochen am Samstag', 'Berichtsheft in zwei Wochen, Samstag', 'Berichtsheft Samstag in 14 Tagen', 'Berichtsheft Samstag in zwei Wochen']);
  say('Nächste Woche Samstag um 10 Berichtsheft', 'sonst|Berichtsheft|2027-01-09||10:00');
  say('Das Berichtsheft muss bis nächste Woche Samstag abgegeben werden', 'aufgabe|Berichtsheft abgeben|2027-01-09');
  say('Berichtsheft muss nächste Woche Samstag fertig sein', 'aufgabe|Berichtsheft fertig machen|2027-01-09');
  // Sonntags fängt „nächste Woche“ morgen an, und „diese Woche Samstag“ meint nicht gestern.
  each('2027-01-09', ['Berichtsheft nächste Woche Samstag', 'Berichtsheft diese Woche Samstag', 'Berichtsheft am Samstag'], '2027-01-03');
  // Der andere Satzteil behält seinen Tag.
  each('2027-01-02', ['Am Samstag lernen für die Klausur nächste Woche']);
});

test('Wochentag und Woche an jedem Tag des Jahres', () => {
  const names = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'], iso = (n: number) => new Date(n).toISOString().slice(0, 10), D = 864e5;
  for (let n = Date.UTC(2026, 11, 20); n < Date.UTC(2028, 2, 10); n += D) {
    const today = iso(n), wd = (new Date(n).getUTCDay() + 6) % 7, mon = n - wd * D, i = Math.round(n / D) % 7;
    const next = n + (((i - wd + 6) % 7) + 1) * D;
    each(iso(mon + (7 + i) * D), [`Klausur nächste Woche ${names[i]}`, `${names[i]} nächste Woche Klausur`], today);
    each(iso(mon + (14 + i) * D), [`Klausur übernächste Woche, ${names[i]}`, `Klausur in zwei Wochen am ${names[i]}`], today);
    each(iso(next), [`Klausur am ${names[i]}`, `Klausur nächsten ${names[i]}`], today);
    each(iso(next + 7 * D), [`Klausur ${names[i]} in einer Woche`], today);
  }
});

test('Datum in jeder Schreibweise', () => {
  each('2027-02-05', ['Klausur am 5.2.', 'Klausur am 5.2', 'Klausur 5.2', 'Klausur am 5. 2.', 'Klausur am 05.02.', 'Klausur am 5.2.27', 'Klausur am 5.2.2027', 'Klausur am 5 2', 'Klausur am 5 2.', 'Klausur am 5/2', 'Klausur Mathe 5/2', 'Klausur am 05/02/2027',
    'Klausur am 5-2', 'Klausur am 5ten 2ten', 'Klausur am fünften zweiten', 'Klausur am 5. Zweiten', 'Klausur am 5. Februar', 'Klausur am 5 Februar', 'Klausur am 5. Feb.', 'Klausur am 5. im Februar', 'Klausur im Februar am 5.', 'Klausur am Freitag, 5.2.', 'Klausur Freitag 5.2.',
    'Klausur Fr. 5.2.', 'Am 5.2. Klausur', 'Trag Klausur am 5.2. ein', 'Klausur 2027-02-05', 'Klausur am 5.2. nächstes Jahr', 'Klausur nächstes Jahr am 5.2.', 'Klausur eine Woche nach dem 29.1.', 'Klausur zwei Tage vor dem 7.2.']);
  each('2027-01-05', ['Klausur am 5.', 'Klausur am fünften', 'Klausur am 5. nächsten Monat', 'Klausur am fünften des nächsten Monats', 'Klausur nächsten Monat am 5.']);
  each('2027-02-05..2027-02-07', ['Seminar 5.-7.2.', 'Seminar 5.2.-7.2.', 'Seminar 5.–7. Februar', 'Seminar vom 5 2 bis 7 2', 'Seminar vom 5.2. bis zum 7.2.', 'Seminar vom 5.2 bis 7.2']);
  say('Klausur am 5 2 um 9', 'pruefung|Klausur|2027-02-05||09:00');
  say('Klausur am 5 12 Uhr', 'pruefung|Klausur|2027-01-05||12:00');
  say('Schule morgen ab 8.10', 'schule|Schule|2026-12-29||08:10');
  each('2027-10-05', ['Urlaub ab 5.10']);
  each('2027-01-06', ['Klausur morgen in einer Woche', 'Klausur Mitte nächster Woche'], '2026-12-29');
  each('2027-02-01', ['Klausur am ersten Montag im Februar']);
  each('2027-01-29', ['Klausur am letzten Freitag im Januar', 'Klausur letzten Freitag im nächsten Monat']);
  // Zahlen, die kein Tag sind.
  each('?', ['Kapitel 5.2 lernen', 'Mathe Aufgabe 5.2 machen', '1/2 Liter Milch kaufen', 'Pizza für 5 2 mal holen', 'Klausur am 32.1.']);
  say('24/7 Fitness am Samstag', 'freizeit|24/7 Fitness|2027-01-02');
});

test('Feste, Wochenenden und mehrere Tage in einer Woche', () => {
  each('2027-03-29', ['Kino Ostermontag', 'Am Ostermontag Kino']);
  each('2027-05-06', ['Ausflug an Christi Himmelfahrt']);
  say('Kino an Silvester', 'freizeit|Kino|2026-12-31');
  each('2027-01-07', ['Klausur eine Woche nach Silvester'], '2027-01-02');
  each('2027-01-09..2027-01-10', ['Ausflug nächstes Wochenende'], '2027-01-01');
  each('2027-01-09..2027-01-10', ['Ausflug nächstes Wochenende', 'Ausflug am Wochenende'], '2027-01-03');
  each('2027-01-04 2027-01-06 2027-01-08', ['Nächste Woche Montag Zahnarzt, Mittwoch Klausur und Freitag Kino', 'Nächste Woche:\nMontag Zahnarzt\nMittwoch Klausur\nFreitag Kino']);
  each('2027-01-04..2027-01-08', ['Nächste Woche von Montag bis Freitag Berufsschule', 'Berufsschule nächste Woche']);
  each('2027-01-08..2027-01-12', ['Seminar nächste Woche Freitag bis Dienstag', 'Seminar von nächste Woche Freitag bis übernächste Woche Dienstag']);
  each('2027-02-05 2027-02-12', ['Im Februar Klausur am 5. und Seminar am 12.']);
});

test('Nur Woche oder Monat genannt: Der Rest wird gefragt', () => {
  const one = (s: string) => { const x = understand(s, TODAY, NOW)[0]; return [x.title, x.start, x.week, x.month]; };
  assert.deepEqual(one('Klausur nächste Woche'), ['Klausur', null, '2027-01-04', undefined]);
  assert.deepEqual(one('Berichtsheft schreiben nächste Woche'), ['Berichtsheft schreiben', null, '2027-01-04', undefined]);
  assert.deepEqual(one('Klausur KW 5'), ['Klausur', null, '2027-02-01', undefined]);
  assert.deepEqual(one('Klausur Ende nächster Woche'), ['Klausur', '2027-01-08', '2027-01-04', undefined]);
  assert.deepEqual(one('Klausur im Februar um 15 Uhr'), ['Klausur', null, undefined, '2027-02-01']);
  assert.deepEqual(one('Klausur nächste Woche Samstag'), ['Klausur', '2027-01-09', undefined, undefined]);
  assert.deepEqual(one('Urlaub nächste Woche'), ['Urlaub', '2027-01-04', undefined, undefined]);
});

test('Fehlt der Tag oder der Name, wird nichts erraten', () => {
  say('Klausur', 'pruefung|Klausur|?');
  say('Klausur nächste Woche', 'pruefung|Klausur|?');
  say('Am 31. Februar Klausur', 'pruefung|Klausur|?');
  say('Am Montag', 'privat||2027-01-04');
  assert.equal(understand('Hallo', TODAY, NOW)[0].title, '');
  assert.deepEqual(understand('   ', TODAY, NOW), []);
});

test('Eintragen: Dauer, Mitternacht, Bereich', () => {
  const one = (s: string) => understand(s, TODAY, NOW)[0];
  const d = toDraft(one('Klausur am 3. Februar um 9 Uhr'), '2027-02-03');
  assert.deepEqual([d.cat, d.art, d.start, d.end, d.from, d.to], ['arbeit', 'pruefung', '2027-02-03', '2027-02-03', 540, 600]);
  const late = toDraft(one('Party am Freitag um 23:30 Uhr'), '2027-01-01');
  assert.deepEqual([late.art, late.end, late.from, late.to], [undefined, '2027-01-02', 1410, 30]);
  const two = toDraft(one('Seminar vom 3. bis 5. Februar von 9 bis 16 Uhr'), '2027-02-03');
  assert.deepEqual([two.end, two.from, two.to], ['2027-02-05', 540, 960]);
  // Selbst gewählter Tag und ein anderer Bereich.
  assert.deepEqual([toDraft({ ...one('Klausur'), what: 'privat' }, '2027-03-01')].map((x) => [x.start, x.end, x.from, x.art, x.cat])[0], ['2027-03-01', '2027-03-01', null, undefined, 'privat']);
  const t = toTask(one('Berichtsheft schreiben bis Freitag'), '2027-01-01');
  assert.deepEqual([t.title, t.group, t.date, t.at], ['Berichtsheft schreiben', 'Arbeit', '2027-01-01', null]);
  assert.equal(toTask(one('Mama anrufen'), null).date, null);
});
