// Bucketlist, Wunschliste und Buchliste. Ohne React Native.
import { MAX_CENTS, uid } from './logic';
import { isDay } from './calendar';

export type ListId = 'bucket' | 'wunsch' | 'buch';
/** state: 0 offen, 1 lese ich gerade (nur Bücher), 2 erlebt, gekauft oder gelesen. */
export type Item = {
  id: string; list: ListId; title: string;
  by: string; // Autor eines Buches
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
  buch: { title: 'Buchliste', one: 'Buch', add: 'Buch anlegen', edit: 'Buch ändern', empty: 'Was liest du gerade?', hint: 'Trag deine Bücher ein und hake sie ab, wenn du sie gelesen hast.', quick: 'Neues Buch, z. B. Titel – Autor', ask: 'Wie heißt das Buch?', sample: 'Titel', done: 'Gelesen', tick: 'gelesen', paste: '✓ Titel eins – Autor\nTitel zwei – Autorin' },
};
export const STATES: { id: 0 | 1 | 2; label: string }[] = [{ id: 0, label: 'Will ich lesen' }, { id: 1, label: 'Lese ich gerade' }, { id: 2, label: 'Gelesen' }];

export const emptyItem = (list: ListId): ItemDraft => ({ list, title: '', by: '', note: '', link: '', price: 0, img: null, state: 0, doneAt: null, stars: 0 });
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
/** Liest eine Liste, wie sie aus der Notizen-App kommt: je Zeile ein Eintrag, Haken und Aufzählungszeichen fallen weg. */
export function readLines(list: ListId, text: string): { title: string; by: string; price: number; done: boolean }[] {
  const out: { title: string; by: string; price: number; done: boolean }[] = [], seen = new Set<string>();
  for (const raw of text.split(/\r?\n/)) {
    let s = raw.replace(/[\u200b\ufeff\ufe0e\ufe0f]/g, '').trim();
    let done = TICKED.test(s);
    s = s.replace(done ? TICKED : OPEN, '').replace(BULLET, '').trim();
    // Manche setzen den Haken ans Ende.
    if (/[✓✔☑✅]$/u.test(s)) { done = true; s = s.replace(/\s*[✓✔☑✅]$/u, ''); }
    const x = split(list, s.slice(0, 200)), key = (x.title + '|' + x.by).toLowerCase();
    if (!x.title || seen.has(key)) continue;
    seen.add(key);
    out.push({ ...x, done });
  }
  return out;
}

/** Macht aus einer Liste wieder Zeilen für das Feld „Mehrere auf einmal“. */
export const asLines = (steps: { text: string; done: boolean }[]) => steps.map((x) => (x.done ? '✓ ' : '') + x.text).join('\n');
/** Was noch nicht auf der Liste steht. */
export const fresh = <R extends { title: string; by: string }>(l: Item[], list: ListId, rows: R[]): R[] => { const has = new Set(l.filter((i) => i.list === list).map((i) => `${i.title}|${i.by}`.toLowerCase())); return rows.filter((r) => !has.has(`${r.title}|${r.by}`.toLowerCase())); };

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
      id: i.id, list: i.list, title: str(i.title, 200), by: str(i.by, 200), note: str(i.note, 5000), link: str(i.link, 2000),
      price: Number.isInteger(i.price) && i.price > 0 && i.price <= MAX_CENTS ? i.price : 0, img: typeof i.img === 'string' && i.img ? i.img : null,
      state, doneAt: state === 2 && isDay(i.doneAt) ? i.doneAt : null, stars: Number.isInteger(i.stars) && i.stars >= 0 && i.stars <= 5 ? i.stars : 0, t: str(i.t, 40),
    });
  }
  return out;
}
