// Gehalt verteilen: Fixkosten abziehen, vorschlagen, wie viel in welchen Spartopf passt, und es eintragen. Ohne React Native.
import { cents, euro, perMonth, totals, type Entry, type Settings } from './logic';
import { dayNum, plusDays, plusMonths, type CatId } from './calendar';
import { isDueIn, isOff, onDay, schedule, type MoneyData } from './money';
import { labelled, makeLegs, newest, routeOf, type Move, type Shown } from './accounts';
import { left, saved, type Goal } from './goals';

/* ---------- Was ist Gehalt, was ist ein Spartopf? ---------- */
const PAY = /gehalt|lohn|verg(ü|ue)tung|bez(ü|ue)ge|\bsold\b|baf(ö|oe)g|\brente\b/i;
const low = (s: string) => s.trim().toLowerCase();
/** Die Zeile im Budget, die das Gehalt ist: am Namen erkannt, sonst die größte. */
export const mainIncome = (s: Settings) => { const l = s.income.filter((r) => cents(r.amount) > 0); return l.find((r) => PAY.test(r.name)) ?? l.slice().sort((a, b) => perMonth(b) - perMonth(a))[0]; };
export const isSalary = (s: Settings, m: Move) => { const r = mainIncome(s); return m.amount > 0 && !m.to && !!m.what.trim() && (PAY.test(m.what) || (!!r?.name.trim() && low(r.name) === low(m.what))); };

/** ruhig: jederzeit verfügbar, fest: lässt sich meist nicht aufstocken, depot: für später. */
export type PotKind = 'ruhig' | 'fest' | 'depot';
export function potKind(a: Shown): PotKind | null {
  if (/kredit/i.test(a.short)) return null;
  if (/festgeld/i.test(a.short)) return 'fest';
  if (/depot|\betf|aktien|wertpapier|fonds/i.test(a.short)) return 'depot';
  return a.parent || /tagesgeld|flexgeld|spar(?!kasse)|r(ü|ue)cklage|notgroschen/i.test(a.short) ? 'ruhig' : null;
}
/** Ein Topf zum Sparen: ein Sparziel oder ein Konto. left: was dem Ziel noch fehlt. need: was es jeden Monat bräuchte, um pünktlich fertig zu sein. */
export type Pot = { id: string; goal: boolean; name: string; icon?: string; color?: CatId; left: number | null; need: number | null; by?: string; kind: PotKind | null; safe: boolean };

/* ---------- Der Plan ---------- */
/** due: ist bis zum nächsten Gehalt dran. Sonst wird nur der Anteil für diesen Monat zurückgelegt. */
export type Cost = { id: string; name: string; amount: number; full: number; every: number; date: string | null; due: boolean; paid: boolean; debt?: boolean; /** Schalter „schon angespart“, nur wenn etwas dran ist, das nicht jeden Monat kommt. */ ready?: { key: string; on: boolean; share: number }; acc?: string };
export type Income = { name: string; amount: number; date: string | null };
export type SalaryPlan = {
  /** Das Gehalt, um das es geht. Fehlt, solange es noch nicht eingetragen ist. */ pay: Move | null;
  /** Darunter wird das Verteilte gespeichert. Fehlt, wenn erst das Gehalt eingetragen werden muss. */ key: string | null;
  start: string; until: string; days: number;
  income: Income[]; sum: number; costs: Cost[]; fix: number;
  /** Nach den Fixkosten. */ rest: number; /** Was die Umschläge brauchen. */ living: number;
  /** Seit dem Gehalt ausgegeben. */ spent: number; /** Seitdem selbst zurückgelegt, unter null vom Ersparten geholt. */ aside: number;
  pots: Pot[]; /** Schon verteilt, je Topf. */ done: Done[]; put: number;
  /** Kontostände ohne das, was von diesem Gehalt schon verteilt ist. */ before: Record<string, number>;
  /** Notgroschen: Ziel und was schon da ist. */ safe: { goal: number; have: number } | null;
};
export type Done = { id: string; name: string; amount: number; date: string };

const HEAD = 'gehalt:';
const idFor = (key: string, pot: string) => `${HEAD}${key}:${pot}`;
const partsOf = (id: string) => (id.startsWith(HEAD) ? id.replace(/~\d+$/, '').split(':') : null);
export const isShared = (id: string) => id.startsWith(HEAD);
const readyKey = (id: string, month: string) => `bereit:${id}@${month}`;

/** Fixkosten von einem Gehalt bis zum nächsten. Was jeden Monat kommt, zählt genau einmal. */
export function costsFrom(s: Settings, m: MoneyData, start: string): Cost[] {
  const end = plusMonths(start, 1), paid = new Set(m.paid), key0 = start.slice(0, 7), next = (k: string, n = 1) => plusMonths(k + '-01', n).slice(0, 7);
  const rows = s.fixed.filter((r) => cents(r.amount) > 0).flatMap((r): Cost[] => {
    const full = cents(r.amount), every = r.every ?? 1, name = r.name.trim() || 'Ohne Namen', share = perMonth(r);
    // Ohne Tag gilt der Monat, in dem der größte Teil der Zeit liegt.
    let k = r.day ? key0 : plusDays(start, 14).slice(0, 7);
    for (let i = 0; i < 24 && !(isDueIn(r, k) && (!r.day || onDay(k, r.day) >= start)); i++) k = next(k);
    // Fällt sie dann aus, muss dafür auch nichts zurückgelegt werden.
    if (isOff(m, r.id, k)) return [];
    const date = r.day ? onDay(k, r.day) : null, due = every === 1 || (date ? date < end : k === plusDays(start, 14).slice(0, 7)), rk = readyKey(r.id, k), on = paid.has(rk);
    return [{ id: r.id, name, full, every, date: date ?? (due ? null : `${k}-01`), due, paid: paid.has(`${r.id}@${k}`), amount: every === 1 || (due && !on) ? full : share, ...(due && every > 1 ? { ready: { key: rk, on, share } } : {}), ...(r.acc ? { acc: r.acc } : {}) }];
  });
  const debts = m.debts.flatMap((d): Cost[] => {
    const x = schedule(d).pays.find((y) => y.date >= start);
    return x && x.date <= end ? [{ id: d.id, name: d.name, full: x.pay, amount: x.pay, every: 1, date: x.date, due: true, paid: paid.has(`${d.id}@${x.date.slice(0, 7)}`), debt: true, ...(d.acc ? { acc: d.acc } : {}) }] : [];
  });
  return [...rows, ...debts].sort((a, b) => +b.due - +a.due || (a.date ?? '9').localeCompare(b.date ?? '9') || a.name.localeCompare(b.name, 'de'));
}

type Input = { settings: Settings; money: MoneyData; goals: Goal[]; entries: Entry[]; balance: Record<string, number>; today: string };
export function salaryPlan({ settings: s, money: m, goals, entries, balance, today }: Input): SalaryPlan {
  const banks = labelled(m.accounts), kinds = new Map(banks.map((a) => [a.id, potKind(a)])), main = mainIncome(s);
  // Ein paar Tage Luft, falls das nächste Gehalt später kommt.
  const last = newest(m.moves.filter((x) => x.date <= today && isSalary(s, x)))[0], pay = last && today <= plusDays(plusMonths(last.date, 1), 4) ? last : null;
  const start = pay?.date ?? today, until = plusDays(plusMonths(start, 1), -1), days = Math.max(1, dayNum(until) - dayNum(today) + 1);
  const own = (x: Move) => x.date >= start && x.date <= today && x.id !== pay?.id, since = pay ? m.moves.filter(own) : [];

  // Einnahmen: das Gehalt, wie es kam, dazu, was sonst im Budget steht oder seitdem eingegangen ist.
  const mine = pay ? s.income.find((r) => low(r.name) === low(pay.what)) ?? main : null, came = since.filter((x) => x.amount > 0 && !x.to && !kinds.get(x.acc)), used = new Set<string>();
  const income: Income[] = pay ? [{ name: pay.what, amount: pay.amount, date: pay.date }] : [];
  for (const r of s.income) {
    if (r === mine || perMonth(r) <= 0) continue;
    const x = came.find((y) => low(y.what) === low(r.name) && !used.has(y.id));
    if (x) used.add(x.id);
    income.push({ name: r.name.trim() || 'Einnahme', amount: x?.amount ?? perMonth(r), date: x?.date ?? null });
  }
  for (const x of came) if (!used.has(x.id)) income.push({ name: x.what || 'Einnahme', amount: x.amount, date: x.date });

  const costs = costsFrom(s, m, start), sum = income.reduce((a, x) => a + x.amount, 0), fix = costs.reduce((a, x) => a + x.amount, 0), living = totals(s).env;
  // Ausgegeben: aus Umschlägen und direkt vom Konto. Rechnungen stecken schon in den Fixkosten.
  const spent = pay ? entries.filter((e) => e.date >= start && e.date <= today).reduce((a, e) => a + e.amount, 0) + since.filter((x) => x.amount < 0 && !x.to && !x.id.includes('@') && !kinds.get(x.acc) && !isShared(x.id)).reduce((a, x) => a - x.amount, 0) : 0;
  let aside = since.filter((x) => x.to && !isShared(x.id)).reduce((a, x) => a + ((kinds.get(x.to!) ? 1 : 0) - (kinds.get(x.acc) ? 1 : 0)) * -x.amount, 0);
  if (!m.accounts.length) aside = goals.flatMap((g) => g.moves).filter((x) => pay && x.date >= start && !isShared(x.id)).reduce((a, x) => a + x.amount, 0);

  const key = pay ? pay.id : m.accounts.length ? null : today.slice(0, 7), month = today.slice(0, 7);
  // Töpfe und Notgroschen so, wie sie vor dem Verteilen waren. Dann stimmt der Vorschlag auch beim zweiten Anlauf.
  const clear = takeBack(key, m, goals).goals, before = { ...balance };
  for (const x of m.moves) if (x.to && key != null && partsOf(x.id)?.[1] === key) { before[x.acc] = (before[x.acc] ?? 0) - x.amount; before[x.to] = (before[x.to] ?? 0) + x.amount; }
  const safeGoal = clear.find((g) => /notgroschen|r(ü|ue)cklage|reserve/i.test(g.name));
  const pots: Pot[] = [
    ...clear.filter((g) => left(g) > 0).map((g): Pot => {
      const n = g.by ? Math.max(1, (+g.by.slice(0, 4) - +month.slice(0, 4)) * 12 + +g.by.slice(5, 7) - +month.slice(5, 7)) : 0;
      return { id: g.id, goal: true, name: g.name, icon: g.icon, left: left(g), need: g.by ? Math.ceil(left(g) / n) : null, ...(g.by ? { by: g.by } : {}), kind: null, safe: g.id === safeGoal?.id };
    }),
    ...banks.filter((a) => kinds.get(a.id) && a.id !== pay?.acc).map((a): Pot => ({ id: a.id, goal: false, name: a.name, color: a.color, left: null, need: null, kind: kinds.get(a.id)!, safe: !safeGoal && kinds.get(a.id) === 'ruhig' })),
  ];
  const done = doneFor(m, goals, key), put = done.reduce((a, x) => a + x.amount, 0), rest = sum - fix;
  // Drei Monate ohne Gehalt sollten drin sein. Was auf dem Konto für ein Sparziel gedacht ist, zählt nicht mit.
  const calm = banks.filter((a) => kinds.get(a.id) === 'ruhig'), forGoals = clear.filter((g) => calm.some((a) => a.id === g.acc)).reduce((a, g) => a + saved(g), 0);
  const need = Math.ceil((3 * (totals(s).fix + (living || Math.max(0, rest) * 0.7))) / 10000) * 10000;
  const safe = safeGoal ? { goal: safeGoal.target, have: saved(safeGoal) } : calm.length ? { goal: need, have: Math.max(0, calm.reduce((a, x) => a + (before[x.id] ?? 0), 0) - forGoals) } : null;
  return { pay, key, start, until, days, income, sum, costs, fix, rest, living, spent, aside, pots, done, put, before, safe };
}

/** Was zu einem Gehalt schon verteilt ist. Bei einem Sparziel mit Konto gibt es Einzahlung und Umbuchung, das zählt einmal. */
export function doneFor(m: MoneyData, goals: Goal[], key: string | null): Done[] {
  const out = new Map<string, Done>();
  if (key == null) return [];
  const names = new Map(labelled(m.accounts).map((a) => [a.id, a.name]));
  for (const g of goals) for (const x of g.moves) { const p = partsOf(x.id); if (p?.[1] === key) out.set(p[2], { id: p[2], name: g.name, amount: x.amount, date: x.date }); }
  // Bei mehreren Schritten reicht der letzte, der auf dem Topf ankommt.
  for (const x of m.moves) { const p = partsOf(x.id); if (p?.[1] === key && !goals.some((g) => g.id === p[2] && g.moves.some((y) => partsOf(y.id)?.[1] === key))) out.set(p[2], { id: p[2], name: names.get(p[2]) ?? (x.what || 'Gelöschter Spartopf'), amount: Math.abs(x.amount), date: x.date }); }
  return [...out.values()];
}
/** Was beim letzten Mal verteilt wurde, je Topf. */
export function lastSplit(m: MoneyData, goals: Goal[], key: string | null): Record<string, number> | null {
  const all = [...m.moves, ...goals.flatMap((g) => g.moves)].map((x) => ({ k: partsOf(x.id)?.[1], t: x.date + x.t })).filter((x) => x.k && x.k !== key).sort((a, b) => b.t.localeCompare(a.t));
  return all.length ? Object.fromEntries(doneFor(m, goals, all[0].k!).map((x) => [x.id, x.amount])) : null;
}

/* ---------- Der Vorschlag ---------- */
export type Level = 'wenig' | 'mittel' | 'viel';
/** Wie viel insgesamt gespart werden könnte. Mit Umschlägen ein Teil von dem, was sie übrig lassen, sonst ein Teil vom Gehalt. */
export function suggestTotal(p: Pick<SalaryPlan, 'sum' | 'rest' | 'living'>, level: Level): number {
  if (p.rest <= 0) return 0;
  const raw = p.living ? Math.max(0, p.rest - p.living) * { wenig: 0.5, mittel: 0.8, viel: 1 }[level] : Math.min(p.sum * { wenig: 0.1, mittel: 0.2, viel: 0.3 }[level], p.rest * 0.6);
  return Math.floor(raw / stepFor(raw)) * stepFor(raw);
}
/** Runde Beträge: kleine auf den Euro, normale auf fünf Euro, große gröber. */
const stepFor = (total: number) => { let u = total < 5000 ? 100 : 500; while (total / u > 1000) u *= 10; return u; };
/** Verteilt runde Schritte nach Gewicht. Kein Topf bekommt mehr, als er braucht. */
function spread(total: number, u: number, l: { id: string; w: number; cap: number }[]): Record<string, number> {
  const out: Record<string, number> = {}, open = l.filter((x) => x.w > 0 && x.cap > 0);
  for (let rest = total; rest > 0;) {
    const x = open.filter((y) => (out[y.id] ?? 0) < y.cap).sort((a, b) => ((out[a.id] ?? 0) + u) / a.w - ((out[b.id] ?? 0) + u) / b.w)[0];
    if (!x) break;
    const add = Math.min(u, rest, x.cap - (out[x.id] ?? 0));
    out[x.id] = (out[x.id] ?? 0) + add; rest -= add;
  }
  return out;
}
/** Reihenfolge: erst der Notgroschen, dann Ziele mit Datum, dann alles andere. */
export function split(p: Pick<SalaryPlan, 'pots' | 'safe'>, total: number): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(p.pots.map((x) => [x.id, 0])), u = stepFor(total);
  let rest = total;
  const give = (part: number, l: { id: string; w: number; cap: number }[]) => { const got = spread(Math.min(part, rest), u, l); for (const id of Object.keys(got)) { out[id] += got[id]; rest -= got[id]; } };
  const cap = (x: Pot) => (x.left ?? Infinity) - out[x.id], open = p.safe ? Math.max(0, p.safe.goal - p.safe.have) : 0, safe = p.pots.filter((x) => x.safe), others = p.pots.filter((x) => !x.safe && x.goal);
  if (open && safe.length) give(Math.min(open, others.length ? Math.ceil(total / 2 / u) * u : total), safe.map((x) => ({ id: x.id, w: 1, cap: cap(x) })));
  give(rest, others.filter((x) => x.need).map((x) => ({ id: x.id, w: x.need!, cap: Math.min(cap(x), Math.ceil(x.need! / u) * u) })));
  give(rest, p.pots.map((x) => ({ id: x.id, w: x.goal ? (x.need || (x.safe && open) ? 0 : 2) : x.kind === 'depot' ? (open ? 0 : 2) : x.kind === 'ruhig' && !(x.safe && open) ? 1 : 0, cap: cap(x) })));
  // Bleibt etwas übrig, weil alle Ziele voll sind, geht es dorthin, wo man wieder herankommt.
  give(rest, safe.filter((x) => x.goal).map((x) => ({ id: x.id, w: 1, cap: cap(x) })));
  give(rest, p.pots.filter((x) => x.kind === 'ruhig').map((x) => ({ id: x.id, w: 1, cap: Infinity })));
  give(rest, p.pots.filter((x) => x.kind === 'depot').map((x) => ({ id: x.id, w: 1, cap: Infinity })));
  give(rest, p.pots.filter((x) => x.need).map((x) => ({ id: x.id, w: 1, cap: cap(x) })));
  return out;
}
const monthName = (k: string) => `${['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][+k.slice(5, 7) - 1]} ${k.slice(0, 4)}`;
/** Warum ein Topf so viel bekommt. */
export function reason(p: Pick<SalaryPlan, 'safe'>, x: Pot, amount: number): string {
  const open = p.safe ? Math.max(0, p.safe.goal - p.safe.have) : 0;
  if (x.goal && !x.left) return 'Das Ziel ist erreicht.';
  if (x.goal && x.left && amount >= x.left) return 'Damit ist das Ziel erreicht.';
  if (x.need) return amount >= x.need ? `So klappt es bis ${monthName(x.by!)}.` : `Bis ${monthName(x.by!)} wären ${euro(x.need)} im Monat nötig.`;
  if (x.goal) { const n = amount > 0 ? Math.ceil(x.left! / amount) : 0; return `Noch ${euro(x.left!)}${n ? `, so ${n === 1 ? 'nur noch einmal' : `in ${n} Monaten geschafft`}` : ''}.`; }
  if (x.kind === 'fest') return 'Festgeld lässt sich meist nicht aufstocken.';
  if (x.kind === 'depot') return open ? 'Erst dran, wenn dein Notgroschen steht.' : 'Für später, das darf länger liegen.';
  return x.safe ? (open ? `Notgroschen: ${euro(p.safe!.have)} von ${euro(p.safe!.goal)}, das sind drei Monatsausgaben.` : 'Dein Notgroschen von drei Monatsausgaben steht.') : 'Hier kommst du jederzeit wieder heran.';
}

/* ---------- Eintragen und zurücknehmen ---------- */
/** Umbuchungen auf die Sparkonten und Einzahlungen auf die Ziele. Die Kennungen hängen am Gehalt, deshalb gibt es alles auch nach dem Abgleich nur einmal. */
export function shareOut(p: Pick<SalaryPlan, 'key' | 'pay' | 'pots'>, amounts: Record<string, number>, m: MoneyData, goals: Goal[], today: string, now = new Date().toISOString()): { moves: Move[]; goals: Goal[] } {
  const clear = takeBack(p.key, m, goals), moves = clear.moves.slice(), from = p.pay?.acc;
  let list = clear.goals;
  if (p.key == null) return clear;
  for (const x of p.pots) {
    const amount = amounts[x.id] ?? 0, id = idFor(p.key, x.id), g = x.goal ? goals.find((y) => y.id === x.id) : undefined, to = x.goal ? g?.acc : x.id;
    if (amount <= 0) continue;
    if (g) list = list.map((y) => (y.id === g.id ? { ...y, moves: [...y.moves, { id, amount, date: today, t: now }] } : y));
    if (from && to && to !== from && m.accounts.some((a) => a.id === to)) moves.push(...makeLegs({ id, stops: routeOf(m.accounts, from, to), amount, what: g?.name ?? '', date: today, t: now }));
  }
  return { moves, goals: list };
}
export function takeBack(key: string | null, m: MoneyData, goals: Goal[]): { moves: Move[]; goals: Goal[] } {
  const mine = (id: string) => key != null && partsOf(id)?.[1] === key;
  return { moves: m.moves.filter((x) => !mine(x.id)), goals: goals.map((g) => (g.moves.some((x) => mine(x.id)) ? { ...g, moves: g.moves.filter((x) => !mine(x.id)) } : g)) };
}
/** Reicht das Konto nach dem Verteilen noch für die Rechnungen, die von ihm abgehen? */
export function shortfall(p: Pick<SalaryPlan, 'pay' | 'costs'>, amount: number, balance: Record<string, number>): { left: number; bills: number } | null {
  if (!p.pay) return null;
  const left = (balance[p.pay.acc] ?? 0) - amount, bills = p.costs.filter((c) => c.due && !c.paid && c.acc === p.pay!.acc).reduce((a, c) => a + c.full, 0);
  return left < bills ? { left, bills } : null;
}
