// Assistent: macht aus einem gesprochenen oder getippten Satz fertige Einträge. Ohne React Native.
// Läuft ganz auf dem Gerät. Das Diktieren übernimmt das Mikrofon der Tastatur, hier kommt nur Text an.
import { dayNum, isDay, monday, nthOf, plusDays, plusMonths, weekday, type Art, type CatId, type Draft, type Rule } from './calendar';
import { MONTHS } from './logic';
import type { TaskDraft } from './tasks';

export type What = 'privat' | 'ausbildung' | 'aufgabe';
/** start fehlt, wenn kein Tag genannt wurde. from fehlt bei ganztägigen Einträgen. */
export type Said = { what: What; title: string; cat: CatId; art: Art; start: string | null; end: string | null; from: number | null; to: number | null; rule: Rule | null; place: string; note: string; prio: boolean };

/* ---------- Zahlwörter ---------- */
const ONES = ['', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'];
const TEENS = ['zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'];
const word = (n: number) => (n < 10 ? ONES[n] : n < 20 ? TEENS[n - 10] : (n % 10 ? ONES[n % 10] + 'und' : '') + ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig'][Math.floor(n / 10)]);
const CARD: Record<string, number> = { eins: 1, eine: 1, einer: 1, einem: 1 };
for (let n = 1; n < 60; n++) CARD[word(n)] = n;
const ORD: Record<string, number> = {};
for (let n = 1; n < 32; n++) ORD[({ 1: 'erst', 3: 'dritt', 7: 'siebt', 8: 'acht' } as Record<number, string>)[n] ?? word(n) + (n < 20 ? 't' : 'st')] = n;
const alt = (l: string[]) => [...l].sort((a, b) => b.length - a.length).join('|');
const num = (s: string) => (/^\d/.test(s) ? parseInt(s, 10) : CARD[s] ?? ORD[s.replace(/e[nrms]?$/, '')] ?? NaN);

/* ---------- Bausteine der Suchmuster ---------- */
// Alles schon Verstandene wird durch ¦ ersetzt, damit die Stellen im Text gleich bleiben.
const B = '(^|[\\s,;:(¦])', A = '(?=$|[\\s,;:!?)¦]|\\.(?:\\s|$))';
const N = `(?:\\d{1,2}|${alt(Object.keys(CARD))})`, OW = `(?:${alt(Object.keys(ORD))})e[nrms]?`, D = `(?:\\d{1,2}|${OW})`;
const WDS = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag', 'sonnabend'];
const WD = `(?:${alt(WDS)})`, wdOf = (s: string) => (s.startsWith('sonnabend') ? 6 : WDS.indexOf(s.replace(/s$/, '')));
const LONG = MONTHS.map((m) => m.toLowerCase());
const SHORT: Record<string, number> = { jänner: 1, jan: 1, feb: 2, mär: 3, mrz: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, okt: 10, nov: 11, dez: 12 };
const MON = `(?:${alt([...LONG, ...Object.keys(SHORT)])})`, mon = (s: string) => SHORT[s] ?? LONG.indexOf(s) + 1;
const UNIT = '(?:minuten?|stunden?|tagen?|wochen?|monaten?|monat|jahren?|jahr|euro|€|personen|leuten?|seiten?|km|kilometer)';
const HALF = `(?:halb|viertel\\s+nach|viertel\\s+vor|dreiviertel|viertel|(?:fünf|zehn|zwanzig|5|10|20)\\s+(?:vor|nach)(?:\\s+halb)?)\\s+${N}(?:\\s*uhr)?`;
const MM = `(?:[0-5][05]|${alt([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map(word))})(?![\\d.:])(?!\\s*(?:${UNIT}|uhr|bis|${MON}))`;
const SURE = `(?:${HALF}|${N}(?:[:.]\\d{2})?\\s*uhr(?:\\s+${MM})?|\\d{1,2}:\\d{2})`, ANY = `(?:${SURE}|${N}(?:\\.\\d{2})?)`;
const NOT = `(?!\\.?\\s*(?:${MON}|${UNIT})${A})`;

/** Merkt sich Text und Kleinschreibung nebeneinander und streicht Verstandenes in beiden. */
class Text {
  low: string;
  constructor(public src: string) { this.low = [...src].map((c) => (c.toLowerCase().length === c.length ? c.toLowerCase() : c)).join(''); }
  blank(a: number, b: number) { const x = '¦'.repeat(b - a); this.src = this.src.slice(0, a) + x + this.src.slice(b); this.low = this.low.slice(0, a) + x + this.low.slice(b); }
  /** Sucht das Muster. Die erste Klammer ist das Zeichen davor und bleibt stehen. false: Fund ablehnen, weitersuchen. */
  take(pattern: string, use: (m: RegExpExecArray) => boolean | void): boolean {
    const re = new RegExp(pattern, 'g');
    for (let m = re.exec(this.low); m; m = re.exec(this.low)) {
      if (use(m) !== false) { this.blank(m.index + m[1].length, m.index + m[0].length); return true; }
      re.lastIndex = m.index + m[1].length + 1;
    }
    return false;
  }
}

/* ---------- Uhrzeit ---------- */
function minutesOf(s: string): number | null {
  let m = new RegExp(`^(halb|viertel\\s+nach|viertel\\s+vor|dreiviertel|viertel)\\s+(${N})`).exec(s), min = NaN;
  if (m) min = num(m[2]) * 60 + (/nach/.test(m[1]) ? 15 : /vor|dreiviertel/.test(m[1]) ? -15 : m[1] === 'halb' ? -30 : -45);
  else if ((m = new RegExp(`^(${N})\\s+(vor|nach)\\s+(halb\\s+)?(${N})`).exec(s))) min = num(m[4]) * 60 - (m[3] ? 30 : 0) + (m[2] === 'vor' ? -1 : 1) * num(m[1]);
  else if ((m = new RegExp(`^(${N})(?:[:.](\\d{2}))?(?:\\s*uhr(?:\\s+(\\S+))?)?`).exec(s))) { const mm = m[2] ? +m[2] : m[3] ? num(m[3]) : 0; min = mm < 60 && num(m[1]) < 25 ? num(m[1]) * 60 + mm : NaN; }
  return min >= 0 && min <= 1440 ? min % 1440 : null;
}
type Tod = 'früh' | 'vormittag' | 'mittag' | 'nachmittag' | 'abend' | 'nacht';
const TOD_AT: Record<Tod, number | null> = { früh: 480, vormittag: 600, mittag: 720, nachmittag: 900, abend: 1140, nacht: null };
const tod = (s: string): Tod => (/^(früh|morgen)/.test(s) ? 'früh' : (s.replace(/^spät/, '').replace(/s$/, '') as Tod));
/** 3 Uhr meint bei einem Termin den Nachmittag, 8 Uhr abends ist 20 Uhr. */
function shift(min: number, part: Tod | null, exact: boolean): number {
  if (min >= 720) return min;
  if (!part) return !exact && min >= 60 && min < 360 ? min + 720 : min;
  return (part === 'nachmittag') || (part === 'mittag' && min < 240 && min >= 60) || (part === 'abend' && min >= 180) || (part === 'nacht' && min >= 480) ? min + 720 : min;
}
type When = { from: number | null; to: number | null; day: number; daily: boolean; now: number | null };
/** day: 1, wenn es über Mitternacht geht. now: „in zwei Stunden“ in Minuten. */
function times(x: Text): When {
  let from: number | null = null, to: number | null = null, exact = false, part: Tod | null = null, daily = false, now: number | null = null;
  const zero = (s: string) => /^0/.test(s);
  x.take(`${B}in\\s+(${N}|einer\\s+halben|einer\\s+dreiviertel|anderthalb|eineinhalb)\\s*(minuten?|stunden?)${A}`, (m) => { const n = /halben/.test(m[2]) ? 0.5 : /dreiviertel/.test(m[2]) ? 0.75 : /halb/.test(m[2]) ? 1.5 : num(m[2]); now = Math.round(n * (m[3].startsWith('s') ? 60 : 1)); });
  x.take(`${B}(?:jeweils\\s+|immer\\s+)?(?:(von|ab|um|zwischen|gegen|so\\s+um)\\s+)?(${ANY})\\s*(bis|und|-|–)\\s*(?:um\\s+|ca\\.?\\s+|etwa\\s+|gegen\\s+)?(${ANY})${NOT}${A}`, (m) => {
    const sure = new RegExp(SURE), any = sure.test(m[3]) || sure.test(m[5]);
    if ((!any && (!m[2] || /\./.test(m[3] + m[5]))) || (m[4] === 'und' && m[2] !== 'zwischen')) return false;
    const a = minutesOf(m[3]), b = minutesOf(m[5]);
    if (a == null || b == null) return false;
    from = a; to = b; exact = zero(m[3]);
  });
  for (let i = 0; i < 2; i++) x.take(`${B}(?:(?:beginnt?|start(?:et)?|anfang|los(?:\\s+geht'?s|\\s+geht\\s+es)?)\\s+(?:ist\\s+)?)?(?:(um|ab|gegen|bis|so\\s+um|ca\\.?|circa|etwa|von|pünktlich\\s+um|jeweils\\s+um|immer\\s+um)\\s+)?(${SURE})${A}`, (m) => {
    const v = minutesOf(m[3]);
    if (v == null) return false;
    if (m[2] === 'bis' && from != null && to == null) to = v; else if (from == null) { from = v; exact = zero(m[3]); } else return false;
  });
  if (from == null) x.take(`${B}(?:um|gegen|ab|so\\s+um)\\s+(${N}(?:\\.\\d{2})?)(?=$|[\\s,;!?)¦]|\\.\\s*$)${NOT}`, (m) => { const v = minutesOf(m[2]); if (v == null) return false; from = v; exact = zero(m[2]); });
  const T = '(früh|morgen|vormittag|mittag|spätnachmittag|nachmittag|abend|nacht)';
  // „heute Abend“, „Montagabend“, „am Nachmittag“, „jeden Morgen“, „abends“
  const got = (s: string) => { part = tod(s); };
  const re = new RegExp(`${B}((?:über)?morgen|heute|${WD})(\\s*)${T}${A}`).exec(x.low);
  if (re && !(re[2] === 'morgen' && re[4] === 'morgen')) { const a = re.index + re[1].length + re[2].length + re[3].length; got(re[4]); x.blank(a, a + re[4].length); }
  else if (!x.take(`${B}(jeden|jede)\\s+${T}${A}`, (m) => { got(m[3]); daily = true; }) && !x.take(`${B}(?:am|in\\s+der|zu)\\s+(?:späten\\s+|frühen\\s+)?${T}${A}`, (m) => got(m[2]))) x.take(`${B}(früh|(?:früh)?morgens|vormittags|mittags|nachmittags|abends|nachts)${A}`, (m) => got(m[2]));
  if (from == null) return { from: part ? TOD_AT[part] : null, to: null, day: 0, daily, now };
  let a: number = from, b = to as number | null, day = 0;
  // „von 10 bis 14 Uhr nachmittags“ fängt trotzdem am Vormittag an.
  if (!(part && b != null && (b < a || (b >= 720 && shift(a, part, exact) > b)))) a = shift(a, part, exact);
  if (b != null) { if (b <= a && b + 720 > a && b < 720) b += 720; if (b < a) day = 1; if (b === a) b = null; }
  if (b == null) x.take(`${B}(?:für\\s+|dauert\\s+(?:etwa\\s+|ca\\.?\\s+)?)?(${N}|anderthalb|eineinhalb|einer?\\s+halben?)\\s*(minuten?|stunden?)(\\s+lang)?${A}`, (m) => {
    const n = /halben?$/.test(m[2]) ? 0.5 : /halb$/.test(m[2]) ? 1.5 : num(m[2]), end = a + Math.round(n * (m[3].startsWith('s') ? 60 : 1));
    if (!(end > a)) return false;
    b = end % 1440; day = end >= 1440 ? 1 : 0;
  });
  return { from: a, to: b, day, daily, now };
}

/* ---------- Wiederholung ---------- */
const plain = (freq: Rule['freq'], every = 1, days: number[] = []): Rule => ({ freq, every, days, nth: false, until: null });
type Again = { rule: Rule; start: string | null };
function again(x: Text, today: string): Again | null {
  let r: Rule | null = null, start: string | null = null;
  const list = (s: string) => [...new Set((s.match(new RegExp(WD, 'g')) ?? []).map(wdOf))].sort((a, b) => a - b);
  const more = `((?:\\s*(?:,|und)\\s*(?:jeden\\s+)?${WD}s?)*)`;
  x.take(`${B}(?:immer\\s+)?(?:(?:jeden|am)\\s+)?(${OW}|\\d\\.|letzten)\\s+(${WD})\\s+(?:im|des|jeden|eines)\\s+monats?${A}`, (m) => {
    const n = m[2] === 'letzten' ? 5 : num(m[2]), w = wdOf(m[3]);
    if (!(n >= 1 && n <= 5)) return false;
    for (let i = 0; i < 14 && !start; i++) for (let d = plusMonths(today.slice(0, 8) + '01', i), k = 0; k < 31; k++) { const y = plusDays(d, k); if (y.slice(0, 7) === d.slice(0, 7) && y >= today && weekday(y) === w && (n < 5 ? nthOf(y) === n : +plusDays(y, 7).slice(8) < 8)) start = y; if (start) break; }
    // Der letzte im Monat fällt manchmal auf den vierten. Dann beginnt die Serie im nächsten Monat mit fünfen.
    for (let i = 0; n === 5 && start && nthOf(start) < 5 && i < 60; i++) { const y: string = plusDays(start, 7); start = y; if (nthOf(y) === 5) break; }
    r = { ...plain('month'), nth: true };
  })
  || x.take(`${B}(?:immer\\s+)?jede[nrsm]?\\s+(?:(${OW}|\\d\\.)\\s+)?(${WD})${more}${A}`, (m) => { r = plain('week', m[2] ? num(m[2]) : 1, list(m[3] + m[4])); })
  || x.take(`${B}jede[nrsm]?\\s+(?:(${OW}|\\d\\.)\\s+)?(tag|woche|monat|jahr|werktag)${A}`, (m) => { const n = m[2] ? num(m[2]) : 1; r = m[3] === 'werktag' ? plain('week', 1, [1, 2, 3, 4, 5]) : plain(({ tag: 'day', woche: 'week', monat: 'month', jahr: 'year' } as const)[m[3] as 'tag'], n); })
  || x.take(`${B}alle\\s+(?:(${N})\\s+)?(tage|wochen|monate|jahre)${A}`, (m) => { r = plain(({ tage: 'day', wochen: 'week', monate: 'month', jahre: 'year' } as const)[m[3] as 'tage'], m[2] ? num(m[2]) : 1); })
  || x.take(`${B}(täglich|wöchentlich|monatlich|jährlich|werktags|wochentags|unter\\s+der\\s+woche)${A}`, (m) => { r = /^(we|wo|un).*(tags|woche)$/.test(m[2]) ? plain('week', 1, [1, 2, 3, 4, 5]) : plain(({ t: 'day', w: 'week', m: 'month', j: 'year' } as const)[m[2][0] as 't']); });
  x.take(`${B}(?:immer\\s+)?(${WD}s)${more}${A}`, (m) => { r = { ...plain('week', r?.freq === 'week' ? r.every : 1), days: list(m[2] + m[3]) }; });
  return r && { rule: r as Rule, start };
}

/* ---------- Tag ---------- */
type Atom = { a: number; b: number; k: 'day' | 'dm' | 'dom' | 'wd' | 'week' | 'month' | 'weekend'; d: number; m: number; y: number; day: string; weak: boolean; add: number };
type Days = { list: [string, string][]; upto: string | null; und: boolean };
const iso = (y: number, m: number, d: number) => { const s = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; return isDay(s) ? s : ''; };
/** Der nächste passende Tag ab heute, oder mit „by“ der letzte passende bis dahin. */
function dayOf(p: Atom, today: string, by?: string): string {
  if (p.k === 'day') return p.day;
  if (p.k === 'wd') { const t = by ?? today, n = (p.d - weekday(t) + 7) % 7; return by ? plusDays(t, n ? n - 7 : -7) : plusDays(t, (n || 7) + p.add); }
  if (p.k === 'weekend') return plusDays(today, (6 - weekday(today)) + p.add);
  if (p.k === 'dm' && p.y) return iso(p.y, p.m, p.d);
  const y = +(by ?? today).slice(0, 4), m = +(by ?? today).slice(5, 7);
  for (let i = 0; i < 60; i++) {
    const s = p.k === 'dm' ? iso(y + (by ? -i : i), p.m, p.d) : iso(y + Math.floor((m - 1 + (by ? -i : i)) / 12), ((((m - 1 + (by ? -i : i)) % 12) + 12) % 12) + 1, p.d);
    if (s && (by ? s <= by : s >= today)) return s;
  }
  return '';
}
function atoms(x: Text, today: string): Atom[] {
  const out: Atom[] = [];
  const all = (pattern: string, make: (m: RegExpExecArray, before: string) => Partial<Atom> | null) => {
    const re = new RegExp(pattern, 'g');
    for (let m = re.exec(x.low); m; m = re.exec(x.low)) {
      const a = m.index + m[1].length, b = m.index + m[0].length;
      re.lastIndex = Math.max(a + 1, b);
      if (out.some((o) => a < o.b && b > o.a)) continue;
      const p = make(m, x.low.slice(0, a));
      if (p) out.push({ a, b, k: 'day', d: 0, m: 0, y: 0, day: '', weak: false, add: 0, ...p });
    }
  };
  const dm = (d: number, m: number, y?: string): Partial<Atom> | null => (d >= 1 && d <= 31 && m >= 1 && m <= 12 ? { k: 'dm', d, m, y: y ? (y.length === 2 ? 2000 + +y : +y) : 0 } : null);
  all(`${B}(\\d{4})-(\\d{2})-(\\d{2})${A}`, (m) => (iso(+m[2], +m[3], +m[4]) ? { day: iso(+m[2], +m[3], +m[4]) } : null));
  all(`${B}(${D})\\s*(?:\\.|ten|sten)?\\s*(${MON})\\.?(?:\\s+(\\d{4}))?${A}`, (m) => dm(num(m[2]), mon(m[3]), m[4]));
  all(`${B}(\\d{1,2})\\.\\s?(\\d{1,2})(?:\\.\\s?(\\d{4}|\\d{2})?)?(?=$|[\\s,;:!?)¦–-]|\\.)`, (m, before) => (/(raum|zimmer|saal|version|kapitel|punkt|nummer|nr\.?)\s*$/.test(before) ? null : dm(+m[2], +m[3], m[4])));
  all(`${B}(${D})\\.?\\s+(${OW})(?:\\s+(\\d{4}))?${A}`, (m) => dm(num(m[2]), num(m[3]), m[4]));
  // „nächste Woche Montag“, „Montag in zwei Wochen“, „nächsten Montag“, „Montag“
  const week = (s: string) => (s.startsWith('über') ? 14 : 7);
  all(`${B}((?:über)?nächste|kommende)r?\\s+woche\\s+(?:am\\s+)?(${WD})${A}`, (m) => ({ day: plusDays(monday(today), week(m[2]) + ((wdOf(m[3]) + 6) % 7)) }));
  all(`${B}(${WD})\\s+(?:in\\s+der\\s+)?((?:über)?nächste|kommende)[rn]?\\s+woche${A}`, (m) => ({ day: plusDays(monday(today), week(m[3]) + ((wdOf(m[2]) + 6) % 7)) }));
  all(`${B}(?:(übernächste|nächste|kommende|diese)[nrs]?\\s+)?(${WD})(?:\\s+in\\s+(${N})\\s+wochen?)?${A}`, (m) => ({ k: 'wd', d: wdOf(m[3]), add: (m[2] === 'übernächste' ? 7 : 0) + (m[4] ? num(m[4]) * 7 : 0) }));
  all(`${B}(?:heute\\s+)?in\\s+(${N})\\s+(tag|woche|monat|jahr)(?:en|n)?${A}`, (m) => { const n = num(m[2]); return { day: m[3] === 'tag' ? plusDays(today, n) : m[3] === 'woche' ? plusDays(today, 7 * n) : plusMonths(today, n * (m[3] === 'jahr' ? 12 : 1)) }; });
  all(`${B}(überübermorgen|übermorgen|morgen|heute)${A}`, (m) => ({ day: plusDays(today, ['heute', 'morgen', 'übermorgen', 'überübermorgen'].indexOf(m[2])) }));
  all(`${B}(?:(nächstes|kommendes|dieses)\\s+)?wochenende${A}`, (m) => ({ k: 'weekend', add: m[2] === 'nächstes' && weekday(today) % 6 === 0 ? 7 : 0 }));
  all(`${B}((?:über)?nächste|kommende|diese)r?\\s+woche${A}`, (m) => ({ k: 'week', day: plusDays(monday(today), m[2] === 'diese' ? 0 : week(m[2])) }));
  all(`${B}(?:(anfang|mitte|ende)\\s+)?(${alt(LONG)})(?:\\s+(\\d{4}))?${A}`, (m, before) => (m[2] || /(^|[\s,¦])(im|bis|ab|seit|bis\s+zum)\s+$/.test(before) ? { k: 'month', m: mon(m[3]), y: m[4] ? +m[4] : 0 } : null));
  // „am 15.“ und „3.“ vor „bis 5. Februar“. Ohne Zusammenhang zählt eine einzelne Zahl nicht als Tag.
  all(`${B}(\\d{1,2}\\.(?!\\d)|\\d{1,2}(?:ten|sten)?|${OW})(?=$|[\\s,;:!?)¦–-])`, (m, before) => {
    const d = num(m[2]), lead = /(^|[\s,¦])(am|den|dem|vom|zum|ab|bis)\s+$/.test(before), bare = /^\d+$/.test(m[2]);
    return d >= 1 && d <= 31 && (!bare || lead) ? { k: 'dom', d, weak: !lead || (bare && !/^\s*($|¦|,|bis|und|-|–)/.test(x.low.slice(m.index + m[0].length))) } : null;
  });
  return out.sort((a, b) => a.a - b.a);
}
function dates(x: Text, today: string): Days {
  let l = atoms(x, today);
  const gap = (p: Atom, q: Atom) => x.low.slice(p.b, q.a);
  // „Montag, den 11. Januar“: Der Wochentag sagt nichts Neues.
  l = l.flatMap((p, i) => { const q = l[i + 1]; return p.k === 'wd' && q && (q.k === 'dm' || q.k === 'dom') && /^\s*,?\s*(den|dem|der|am)?\s*$/.test(gap(p, q)) ? ((q.a = p.a), (q.weak = false), []) : [p]; });
  const join = (p?: Atom, q?: Atom) => { const m = p && q && /^\s*(,|bis|und|sowie|-|–)\s*(?:einschließlich\s+)?(?:zum\s+)?(?:am\s+)?(?:den\s+|dem\s+)?$/.exec(gap(p, q)); return m ? (/bis|-|–/.test(m[1]) ? 'bis' : 'und') : ''; };
  // „3. und 5. Februar“: Der Monat steht nur beim letzten.
  for (let i = l.length - 2; i >= 0; i--) if (l[i].k === 'dom' && l[i + 1].k === 'dm' && join(l[i], l[i + 1])) { const q = l[i + 1], back = l[i].d > q.d; Object.assign(l[i], { k: 'dm', m: back ? ((q.m + 10) % 12) + 1 : q.m, y: q.y && back && q.m === 1 ? q.y - 1 : q.y, weak: false }); }
  for (let i = 1; i < l.length; i++) if (l[i].k === 'dom' && l[i].weak && !l[i - 1].weak && join(l[i - 1], l[i])) l[i].weak = false;
  l = l.filter((p) => !p.weak);
  const out: Days = { list: [], upto: null, und: false }, spans: [number, number][] = [];
  for (let i = 0; i < l.length; i++) {
    const p = l[i], q = l[i + 1], how = join(p, q), lead = /(^|[\s,¦])((?:(?:bis|ab|vom|von|seit|am|an|für|zum|gegen|gleich|schon|jetzt|den|dem|der|ist|war|sind|im|das|spätestens|einschließlich)\s+)+)$/.exec(x.low.slice(0, p.a));
    const a = lead ? p.a - lead[2].length : p.a;
    if (p.k === 'month') { spans.push([a, p.b]); if (lead && /bis/.test(lead[2])) { const s = dayOf({ ...p, k: 'dm', d: 1 }, today) || ''; const first = !p.y && today.slice(5, 7) === String(p.m).padStart(2, '0') ? today.slice(0, 8) + '01' : s; if (first) out.upto = plusDays(plusMonths(first, 1), -1); } continue; }
    if (p.k === 'week') { spans.push([a, p.b]); if (!out.list.length) out.list.push([p.day < today ? today : p.day, plusDays(p.day, 6)]); continue; }
    if (how === 'bis') {
      const end = dayOf(q, today), begin = p.k === 'day' ? p.day : end && p.k === 'wd' && q.k === 'wd' ? dayOf(p, today) : end ? dayOf(p, today, end) : '';
      const last = begin && q.k === 'wd' && end <= begin ? plusDays(begin, ((q.d - weekday(begin) + 7) % 7) || 7) : end;
      spans.push([a, q.b]); i++;
      if (begin && last && begin <= last && dayNum(last) - dayNum(begin) < 400) out.list.push([begin, q.k === 'weekend' ? plusDays(last, 1) : last]);
      continue;
    }
    const d = dayOf(p, today);
    spans.push([a, p.b]);
    if (!d) continue;
    if (lead && /(^|\s)bis\s/.test(lead[2])) { out.upto = d; continue; }
    if (how === 'und') { out.und = true; spans.push([p.b, q.a]); }
    out.list.push([d, p.k === 'weekend' ? plusDays(d, 1) : d]);
  }
  for (const [a, b] of spans) x.blank(a, b);
  if (!out.list.length && !out.upto) {
    const m = new RegExp(`${B}(heiligabend|silvester|neujahr|nikolaus|valentinstag|halloween)`).exec(x.low), at = m && ({ heiligabend: [12, 24], silvester: [12, 31], neujahr: [1, 1], nikolaus: [12, 6], valentinstag: [2, 14], halloween: [10, 31] } as Record<string, [number, number]>)[m[2]];
    if (at) { const d = dayOf({ k: 'dm', m: at[0], d: at[1], y: 0 } as Atom, today); out.list.push([d, d]); }
  }
  return out;
}

/* ---------- Worum es geht ---------- */
const E = '(?=$|[^a-zäöüß])', S0 = '(^|[^a-zäöüß])';
const ART: [Art, RegExp][] = [
  ['pruefung', new RegExp(`klausur|${S0}(?:(?:zwischen|abschluss|ihk|nach|teil)-?)?prüfung(?:en)?${E}|${S0}test${E}|examen|(?:klassen|mathe|deutsch|englisch)arbeit|schulaufgabe|leistungskontrolle`)],
  ['seminar', /seminar|schulung|workshop|webinar|lehrgang|fortbildung/],
  ['schule', new RegExp(`berufsschule|berufsschultag|schulblock|blockunterricht|${S0}schule${E}`)],
  ['einsatz', /praxiseinsatz/],
  ['urlaub', new RegExp(`${S0}urlaub${E}`)],
  ['sonst', new RegExp(`^(?:arbeit|dienst|(?:früh|spät|nacht)?schicht)${E}|teamrunde|meeting|besprechung|betriebsversammlung|ausbild|azubi|filial|werkstatt|personalgespräch|feedbackgespräch|referat|präsentation|berichtsheft`)],
];
const CAT: [CatId, RegExp][] = [
  ['geburtstag', /geburtstag(?!s)/],
  ['gesund', new RegExp(`arzt|ärzt|doktor|${S0}dr\\.|physio|impf|krankenhaus|therap|blutabnahme|massage|kontrolltermin|vorsorge`)],
  ['familie', new RegExp(`${S0}(?:mama|papa|mutter|vater|oma|opa|eltern|schwester|bruder|tante|onkel|familie|cousine?)${E}`)],
  ['freizeit', /kino|konzert|party|feier|essen|sport|training|fitness|festival|treffen|schwimm|yoga|freibad|brunch|frühstück|café|kaffee|reise|ausflug|theater|museum|tanz|spiel|grillen|wandern|shopp|friseur|nägel/],
];
const SUBJECT = /^(mathe|mathematik|deutsch|englisch|politik|wirtschaft|bwl|vwl|rechnungswesen|buchführung|recht|sport|religion|ethik|geschichte|physik|chemie|biologie|bio|informatik|spanisch|französisch|lernfeld \d+|lf ?\d+|wiso)$/i;
const START = /^(?:zum beispiel|z\. ?b\.|beispielsweise|ja|nee|also|ähm?|äh|okay|ok|hey|hallo|bitte|mal|noch|und|dann|außerdem|danach|dass|ich|wir|es|da|mir|mich|uns|hab|habe|haben|hat|hätte|gibt|ist|sind|steht|findet|schreibe?n?|muss|müssen|soll|sollen|will|möchte|brauche|ein(?:e[nrms]?)?|daran|dran|der|die|das|den|dem|meine?n?|neue[rsn]?|trage?|mache?|erstelle?|füge?|speichere?|notiere?|plane|kannst du|könntest du|in (?:den|meinen) kalender|im kalender|für|am|um|zum|zur|nicht vergessen|vergiss nicht|denke? (?:dran|daran|an)|erinnere? mich(?: bitte)?(?: daran| an)?|aufgabe|to-?do|wichtig|dringend|assistent)(?=[\s,:.!¦]|$)[\s,:.!¦]*/i;
const STOP = /[\s,:.!¦]+(eintragen|einplanen|hinzufügen|ein|rein|auf|an|statt|hinzu|habe?|haben|muss|müssen|soll|sollen|will|möchte|bitte|und|dann|ist|am|um|ab|vom|bis|den|dem|gegen|jeweils|immer|zum|in (?:den|meinen) kalender|im kalender|auf die liste|nicht vergessen)[\s,:.!¦]*$/i;
const NOVERB = new Set(['morgen', 'gegen', 'wegen', 'neben', 'oben', 'unten', 'draußen', 'zusammen', 'sieben', 'zwischen', 'innen', 'außen']);
const OUTING = /(?:^|\s)(?:gehen|treffen|essen|feiern|fliegen|fahren|schwimmen|tanzen|reiten|trainieren|kommen|besuchen|frühstücken|brunchen|grillen|übernachten)$/;

/** Nimmt Füllwörter vorn und hinten weg. */
function tidy(s: string): string {
  let t = s.replace(/¦+/g, ' ¦ ').trim(), verb = false, mind = false;
  if (/(^|\s)findet(\s|$)/i.test(t) && /(^|\s)statt([\s.!¦]|$)/i.test(t)) t = t.replace(/(^|\s)(findet|statt)(?=[\s.!¦]|$)/gi, ' ').trim();
  for (let i = 0; i < 40; i++) {
    const old = t, m = START.exec(t);
    t = t.replace(/^[\s,;:.!?¦–-]+|[\s,;:!?¦–-]+$/g, '').replace(/([^.])\.$/, (z, c) => (/\d|dr/i.test(c) ? z : c));
    if (m && START.test(t)) { if (/^(trag|schreib|füg|steht|findet|mach|gibt|kannst|könn|notier|speicher)/i.test(t)) verb = true; if (/^(erinner|denk)/i.test(t)) mind = true; t = t.replace(START, ''); }
    if (mind) t = t.replace(/^[\s¦,]*an\s+/i, '');
    const e = STOP.exec(t);
    // „ein“, „an“, „auf“ gehören nur weg, wenn vorn „trag“, „steht“ oder „schreib“ stand.
    if (e && (verb || !/^(ein|rein|auf|an|statt|hinzu)$/i.test(e[1]))) t = t.slice(0, e.index);
    if (t === old) break;
  }
  return t.replace(/\s*¦\s*/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/([,;:])(?:\s*[,;:])+/g, '$1').replace(/\s{2,}/g, ' ').replace(/^[\s,;:.]+|[\s,;:]+$/g, '').trim();
}

const PLACE = /(^|[\s¦])([Ii]n|[Ii]m|[Oo]rt:?|[Oo]rt ist|[Aa]uf dem|[Aa]uf der)\s+(?:(?:der|dem|den|einem|einer)\s+)?([A-ZÄÖÜ][^¦,;]*?)(?=\s+(?:mit|für|wegen|zum|zur|über|bei|beim|und|als|von|um|am)\s|\s*[¦,;!?]|\.?\s*$)/;
const NOPLACE = /^(Präsenz|Ruhe|Ordnung|Urlaub|Rente|Uniform|Zivil|Kalender|Form)/;
const ROOM = /(^|[\s¦,])((?:Raum|Saal|Zimmer|Gebäude|Halle)\s+[^\s¦,;]*[^\s¦,;.!?])/;
/** Ort aus dem Satz nehmen. Bei „Klausur in Mathe“ ist es das Fach. */
function takePlace(x: Text): string {
  const m = PLACE.exec(x.src);
  if (m && !NOPLACE.test(m[3])) {
    const a = m.index + m[1].length, b = m.index + m[0].length, rest = tidy(x.src.slice(0, a) + '¦' + x.src.slice(b));
    const exam = m[2].toLowerCase() === 'in' && ART[0][1].test(x.low) && !/^(Raum|Saal|Zimmer|Halle|Gebäude)/.test(m[3]) && !/^in\s+(der|dem)\s/.test(x.low.slice(a)) && (SUBJECT.test(m[3].trim()) || !/(^|\s)in\s/.test(rest));
    if (!exam && rest) { x.blank(a, b); return m[3].trim(); }
    if (!exam) { // „in Musterstadt Seminar Verkauf“: Das erste Wort ist der Ort, der Rest worum es geht.
      const w = /^\S+(?:\s+am\s+\S+|\s+an\s+der\s+\S+)?(?=\s+\S)/.exec(m[3]);
      if (w) { x.blank(a, b - m[3].length + w[0].length); return w[0]; }
    }
  }
  const r = ROOM.exec(x.src);
  if (r) { const a = r.index + r[1].length; if (tidy(x.src.slice(0, a) + '¦' + x.src.slice(r.index + r[0].length))) { x.blank(a, r.index + r[0].length); return r[2]; } }
  return '';
}

/* ---------- Ein Satz ---------- */
type Read = { said: Said[]; day: boolean; time: boolean };
function read(text: string, today: string, minute: number, base?: Said): Read {
  const x = new Text(text), low = x.low;
  const force = /(^|\s)(aufgabe|to-?do)([\s:,]|$)/.test(low), remind = force || /erinnere? mich|nicht vergessen|vergiss nicht|denke? (dran|daran|an)(\s|$)/.test(low);
  const prio = x.take(`${B}(?:(?:ganz|sehr|super)\\s+)?(?:wichtig|dringend)${A}`, () => {});
  const allDay = x.take(`${B}(?:ganztägig|ganztags|den\\s+ganzen\\s+tag)${A}`, () => {});
  const w = times(x), rep = again(x, today) ?? (w.daily ? { rule: plain('day'), start: null } : null), dd = dates(x, today);
  const place = takePlace(x).replace(/\s+(?:ein|rein|an|statt|eintragen|einplanen|hinzufügen)$/i, ''), all = tidy(x.src);
  // „Seminar am 3. Februar, bitte Laptop mitnehmen“: Was nach dem Komma kommt, ist eine Notiz.
  const comma = all.indexOf(', '), first = comma > 0 ? all.slice(0, comma).toLowerCase() : '', split = !!first && (ART.some(([, re]) => re.test(first)) || CAT.some(([, re]) => re.test(first)));
  const raw = split ? all.slice(0, comma) : all, extra = split ? tidy(all.slice(comma + 1)) : '';
  let title = raw.charAt(0).toUpperCase() + raw.slice(1), lt = raw.toLowerCase();
  let art = ART.find(([, re]) => re.test(lt))?.[0], cat = CAT.find(([, re]) => re.test(lt))?.[0] ?? 'privat';
  title = title.replace(/[a-zäöüß]+/g, (z, i: number) => ((!i || title[i - 1] === ' ') && z.length > 2 && z !== 'recht' && SUBJECT.test(z) ? z[0].toUpperCase() + z.slice(1) : z));
  if (/fahrprüfung|führerschein|corona|schwangerschaft/.test(lt)) art = undefined;
  if (!art && base?.art === 'pruefung' && SUBJECT.test(raw)) { title = `Klausur ${title}`; art = 'pruefung'; }
  // „Klausur schreiben“ ist die Klausur selbst, „für die Klausur lernen“ eine Aufgabe.
  if (art === 'pruefung' && /\s(nach)?schreiben$/.test(lt)) { title = title.replace(/\s(nach)?schreiben$/i, ''); lt = title.toLowerCase(); }
  const core = title.replace(new RegExp(`\\s+(?:${N})\\s+(?:minuten?|stunden?|seiten?|kapitel|km|kilometer)$`, 'i'), ''), last = core.split(/\s+/).pop() ?? '', verb = /^[a-zäöüß]{3,}(en|ern|eln)$/.test(last) && !NOVERB.has(last) || (/^\S+$/.test(raw) && /^(einkaufen|aufräumen|putzen|staubsaugen|lernen|lesen|packen|tanken|bügeln|kochen)$/.test(lt));
  const social = OUTING.test(core.toLowerCase()) && !/abgeben|vorbereiten/.test(lt);
  const real = !verb && !force && (['pruefung', 'seminar', 'schule', 'urlaub', 'einsatz'].includes(art ?? '') || cat === 'gesund' || cat === 'geburtstag');
  const task = force || (remind && !real) || (verb && !social);
  let { from, to } = w;
  if (allDay) from = to = null;
  let rule = rep?.rule ?? null;
  if (cat === 'geburtstag' && !task && !rule && from == null && !/feier|party|einladung|geschenk/.test(lt)) rule = plain('year');
  let list = dd.list;
  if (w.now != null && !list.length) { const at = minute + w.now, d = plusDays(today, Math.floor(at / 1440)); list = [[d, d]]; from = Math.min(1435, Math.round((at % 1440) / 5) * 5); to = null; }
  if (rule) {
    let s = list[0]?.[0] ?? rep?.start ?? today;
    // „Montag bis Freitag“ mit einer Regel meint die Laufzeit.
    const until = dd.upto ?? (list[0] && list[0][1] > list[0][0] ? list[0][1] : null);
    if (rule.freq === 'week' && !rule.days.length) rule = { ...rule, days: [weekday(s)] };
    for (let i = 0; rule.freq === 'week' && i < 7 && !rule.days.includes(weekday(s)); i++) s = plusDays(s, 1);
    list = [[s, s]]; rule = { ...rule, until: until && until >= s ? until : null };
  } else if (!list.length && dd.upto) list = [[art === 'urlaub' && dd.upto > today ? today : dd.upto, dd.upto]];
  // „3. und 4. Februar“ ohne Uhrzeit ist ein Eintrag über zwei Tage.
  if (dd.und && from == null && !rule) list = list.reduce<[string, string][]>((o, r) => { const z = o[o.length - 1]; if (z && r[0] === plusDays(z[1], 1)) z[1] = r[1]; else o.push([...r]); return o; }, []);
  // Ganze Woche nur, wenn es wirklich über mehrere Tage geht. Sonst fehlt noch der Tag.
  else if (!dd.und) list = list.slice(0, 1);
  if (list[0] && dayNum(list[0][1]) - dayNum(list[0][0]) >= 1 && /(nächste|kommende|diese)r?\s+woche/.test(low) && !/bis|und/.test(low)) list = art === 'urlaub' ? list : art === 'schule' || art === 'einsatz' ? [[list[0][0], plusDays(list[0][1], -2)]] : [];
  if (!list.length && !task && from != null && base?.start) list = [[base.start, base.start]];
  if (!list.length && from != null && from > minute) list = [[today, today]];
  const item = (r?: [string, string]): Said => ({
    what: task ? 'aufgabe' : art ? 'ausbildung' : 'privat', title: title.slice(0, 120), cat, art: art ?? 'sonst',
    start: r?.[0] ?? null, end: r ? (task ? r[0] : w.day && r[0] === r[1] ? plusDays(r[1], 1) : r[1]) : null, from, to, rule: r ? rule : null, place: place.slice(0, 200), note: extra && extra.charAt(0).toUpperCase() + extra.slice(1), prio,
  });
  return { said: list.length ? list.map(item) : [item()], day: !!(dd.list.length || dd.upto || rep || w.now != null), time: w.from != null };
}

/* ---------- Mehrere Sätze auf einmal ---------- */
const TYPE = '(?:klausur|seminar|prüfung|berufsschule|urlaub|zahnarzt|arzttermin|geburtstag|termin|schulung|workshop)';
/** Teilt nur dort, wo auf beiden Seiten etwas mit eigenem Tag oder eigener Uhrzeit steht. */
export function understand(text: string, today: string, minute: number): Said[] {
  const s = text.normalize('NFC').replace(/[’‘´`]/g, "'").replace(/[„“”"]/g, '').replace(/[ \t\u00a0]+/g, ' ').slice(0, 1000);
  if (!s.trim()) return [];
  const cuts: { at: number; to: number; hard: boolean; type: boolean }[] = [];
  // „am 9. und 10. Februar“ gehört zusammen.
  const pair = new RegExp(`(?:^|\\s)(?:\\d{1,2}\\.|${OW})\\s*$`, 'i'), next = new RegExp(`^(?:am\\s+|den\\s+|dem\\s+)?(?:\\d{1,2}\\.|${OW}\\s)`, 'i');
  const re = new RegExp(`\\n+|;\\s*|([^\\d\\s])[.!?]\\s+(?=\\S)|,\\s*(?:und\\s+|dann\\s+|außerdem\\s+)*|\\s+(?:und|sowie|außerdem|danach|plus)\\s+(?:dann\\s+|noch\\s+|außerdem\\s+)*|\\s+(?=${TYPE})`, 'gi');
  for (let m = re.exec(s); m; m = re.exec(s)) {
    const at = m.index + (m[1]?.length ?? 0), to = m.index + m[0].length;
    if (/\n/.test(m[0]) || !pair.test(s.slice(0, at)) || !next.test(s.slice(to))) cuts.push({ at, to, hard: /[\n;.!?,]/.test(m[0]), type: !m[0].trim() && !/\n/.test(m[0]) });
  }
  const parts: { a: number; b: number; hard: boolean; day: boolean; time: boolean; name: boolean; type: boolean }[] = [];
  let a = 0, hard = true, type = false;
  for (const c of [...cuts, { at: s.length, to: s.length, hard: true, type: false }]) {
    if (s.slice(a, c.at).trim()) { const r = read(s.slice(a, c.at), today, minute); parts.push({ a, b: c.at, hard, type, day: r.day, time: r.time, name: r.said[0].title.length > 1 && !/^(ein|rein|auf|an|statt|hinzu|eintragen)$/i.test(r.said[0].title) }); }
    a = c.to; hard = c.hard; type = c.type;
  }
  const groups: typeof parts = [];
  parts.forEach((p, i) => {
    const g = groups[groups.length - 1], line = g && /\n/.test(s.slice(g.b, p.a));
    let split = !g;
    if (g && g.name && (g.day || g.time)) {
      split = p.name && (p.day || (p.time && g.time));
      // „…, am Dienstag, 11 Uhr, Friseur“: Der Name kommt erst danach.
      if (!split && p.day && !p.name && (p.hard || parts[i + 1]?.type) && g.day) { const n = parts.slice(i + 1).find((q) => q.name || q.day); split = !!n && n.name && !n.day; }
    }
    if (line) split = true;
    if (split) groups.push({ ...p }); else { g.b = p.b; g.day ||= p.day; g.time ||= p.time; g.name ||= p.name; }
  });
  const out: Said[] = [];
  for (const g of groups) out.push(...read(s.slice(g.a, g.b), today, minute, out[out.length - 1]).said);
  return out.slice(0, 12);
}

/* ---------- Eintragen ---------- */
/** Ein Termin ohne Ende dauert eine Stunde. Endet er vor dem Beginn, geht er über Mitternacht. */
export function toDraft(x: Said, start: string): Draft {
  const work = x.what === 'ausbildung', to = x.from == null ? null : x.to ?? (x.from + 60) % 1440;
  let end = x.start && x.end ? plusDays(start, dayNum(x.end) - dayNum(x.start)) : start;
  if (x.from != null && to != null && end === start && to < x.from) end = plusDays(start, 1);
  return { title: x.title, cat: work ? 'arbeit' : x.cat, ...(work ? { art: x.art } : {}), start, end, from: x.from, to, rule: x.rule, place: x.place, note: x.note, cost: 0, env: null };
}
const GROUP: [string, RegExp][] = [
  ['Berufsschule', /schule|klausur|prüfung|hausaufgabe|lernen|referat|unterricht/], ['Arbeit', /berichtsheft|arbeit|filial|chef|kund|schicht/], ['Einkauf', /einkauf|kaufen|besorgen|supermarkt/],
  ['Haushalt', /putzen|müll|wäsche|saugen|spülmaschine|aufräumen|pflanzen|gießen|bügeln|kochen|abwasch/], ['Behörden', /(^|\s)amt|bürgeramt|ausweis|reisepass|antrag|versicherung|steuer|behörde/], ['Familie', /mama|papa|mutter|vater|(^|\s)oma|(^|\s)opa|eltern|schwester|bruder/],
];
export const toTask = (x: Said, start: string | null): TaskDraft => ({ title: x.title, note: [x.place && `Ort: ${x.place}`, x.note].filter(Boolean).join('\n'), date: start, at: start ? x.from : null, prio: x.prio, group: GROUP.find(([, re]) => re.test(x.title.toLowerCase()))?.[0] ?? 'Persönlich', rule: start ? x.rule : null });
