// Inhalt der Sicherungsdatei: erzeugen, prüfen, zusammenführen. Ohne React Native.
import { MAX_CENTS, iso, type Entry, type Row, type Settings } from './logic';
import { cleanHabits, type HabitData } from './habits';
import { cleanGoals, type Goal } from './goals';
import { cleanCalendar, type CalData } from './calendar';

/** Version 1 enthielt nur Budget und Ausgaben. Version 2 brachte Gewohnheiten und Sparziele, Version 3 den Kalender. */
export type Backup = {
  app: 'ausgaben'; version: 3; exported: string;
  settings: Settings; months: Record<string, Entry[]>; habits: HabitData; goals: Goal[]; calendar: CalData;
};
export type AppData = Pick<Backup, 'settings' | 'months' | 'habits' | 'goals' | 'calendar'>;

export function makeBackup(d: AppData, now = new Date()): Backup {
  const m: Record<string, Entry[]> = {};
  for (const k of Object.keys(d.months).sort()) if (d.months[k].length) m[k] = d.months[k];
  return { app: 'ausgaben', version: 3, exported: now.toISOString(), settings: d.settings, months: m, habits: d.habits, goals: d.goals, calendar: d.calendar };
}

export const backupFileName = (now = new Date()) => `ausgaben-sicherung-${iso(now)}.json`;

const isStr = (v: unknown): v is string => typeof v === 'string';

/** Liest eine Sicherungsdatei. Wirft einen Fehler mit verständlichem Text, wenn sie nicht passt. */
export function parseBackup(text: string): Backup {
  let v: any;
  try { v = JSON.parse(text); } catch { throw new Error('Die Datei ist keine Sicherung dieser App.'); }
  if (!v || v.app !== 'ausgaben' || !v.settings || typeof v.months !== 'object' || !v.months) {
    throw new Error('Die Datei ist keine Sicherung dieser App.');
  }
  if (![1, 2, 3].includes(v.version)) throw new Error('Diese Sicherung stammt aus einer neueren Version der App.');
  const rows = (l: unknown): Row[] => {
    if (!Array.isArray(l)) throw new Error('Die Sicherung ist beschädigt.');
    return l.filter((r) => r && isStr(r.id) && isStr(r.name) && isStr(r.amount)).map((r) => ({ id: r.id, name: r.name, amount: r.amount }));
  };
  const settings: Settings = { income: rows(v.settings.income), fixed: rows(v.settings.fixed), env: rows(v.settings.env) };
  const months: Record<string, Entry[]> = {};
  for (const k of Object.keys(v.months)) {
    if (!/^\d{4}-\d{2}$/.test(k) || !Array.isArray(v.months[k])) continue;
    const list = (v.months[k] as any[]).filter((e) =>
      e && isStr(e.id) && Number.isInteger(e.amount) && e.amount > 0 && e.amount <= MAX_CENTS &&
      isStr(e.what) && isStr(e.env) && isStr(e.t) && isStr(e.date) && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.date.slice(0, 7) === k,
    ).map((e) => ({ id: e.id, amount: e.amount, what: e.what, env: e.env, date: e.date, t: e.t, ...(isStr(e.ev) ? { ev: e.ev } : {}) }));
    if (list.length) months[k] = list;
  }
  return {
    app: 'ausgaben', version: 3, exported: isStr(v.exported) ? v.exported : '',
    settings, months, habits: cleanHabits(v.habits), goals: cleanGoals(v.goals), calendar: cleanCalendar(v.calendar),
  };
}

/**
 * Führt die Ausgaben zusammen. Gleiche Einträge (gleiche id) gibt es danach nur einmal, auch wenn
 * sie nach der Sicherung durch ein neues Datum in einen anderen Monat gewandert sind.
 */
export function mergeMonths(current: Record<string, Entry[]>, incoming: Record<string, Entry[]>): Record<string, Entry[]> {
  const byId = new Map<string, Entry>();
  for (const e of Object.values(current).flat()) byId.set(e.id, e);
  for (const e of Object.values(incoming).flat()) byId.set(e.id, e);
  const out: Record<string, Entry[]> = {};
  for (const k of Object.keys(current)) out[k] = [];
  for (const e of byId.values()) (out[e.date.slice(0, 7)] ??= []).push(e);
  return out;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** „12 Ausgaben, 4 Termine, 3 Gewohnheiten und 1 Sparziel“ */
export function describeBackup(b: AppData): string {
  const n = Object.values(b.months).reduce((a, l) => a + l.length, 0);
  const parts = [plural(n, 'Ausgabe', 'Ausgaben')];
  if (b.calendar.events.length) parts.push(plural(b.calendar.events.length, 'Termin', 'Termine'));
  if (b.habits.habits.length) parts.push(plural(b.habits.habits.length, 'Gewohnheit', 'Gewohnheiten'));
  if (b.goals.length) parts.push(plural(b.goals.length, 'Sparziel', 'Sparziele'));
  return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' und ' + parts[parts.length - 1] : parts[0];
}
