// Erinnern ohne Internet: Eine richtige App könnte Mitteilungen im Voraus planen und braucht keine Wache. Siehe guard.web.ts.
import type { Message } from './messages';
export type GuardState = 'aus' | 'an' | 'ruht';
export const startGuard = async (_: Message[]): Promise<boolean> => false;
export const stopGuard = (): void => {};
export const useGuard = (next: Message[], _on: boolean): { state: GuardState; online: boolean; left: () => Message[] } => ({ state: 'aus', online: true, left: () => next });
