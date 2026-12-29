// Klang am Ende des Timers, Restzeit auf dem Sperrbildschirm und Bildschirm wach halten: Browser bzw. Web-App.
import { track } from './sound';
import { homeUrl } from './pushStore';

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

/* ---------- Der Timer als Ton: läuft auch bei gesperrtem Bildschirm und ohne Internet ---------- */
/** Was auf dem Sperrbildschirm getippt wird, und ob der Ton gerade läuft. */
export type Lock = { onPause: () => void; onPlay: () => void; onState: (sounding: boolean) => void };
type Sound = { el: HTMLAudioElement; url: string; len: number; what: string; /** Wann der Ton bei null stand. */ from: number; lock: Lock };
let sound: Sound | null = null;
/** Die Wache (guard.web.ts) macht Platz, solange der Timer spielt, und danach weiter. Zwei Töne zugleich erlaubt nicht jedes iPhone. */
export const others = { hush: () => {}, back: () => {} };
const session = () => (navigator as { mediaSession?: MediaSession }).mediaSession;
const quietly = (fn: () => void) => { try { fn(); } catch {} };

/** Nach einem Anruf oder anderer Musik hinkt der Ton hinterher: Es zählt die Uhr. */
function place(s: Sound): void {
  const at = Math.max(0, (Date.now() - s.from) / 1000);
  if (Math.abs(s.el.currentTime - at) > 1.5 && at < s.len) s.el.currentTime = at;
  quietly(() => session()?.setPositionState({ duration: s.len, position: Math.min(at, s.len), playbackRate: 1 }));
}
/** Der Timer auf dem Sperrbildschirm. */
function label(s: Sound): void {
  quietly(() => {
    const m = session();
    if (!m) return;
    m.metadata = new MediaMetadata({ title: s.what || 'Zeit für mich', artist: 'Timer', artwork: [{ src: `${homeUrl()}schwan-512.png`, sizes: '512x512', type: 'image/png' }] });
    m.setActionHandler('pause', () => s.lock.onPause()); m.setActionHandler('play', () => s.lock.onPlay());
    // Vor- und Zurückspulen würde nur den Ton verschieben, nicht die Zeit.
    for (const a of ['seekto', 'seekforward', 'seekbackward'] as const) quietly(() => m.setActionHandler(a, () => { if (sound) place(sound); }));
  });
}
/** Muss direkt beim Tippen auf „Starten“ oder „Weiter“ laufen, sonst erlaubt Safari keinen Ton. left: Sekunden, die noch fehlen. */
export function playTimer(run: { what: string; len: number; left: number }, lock: Lock): void {
  if (sound && (sound.len !== run.len || sound.what !== run.what || sound.el.ended)) stopTimer();
  try {
    if (!sound) {
      const url = URL.createObjectURL(new Blob(track(run.len), { type: 'audio/wav' })), el = new Audio(url), s: Sound = { el, url, len: run.len, what: run.what, from: 0, lock };
      el.onplaying = () => { if (sound === s) { place(s); s.lock.onState(true); } };
      el.onpause = () => { if (sound === s) s.lock.onState(false); };
      el.onended = () => { if (sound === s) stopTimer(); };
      sound = s;
    }
    others.hush();
    // Wie Musik, nicht wie ein Nebengeräusch: Das läuft auch bei gesperrtem Bildschirm und auf „lautlos“.
    quietly(() => { const a = (navigator as { audioSession?: { type: string } }).audioSession; if (a) a.type = 'playback'; });
    label(sound);
    sound.lock = lock;
    sound.from = Date.now() - (run.len - run.left) * 1000;
    sound.el.currentTime = run.len - run.left;
    sound.el.play().catch(() => lock.onState(false));
    quietly(() => { const m = session(); if (m) m.playbackState = 'playing'; });
  } catch { stopTimer(); }
}
export function pauseTimer(): void {
  sound?.el.pause();
  quietly(() => { const m = session(); if (m && sound) m.playbackState = 'paused'; });
  others.back();
}
export function stopTimer(): void {
  const s = sound;
  if (!s) return;
  sound = null;
  s.lock.onState(false);
  s.el.pause(); s.el.removeAttribute('src'); s.el.load();
  URL.revokeObjectURL(s.url);
  quietly(() => { const a = (navigator as { audioSession?: { type: string } }).audioSession; if (a) a.type = 'auto'; });
  quietly(() => {
    const m = session();
    if (!m) return;
    m.metadata = null; m.playbackState = 'none';
    for (const a of ['pause', 'play', 'seekto', 'seekforward', 'seekbackward'] as const) quietly(() => m.setActionHandler(a, null));
  });
  others.back();
}
/** Der Ton läutet am Ende selbst. Ist die App dabei offen, reicht einmal. */
export function isRinging(): boolean {
  const s = sound;
  if (!s || s.el.paused) return false;
  if (document.visibilityState === 'visible') setTimeout(() => { if (sound === s) stopTimer(); }, 3400);
  return true;
}
// Zurück in der App: Hat ein Anruf den Ton angehalten, geht er weiter. Läutet er noch, ist es jetzt genug.
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  const s = sound;
  if (!s || document.visibilityState !== 'visible') return;
  if ((Date.now() - s.from) / 1000 >= s.len) stopTimer();
  else if (s.el.paused && session()?.playbackState === 'playing') s.el.play().catch(() => {});
});
