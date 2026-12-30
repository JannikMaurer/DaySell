// Rechnungen, Abos und Schulden. Ohne React Native. Rechnungen sind die Fixkosten aus dem Budget, ergänzt um Tag und Abstand.
import { MAX_CENTS, cents, type Row, type Settings } from './logic';
import { dayNum, isDay, plusDays, plusMonths } from './calendar';
import { cleanBook, labelled, type Account, type Move, type Shown } from './accounts';

export type Extra = { id: string; amount: number; date: string };
/** start: offen am Tag „since“. Danach geht jeden Monat am Tag „day“ eine Rate ab. rate: Zinsen pro Jahr in Prozent. */
export type Debt = { id: string; name: string; start: number; since: string; rate: number; monthly: number; day: number; extra: Extra[]; /** Von diesem Konto gehen die Raten ab. */ acc?: string };
/** paid: bezahlte Rechnungen und Raten als „id@JJJJ-MM“, dazu „aus:id@JJJJ-MM“ für Monate, in denen eine Rechnung ausfällt. moves: Buchungen auf den Konten, die nicht aus einem Umschlag kommen. */
export type MoneyData = { paid: string[]; debts: Debt[]; accounts: Account[]; moves: Move[] };
export const emptyMoney = (): MoneyData => ({ paid: [], debts: [], accounts: [], moves: [] });

export const EVERY: { id: number; label: string }[] = [{ id: 1, label: 'Monatlich' }, { id: 3, label: 'Alle 3 Monate' }, { id: 6, label: 'Halbjährlich' }, { id: 12, label: 'Jährlich' }];

const lenOf = (key: string) => new Date(Date.UTC(+key.slice(0, 4), +key.slice(5, 7), 0)).getUTCDate();
export const onDay = (key: string, day: number) => `${key}-${String(Math.min(day, lenOf(key))).padStart(2, '0')}`;

/** Ob die Rechnung in dem Monat dran ist. */
export const isDueIn = (r: Row, key: string) => { const e = r.every ?? 1; return e === 1 || (((+key.slice(5, 7) - (r.month ?? 1)) % e) + e) % e === 0; };

/* ---------- Schulden ---------- */
export type Pay = { date: string; pay: number; left: number };
/** Alle Raten, bis nichts mehr offen ist. Bricht ab, wenn die Rate nicht einmal die Zinsen deckt. */
export function schedule(d: Debt): { pays: Pay[]; ok: boolean } {
  const pays: Pay[] = [];
  let left = d.start, key = d.since.slice(0, 7);
  if (onDay(key, d.day) <= d.since) key = plusMonths(key + '-01', 1).slice(0, 7);
  const extra = d.extra.slice().sort((a, b) => a.date.localeCompare(b.date));
  let i = 0;
  for (let n = 0; n < 1200 && left > 0; n++) {
    const date = onDay(key, d.day);
    for (; i < extra.length && extra[i].date <= date; i++) left = Math.max(0, left - extra[i].amount);
    if (!left) return { pays, ok: true };
    const interest = Math.round((left * d.rate) / 1200), pay = Math.min(d.monthly, left + interest);
    if (pay <= interest) return { pays, ok: false };
    left = left + interest - pay;
    pays.push({ date, pay, left });
    key = plusMonths(key + '-01', 1).slice(0, 7);
  }
  return { pays, ok: left === 0 };
}
/** Was heute noch offen ist: letzte Rate abgezogen, spätere Sonderzahlungen auch. */
export function leftOn(d: Debt, today: string): number {
  const last = schedule(d).pays.filter((p) => p.date <= today).pop();
  const from = last?.date ?? '';
  return Math.max(0, (last?.left ?? d.start) - d.extra.filter((x) => x.date > from && x.date <= today).reduce((a, x) => a + x.amount, 0));
}
/** Raten aller Schulden, die noch laufen, pro Monat. */
export const ratesPerMonth = (debts: Debt[], today: string) => debts.reduce((a, d) => a + (leftOn(d, today) > 0 ? d.monthly : 0), 0);

/* ---------- Rechnungen eines Monats ---------- */
export type Bill = { key: string; id: string; kind: 'bill' | 'debt'; name: string; amount: number; date: string | null; every: number; paid: boolean; acc?: string };
const offKey = (id: string, key: string) => `aus:${id}@${key}`;
/** Ob eine Rechnung in dem Monat ausfällt. Ist sie doch bezahlt, zählt das. */
export const isOff = (m: MoneyData, id: string, key: string) => m.paid.includes(offKey(id, key)) && !m.paid.includes(`${id}@${key}`);
/** Lässt eine Rechnung in einem Monat ausfallen oder holt sie zurück. */
export const setOff = (m: MoneyData, id: string, key: string, off: boolean): MoneyData => ({ ...m, paid: [...m.paid.filter((k) => k !== offKey(id, key)), ...(off ? [offKey(id, key)] : [])].sort() });
/** Die Monate, in denen eine Rechnung ausfällt. */
export const offMonths = (m: MoneyData, id: string) => m.paid.filter((k) => k.startsWith(`aus:${id}@`)).map((k) => k.slice(-7)).filter((key) => isOff(m, id, key));
/** Der Monat, um den es bei einer Rechnung geht: ab from der erste, in dem sie dran und noch nicht bezahlt ist. */
export function nextDue(r: Row, m: MoneyData, from: string): string | null {
  for (let i = 0, k = from; i < 24; i++, k = plusMonths(k + '-01', 1).slice(0, 7)) if (isDueIn(r, k) && !m.paid.includes(`${r.id}@${k}`)) return k;
  return null;
}
/** Rechnungen und Raten eines Monats. Was in dem Monat ausfällt, kommt nur mit off, dann allein. */
export function billsIn(s: Settings, m: MoneyData, key: string, off = false): Bill[] {
  const paid = new Set(m.paid);
  const rows: Bill[] = s.fixed.filter((r) => cents(r.amount) > 0 && isDueIn(r, key) && isOff(m, r.id, key) === off)
    .map((r) => ({ key: `${r.id}@${key}`, id: r.id, kind: 'bill', name: r.name.trim() || 'Ohne Namen', amount: cents(r.amount), date: r.day ? onDay(key, r.day) : null, every: r.every ?? 1, paid: paid.has(`${r.id}@${key}`), ...(r.acc ? { acc: r.acc } : {}) }));
  const debts: Bill[] = off ? [] : m.debts.flatMap((d) => schedule(d).pays.filter((p) => p.date.startsWith(key))
    .map((p) => ({ key: `${d.id}@${key}`, id: d.id, kind: 'debt' as const, name: d.name, amount: p.pay, date: p.date, every: 1, paid: paid.has(`${d.id}@${key}`), ...(d.acc ? { acc: d.acc } : {}) })));
  return [...rows, ...debts].sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9') || a.name.localeCompare(b.name, 'de'));
}
export const togglePaid = (m: MoneyData, key: string): MoneyData => ({ ...m, paid: m.paid.includes(key) ? m.paid.filter((k) => k !== key) : [...m.paid, key].sort() });
/** Hakt eine Rechnung ab oder wieder auf. Gehört sie zu einem Konto, geht der Betrag dort ab und kommt beim Aufheben zurück.
 *  Gebucht wird am Tag, an dem sie fällig war. Vorher Bezahltes zählt ab heute. */
export function payBill(s: Settings, m: MoneyData, key: string, today: string, now = new Date().toISOString()): MoneyData {
  const next = togglePaid(m, key), moves = m.moves.filter((x) => x.id !== key);
  if (!next.paid.includes(key)) return { ...next, moves };
  const b = billsIn(s, next, key.slice(-7)).find((x) => x.key === key);
  if (!b?.acc || !m.accounts.some((a) => a.id === b.acc)) return next;
  return { ...next, moves: [...moves, { id: key, acc: b.acc, amount: -b.amount, what: b.name, date: b.date && b.date < today ? b.date : today, t: now }] };
}
/* ---------- Rechnungen je Konto ---------- */
/** Rechnungen eines Monats nach dem Konto, von dem sie abgehen. Bezahltes steht dort, wo es abgebucht wurde. acc ist null: kein Konto. */
export function billsByAccount(list: Bill[], m: MoneyData): { acc: Shown | null; bills: Bill[] }[] {
  const banks = labelled(m.accounts), booked = new Map(m.moves.map((x) => [x.id, x.acc]));
  const at = (b: Bill) => { const id = (b.paid ? booked.get(b.key) : undefined) ?? b.acc; return banks.find((a) => a.id === id) ?? null; };
  return [...banks, null].map((acc) => ({ acc, bills: list.filter((b) => at(b) === acc) })).filter((g) => g.bills.length);
}
/** count und sum: was jetzt dran ist. later: was in diesem Monat erst noch kommt und noch nicht abgezogen wird. */
export type Open = { count: number; sum: number; later: Bill[] };
/** Was in diesem Monat noch zu bezahlen ist, je Konto. Abgezogen wird erst ab dem Tag der Rechnung, ohne Tag ab Monatsanfang. */
export function openPerAccount(s: Settings, m: MoneyData, today: string): Record<string, Open> {
  const out: Record<string, Open> = {};
  for (const { acc, bills } of billsByAccount(billsIn(s, m, today.slice(0, 7)).filter((b) => !b.paid), m)) {
    const due = bills.filter((b) => !b.date || b.date <= today);
    if (acc) out[acc.id] = { count: due.length, sum: due.reduce((a, b) => a + b.amount, 0), later: bills.filter((b) => !due.includes(b)) };
  }
  return out;
}
/** Rechnungen und laufende Schulden, bei denen noch niemand gewählt hat, von welchem Konto sie abgehen. */
export const unassigned = (s: Settings, m: MoneyData, today: string) => s.fixed.filter((r) => !r.acc && cents(r.amount) > 0).length + m.debts.filter((d) => !d.acc && leftOn(d, today) > 0).length;
/** Was von einer Rechnung oder Rate in den letzten Wochen schon abgebucht wurde, aber von einem anderen Konto. */
export const bookedElsewhere = (m: MoneyData, id: string, acc: string, today: string) => (m.accounts.some((a) => a.id === acc) ? m.moves.filter((x) => x.acc !== acc && x.id.slice(0, -8) === id && /@\d{4}-\d{2}$/.test(x.id) && x.date >= plusDays(today, -31)) : []);
/** Was in den nächsten Tagen fällig und noch nicht bezahlt ist. */
export function dueSoon(s: Settings, m: MoneyData, today: string, days = 3): Bill[] {
  const key = today.slice(0, 7), next = plusMonths(key + '-01', 1).slice(0, 7);
  return [...billsIn(s, m, key), ...billsIn(s, m, next)].filter((b) => !b.paid && b.date && b.date >= today && dayNum(b.date) - dayNum(today) <= days);
}

const int = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
/** Zusatzangaben einer Fixkosten-Zeile, nur wenn sie stimmen. */
export const rowExtras = (r: any): Partial<Row> => ({
  ...(int(r.day, 1, 31) ? { day: r.day } : {}), ...(EVERY.some((e) => e.id === r.every && e.id > 1) ? { every: r.every, month: int(r.month, 1, 12) ? r.month : 1 } : {}),
  ...(typeof r.acc === 'string' && r.acc ? { acc: r.acc } : {}),
});
export function cleanMoney(v: any): MoneyData {
  const out = { ...emptyMoney(), ...cleanBook(v) };
  if (!v || typeof v !== 'object') return out;
  if (Array.isArray(v.paid)) out.paid = [...new Set<string>(v.paid.filter((k: unknown) => typeof k === 'string' && /^[^@]+@\d{4}-\d{2}$/.test(k)))].sort();
  for (const d of Array.isArray(v.debts) ? v.debts : []) {
    if (!d || typeof d.id !== 'string' || !d.id || /[@:]/.test(d.id) || out.debts.some((x) => x.id === d.id) || typeof d.name !== 'string' || !isDay(d.since)) continue;
    if (!int(d.start, 1, MAX_CENTS) || !int(d.monthly, 1, MAX_CENTS) || !int(d.day, 1, 31)) continue;
    out.debts.push({
      id: d.id, name: d.name.slice(0, 120) || 'Ohne Namen', start: d.start, since: d.since, rate: typeof d.rate === 'number' && d.rate >= 0 && d.rate <= 30 ? d.rate : 0, monthly: d.monthly, day: d.day,
      extra: (Array.isArray(d.extra) ? d.extra : []).filter((x: any) => x && typeof x.id === 'string' && int(x.amount, 1, MAX_CENTS) && isDay(x.date)).map((x: any) => ({ id: x.id, amount: x.amount, date: x.date })),
      ...(typeof d.acc === 'string' && d.acc ? { acc: d.acc } : {}),
    });
  }
  return out;
}
