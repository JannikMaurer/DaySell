// Konten: wie viel wo liegt, dazu Ein- und Ausgaben je Konto. Ohne React Native.
import { MAX_CENTS, type Entry } from './logic';
import { isDay, type CatId } from './calendar';

/** start: der eingetragene Stand in Cent, auch unter null. Er galt am Tag „since“ um „at“, alles danach wird dazugerechnet.
 *  parent: Unterkonto von diesem Konto, zum Beispiel das Tagesgeld bei derselben Bank. Es gibt nur eine Ebene. */
export type Account = { id: string; name: string; color: CatId; start: number; since: string; at: string; parent?: string };
/** Zum Anzeigen: name mit der Bank davor („Musterbank Tagesgeld“), short ohne, Farbe wie das Hauptkonto. */
export type Shown = Account & { short: string };
/** Eine Buchung ohne Umschlag. amount: Cent, unter null geht es ab. to: Umbuchung, dort kommt derselbe Betrag an.
 *  Beim Abhaken einer Rechnung heißt die Buchung wie der Haken: „id@JJJJ-MM“. So gibt es sie auf allen Geräten nur einmal. */
export type Move = { id: string; acc: string; amount: number; what: string; date: string; t: string; to?: string };

export const COLORS: { id: CatId; label: string }[] = [
  { id: 'privat', label: 'Pink' }, { id: 'freizeit', label: 'Orange' }, { id: 'gesund', label: 'Grün' }, { id: 'geburtstag', label: 'Türkis' }, { id: 'arbeit', label: 'Blau' }, { id: 'familie', label: 'Lila' },
];
export const BANKS = ['Sparkasse', 'Commerzbank', 'Deutsche Bank', 'Volksbank', 'ING', 'DKB', 'PayPal', 'Bargeld'];
export const SUBS = ['Tagesgeld', 'Flexgeld', 'Festgeld', 'Sparkonto', 'Depot', 'Kreditkarte'];
/** Farbe für ein neues Konto: eine, die noch frei ist. */
export const freeColor = (all: Account[]): CatId => { const list = all.filter((a) => !a.parent); return (COLORS.find((c) => !list.some((a) => a.color === c.id)) ?? COLORS[list.length % COLORS.length]).id; };

export const subsOf = <A extends Account>(list: A[], id: string) => list.filter((a) => a.parent === id);
/** Name eines Unterkontos ohne die Bank. Wer sie schon in den Namen geschrieben hat, soll sie nicht zweimal lesen. */
export const shortName = (bank: string, name: string) => (name.toLowerCase().startsWith(bank.toLowerCase() + ' ') ? name.slice(bank.length).trim() : '') || name;
/** Jedes Hauptkonto mit seinen Unterkonten dahinter, so benannt, dass man sie nicht verwechselt. */
export function labelled(list: Account[]): Shown[] {
  return list.filter((a) => !a.parent).flatMap((a) => [{ ...a, short: a.name }, ...subsOf(list, a.id).map((x) => { const short = shortName(a.name, x.name); return { ...x, name: `${a.name} ${short}`, short, color: a.color }; })]);
}
/** Name aus Sicht eines anderen Kontos: bei derselben Bank reicht der kurze. */
export function nearName(list: Shown[], id: string | undefined, seen: string | undefined): string {
  const a = list.find((x) => x.id === id), b = list.find((x) => x.id === seen), root = (x: Account) => x.parent ?? x.id;
  return !a ? '' : b && root(a) === root(b) ? a.short : a.name;
}
/** Ein Weg zum Lesen: „Tagesgeld → Musterbank → Beispielbank“. Die Bank steht nur dabei, wo sie sonst nicht zu sehen ist. */
export const stopNames = (list: Shown[], stops: string[]): string[] => stops.map((id, i) => {
  const a = list.find((x) => x.id === id), prev = list.find((x) => x.id === stops[i - 1]);
  return !a ? 'Gelöschtes Konto' : a.parent && (stops.includes(a.parent) || prev?.parent === a.parent) ? a.short : a.name;
});
export const wayText = (list: Shown[], stops: string[]) => stopNames(list, stops).join(' → ');
/** Der Weg einer Überweisung. Von einem Unterkonto zu einer anderen Bank geht es über die normalen Konten. */
export function routeOf(list: Account[], from: string, to: string): string[] {
  const root = (id: string) => list.find((a) => a.id === id)?.parent ?? id, a = root(from), b = root(to);
  return a === b ? [from, to] : [from, a, b, to].filter((x, i, l) => l.indexOf(x) === i);
}

/* Geht Geld über mehrere Konten, ist jeder Schritt eine eigene Buchung: „id~1“, „id~2“ und so weiter.
 * So stimmt jedes Konto für sich, und trotzdem gehört alles zusammen. */
const baseOf = (id: string) => id.replace(/~\d+$/, ''), stepOf = (id: string) => +(id.match(/~(\d+)$/)?.[1] ?? 0);
/** Eine Umbuchung entlang des Weges. amount: Cent über null. */
export function makeLegs(x: { id: string; stops: string[]; amount: number; what: string; date: string; t: string }): Move[] {
  const { id, stops, amount, ...rest } = x, base = baseOf(id), n = stops.length - 1;
  return stops.slice(0, -1).map((acc, i) => ({ ...rest, id: n > 1 ? `${base}~${i + 1}` : base, acc, amount: -amount, to: stops[i + 1], t: i ? new Date(Date.parse(x.t) + i).toISOString() : x.t }));
}
/** Alle Umbuchungen, die Schritte einer Überweisung zusammen. Passen sie nicht mehr aneinander, steht jeder für sich. */
export function transfers(moves: Move[]): Move[][] {
  const by = new Map<string, Move[]>();
  for (const m of moves) if (m.to) { const b = baseOf(m.id), l = by.get(b); if (l) l.push(m); else by.set(b, [m]); }
  return [...by.values()].flatMap((l) => {
    l.sort((a, b) => stepOf(a.id) - stepOf(b.id));
    return l.every((x, i) => !i || (x.acc === l[i - 1].to && x.amount === l[0].amount && x.date === l[0].date)) ? [l] : l.map((x) => [x]);
  });
}
/** Die ganze Überweisung zu einer Buchung. */
export const legsOf = (moves: Move[], m: Move): Move[] => (m.to ? transfers(moves.filter((x) => baseOf(x.id) === baseOf(m.id))).find((l) => l.some((x) => x.id === m.id)) : null) ?? [m];
export const stopsOf = (legs: Move[]): string[] => [...legs.map((l) => l.acc), ...legs.slice(-1).map((l) => l.to!)];

/** Für Rechnungen und Raten: Es wurde ausdrücklich kein Konto gewählt. */
export const NO_ACCOUNT = '-';

type Stamp = { date: string; t: string };
/** Ob etwas zum Stand dazukommt. Was vor dem eingetragenen Stand war, steckt darin schon. */
export const counts = (a: Account, x: Stamp, today: string) => x.date <= today && (x.date > a.since || (x.date === a.since && x.t > a.at));

/** Alles, was auf einem Konto passiert ist. amount: aus Sicht dieses Kontos. */
export type Line = { key: string; date: string; t: string; amount: number; what: string; /** Bei Umbuchungen das andere Konto. */ other?: string; entry?: Entry; move?: Move };
export function linesOf(id: string, moves: Move[], entries: Entry[]): Line[] {
  const out: Line[] = [];
  for (const e of entries) if (e.acc === id) out.push({ key: 'e' + e.id, date: e.date, t: e.t, amount: -e.amount, what: e.what, entry: e });
  for (const m of moves) {
    if (m.acc === id) out.push({ key: 'm' + m.id, date: m.date, t: m.t, amount: m.amount, what: m.what, move: m, ...(m.to ? { other: m.to } : {}) });
    else if (m.to === id) out.push({ key: 'm' + m.id, date: m.date, t: m.t, amount: -m.amount, what: m.what, move: m, other: m.acc });
  }
  return out;
}
export const newest = <X extends Stamp>(l: X[]): X[] => l.slice().sort((a, b) => (b.date + b.t).localeCompare(a.date + a.t));

/** Stand aller Konten in Cent. */
export function balances(accounts: Account[], moves: Move[], entries: Entry[], today: string): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(accounts.map((a) => [a.id, a.start])), by = new Map(accounts.map((a) => [a.id, a]));
  const add = (id: string | undefined, amount: number, x: Stamp) => { const a = id && by.get(id); if (a && counts(a, x, today)) out[a.id] += amount; };
  for (const e of entries) add(e.acc, -e.amount, e);
  for (const m of moves) { add(m.acc, m.amount, m); add(m.to, -m.amount, m); }
  return out;
}
/** Was in einem Monat rein- und rausging. */
export const flow = (lines: { date: string; amount: number }[], month: string) => lines.reduce((a, l) => { if (l.date.startsWith(month)) { if (l.amount > 0) a.in += l.amount; else a.out -= l.amount; } return a; }, { in: 0, out: 0 });
/** Dasselbe für alle Konten zusammen. Umbuchungen zählen nicht, das Geld bleibt ja da. */
export function flowAll(accounts: Account[], moves: Move[], entries: Entry[], month: string) {
  const ids = new Set(accounts.map((a) => a.id));
  return flow([...entries.filter((e) => e.acc && ids.has(e.acc)).map((e) => ({ date: e.date, amount: -e.amount })), ...moves.filter((m) => !m.to)], month);
}

/** Das Konto, das zuletzt benutzt wurde, sonst das erste. */
export function lastUsed(accounts: Account[], moves: Move[], entries: Entry[]): string | null {
  const ids = new Set(accounts.map((a) => a.id));
  let best = '', id: string | null = accounts[0]?.id ?? null;
  for (const x of entries) if (x.acc && ids.has(x.acc) && x.t > best) { best = x.t; id = x.acc; }
  for (const x of moves) if (!x.to && !x.id.includes('@') && x.t > best) { best = x.t; id = x.acc; }
  return id;
}
/** Vorschläge für eine Einnahme: was im Budget als Einkommen steht, dann, was schon einmal kam. */
export function incomeIdeas(income: { name: string; cents: number }[], moves: Move[], typed: string, limit = 5): { what: string; amount: number | null }[] {
  const q = typed.trim().toLowerCase(), out: { what: string; amount: number | null }[] = [], seen = new Set<string>([q]);
  const add = (what: string, amount: number | null) => { const k = what.trim().toLowerCase(); if (k && !seen.has(k) && (!q || k.includes(q))) { seen.add(k); out.push({ what: what.trim(), amount }); } };
  for (const r of income) add(r.name, r.cents > 0 ? r.cents : null);
  for (const m of newest(moves)) if (m.amount > 0) add(m.what, null);
  return out.slice(0, limit);
}

type Book = { accounts: Account[]; moves: Move[] };
/** Löscht ein Konto mit seinen Buchungen. Was von dort auf ein anderes Konto ging oder von einem kam, bleibt dort stehen.
 *  Unterkonten bleiben auch, sie stehen dann für sich und tragen die Bank im Namen. */
export function dropAccount<M extends Book>(m: M, id: string): M {
  const all = labelled(m.accounts), name = all.find((a) => a.id === id)?.name ?? '';
  const moves = m.moves.flatMap((x): Move[] => {
    const { to, ...rest } = x;
    if (x.acc === id) return to ? [{ ...rest, acc: to, amount: -x.amount, what: x.what || `Von ${name}` }] : [];
    return to === id ? [{ ...rest, what: x.what || `An ${name}` }] : [x];
  });
  return { ...m, accounts: m.accounts.filter((a) => a.id !== id).map((a) => { const { parent, ...rest } = a; return parent === id ? { ...rest, name: all.find((x) => x.id === a.id)!.name.slice(0, 60) } : a; }), moves };
}

const amountOk = (v: unknown): v is number => Number.isInteger(v) && Math.abs(v as number) <= MAX_CENTS;
const idOk = (v: unknown): v is string => typeof v === 'string' && !!v;
export function cleanBook(v: any): Book {
  const accounts: Account[] = [], moves: Move[] = [], seen = new Set<string>();
  for (const a of Array.isArray(v?.accounts) ? v.accounts : []) {
    if (!a || !idOk(a.id) || /[@:]/.test(a.id) || accounts.some((x) => x.id === a.id) || typeof a.name !== 'string' || !amountOk(a.start) || !isDay(a.since)) continue;
    accounts.push({ id: a.id, name: a.name.slice(0, 60) || 'Ohne Namen', color: COLORS.some((c) => c.id === a.color) ? a.color : 'privat', start: a.start, since: a.since, at: typeof a.at === 'string' ? a.at : '', ...(idOk(a.parent) ? { parent: a.parent } : {}) });
  }
  // Unterkonten hängen nur an einem Hauptkonto, das es gibt. Sonst stehen sie für sich.
  const under = new Set(accounts.filter((a) => a.parent && a.parent !== a.id && accounts.some((x) => x.id === a.parent)).map((a) => a.id)), top = (a: Account) => !under.has(a.id) || under.has(a.parent!);
  for (const id of accounts.filter(top).map((a) => a.id)) delete accounts.find((a) => a.id === id)!.parent;
  const ids = new Set(accounts.map((a) => a.id));
  for (const m of Array.isArray(v?.moves) ? v.moves : []) {
    if (!m || !idOk(m.id) || seen.has(m.id) || !ids.has(m.acc) || !amountOk(m.amount) || !m.amount || typeof m.what !== 'string' || !isDay(m.date) || typeof m.t !== 'string') continue;
    seen.add(m.id);
    moves.push({ id: m.id, acc: m.acc, amount: m.amount, what: m.what.slice(0, 200), date: m.date, t: m.t, ...(m.amount < 0 && m.to !== m.acc && ids.has(m.to) ? { to: m.to } : {}) });
  }
  return { accounts, moves };
}
