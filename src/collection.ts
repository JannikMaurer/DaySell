// Bucketlist, Wunschliste und Buchliste. Ohne React Native.
import { MAX_CENTS, uid } from './logic';
import { isDay } from './calendar';

export type ListId = 'bucket' | 'wunsch' | 'buch';
/** state: 0 offen, 1 lese ich gerade (nur Bücher), 2 erlebt, gekauft oder gelesen. */
export type Item = {
  id: string; list: ListId; title: string;
  by: string; // Autor eines Buches
  series: string; part: number; // Buchreihe und Platz darin, 0 = am Ende
  note: string; link: string;
  price: number; // Cent, nur Wunschliste
  img: string | null; // id des Fotos
  state: 0 | 1 | 2; doneAt: string | null;
  stars: number; // 0 = noch nicht bewertet
  t: string;
};
export type ItemDraft = Omit<Item, 'id' | 't'>;

export const LISTS: Record<ListId, { title: string; one: string; add: string; edit: string; empty: string; hint: string; quick: string; ask: string; sample: string; done: string; tick: string; paste: string }> = {
  bucket: { title: 'Bucketlist', one: 'Eintrag', add: 'Eintrag anlegen', edit: 'Eintrag ändern', empty: 'Was willst du einmal erleben?', hint: 'Sammle große und kleine Träume und hake sie ab, wenn du sie erlebt hast.', quick: 'Das will ich erleben', ask: 'Was willst du erleben?', sample: 'z. B. Nordlichter sehen', done: 'Erlebt', tick: 'erlebt', paste: 'Nordlichter sehen\nEinen Halbmarathon laufen' },
  wunsch: { title: 'Wunschliste', one: 'Wunsch', add: 'Wunsch anlegen', edit: 'Wunsch ändern', empty: 'Was wünschst du dir?', hint: 'Mit Bild, Preis und Link. So weißt du immer, was du dir gönnen willst.', quick: 'Das wünsche ich mir', ask: 'Was wünschst du dir?', sample: 'z. B. Kopfhörer', done: 'Gekauft', tick: 'gekauft', paste: 'Kopfhörer 89,90\nSneaker' },
  buch: { title: 'Buchliste', one: 'Buch', add: 'Buch anlegen', edit: 'Buch ändern', empty: 'Was liest du gerade?', hint: 'Trag deine Bücher ein und hake sie ab, wenn du sie gelesen hast.', quick: 'Neues Buch, z. B. Titel – Autor', ask: 'Wie heißt das Buch?', sample: 'Titel', done: 'Gelesen', tick: 'gelesen', paste: 'Name der Reihe (Autor)\n✓ Erster Band\n◦ Zweiter Band' },
};
export const STATES: { id: 0 | 1 | 2; label: string }[] = [{ id: 0, label: 'Will ich lesen' }, { id: 1, label: 'Lese ich gerade' }, { id: 2, label: 'Gelesen' }];

export const emptyItem = (list: ListId): ItemDraft => ({ list, title: '', by: '', series: '', part: 0, note: '', link: '', price: 0, img: null, state: 0, doneAt: null, stars: 0 });
export const newItem = (d: Partial<ItemDraft> & { list: ListId; title: string }, now = new Date()): Item => ({ ...emptyItem(d.list), ...d, title: d.title.trim(), id: uid(), t: now.toISOString() });
/** Setzt den Stand. Der Tag des Abhakens bleibt, solange der Eintrag abgehakt ist. */
export const setState = <I extends ItemDraft>(i: I, state: 0 | 1 | 2, today: string): I => ({ ...i, state, doneAt: state === 2 ? i.doneAt ?? today : null });
export const tick = (l: Item[], id: string, today: string): Item[] => l.map((i) => (i.id === id ? setState(i, i.state === 2 ? 0 : 2, today) : i));

/** Offenes in der Reihenfolge des Eintragens, Abgehaktes darunter, zuletzt Abgehaktes zuerst. */
export const sortItems = (l: Item[], list: ListId): Item[] => l.filter((i) => i.list === list)
  .sort((a, b) => Number(a.state === 2) - Number(b.state === 2) || (a.state === 2 ? (b.doneAt ?? '').localeCompare(a.doneAt ?? '') : 0) || a.t.localeCompare(b.t));

/** „Titel – Autor“ bei Büchern, „Kopfhörer 89,90 €“ bei Wünschen. */
export function split(list: ListId, text: string): { title: string; by: string; price: number } {
  const s = text.trim().replace(/\s+/g, ' ');
  if (list === 'buch') {
    const m = s.match(/^(.+?)(?:\s+[–—-]\s+|,?\s+von\s+(?=[A-ZÄÖÜ][^\s]*\s+[A-ZÄÖÜ]))(.+)$/);
    return m ? { title: m[1].trim(), by: m[2].trim(), price: 0 } : { title: s, by: '', price: 0 };
  }
  if (list === 'wunsch') {
    const m = s.match(/^(.+?)[\s,:(–-]+(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{2}))?\s*(€|euro)?\)?$/i);
    // Ohne Komma und Eurozeichen gehört die Zahl zum Namen, etwa bei „iPhone 17“.
    if (m && (m[3] || m[4])) {
      const c = +m[2].replace(/\./g, '') * 100 + +(m[3] ?? 0);
      if (c > 0 && c <= MAX_CENTS) return { title: m[1].trim(), by: '', price: c };
    }
  }
  return { title: s, by: '', price: 0 };
}

const TICKED = /^(?:[-*•]\s*)?(?:\[[xX]\]|[✓✔☑✅])\s*/u, OPEN = /^(?:[-*•◦–]\s+)?(?:\[\s?\]|[☐◯○□])\s*/u, BULLET = /^(?:[-*•◦–]\s+|\d{1,3}[.)]\s+)/u;
export type Line = { title: string; by: string; price: number; done: boolean; series: string; part: number; note: string };

const NAME = /^\p{Lu}[\p{L}.'’-]*(?:\s+(?:(?:von|van|de|di|da|la|le|und|and|&)\s+)*\p{Lu}[\p{L}.'’-]*){1,5}$/u;
const EDITION = /edition|ausgabe|auflage|\bband\b|\bteil\b|hardcover|taschenbuch|hörbuch|ebook|roman|novell|trilog|series|reihe|duet/i;
/** Die Klammer am Ende eines Buches kann Band, Autor oder eine Bemerkung sein: „Titel (2)“, „Titel (Vorname Nachname)“. */
function bracket(text: string): { title: string; by: string; part: number; note: string } {
  const s = text.match(/^\(([^()]+)\)$/)?.[1].trim() || text, m = s.match(/^(.+?)\s*\(([^()]+)\)$/), out = { title: s, by: '', part: 0, note: '' };
  if (!m) return out;
  const x = m[2].trim().replace(/^(?:von|by)\s+/i, ''), n = x.match(/^(?:band|teil|buch|book|vol\.?|#)?\s*(\d{1,2})$/i);
  if (n) return +n[1] ? { ...out, title: m[1], part: +n[1] } : out;
  if (NAME.test(x) && !EDITION.test(x)) return { ...out, title: m[1], by: x };
  return /^\p{Ll}/u.test(x) && x.split(/\s+/).length > 2 ? { ...out, title: m[1], note: x[0].toUpperCase() + x.slice(1) } : out;
}
/** Überschrift einer Reihe: „Name (Autor)“ oder „Name – Autor“. */
function heading(text: string): { series: string; by: string } {
  const s = text.replace(/^#+\s*/, '').replace(/\s*:$/, ''), m = s.match(/^(.+?)\s*\(([^()]*\p{L}[^()]*)\)$/u);
  if (m) return { series: m[1].trim(), by: m[2].trim().replace(/^(?:von|by)\s+/i, '') };
  const x = split('buch', s);
  return { series: x.title, by: x.by };
}
/** Die Überschrift über der ganzen Liste, etwa „Meine Bücher 📚“. */
const TITLE = /^#*\s*(?:meine?\s+)?(?:bücher|bücherliste|buchliste|leseliste|books?|book\s?list|reading\s?list|tbr)[^\p{L}\d]*$/iu;

const low = (s: string) => s.trim().toLowerCase();
/** Dasselbe Buch auch dann, wenn einmal der Autor fehlt. */
const same = (a: { title: string; by: string }, b: { title: string; by: string }) => low(a.title) === low(b.title) && (!a.by || !b.by || low(a.by) === low(b.by));

/** Liest eine Liste, wie sie aus der Notizen-App kommt: je Zeile ein Eintrag, Haken und Aufzählungszeichen fallen weg.
 *  Bei Büchern gilt eine Zeile ohne Zeichen über Zeilen mit Zeichen als Name der Reihe. Eine Leerzeile beendet die Reihe. */
export function readLines(list: ListId, text: string): Line[] {
  const lines = text.split(/\r?\n/).map((r) => {
    const raw = r.replace(/[\u200b\ufeff\ufe0e\ufe0f]/g, '');
    let s = raw.trim(), done = TICKED.test(s);
    const plain = !done && (OPEN.test(s) || BULLET.test(s)), marked = done || plain;
    s = s.replace(done ? TICKED : OPEN, '').replace(BULLET, '').trim();
    // Manche setzen den Haken ans Ende.
    if (/[✓✔☑✅]$/u.test(s)) { done = true; s = s.replace(/\s*[✓✔☑✅]$/u, ''); }
    return { s: s.slice(0, 200), done, marked, plain, inset: /^\s/.test(raw) };
  });
  const marks = lines.filter((x) => x.s && x.marked), filled = lines.filter((x) => x.s);
  // Sind nur die gelesenen Bücher markiert, dann sind die übrigen Zeilen Bücher und keine Überschriften.
  const heads = list === 'buch' && !!marks.length && (marks.some((x) => x.plain) || marks.every((x) => x.inset));
  const out: Line[] = [];
  let group: { series: string; by: string } | null = null, place = 0;
  lines.forEach((l, i) => {
    if (!l.s) { if (place) { group = null; place = 0; } return; }
    if (list === 'buch' && l === filled[0] && filled.length > 1 && !l.marked && TITLE.test(l.s)) return;
    if (heads && !l.marked && lines.slice(i + 1).find((x) => x.s)?.marked) { group = heading(l.s); place = 0; return; }
    if (!l.marked) { group = null; place = 0; }
    const a = split(list, l.s), b = list === 'buch' ? bracket(a.title) : { title: a.title, by: '', part: 0, note: '' };
    if (!b.title) return;
    if (group) place++;
    const x: Line = { title: b.title, by: a.by || b.by || group?.by || '', price: a.price, done: l.done, series: group?.series ?? '', part: group ? b.part || place : 0, note: b.note };
    if (!group && b.part) x.title = a.title;
    const old = out.find((o) => same(o, x));
    if (!old) { out.push(x); return; }
    old.done ||= x.done; old.by ||= x.by; old.note ||= x.note; old.price ||= x.price;
    if (!old.series && x.series) { old.series = x.series; old.part = x.part; out.push(...out.splice(out.indexOf(old), 1)); }
  });
  return out;
}

/** Macht aus einer Liste wieder Zeilen für das Feld „Mehrere auf einmal“. */
export const asLines = (steps: { text: string; done: boolean }[]) => steps.map((x) => (x.done ? '✓ ' : '◦ ') + x.text).join('\n');

/** Übernimmt gelesene Zeilen. Was schon da ist, bleibt, bekommt aber fehlende Angaben und Haken dazu. */
export function takeOver(l: Item[], list: ListId, rows: Line[], now = new Date()): { items: Item[]; added: Line[]; filled: number } {
  const items = [...l], added: Line[] = [];
  let filled = 0;
  for (const r of rows) {
    const at = items.findIndex((i) => i.list === list && same(i, r));
    if (at < 0) {
      const { done, ...x } = r;
      items.push(newItem({ list, ...x, state: done ? 2 : 0 }, now));
      added.push(r);
      continue;
    }
    const o = items[at], n: Item = { ...o, by: o.by || r.by, note: o.note || r.note, price: o.price || r.price, ...(o.series ? {} : { series: r.series, part: r.part }), ...(r.done && o.state !== 2 ? { state: 2 as const, doneAt: null } : {}) };
    if (JSON.stringify(n) !== JSON.stringify(o)) { items[at] = n; filled++; }
  }
  return { items, added, filled };
}

export type Series = { key: string; name: string; /** Autor, wenn alle Bände denselben haben. */ by: string; books: Item[]; done: number };
/** Alle Buchreihen in der Reihenfolge des Eintragens, darin die Bände nach ihrem Platz. */
export function seriesOf(l: Item[]): Series[] {
  const map = new Map<string, Item[]>();
  for (const i of l.filter((x) => x.list === 'buch' && x.series.trim()).sort((a, b) => a.t.localeCompare(b.t))) map.set(low(i.series), [...(map.get(low(i.series)) ?? []), i]);
  return [...map].map(([key, own]) => {
    const books = own.sort((a, b) => (a.part || 1000) - (b.part || 1000)), by = new Set(books.map((x) => x.by).filter(Boolean));
    return { key, name: books[0].series.trim(), by: by.size === 1 ? [...by][0] : '', books, done: books.filter((x) => x.state === 2).length };
  });
}

export type Sums = { all: number; done: number; open: number; now: number; year: number; money: number };
export function sums(l: Item[], list: ListId, today: string): Sums {
  const own = l.filter((i) => i.list === list), done = own.filter((i) => i.state === 2);
  return {
    all: own.length, done: done.length, open: own.length - done.length, now: own.filter((i) => i.state === 1).length,
    year: done.filter((i) => i.doneAt?.slice(0, 4) === today.slice(0, 4)).length, money: own.reduce((a, i) => a + (i.state === 2 ? 0 : i.price), 0),
  };
}

/** Macht aus „shop.de/abc“ eine Adresse zum Öffnen. Alles andere als http und https bleibt draußen. */
export function webLink(s: string): string | null {
  const x = s.trim();
  if (!x || /\s/.test(x)) return null;
  const url = /^https?:\/\//i.test(x) ? x : /^[a-z][a-z0-9+.-]*:/i.test(x) && !/^[^/:]+\.[a-z]{2,}:\d/i.test(x) ? '' : `https://${x}`;
  return /^https?:\/\/[^/?#]+\.[^/?#.]{2,}/i.test(url) ? url : null;
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
export function cleanItems(v: any): Item[] {
  const out: Item[] = [], seen = new Set<string>();
  for (const i of Array.isArray(v) ? v : []) {
    if (!i || typeof i.id !== 'string' || !i.id || seen.has(i.id) || !Object.keys(LISTS).includes(i.list) || !str(i.title, 200).trim()) continue;
    seen.add(i.id);
    const state = i.state === 2 ? 2 : i.state === 1 && i.list === 'buch' ? 1 : 0;
    out.push({
      id: i.id, list: i.list, title: str(i.title, 200), by: str(i.by, 200), series: str(i.series, 200), part: Number.isInteger(i.part) && i.part > 0 && i.part < 1000 ? i.part : 0, note: str(i.note, 5000), link: str(i.link, 2000),
      price: Number.isInteger(i.price) && i.price > 0 && i.price <= MAX_CENTS ? i.price : 0, img: typeof i.img === 'string' && i.img ? i.img : null,
      state, doneAt: state === 2 && isDay(i.doneAt) ? i.doneAt : null, stars: Number.isInteger(i.stars) && i.stars >= 0 && i.stars <= 5 ? i.stars : 0, t: str(i.t, 40),
    });
  }
  return out;
}
