// Fotos für Pläne und Vision Board: Browser bzw. Web-App. Sie liegen einzeln in IndexedDB, dort ist viel mehr Platz als im Textspeicher.
import { isPhoto } from './plans';

let db: Promise<IDBDatabase> | null = null;
const open = () => (db ??= new Promise((ok, no) => {
  const r = indexedDB.open('planer-b-fotos', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('fotos');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => { db = null; no(r.error); };
}));
async function run<X>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<X>): Promise<X> {
  const d = await open();
  return new Promise((ok, no) => {
    const tx = d.transaction('fotos', mode), r = fn(tx.objectStore('fotos'));
    tx.oncomplete = () => ok(r.result);
    tx.onerror = tx.onabort = () => no(tx.error);
  });
}

export async function loadPhotos(): Promise<Record<string, string>> {
  try {
    const [keys, values] = await Promise.all([run('readonly', (s) => s.getAllKeys()), run('readonly', (s) => s.getAll())]);
    return Object.fromEntries(keys.map((k, i) => [String(k), values[i]]).filter(([, v]) => isPhoto(v)));
  } catch { return {}; }
}
export const savePhoto = (id: string, data: string): Promise<boolean> => run('readwrite', (s) => s.put(data, id)).then(() => true, () => false);
export const dropPhoto = (id: string): Promise<boolean> => run('readwrite', (s) => s.delete(id)).then(() => true, () => false);

/** Bittet den Browser, die Einträge zu behalten, auch wenn der Platz knapp wird oder die App lange zu war. */
export async function keepStorage(): Promise<void> {
  try { if (!(await navigator.storage.persisted())) await navigator.storage.persist(); } catch {}
}

/** Verkleinert auf höchstens 1200 Punkte Kantenlänge, damit viele Fotos hineinpassen. */
async function shrink(file: Blob, max = 1200): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const f = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * f));
    c.height = Math.max(1, Math.round(img.naturalHeight * f));
    const g = c.getContext('2d')!;
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL('image/jpeg', 0.78);
    // Manche Dienste liefern statt „nicht da“ ein leeres Pünktchen.
    if (!isPhoto(out) || img.naturalWidth < 20) throw new Error('leer');
    return out;
  } finally { URL.revokeObjectURL(url); }
}

/** Lässt ein Foto aussuchen. null bei Abbruch, Fehler mit verständlichem Text, wenn es sich nicht öffnen lässt. */
export function pickPhoto(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    input.onchange = () => {
      const f = input.files?.[0];
      input.remove();
      if (!f) return resolve(null);
      shrink(f).then(resolve, () => reject(new Error('Dieses Bild lässt sich nicht öffnen.')));
    };
    input.addEventListener('cancel', () => { input.remove(); resolve(null); });
    document.body.appendChild(input);
    input.click();
  });
}

/* ---------- Bilder und Suchen aus dem Internet ---------- */
export const CAN_LOAD = true;
async function get(url: string, ms: number): Promise<Response> {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms);
  try { return await fetch(url, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); } finally { clearTimeout(t); }
}
export async function loadJson(url: string): Promise<unknown> {
  const r = await get(url, 20_000);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
/** Lädt ein Bild und verkleinert es für die Buchliste. null, wenn es das Bild nicht gibt. */
export async function loadPicture(url: string): Promise<string | null> {
  const r = await get(url, 20_000);
  return r.ok ? shrink(await r.blob(), 640) : null;
}
