// Benachrichtigungen: Eine App auf dem Home-Bildschirm darf sich nicht selbst melden. Deshalb übergibt sie Termine
// Aufgaben und Rechnungen mit Erinnerung an den Kalender des iPhones. Hier steht, was noch zu übergeben ist. Ohne React Native.
import { clock, occurrences, plusDays, relDay, ruleText, shortDay, type CalData, type CalEvent, type Occ, type Remind, type Rule } from './calendar';
import { derive } from './derived';
import { emptySettings, type Settings } from './logic';
import { emptyMoney, onDay, type MoneyData } from './money';
import type { Task } from './tasks';
import { notices, phases } from './training';
import type { Reminder } from './ics';

export type When = 'abend' | 'morgen' | 'kurz';
export const WHEN: { id: When; label: string; text: string }[] = [
  { id: 'abend', label: 'Am Abend vorher', text: 'um 18 Uhr' }, { id: 'morgen', label: 'Am selben Tag', text: 'um 7 Uhr' }, { id: 'kurz', label: '1 Stunde vorher', text: 'ohne Uhrzeit am Abend vorher' },
];
export type Item = { id: string; sig: string; title: string; when: string; sort: string; ev: CalEvent; alarm: number; kind: 'termin' | 'aufgabe' | 'rechnung'; base?: string };

const base = { cat: 'arbeit' as const, rule: null, skip: [] as string[], place: '', note: '', cost: 0, env: null };
/** Minuten vor dem Beginn. Ist der gewünschte Zeitpunkt schon vorbei, dann kurz vorher. */
function alarmFor(ev: CalEvent, when: When, start: string, today: string, minute: number): number {
  const from = ev.from ?? 0, evening = from + 360;
  const want = when === 'kurz' ? (ev.from == null ? evening : 60) : when === 'morgen' && (ev.from == null || from >= 420) ? from - 420 : evening;
  if (ev.rule) return want;
  const passed = (before: number) => { const at = from - before; const day = at < 0 ? plusDays(start, -1) : start; return day < today || (day === today && ((at % 1440) + 1440) % 1440 <= minute); };
  if (!passed(want)) return want;
  return ev.from == null ? -420 : passed(60) ? 0 : 60;
}

/** Aufgaben, Rechnungen und Raten mit einem Tag. Schon Erledigtes und schon Bezahltes ist ausgelassen. */
export function dues(d: { tasks: Task[]; settings: Settings; money: MoneyData; remind: Pick<Remind, 'tasks' | 'bills'>; today: string }): CalEvent[] {
  const { remind, today } = d, show = { holidays: false, habits: false, spending: false, tasks: remind.tasks, bills: remind.bills, plans: false };
  return derive({ tasks: d.tasks, plans: [], settings: remind.bills ? d.settings : emptySettings(), money: remind.bills ? d.money : emptyMoney(), show, today }).map((ev) => {
    if (ev.kind === 'task') return ev;
    const id = ev.id.split(':')[1], day = d.settings.fixed.find((r) => r.id === id)?.day ?? d.money.debts.find((x) => x.id === id)?.day ?? 1;
    return { ...ev, skip: [...ev.skip, ...d.money.paid.filter((k) => k.startsWith(`${id}@`)).map((k) => onDay(k.slice(-7), day))] };
  });
}
/** Ohne Uhrzeit meldet sich Fälliges um 9 Uhr. */
export const DUE = 540;
const NAME = { task: '', bill: 'Rechnung fällig: ', debt: 'Rate fällig: ', plan: '' };
const often = (r: Rule, start: string) => ruleText(r.freq === 'month' && r.every % 12 === 0 ? { ...r, freq: 'year', every: r.every / 12 } : r, start);

/** Alle künftigen Termine und Wechsel, jeder genau einmal. Berufsschultage und Urlaub zählen nicht einzeln, dafür gibt es die Wechsel.
 *  due: Fälliges aus dues(). Es meldet sich an seinem Tag, egal was für Termine gewählt ist. */
export function reminders(cal: CalData, today: string, minute: number, when: When, due: CalEvent[] = []): Item[] {
  const out: Item[] = [];
  for (const ev of cal.events) {
    if (ev.kind || ev.art === 'schule' || ev.art === 'einsatz' || ev.art === 'urlaub') continue;
    // Bei Serien reicht ein Vorkommen in den nächsten fünf Jahren als Nachweis, dass noch etwas kommt.
    const o: Occ | undefined = occurrences([ev], today, ev.rule ? plusDays(today, 1830) : ev.end < today ? today : ev.end).find((x) => x.start > today || (x.start === today && ev.from != null && ev.from > minute));
    if (!o) continue;
    const sig = [ev.title, ev.start, ev.end, ev.from, ev.to, ev.rule ? JSON.stringify(ev.rule) + ev.skip.join() : ''].join('|');
    // Notizen bleiben hier, sie gehören nicht in einen anderen Kalender.
    out.push({ id: ev.id, sig, title: ev.title, when: dateText(o.start, ev.from, today), sort: `${o.start} ${String(ev.from ?? 0).padStart(4, '0')}`, ev: { ...ev, note: '' }, alarm: alarmFor(ev, when, o.start, today, minute), kind: 'termin' });
  }
  for (const n of notices(phases(cal))) {
    if (n.date < today || (n.date === today && n.at <= minute)) continue;
    out.push({ id: n.id, sig: `${n.title}|${n.date}|${n.at}`, title: n.title, when: dateText(n.date, n.at, today), sort: `${n.date} ${String(n.at).padStart(4, '0')}`, ev: { ...base, id: n.id, title: n.title, art: 'sonst', start: n.date, end: n.date, from: n.at, to: n.at + 15 }, alarm: 0, kind: 'termin' });
  }
  for (const ev of due) {
    const at = ev.from ?? DUE, o = occurrences([ev], today, ev.rule ? plusDays(today, 1830) : ev.end).find((x) => x.start > today || (x.start === today && at > minute));
    if (!o || !ev.kind) continue;
    const title = NAME[ev.kind] + ev.title;
    // Abgehakte Tage zählen nicht mit: Sonst wäre eine tägliche Aufgabe jeden Tag wieder neu. Bei Rechnungen wandert das Anfangsjahr mit.
    const sig = [title, ev.kind === 'bill' ? ev.start.slice(5) : ev.start, ev.from, ev.rule ? JSON.stringify(ev.rule) : '', ...(ev.off ?? [])].join('|');
    out.push({
      id: ev.id, sig, title, when: ev.rule ? `${often(ev.rule, ev.start)}, ${clock(at)} Uhr` : dateText(o.start, at, today), sort: `${o.start} ${String(at).padStart(4, '0')}`,
      // Die Serie beginnt im anderen Kalender erst mit dem nächsten Mal. Notiz und Betrag bleiben hier.
      ev: { ...ev, title, start: o.start, end: o.start, note: '', cost: 0, first: undefined, skip: ev.skip.filter((d) => d > o.start) }, base: ev.start,
      alarm: ev.from == null ? -DUE : 0, kind: ev.kind === 'task' ? 'aufgabe' : 'rechnung',
    });
  }
  return out.sort((a, b) => a.sort.localeCompare(b.sort));
}
const dateText = (d: string, from: number | null, today: string) => `${relDay(d, today) || shortDay(d)}${d.slice(0, 4) !== today.slice(0, 4) ? ` ${d.slice(0, 4)}` : ''}${from == null ? '' : `, ${clock(from)} Uhr`}`;

/** Was noch nicht oder in einem älteren Stand übergeben wurde. */
export const pending = (items: Item[], cal: CalData) => items.filter((i) => cal.handed[i.id] !== i.sig);
export const toReminders = (items: Item[]): Reminder[] => items.map((i) => ({ ev: i.ev, alarm: i.alarm, base: i.base }));
/** Merkt sich die Übergabe und vergisst, was es nicht mehr gibt. */
export function markHanded(cal: CalData, items: Item[], all: Item[]): CalData {
  const keep = new Set(all.map((i) => i.id)), handed: Record<string, string> = {};
  for (const k of Object.keys(cal.handed)) if (keep.has(k)) handed[k] = cal.handed[k];
  for (const i of items) handed[i.id] = i.sig;
  return { ...cal, handed };
}
/** „Ein Termin hat“, „3 To-Dos haben“, gemischt „5 Einträge haben“. */
export function countText(l: Item[]): string {
  const kind = l.every((i) => i.kind === l[0].kind) ? l[0].kind : 'mix';
  const [one, many] = { termin: ['Ein Termin', 'Termine'], aufgabe: ['Ein To-Do', 'To-Dos'], rechnung: ['Eine Rechnung', 'Rechnungen'], mix: ['', 'Einträge'] }[kind];
  return l.length === 1 ? `${one} hat` : `${l.length} ${many} haben`;
}
