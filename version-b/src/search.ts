// Suche über alles. Ohne React Native.
import { envName, euro, sorted, type Entry, type Settings } from './logic';
import { searchEvents, shortDay, type CalEvent, type Occ } from './calendar';
import { KINDS, type Plan, type Vision } from './plans';
import { LISTS, type Item } from './collection';
import { SECTIONS, type SectionId } from './sections';
import type { Task } from './tasks';
import type { Goal } from './goals';
import type { HabitData } from './habits';
import type { MoneyData } from './money';
import { labelled, newest, stopsOf, transfers, wayText, type Move } from './accounts';

export type Target =
  | { to: 'section'; id: SectionId } | { to: 'occ'; o: Occ } | { to: 'task' | 'plan' | 'item' | 'habit' | 'goal' | 'debt' | 'bill'; id: string } | { to: 'account'; id: string } | { to: 'entry'; e: Entry } | { to: 'move'; m: Move };
export type Hit = { key: string; label: string; sub: string; icon: string; target: Target };
export type Pool = { events: CalEvent[]; tasks: Task[]; plans: Plan[]; vision: Vision[]; items: Item[]; habits: HabitData; goals: Goal[]; settings: Settings; money: MoneyData; entries: Entry[]; today: string };

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
/** Jedes Wort der Suche muss vorkommen, Groß und Klein, Akzente und Umlautpunkte sind egal. */
export const matches = (text: string, query: string) => { const t = plain(text); return plain(query).split(/\s+/).filter(Boolean).every((w) => t.includes(w)); };
const MAX = 6;

/** Treffer nach Bereichen. Ohne Suchwort die wichtigsten Seiten. */
export function find(query: string, p: Pool): { group: string; hits: Hit[] }[] {
  const q = query.trim();
  const pages = SECTIONS.filter((s) => (q ? matches(`${s.label} ${s.title}`, q) : !!s.short)).map((s): Hit => ({ key: 's' + s.id, label: s.label, sub: s.sub, icon: s.icon, target: { to: 'section', id: s.id } }));
  if (!q) return [{ group: 'Seiten', hits: pages }];
  const is = (...x: (string | undefined)[]) => matches(x.filter(Boolean).join(' '), q), out: { group: string; hits: Hit[] }[] = [];
  const add = (group: string, hits: Hit[]) => { if (hits.length) out.push({ group, hits: hits.slice(0, MAX) }); };
  add('Seiten', pages);
  add('Termine', searchEvents(p.events, q, p.today).map((o) => ({ key: 'e' + o.key, label: o.ev.title, sub: [shortDay(o.start) + (o.start.slice(0, 4) === p.today.slice(0, 4) ? '' : ` ${o.start.slice(0, 4)}`), o.ev.place].filter(Boolean).join(', '), icon: 'calendar', target: { to: 'occ', o } })));
  add('To-Dos', p.tasks.filter((x) => is(x.title, x.note, x.group)).map((x) => ({ key: 't' + x.id, label: x.title, sub: [x.group, x.date ? shortDay(x.date) : ''].filter(Boolean).join(', '), icon: 'tasks', target: { to: 'task', id: x.id } })));
  const icon: Record<Plan['kind'], string> = { ziel: 'goal', reise: 'plane', projekt: 'folder', lernen: 'pen', challenge: 'flame', liste: 'list' };
  add('Ziele, Reisen und Projekte', p.plans.flatMap((x): Hit[] => {
    const step = x.steps.find((s) => is(s.text));
    return is(x.title, x.note, KINDS[x.kind].tag) || step ? [{ key: 'p' + x.id, label: x.title, sub: step && !is(x.title) ? `${KINDS[x.kind].tag}, ${step.text}` : KINDS[x.kind].tag, icon: icon[x.kind], target: { to: 'plan', id: x.id } }] : [];
  }));
  for (const list of ['buch', 'wunsch', 'bucket'] as const) add(LISTS[list].title, p.items.filter((x) => x.list === list && is(x.title, x.by, x.series, x.note)).map((x) => ({ key: 'i' + x.id, label: x.title, sub: [x.by, x.series, x.price ? euro(x.price) : '', x.state === 2 ? LISTS[list].done : ''].filter(Boolean).join(', '), icon: list === 'buch' ? 'book' : list === 'wunsch' ? 'gift' : 'star', target: { to: 'item', id: x.id } })));
  add('Gewohnheiten und Sparziele', [
    ...p.habits.habits.filter((x) => is(x.name)).map((x): Hit => ({ key: 'h' + x.id, label: x.name, sub: 'Gewohnheit', icon: 'habits', target: { to: 'habit', id: x.id } })),
    ...p.goals.filter((x) => is(x.name)).map((x): Hit => ({ key: 'g' + x.id, label: x.name, sub: `Sparziel, ${euro(x.target)}`, icon: 'coin', target: { to: 'goal', id: x.id } })),
  ]);
  add('Rechnungen und Schulden', [
    ...p.settings.fixed.filter((x) => is(x.name)).map((x): Hit => ({ key: 'b' + x.id, label: x.name, sub: 'Rechnung', icon: 'repeat', target: { to: 'bill', id: x.id } })),
    ...p.money.debts.filter((x) => is(x.name)).map((x): Hit => ({ key: 'd' + x.id, label: x.name, sub: 'Schulden', icon: 'trend', target: { to: 'debt', id: x.id } })),
  ]);
  const banks = labelled(p.money.accounts), bank = (id?: string) => banks.find((x) => x.id === id)?.name ?? '';
  add('Konten', banks.filter((x) => is(x.name)).map((x) => ({ key: 'a' + x.id, label: x.name, sub: x.parent ? 'Unterkonto' : 'Konto', icon: 'bank', target: { to: 'account', id: x.id } })));
  // Eine Umbuchung über mehrere Konten ist ein Treffer, nicht mehrere.
  const booked = [...p.money.moves.filter((x) => !x.to).map((x) => ({ x, way: '', on: [x.acc] })), ...transfers(p.money.moves).map((l) => { const on = stopsOf(l); return { x: l[0], way: wayText(banks, on), on }; })].map((y) => ({ ...y, date: y.x.date, t: y.x.t }));
  add('Buchungen', newest(booked).filter(({ x, on }) => is(x.what, ...on.map(bank), x.to ? 'Umbuchung' : '')).map(({ x, way }) => ({ key: 'm' + x.id, label: x.what || (x.to ? 'Umbuchung' : x.amount > 0 ? 'Einnahme' : 'Ausgabe'), sub: `${euro(x.to ? -x.amount : x.amount)}, ${way || bank(x.acc)}, ${shortDay(x.date)}`, icon: 'bank', target: { to: 'move', m: x } })));
  add('Ausgaben', sorted(p.entries).filter((e) => is(e.what, envName(p.settings, e.env))).map((e) => ({ key: 'x' + e.id, label: e.what || envName(p.settings, e.env), sub: `${euro(e.amount)}, ${shortDay(e.date)}`, icon: 'receipt', target: { to: 'entry', e } })));
  return out;
}
