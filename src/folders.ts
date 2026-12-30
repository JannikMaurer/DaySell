// Reihenfolge der Ordner in „Meine Bereiche“. Ohne React Native.
export const AREA_IDS = ['calendar', 'training', 'tasks', 'overview', 'bills', 'goals', 'ziel', 'habits', 'timer', 'vision', 'reise', 'projekt', 'lernen', 'challenge', 'bucket', 'wunsch', 'buch', 'liste'] as const;
export type AreaId = (typeof AREA_IDS)[number];

/** So viele Ordner stehen am iPad und Laptop groß in der ersten Reihe. */
export const BIG = 3;
/** Solange nichts umgestellt ist, sind das diese drei. */
const FIRST: AreaId[] = ['reise', 'projekt', 'challenge'];

/** Prüft eine gespeicherte Reihenfolge. Leer heißt: nichts umgestellt. Bereiche, die später dazukommen, stehen hinten. */
export function cleanFolders(v: unknown): AreaId[] {
  const own = Array.isArray(v) ? [...new Set(v)].filter((x): x is AreaId => AREA_IDS.includes(x)) : [];
  return own.length ? [...own, ...AREA_IDS.filter((x) => !own.includes(x))] : [];
}
/** In dieser Reihenfolge stehen die Ordner da. page: Seite am iPad oder Laptop. */
export const folderOrder = (own: AreaId[], page: boolean): AreaId[] => (own.length ? own : page ? [...FIRST, ...AREA_IDS.filter((x) => !FIRST.includes(x))] : [...AREA_IDS]);
/** Setzt einen Ordner an einen anderen Platz, die übrigen rücken nach. */
export function place(list: AreaId[], id: AreaId, to: number): AreaId[] {
  const rest = list.filter((x) => x !== id), at = Math.max(0, Math.min(rest.length, to));
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}
