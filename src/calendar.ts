// Kalender: Rechenlogik ohne React Native, damit sie sich einzeln testen lässt.
// Tage werden als fortlaufende Zahl gerechnet. So spielt die Zeitumstellung keine Rolle.
import { MAX_CENTS, MONTHS, longDay, uid, type Entry } from './logic';
import { ALL_DAYS, DAY_SHORT, sortDays } from './habits';

export type CatId = 'privat' | 'arbeit' | 'familie' | 'gesund' | 'freizeit' | 'geburtstag';
export const CATS: { id: CatId; name: string }[] = [
  { id: 'privat', name: 'Privat' },
  { id: 'arbeit', name: 'Arbeit' },
  { id: 'gesund', name: 'Gesundheit' },
  { id: 'familie', name: 'Familie' },
  { id: 'freizeit', name: 'Freizeit' },
  { id: 'geburtstag', name: 'Geburtstag' },
];
export const catName = (id: CatId) => CATS.find((c) => c.id === id)?.name ?? '';
/** Was zur Ausbildung gehört. Solche Termine stehen im eigenen Kalender „Ausbildung“. */
export type Art = 'schule' | 'seminar' | 'pruefung' | 'einsatz' | 'urlaub' | 'sonst';
export const ARTS: { id: Art; name: string }[] = [
  { id: 'schule', name: 'Berufsschule' }, { id: 'seminar', name: 'Seminar' }, { id: 'pruefung', name: 'Prüfung' }, { id: 'einsatz', name: 'Praxiseinsatz' }, { id: 'urlaub', name: 'Urlaub' }, { id: 'sonst', name: 'Ausbildung' },
];
export const labelOf = (ev: CalEvent) => ev.tag ?? ARTS.find((a) => a.id === ev.art)?.name ?? catName(ev.cat);

export type Freq = 'day' | 'week' | 'month' | 'year';
export type Rule = {
  freq: Freq;
  every: number; // alle 1, 2, 3 … Tage, Wochen, Monate, Jahre
  days: number[]; // nur wöchentlich: 0 = Sonntag … 6 = Samstag
  nth: boolean; // nur monatlich: „am 2. Dienstag“ statt „am 14.“
  until: string | null; // letzter möglicher Tag
};
export type CalEvent = {
  id: string;
  title: string;
  cat: CatId;
  start: string; // JJJJ-MM-TT
  end: string; // letzter Tag
  from: number | null; // Minuten seit Mitternacht am ersten Tag, null = ganztägig
  to: number | null; // Minuten seit Mitternacht am letzten Tag
  rule: Rule | null;
  skip: string[]; // ausgelassene Tage einer Serie
  place: string;
  note: string;
  cost: number; // geplante Kosten in Cent, 0 = keine
  env: string | null; // Umschlag für die Kosten
  art?: Art; // nur im Kalender „Ausbildung“
  /** Nur bei Einträgen, die aus einem anderen Bereich stammen und hier bloß mit angezeigt werden (siehe derived.ts). */
  kind?: 'task' | 'bill' | 'debt' | 'plan';
  tag?: string; // steht statt der Kategorie da, z. B. „Rechnung“
  first?: string; // vorher zeigt die Serie nichts an
};
export type Draft = Omit<CalEvent, 'id' | 'skip' | 'kind' | 'tag' | 'first'>;
/** Was außer den Terminen im Kalender steht. */
export type Show = { holidays: boolean; habits: boolean; spending: boolean; tasks: boolean; bills: boolean; plans: boolean };
/** focus: worum es in einem Monat geht („2027-01“). land: Kürzel des Bundeslands für die Feiertage.
 *  remind: woran außer den Terminen noch erinnert wird. handed: Erinnerungen, die schon im Kalender des iPhones stehen, mit ihrem damaligen Stand (siehe reminders.ts). */
/** eve: Termine am Abend vorher, hour: 1 Stunde vorher, work: Berufsschule, Arbeit, Seminare und Prüfungen. */
export type Remind = { tasks: boolean; bills: boolean; eve: boolean; hour: boolean; work: boolean };
export type CalData = { events: CalEvent[]; show: Show; focus: Record<string, string>; land: string | null; remind: Remind; handed: Record<string, string> };
/** Ein Vorkommen: bei Serien gibt es je Termin viele, sonst genau eins. */
export type Occ = { ev: CalEvent; start: string; end: string; key: string };
export type Scope = 'one' | 'following' | 'all';

export const emptyCalendar = (): CalData => ({
  events: [], show: { holidays: true, habits: true, spending: true, tasks: true, bills: true, plans: true }, focus: {}, land: null, remind: { tasks: true, bills: true, eve: true, hour: true, work: true }, handed: {},
});

/* ---------- Tage ---------- */
export const dayNum = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
export const numDay = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10);
export const plusDays = (s: string, n: number) => numDay(dayNum(s) + n);
const wd = (n: number) => (((n + 4) % 7) + 7) % 7; // 1.1.1970 war ein Donnerstag
export const weekday = (s: string) => wd(dayNum(s));
export const monday = (s: string) => { const n = dayNum(s); return numDay(n - ((wd(n) + 6) % 7)); };
const monthLen = (idx: number) => new Date(Date.UTC(Math.floor(idx / 12), (idx % 12) + 1, 0)).getUTCDate();
const monthIdx = (s: string) => +s.slice(0, 4) * 12 + +s.slice(5, 7) - 1;
const inMonth = (idx: number, day: number) => Date.UTC(Math.floor(idx / 12), idx % 12, day) / 864e5;

/** Verschiebt um Monate und bleibt im Zielmonat (31. Januar + 1 = 28. Februar). */
export function plusMonths(s: string, by: number): string {
  const idx = monthIdx(s) + by;
  return numDay(inMonth(idx, Math.min(+s.slice(8, 10), monthLen(idx))));
}

/** Volle Wochen von Montag bis Sonntag, die den Monat enthalten. */
export function monthWeeks(y: number, m: number): string[][] {
  const first = inMonth(y * 12 + m, 1), last = first + monthLen(y * 12 + m) - 1;
  const out: string[][] = [];
  for (let n = first - ((wd(first) + 6) % 7); n <= last; n += 7) out.push(Array.from({ length: 7 }, (_, i) => numDay(n + i)));
  return out;
}

/** Kalenderwoche nach ISO 8601. */
export function isoWeek(s: string): number {
  const thursday = dayNum(monday(s)) + 3;
  const jan1 = dayNum(numDay(thursday).slice(0, 4) + '-01-01');
  return Math.floor((thursday - jan1) / 7) + 1;
}

/** Der wievielte Wochentag im Monat (1–4), 5 steht für den letzten. */
export const nthOf = (s: string) => Math.ceil(+s.slice(8, 10) / 7);

/* ---------- Vorkommen ---------- */
/** Anfangstage zwischen a und b. Springt direkt an die Stelle, statt die Serie von vorn zu zählen. */
function starts(ev: CalEvent, a: number, b: number): number[] {
  const s = dayNum(ev.start), r = ev.rule;
  if (!r) return s >= a && s <= b ? [s] : [];
  const lo = Math.max(a, s, ev.first ? dayNum(ev.first) : s), hi = r.until ? Math.min(b, dayNum(r.until)) : b;
  const out: number[] = [];
  if (lo > hi) return out;
  const add = (n: number) => { if (n >= lo && n <= hi && !(ev.skip.length && ev.skip.includes(numDay(n)))) out.push(n); };
  if (r.freq === 'day') {
    for (let n = s + Math.ceil((lo - s) / r.every) * r.every; n <= hi; n += r.every) add(n);
  } else if (r.freq === 'week') {
    const step = 7 * r.every, base = s - ((wd(s) + 6) % 7);
    const offsets = (r.days.length ? sortDays(r.days) : [wd(s)]).map((d) => (d + 6) % 7);
    for (let w = base + Math.max(0, Math.floor((lo - base) / step)) * step; w <= hi; w += step) for (const o of offsets) add(w + o);
  } else {
    const step = r.freq === 'year' ? 12 * r.every : r.every, base = monthIdx(ev.start), day = +ev.start.slice(8, 10);
    for (let i = base + Math.max(0, Math.floor((monthIdx(numDay(lo)) - base) / step)) * step; ; i += step) {
      const first = inMonth(i, 1);
      if (first > hi) break;
      const len = monthLen(i);
      if (r.freq === 'month' && r.nth) {
        let d = 1 + ((wd(s) - wd(first) + 7) % 7) + (nthOf(ev.start) - 1) * 7;
        if (d > len) d -= 7;
        add(first + d - 1);
      } else add(first + Math.min(day, len) - 1); // Den 31. gibt es nicht immer: dann der letzte Tag.
    }
  }
  return out;
}

/** Tage einer Regel zwischen zwei Tagen (einschließlich), auch für Aufgaben und Rechnungen. */
export const daysOf = (r: Pick<CalEvent, 'start' | 'rule' | 'skip'>, from: string, to: string) => starts(r as CalEvent, dayNum(from), dayNum(to)).map(numDay);

const span = (ev: Pick<CalEvent, 'start' | 'end'>) => dayNum(ev.end) - dayNum(ev.start);
const occ = (ev: CalEvent, n: number): Occ => ({ ev, start: numDay(n), end: numDay(n + span(ev)), key: `${ev.id}@${numDay(n)}` });
/** Ein bestimmtes Vorkommen. null, wenn es an dem Tag keines (mehr) gibt. */
export function occAt(ev: CalEvent, start: string): Occ | null {
  const n = dayNum(start);
  return starts(ev, n, n).length ? occ(ev, n) : null;
}

const order = (a: Occ, b: Occ) =>
  a.start.localeCompare(b.start) || (a.ev.from ?? -1) - (b.ev.from ?? -1) || b.end.localeCompare(a.end) || a.ev.title.localeCompare(b.ev.title, 'de');

/** Alles, was zwischen den beiden Tagen (einschließlich) stattfindet, nach Zeit sortiert. */
export function occurrences(events: CalEvent[], from: string, to: string): Occ[] {
  const a = dayNum(from), b = dayNum(to), out: Occ[] = [];
  for (const ev of events) for (const n of starts(ev, a - span(ev), b)) out.push(occ(ev, n));
  return out.filter((o) => lastDay(o) >= from).sort(order);
}

/** Letzter Tag, an dem man den Termin sieht: Bis Mitternacht zählt der nächste Tag nicht mit. */
export const lastDay = (o: Occ) => (o.ev.to === 0 && o.end > o.start ? plusDays(o.end, -1) : o.end);

export function byDay(occs: Occ[], from: string, to: string): Record<string, Occ[]> {
  const out: Record<string, Occ[]> = {};
  for (const o of occs) {
    const last = lastDay(o) < to ? lastDay(o) : to;
    for (let d = o.start > from ? o.start : from; d <= last; d = plusDays(d, 1)) (out[d] ??= []).push(o);
  }
  // An Folgetagen beginnt ein mehrtägiger Termin um Mitternacht.
  for (const d in out) out[d].sort((a, b) => (a.start < d ? -1 : a.ev.from ?? -1) - (b.start < d ? -1 : b.ev.from ?? -1));
  return out;
}

/** Minuten eines Termins an einem Tag, für den Tagesplan. */
export const minutesOn = (o: Occ, day: string): [number, number] => [day === o.start ? o.ev.from ?? 0 : 0, day === o.end ? o.ev.to ?? 1440 : 1440];
/** Ganztägig oder mindestens 24 Stunden lang: steht oben statt im Stundenplan. */
export const isBanner = (o: Occ) => o.ev.from == null || span(o) * 1440 + (o.ev.to ?? 0) - o.ev.from >= 1440;
/** Ob der Termin zu diesem Zeitpunkt vorbei ist. */
export const isOver = (o: Occ, today: string, minute: number) => o.end < today || (o.end === today && o.ev.to != null && o.ev.to <= minute);

/** Verteilt überlappende Termine eines Tages auf Spalten nebeneinander. */
export function columns(occs: Occ[], day: string, min = 30): { o: Occ; a: number; b: number; col: number; cols: number }[] {
  const items = occs.map((o) => { const [a, b] = minutesOn(o, day); return { o, a: Math.min(a, 1440 - min), b: Math.max(b, Math.min(a, 1440 - min) + min), col: 0, cols: 1 }; })
    .sort((x, y) => x.a - y.a || y.b - x.b);
  let group: typeof items = [], ends: number[] = [], until = -1;
  const close = () => { for (const i of group) i.cols = ends.length; group = []; ends = []; };
  for (const i of items) {
    if (i.a >= until) { close(); until = -1; }
    const free = ends.findIndex((e) => e <= i.a);
    i.col = free < 0 ? ends.length : free;
    ends[i.col] = i.b;
    until = Math.max(until, i.b);
    group.push(i);
  }
  close();
  return items;
}

/** Verteilt Termine einer Woche auf Zeilen, damit mehrtägige als durchgehender Balken stehen. a und b sind Spalten 0–6. */
export function lanes(occs: Occ[], week: string[]): { o: Occ; lane: number; a: number; b: number; begins: boolean; ends: boolean }[] {
  const first = dayNum(week[0]), used: number[] = [];
  return occs
    .map((o) => ({ o, s: dayNum(o.start) - first, e: dayNum(lastDay(o)) - first }))
    .filter((x) => x.e >= 0 && x.s < week.length)
    .sort((x, y) => Math.max(0, x.s) - Math.max(0, y.s) || y.e - x.e || order(x.o, y.o))
    .map(({ o, s, e }) => {
      const a = Math.max(0, s), b = Math.min(week.length - 1, e);
      let lane = used.findIndex((end) => end < a);
      if (lane < 0) lane = used.length;
      used[lane] = b;
      return { o, lane, a, b, begins: s >= 0, ends: e < week.length };
    });
}

/** Tägliches stünde auf jedem Feld und verdeckte alles andere. Es steht nur unten beim Tag. */
const isDaily = (e: CalEvent) => e.kind === 'task' && !!e.rule && e.rule.every === 1 && (e.rule.freq === 'day' || e.rule.days.length > 4);
export const isLong = (o: Occ) => lastDay(o) > o.start;
/** Was im Monat auf dem Feld eines Tages steht: erst die Termine nach Uhrzeit, dann Reisen, zuletzt Aufgaben und Rechnungen. Mehrtägiges ist ein Balken und fehlt hier. */
export function dayNotes(list: Occ[]): Occ[] {
  const rank = (o: Occ) => (!o.ev.kind ? 0 : o.ev.kind === 'plan' ? 1 : 2);
  return list.filter((o) => !isLong(o) && !isDaily(o.ev)).sort((a, b) => rank(a) - rank(b) || order(a, b));
}

/* ---------- Ändern ---------- */
/** Bringt Anfang und Regel in Einklang: Eine Serie beginnt an ihrem ersten echten Termin. */
function tidy(ev: CalEvent): CalEvent {
  const e = ev.from == null ? { ...ev, to: null } : ev;
  if (!e.rule) return { ...e, skip: [] };
  const rule: Rule = { ...e.rule, days: e.rule.freq === 'week' ? sortDays(e.rule.days.length ? e.rule.days : [weekday(e.start)]) : [], nth: e.rule.freq === 'month' && e.rule.nth };
  const s = dayNum(e.start), n = rule.freq === 'week' ? Array.from({ length: 7 }, (_, i) => s + i).find((x) => rule.days.includes(wd(x))) ?? s : s;
  return { ...e, rule, start: numDay(n), end: numDay(n + span(e)) };
}
export const newEvent = (d: Draft): CalEvent => tidy({ ...d, title: d.title.trim(), place: d.place.trim(), note: d.note.trim(), id: uid(), skip: [] });
export const addEvent = (list: CalEvent[], d: Draft) => [...list, newEvent(d)];

/** Eine Serie, von der nach dem Auslassen und Kürzen nichts übrig ist, fällt weg. */
const alive = (e: CalEvent) => !e.rule?.until || starts(e, dayNum(e.start), dayNum(e.rule.until)).length > 0;
const isFirst = (e: CalEvent, at: string) => starts(e, dayNum(e.start), dayNum(at) - 1).length === 0;
const put = (list: CalEvent[], id: string, next: CalEvent[]) => list.flatMap((e) => (e.id === id ? next : [e])).filter(alive);

/**
 * Übernimmt eine Änderung. „at“ ist der Tag des Vorkommens, das bearbeitet wurde.
 * „move“ sagt, wie die Verknüpfung einer Ausgabe mit dem Termin danach heißt.
 */
export function editEvent(list: CalEvent[], id: string, at: string, d: Draft, scope: Scope): { events: CalEvent[]; key: { id: string; at: string }; move: (key: string) => string } {
  const old = list.find((e) => e.id === id);
  if (!old) return { events: list, key: { id, at }, move: (k) => k };
  const by = dayNum(d.start) - dayNum(at);
  // Bei „Mo und Mi“ wandert nur der bearbeitete Wochentag. Der andere bleibt, außer es geht um ganze Wochen.
  const weekly = old.rule?.freq === 'week' && d.rule?.freq === 'week', weeks = Math.trunc(by / 7) * 7;
  const shifted = (day: string) => plusDays(day, weekly && weekday(day) !== weekday(at) ? weeks : by);
  const mapped = (nid: string, from: string, to: string | null = null) => (k: string) => {
    const [kid, day] = k.split('@');
    return kid === id && day >= from && (to == null || day <= to) ? `${nid}@${shifted(day)}` : k;
  };
  if (old.rule && scope === 'one') {
    const one = newEvent({ ...d, rule: null });
    return { events: put(list, id, [{ ...old, skip: [...old.skip, at].sort() }, one]), key: { id: one.id, at: one.start }, move: mapped(one.id, at, at) };
  }
  if (old.rule && scope === 'following' && !isFirst(old, at)) {
    const next = { ...newEvent(d), skip: d.rule ? old.skip.filter((x) => x > at).map(shifted) : [] };
    const before: CalEvent = { ...old, rule: { ...old.rule, until: plusDays(at, -1) } };
    return { events: put(list, id, [before, next]), key: { id: next.id, at: next.start }, move: mapped(next.id, at) };
  }
  // Alle: Die ganze Serie wandert um so viele Tage wie das bearbeitete Vorkommen.
  const start = !old.rule || !d.rule ? d.start : plusDays(old.start, weekly ? weeks + Math.min(0, by - weeks) : by);
  const next = tidy({ ...newEvent(d), id, start, end: plusDays(start, span(d)), skip: old.skip.map(shifted) });
  const day = plusDays(at, by);
  return { events: put(list, id, [next]), key: { id, at: nearest(next, day).start }, move: mapped(id, '') };
}

export function removeEvent(list: CalEvent[], id: string, at: string, scope: Scope): CalEvent[] {
  const e = list.find((x) => x.id === id);
  if (!e) return list;
  if (!e.rule || scope === 'all' || (scope === 'following' && isFirst(e, at))) return list.filter((x) => x.id !== id);
  return put(list, id, [scope === 'one' ? { ...e, skip: [...e.skip, at].sort() } : { ...e, rule: { ...e.rule, until: plusDays(at, -1) } }]);
}

export const sameRule = (a: Rule | null, b: Rule | null) =>
  a === b || (!!a && !!b && a.freq === b.freq && a.every === b.every && a.until === b.until && a.nth === b.nth && sortDays(a.days).join() === sortDays(b.days).join());

/* ---------- Ausgaben ---------- */
/** Schlüssel aller Vorkommen, zu denen schon eine Ausgabe erfasst ist. */
export const paidKeys = (entries: Entry[]) => new Set(entries.flatMap((e) => (e.ev ? [e.ev] : [])));
/** Geplante Kosten im Zeitraum, die noch nicht als Ausgabe erfasst sind. */
export const plannedCost = (occs: Occ[], paid: Set<string>) => occs.reduce((a, o) => a + (paid.has(o.key) ? 0 : o.ev.cost), 0);

/* ---------- Suche ---------- */
/** Nächstes Vorkommen ab dem Tag, sonst das letzte davor. */
export function nearest(ev: CalEvent, day: string): Occ {
  const n = dayNum(day), r = ev.rule;
  if (!r) return occ(ev, dayNum(ev.start));
  const reach = { day: 1, week: 7, month: 31, year: 366 }[r.freq] * r.every * (ev.skip.length + 1) + 31;
  const from = Math.max(n - span(ev), dayNum(ev.start));
  const next = starts(ev, from, from + reach)[0];
  if (next != null) return occ(ev, next);
  const until = r.until ? dayNum(r.until) : n;
  return occ(ev, starts(ev, until - reach, until).pop() ?? dayNum(ev.start));
}
/** Sucht in Titel, Ort, Notiz und Kategorie. Kommende zuerst, dann vergangene. Jede Serie steht einmal da. */
export function searchEvents(events: CalEvent[], query: string, today: string): Occ[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits = events
    .filter((e) => { const text = [e.title, e.place, e.note, labelOf(e)].join(' ').toLowerCase(); return words.every((w) => text.includes(w)); })
    .map((e) => nearest(e, today));
  const past = (o: Occ) => lastDay(o) < today;
  return [...hits.filter((o) => !past(o)).sort(order), ...hits.filter(past).sort(order).reverse()];
}

/* ---------- Texte ---------- */
const pad = (n: number) => String(n).padStart(2, '0');
export const clock = (min: number) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;
export const shortDay = (s: string) => `${DAY_SHORT[weekday(s)]}, ${+s.slice(8, 10)}. ${shortMonth(+s.slice(5, 7) - 1)}`;
export const shortMonth = (m: number) => (MONTHS[m].length > 4 ? MONTHS[m].slice(0, 3) + '.' : MONTHS[m]);
/** „heute“, „morgen“, „gestern“ oder leer. */
export const relDay = (s: string, today: string) => ({ '-1': 'Gestern', '0': 'Heute', '1': 'Morgen' })[String(dayNum(s) - dayNum(today))] ?? '';
const withYear = (s: string, today: string) => longDay(s) + (s.slice(0, 4) !== today.slice(0, 4) ? ` ${s.slice(0, 4)}` : '');

/** Uhrzeit eines Termins an einem Tag: „14:00 bis 15:00“, „ab 20:00“, „bis 10:00“, „ganztägig“. */
export function timeOn(o: Occ, day: string): string {
  const { from, to } = o.ev;
  if (from == null || to == null) return 'ganztägig';
  if (o.start === lastDay(o)) return from === to ? clock(from) : `${clock(from)} bis ${clock(to)}`;
  if (day === o.start) return `ab ${clock(from)}`;
  return day === lastDay(o) ? `bis ${clock(to)}` : 'ganztägig';
}
/** Ausführlich für die Einzelansicht. */
export function whenText(o: Occ, today: string): string {
  const { from, to } = o.ev;
  const one = o.start === lastDay(o);
  if (from == null || to == null) return one ? `${withYear(o.start, today)}, ganztägig` : `${withYear(o.start, today)} bis ${withYear(o.end, today)}`;
  if (one) return `${withYear(o.start, today)}\n${from === to ? clock(from) : `${clock(from)} bis ${clock(to)}`} Uhr`;
  return `${withYear(o.start, today)}, ${clock(from)}\u00A0Uhr\nbis ${withYear(o.end, today)}, ${clock(to)}\u00A0Uhr`;
}
export const nthText = (start: string) => `${nthOf(start) > 4 ? 'letzten' : nthOf(start) + '.'} ${longDay(start).split(',')[0]}`;
export function ruleText(r: Rule, start: string): string {
  const n = r.every, day = +start.slice(8, 10);
  const days = sortDays(r.days);
  const on = days.length === 7 ? '' : ' am ' + days.map((d) => DAY_SHORT[d]).join(', ');
  const text =
    r.freq === 'day' ? (n === 1 ? 'Jeden Tag' : `Alle ${n} Tage`)
    : r.freq === 'week' ? (n === 1 ? 'Jede Woche' : `Alle ${n} Wochen`) + on
    : r.freq === 'month' ? (n === 1 ? 'Jeden Monat' : `Alle ${n} Monate`) + ` am ${r.nth ? nthText(start) : day + '.'}`
    : (n === 1 ? 'Jedes Jahr' : `Alle ${n} Jahre`) + ` am ${day}. ${MONTHS[+start.slice(5, 7) - 1]}`;
  return text + (r.until ? `, bis ${+r.until.slice(8, 10)}. ${MONTHS[+r.until.slice(5, 7) - 1]} ${r.until.slice(0, 4)}` : '');
}

/* ---------- Feiertage ---------- */
/** Ostersonntag nach Gauß/Butcher. */
export function easter(y: number): number {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const x = h + l - 7 * m + 114;
  return Date.UTC(y, Math.floor(x / 31) - 1, (x % 31) + 1) / 864e5;
}
export const LANDS: [string, string][] = [
  ['BW', 'Baden-Württemberg'], ['BY', 'Bayern'], ['BE', 'Berlin'], ['BB', 'Brandenburg'], ['HB', 'Bremen'], ['HH', 'Hamburg'], ['HE', 'Hessen'], ['MV', 'Mecklenburg-Vorpommern'],
  ['NI', 'Niedersachsen'], ['NW', 'Nordrhein-Westfalen'], ['RP', 'Rheinland-Pfalz'], ['SL', 'Saarland'], ['SN', 'Sachsen'], ['ST', 'Sachsen-Anhalt'], ['SH', 'Schleswig-Holstein'], ['TH', 'Thüringen'],
];
const holidayYears = new Map<string, Record<string, string>>();
/** Nur die Feiertage, die in ganz Deutschland gelten. */
export const NATIONWIDE = '-';
/** Bundesland, solange keins gewählt ist. */
export const HOME_LAND = 'HE';
/** Feiertage eines Bundeslands. null: keins gewählt, dann gilt HOME_LAND. */
export function holiday(day: string, chosen: string | null = null): string | undefined {
  const land = chosen ?? HOME_LAND, y = +day.slice(0, 4), key = y + land;
  let list = holidayYears.get(key);
  if (!list) {
    const o = easter(y), out: Record<string, string> = {};
    // 2008 fielen Himmelfahrt und der 1. Mai zusammen: Dann stehen beide da.
    const add = (d: string, name: string, lands?: string) => { if (!lands || lands.split(' ').includes(land)) out[d] = out[d] ? `${out[d]}, ${name}` : name; };
    add(`${y}-01-01`, 'Neujahr');
    add(`${y}-01-06`, 'Heilige Drei Könige', 'BW BY ST');
    add(`${y}-03-08`, 'Internationaler Frauentag', y >= 2023 ? 'BE MV' : y >= 2019 ? 'BE' : '-');
    add(numDay(o - 2), 'Karfreitag');
    // In Hessen sind alle Sonntage gesetzliche Feiertage, diese beiden haben einen Namen.
    add(numDay(o), 'Ostersonntag', 'BB HE');
    add(numDay(o + 1), 'Ostermontag');
    add(`${y}-05-01`, 'Tag der Arbeit');
    add(numDay(o + 39), 'Christi Himmelfahrt');
    add(numDay(o + 49), 'Pfingstsonntag', 'BB HE');
    add(numDay(o + 50), 'Pfingstmontag');
    add(numDay(o + 60), 'Fronleichnam', 'BW BY HE NW RP SL');
    add(`${y}-08-15`, 'Mariä Himmelfahrt', 'SL');
    add(`${y}-09-20`, 'Weltkindertag', y >= 2019 ? 'TH' : '-');
    add(`${y}-10-03`, 'Tag der Deutschen Einheit');
    add(`${y}-10-31`, 'Reformationstag', y >= 2018 ? 'BB HB HH MV NI SN ST SH TH' : 'BB MV SN ST TH');
    add(`${y}-11-01`, 'Allerheiligen', 'BW BY NW RP SL');
    // Der Mittwoch vor dem 23. November.
    const nov = dayNum(`${y}-11-22`);
    add(numDay(nov - ((wd(nov) + 4) % 7)), 'Buß- und Bettag', 'SN');
    // Einmalig in Berlin.
    if (y === 2025) add('2025-05-08', 'Tag der Befreiung', 'BE');
    if (y === 2028) add('2028-06-17', 'Jahrestag des Volksaufstands', 'BE');
    add(`${y}-12-25`, '1. Weihnachtstag');
    add(`${y}-12-26`, '2. Weihnachtstag');
    holidayYears.set(key, (list = out));
  }
  return list[day];
}

/* ---------- Prüfen und Zusammenführen ---------- */
/** Ein echtes Datum zwischen 1900 und 2199, nicht nur die richtige Form (kein 31. Februar). */
export const isDay = (v: unknown): v is string => typeof v === 'string' && /^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(v) && !isNaN(dayNum(v)) && numDay(dayNum(v)) === v;
const isMin = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 1440;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

export function cleanRule(r: any, start: string): Rule | null {
  if (!r || !['day', 'week', 'month', 'year'].includes(r.freq)) return null;
  return {
    freq: r.freq,
    every: Number.isInteger(r.every) && r.every >= 1 && r.every <= 99 ? r.every : 1,
    days: sortDays(Array.isArray(r.days) ? r.days : []),
    nth: r.nth === true,
    until: isDay(r.until) && r.until >= start ? r.until : null,
  };
}

/** Prüft gespeicherte oder eingelesene Daten und lässt Unbrauchbares weg. */
export function cleanCalendar(v: any): CalData {
  const out = emptyCalendar();
  if (!v || typeof v !== 'object') return out;
  for (const k of Object.keys(out.show) as (keyof Show)[]) if (v.show && v.show[k] === false) out.show[k] = false;
  for (const k of Object.keys(out.remind) as (keyof Remind)[]) if (v.remind && v.remind[k] === false) out.remind[k] = false;
  if (v.land === NATIONWIDE || LANDS.some(([k]) => k === v.land)) out.land = v.land;
  if (v.focus && typeof v.focus === 'object') for (const k of Object.keys(v.focus)) if (/^\d{4}-\d{2}$/.test(k) && text(v.focus[k], 200).trim()) out.focus[k] = text(v.focus[k], 200);
  if (v.handed && typeof v.handed === 'object') for (const k of Object.keys(v.handed)) if (typeof v.handed[k] === 'string') out.handed[k] = text(v.handed[k], 400);
  const seen = new Set<string>();
  for (const e of Array.isArray(v.events) ? v.events : []) {
    if (!e || typeof e.id !== 'string' || !e.id || /[@:]/.test(e.id) || seen.has(e.id) || typeof e.title !== 'string' || !isDay(e.start)) continue;
    const timed = isMin(e.from) && isMin(e.to);
    let end = isDay(e.end) && e.end >= e.start ? e.end : e.start;
    if (timed && end === e.start && e.to < e.from) end = plusDays(end, 1);
    seen.add(e.id);
    out.events.push(tidy({
      id: e.id, title: text(e.title, 200) || 'Ohne Titel', cat: CATS.some((c) => c.id === e.cat) ? e.cat : 'privat',
      start: e.start, end, from: timed ? e.from : null, to: timed ? e.to : null,
      rule: cleanRule(e.rule, e.start), skip: Array.isArray(e.skip) ? [...new Set<string>(e.skip.filter(isDay))].sort() : [],
      place: text(e.place, 300), note: text(e.note, 5000),
      cost: Number.isInteger(e.cost) && e.cost > 0 && e.cost <= MAX_CENTS ? e.cost : 0, env: typeof e.env === 'string' && e.env ? e.env : null,
      ...(ARTS.some((a) => a.id === e.art) ? { art: e.art } : {}),
    }));
  }
  return out;
}

/** Führt zwei Stände zusammen: Gleiche Termine kommen aus der Sicherung, alle anderen bleiben. */
export function mergeCalendar(current: CalData, incoming: CalData): CalData {
  const ids = new Set(incoming.events.map((e) => e.id));
  return { show: current.show, remind: current.remind, land: current.land ?? incoming.land, focus: { ...current.focus, ...incoming.focus }, handed: { ...incoming.handed, ...current.handed }, events: [...current.events.filter((e) => !ids.has(e.id)), ...incoming.events] };
}

export const WEEK = ALL_DAYS;
