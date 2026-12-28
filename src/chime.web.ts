// Klang am Ende des Timers und Bildschirm wach halten: Browser bzw. Web-App.
let audio: AudioContext | null = null;
let lock: { release: () => Promise<void> } | null = null;
let want = false;

/** Muss beim Tippen auf „Starten“ laufen, sonst erlaubt Safari später keinen Ton. */
export function prepareChime(): void {
  try { audio ??= new AudioContext(); audio.resume().catch(() => {}); } catch {}
}
/** Drei weiche Glockentöne. */
export function playChime(): void {
  try {
    if (!audio) return;
    const ctx = audio, now = ctx.currentTime + 0.05;
    ctx.resume().catch(() => {});
    [659.25, 830.61, 987.77].forEach((f, i) => {
      const osc = ctx.createOscillator(), vol = ctx.createGain(), at = now + i * 0.32;
      osc.type = 'sine';
      osc.frequency.value = f;
      vol.gain.setValueAtTime(0.0001, at);
      vol.gain.exponentialRampToValueAtTime(0.28, at + 0.03);
      vol.gain.exponentialRampToValueAtTime(0.0001, at + 1.8);
      osc.connect(vol).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 1.9);
    });
  } catch {}
}
const request = async () => {
  try {
    const w = (navigator as any).wakeLock;
    if (!w || lock || document.visibilityState !== 'visible') return;
    const l = await w.request('screen');
    if (!want) { l.release().catch(() => {}); return; }
    lock = l;
    l.addEventListener('release', () => { lock = null; });
  } catch {}
};
/** Hält den Bildschirm an, solange der Timer läuft. Beim Zurückkommen neu anfordern, das iPhone gibt es beim Wegwischen frei. */
export function keepAwake(on: boolean): void {
  want = on;
  if (on) request();
  else { lock?.release().catch(() => {}); lock = null; }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (want) request(); });
