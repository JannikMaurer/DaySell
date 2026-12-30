// Was der Abgleich auf dem Gerät braucht: Browser bzw. Web-App. Der Zugang liegt neben den Daten der App, nie in der Sicherung.
import { SERVICES } from './services';
import type { Link } from './syncBox';
import type { Saved } from './syncEngine';

export type Mine = Link & { /** Kennung dieses Geräts. */ device: string; at: number | null };
export const CAN_SYNC = SERVICES && typeof indexedDB !== 'undefined' && typeof crypto !== 'undefined' && !!crypto.subtle;
const KEY = 'planer-b:abgleich';
export function loadLink(): Mine | null {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return v && [v.token, v.key, v.gist, v.device].every((x) => typeof x === 'string' && x) ? { ...v, at: Number.isFinite(v.at) ? v.at : null } : null; } catch { return null; }
}
export function saveLink(v: Mine | null): boolean {
  try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); return true; } catch { return false; }
}

let db: Promise<IDBDatabase> | null = null;
const open = () => (db ??= new Promise((ok, no) => {
  const r = indexedDB.open('planer-b-abgleich', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('stand');
  r.onsuccess = () => { r.result.onclose = () => { db = null; }; ok(r.result); };
  r.onerror = () => { db = null; no(r.error); };
}));
const run = async <X>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<X>): Promise<X> => {
  const d = await open();
  return new Promise((ok, no) => { const tx = d.transaction('stand', mode), r = fn(tx.objectStore('stand')); tx.oncomplete = () => ok(r.result); tx.onerror = tx.onabort = () => no(tx.error); });
};
export const loadSaved = async (): Promise<Saved | null> => { const v = await run('readonly', (s) => s.get('stand')); return v && v.cells && v.base ? (v as Saved) : null; };
export const writeSaved = (v: Saved) => run('readwrite', (s) => s.put(v, 'stand'));

/** So heißt dieses Gerät in der Liste der anderen. Das iPad gibt sich im Browser als Mac aus, hat aber einen Touchscreen. */
export function deviceName(): string {
  const a = navigator.userAgent;
  return /iPhone/.test(a) ? 'iPhone' : /iPad/.test(a) || (/Macintosh/.test(a) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(a) ? (/Mobile/.test(a) ? 'Handy' : 'Tablet') : /Windows/.test(a) ? 'Windows-Laptop' : /Macintosh/.test(a) ? 'Mac' : 'Computer';
}
export const CAN_SHARE = typeof navigator !== 'undefined' && !!navigator.share && /iPhone|iPad|Android|Macintosh/.test(navigator.userAgent);
export const shareText = (text: string): Promise<boolean> => navigator.share({ text }).then(() => true, () => false);
export const copyText = (text: string): Promise<boolean> => (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(() => true, () => false);

/** Meldet, wenn die App wieder nach vorn kommt oder das Internet zurück ist, und wenn sie gerade verlassen wird. */
export function watch(on: (what: 'back' | 'away') => void): () => void {
  const see = () => on(document.visibilityState === 'visible' ? 'back' : 'away'), back = () => on('back'), away = () => on('away');
  document.addEventListener('visibilitychange', see); window.addEventListener('online', back); window.addEventListener('pagehide', away);
  return () => { document.removeEventListener('visibilitychange', see); window.removeEventListener('online', back); window.removeEventListener('pagehide', away); };
}
export const isVisible = () => document.visibilityState === 'visible';
/** Dieselbe App in einem zweiten Fenster: Änderungen von dort sofort übernehmen. */
export function watchStore(on: () => void): () => void {
  let t: ReturnType<typeof setTimeout> | undefined;
  const f = (e: StorageEvent) => { if (e.key?.startsWith('planer-b:') && !/abgleich|prefs|lastBackup|mitteilungen/.test(e.key)) { clearTimeout(t); t = setTimeout(on, 60); } };
  window.addEventListener('storage', f);
  return () => { clearTimeout(t); window.removeEventListener('storage', f); };
}
