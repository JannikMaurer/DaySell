// Abgleich in der iPhone- und Android-App: gibt es dort noch nicht. Die Browser-Version steht in syncStore.web.ts.
import type { Link } from './syncBox';
import type { Saved } from './syncEngine';
export type Mine = Link & { device: string; at: number | null };
export const CAN_SYNC = false, CAN_SHARE = false;
export const loadLink = (): Mine | null => null;
export const saveLink = (_: Mine | null) => false;
export const loadSaved = async (): Promise<Saved | null> => null;
export const writeSaved = async (_: Saved): Promise<unknown> => undefined;
export const deviceName = () => 'Handy';
export const shareText = async (_: string) => false;
export const copyText = async (_: string) => false;
export const watch = (_: (what: 'back' | 'away') => void) => () => {};
export const isVisible = () => true;
export const watchStore = (_: () => void) => () => {};
