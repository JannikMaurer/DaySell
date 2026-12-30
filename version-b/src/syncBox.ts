// Verschlüsselung und Geräte-Code für den Abgleich. Auf GitHub liegt nur Unlesbares, der Schlüssel dazu steckt im Code der eigenen Geräte.
const U = new TextEncoder(), D = new TextDecoder();
export function toB64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}
export const fromB64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const url = (s: string) => s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unurl = (s: string) => s.replace(/-/g, '+').replace(/_/g, '/');

export const newKey = () => url(toB64(crypto.getRandomValues(new Uint8Array(32))));
const load = (key: string) => crypto.subtle.importKey('raw', fromB64(unurl(key)), 'AES-GCM', false, ['encrypt', 'decrypt']);
const pipe = async (b: Uint8Array<ArrayBuffer>, by: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(by)).arrayBuffer());

/** name wird mitgeprüft: Eine Datei lässt sich nicht unbemerkt gegen eine andere tauschen. */
export async function lock(key: string, name: string, b: Uint8Array<ArrayBuffer>): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: U.encode(name) }, await load(key), b)), out = new Uint8Array(12 + c.length);
  out.set(iv); out.set(c, 12);
  return toB64(out);
}
export async function unlock(key: string, name: string, s: string): Promise<Uint8Array<ArrayBuffer>> {
  const b = fromB64(s.trim());
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: U.encode(name) }, await load(key), b.slice(12)));
}
/** Texte werden vorher gepackt, wo der Browser das kann. Das erste Zeichen sagt, ob. */
export async function lockText(key: string, name: string, s: string): Promise<string> {
  const b = U.encode(s) as Uint8Array<ArrayBuffer>;
  return typeof CompressionStream === 'undefined' ? 'p' + (await lock(key, name, b)) : 'z' + (await lock(key, name, await pipe(b, new CompressionStream('gzip'))));
}
export async function unlockText(key: string, name: string, s: string): Promise<string> {
  const x = s.trim(), b = await unlock(key, name, x.slice(1));
  return D.decode(x[0] === 'z' ? await pipe(b, new DecompressionStream('gzip')) : b);
}
export const lockPhoto = (key: string, name: string, data: string) => lock(key, name, fromB64(data.slice(data.indexOf(',') + 1))).then((s) => data.slice(5, data.indexOf(';')) + ';' + s);
export const unlockPhoto = async (key: string, name: string, s: string) => { const i = s.indexOf(';'); return `data:${s.slice(0, i)};base64,${toB64(await unlock(key, name, s.slice(i + 1)))}`; };

/* ---------- Geräte-Code ---------- */
/** token: Zugang zu GitHub, key: zum Entschlüsseln, gist: wo der Abgleich liegt. */
export type Link = { token: string; key: string; gist: string };
const CODE = /PLANERB1\.([0-9a-f]{8,64})\.([\w-]{43})\.(\w{20,255})/;
export const toCode = (l: Link) => `PLANERB1.${l.gist}.${l.key}.${l.token}`;
/** Findet den Code auch in einer ganzen Nachricht. Umbrüche beim Kopieren stören nicht. */
export function fromCode(s: string): Link | null {
  const m = s.match(CODE) ?? s.replace(/\s+/g, '').match(CODE);
  return m ? { gist: m[1], key: m[2], token: m[3] } : null;
}
export const tokenIn = (s: string) => s.replace(/\s+/g, '').match(/(?:github_pat_|gh[pousr]_)\w{20,250}/)?.[0] ?? null;
