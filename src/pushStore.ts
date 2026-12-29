// Mitteilungen in der iPhone- und Android-App: gibt es dort noch nicht. Die Browser-Version steht in pushStore.web.ts.
import type { PushData, Sub } from './push';
export type Me = { id: string; on: boolean; sum: string; at: number };
export type Ability = 'ja' | 'home' | 'alt' | 'nein';
export const loadPush = (): PushData | null => null;
export const savePush = async (_: PushData | null) => true;
export const loadMe = (): Me => ({ id: '', on: false, sum: '', at: 0 });
export const saveMe = (_: Me) => false;
export const isApple = () => false;
export const ability = (): Ability => 'nein';
export const permission = (): 'default' | 'denied' | 'granted' => 'denied';
export const askPermission = async (): Promise<'default' | 'denied' | 'granted'> => 'denied';
export const homeUrl = () => '';
export const subscribe = async (_pub: string, _fresh = false): Promise<Pick<Sub, 'endpoint' | 'p256dh' | 'auth' | 'pub'>> => { throw new Error('nur im Browser'); };
export const unsubscribe = async () => {};
