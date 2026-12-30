// Welche Mitteilungen wann kommen: Termine am Abend vorher und kurz davor, Wechsel zwischen Schule und Arbeit, Seminare und Prüfungen,
// Aufgaben und Rechnungen. Ohne React Native.
import { clock, dayNum, occurrences, plusDays, type CalData, type CalEvent, type Occ } from './calendar';
import { longDay, plural } from './logic';
import { DUE } from './reminders';
import type { Run } from './timer';
import { notices, phases } from './training';

/** at: wann (Millisekunden). ttl: wie viele Sekunden danach sie noch etwas nützt. about: worum es geht. Dazu kommt nie eine zweite. */
export type Message = { at: number; tag: string; title: string; body: string; ttl: number; about: string[] };

const EVENING = 18 * 60, EARLY = 7 * 60, H = 3600;
/** So weit im Voraus liegen die Mitteilungen beim Dienst. Jedes Öffnen der App schiebt das weiter. */
const DAYS = 120, MOST = 250;
const moment = (day: string, min: number) => new Date(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10), Math.floor(min / 60), min % 60).getTime();
const at = (e: CalEvent) => (e.from == null ? '' : ` um ${clock(e.from)} Uhr`);
const line = (e: CalEvent) => (e.from == null ? e.title : `${clock(e.from)} Uhr ${e.title}`);
const lines = (l: CalEvent[]) => l.slice(0, 5).map(line).join('\n') + (l.length > 6 ? `\nund ${l.length - 5} weitere` : l.length === 6 ? `\n${line(l[5])}` : '');
const daily = (e: CalEvent) => e.rule?.freq === 'day' && e.rule.every === 1;

/** due: Aufgaben und Rechnungen aus dues(). */
export function messages(cal: CalData, due: CalEvent[], now: Date): Message[] {
  const r = cal.remind, t = now.getTime() + 5000, today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-'), last = plusDays(today, DAYS);
  const out: Message[] = [], put = (m: Message) => { if (m.at > t) out.push(m); };
  const id = (o: Occ) => `${o.ev.id}@${o.start}@${o.ev.from ?? ''}`;
  const byDay = (l: Occ[]) => { const m = new Map<string, Occ[]>(); for (const o of l) m.set(o.start, [...(m.get(o.start) ?? []), o]); return m; };

  // Schultage, Einsätze und Urlaub zählen nicht einzeln, dafür gibt es die Wechsel.
  const all = occurrences(cal.events.filter((e) => !e.kind && e.art !== 'schule' && e.art !== 'einsatz' && e.art !== 'urlaub'), today, plusDays(last, 15)).filter((o) => o.start >= today);
  const soon = all.filter((o) => o.start <= last && (r.work || !o.ev.art));
  if (r.eve) for (const [day, list] of byDay(soon.filter((o) => !daily(o.ev)))) {
    const eve = moment(plusDays(day, -1), EVENING), about = list.map((o) => `t:${id(o)}`), [one] = list;
    if (eve > t) { put(list.length === 1
      ? { at: eve, tag: `abend-${day}`, title: `Morgen: ${one.ev.title}${at(one.ev)}`, body: one.ev.place, ttl: 10 * H, about }
      : { at: eve, tag: `abend-${day}`, title: `Morgen hast du ${list.length} Termine`, body: lines(list.map((o) => o.ev)), ttl: 10 * H, about });
    } else for (const o of list) {
      // Erst nach dem Abend eingetragen: dann am Morgen, sonst sagte es niemand. Mit Uhrzeit reicht die Mitteilung kurz davor.
      if (o.ev.from == null) put({ at: moment(day, EARLY), tag: `heute-${id(o)}`, title: `Heute: ${o.ev.title}`, body: o.ev.place, ttl: 10 * H, about: [`t:${id(o)}`] });
    }
  }
  for (const o of soon) {
    const { from, title, place } = o.ev;
    if (from == null) continue;
    const start = moment(o.start, from), hour = start - H * 1000, about = [`k:${id(o)}`];
    // Ohne „1 Stunde vorher“ nur für das, was erst nach dem Abend dazukam.
    if (!r.hour && (moment(plusDays(o.start, -1), EVENING) > t || !r.eve || daily(o.ev))) continue;
    const m = { tag: `kurz-${id(o)}`, title: `${title} um ${clock(from)} Uhr`, about: r.hour ? about : [...about, `t:${id(o)}`] };
    if (hour > t) put({ ...m, at: hour, body: ['In einer Stunde', place].filter(Boolean).join(', '), ttl: H + 900 });
    // Weniger als eine Stunde vorher eingetragen.
    else put({ ...m, at: start - 600_000 > t ? start - 600_000 : start, body: [start - 600_000 > t ? 'In 10 Minuten' : 'Jetzt', place].filter(Boolean).join(', '), ttl: 900 });
  }
  if (r.work) {
    const list = phases(cal), NAME = { schule: 'Berufsschule', arbeit: 'Arbeit', urlaub: 'Urlaub' };
    for (const n of notices(list)) {
      if (n.date > last) continue;
      const next = list.find((p) => p.from === plusDays(n.date, 1));
      put({ at: moment(n.date, n.at), tag: n.id, title: n.title, body: next?.to ? `${NAME[next.kind]} bis ${longDay(next.to)}` : '', ttl: 12 * H, about: [`w:${n.id}`] });
    }
    for (const o of all) {
      if (o.ev.art !== 'seminar' && o.ev.art !== 'pruefung') continue;
      const what = [longDay(o.start) + (o.ev.from == null ? '' : `, ${clock(o.ev.from)} Uhr`), o.ev.place].filter(Boolean).join(', ');
      for (const [n, text] of [[14, 'In zwei Wochen'], [7, 'In einer Woche']] as const) {
        if (n === 14 && o.ev.art === 'seminar') continue;
        put({ at: moment(plusDays(o.start, -n), EVENING), tag: `vor${n}-${id(o)}`, title: `${text}: ${o.ev.title}`, body: what, ttl: 24 * H, about: [`v${n}:${id(o)}`] });
      }
    }
  }
  const dues = occurrences(due, today, last).filter((o) => o.start >= today);
  for (const o of dues) if (o.ev.kind === 'task' && o.ev.from != null) put({ at: moment(o.start, o.ev.from), tag: `aufgabe-${id(o)}`, title: `To-Do: ${o.ev.title}`, body: `Heute um ${clock(o.ev.from)} Uhr`, ttl: 4 * H, about: [`a:${id(o)}`] });
  for (const [day, list] of byDay(dues.filter((o) => o.ev.kind === 'task' && o.ev.from == null && !daily(o.ev)))) {
    put({ at: moment(day, DUE), tag: `aufgaben-${day}`, title: list.length === 1 ? `Heute zu erledigen: ${list[0].ev.title}` : `Heute sind ${list.length} To-Dos dran`, body: list.length === 1 ? '' : lines(list.map((o) => o.ev)), ttl: 10 * H, about: list.map((o) => `a:${id(o)}`) });
  }
  for (const [day, list] of byDay(dues.filter((o) => o.ev.kind === 'bill' || o.ev.kind === 'debt'))) {
    put({ at: moment(day, DUE), tag: `rechnung-${day}`, title: list.length === 1 ? `${list[0].ev.kind === 'debt' ? 'Rate' : 'Rechnung'} fällig: ${list[0].ev.title}` : `Heute sind ${list.length} Zahlungen fällig`, body: list.length === 1 ? '' : lines(list.map((o) => o.ev)), ttl: 10 * H, about: list.map((o) => `r:${id(o)}`) });
  }
  return out.sort((a, b) => a.at - b.at || (a.tag < b.tag ? -1 : 1)).slice(0, MOST);
}
const oclock = (ms: number) => { const d = new Date(ms); return `${clock(d.getHours() * 60 + d.getMinutes())} Uhr`; };
/** Kurze Timer melden sich nur am Ende. */
export const early = (r: Run, now = Date.now()) => r.len >= 900 && r.end != null && r.end - now > 300_000;
/** Der laufende Timer: 5 Minuten vorher und am Ende. Die Plätze sind fest, ein neuer Stand ersetzt so den alten. Alle teilen sich ein tag, es steht also immer nur die neueste da. */
export function timerMessages(r: Run | null, now = Date.now()): (Message | null)[] {
  if (r?.end == null || r.end <= now) return [null, null];
  const m = { tag: 'timer', about: [] }, until = `bis ${oclock(r.end)}`;
  return [
    early(r, now) ? { ...m, at: r.end - 300_000, title: 'Noch 5 Minuten', body: r.what ? `${r.what}, ${until}` : `Deine Zeit läuft ${until}`, ttl: 240 } : null,
    { ...m, at: r.end, title: r.what ? `Die Zeit ist um: ${r.what}` : 'Deine Zeit ist um', body: `${plural(Math.round(r.len / 60), 'Minute', 'Minuten')} geschafft.`, ttl: 1800 },
  ];
}
/** Steht auf dem Sperrbildschirm, solange der Timer läuft. */
export const timerNote = (r: Run) => ({ tag: 'timer', title: `Timer läuft bis ${oclock(r.end!)}`, body: r.what });
/** Der Zettel auf dem Sperrbildschirm: was heute noch ansteht. events: ohne die, die schon vorbei sind. */
export function dayNote(today: string, events: CalEvent[], tasks: string[], bills: string[]): { tag: string; title: string; body: string } | null {
  const l = [...events.map(line), ...tasks, ...bills.map((b) => `${b} bezahlen`)];
  return l.length ? { tag: DAY_NOTE, title: `Noch offen, ${longDay(today)}`, body: l.slice(0, l.length > 6 ? 5 : 6).join('\n') + (l.length > 6 ? `\nund ${l.length - 5} weitere` : '') } : null;
}
export const DAY_NOTE = 'heute';
/** „Heute, 18:00 Uhr“ für die Vorschau. */
export function whenText(ms: number, today: string): string {
  const d = new Date(ms), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, n = dayNum(day) - dayNum(today);
  return `${n === 0 ? 'Heute' : n === 1 ? 'Morgen' : longDay(day)}, ${clock(d.getHours() * 60 + d.getMinutes())} Uhr`;
}
