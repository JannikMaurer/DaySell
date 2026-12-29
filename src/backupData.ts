// Inhalt der Sicherungsdatei: erzeugen, prüfen, zusammenführen. Ohne React Native.
import { MAX_CENTS, iso, listing, plural, type Entry, type Row, type Settings } from './logic';
import { cleanHabits, type HabitData } from './habits';
import { cleanGoals, type Goal } from './goals';
import { cleanCalendar, type CalData } from './calendar';
import { cleanTasks, type Task } from './tasks';
import { cleanPlans, cleanVision, isPhoto, type Plan, type Vision } from './plans';
import { cleanMoney, rowExtras, type MoneyData } from './money';
import { cleanTimer, type TimerData } from './timer';
import { cleanItems, type Item } from './collection';
import { cleanDays, type DayData } from './days';

/** Version 1 enthielt nur Budget und Ausgaben. Version 2 brachte Gewohnheiten und Sparziele, Version 3 den Kalender,
 *  Version 4 Aufgaben, Pläne, Vision Board, Rechnungen, Schulden, Timer, Name und Fotos,
 *  Version 5 Bucketlist, Wunschliste, Buchliste, Tages- und Wochennotizen. */
export type Backup = {
  app: 'ausgaben'; version: 5; exported: string;
  settings: Settings; months: Record<string, Entry[]>; habits: HabitData; goals: Goal[]; calendar: CalData;
  tasks: Task[]; plans: Plan[]; vision: Vision[]; money: MoneyData; timer: TimerData; items: Item[]; days: DayData; name: string; photos: Record<string, string>;
};
export type AppData = Omit<Backup, 'app' | 'version' | 'exported'>;

export function makeBackup(d: AppData, now = new Date()): Backup {
  const m: Record<string, Entry[]> = {};
  for (const k of Object.keys(d.months).sort()) if (d.months[k].length) m[k] = d.months[k];
  return { ...d, app: 'ausgaben', version: 5, exported: now.toISOString(), months: m, timer: { ...d.timer, run: null } };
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
  if (![1, 2, 3, 4, 5].includes(v.version)) throw new Error('Diese Sicherung stammt aus einer neueren Version der App.');
  const rows = (l: unknown): Row[] => {
    if (!Array.isArray(l)) throw new Error('Die Sicherung ist beschädigt.');
    return l.filter((r) => r && isStr(r.id) && isStr(r.name) && isStr(r.amount)).map((r) => ({ id: r.id, name: r.name, amount: r.amount, ...rowExtras(r) }));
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
  const photos: Record<string, string> = {};
  if (v.photos && typeof v.photos === 'object') for (const k of Object.keys(v.photos)) if (isPhoto(v.photos[k])) photos[k] = v.photos[k];
  return {
    app: 'ausgaben', version: 5, exported: isStr(v.exported) ? v.exported : '',
    settings, months, habits: cleanHabits(v.habits), goals: cleanGoals(v.goals), calendar: cleanCalendar(v.calendar),
    tasks: cleanTasks(v.tasks), plans: cleanPlans(v.plans), vision: cleanVision(v.vision), money: cleanMoney(v.money), timer: cleanTimer(v.timer), items: cleanItems(v.items), days: cleanDays(v.days), name: isStr(v.name) ? v.name.slice(0, 40) : '', photos,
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

/** „12 Ausgaben, 4 Termine, 3 Gewohnheiten und 1 Sparziel“ */
export function describeBackup(b: AppData): string {
  const n = Object.values(b.months).reduce((a, l) => a + l.length, 0);
  const of = (l: Item['list']) => b.items.filter((i) => i.list === l).length;
  const parts: [number, string, string][] = [
    [b.calendar.events.length, 'Termin', 'Termine'], [b.tasks.length, 'Aufgabe', 'Aufgaben'], [b.habits.habits.length, 'Gewohnheit', 'Gewohnheiten'], [b.goals.length, 'Sparziel', 'Sparziele'],
    [b.plans.length, 'Plan', 'Pläne'], [b.vision.length, 'Bild im Vision Board', 'Bilder im Vision Board'], [of('buch'), 'Buch', 'Bücher'], [of('wunsch'), 'Wunsch', 'Wünsche'], [of('bucket'), 'Eintrag der Bucketlist', 'Einträge der Bucketlist'], [b.money.debts.length, 'Schuld', 'Schulden'],
  ];
  return listing([plural(n, 'Ausgabe', 'Ausgaben'), ...parts.filter((x) => x[0]).map(([c, one, many]) => plural(c, one, many))]);
}
