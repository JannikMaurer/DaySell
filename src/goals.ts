// Sparziele: Rechenlogik ohne React Native.
import { MAX_CENTS, iso, uid } from './logic';

export type Move = { id: string; amount: number; date: string; t: string }; // Cent, negativ = entnommen
export type Goal = { id: string; name: string; icon: string; target: number; moves: Move[] };

export const GOAL_ICONS = ['🎯', '🌴', '🚗', '🏠', '🎁', '💻', '📱', '🚲', '🎓', '💍', '👶', '🐶', '🎸', '👗', '🛟', '🎉'];

export const saved = (g: Goal) => g.moves.reduce((a, m) => a + m.amount, 0);
export const left = (g: Goal) => Math.max(0, g.target - saved(g));
export const percent = (g: Goal) => (g.target > 0 ? Math.max(0, Math.min(100, Math.floor((saved(g) / g.target) * 100))) : 0);

export function putGoal(list: Goal[], g: Goal): Goal[] {
  return list.some((x) => x.id === g.id) ? list.map((x) => (x.id === g.id ? g : x)) : [...list, g];
}
export const removeGoal = (list: Goal[], id: string) => list.filter((g) => g.id !== id);

export function addMove(g: Goal, amount: number, now = new Date()): Goal {
  return { ...g, moves: [...g.moves, { id: uid(), amount, date: iso(now), t: now.toISOString() }] };
}
/** Eine Buchung lässt sich nur löschen, wenn danach nicht mehr entnommen als eingezahlt ist. */
export const canRemoveMove = (g: Goal, id: string) => saved(g) - (g.moves.find((m) => m.id === id)?.amount ?? 0) >= 0;
export const removeMove = (g: Goal, id: string): Goal => ({ ...g, moves: g.moves.filter((m) => m.id !== id) });
export const sortedMoves = (g: Goal) => g.moves.slice().sort((a, b) => b.t.localeCompare(a.t));

export function goalTotals(list: Goal[]) {
  return { saved: list.reduce((a, g) => a + saved(g), 0), left: list.reduce((a, g) => a + left(g), 0) };
}
/** Monate, bis alle Ziele erreicht sind, wenn jeden Monat „free“ Cent übrig bleiben. */
export const monthsToGo = (leftCents: number, free: number) => (leftCents > 0 && free > 0 ? Math.ceil(leftCents / free) : null);

export function cleanGoals(v: any): Goal[] {
  if (!Array.isArray(v)) return [];
  const out: Goal[] = [];
  for (const g of v) {
    if (!g || typeof g.id !== 'string' || !g.id || typeof g.name !== 'string') continue;
    if (!Number.isInteger(g.target) || g.target <= 0 || g.target > MAX_CENTS || out.some((x) => x.id === g.id)) continue;
    const moves: Move[] = (Array.isArray(g.moves) ? g.moves : [])
      .filter((m: any) => m && typeof m.id === 'string' && Number.isInteger(m.amount) && m.amount !== 0
        && typeof m.t === 'string' && typeof m.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.date))
      .map((m: any) => ({ id: m.id, amount: m.amount, date: m.date, t: m.t }));
    out.push({ id: g.id, name: g.name, icon: typeof g.icon === 'string' && g.icon ? g.icon : '🎯', target: g.target, moves });
  }
  return out;
}

export function mergeGoals(current: Goal[], incoming: Goal[]): Goal[] {
  let out = current;
  for (const g of incoming) {
    const byId = new Map((current.find((x) => x.id === g.id)?.moves ?? []).map((m) => [m.id, m]));
    for (const m of g.moves) byId.set(m.id, m);
    out = putGoal(out, { ...g, moves: [...byId.values()] });
  }
  return out;
}
