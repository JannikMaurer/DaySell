// Konten: wie viel wo liegt, dazu Ein- und Ausgaben je Konto. Ohne React Native.
import { MAX_CENTS, type Entry } from './logic';
import { isDay, type CatId } from './calendar';

/** start: der eingetragene Stand in Cent, auch unter null. Er galt am Tag „since“ um „at“, alles danach wird dazugerechnet. */
export type Account = { id: string; name: string; color: CatId; start: number; since: string; at: string };
/** Eine Buchung ohne Umschlag. amount: Cent, unter null geht es ab. to: Umbuchung, dort kommt derselbe Betrag an.
 *  Beim Abhaken einer Rechnung heißt die Buchung wie der Haken: „id@JJJJ-MM“. So gibt es sie auf allen Geräten nur einmal. */
export type Move = { id: string; acc: string; amount: number; what: string; date: string; t: string; to?: string };

export const COLORS: { id: CatId; label: string }[] = [
  { id: 'privat', label: 'Pink' }, { id: 'freizeit', label: 'Orange' }, { id: 'gesund', label: 'Grün' }, { id: 'geburtstag', label: 'Türkis' }, { id: 'arbeit', label: 'Blau' }, { id: 'familie', label: 'Lila' },
];
export const BANKS = ['Sparkasse', 'Commerzbank', 'Deutsche Bank', 'Volksbank', 'ING', 'DKB', 'PayPal', 'Bargeld'];
/** Farbe für ein neues Konto: eine, die noch frei ist. */
export const freeColor = (list: Account[]): CatId => (COLORS.find((c) => !list.some((a) => a.color === c.id)) ?? COLORS[list.length % COLORS.length]).id;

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
/** Löscht ein Konto mit seinen Buchungen. Was von dort auf ein anderes Konto ging oder von einem kam, bleibt dort stehen. */
export function dropAccount<M extends Book>(m: M, id: string): M {
  const name = m.accounts.find((a) => a.id === id)?.name ?? '';
  const moves = m.moves.flatMap((x): Move[] => {
    const { to, ...rest } = x;
    if (x.acc === id) return to ? [{ ...rest, acc: to, amount: -x.amount, what: x.what || `Von ${name}` }] : [];
    return to === id ? [{ ...rest, what: x.what || `An ${name}` }] : [x];
  });
  return { ...m, accounts: m.accounts.filter((a) => a.id !== id), moves };
}

const amountOk = (v: unknown): v is number => Number.isInteger(v) && Math.abs(v as number) <= MAX_CENTS;
const idOk = (v: unknown): v is string => typeof v === 'string' && !!v;
export function cleanBook(v: any): Book {
  const accounts: Account[] = [], moves: Move[] = [], seen = new Set<string>();
  for (const a of Array.isArray(v?.accounts) ? v.accounts : []) {
    if (!a || !idOk(a.id) || /[@:]/.test(a.id) || accounts.some((x) => x.id === a.id) || typeof a.name !== 'string' || !amountOk(a.start) || !isDay(a.since)) continue;
    accounts.push({ id: a.id, name: a.name.slice(0, 60) || 'Ohne Namen', color: COLORS.some((c) => c.id === a.color) ? a.color : 'privat', start: a.start, since: a.since, at: typeof a.at === 'string' ? a.at : '' });
  }
  const ids = new Set(accounts.map((a) => a.id));
  for (const m of Array.isArray(v?.moves) ? v.moves : []) {
    if (!m || !idOk(m.id) || seen.has(m.id) || !ids.has(m.acc) || !amountOk(m.amount) || !m.amount || typeof m.what !== 'string' || !isDay(m.date) || typeof m.t !== 'string') continue;
    seen.add(m.id);
    moves.push({ id: m.id, acc: m.acc, amount: m.amount, what: m.what.slice(0, 200), date: m.date, t: m.t, ...(m.amount < 0 && m.to !== m.acc && ids.has(m.to) ? { to: m.to } : {}) });
  }
  return { accounts, moves };
}
