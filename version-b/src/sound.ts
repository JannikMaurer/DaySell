// Ton zum Timer: so lange Stille, wie er dauert, danach eine Glocke. Solange er spielt, hält das iPhone die App auch bei gesperrtem
// Bildschirm wach und zeigt dort die Restzeit wie bei einem Lied. Dafür braucht es kein Internet. Ohne React Native.

const RATE = 8000, NOTES = [659.25, 830.61, 987.77], ROUND = 3.2;
/** Die Glocke läutet dreimal, damit man sie auch hört, wenn das Handy weiter weg liegt. */
export const ROUNDS = 3, TAIL = ROUND * ROUNDS;

/** Eine Runde: drei weiche Töne, 8 Bit, 128 ist Stille. */
export function bell(): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(Math.round(ROUND * RATE)).fill(128);
  for (let i = 0; i < out.length; i++) {
    let v = 0;
    NOTES.forEach((f, k) => { const t = i / RATE - k * 0.32; if (t > 0) v += Math.sin(2 * Math.PI * f * t) * Math.min(1, t / 0.02) * Math.exp(-3.2 * t); });
    out[i] = 128 + Math.round(Math.max(-1, Math.min(1, v * 0.62)) * 120);
  }
  return out;
}
/** Fast nichts: ein Brummen, das kein Lautsprecher im Handy wiedergibt. Bei völliger Stille meint das iPhone womöglich, es läuft gar nichts. */
function hum(n: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(n).fill(128);
  for (let i = 0; i < n; i++) { const p = i % 200; if (p >= 17 && p < 83) out[i] = 129; else if (p >= 117 && p < 183) out[i] = 127; }
  return out;
}
function wav(parts: Uint8Array<ArrayBuffer>[]): Uint8Array<ArrayBuffer>[] {
  const size = parts.reduce((a, p) => a + p.length, 0), head = new DataView(new ArrayBuffer(44)), word = (at: number, s: string) => [...s].forEach((c, i) => head.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF'); head.setUint32(4, 36 + size, true); word(8, 'WAVEfmt '); head.setUint32(16, 16, true);
  head.setUint16(20, 1, true); head.setUint16(22, 1, true); head.setUint32(24, RATE, true); head.setUint32(28, RATE, true); head.setUint16(32, 1, true); head.setUint16(34, 8, true);
  word(36, 'data'); head.setUint32(40, size, true);
  return [new Uint8Array(head.buffer), ...parts];
}
/** Eine Minute ohne Glocke, für die Wache in guard.web.ts. */
export const hold = () => wav([hum(60 * RATE)]);
/** Eine WAV-Datei in Stücken. Die Stille ist immer dasselbe Stück, so bleibt auch eine Stunde klein. */
export function track(seconds: number): Uint8Array<ArrayBuffer>[] {
  const quiet = Math.round(seconds * RATE), ring = bell(), minute = hum(60 * RATE);
  return wav([...Array<Uint8Array<ArrayBuffer>>(Math.floor(quiet / minute.length)).fill(minute), minute.slice(0, quiet % minute.length), ...Array<Uint8Array<ArrayBuffer>>(ROUNDS).fill(ring)]);
}
