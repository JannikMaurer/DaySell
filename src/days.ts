// Was man sich für einen Tag oder eine Woche vornimmt. Ohne React Native.
import { isDay } from './calendar';

export type Top = { text: string; done: boolean };
/** top: die drei Prioritäten, mood: „Wie soll sich der Tag anfühlen?“ */
export type DayNote = { top: Top[]; mood: string };
/** weeks: je Montag drei Prioritäten für die Woche. */
export type DayData = { days: Record<string, DayNote>; weeks: Record<string, Top[]> };
export const TOPS = 3;
export const emptyDays = (): DayData => ({ days: {}, weeks: {} });

export const tops = (l?: Top[]): Top[] => Array.from({ length: TOPS }, (_, i) => l?.[i] ?? { text: '', done: false });
export const noteOf = (d: DayData, day: string): DayNote => ({ top: tops(d.days[day]?.top), mood: d.days[day]?.mood ?? '' });
export const weekOf = (d: DayData, mon: string): Top[] => tops(d.weeks[mon]);

const put = <V>(all: Record<string, V>, key: string, v: V, empty: boolean) => { const { [key]: _, ...rest } = all; return empty ? rest : { ...rest, [key]: v }; };
const blank = (l: Top[]) => l.every((x) => !x.text.trim());
/** Leeres verschwindet wieder, damit nichts liegen bleibt. */
export const setNote = (d: DayData, day: string, n: DayNote): DayData => ({ ...d, days: put(d.days, day, n, blank(n.top) && !n.mood.trim()) });
export const setWeek = (d: DayData, mon: string, l: Top[]): DayData => ({ ...d, weeks: put(d.weeks, mon, l, blank(l)) });
/** Ein geleertes Feld ist auch nicht mehr abgehakt. */
export const writeTop = (l: Top[], i: number, text: string): Top[] => tops(l).map((x, n) => (n === i ? { text, done: x.done && !!text.trim() } : x));
export const tickTop = (l: Top[], i: number): Top[] => tops(l).map((x, n) => (n === i && x.text.trim() ? { ...x, done: !x.done } : x));

/** Beim Einlesen einer Sicherung kommt Fehlendes dazu, bei gleichen Tagen gilt wie überall der Stand aus der Datei. */
export const mergeDays = (a: DayData, b: DayData): DayData => ({ days: { ...a.days, ...b.days }, weeks: { ...a.weeks, ...b.weeks } });

/** Zeit bis zu einem Tag um Mitternacht, zerlegt. */
export function until(day: string, now: number): { d: number; h: number; m: number; s: number } | null {
  const [y, m, d] = day.split('-').map(Number), left = Math.floor((new Date(y, m - 1, d).getTime() - now) / 1000);
  return left <= 0 ? null : { d: Math.floor(left / 86400), h: Math.floor(left / 3600) % 24, m: Math.floor(left / 60) % 60, s: left % 60 };
}

const cleanTops = (v: any): Top[] => tops((Array.isArray(v) ? v : []).slice(0, TOPS).map((x: any) => ({ text: typeof x?.text === 'string' ? x.text.slice(0, 200) : '', done: x?.done === true && typeof x?.text === 'string' && !!x.text.trim() })));
export function cleanDays(v: any): DayData {
  let out = emptyDays();
  for (const [k, n] of Object.entries((v && typeof v.days === 'object' && v.days) || {}) as [string, any][]) if (isDay(k) && n) out = setNote(out, k, { top: cleanTops(n.top), mood: typeof n.mood === 'string' ? n.mood.slice(0, 200) : '' });
  for (const [k, l] of Object.entries((v && typeof v.weeks === 'object' && v.weeks) || {})) if (isDay(k)) out = setWeek(out, k, cleanTops(l));
  return out;
}
