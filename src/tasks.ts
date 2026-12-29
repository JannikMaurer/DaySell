// Aufgaben: Rechenlogik ohne React Native.
import { uid } from './logic';
import { cleanRule, daysOf, isDay, plusDays, type Rule } from './calendar';

export const GROUPS = ['Persönlich', 'Haushalt', 'Einkauf', 'Arbeit', 'Berufsschule', 'Familie', 'Behörden'];
/** Gehört zu Arbeit und Schule, alles andere ist privat. */
export const isWorkTask = (t: { group: string }) => t.group === 'Arbeit' || t.group === 'Berufsschule';
export type Side = 'job' | 'own';
export const onSide = (side: Side | null) => (t: { group: string }) => !side || isWorkTask(t) === (side === 'job');
export const GROUPS_OF: Record<Side, string[]> = { job: GROUPS.filter((g) => isWorkTask({ group: g })), own: GROUPS.filter((g) => !isWorkTask({ group: g })) };
export type Task = {
  id: string; title: string; note: string;
  date: string | null; // null = irgendwann
  at: number | null; // Minuten seit Mitternacht
  prio: boolean; group: string; rule: Rule | null;
  done: string[]; // bei Wiederholungen die erledigten Tage, sonst ein Eintrag, wenn sie erledigt ist
  t: string;
};
export type TaskDraft = Omit<Task, 'id' | 'done' | 't'>;
/** Eine Aufgabe an einem bestimmten Tag. */
export type TaskItem = { task: Task; day: string | null; done: boolean };

export const newTask = (d: Partial<TaskDraft> & { title: string }, now = new Date()): Task => ({
  note: '', date: null, at: null, prio: false, group: GROUPS[0], rule: null, ...d, title: d.title.trim(), id: uid(), done: [], t: now.toISOString(),
});
export const isDone = (t: Task, day: string | null) => (t.rule ? !!day && t.done.includes(day) : t.done.length > 0);
const item = (task: Task, day: string | null): TaskItem => ({ task, day, done: isDone(task, day) });
const days = (t: Task, a: string, b: string) => (t.date ? daysOf({ start: t.date, rule: t.rule, skip: [] }, a, b) : []);

const order = (a: TaskItem, b: TaskItem) =>
  (a.day ?? '9').localeCompare(b.day ?? '9') || Number(b.task.prio) - Number(a.task.prio) || (a.task.at ?? 1440) - (b.task.at ?? 1440) || a.task.t.localeCompare(b.task.t);

/** Alles, was an dem Tag ansteht. Offene zuerst. */
export const tasksOn = (list: Task[], day: string): TaskItem[] =>
  list.flatMap((t) => days(t, day, day).map((d) => item(t, d))).sort((a, b) => Number(a.done) - Number(b.done) || order(a, b));

export type Board = Record<'late' | 'today' | 'later' | 'someday' | 'done', TaskItem[]>;
/** Teilt alle Aufgaben auf. Wiederholte stehen nur mit heute und dem nächsten Mal da, Verpasstes häuft sich nicht an. */
export function board(list: Task[], today: string): Board {
  const out: Board = { late: [], today: [], later: [], someday: [], done: [] };
  for (const t of list) {
    if (!t.rule) {
      const i = item(t, t.date);
      out[i.done ? 'done' : !t.date ? 'someday' : t.date < today ? 'late' : t.date === today ? 'today' : 'later'].push(i);
      continue;
    }
    const now = days(t, today, today)[0];
    if (now) { const i = item(t, now); out[i.done ? 'done' : 'today'].push(i); if (!i.done) continue; }
    const reach = { day: 1, week: 7, month: 31, year: 366 }[t.rule.freq] * t.rule.every * 2 + 31;
    const next = days(t, plusDays(today, 1), plusDays(today, reach)).find((d) => !t.done.includes(d));
    if (next) out.later.push(item(t, next));
  }
  for (const k of Object.keys(out) as (keyof Board)[]) out[k].sort(order);
  return out;
}
/** Was heute noch zu tun ist, samt Überfälligem. */
export const openNow = (list: Task[], today: string) => { const b = board(list, today); return [...b.late, ...b.today]; };
/** Was danach kommt: erst mit Tag, dann ohne. Was heute schon abgehakt ist, steht nicht gleich wieder für morgen da. */
export const openNext = (list: Task[], today: string) => { const b = board(list, today); return [...b.later, ...b.someday].filter((i) => !isDone(i.task, today)); };

export const toggleTask = (list: Task[], id: string, day: string | null): Task[] => list.map((t) => {
  if (t.id !== id) return t;
  if (!t.rule) return { ...t, done: t.done.length ? [] : [day ?? '*'] };
  return !day ? t : { ...t, done: t.done.includes(day) ? t.done.filter((d) => d !== day) : [...t.done, day].sort() };
});
/** Holt alles Überfällige auf heute. */
export const catchUp = (list: Task[], today: string, side: Side | null = null): Task[] => list.map((t) => (onSide(side)(t) && !t.rule && !t.done.length && t.date && t.date < today ? { ...t, date: today } : t));
/** Räumt erledigte einmalige Aufgaben weg. */
export const clearDone = (list: Task[], side: Side | null = null): Task[] => list.filter((t) => t.rule || !t.done.length || !onSide(side)(t));

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
export function cleanTasks(v: any): Task[] {
  const out: Task[] = [], seen = new Set<string>();
  for (const t of Array.isArray(v) ? v : []) {
    if (!t || typeof t.id !== 'string' || !t.id || /[@:]/.test(t.id) || seen.has(t.id) || !str(t.title, 200).trim()) continue;
    seen.add(t.id);
    const date = isDay(t.date) ? t.date : null, rule = date ? cleanRule(t.rule, date) : null;
    out.push({
      id: t.id, title: str(t.title, 200), note: str(t.note, 5000), date, at: date && Number.isInteger(t.at) && t.at >= 0 && t.at < 1440 ? t.at : null,
      prio: t.prio === true, group: GROUPS.includes(t.group) ? t.group : GROUPS[0], rule,
      done: Array.isArray(t.done) ? [...new Set<string>(t.done.filter((d: unknown) => (rule ? isDay(d) : typeof d === 'string')))].sort() : [], t: str(t.t, 40),
    });
  }
  return out;
}
