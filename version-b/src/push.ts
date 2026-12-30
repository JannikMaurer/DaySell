// Mitteilungen auch bei geschlossener App: Ein eigener kleiner Dienst verschickt sie zur richtigen Zeit. Ohne React Native.
import type { Message } from './messages';
import { newKey } from './syncBox';
import { marks, seal } from './webpush';

/** Ein Gerät, das Mitteilungen bekommt. pub: Schlüssel des Dienstes, für den es sich angemeldet hat. */
export type Sub = { id: string; endpoint: string; p256dh: string; auth: string; pub: string; name: string };
/** key: Zugang zum Dienst, nur auf den eigenen Geräten. pub: öffentlicher Schlüssel des Dienstes. */
export type PushData = { url: string; key: string; pub: string; subs: Sub[] };
export type PushTrouble = 'offline' | 'adresse' | 'fremd' | 'fehler';
export class PushError extends Error { constructor(public kind: PushTrouble) { super(kind); } }

const str = (v: unknown, max = 1000) => typeof v === 'string' && !!v && v.length <= max;
export function cleanPush(v: any): PushData | null {
  if (!v || !str(v.url) || !str(v.key, 60) || !str(v.pub, 120) || !address(v.url)) return null;
  const seen = new Set<string>(), subs: Sub[] = [];
  for (const s of Array.isArray(v.subs) ? v.subs : []) {
    if (!s || ![s.id, s.endpoint, s.p256dh, s.auth, s.pub].every((x) => str(x)) || !/^https?:\/\//.test(s.endpoint) || seen.has(s.id)) continue;
    seen.add(s.id);
    subs.push({ id: s.id, endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth, pub: s.pub, name: str(s.name, 40) ? s.name : 'Gerät' });
  }
  return { url: v.url, key: v.key, pub: v.pub, subs };
}

/** Findet die Adresse des Dienstes auch in einem ganzen Satz. */
export function address(s: string): string | null {
  const m = s.trim().match(/(?:https?:\/\/)?(?:[a-z0-9-]+(?:\.[a-z0-9-]+)+|localhost)(?::\d+)?/i)?.[0].toLowerCase();
  if (!m) return null;
  const local = /^(?:https?:\/\/)?(?:localhost|127\.0\.0\.1)(?::|$)/.test(m);
  return local ? (/^http/.test(m) ? m : `http://${m}`) : `https://${m.replace(/^https?:\/\//, '')}`;
}
const CODE = /DIENSTB1\.([\w-]{43})\.([a-z0-9.:-]+)/i;
export const pushCode = (d: PushData) => `DIENSTB1.${d.key}.${d.url.replace(/^https:\/\//, '')}`;
export function fromPushCode(s: string): { url: string; key: string } | null {
  const m = s.replace(/\s+/g, '').match(CODE), url = m && address(m[2]);
  return url ? { url, key: m![1] } : null;
}

type Fetch = typeof fetch;
async function call(f: Fetch, d: { url: string; key: string }, path: string, body: unknown): Promise<any> {
  let r: Response;
  const text = JSON.stringify(body);
  // keepalive: geht auch noch hinaus, wenn die App gleich danach zugeht. Das erlauben Browser nur für Kleines.
  try { r = await f(d.url + path, { method: 'POST', headers: { Authorization: `Bearer ${d.key}`, 'Content-Type': 'application/json' }, body: text, ...(text.length < 50_000 ? { keepalive: true } : {}) }); } catch { throw new PushError('offline'); }
  const v = await r.json().catch(() => null);
  if (r.status === 403) throw new PushError('fremd');
  if (!v || v.planer !== 1) throw new PushError(r.status === 404 || r.ok ? 'adresse' : 'fehler');
  if (!r.ok) throw new PushError('fehler');
  return v;
}

/** text: Adresse des Dienstes oder Code von einem anderen Gerät. Der erste, der sich meldet, richtet ihn ein. */
export async function connect(f: Fetch, text: string, old: PushData | null): Promise<PushData> {
  const code = fromPushCode(text), url = code?.url ?? address(text);
  if (!url) throw new PushError('adresse');
  const same = old?.url === url, key = code?.key ?? (same ? old!.key : newKey());
  const { pub } = await call(f, { url, key }, '/start', {});
  if (!str(pub, 120)) throw new PushError('adresse');
  return { url, key, pub, subs: same ? old!.subs.filter((s) => s.pub === pub) : [] };
}

/** Was auf dem Gerät ankommt. Neuere iPhones zeigen das ohne Zutun der App an, sonst übernimmt es sw.js. */
export const payload = (m: Message, home: string) => JSON.stringify({ web_push: 8030, notification: { title: m.title, ...(m.body ? { body: m.body } : {}), navigate: home, tag: m.tag, lang: 'de' } });

export type Report = Record<string, { dead: boolean; ok: number; fail: string }>;
/** Bringt den Plan des Dienstes auf den Stand der App. Verschlüsselt und geschickt wird nur, was dort noch fehlt. */
export async function plan(f: Fetch, d: PushData, list: Message[], home: string): Promise<Report> {
  const subs = d.subs.filter((s) => s.pub === d.pub);
  if (!subs.length) return {};
  const jobs = subs.flatMap((s) => list.map((m) => ({ s, m, text: payload(m, home) })));
  const ids = await marks(d.key, jobs.map(({ s, m, text }) => `${s.endpoint} ${m.at} ${m.ttl} ${text}`)), about = await marks(d.key, jobs.flatMap(({ m }) => m.about));
  let n = 0;
  const all = jobs.map((j, i) => ({ ...j, id: ids[i], g: j.m.about.map(() => about[n++]) }));
  const { need, subs: report } = await call(f, d, '/plan', { subs: subs.map((s) => ({ id: s.id, endpoint: s.endpoint })), msgs: all.map((x) => [x.id, x.s.id, x.g]) });
  const missing = new Set<string>(Array.isArray(need) ? need : []), todo = all.filter((x) => missing.has(x.id));
  for (let i = 0; i < todo.length; i += 150) {
    await call(f, d, '/add', { msgs: await Promise.all(todo.slice(i, i + 150).map(async (x) => ({ id: x.id, s: x.s.id, at: x.m.at, ttl: x.m.ttl, g: x.g, b: await seal(x.s.p256dh, x.s.auth, x.text) }))) });
  }
  return report && typeof report === 'object' ? report : {};
}
/** Schickt einem Gerät sofort etwas, unabhängig vom Plan. */
export async function sendNow(f: Fetch, d: PushData, s: Sub, m: Message, home: string): Promise<void> {
  const [id] = await marks(d.key, [`jetzt ${s.id} ${m.at}`]);
  await call(f, d, '/add', { subs: [{ id: s.id, endpoint: s.endpoint }], msgs: [{ id, s: s.id, at: m.at, ttl: m.ttl, g: [], once: true, b: await seal(s.p256dh, s.auth, payload(m, home)) }] });
}
/** Der Timer läuft nur auf diesem Gerät. Im gemeinsamen Plan nähme ihn das nächste Gerät wieder heraus, deshalb liegt er mit festen Kennungen daneben.
 *  Ein leerer Platz ersetzt, was dort noch lag, durch etwas längst Abgelaufenes: Der Dienst wirft es sofort weg. */
export async function planTimer(f: Fetch, d: PushData, s: Sub, list: (Message | null)[], home: string): Promise<void> {
  const ids = await marks(d.key, list.map((_, i) => `timer ${i} ${s.id}`));
  const msgs = await Promise.all(list.map(async (m, i) => ({ id: ids[i], s: s.id, at: m?.at ?? 0, ttl: m?.ttl ?? 60, g: [], once: true, b: m ? await seal(s.p256dh, s.auth, payload(m, home)) : '' })));
  await call(f, d, '/add', { subs: [{ id: s.id, endpoint: s.endpoint }], msgs });
}
/** Gibt den Dienst frei: Danach reicht zum Verbinden wieder die Adresse. */
export const release = (f: Fetch, d: PushData) => call(f, d, '/end', {});
export const remove = (f: Fetch, d: PushData, id: string) => call(f, d, '/remove', { id });
