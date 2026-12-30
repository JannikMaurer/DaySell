// Erinnert ohne Internet, ohne Dienst und ohne andere App.
//
// Eine Web-App darf keine Mitteilung im Voraus planen, und im Hintergrund hält das iPhone sie an. Außer sie spielt Ton ab.
// Die Wache spielt deshalb einen Ton, den man nicht hört, schaut dabei auf die Uhr und zeigt die Mitteilungen selbst.
// Auf dem Sperrbildschirm steht so lange, was als Nächstes kommt.
import { useEffect, useState } from 'react';
import { others } from './chime';
import type { Message } from './messages';
import { clearNote, hasNote, homeUrl, showNote } from './pushStore';
import { hold } from './sound';

/** ruht: Musik, ein Anruf oder ein Tipp auf dem Sperrbildschirm hat sie angehalten. */
export type GuardState = 'aus' | 'an' | 'ruht';
/** So lange hat der Dienst Zeit, wenn das Gerät Internet hat. Erst dann meldet sich die Wache, sonst käme alles doppelt. */
const FIRST = 40_000;
const HALTED = { tag: 'wache', title: 'Erinnern ohne Internet ist angehalten', body: 'Öffne kurz den Planer, dann geht es weiter.' };

let el: HTMLAudioElement | null = null, state: GuardState = 'aus', held = false, byHand = false;
let list: Message[] = [], pushed = false, clock: ReturnType<typeof setInterval> | undefined, shown = '', from = 0, placed = 0;
/** told: worum es schon ging. Wie beim Dienst kommt dazu keine zweite, zum Beispiel nach „In einer Stunde“ nicht noch „In 10 Minuten“. */
const done = new Set<string>(), told = new Set<string>(), seers = new Set<(s: GuardState) => void>();
const again = (m: Message) => m.about.length > 0 && m.about.every((a) => told.has(a));
const key = (m: Message) => `${m.tag} ${m.at}`, visible = () => document.visibilityState === 'visible';
const session = () => (navigator as { mediaSession?: MediaSession }).mediaSession;
const quietly = (fn: () => void) => { try { fn(); } catch {} };
const set = (s: GuardState) => { if (s !== state) { state = s; seers.forEach((f) => f(s)); } };
const time = (at: number) => { const d = new Date(at), n = new Date(), day = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1).toDateString(); return `${d.toDateString() === n.toDateString() ? 'heute' : d.toDateString() === day ? 'morgen' : d.toLocaleDateString('de-DE', { weekday: 'long' })} um ${d.toLocaleTimeString('de-DE', { hour: 'numeric', minute: '2-digit' })} Uhr`; };

/** Sperrbildschirm: die nächste Mitteilung, und wie lange es bis dahin noch dauert. */
function label(fresh = false): void {
  if (held || state === 'aus') return;
  const now = Date.now(), n = list.find((m) => m.at > now && !again(m)), id = n ? key(n) + n.title : '-';
  if (fresh || id !== shown) {
    shown = id; from = now; placed = 0;
    quietly(() => {
      const m = session();
      if (!m) return;
      m.metadata = new MediaMetadata({ title: n ? n.title : 'Gerade steht nichts an', artist: n ? `Erinnert dich ${time(n.at)}` : 'Dein Planer passt auf', artwork: [{ src: `${homeUrl()}schwan-512.png`, sizes: '512x512', type: 'image/png' }] });
      m.setActionHandler('pause', () => { byHand = true; el?.pause(); quietly(() => { m.playbackState = 'paused'; }); set('ruht'); });
      m.setActionHandler('play', () => { play(); });
      for (const a of ['seekto', 'seekforward', 'seekbackward'] as const) quietly(() => m.setActionHandler(a, null));
    });
  }
  if (n && now - placed > 20_000) { placed = now; quietly(() => session()?.setPositionState({ duration: (n.at - from) / 1000, position: (now - from) / 1000, playbackRate: 1 })); }
}
function fire(m: Message): void {
  // Mit Internet kommt sie vom Dienst. Bleibt sie aus, springt die Wache ein.
  const wait = pushed && navigator.onLine ? FIRST : 0;
  setTimeout(async () => { if (state === 'aus' || (wait && await hasNote(m.tag))) return; showNote(m, true, true); }, wait);
}
function check(): void {
  if (state === 'aus') return;
  const now = Date.now();
  for (const m of list) {
    if (m.at > now || done.has(key(m))) continue;
    done.add(key(m));
    if (again(m)) continue;
    m.about.forEach((a) => told.add(a));
    // War die Wache angehalten, kommt sie noch nach. Wer die App dann selbst öffnet, sieht es dort.
    if (now - m.at < (visible() ? 120_000 : Math.min(m.ttl, 3600) * 1000)) fire(m);
  }
  label();
}
function play(): Promise<boolean> {
  byHand = false;
  quietly(() => { const a = (navigator as { audioSession?: { type: string } }).audioSession; if (a) a.type = 'playback'; });
  const p = el!.play().then(() => true, () => false);
  label(true); quietly(() => { const m = session(); if (m) m.playbackState = 'playing'; });
  return p;
}
others.hush = () => { if (state !== 'aus') { held = true; el?.pause(); } };
others.back = () => { if (!held) return; held = false; if (state !== 'aus' && !byHand) play(); };

/** Muss direkt beim Tippen laufen, sonst erlaubt das iPhone keinen Ton. false: Es ging nicht. */
export async function startGuard(l: Message[]): Promise<boolean> {
  if (!el) {
    const a = el = new Audio(URL.createObjectURL(new Blob(hold(), { type: 'audio/wav' })));
    a.loop = true;
    a.ontimeupdate = check;
    a.onplaying = () => { if (state !== 'aus') { set('an'); clearNote(HALTED.tag); check(); } };
    a.onpause = () => setTimeout(() => {
      if (state === 'aus' || held || !a.paused || byHand) return;
      set('ruht');
      if (!visible()) showNote(HALTED);
    }, 800);
  }
  list = l; done.clear(); set('an');
  clearInterval(clock); clock = setInterval(check, 5000);
  const ok = await play();
  if (!ok) stopGuard();
  return ok;
}
export function stopGuard(): void {
  if (state === 'aus') return;
  set('aus'); clearInterval(clock); shown = '';
  clearNote(HALTED.tag);
  el?.pause();
  if (held) { held = false; return; }
  quietly(() => { const a = (navigator as { audioSession?: { type: string } }).audioSession; if (a) a.type = 'auto'; });
  quietly(() => { const m = session(); if (!m) return; m.metadata = null; m.playbackState = 'none'; m.setPositionState(); for (const a of ['pause', 'play'] as const) m.setActionHandler(a, null); });
}
// Zurück in der App läuft sie von selbst weiter.
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (visible() && state !== 'aus' && !held && el?.paused) play(); });

/** Der Stand der Wache. left: was davon noch kommt. next: was wann kommt. on: Der Dienst schickt dasselbe, sobald Internet da ist. */
export function useGuard(next: Message[], on: boolean): { state: GuardState; online: boolean; left: () => Message[] } {
  const [now, setNow] = useState(state), [online, setOnline] = useState(navigator.onLine);
  useEffect(() => { seers.add(setNow); return () => { seers.delete(setNow); }; }, []);
  useEffect(() => {
    const see = () => setOnline(navigator.onLine);
    window.addEventListener('online', see); window.addEventListener('offline', see);
    return () => { window.removeEventListener('online', see); window.removeEventListener('offline', see); };
  }, []);
  // Erst nachsehen, was gerade fällig ist: In der neuen Liste steht es nicht mehr.
  useEffect(() => { pushed = on; check(); list = next; label(); }, [next, on]);
  return { state: now, online, left: () => next.filter((m) => m.at > Date.now() && !again(m)) };
}
