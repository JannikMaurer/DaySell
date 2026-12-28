// Gewohnheiten: Rechenlogik ohne React Native, damit sie sich einzeln testen lässt.
import { iso, parseIso, uid } from './logic';

export type Habit = {
  id: string;
  name: string;
  icon: string; // Emoji
  days: number[]; // Wochentage, an denen sie dran ist: 0 = Sonntag … 6 = Samstag
  created: string; // JJJJ-MM-TT
};
/** log: je Gewohnheit die erledigten Tage (JJJJ-MM-TT), sortiert und ohne doppelte. */
export type HabitData = { habits: Habit[]; log: Record<string, string[]> };

export const ALL_DAYS = [1, 2, 3, 4, 5, 6, 0]; // Woche beginnt am Montag
export const DAY_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const HABIT_ICONS = ['💧', '📚', '🏃', '🧘', '😴', '🥗', '🦷', '🚶', '💊', '🧹', '🌱', '🎸', '🎨', '🧠', '📵', '🚭', '💸', '🐶', '🙏', '⭐'];

export type HabitDraft = Pick<Habit, 'name' | 'icon' | 'days'>;
export const HABIT_IDEAS: HabitDraft[] = [
  { name: 'Wasser trinken', icon: '💧', days: ALL_DAYS },
  { name: '10 Minuten lesen', icon: '📚', days: ALL_DAYS },
  { name: 'Sport', icon: '🏃', days: [1, 3, 5] },
  { name: 'Kurz durchatmen', icon: '🧘', days: ALL_DAYS },
  { name: 'Rechtzeitig ins Bett', icon: '😴', days: ALL_DAYS },
  { name: 'Nichts Unnötiges kaufen', icon: '💸', days: ALL_DAYS },
];

export const emptyHabits = (): HabitData => ({ habits: [], log: {} });

export function addDays(date: string, n: number): string {
  const d = parseIso(date);
  d.setDate(d.getDate() + n);
  return iso(d);
}

export const isDue = (h: Habit, date: string) => h.days.includes(parseIso(date).getDay());
export const doneDays = (data: HabitData, id: string) => new Set(data.log[id] ?? []);

export function newHabit(d: HabitDraft, today = iso(new Date())): Habit {
  return { id: uid(), name: d.name.trim(), icon: d.icon, days: sortDays(d.days), created: today };
}
export const sortDays = (days: number[]) => ALL_DAYS.filter((d) => days.includes(d));

/** Fügt eine Gewohnheit hinzu oder ersetzt die mit derselben id. */
export function putHabit(data: HabitData, h: Habit): HabitData {
  const exists = data.habits.some((x) => x.id === h.id);
  return { ...data, habits: exists ? data.habits.map((x) => (x.id === h.id ? h : x)) : [...data.habits, h] };
}
export function removeHabit(data: HabitData, id: string): HabitData {
  const { [id]: _gone, ...log } = data.log;
  return { habits: data.habits.filter((h) => h.id !== id), log };
}
export function toggleDay(data: HabitData, id: string, date: string): HabitData {
  const cur = data.log[id] ?? [];
  const next = cur.includes(date) ? cur.filter((d) => d !== date) : [...cur, date].sort();
  return { ...data, log: { ...data.log, [id]: next } };
}

/**
 * Aktuelle Serie in erledigten Tagen. Tage, an denen die Gewohnheit nicht dran ist, unterbrechen
 * sie nicht. Heute unterbricht sie auch nicht, solange der Tag noch läuft.
 */
export function streak(h: Habit, done: Set<string>, today: string): number {
  if (!h.days.length) return 0;
  let n = 0;
  let d = done.has(today) ? today : addDays(today, -1);
  for (;;) {
    if (done.has(d)) n++;
    else if (isDue(h, d)) return n;
    d = addDays(d, -1);
  }
}

export function bestStreak(h: Habit, done: Set<string>, today: string): number {
  const past = [...done].filter((d) => d <= today).sort();
  if (!past.length) return 0;
  let best = 0, n = 0;
  for (let d = past[0]; d <= today; d = addDays(d, 1)) {
    if (done.has(d)) best = Math.max(best, ++n);
    else if (isDue(h, d) && d !== today) n = 0;
  }
  return best;
}

/** Wie viele der fälligen Tage der letzten 30 Tage erledigt sind, frühestens ab dem ersten Tag der Gewohnheit. */
export function rate(h: Habit, done: Set<string>, today: string, span = 30): { done: number; due: number } {
  const first = [...done, h.created].sort()[0];
  let ok = 0, due = 0;
  for (let i = 0; i < span; i++) {
    const d = addDays(today, -i);
    if (d < first) break;
    if (!isDue(h, d)) continue;
    if (done.has(d)) { ok++; due++; } else if (d !== today) due++;
  }
  return { done: ok, due };
}

export function todayState(data: HabitData, today: string): { due: number; done: number; open: number } {
  const due = data.habits.filter((h) => isDue(h, today));
  const done = due.filter((h) => (data.log[h.id] ?? []).includes(today)).length;
  return { due: due.length, done, open: due.length - done };
}

export function daysLabel(days: number[]): string {
  const s = sortDays(days);
  if (s.length === 7) return 'Jeden Tag';
  const key = s.join('');
  if (key === '12345') return 'Montag bis Freitag';
  if (key === '60') return 'Am Wochenende';
  return s.map((d) => DAY_SHORT[d]).join(', ');
}

/** Alle Tage eines Monats für den Kalender, vorn mit null aufgefüllt, damit die Woche am Montag beginnt. */
export function monthGrid(y: number, m: number): (string | null)[] {
  const lead = (new Date(y, m, 1, 12).getDay() + 6) % 7;
  const n = new Date(y, m + 1, 0).getDate();
  return [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: n }, (_, i) => iso(new Date(y, m, i + 1, 12))),
  ];
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Prüft gespeicherte oder eingelesene Daten und lässt Unbrauchbares weg. */
export function cleanHabits(v: any): HabitData {
  const out = emptyHabits();
  if (!v || !Array.isArray(v.habits)) return out;
  for (const h of v.habits) {
    if (!h || typeof h.id !== 'string' || !h.id || typeof h.name !== 'string') continue;
    if (out.habits.some((x) => x.id === h.id)) continue;
    const days = sortDays(Array.isArray(h.days) ? h.days : []);
    out.habits.push({
      id: h.id,
      name: h.name,
      icon: typeof h.icon === 'string' && h.icon ? h.icon : '⭐',
      days: days.length ? days : ALL_DAYS,
      created: typeof h.created === 'string' && DATE.test(h.created) ? h.created : iso(new Date()),
    });
    const log = v.log && typeof v.log === 'object' ? v.log[h.id] : null;
    if (Array.isArray(log)) {
      out.log[h.id] = [...new Set<string>(log.filter((d: unknown) => typeof d === 'string' && DATE.test(d)))].sort();
    }
  }
  return out;
}

/** Führt zwei Stände zusammen: Erledigte Tage aus beiden bleiben erhalten. */
export function mergeHabits(current: HabitData, incoming: HabitData): HabitData {
  let out = current;
  for (const h of incoming.habits) {
    out = putHabit(out, h);
    const days = [...new Set([...(current.log[h.id] ?? []), ...(incoming.log[h.id] ?? [])])].sort();
    out = { ...out, log: { ...out.log, [h.id]: days } };
  }
  return out;
}
