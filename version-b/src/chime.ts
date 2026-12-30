// Ende des Timers: iPhone- und Android-App vibrieren. Die Browser-Version steht in chime.web.ts.
import { Vibration } from 'react-native';
export function prepareChime(): void {}
export function playChime(): void { Vibration.vibrate([0, 400, 200, 400]); }
export function keepAwake(_on: boolean): void {}
export type Lock = { onPause: () => void; onPlay: () => void; onState: (sounding: boolean) => void };
export function playTimer(_run: { what: string; len: number; left: number }, _lock: Lock): void {}
export function pauseTimer(): void {}
export function stopTimer(): void {}
export const isRinging = (): boolean => false;
export const others = { hush: () => {}, back: () => {} };
