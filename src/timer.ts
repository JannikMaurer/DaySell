// „Zeit für mich“: Timer und Assistent. Ohne React Native. Gerechnet wird mit der Uhr, nicht mit gezählten Sekunden:
// So stimmt die Zeit auch, wenn das iPhone die App zwischendurch anhält.
import { iso, minutes, uid } from './logic';
import { clock, monday, plusDays, type Occ } from './calendar';

export const THINGS = ['Lesen', 'Spazieren', 'Skincare', 'Bewegung', 'Kaffee in Ruhe', 'Nichts tun'];
export const LENGTHS = [10, 15, 25, 45, 60];
export type Run = { what: string; len: number; left: number; end: number | null }; // Sekunden, end in ms, null = Pause
export type Session = { id: string; what: string; min: number; date: string; t: string };
export type TimerData = { goal: number; things: string[]; log: Session[]; run: Run | null }; // goal: Minuten pro Woche
export const emptyTimer = (): TimerData => ({ goal: 120, things: THINGS, log: [], run: null });

export const secondsLeft = (r: Run, now = Date.now()) => (r.end == null ? r.left : Math.max(0, Math.ceil((r.end - now) / 1000)));
export const mmss = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
export const startRun = (d: TimerData, what: string, min: number, now = Date.now()): TimerData => ({ ...d, run: { what, len: min * 60, left: min * 60, end: now + min * 60_000 } });
export const pauseRun = (d: TimerData, now = Date.now()): TimerData => (d.run ? { ...d, run: { ...d.run, left: secondsLeft(d.run, now), end: null } } : d);
export const resumeRun = (d: TimerData, now = Date.now()): TimerData => (d.run && d.run.end == null ? { ...d, run: { ...d.run, end: now + d.run.left * 1000 } } : d);
export const isOverdue = (r: Run | null, now = Date.now()) => !!r && r.end != null && r.end <= now;
/** Beendet den Timer und schreibt die Zeit auf, vorzeitig nur die wirklich genommenen Minuten. */
export function endRun(d: TimerData, now = Date.now()): { data: TimerData; min: number } {
  if (!d.run) return { data: d, min: 0 };
  const min = Math.floor((d.run.len - secondsLeft(d.run, now)) / 60);
  const at = new Date(d.run.end != null ? Math.min(d.run.end, now) : now);
  const log = min ? [...d.log, { id: uid(), what: d.run.what, min, date: iso(at), t: at.toISOString() }] : d.log;
  return { data: { ...d, log, run: null }, min };
}
export function weekMinutes(d: TimerData, today: string): number {
  const a = monday(today), b = plusDays(a, 6);
  return d.log.reduce((n, x) => n + (x.date >= a && x.date <= b ? x.min : 0), 0);
}

/* ---------- Assistent ---------- */
export type Advice = { text: string; min: number; at: number | null }; // at: Beginn, wenn erst später Luft ist
const END = 22 * 60;
const fit = (gap: number) => [45, 30, 25, 15].find((n) => n <= gap * 0.6) ?? 10;
/** Sucht im heutigen Kalender die nächste Lücke von mindestens 15 Minuten. */
export function advise(todays: Occ[], today: string, minute: number): Advice {
  if (minute >= END - 15 || minute < 5 * 60) return { text: 'Der Tag war lang genug. Zehn ruhige Minuten vor dem Schlafen gehören dir.', min: 10, at: null };
  const busy = todays.filter((o) => o.ev.from != null && !o.ev.kind)
    .map((o) => ({ a: o.start < today ? 0 : o.ev.from!, b: o.end > today ? 1440 : o.ev.to!, title: o.ev.title })).filter((x) => x.b > minute).sort((x, y) => x.a - y.a);
  let from = minute;
  for (const x of busy) {
    if (x.a - from >= 15) {
      const gap = x.a - from, min = fit(gap);
      return from === minute
        ? { text: `Bis „${x.title}“ um ${clock(x.a)} Uhr hast du noch ${minutes(gap)}. Nimm dir ${min} Minuten davon für dich.`, min, at: null }
        : { text: `Ab ${clock(from)} Uhr hast du ${minutes(gap)} Luft. Soll ich dir davon ${min} Minuten freihalten?`, min, at: from };
    }
    from = Math.max(from, x.b);
  }
  if (END - from < 15) return { text: 'Heute ist dein Tag richtig voll. Auch zehn Minuten zählen.', min: 10, at: null };
  if (from > minute) return { text: `Ab ${clock(from)} Uhr hast du heute frei. Soll ich dir 30 Minuten freihalten?`, min: 30, at: from };
  return { text: busy.length || todays.length ? 'Für heute ist alles geschafft. Jetzt bist du dran.' : 'Heute steht nichts im Kalender. Nimm dir in Ruhe Zeit für dich.', min: END - minute > 60 ? 30 : 15, at: null };
}
/** Was der Assistent nach dem Timer sagt. */
export function praise(what: string, min: number, week: number, goal: number): string {
  const total = week >= goal ? `Diese Woche waren es schon ${minutes(week)}, dein Ziel ist geschafft.` : `Diese Woche waren es ${minutes(week)}, bis zu deinem Ziel fehlen ${minutes(goal - week)}.`;
  return `${min} ${min === 1 ? 'Minute' : 'Minuten'} ${what ? `„${what}“` : 'nur für dich'}. ${total}`;
}

export function cleanTimer(v: any): TimerData {
  const out = emptyTimer();
  if (!v || typeof v !== 'object') return out;
  if (Number.isInteger(v.goal) && v.goal >= 15 && v.goal <= 3000) out.goal = v.goal;
  if (Array.isArray(v.things)) out.things = [...new Set<string>(v.things.filter((x: unknown) => typeof x === 'string' && x.trim()).map((x: string) => x.slice(0, 40)))].slice(0, 30);
  out.log = (Array.isArray(v.log) ? v.log : []).filter((x: any) => x && typeof x.id === 'string' && Number.isInteger(x.min) && x.min > 0 && x.min <= 1440 && typeof x.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.date))
    .map((x: any) => ({ id: x.id, what: typeof x.what === 'string' ? x.what.slice(0, 80) : '', min: x.min, date: x.date, t: typeof x.t === 'string' ? x.t : '' }));
  const r = v.run;
  if (r && typeof r.what === 'string' && r.len > 0 && r.len <= 86400 && r.left >= 0 && r.left <= r.len && (r.end === null || Number.isFinite(r.end))) out.run = { what: r.what.slice(0, 80), len: r.len, left: r.left, end: r.end };
  return out;
}
