// Ausbildung: Berufsschule und Arbeit im Wechsel. Ohne React Native.
// Die Zeiten selbst stehen nicht hier, sondern als Termine im Kalender des Geräts.
import { dayNum, holiday, isDay, numDay, occurrences, plusDays, weekday, cleanCalendar, emptyCalendar, LANDS, type Art, type CalData, type CalEvent } from './calendar';
import { plural } from './logic';

/** from und to sind echte Schul- oder Arbeitstage. to: null, wenn danach kein Wechsel mehr geplant ist. */
export type Phase = { kind: 'schule' | 'arbeit'; from: string; to: string | null };

const isFree = (day: string, land: string | null) => weekday(day) % 6 === 0 || !!holiday(day, land);
const next = (day: string, land: string | null, by: 1 | -1) => { let d = plusDays(day, by); while (isFree(d, land)) d = plusDays(d, by); return d; };
export const training = (cal: CalData) => cal.events.filter((e) => e.art);

/** Alle Berufsschultage. */
export function schoolDays(cal: CalData): string[] {
  const list = cal.events.filter((e) => e.art === 'schule');
  if (!list.length) return [];
  const from = list.reduce((a, e) => (e.start < a ? e.start : a), list[0].start);
  // Serien ohne Ende nur drei Jahre weit verfolgen, länger dauert keine Ausbildung.
  const to = list.reduce((a, e) => { const x = e.rule ? e.rule.until ?? plusDays(e.start, 1100) : e.end; return x > a ? x : a; }, from);
  const days = new Set<string>();
  for (const o of occurrences(list, from, to)) for (let d = o.start; d <= o.end; d = plusDays(d, 1)) if (weekday(d) % 6) days.add(d);
  return [...days].sort();
}

/** Schule und Arbeit im Wechsel. Wochenenden und Feiertage unterbrechen einen Schulblock nicht. */
export function phases(cal: CalData): Phase[] {
  const { land } = cal, out: Phase[] = [];
  for (const d of schoolDays(cal)) {
    const last = out[out.length - 1];
    if (last && next(last.to!, land, 1) >= d) last.to = d;
    else out.push({ kind: 'schule', from: d, to: d });
  }
  if (!out.length) return [];
  const begin = cal.events.filter((e) => e.art === 'einsatz').map((e) => e.start).sort()[0];
  const all: Phase[] = [];
  if (begin && begin < out[0].from) {
    const from = isFree(begin, land) ? next(begin, land, 1) : begin, to = next(out[0].from, land, -1);
    if (from <= to) all.push({ kind: 'arbeit', from, to });
  }
  out.forEach((s, i) => {
    const after = out[i + 1];
    all.push(s, { kind: 'arbeit', from: next(s.to!, land, 1), to: after ? next(after.from, land, -1) : null });
  });
  return all;
}

export const phaseAt = (list: Phase[], day: string) => list.find((p) => p.from <= day && (p.to == null || day <= p.to)) ?? null;
export const nextPhase = (list: Phase[], day: string) => list.find((p) => p.from > day) ?? null;
/** Wo gerade gearbeitet wird. */
export const placeAt = (cal: CalData, day: string) => cal.events.find((e) => e.art === 'einsatz' && e.start <= day && day <= e.end) ?? null;

export type DayKind = { kind: 'schule' | 'arbeit'; text: string };
/** Was an dem Tag ist: Berufsschule, Arbeit oder nichts davon. Ganztägige Seminare ersetzen die Arbeit im Betrieb. */
export function dayKind(cal: CalData, list: Phase[], school: Set<string>, day: string): DayKind | null {
  if (school.has(day)) return { kind: 'schule', text: 'Berufsschule' };
  if (isFree(day, cal.land)) return null;
  const p = phaseAt(list, day);
  if (p?.kind !== 'arbeit' || cal.events.some((e) => (e.art === 'seminar' || e.art === 'pruefung') && e.from == null && !e.rule && e.start <= day && day <= e.end)) return null;
  const at = placeAt(cal, day);
  return { kind: 'arbeit', text: at?.place ? `Arbeit, ${at.place}` : 'Arbeit' };
}

/* ---------- Nachrichten zum Wechsel ---------- */
export type Notice = { id: string; date: string; at: number; title: string };
const EVENING = 18 * 60, MORNING = 7 * 60;
/** Nur zum Wechsel: am Abend vor dem ersten Tag und am Morgen des letzten Tages. Fällt beides auf einen Tag, gibt es eine Nachricht. */
export function notices(list: Phase[]): Notice[] {
  const out: Notice[] = [];
  list.forEach((p, i) => {
    const school = p.kind === 'schule', before = plusDays(p.from, -1), prev = list[i - 1];
    // War am Tag davor noch der letzte Tag der anderen Phase, sagt dessen Nachricht schon alles.
    if (!prev || prev.to !== before) out.push({ id: `wechsel-${p.from}-ab`, date: before, at: EVENING, title: school ? 'Ab morgen hast du Berufsschule' : `Ab morgen hast du ${prev ? 'wieder ' : ''}Arbeit` });
    if (!p.to) return;
    const direct = list[i + 1]?.from === plusDays(p.to, 1);
    out.push({ id: `wechsel-${p.to}-ende`, date: p.to, at: MORNING, title: school
      ? `Letzter Berufsschultag${direct ? ', ab morgen hast du wieder Arbeit' : ''}`
      : `Letzter Arbeitstag, ab morgen hast du ${direct ? 'Berufsschule' : 'keine Arbeit mehr'}` });
  });
  return out;
}

/* ---------- Plan einlesen ---------- */
/** Ein Ausbildungsplan als Datei. Alle Einträge daraus haben eine id, die mit „plan-“ beginnt. */
export type PlanFile = { stand: string; name: string; land: string | null; events: CalEvent[] };
/** Aus dem eingelesenen Plan, nicht von Hand eingetragen. */
export const isPlanEvent = (e: CalEvent) => e.id.startsWith('plan-');
export const isPlanFile = (v: any) => !!v && v.app === 'ausgaben' && v.plan === 'ausbildung';
export function parsePlanFile(v: any): PlanFile {
  if (!isPlanFile(v)) throw new Error('Das ist kein Ausbildungsplan.');
  const events = cleanCalendar(v).events.filter((e) => isPlanEvent(e) && e.art);
  if (!events.length) throw new Error('In dieser Datei stehen keine Termine.');
  return { stand: isDay(v.stand) ? v.stand : '', name: typeof v.name === 'string' ? v.name.slice(0, 24) : '', land: LANDS.some(([k]) => k === v.land) ? v.land : null, events };
}
/** Ersetzt den vorherigen Plan. Eigene Termine und was von Hand dazukam bleiben. */
export const applyPlan = (cal: CalData, plan: PlanFile): CalData => ({
  ...cal, land: cal.land ?? plan.land, events: [...cal.events.filter((e) => !isPlanEvent(e)), ...plan.events],
});

/** Was in einem Plan steckt, zum Beispiel „3 Seminare“. */
export function planLines(plan: PlanFile): string[] {
  const n = (a: Art) => plan.events.filter((e) => e.art === a).length;
  const school = phases(applyPlan(emptyCalendar(), plan)).filter((p) => p.kind === 'schule').length;
  return [
    school ? `${plural(school, 'Block', 'Blöcke')} Berufsschule, dazwischen Arbeit` : '',
    n('seminar') ? plural(n('seminar'), 'Seminar', 'Seminare') : '',
    n('pruefung') ? plural(n('pruefung'), 'Prüfungstermin', 'Prüfungstermine') : '',
    n('sonst') ? plural(n('sonst'), 'weiterer Termin', 'weitere Termine') : '',
  ].filter(Boolean);
}

/** Arbeitstage bzw. Schultage von heute bis zum Ende der Phase, einschließlich. */
export function daysLeft(p: Phase, cal: CalData, today: string): number | null {
  if (!p.to) return null;
  let n = 0;
  for (let d = dayNum(p.from > today ? p.from : today); d <= dayNum(p.to); d++) if (!isFree(numDay(d), cal.land)) n++;
  return n;
}
