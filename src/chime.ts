// Ende des Timers: iPhone- und Android-App vibrieren. Die Browser-Version steht in chime.web.ts.
import { Vibration } from 'react-native';
export function prepareChime(): void {}
export function playChime(): void { Vibration.vibrate([0, 400, 200, 400]); }
export function keepAwake(_on: boolean): void {}
