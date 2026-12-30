// Kalenderdatei (iCalendar, RFC 5545) für Termine mit Erinnerung. Ohne React Native.
// Uhrzeiten stehen ohne Zeitzone darin: 10 Uhr bleibt 10 Uhr, so wie in dieser App.
import { clock, labelOf, nthOf, plusDays, weekday, type CalEvent, type Rule } from './calendar';

/** Minuten vor dem Beginn, null = keine. Bei ganztägigen Terminen zählt Mitternacht, negativ heißt danach. */
export type Alarm = number | null;
export const ALARMS: { timed: { id: Alarm; label: string }[]; allDay: { id: Alarm; label: string }[] } = {
  timed: [
    { id: 0, label: 'Zum Beginn' }, { id: 15, label: '15 Minuten vorher' }, { id: 60, label: '1 Stunde vorher' }, { id: 1440, label: '1 Tag vorher' }, { id: null, label: 'Keine' },
  ],
  allDay: [
    { id: -540, label: 'Am Tag um 9 Uhr' }, { id: 360, label: 'Am Vortag um 18 Uhr' }, { id: 7 * 1440 - 540, label: '1 Woche vorher' }, { id: null, label: 'Keine' },
  ],
};
export const defaultAlarm = (ev: CalEvent): Alarm => (ev.from == null ? 360 : 60);

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const date = (d: string) => d.replace(/-/g, '');
const stamp = (d: string, min: number) => `${date(d)}T${clock(min).replace(':', '')}00`;
const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '');

const bytes = (c: string) => { const p = c.codePointAt(0)!; return p < 0x80 ? 1 : p < 0x800 ? 2 : p < 0x10000 ? 3 : 4; };
/** Zeilen dürfen höchstens 75 Byte lang sein. Umbrochen wird nie mitten in einem Zeichen. */
export function fold(line: string): string {
  let out = '', n = 0;
  for (const c of line) {
    const b = bytes(c);
    if (n + b > 75) { out += '\r\n '; n = 1; }
    out += c;
    n += b;
  }
  return out;
}

export function rrule(r: Rule, start: string, allDay: boolean): string {
  const day = +start.slice(8, 10);
  const parts = [`FREQ=${{ day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY', year: 'YEARLY' }[r.freq]}`];
  if (r.every > 1) parts.push(`INTERVAL=${r.every}`);
  if (r.until) parts.push(`UNTIL=${allDay ? date(r.until) : `${date(r.until)}T235959`}`);
  if (r.freq === 'week') parts.push(`BYDAY=${r.days.map((d) => DAYS[d]).join(',')}`, 'WKST=MO');
  else if (r.freq === 'month' && r.nth) parts.push(`BYDAY=${nthOf(start) > 4 ? -1 : nthOf(start)}${DAYS[weekday(start)]}`);
  else if (r.freq === 'month' && day === 31) parts.push('BYMONTHDAY=-1');
  // 29. und 30.: in kürzeren Monaten der letzte Tag, wie im Kalender der App.
  else if (r.freq === 'month' && day > 28) parts.push(`BYMONTHDAY=${day === 30 ? '28,29,30' : '28,29'}`, 'BYSETPOS=-1');
  else if (r.freq === 'year' && start.slice(5) === '02-29') parts.push('BYMONTH=2', 'BYMONTHDAY=-1');
  return parts.join(';');
}

const trigger = (before: number) => (before > 0 ? `-PT${before}M` : `PT${-before}M`);

function vevent({ ev, alarm, base }: Reminder, now: Date): string[] {
  const all = ev.from == null || ev.to == null;
  const from = ev.from ?? 0;
  // Gleicher Anfang und gleiches Ende: Manche iPhones öffnen so eine Datei nicht, deshalb 15 Minuten.
  const zero = !all && ev.start === ev.end && ev.to === from;
  const to = zero ? (from + 15) % 1440 : ev.to ?? 0;
  const end = zero && from + 15 >= 1440 ? plusDays(ev.end, 1) : ev.end;
  const at = (name: string, d: string, min: number) => (all ? `${name};VALUE=DATE:${date(d)}` : `${name}:${stamp(d, min)}`);
  return [
    'BEGIN:VEVENT',
    `UID:${escape(ev.id)}@planer-b`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    at('DTSTART', ev.start, from),
    at('DTEND', all ? plusDays(ev.end, 1) : end, to), // Ganztägig: Das Ende ist der erste freie Tag.
    `SUMMARY:${escape(ev.title)}`,
    ...(ev.place ? [`LOCATION:${escape(ev.place)}`] : []),
    ...(ev.note ? [`DESCRIPTION:${escape(ev.note)}`] : []),
    `CATEGORIES:${escape(labelOf(ev))}`,
    ...(ev.rule ? [`RRULE:${rrule(ev.rule, base ?? ev.start, all)}`, ...ev.skip.map((d) => at('EXDATE', d, from))] : []),
    ...(alarm == null ? [] : ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(ev.title)}`, `TRIGGER:${trigger(alarm)}`, 'END:VALARM']),
    'END:VEVENT',
  ];
}
/** base: der erste Tag der Serie, falls die Datei erst mit einem späteren Vorkommen beginnt. An ihm hängt etwa „am 31.“. */
export type Reminder = { ev: CalEvent; alarm: Alarm; base?: string };
/** Eine Datei mit beliebig vielen Terminen. */
export const toIcsAll = (list: Reminder[], now = new Date()): string =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ausgaben//Kalender//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...list.flatMap((r) => vevent(r, now)), 'END:VCALENDAR']
    .map(fold).join('\r\n') + '\r\n';
export const toIcs = (ev: CalEvent, alarm: Alarm, now = new Date()): string => toIcsAll([{ ev, alarm }], now);

/** „Müllers Geburtstag!“ wird zu „Muellers-Geburtstag.ics“. */
export function icsName(title: string): string {
  const map: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss' };
  const s = title.replace(/[äöüÄÖÜß]/g, (c) => map[c]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
  return `${s || 'Termin'}.ics`;
}

/** Packt die Übergabe in den Teil der Adresse hinter „#“. Den schickt der Browser nie an einen Server. */
export function pack(v: { title: string; when: string; name: string; ics: string; many?: boolean }): string {
  const utf8 = unescape(encodeURIComponent(JSON.stringify(v)));
  return btoa(utf8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
