// Was die Mitteilungen auf dem Gerät brauchen: Browser bzw. Web-App.
import { cleanPush, type PushData, type Sub } from './push';
import { uid } from './logic';
import { SERVICES } from './services';
import { unurl64, url64 } from './webpush';

/** Nur für dieses Gerät. on: hier eingeschaltet, sum und at: welcher Stand wann zuletzt beim Dienst ankam, timer: welcher Timer dort liegt. */
export type Me = { id: string; on: boolean; sum: string; at: number; timer: string };
/** home: erst auf den Home-Bildschirm legen, alt: iOS ist zu alt, nein: geht in diesem Browser nicht. */
export type Ability = 'ja' | 'home' | 'alt' | 'nein';
const DATA = 'planer-b:dienst', ME = 'planer-b:mitteilungen';
const read = (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const save = (k: string, v: unknown) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export const loadPush = (): PushData | null => (SERVICES ? cleanPush(read(DATA)) : null);
export const savePush = async (v: PushData | null) => save(DATA, v);
export const loadMe = (): Me => { const v = read(ME); return v && typeof v.id === 'string' && v.id ? { id: v.id, on: v.on === true, sum: String(v.sum ?? ''), at: Number(v.at) || 0, timer: String(v.timer ?? '') } : { id: uid(), on: false, sum: '', at: 0, timer: '' }; };
export const saveMe = (v: Me) => save(ME, v);

export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export function ability(): Ability {
  const alone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  if (isApple() && !alone) return 'home';
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!crypto.subtle ? 'ja' : isApple() ? 'alt' : 'nein';
}
export const permission = (): NotificationPermission => ('Notification' in window ? Notification.permission : 'denied');
/** Muss direkt beim Tippen aufgerufen werden, sonst fragt das iPhone nicht. */
export const askPermission = () => Notification.requestPermission();
/** Adresse der App, sie öffnet sich beim Antippen einer Mitteilung. */
export const homeUrl = () => location.origin + location.pathname.replace(/[^/]*$/, '');

/** Der eigene Dienst im Hintergrund. Version A liegt einen Ordner höher und hätte sonst mit ihrem auch diese Seite übernommen. */
async function own(): Promise<ServiceWorkerRegistration> {
  for (let i = 0; i < 60; i++) {
    const r = await navigator.serviceWorker.getRegistration();
    if (r?.active && r.scope === homeUrl()) return r;
    await new Promise((go) => setTimeout(go, 200));
  }
  throw new Error('Kein Dienst im Hintergrund');
}
const worker = () => Promise.race([own(), new Promise<never>((_, no) => setTimeout(() => no(new Error('Kein Dienst im Hintergrund')), 10_000))]);
type Address = Pick<Sub, 'endpoint' | 'p256dh' | 'auth' | 'pub'>;
/** Meldet das Gerät beim Mitteilungsdienst des Browsers an oder nimmt die bestehende Anmeldung, wenn sie noch passt. */
export async function subscribe(pub: string, fresh = false): Promise<Address> {
  const { pushManager } = await worker();
  let s = await pushManager.getSubscription();
  const same = s?.options.applicationServerKey && url64(new Uint8Array(s.options.applicationServerKey)) === pub;
  if (s && (fresh || !same)) { await s.unsubscribe().catch(() => false); s = null; }
  s ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unurl64(pub) });
  const key = (n: PushEncryptionKeyName) => url64(new Uint8Array(s!.getKey(n)!));
  return { endpoint: s.endpoint, p256dh: key('p256dh'), auth: key('auth'), pub };
}
export const unsubscribe = async () => { await (await (await worker()).pushManager.getSubscription())?.unsubscribe(); };

/** Eine Mitteilung vom Gerät selbst, ohne Dienst und ohne Internet. Der Reihe nach, damit sie beim schnellen Zurückkommen nicht stehen bleibt. */
let notes: Promise<unknown> = Promise.resolve();
export function showNote(n: { tag: string; title: string; body: string }, loud = false, always = false): void {
  notes = notes.then(async () => {
    if (document.visibilityState === 'visible' && !always) return;
    await (await worker()).showNotification(n.title, { body: n.body, tag: n.tag, lang: 'de', silent: !loud, icon: `${homeUrl()}schwan-192.png`, badge: `${homeUrl()}schwan-192.png` });
  }).catch(() => {});
}
export function clearNote(tag: string): void {
  notes = notes.then(async () => { for (const n of await (await worker()).getNotifications({ tag })) n.close(); }).catch(() => {});
}
/** Steht unter diesem Namen gerade eine Mitteilung da? */
export const hasNote = async (tag: string): Promise<boolean> => { try { return (await (await worker()).getNotifications({ tag })).length > 0; } catch { return false; } };

const NOTE = 'planer-b:mitteilungen-zettel', AGAIN = 2 * 3_600_000;
/** Der stille Zettel beim Schließen der App. Weggewischt kommt er erst wieder, wenn sich etwas geändert hat oder zwei Stunden vorbei sind. null: Es ist nichts mehr offen. */
export function leaveNote(n: { tag: string; title: string; body: string } | null, tag: string): void {
  notes = notes.then(async () => {
    if (document.visibilityState === 'visible') return;
    const w = await worker(), there = await w.getNotifications({ tag }), last = read(NOTE), text = n ? `${n.title}\n${n.body}` : '';
    if (!n) { there.forEach((x) => x.close()); save(NOTE, null); return; }
    if (last?.text === text && (there.length || Date.now() - last.at < AGAIN)) return;
    await w.showNotification(n.title, { body: n.body, tag, lang: 'de', silent: true, icon: `${homeUrl()}schwan-192.png`, badge: `${homeUrl()}schwan-192.png` });
    save(NOTE, { text, at: Date.now() });
  }).catch(() => {});
}
