// Verschlüsselt Mitteilungen schon auf dem Gerät (RFC 8291 und 8188). Der Dienst, der sie verschickt, kennt nur die Uhrzeit, nie den Text.
import { fromB64, toB64 } from './syncBox';

export const url64 = (b: Uint8Array) => toB64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unurl64 = (s: string) => fromB64(s.replace(/-/g, '+').replace(/_/g, '/'));
const U = new TextEncoder(), EC = { name: 'ECDH', namedCurve: 'P-256' } as const;
const join = (...l: Uint8Array[]) => { const out = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { out.set(x, i); i += x.length; } return out; };
const hkdf = async (secret: Uint8Array<ArrayBuffer>, salt: Uint8Array<ArrayBuffer>, info: Uint8Array<ArrayBuffer>, size: number) =>
  new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']), size * 8));

/** p256dh und auth stammen aus der Anmeldung des Geräts, das die Mitteilung bekommt. */
export async function seal(p256dh: string, auth: string, text: string): Promise<string> {
  const to = unurl64(p256dh), salt = crypto.getRandomValues(new Uint8Array(16));
  const pair = await crypto.subtle.generateKey(EC, true, ['deriveBits']), from = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', to, EC, false, []) }, pair.privateKey, 256));
  const ikm = await hkdf(shared, unurl64(auth), join(U.encode('WebPush: info\0'), to, from), 32);
  const key = await hkdf(ikm, salt, join(U.encode('Content-Encoding: aes128gcm\0')), 16), nonce = await hkdf(ikm, salt, join(U.encode('Content-Encoding: nonce\0')), 12);
  const box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']), join(U.encode(text), new Uint8Array([2]))));
  return url64(join(salt, new Uint8Array([0, 0, 16, 0, from.length]), from, box));
}

/** Kennung ohne Inhalt: gleicher Text ergibt dieselbe Kennung, ohne den Schlüssel lässt sich nichts daraus lesen. */
export async function marks(key: string, list: string[]): Promise<string[]> {
  const k = await crypto.subtle.importKey('raw', unurl64(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Promise.all(list.map(async (s) => url64(new Uint8Array(await crypto.subtle.sign('HMAC', k, U.encode(s))).slice(0, 12))));
}
