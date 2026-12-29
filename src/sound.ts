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
/** Eine WAV-Datei in Stücken. Die Stille ist immer dasselbe Stück, so bleibt auch eine Stunde klein. */
export function track(seconds: number): Uint8Array<ArrayBuffer>[] {
  const quiet = Math.round(seconds * RATE), ring = bell(), size = quiet + ring.length * ROUNDS, head = new DataView(new ArrayBuffer(44)), minute = new Uint8Array(60 * RATE).fill(128);
  const word = (at: number, s: string) => [...s].forEach((c, i) => head.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF'); head.setUint32(4, 36 + size, true); word(8, 'WAVEfmt '); head.setUint32(16, 16, true);
  head.setUint16(20, 1, true); head.setUint16(22, 1, true); head.setUint32(24, RATE, true); head.setUint32(28, RATE, true); head.setUint16(32, 1, true); head.setUint16(34, 8, true);
  word(36, 'data'); head.setUint32(40, size, true);
  return [new Uint8Array(head.buffer), ...Array<Uint8Array<ArrayBuffer>>(Math.floor(quiet / minute.length)).fill(minute), minute.slice(0, quiet % minute.length), ...Array<Uint8Array<ArrayBuffer>>(ROUNDS).fill(ring)];
}
