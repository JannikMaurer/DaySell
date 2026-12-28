// Ausbildung: Berufsschule und Arbeit im Wechsel. Ohne React Native.
// Die Zeiten selbst stehen nicht hier, sondern als Termine im Kalender des Geräts.
import { dayNum, holiday, isDay, numDay, occurrences, plusDays, weekday, cleanCalendar, emptyCalendar, LANDS, type Art, type CalData, type CalEvent } from './calendar';
import { longDay, plural } from './logic';

/** from und to sind echte Schul- oder Arbeitstage, beim Urlaub die eingetragenen Tage. to: null, wenn danach kein Wechsel mehr geplant ist. */
export type Phase = { kind: 'schule' | 'arbeit' | 'urlaub'; from: string; to: string | null };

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

/** Eingetragener Urlaub, was aneinandergrenzt oder sich überschneidet zusammengefasst. */
export function vacations(cal: CalData): { from: string; to: string }[] {
  const out: { from: string; to: string }[] = [];
  for (const e of cal.events.filter((x) => x.art === 'urlaub').sort((a, b) => a.start.localeCompare(b.start))) {
    const last = out[out.length - 1];
    if (last && e.start <= plusDays(last.to, 1)) { if (e.end > last.to) last.to = e.end; } else out.push({ from: e.start, to: e.end });
  }
  return out;
}

/** Nimmt den Urlaub aus einer Arbeitsphase heraus. Reine Wochenenden zählen nicht, und in der Schulzeit bleibt es bei der Schule. */
function withVacation(p: Phase, off: { from: string; to: string }[], land: string | null): Phase[] {
  const out: Phase[] = [];
  // Freie Tage am Rand gehören noch dazu: Urlaub bis Sonntag endet am Sonntag, auch wenn am Montag Schule ist.
  const min = plusDays(next(p.from, land, -1), 1), max = p.to && plusDays(next(p.to, land, 1), -1);
  let cur = p.from;
  for (const v of off) {
    const from = v.from > min ? v.from : min, to = max && v.to > max ? max : v.to;
    if (from > to) continue;
    const first = isFree(from, land) ? next(from, land, 1) : from;
    if (first > to) continue;
    const before = next(first, land, -1);
    if (before >= cur) out.push({ kind: 'arbeit', from: cur, to: before });
    out.push({ kind: 'urlaub', from, to });
    cur = next(to, land, 1);
  }
  if (!p.to || cur <= p.to) out.push({ kind: 'arbeit', from: cur, to: p.to });
  return out;
}

/** Schule und Arbeit im Wechsel, dazwischen Urlaub. Wochenenden und Feiertage unterbrechen einen Schulblock nicht. */
export function phases(cal: CalData): Phase[] {
  const { land } = cal, out: Phase[] = [];
  for (const d of schoolDays(cal)) {
    const last = out[out.length - 1];
    if (last && next(last.to!, land, 1) >= d) last.to = d;
    else out.push({ kind: 'schule', from: d, to: d });
  }
  const work = cal.events.filter((e) => e.art === 'einsatz'), begin = work.map((e) => e.start).sort()[0];
  const all: Phase[] = [];
  const add = (from: string, to: string | null) => { if (!to || from <= to) all.push(...withVacation({ kind: 'arbeit', from, to }, vacations(cal), land)); };
  const first = begin && (isFree(begin, land) ? next(begin, land, 1) : begin);
  // Noch keine Berufsschule eingetragen: Dann gilt nur der Praxiseinsatz selbst.
  if (!out.length) { if (first) { const end = work.map((e) => e.end).sort().pop()!; add(first, isFree(end, land) ? next(end, land, -1) : end); } return all; }
  if (first && begin < out[0].from) add(first, next(out[0].from, land, -1));
  out.forEach((s, i) => {
    const after = out[i + 1];
    all.push(s);
    add(next(s.to!, land, 1), after ? next(after.from, land, -1) : null);
  });
  return all;
}

export const phaseAt = (list: Phase[], day: string) => list.find((p) => p.from <= day && (p.to == null || day <= p.to)) ?? null;
export const nextPhase = (list: Phase[], day: string) => list.find((p) => p.from > day) ?? null;
/** Wo gerade gearbeitet wird. */
export const placeAt = (cal: CalData, day: string) => cal.events.find((e) => e.art === 'einsatz' && e.start <= day && day <= e.end) ?? null;

/** Der Ort dazu. Steht für den Tag keiner fest, gilt der letzte bekannte weiter, bis ein neuer eingetragen ist. */
function placeOf(cal: CalData, art: Art, day: string): string {
  const list = cal.events.filter((e) => e.art === art && e.place && e.start <= day).sort((a, b) => a.start.localeCompare(b.start));
  return (list.filter((e) => day <= e.end).pop() ?? list.pop())?.place ?? '';
}

export type DayKind = { kind: 'schule' | 'arbeit' | 'urlaub'; text: string; place: string };
const NAMES = { schule: 'Berufsschule', arbeit: 'Arbeit', urlaub: 'Urlaub' };
const wholeDay = (cal: CalData, day: string) => cal.events.find((e) => (e.art === 'seminar' || e.art === 'pruefung') && e.from == null && !e.rule && e.start <= day && day <= e.end);
/** Was an dem Tag ist: Berufsschule, Urlaub, Arbeit oder nichts davon. Ganztägige Seminare ersetzen die Arbeit im Betrieb. */
export function dayKind(cal: CalData, list: Phase[], school: Set<string>, day: string): DayKind | null {
  const of = (kind: DayKind['kind'], place: string): DayKind => ({ kind, text: [NAMES[kind], place].filter(Boolean).join(', '), place });
  if (school.has(day)) return of('schule', placeOf(cal, 'schule', day));
  if (vacations(cal).some((v) => v.from <= day && day <= v.to)) return of('urlaub', '');
  if (isFree(day, cal.land) || phaseAt(list, day)?.kind !== 'arbeit' || wholeDay(cal, day)) return null;
  return of('arbeit', placeOf(cal, 'einsatz', day));
}

export type Look = 'schule' | 'arbeit' | 'seminar' | 'pruefung' | 'urlaub';
export const LOOKS: { id: Look; name: string }[] = [{ id: 'schule', name: 'Berufsschule' }, { id: 'arbeit', name: 'Arbeit' }, { id: 'seminar', name: 'Seminar' }, { id: 'pruefung', name: 'Prüfung' }, { id: 'urlaub', name: 'Urlaub' }];
/** Womit ein Tag im Kalender getönt ist. Prüfung und Seminar gehen vor, auch wenn sie nur ein paar Stunden dauern. */
export function dayLooks(cal: CalData, days: string[]): Record<string, Look> {
  const out: Record<string, Look> = {}, list = phases(cal), school = new Set(schoolDays(cal));
  if (!days.length) return out;
  const special = occurrences(cal.events.filter((e) => e.art === 'seminar' || e.art === 'pruefung'), days[0], days[days.length - 1]);
  for (const d of days) {
    const on = special.filter((o) => o.start <= d && d <= o.end), look = on.some((o) => o.ev.art === 'pruefung') ? 'pruefung' : on.length ? 'seminar' : dayKind(cal, list, school, d)?.kind;
    // Ein Feiertag mitten im Schulblock ist frei.
    if (look && !(look === 'schule' && holiday(d, cal.land))) out[d] = look;
  }
  return out;
}

/** Kopf der Karte „Arbeit“ auf Start. */
export type WorkDay = { kind: DayKind['kind'] | 'termin' | 'frei'; title: string; place: string; sub: string };
export function workDay(cal: CalData, list: Phase[], school: Set<string>, day: string): WorkDay | null {
  const kind = dayKind(cal, list, school, day);
  if (kind && kind.kind !== 'urlaub') return { kind: kind.kind, title: NAMES[kind.kind], place: kind.place, sub: '' };
  const whole = kind ? undefined : wholeDay(cal, day);
  if (whole) return { kind: 'termin', title: whole.art === 'pruefung' ? 'Prüfung' : 'Seminar', place: whole.place, sub: '' };
  let after = '';
  for (let d = plusDays(day, 1), i = 0; i < 120 && !after; d = plusDays(d, 1), i++) {
    const k = dayKind(cal, list, school, d), w = k ? undefined : wholeDay(cal, d);
    if (k?.kind === 'urlaub' || (!k && !w)) continue;
    const what = w ? (w.art === 'pruefung' ? 'Prüfung' : 'Seminar') : k!.kind === 'arbeit' ? (list[0]?.from <= day ? 'wieder Arbeit' : 'Arbeit') : NAMES[k!.kind];
    after = `${i === 0 ? 'Morgen' : `${w ? 'Am' : 'Ab'} ${longDay(d)}`} ${what}.`;
  }
  if (kind) {
    const v = vacations(cal).find((x) => x.from <= day && day <= x.to)!;
    return { kind: 'urlaub', title: NAMES.urlaub, place: '', sub: [v.to === day ? 'Heute ist dein letzter Urlaubstag.' : `Noch bis ${longDay(v.to)}.`, after].filter(Boolean).join(' ') };
  }
  return after ? { kind: 'frei', title: 'Heute frei', place: '', sub: after } : null;
}

/* ---------- Nachrichten zum Wechsel ---------- */
export type Notice = { id: string; date: string; at: number; title: string };
const EVENING = 18 * 60, MORNING = 7 * 60;
/** Nur zum Wechsel: am Abend vor dem ersten Tag und am Morgen des letzten Tages. Fällt beides auf einen Tag, gibt es eine Nachricht. */
export function notices(list: Phase[]): Notice[] {
  const out: Notice[] = [];
  list.forEach((p, i) => {
    // Der Urlaub meldet sich nicht selbst: Das tun der letzte Tag davor und der Abend vor dem ersten Tag danach.
    if (p.kind === 'urlaub') return;
    const school = p.kind === 'schule', before = plusDays(p.from, -1), prev = list[i - 1], after = list[i + 1];
    // War am Tag davor noch der letzte Tag der anderen Phase, sagt dessen Nachricht schon alles.
    if (!prev || prev.kind === 'urlaub' || prev.to !== before) out.push({ id: `wechsel-${p.from}-ab`, date: before, at: EVENING, title: school ? 'Ab morgen hast du Berufsschule' : `Ab morgen hast du ${prev ? 'wieder ' : ''}Arbeit` });
    if (!p.to) return;
    const direct = after?.from === plusDays(p.to, 1);
    out.push({ id: `wechsel-${p.to}-ende`, date: p.to, at: MORNING, title: after?.kind === 'urlaub'
      ? `Letzter ${school ? 'Berufsschultag' : 'Arbeitstag'} vor deinem Urlaub`
      : school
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
