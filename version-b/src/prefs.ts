// Aussehen und Menü auf diesem Gerät. Ohne React Native.
import { CLOSED, GROUPS, type GroupId } from './sections';

export type LookMode = 'auto' | 'light' | 'dark';
/** menu: Menü am Laptop ausgeklappt. closed: zugeklappte Abteilungen. week: Wochenplaner als Buch oder als Stundenplan, null = passend zum Gerät. */
export type Prefs = { look: LookMode; menu: boolean; closed: GroupId[]; week: 'book' | 'time' | null; /** Restzeit des Timers auf dem Sperrbildschirm, mit Klingeln ohne Internet. */ ring: boolean; /** Zettel auf dem Sperrbildschirm: was heute noch ansteht. */ note: boolean };
export const emptyPrefs = (): Prefs => ({ look: 'auto', menu: true, closed: CLOSED, week: null, ring: true, note: true });
export function cleanPrefs(v: any): Prefs {
  const out = emptyPrefs();
  if (!v || typeof v !== 'object') return out;
  return {
    look: ['auto', 'light', 'dark'].includes(v.look) ? v.look : out.look, menu: v.menu !== false,
    closed: Array.isArray(v.closed) ? GROUPS.map((g) => g.id).filter((id) => v.closed.includes(id)) : out.closed, week: v.week === 'book' || v.week === 'time' ? v.week : null, ring: v.ring !== false, note: v.note !== false,
  };
}
