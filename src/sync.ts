// Abgleich zwischen Geräten: zerlegt alles in kleine Einträge, führt sie zusammen und setzt sie wieder zusammen. Ohne React Native.
// Jeder Eintrag merkt sich, wann und wo er zuletzt geändert wurde. Beim Zusammenführen gewinnt die jüngere Änderung.
// So überschreibt ein Gerät nie den ganzen Stand des anderen, auch wenn beide eine Weile offline waren.
import type { Entry, Settings } from './logic';
import { parseBackup, type AppData } from './backupData';
import { emptyCalendar } from './calendar';
import { THINGS, emptyTimer } from './timer';
import { cleanPush, type PushData } from './push';
import { labelled } from './accounts';

/** Alles, was auf jedem Gerät gleich sein soll. Fotos gehen einzeln, Aussehen und Menü bleiben beim Gerät. */
export type Shared = Omit<AppData, 'photos' | 'name'> & { name: string | null; /** Dienst für die Mitteilungen und die Geräte, die welche bekommen. Fehlt, solange keiner verbunden ist. */ push?: PushData };
/** t: wann zuletzt geändert, d: auf welchem Gerät, c: wann angelegt (bestimmt die Reihenfolge). Ohne v ist der Eintrag gelöscht. */
export type Cell = { t: number; d: string; c: number; v?: unknown };
export type Cells = Record<string, Cell>;
export type Flat = Record<string, unknown>;

const enc = (s: string | number) => String(s).replace(/[%/]/g, encodeURIComponent);
const key = (...parts: (string | number)[]) => parts.map(enc).join('/');
const split = (k: string) => k.split('/').map(decodeURIComponent);

/** Text, der bei gleichem Inhalt immer gleich ist, egal in welcher Reihenfolge die Felder stehen. */
export function text(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(text).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${text(x)}`).join(',')}}`;
  return JSON.stringify(v) ?? 'null';
}

/* ---------- Zerlegen und Zusammensetzen ---------- */
export function flatten(s: Shared): Flat {
  const out: Flat = {};
  for (const l of ['income', 'fixed', 'env'] as const) for (const r of s.settings[l]) out[key('s', l, r.id)] = r;
  for (const e of Object.values(s.months).flat()) out[key('e', e.id)] = e;
  for (const h of s.habits.habits) { out[key('h', h.id)] = h; for (const d of s.habits.log[h.id] ?? []) out[key('hl', h.id, d)] = 1; }
  for (const { moves, ...g } of s.goals) { out[key('g', g.id)] = g; for (const m of moves) out[key('gm', g.id, m.id)] = m; }
  for (const e of s.calendar.events) out[key('c', e.id)] = e;
  for (const k of Object.keys(s.calendar.focus)) out[key('cf', k)] = s.calendar.focus[k];
  for (const k of Object.keys(s.calendar.handed)) out[key('ch', k)] = s.calendar.handed[k];
  out['x/show'] = s.calendar.show; out['x/remind'] = s.calendar.remind;
  if (s.calendar.land) out['x/land'] = s.calendar.land;
  for (const { done, ...t } of s.tasks) { out[key('t', t.id)] = t; for (const d of done) out[key('td', t.id, d)] = 1; }
  for (const { steps, ticks, costs, pics, ...p } of s.plans) {
    out[key('p', p.id)] = p;
    for (const x of steps) out[key('ps', p.id, x.id)] = x;
    for (const n of ticks) out[key('pt', p.id, n)] = 1;
    for (const x of costs) out[key('pc', p.id, x.id)] = x;
    for (const x of pics) out[key('pp', p.id, x)] = 1;
  }
  for (const v of s.vision) out[key('v', v.id)] = v;
  for (const k of s.money.paid) out[key('mp', k)] = 1;
  for (const { extra, ...d } of s.money.debts) { out[key('md', d.id)] = d; for (const x of extra) out[key('mx', d.id, x.id)] = x; }
  for (const a of s.money.accounts) out[key('ma', a.id)] = a;
  for (const m of s.money.moves) out[key('mm', m.id)] = m;
  out['x/goal'] = s.timer.goal;
  for (const x of s.timer.things) out[key('tt', x)] = 1;
  for (const x of s.timer.log) out[key('tl', x.id)] = x;
  for (const i of s.items) out[key('i', i.id)] = i;
  for (const k of Object.keys(s.days.days)) out[key('dd', k)] = s.days.days[k];
  for (const k of Object.keys(s.days.weeks)) out[key('dw', k)] = s.days.weeks[k];
  if (s.folders.length) out['x/ordner'] = s.folders;
  if (s.name != null) out['x/name'] = s.name;
  if (s.push) { const { subs, ...d } = s.push; out['x/dienst'] = d; for (const x of subs) out[key('pu', x.id)] = x; }
  return out;
}

/** Setzt alles wieder zusammen und prüft es wie eine Sicherung. prev: was nur zu diesem Gerät gehört, etwa ein laufender Timer. */
export function build(cells: Cells, prev: Pick<Shared, 'timer' | 'name'>): Shared {
  const of: Record<string, { k: string[]; v: any }[]> = {};
  for (const [k, c] of Object.entries(cells).filter(([, c]) => c.v !== undefined).sort(([a, x], [b, y]) => x.c - y.c || (a < b ? -1 : 1))) {
    const p = split(k);
    (of[p[0]] ??= []).push({ k: p.slice(1), v: c.v });
  }
  const all = (n: string) => (of[n] ?? []).map((x) => x.v), x = Object.fromEntries((of.x ?? []).map((y) => [y.k[0], y.v]));
  /** Unter-Einträge je Eltern-Eintrag. */
  const sub = (n: string, pick: (y: { k: string[]; v: any }) => unknown) => { const m: Record<string, any[]> = {}; for (const y of of[n] ?? []) (m[y.k[0]] ??= []).push(pick(y)); return m; };
  const second = (y: { k: string[] }) => y.k[1], val = (y: { v: any }) => y.v;
  const months: Record<string, Entry[]> = {};
  for (const e of all('e')) if (typeof e?.date === 'string') (months[e.date.slice(0, 7)] ??= []).push(e);
  const rows = (l: string) => (of.s ?? []).filter((y) => y.k[0] === l).map(val);
  const map = (n: string) => Object.fromEntries((of[n] ?? []).map((y) => [y.k[0], y.v]));
  const moves = sub('gm', val), done = sub('td', second), steps = sub('ps', val), ticks = sub('pt', (y) => +y.k[1]), costs = sub('pc', val), pics = sub('pp', second), extra = sub('mx', val);
  const settings: Settings = { income: rows('income'), fixed: rows('fixed'), env: rows('env') };
  const b = parseBackup(JSON.stringify({
    app: 'ausgaben', version: 5, settings, months,
    habits: { habits: all('h'), log: sub('hl', second) },
    goals: all('g').map((g) => ({ ...g, moves: moves[g.id] ?? [] })),
    calendar: { ...emptyCalendar(), events: all('c'), focus: map('cf'), handed: map('ch'), land: x.land ?? null, ...(x.show ? { show: x.show } : {}), ...(x.remind ? { remind: { ...emptyCalendar().remind, ...x.remind } } : {}) },
    tasks: all('t').map((t) => ({ ...t, done: done[t.id] ?? [] })),
    plans: all('p').map((p) => ({ ...p, steps: steps[p.id] ?? [], ticks: ticks[p.id] ?? [], costs: costs[p.id] ?? [], pics: pics[p.id] ?? [] })),
    vision: all('v'), money: { paid: (of.mp ?? []).map((y) => y.k[0]), debts: all('md').map((d) => ({ ...d, extra: extra[d.id] ?? [] })), accounts: all('ma'), moves: all('mm') },
    timer: { ...emptyTimer(), goal: x.goal ?? emptyTimer().goal, things: (of.tt ?? []).map((y) => y.k[0]), log: all('tl'), run: null },
    items: all('i'), days: { days: map('dd'), weeks: map('dw') }, folders: x.ordner, name: x.name ?? '', photos: {},
  }));
  const { app: _a, version: _v, exported: _e, photos: _p, ...rest } = b;
  const push = cleanPush(x.dienst && { ...x.dienst, subs: all('pu') });
  return { ...rest, timer: { ...b.timer, run: prev.timer.run }, name: typeof x.name === 'string' ? b.name : prev.name, ...(push ? { push } : {}) };
}

/* ---------- Änderungen merken und zusammenführen ---------- */
export const wins = (a: Cell, b: Cell | undefined) => !b || a.t > b.t || (a.t === b.t && a.d > b.d);
export const texts = (f: Flat): Record<string, string> => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, text(v)]));

/** Was auch ohne eigene Einträge da ist. Nach einem Schaden am Speicher zählt es nicht als Änderung. */
const PLAIN: Record<string, string> = { 'x/show': text(emptyCalendar().show), 'x/remind': text(emptyCalendar().remind), 'x/goal': text(emptyTimer().goal) };
/** Schreibt auf, was sich seit base geändert hat. Jeder Eintrag bekommt eine eigene Zeit, so bleibt die Reihenfolge erhalten.
 *  keep: Der Speicher des Geräts war beschädigt. Was fehlt, ist dann nicht gelöscht, sondern kommt zurück. */
export function stamp(cells: Cells, base: Record<string, string>, now: Flat, clock: number, device: string, keep = false): { cells: Cells; clock: number; count: number } {
  const out = { ...cells };
  let t = clock, count = 0;
  for (const k of Object.keys(now)) {
    if (text(now[k]) === base[k] || (keep && k in base && text(now[k]) === PLAIN[k])) continue;
    t++; count++;
    out[k] = { t, d: device, c: cells[k]?.c ?? t, v: now[k] };
  }
  if (!keep) for (const k of Object.keys(base)) if (!(k in now) && cells[k]?.v !== undefined) { t++; count++; out[k] = { t, d: device, c: cells[k].c }; }
  return { cells: out, clock: t, count };
}
/** Beide Stände zusammen. Das Ergebnis ist auf jedem Gerät dasselbe, egal in welcher Reihenfolge zusammengeführt wird. */
export function merge(a: Cells, b: Cells): { cells: Cells; changed: boolean } {
  const out = { ...a };
  let changed = false;
  for (const k of Object.keys(b)) {
    const x = out[k], y = b[k], win = wins(y, x), c = x ? Math.min(x.c, y.c) : y.c;
    if (!win && x.c === c) continue;
    out[k] = { ...(win ? y : x), c };
    changed = true;
  }
  return { cells: out, changed };
}
/** Ob a etwas weiß, das in b noch fehlt. */
export const ahead = (a: Cells, b: Cells) => Object.keys(a).some((k) => wins(a[k], b[k]));
export const lastTime = (c: Cells) => Object.values(c).reduce((a, x) => Math.max(a, x.t), 0);

/* ---------- Ein Gerät kommt dazu, auf dem schon etwas steht ---------- */
const low = (s: unknown) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
/** Ob schon ein Budget eingetragen ist. */
export const budgetSet = (s: Settings) => [...s.income, ...s.fixed, ...s.env].some((r) => r.amount.trim());
type Named = { id: string };
/** Welche Kennung hier zu welcher dort gehört, wenn derselbe Eintrag auf beiden Geräten angelegt wurde. */
function twins(mine: Shared, other: Shared): Map<string, string> {
  const out = new Map<string, string>();
  const pair = <X extends Named>(a: X[], b: X[], same: (x: X) => string | null) => {
    const ids = new Set(b.map((x) => x.id)), own = new Set(a.map((x) => x.id)), free = new Map<string, string[]>();
    for (const x of b) { const k = same(x); if (k && !own.has(x.id)) free.set(k, [...(free.get(k) ?? []), x.id]); }
    for (const x of a) { const k = same(x), l = k && !ids.has(x.id) ? free.get(k) : undefined; if (l?.length) out.set(x.id, l.shift()!); }
  };
  const inside = <P extends Named, X extends Named>(a: P[], b: P[], list: (p: P) => X[], same: (x: X) => string | null) => {
    for (const p of a) { const q = b.find((y) => y.id === (out.get(p.id) ?? p.id)); if (q) pair(list(p), list(q), same); }
  };
  for (const l of ['income', 'fixed', 'env'] as const) pair(mine.settings[l], other.settings[l], (r) => low(r.name) || null);
  pair(Object.values(mine.months).flat(), Object.values(other.months).flat(), (e) => [e.date, e.amount, low(e.what)].join('|'));
  pair(mine.habits.habits, other.habits.habits, (h) => low(h.name));
  pair(mine.goals, other.goals, (g) => low(g.name)); inside(mine.goals, other.goals, (g) => g.moves, (m) => [m.date, m.amount].join('|'));
  pair(mine.calendar.events, other.calendar.events, (e) => [low(e.title), e.start, e.end, e.from].join('|'));
  pair(mine.tasks, other.tasks, (t) => [low(t.title), t.date].join('|'));
  pair(mine.plans, other.plans, (p) => [p.kind, low(p.title), p.kind === 'reise' ? p.start : ''].join('|'));
  inside(mine.plans, other.plans, (p) => p.steps, (x) => low(x.text)); inside(mine.plans, other.plans, (p) => p.costs, (x) => [low(x.text), x.amount].join('|'));
  pair(mine.vision, other.vision, (v) => low(v.text) || null);
  pair(mine.money.debts, other.money.debts, (d) => low(d.name)); inside(mine.money.debts, other.money.debts, (d) => d.extra, (x) => [x.date, x.amount].join('|'));
  // Zwei Banken haben beide ein „Tagesgeld“, deshalb zählt der Name mit der Bank davor.
  const bank = new Map([...labelled(mine.money.accounts), ...labelled(other.money.accounts)].map((a) => [a.id, low(a.name)]));
  pair(mine.money.accounts, other.money.accounts, (a) => bank.get(a.id) ?? null);
  pair(mine.money.moves, other.money.moves, (m) => (m.id.includes('@') ? null : [bank.get(m.acc), m.date, m.amount, low(m.what)].join('|')));
  pair(mine.timer.log, other.timer.log, (x) => [x.date, x.min, low(x.what)].join('|'));
  pair(mine.items, other.items, (i) => [i.list, low(i.title), low(i.by)].join('|'));
  return out;
}
/** Ersetzt Kennungen überall, auch in zusammengesetzten wie „id@2027-01“ oder „gehalt:id:id~1“. */
function rename(v: unknown, ids: Map<string, string>): unknown {
  const one = (s: string) => ids.get(s) ?? (/[@:~]/.test(s) ? s.split(/([@:~])/).map((x) => ids.get(x) ?? x).join('') : s);
  if (typeof v === 'string') return one(v);
  if (Array.isArray(v)) return v.map((x) => rename(x, ids));
  return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [one(k), rename(x, ids)])) : v;
}
const blank = (v: unknown) => v == null || v === '' || v === 0 || v === false || (Array.isArray(v) && !v.length);
/** Was dort leer ist, wird von hier ergänzt: ein Haken, ein Cover, eine Notiz. */
const fill = (there: unknown, here: unknown): unknown =>
  there && here && typeof there === 'object' && typeof here === 'object' && !Array.isArray(there) && !Array.isArray(here)
    ? { ...there, ...Object.fromEntries(Object.entries(here).filter(([k, v]) => !blank(v) && blank((there as Flat)[k]))) } : there;

/**
 * Bringt ein weiteres Gerät dazu. Von hier geht nichts verloren, doppelt Eingetragenes gibt es danach nur einmal.
 * Budget, Name und Schalter kommen vom Abgleich, außer dort steht noch nichts.
 */
export function join(mine: Shared, cells: Cells, clock: number, device: string): { cells: Cells; clock: number } {
  const other = build(cells, { timer: emptyTimer(), name: null }), own = flatten(rename(mine, twins(mine, other)) as Shared), out = { ...cells };
  const budget = budgetSet(mine.settings) && !budgetSet(other.settings);
  let t = clock;
  const put = (k: string, v?: unknown) => { t++; out[k] = { t, d: device, c: cells[k]?.c ?? t, ...(v === undefined ? {} : { v }) }; };
  if (budget) for (const k of Object.keys(cells)) if (k.startsWith('s/') && cells[k].v !== undefined) put(k);
  const known = Object.keys(cells).some((k) => k.startsWith('s/') && cells[k].v !== undefined);
  for (const k of Object.keys(own)) {
    if (k.startsWith('s/')) { if (budget || !known) put(k, own[k]); continue; }
    const c = cells[k];
    // Mitgelieferte Vorschläge, die dort jemand entfernt hat, kommen nicht zurück.
    if (!c) { if (!(k.startsWith('tt/') && other.timer.things.length && THINGS.includes(split(k)[1]))) put(k, own[k]); }
    // Ein Kontostand gilt nur zusammen mit seinem Tag, da wird nichts gemischt.
    else if (c.v !== undefined && !k.startsWith('x/') && !k.startsWith('ma/')) { const v = fill(c.v, own[k]); if (text(v) !== text(c.v)) put(k, v); }
  }
  return { cells: out, clock: t };
}

/** Kennungen aller Fotos, die irgendwo benutzt werden. */
export const photoIds = (s: Pick<Shared, 'plans' | 'vision' | 'items'>): string[] =>
  [...new Set([...s.plans.flatMap((p) => [p.img, ...p.pics]), ...s.vision.map((v) => v.img), ...s.items.map((i) => i.img)])].filter((x): x is string => !!x);
