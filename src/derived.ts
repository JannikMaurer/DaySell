// Was aus anderen Bereichen im Kalender mit auftaucht: Aufgaben, Rechnungen, Raten, Reisen und Fristen.
import { cents, type Settings } from './logic';
import { plusMonths, type CalEvent, type Rule, type Show } from './calendar';
import type { Task } from './tasks';
import { KINDS, isReached, type Plan } from './plans';
import { offMonths, onDay, schedule, type MoneyData } from './money';

const base = { cat: 'privat' as const, from: null, to: null, rule: null, skip: [] as string[], place: '', note: '', cost: 0, env: null };
const monthly = (every: number, until: string | null = null): Rule => ({ freq: 'month', every, days: [], nth: false, until });

const days = (first: string) => new Date(Date.UTC(+first.slice(0, 4), +first.slice(5, 7), 0)).getUTCDate();
/** Beginnt die Serie in einem Monat, der den Tag auch hat. Sonst rutschte der 31. für immer auf den 30. */
function anchor(year: number, month: number, day: number, every: number): string {
  let first = `${year}-${String(month).padStart(2, '0')}-01`;
  for (let i = every; i < 12 && days(first) < day; i += every) first = plusMonths(first, every);
  return first.slice(0, 8) + String(Math.min(day, days(first))).padStart(2, '0');
}

export function derive(d: { tasks: Task[]; plans: Plan[]; settings: Settings; money: MoneyData; show: Show; today: string }): CalEvent[] {
  const out: CalEvent[] = [];
  if (d.show.tasks) for (const t of d.tasks) {
    if (!t.date || (!t.rule && t.done.length)) continue;
    out.push({ ...base, id: `task:${t.id}`, kind: 'task', tag: 'To-Do', title: t.title, note: t.note, start: t.date, end: t.date, from: t.at, to: t.at, rule: t.rule, skip: t.rule ? t.done : [] });
  }
  if (d.show.plans) for (const p of d.plans) {
    const start = p.kind === 'reise' ? p.start : p.end;
    if (!start || (p.kind !== 'reise' && isReached(p))) continue;
    out.push({ ...base, id: `plan:${p.id}`, kind: 'plan', tag: KINDS[p.kind].tag, title: p.title, start, end: p.end ?? start, cat: 'freizeit' });
  }
  if (d.show.bills) {
    const month = d.today.slice(0, 8) + '01', year = +d.today.slice(0, 4) - 1;
    for (const r of d.settings.fixed) {
      if (!r.day || cents(r.amount) <= 0) continue;
      const start = anchor(year, r.month ?? 1, r.day, r.every ?? 1), off = offMonths(d.money, r.id).map((k) => onDay(k, r.day!));
      out.push({ ...base, id: `bill:${r.id}`, kind: 'bill', tag: 'Rechnung', title: r.name.trim() || 'Ohne Namen', cost: cents(r.amount), start, end: start, rule: monthly(r.every ?? 1), first: month, ...(off.length ? { skip: off, off } : {}) });
    }
    for (const x of d.money.debts) {
      const pays = schedule(x).pays;
      if (!pays.length) continue;
      const start = anchor(+x.since.slice(0, 4) - 1, 1, x.day, 1), first = pays[0].date > month ? pays[0].date : month;
      out.push({ ...base, id: `debt:${x.id}`, kind: 'debt', tag: 'Rate', title: x.name, cost: x.monthly, start, end: start, rule: monthly(1, pays[pays.length - 1].date), first });
    }
  }
  return out;
}
