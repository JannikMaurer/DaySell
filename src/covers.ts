// Buchcover bei Open Library suchen. Ohne React Native und ohne Netz, das kommt von außen.
import type { Item } from './collection';

export type Want = { id: string; title: string; by: string };
/** Ein Treffer der Suche. cover ist die Nummer des Bildes bei Open Library. */
export type Hit = { title: string; by: string[]; cover: number; rank: number };

const FIELDS = 'title,author_name,cover_i,edition_count';
export function searchUrl(q: { title?: string; by?: string }, limit: number): string {
  const p = [q.title ? `title=${encodeURIComponent(q.title)}` : '', q.by ? `author=${encodeURIComponent(q.by)}` : ''].filter(Boolean);
  return `https://openlibrary.org/search.json?${p.join('&')}&fields=${FIELDS}&limit=${limit}`;
}
export const coverUrl = (cover: number) => `https://covers.openlibrary.org/b/id/${cover}-L.jpg`;

export function readHits(json: any): Hit[] {
  return (Array.isArray(json?.docs) ? json.docs : []).flatMap((d: any): Hit[] => (d && typeof d.title === 'string' && Number.isInteger(d.cover_i) && d.cover_i > 0
    ? [{ title: d.title, by: (Array.isArray(d.author_name) ? d.author_name : []).filter((x: unknown) => typeof x === 'string'), cover: d.cover_i, rank: Number.isInteger(d.edition_count) ? d.edition_count : 0 }] : []));
}

/** Zum Vergleichen: ohne Akzente, Satzzeichen und Großschreibung. */
const bare = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ß/g, 'ss').replace(/&/g, ' and ').replace(/['’`.]/g, '').replace(/[^\p{L}\d]+/gu, ' ').trim();
/** Derselbe Titel, auch wenn dort noch ein Untertitel steht: „Titel: Untertitel“ oder „Titel (Reihe, 1)“. */
export function sameTitle(want: string, got: string): boolean {
  const w = bare(want);
  if (!w) return false;
  if (bare(got) === w) return true;
  // Der Untertitel beginnt an einem Satzzeichen. „Titelheld“ ist nicht „Titel“, „Titel zwei“ auch nicht.
  for (const m of got.matchAll(/\s*[:(\[,;/]|\s[–—-]\s/g)) if (bare(got.slice(0, m.index)) === w) return true;
  return false;
}
/** Nachname und Anfangsbuchstabe des Vornamens müssen passen. Ohne Autor passt jeder. */
export function sameAuthor(want: string, got: string[]): boolean {
  const one = bare(want).split(' ').filter(Boolean);
  if (!one.length) return true;
  return got.some((g) => { const a = bare(g).split(' '); return a.includes(one[one.length - 1]) && (one.length === 1 || a.some((x) => x[0] === one[0][0])); });
}

/** Der beste Treffer oder null. Ohne Autor nur dann, wenn der Titel eindeutig ist. */
export function best(want: Pick<Want, 'title' | 'by'>, hits: Hit[]): Hit | null {
  const fit = hits.filter((h) => sameTitle(want.title, h.title) && sameAuthor(want.by, h.by));
  if (!want.by.trim() && new Set(fit.map((h) => bare(h.by[0] ?? ''))).size > 1) return null;
  const w = bare(want.title);
  return fit.sort((a, b) => Number(bare(b.title) === w) - Number(bare(a.title) === w) || b.rank - a.rank)[0] ?? null;
}
/** Zur Auswahl von Hand: Passendes zuerst, jedes Bild einmal. */
export function choices(want: Pick<Want, 'title' | 'by'>, hits: Hit[], max = 8): Hit[] {
  const score = (h: Hit) => Number(sameTitle(want.title, h.title)) * 2 + Number(sameAuthor(want.by, h.by)), seen = new Set<number>();
  return hits.filter((h) => !seen.has(h.cover) && seen.add(h.cover)).sort((a, b) => score(b) - score(a) || b.rank - a.rank).slice(0, max);
}

/** Bücher ohne Bild. */
export const coverless = (l: Item[]): Want[] => l.filter((i) => i.list === 'buch' && !i.img).map(({ id, title, by }) => ({ id, title, by }));

export class NoAnswer extends Error {}
export type Tools = {
  /** Holt eine Suche. Wirft, wenn keine Antwort kommt. */ search: (url: string) => Promise<unknown>;
  /** Lädt ein Bild. null, wenn es das Bild nicht gibt. */ load: (url: string) => Promise<string | null>;
  onFound: (id: string, data: string) => Promise<unknown>; onStep: (done: number) => void; stopped: () => boolean; pause?: (ms: number) => Promise<void>;
};
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Sucht alle Cover. Erst alle Bücher je Autor auf einmal, das spart Anfragen, dann einzeln, was dabei fehlte. */
export async function findCovers(wants: Want[], t: Tools): Promise<{ found: number; missed: Want[] }> {
  const pause = t.pause ?? wait, missed: Want[] = [];
  let found = 0, done = 0, deaf = 0;
  const ask = async (url: string): Promise<Hit[]> => {
    for (let n = 0; ; n++) {
      try { const r = readHits(await t.search(url)); deaf = 0; return r; } catch {
        if (n < 2) { await pause(1200 * (n + 1)); continue; }
        // Dreimal hintereinander keine Antwort: Dann ist wohl kein Netz da.
        if (++deaf >= 2) throw new NoAnswer();
        return [];
      }
    }
  };
  const take = async (w: Want, h: Hit | null): Promise<boolean> => {
    const data = h ? await t.load(coverUrl(h.cover)).catch(() => null) : null;
    if (!data || t.stopped()) return false;
    await t.onFound(w.id, data);
    found++;
    return true;
  };
  const authors = new Map<string, Want[]>();
  for (const w of wants) authors.set(bare(w.by), [...(authors.get(bare(w.by)) ?? []), w]);
  const alone: Want[] = [...(authors.get('') ?? [])];
  authors.delete('');
  for (const [, own] of [...authors].sort((a, b) => b[1].length - a[1].length)) {
    if (t.stopped()) break;
    const hits = own.length > 1 ? await ask(searchUrl({ by: own[0].by }, 200)) : [];
    // Vier Bilder gleichzeitig.
    for (let i = 0; i < own.length && !t.stopped(); i += 4) {
      await Promise.all(own.slice(i, i + 4).map(async (w) => { if (await take(w, best(w, hits))) t.onStep(++done); else alone.push(w); }));
    }
  }
  for (const w of alone) {
    if (t.stopped()) break;
    if (!(await take(w, best(w, await ask(searchUrl({ title: w.title, by: w.by }, 20)))))) missed.push(w);
    t.onStep(++done);
  }
  return { found, missed };
}
