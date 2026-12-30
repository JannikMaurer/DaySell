// Ablauf eines Abgleichs über geheime Gists im eigenen GitHub-Konto. Jedes Gerät schreibt nur seine eigene Datei und liest die der anderen,
// deshalb kann keins etwas vom anderen überschreiben. Ohne React Native, damit es sich prüfen lässt.
import { ahead, build, flatten, join, lastTime, merge, photoIds, stamp, texts, type Cells, type Shared } from './sync';
import { lockPhoto, lockText, newKey, unlockPhoto, unlockText, type Link } from './syncBox';

export type Trouble = 'offline' | 'key' | 'rights' | 'gone' | 'code' | 'newer' | 'full' | 'busy' | 'other';
export class SyncError extends Error { constructor(public kind: Trouble, public wait = 0) { super(kind); } }
/** Stand des letzten Abgleichs. base: was damals auf dem Gerät stand, mine: Fotos, die dieses Gerät hochgeladen hat. */
export type Saved = { /** Zu welchem Abgleich der Stand gehört. */ gist: string; cells: Cells; base: Record<string, string>; clock: number; sent: string[]; mine: string[] };
export type Device = { id: string; name: string; at: number };
export type Host = {
  fetch: typeof fetch; now: () => number;
  load: () => Promise<Saved | null>; save: (s: Saved) => Promise<unknown>;
  read: () => Shared; /** false, wenn der Speicher voll ist. */ write: (s: Shared) => Promise<boolean>;
  /** Alles bis hierher Eingetragene ist sicher auf dem Gerät. */ settle: () => Promise<boolean>;
  /** Etwas auf dem Gerät ließ sich beim Start nicht lesen. */ hurt?: () => boolean; /** Alles ist wieder da. */ healed?: () => void;
  photo: (id: string) => string | undefined; keepPhotos: (p: Record<string, string>) => Promise<boolean>;
};

const API = 'https://api.github.com', STATE = 'Mein Planer B: Abgleich', PHOTOS = 'Mein Planer B: Fotos', NOTE = 'LIES-MICH.md';
const NOTE_TEXT = 'Hier gleicht Version B der Planer-App ihre Daten zwischen deinen Geräten ab. Alles ist verschlüsselt. Bitte nicht löschen, solange du den Abgleich nutzt.\n';
const FORMAT = 1, PER_GIST = 200, BATCH = 1_500_000;
type File = { filename: string; raw_url?: string; content?: string; truncated?: boolean };
type Photo = File & { gist: string };
type Gist = { id: string; description: string | null; files: Record<string, File> };
/** Zu jedem Abgleich gehören eigene Fotos: Mit einem neuen Schlüssel wären die alten nicht lesbar. */
const photoTitle = (gist: string) => `${PHOTOS} (${gist.slice(0, 8)})`;
const fileOf = (device: string) => `geraet-${device}.txt`, photoOf = (id: string) => `foto-${encodeURIComponent(id)}.txt`;

/** Eine Anfrage an GitHub, mit verständlicher Unterscheidung, was schiefging. */
async function call(host: Host, token: string, method: string, path: string, body?: unknown, etag?: string): Promise<Response> {
  const data = body === undefined ? undefined : JSON.stringify(body);
  let r: Response;
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 30_000);
  try {
    r = await host.fetch(API + path, {
      method, signal: stop.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', body: data,
      // Kleine Änderungen kommen auch dann noch an, wenn die App gerade geschlossen wird.
      keepalive: !!data && data.length < 60_000,
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(etag ? { 'If-None-Match': etag } : {}) },
    });
  } catch { throw new SyncError('offline'); } finally { clearTimeout(t); }
  if (r.ok || r.status === 304) return r;
  if (r.status === 401) throw new SyncError('key');
  if (r.status === 404 || r.status === 410) throw new SyncError('gone');
  const after = +(r.headers.get('retry-after') ?? 0) * 1000, reset = r.headers.get('x-ratelimit-remaining') === '0' ? +(r.headers.get('x-ratelimit-reset') ?? 0) * 1000 - host.now() : 0;
  if (r.status === 429 || (r.status === 403 && (after || reset > 0 || /rate limit/i.test(await r.clone().text().catch(() => ''))))) throw new SyncError('busy', Math.max(after, reset, 60_000));
  if (r.status === 403) throw new SyncError('rights');
  throw new SyncError('other', 30_000);
}
const json = async <X>(r: Response): Promise<X> => { try { return (await r.json()) as X; } catch { throw new SyncError('offline'); } };
async function raw(host: Host, url: string): Promise<string> {
  // Ohne Zugang: Die Adresse selbst ist geheim, und der Zugang gehört nur zu api.github.com.
  try { const r = await host.fetch(url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.ok) return await r.text(); } catch {}
  throw new SyncError('offline');
}
async function gists(host: Host, token: string, title: string): Promise<Gist[]> {
  const out: Gist[] = [];
  for (let page = 1; page <= 10; page++) {
    const l = await json<Gist[]>(await call(host, token, 'GET', `/gists?per_page=100&page=${page}`));
    out.push(...l.filter((g) => g.description === title));
    if (l.length < 100) break;
  }
  return out;
}
const create = async (host: Host, token: string, description: string, files: Record<string, { content: string }>) =>
  json<Gist>(await call(host, token, 'POST', '/gists', { description, public: false, files: { [NOTE]: { content: NOTE_TEXT }, ...files } }));

/** Prüft den Zugang und legt einen neuen Abgleich an. null, wenn es in dem Konto schon einen gibt. */
export async function begin(host: Host, token: string, force: boolean): Promise<Link | null> {
  if ((await gists(host, token, STATE)).length && !force) return null;
  return { token, key: newKey(), gist: (await create(host, token, STATE, {})).id };
}
/** Prüft einen Geräte-Code. */
export async function check(host: Host, link: Link): Promise<void> {
  const g = await json<Gist>(await call(host, link.token, 'GET', `/gists/${link.gist}`));
  for (const f of Object.values(g.files)) if (f.filename.startsWith('geraet-')) { await read(host, link, f); return; }
}
type Part = { v: number; name: string; at: number; cells: Record<string, [number, string, number, unknown?]> };
async function read(host: Host, link: Link, f: File): Promise<Part> {
  const s = f.truncated || f.content == null ? await raw(host, f.raw_url ?? '') : f.content;
  let p: Part;
  try { p = JSON.parse(await unlockText(link.key, f.filename, s)); } catch { throw new SyncError('code'); }
  if (p.v > FORMAT) throw new SyncError('newer');
  return p;
}
const pack = (c: Cells): Part['cells'] => Object.fromEntries(Object.entries(c).map(([k, x]) => [k, x.v === undefined ? [x.t, x.d, x.c] : [x.t, x.d, x.c, x.v]]));
const unpack = (c: Part['cells']): Cells => Object.fromEntries(Object.entries(c).map(([k, x]) => [k, x.length > 3 ? { t: x[0], d: x[1], c: x[2], v: x[3] } : { t: x[0], d: x[1], c: x[2] }]));

/** changed: Auf diesem Gerät wurde etwas geändert. quick: Die App geht gerade zu, nur noch schnell hochladen. */
export type Sync = (how: { changed: boolean; quick?: boolean }) => Promise<Device[]>;

export function createSync(link: Link, device: string, deviceName: string, host: Host): Sync {
  let saved: Saved | null = null, first = true, open = true, etag = '', remote: Cells = {}, swept = false, listed = 0, photoFiles: Record<string, Photo> = {}, photoGists: { id: string; count: number }[] = [];
  const seen: Record<string, { text: string; part: Part }> = {}, broken = new Set<string>();
  const own = fileOf(device);

  /** Liest, was die Geräte zuletzt hochgeladen haben. */
  async function pull() {
    const r = await call(host, link.token, 'GET', `/gists/${link.gist}`, undefined, etag);
    if (r.status === 304) return false;
    const g = await json<Gist>(r);
    let fresh = false;
    for (const f of Object.values(g.files)) {
      if (!f.filename.startsWith('geraet-')) continue;
      const mark = f.truncated ? f.raw_url ?? '' : f.content ?? '';
      if (seen[f.filename]?.text === mark) continue;
      const part = await read(host, link, f);
      seen[f.filename] = { text: mark, part };
      remote = merge(remote, unpack(part.cells)).cells;
      fresh = true;
    }
    etag = r.headers.get('etag') ?? '';
    return fresh;
  }

  /** Trägt eigene Änderungen ein und übernimmt fremde. Ohne Pause dazwischen, damit nichts verloren geht, was gerade getippt wird. */
  async function mix() {
    if (saved && saved.gist !== link.gist) {
      // Neuer Geräte-Code. Kennt der neue Abgleich etwas von hier, geht es normal weiter, sonst kommt dieses Gerät wie ein fremdes dazu.
      const known = !Object.keys(remote).length || Object.keys(saved.cells).some((k) => !/^(x|tt|s)\//.test(k) && remote[k]);
      saved = known ? { ...saved, gist: link.gist, sent: [], mine: [] } : null;
    }
    const mine = host.read(), clock = Math.max(host.now(), saved?.clock ?? 0, lastTime(remote));
    let cells: Cells, tick = clock;
    if (!saved) {
      const r = Object.keys(remote).length ? join(mine, remote, clock, device) : stamp({}, {}, flatten(mine), clock, device);
      ({ cells, clock: tick } = r);
    } else {
      const now = flatten(mine), base = Object.keys(saved.base), lost = base.filter((k) => !(k in now)).length;
      // Fehlt beim Start plötzlich fast alles, war der Speicher des Geräts beschädigt. Dann wird nichts gelöscht, sondern wiederhergestellt.
      const r = stamp(saved.cells, saved.base, now, clock, device, first && (!!host.hurt?.() || (lost > 20 && lost > base.length / 2)));
      cells = merge(r.cells, remote).cells; tick = r.clock;
    }
    const next = build(cells, mine), before = texts(flatten(mine)), after = texts(flatten(next));
    const same = Object.keys(before).length === Object.keys(after).length && Object.keys(before).every((k) => before[k] === after[k]);
    const state: Saved = { gist: link.gist, cells, base: same ? before : after, clock: tick, sent: saved?.sent ?? [], mine: saved?.mine ?? [] };
    // Erst die Daten, dann der Vermerk: Bricht es dazwischen ab, wird höchstens etwas noch einmal übertragen.
    const ok = (same || (await host.write(next))) && (await host.settle());
    if (!ok) throw new SyncError('full');
    if (first) host.healed?.();
    saved = state; first = false;
    await host.save(saved);
  }

  async function push() {
    if (!saved || !ahead(saved.cells, remote)) return;
    const cells = saved.cells, part: Part = { v: FORMAT, name: deviceName, at: host.now(), cells: pack(cells) };
    const content = await lockText(link.key, own, JSON.stringify(part));
    await call(host, link.token, 'PATCH', `/gists/${link.gist}`, { files: { [own]: { content } } });
    seen[own] = { text: content, part };
    remote = merge(remote, cells).cells;
  }

  /* Fotos: einmal hochgeladen, nie geändert. */
  async function listPhotos() {
    const l = await gists(host, link.token, photoTitle(link.gist));
    photoFiles = {}; photoGists = [];
    for (const g of l) {
      const f = Object.values(g.files);
      photoGists.push({ id: g.id, count: f.length });
      for (const x of f) if (x.filename.startsWith('foto-')) photoFiles[x.filename] = { ...x, gist: g.id };
    }
    listed = host.now();
  }
  async function sendPhotos() {
    const s = saved!, used = photoIds(host.read()), fresh = used.filter((id) => !s.sent.includes(id) && host.photo(id));
    const old = swept ? [] : s.mine.filter((id) => !used.includes(id));
    swept = true;
    if (!fresh.length && !old.length) return;
    await listPhotos();
    const note = async (ids: string[]) => { s.sent = [...new Set([...s.sent, ...ids])]; await host.save(s); };
    // Nicht mehr benutzte Fotos räumt das Gerät weg, das sie hochgeladen hat.
    for (const g of photoGists) {
      const gone = old.filter((id) => photoFiles[photoOf(id)]?.gist === g.id);
      if (gone.length) await call(host, link.token, 'PATCH', `/gists/${g.id}`, { files: Object.fromEntries(gone.map((id) => [photoOf(id), null])) });
    }
    if (old.length) { s.mine = s.mine.filter((id) => !old.includes(id)); s.sent = s.sent.filter((id) => !old.includes(id)); await host.save(s); }
    const there = fresh.filter((id) => photoFiles[photoOf(id)]);
    if (there.length) await note(there);
    let todo = fresh.filter((id) => !there.includes(id));
    while (todo.length) {
      const files: Record<string, { content: string }> = {}, ids: string[] = [];
      const room = photoGists.find((g) => g.count < PER_GIST);
      for (let size = 0; todo.length && size < BATCH && ids.length < 20 && (room?.count ?? 1) + ids.length < PER_GIST + 20;) {
        const id = todo[0], data = host.photo(id);
        todo = todo.slice(1);
        if (!data) continue;
        const content = await lockPhoto(link.key, photoOf(id), data);
        files[photoOf(id)] = { content }; ids.push(id); size += content.length;
      }
      if (!ids.length) break;
      if (room) { await call(host, link.token, 'PATCH', `/gists/${room.id}`, { files }); room.count += ids.length; }
      else photoGists.push({ id: (await create(host, link.token, photoTitle(link.gist), files)).id, count: ids.length + 1 });
      s.mine = [...s.mine, ...ids];
      await note(ids);
    }
  }
  async function fetchPhotos() {
    let need = photoIds(host.read()).filter((id) => !host.photo(id) && !broken.has(id));
    const there = () => need.filter((id) => photoFiles[photoOf(id)]);
    if (there().length < need.length) {
      // Das andere Gerät ist vielleicht noch beim Hochladen. Nicht bei jedem Mal nachsehen.
      if (host.now() - listed >= 20_000) await listPhotos();
    }
    need = there();
    for (let i = 0; i < need.length; i += 4) {
      const got: Record<string, string> = {};
      await Promise.all(need.slice(i, i + 4).map(async (id) => {
        const s = await raw(host, photoFiles[photoOf(id)].raw_url ?? '');
        try { got[id] = await unlockPhoto(link.key, photoOf(id), s); } catch { broken.add(id); } // von einem früheren Abgleich mit anderem Schlüssel
      }));
      if (Object.keys(got).length && !(await host.keepPhotos(got))) throw new SyncError('full');
      if (saved) { saved.sent = [...new Set([...saved.sent, ...Object.keys(got)])]; await host.save(saved); }
    }
  }

  return async ({ changed, quick }) => {
    saved ??= await host.load();
    if (changed) open = true;
    if (!(quick && !first) && (await pull())) open = true;
    if (open) {
      await mix();
      // Erst die Fotos, dann die Einträge, die auf sie zeigen. Haken die Fotos, gehen die Einträge trotzdem hoch.
      let late: unknown = null;
      if (!quick) try { await sendPhotos(); } catch (e) { late = e; }
      await push();
      if (late) throw late;
      open = !!quick;
    }
    if (!quick) await fetchPhotos();
    return Object.entries(seen).map(([f, x]) => ({ id: f.slice(7, -4), name: x.part.name, at: x.part.at })).sort((a, b) => b.at - a.at);
  };
}
