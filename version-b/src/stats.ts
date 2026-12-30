// Auswertungen: Rückblick, Vorschläge beim Tippen, Suche. Ohne React Native.
import { calc, envName, iso, mkey, sorted, type Entry, type EnvState, type Settings } from './logic';

export type Months = Record<string, Entry[]>;
export const allEntries = (months: Months): Entry[] => Object.values(months).flat();

export const shiftMonth = (y: number, m: number, by: number) => {
  const d = new Date(y, m + by, 1, 12);
  return { y: d.getFullYear(), m: d.getMonth() };
};

export type Review = {
  cur: boolean;
  spent: number;
  /** Ausgaben im Vormonat; im laufenden Monat nur bis zum selben Tag, sonst wäre der Vergleich schief. */
  prev: number | null;
  prevDay: number | null;
  days: number; // ausgewertete Tage
  perDay: number;
  freeDays: number; // Tage ohne Ausgaben
  okDays: number | null; // Tage innerhalb des durchschnittlichen Tagesbudgets
  biggest: Entry | null;
  envs: EnvState[];
  top: { what: string; count: number; sum: number }[];
};

export function review(s: Settings, months: Months, y: number, m: number, now = new Date()): Review {
  const list = months[mkey(y, m)] ?? [];
  const c = calc(s, list, y, m, now);
  const p = shiftMonth(y, m, -1);
  const prevList = months[mkey(p.y, p.m)] ?? [];
  const prevLen = new Date(p.y, p.m + 1, 0).getDate();
  const prevDay = c.cur && c.d < prevLen ? c.d : null;
  const prev = prevList.length
    ? prevList.filter((e) => prevDay == null || +e.date.slice(8, 10) <= prevDay).reduce((a, e) => a + e.amount, 0)
    : null;

  // Vor der allerersten Ausgabe wurde die App nicht benutzt: Diese Tage zählen nicht mit.
  const first = allEntries(months).reduce<string | null>((a, e) => (a == null || e.date < a ? e.date : a), null);
  const from = first && first.slice(0, 7) === c.key ? +first.slice(8, 10) : 1;
  const to = c.cur ? c.d : c.n;
  const used = first != null && first.slice(0, 7) <= c.key ? c.perDay.slice(from - 1, to) : [];
  const limit = c.budget / c.n;

  const groups = new Map<string, { what: string; count: number; sum: number }>();
  for (const e of sorted(list)) {
    if (!e.what) continue;
    const g = groups.get(e.what.toLowerCase());
    if (g) { g.count++; g.sum += e.amount; } else groups.set(e.what.toLowerCase(), { what: e.what, count: 1, sum: e.amount });
  }
  return {
    cur: c.cur,
    spent: c.spent,
    prev,
    prevDay,
    days: used.length,
    perDay: used.length ? c.spent / used.length : 0,
    freeDays: used.filter((v) => v === 0).length,
    okDays: c.budget ? used.filter((v) => v <= limit).length : null,
    biggest: list.reduce<Entry | null>((a, e) => (!a || e.amount > a.amount ? e : a), null),
    envs: c.envs.filter((e) => e.spent > 0).sort((a, b) => b.spent - a.spent),
    top: [...groups.values()].sort((a, b) => b.sum - a.sum).slice(0, 5),
  };
}

/** Summen der letzten n Monate, der angegebene Monat steht am Ende. */
export function lastMonths(months: Months, y: number, m: number, n = 6) {
  return Array.from({ length: n }, (_, i) => {
    const p = shiftMonth(y, m, i - n + 1);
    return { ...p, sum: (months[mkey(p.y, p.m)] ?? []).reduce((a, e) => a + e.amount, 0) };
  });
}

/** Oft Eingetragenes für „Wofür“, mit dem zuletzt benutzten Umschlag. */
export function suggestions(entries: Entry[], typed: string, s: Settings, limit = 5): { what: string; env: string | null }[] {
  const q = typed.trim().toLowerCase();
  const groups = new Map<string, { what: string; env: string; count: number }>();
  for (const e of sorted(entries)) {
    const key = e.what.trim().toLowerCase();
    if (!key || key === q || (q && !key.includes(q))) continue;
    const g = groups.get(key);
    if (g) g.count++; else groups.set(key, { what: e.what.trim(), env: e.env, count: 1 });
  }
  return [...groups.values()]
    .sort((a, b) => Number(b.what.toLowerCase().startsWith(q)) - Number(a.what.toLowerCase().startsWith(q)) || b.count - a.count)
    .slice(0, limit)
    .map((g) => ({ what: g.what, env: s.env.some((e) => e.id === g.env) ? g.env : null }));
}

/** Sucht in „Wofür“ und im Namen des Umschlags. */
export function search(entries: Entry[], query: string, s: Settings): Entry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return sorted(entries.filter((e) => e.what.toLowerCase().includes(q) || envName(s, e.env).toLowerCase().includes(q)));
}

/** Ersetzt eine Ausgabe, auch wenn sie durch ein neues Datum in einen anderen Monat wandert. Gibt nur geänderte Monate zurück. */
export function replaceEntry(months: Months, old: Entry, next: Entry): Months {
  const from = old.date.slice(0, 7), to = next.date.slice(0, 7);
  const without = (months[from] ?? []).filter((e) => e.id !== old.id);
  if (from === to) return { [from]: [...without, next] };
  return { [from]: without, [to]: [...(months[to] ?? []).filter((e) => e.id !== next.id), next] };
}

export const todayIso = () => iso(new Date());
