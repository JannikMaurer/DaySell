// Benachrichtigungen: Eine App auf dem Home-Bildschirm darf sich nicht selbst melden. Deshalb übergibt sie Termine
// mit Erinnerung an den Kalender des iPhones. Hier steht, was noch zu übergeben ist. Ohne React Native.
import { clock, occurrences, plusDays, relDay, shortDay, type CalData, type CalEvent, type Occ } from './calendar';
import { notices, phases } from './training';
import type { Reminder } from './ics';

export type When = 'abend' | 'morgen' | 'kurz';
export const WHEN: { id: When; label: string; text: string }[] = [
  { id: 'abend', label: 'Am Abend vorher', text: 'um 18 Uhr' }, { id: 'morgen', label: 'Am selben Tag', text: 'um 7 Uhr' }, { id: 'kurz', label: '1 Stunde vorher', text: 'ohne Uhrzeit am Abend vorher' },
];
export type Item = { id: string; sig: string; title: string; when: string; sort: string; ev: CalEvent; alarm: number };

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

/** Alle künftigen Termine und Wechsel, jeder genau einmal. Berufsschultage und Urlaub zählen nicht einzeln, dafür gibt es die Wechsel. */
export function reminders(cal: CalData, today: string, minute: number, when: When): Item[] {
  const out: Item[] = [];
  for (const ev of cal.events) {
    if (ev.kind || ev.art === 'schule' || ev.art === 'einsatz' || ev.art === 'urlaub') continue;
    // Bei Serien reicht ein Vorkommen in den nächsten fünf Jahren als Nachweis, dass noch etwas kommt.
    const o: Occ | undefined = occurrences([ev], today, ev.rule ? plusDays(today, 1830) : ev.end < today ? today : ev.end).find((x) => x.start > today || (x.start === today && ev.from != null && ev.from > minute));
    if (!o) continue;
    const sig = [ev.title, ev.start, ev.end, ev.from, ev.to, ev.rule ? JSON.stringify(ev.rule) + ev.skip.join() : ''].join('|');
    // Notizen bleiben hier, sie gehören nicht in einen anderen Kalender.
    out.push({ id: ev.id, sig, title: ev.title, when: dateText(o.start, ev.from, today), sort: `${o.start} ${String(ev.from ?? 0).padStart(4, '0')}`, ev: { ...ev, note: '' }, alarm: alarmFor(ev, when, o.start, today, minute) });
  }
  for (const n of notices(phases(cal))) {
    if (n.date < today || (n.date === today && n.at <= minute)) continue;
    out.push({ id: n.id, sig: `${n.title}|${n.date}|${n.at}`, title: n.title, when: dateText(n.date, n.at, today), sort: `${n.date} ${String(n.at).padStart(4, '0')}`, ev: { ...base, id: n.id, title: n.title, art: 'sonst', start: n.date, end: n.date, from: n.at, to: n.at + 15 }, alarm: 0 });
  }
  return out.sort((a, b) => a.sort.localeCompare(b.sort));
}
const dateText = (d: string, from: number | null, today: string) => `${relDay(d, today) || shortDay(d)}${d.slice(0, 4) !== today.slice(0, 4) ? ` ${d.slice(0, 4)}` : ''}${from == null ? '' : `, ${clock(from)} Uhr`}`;

/** Was noch nicht oder in einem älteren Stand übergeben wurde. */
export const pending = (items: Item[], cal: CalData) => items.filter((i) => cal.handed[i.id] !== i.sig);
export const toReminders = (items: Item[]): Reminder[] => items.map((i) => ({ ev: i.ev, alarm: i.alarm }));
/** Merkt sich die Übergabe und vergisst, was es nicht mehr gibt. */
export function markHanded(cal: CalData, items: Item[], all: Item[]): CalData {
  const keep = new Set(all.map((i) => i.id)), handed: Record<string, string> = {};
  for (const k of Object.keys(cal.handed)) if (keep.has(k)) handed[k] = cal.handed[k];
  for (const i of items) handed[i.id] = i.sig;
  return { ...cal, handed };
}
