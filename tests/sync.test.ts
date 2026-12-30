import test from 'node:test';
import assert from 'node:assert/strict';
import { build, flatten, join, merge, stamp, text, texts, type Shared } from '../src/sync';
import { fromCode, lockPhoto, lockText, newKey, toCode, tokenIn, unlockPhoto, unlockText } from '../src/syncBox';
import { SyncError, begin, check, createSync, type Host, type Saved } from '../src/syncEngine';
import { emptySettings, uid, type Entry } from '../src/logic';
import { emptyCalendar, newEvent } from '../src/calendar';
import { emptyHabits, newHabit, toggleDay } from '../src/habits';
import { emptyMoney } from '../src/money';
import { emptyTimer } from '../src/timer';
import { emptyDays } from '../src/days';
import { cleanFolders } from '../src/folders';
import { newTask } from '../src/tasks';
import { cleanPlans } from '../src/plans';
import { cleanItems } from '../src/collection';

/* Alle Daten erfunden. */
const empty = (): Shared => ({ settings: emptySettings(), months: {}, habits: emptyHabits(), goals: [], calendar: emptyCalendar(), tasks: [], plans: [], vision: [], money: emptyMoney(), timer: emptyTimer(), items: [], days: emptyDays(), folders: [], name: null });
const spend = (date: string, amount: number, what: string): Entry => ({ id: uid(), amount, what, env: '', date, t: `${date}T10:00:00.000Z` });
const ev = (title: string, start: string) => newEvent({ title, cat: 'privat', start, end: start, from: 600, to: 660, rule: null, place: '', note: '', cost: 0, env: null });
const book = (title: string, x = {}) => cleanItems([{ id: uid(), list: 'buch', title, by: 'Ada Muster', series: '', part: 0, note: '', link: '', price: 0, img: null, state: 0, doneAt: null, stars: 0, t: '2026-12-01T10:00:00.000Z', ...x }])[0];
const trip = (title: string, x = {}) => cleanPlans([{ id: uid(), kind: 'reise', title, note: '', start: '2027-04-10', end: '2027-04-17', money: 50000, area: '', steps: [], days: 0, ticks: [], img: null, cover: '', costs: [], pics: [], done: false, t: '2026-12-01', ...x }])[0];
function full(): Shared {
  const s = empty(), h = newHabit({ name: 'Wasser', icon: '💧', days: [0, 1, 2, 3, 4, 5, 6] }, '2026-12-01');
  s.settings.income[0].amount = '1.200'; s.months = { '2026-12': [spend('2026-12-03', 480, 'Bäcker / Café'), spend('2026-12-04', 990, '100 % Saft')], '2027-01': [spend('2027-01-02', 1500, 'Kino')] };
  s.habits = toggleDay(toggleDay({ habits: [h], log: {} }, h.id, '2026-12-27'), h.id, '2026-12-28');
  s.goals = [{ id: uid(), name: 'Urlaub', icon: '🌴', target: 90000, moves: [{ id: uid(), amount: 5000, date: '2026-12-01', t: '2026-12-01T10:00:00.000Z' }] }];
  s.calendar = { ...s.calendar, events: [ev('Zahnarzt', '2026-12-29'), ev('Friseur', '2026-12-30')], focus: { '2026-12': 'Ruhe' }, land: 'HE', handed: { 'task:x': 'a|b' } };
  s.tasks = [newTask({ title: 'Müll', date: '2026-12-28', rule: { freq: 'day', every: 1, days: [], nth: false, until: null } } as never), newTask({ title: 'Anrufen' } as never)];
  s.tasks[0].done = ['2026-12-28', '2026-12-29'];
  s.plans = [trip('Lissabon', { steps: [{ id: uid(), text: 'Flug', done: true }], costs: [{ id: uid(), text: 'Hotel', amount: 18000, cat: 'Unterkunft' }], pics: ['foto1'], img: 'foto2' }), ...cleanPlans([{ ...trip('30 Tage'), kind: 'challenge', days: 30, ticks: [1, 2, 7] }])];
  s.vision = [{ id: uid(), text: 'Meer sehen', img: null, t: '2026-12-01' }];
  const rent = `${s.settings.fixed[0].id}@2026-12`;
  s.settings.fixed[0].acc = 'k1'; s.months['2027-01'][0].acc = 'k2';
  s.money = {
    paid: [rent], debts: [{ id: uid(), name: 'Laptop', start: 60000, since: '2026-10-01', rate: 0, monthly: 5000, day: 5, extra: [{ id: uid(), amount: 1000, date: '2026-11-01' }], acc: 'k1' }],
    accounts: [{ id: 'k1', name: 'Girokonto', color: 'arbeit', start: 125000, since: '2026-11-30', at: '2026-11-30T10:00:00.000Z' }, { id: 'k2', name: 'Bar / Dose', color: 'gesund', start: -500, since: '2026-12-01', at: '2026-12-01T10:00:00.000Z' }],
    moves: [{ id: rent, acc: 'k1', amount: -64000, what: 'Miete', date: '2026-12-01', t: '2026-12-02T08:00:00.000Z' }, { id: uid(), acc: 'k1', amount: 185000, what: 'Gehalt', date: '2026-12-15', t: '2026-12-15T08:00:00.000Z' }, { id: uid(), acc: 'k1', amount: -5000, what: '', date: '2026-12-16', t: '2026-12-16T08:00:00.000Z', to: 'k2' }],
  };
  s.timer = { goal: 90, things: ['Lesen', 'Malen / Zeichnen'], log: [{ id: uid(), what: 'Lesen', min: 25, date: '2026-12-28', t: '2026-12-28T10:00:00.000Z' }], run: { what: 'Lesen', len: 600, left: 600, end: null } };
  s.items = [book('Momo', { state: 2, doneAt: '2026-12-05' }), book('Krabat')];
  s.days = { days: { '2026-12-28': { top: [{ text: 'Aufräumen', done: true }, { text: '', done: false }, { text: '', done: false }], mood: 'ruhig' } }, weeks: { '2026-12-28': [{ text: 'Ausschlafen', done: false }, { text: '', done: false }, { text: '', done: false }] } };
  s.folders = cleanFolders(['buch', 'liste']);
  s.name = 'Lena';
  return s;
}
const view = (s: Shared) => text(texts(flatten(s)));

test('Zerlegen und Zusammensetzen lässt nichts weg und behält die Reihenfolge', () => {
  const s = full(), r = stamp({}, {}, flatten(s), 1000, 'a'), back = build(r.cells, { timer: s.timer, name: null });
  assert.deepEqual(JSON.parse(text(back)), JSON.parse(text(s)));
  assert.equal(back.timer.run?.what, 'Lesen', 'der laufende Timer bleibt beim Gerät');
});

test('Beide Geräte ändern Verschiedenes: Alles kommt an, egal in welcher Reihenfolge', () => {
  const s = full(), start = stamp({}, {}, flatten(s), 1000, 'a').cells, base = texts(flatten(s));
  const a = structuredClone(s), b = structuredClone(s);
  a.tasks[0].done.push('2026-12-30'); a.items[1].state = 1; a.calendar.events = a.calendar.events.slice(1); // Zahnarzt gelöscht
  b.tasks[0].done.push('2026-12-31'); b.tasks[0].title = 'Müll rausbringen'; b.items.push(book('Tintenherz')); b.plans[0].costs.push({ id: uid(), text: 'Bahn', amount: 900, cat: 'Anreise' });
  const x = stamp(start, base, flatten(a), 2000, 'a').cells, y = stamp(start, base, flatten(b), 2000, 'b').cells;
  const one = build(merge(x, y).cells, s), two = build(merge(y, x).cells, s);
  assert.equal(text(one), text(two));
  assert.deepEqual(one.tasks[0].done, ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31']);
  assert.equal(one.tasks[0].title, 'Müll rausbringen');
  assert.deepEqual(one.items.map((i) => [i.title, i.state]), [['Momo', 2], ['Krabat', 1], ['Tintenherz', 0]]);
  assert.deepEqual(one.calendar.events.map((e) => e.title), ['Friseur']);
  assert.equal(one.plans[0].costs.length, 2);
});

test('Dieselbe Stelle auf beiden Geräten: Die spätere Änderung gilt', () => {
  const s = full(), start = stamp({}, {}, flatten(s), 1000, 'a').cells, base = texts(flatten(s));
  const a = structuredClone(s), b = structuredClone(s);
  a.tasks[1].title = 'Früher'; b.tasks[1].title = 'Später';
  const m = merge(stamp(start, base, flatten(a), 5000, 'a').cells, stamp(start, base, flatten(b), 9000, 'b').cells).cells;
  assert.equal(build(m, s).tasks[1].title, 'Später');
  // Gelöscht und danach auf dem anderen Gerät geändert: Es bleibt da.
  const c = structuredClone(s); c.tasks = c.tasks.slice(0, 1);
  assert.equal(build(merge(stamp(start, base, flatten(c), 5000, 'a').cells, stamp(start, base, flatten(b), 9000, 'b').cells).cells, s).tasks.length, 2);
  assert.equal(build(merge(stamp(start, base, flatten(c), 9900, 'a').cells, stamp(start, base, flatten(b), 9000, 'b').cells).cells, s).tasks.length, 1);
});

test('Ein Gerät kommt dazu: nichts doppelt, nichts weg, Budget vom Abgleich', () => {
  const phone = full(), pad = empty(), cells = stamp({}, {}, flatten(phone), 1000, 'a').cells;
  const same = newHabit({ name: 'wasser ', icon: '💧', days: [1] }, '2026-12-01');
  pad.habits = toggleDay({ habits: [same], log: {} }, same.id, '2026-12-20');
  pad.items = [book('Momo', { stars: 5, img: 'cover1' }), book('Krabat', { state: 2, doneAt: '2026-12-20' }), book('Ronja')];
  pad.calendar = { ...emptyCalendar(), events: [ev('zahnarzt', '2026-12-29'), ev('Nur hier', '2027-01-05')] };
  pad.months = { '2026-12': [{ ...phone.months['2026-12'][0], id: uid() }, spend('2026-12-09', 700, 'Eis')] };
  pad.settings.income[0].amount = '999'; pad.name = 'Anna';
  const r = build(join(pad, cells, 2000, 'b').cells, pad);
  assert.equal(r.habits.habits.length, 1); assert.deepEqual(r.habits.log[r.habits.habits[0].id], ['2026-12-20', '2026-12-27', '2026-12-28']);
  assert.deepEqual(r.items.map((i) => [i.title, i.state, i.stars, i.img]), [['Momo', 2, 5, 'cover1'], ['Krabat', 2, 0, null], ['Ronja', 0, 0, null]]);
  assert.deepEqual(r.calendar.events.map((e) => e.title), ['Zahnarzt', 'Friseur', 'Nur hier']);
  assert.deepEqual(r.months['2026-12'].map((e) => e.what), ['Bäcker / Café', '100 % Saft', 'Eis']);
  assert.equal(r.settings.income.length, 1); assert.equal(r.settings.income[0].amount, '1.200'); assert.equal(r.settings.env.length, 4); assert.equal(r.name, 'Lena');
});

test('Steht im Abgleich noch kein Budget, kommt es vom neuen Gerät', () => {
  const pad = empty(); pad.settings.income[0].amount = '999'; pad.settings.env[1].amount = '50';
  const r = build(join(pad, stamp({}, {}, flatten(empty()), 1000, 'a').cells, 2000, 'b').cells, pad);
  assert.deepEqual(r.settings.income.map((x) => x.amount), ['999']); assert.equal(r.settings.env.length, 4); assert.equal(r.settings.fixed.length, 1);
});

test('Verschlüsselt: nur mit dem richtigen Schlüssel und Namen lesbar, Code übersteht eine Nachricht', async () => {
  const key = newKey(), s = 'Zahnarzt 💧 '.repeat(500), box = await lockText(key, 'geraet-a.txt', s);
  assert.ok(box.length < 1000 && !box.includes('Zahnarzt')); assert.equal(await unlockText(key, 'geraet-a.txt', box + '\n'), s);
  await assert.rejects(unlockText(newKey(), 'geraet-a.txt', box)); await assert.rejects(unlockText(key, 'geraet-b.txt', box));
  const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='; assert.equal(await unlockPhoto(key, 'f', await lockPhoto(key, 'f', photo)), photo);
  const link = { token: 'github_pat_11ABCDEFG0123456789_abcdefghijklmnopqrstuvwxyz', key, gist: '0123456789abcdef0123456789abcdef' }, code = toCode(link);
  assert.deepEqual(fromCode(`Mein Code: ${code} bis gleich`), link); assert.deepEqual(fromCode(code.slice(0, 60) + '\n' + code.slice(60)), link); assert.equal(fromCode('hallo'), null);
  assert.equal(tokenIn(` ${link.token}\n`), link.token); assert.equal(tokenIn('hallo'), null);
});

/* ---------- Mehrere Geräte an einem nachgebauten GitHub ---------- */
function hub() {
  const all = new Map<string, any>(), log: string[] = [];
  let n = 0;
  const x = { all, log, down: false, bad: 0, writes: 0, fetch: (async (url: string, o: any = {}) => {
    await new Promise((r) => setTimeout(r, Math.random() * 3));
    if (x.down) throw new TypeError('Failed to fetch');
    const u = new URL(url), m = o.method ?? 'GET', out = (b: unknown, status = 200, h = {}) => new Response(status === 304 ? null : typeof b === 'string' ? b : JSON.stringify(b), { status, headers: h });
    log.push(`${m} ${u.pathname}`);
    if (u.host === 'gist.githubusercontent.com') { assert.ok(!o.headers?.Authorization, 'Zugang geht nur an api.github.com'); const [, id, name] = u.pathname.split('/'); return out(all.get(id)?.files[decodeURIComponent(name)]?.content ?? '', all.has(id) ? 200 : 404); }
    if (o.headers.Authorization !== 'Bearer github_pat_richtig0123456789012345') return out({}, 401);
    if (x.bad) return out({ message: 'secondary rate limit' }, x.bad, { 'retry-after': '7' });
    const show = (g: any, list = false) => ({ ...g, files: Object.fromEntries(Object.entries<any>(g.files).map(([k, f]) => { const big = f.content.length > 1_000_000; return [k, { filename: k, raw_url: `https://gist.githubusercontent.com/${g.id}/${encodeURIComponent(k)}/${g.v}`, size: f.content.length, ...(list ? {} : { truncated: big, content: big ? f.content.slice(0, 1_000_000) : f.content }) }]; })) });
    const body = o.body && JSON.parse(o.body), id = u.pathname.split('/')[2];
    if (m === 'POST') { const g = { id: (++n).toString(16).padStart(32, 'a'), v: 1, description: body.description, public: body.public, files: body.files }; all.set(g.id, g); x.writes++; return out(show(g), 201); }
    if (!id) return out([...all.values()].map((g) => show(g, true)));
    const g = all.get(id); if (!g) return out({}, 404);
    if (m === 'PATCH') { for (const [k, f] of Object.entries<any>(body.files)) if (f) g.files[k] = f; else delete g.files[k]; g.v++; x.writes++; return out(show(g)); }
    const tag = `"${id}-${g.v}"`; return o.headers['If-None-Match'] === tag ? out(null, 304) : out(show(g), 200, { etag: tag });
  }) as unknown as typeof fetch };
  return x;
}
function device(h: ReturnType<typeof hub>, data = empty()) {
  const d = { data, photos: {} as Record<string, string>, saved: null as Saved | null, skew: 0, full: false, host: null as unknown as Host };
  d.host = {
    fetch: h.fetch, now: () => Date.now() + d.skew, load: async () => structuredClone(d.saved), save: async (s) => { d.saved = structuredClone(s); },
    read: () => d.data, write: async (s) => { if (d.full) return false; d.data = s; return true; }, settle: async () => !d.full, photo: (id) => d.photos[id], keepPhotos: async (p) => { Object.assign(d.photos, p); return true; },
  };
  return d;
}
const TOKEN = 'github_pat_richtig0123456789012345';
const JPG = (n: number) => `data:image/jpeg;base64,${Buffer.from(`/bild${n}`.repeat(50)).toString('base64')}`;

test('Handy und iPad gleichen sich ab, mit Fotos', async () => {
  const h = hub(), a = device(h, full()), b = device(h);
  a.photos = { foto1: JPG(1), foto2: JPG(2) };
  const link = (await begin(a.host, TOKEN, false))!;
  assert.equal(await begin(b.host, TOKEN, false), null, 'es gibt schon einen Abgleich');
  await check(b.host, link);
  const sa = createSync(link, 'aaa', 'iPhone', a.host), sb = createSync(link, 'bbb', 'iPad', b.host);
  await sa({ changed: true });
  const devices = await sb({ changed: true });
  assert.equal(view(b.data), view(a.data)); assert.deepEqual(b.photos, a.photos); assert.deepEqual(devices.map((x) => x.name), ['iPhone']);
  assert.ok(![...h.all.values()].some((g) => g.public || /Zahnarzt|Lissabon|Lena|iPhone/.test(JSON.stringify(g))), 'nichts lesbar');
  // Ohne Änderung wird nichts geschrieben.
  const w = h.writes; await sa({ changed: true }); await sb({ changed: false }); await sa({ changed: false }); assert.equal(h.writes, w);
  // iPad hakt ab, Handy legt an, beides kommt an.
  b.data = { ...b.data, items: b.data.items.map((i) => ({ ...i, state: 2 as const })) }; a.data = { ...a.data, tasks: [...a.data.tasks, newTask({ title: 'Neu' } as never)] };
  await sb({ changed: true }); await sa({ changed: true }); await sb({ changed: false });
  assert.equal(view(a.data), view(b.data)); assert.ok(a.data.items.every((i) => i.state === 2) && b.data.tasks.length === 3);
  await assert.rejects(check(b.host, { ...link, key: newKey() }), (e: SyncError) => e.kind === 'code');
});

test('Zufällige Änderungen auf drei Geräten, zeitweise offline, mit falschen Uhren und Neustarts: Am Ende sind alle gleich', async () => {
  for (let round = 0; round < 12; round++) {
    const h = hub(), ds = [device(h, full()), device(h), device(h, round % 2 ? full() : empty())];
    ds[1].skew = -3_600_000; ds[2].skew = 90_000;
    const link = (await begin(ds[0].host, TOKEN, false))!, make = (i: number) => createSync(link, `g${i}`, `Gerät ${i}`, ds[i].host), syncs = ds.map((_, i) => make(i));
    for (const s of syncs) await s({ changed: true });
    const alive = new Set<string>(), gone = new Set<string>();
    for (let step = 0; step < 40; step++) {
      const i = Math.floor(Math.random() * 3), d = ds[i], r = Math.random();
      if (r < 0.35) { const t = newTask({ title: `A${step}` } as never); d.data = { ...d.data, tasks: [...d.data.tasks, t] }; alive.add(t.id); }
      else if (r < 0.5 && d.data.tasks.length) { const t = d.data.tasks[Math.floor(Math.random() * d.data.tasks.length)]; d.data = { ...d.data, tasks: d.data.tasks.filter((x) => x !== t) }; gone.add(t.id); }
      else if (r < 0.65) d.data = { ...d.data, days: { ...d.data.days, days: { ...d.data.days.days, '2026-12-28': { top: d.data.days.days['2026-12-28']?.top ?? [], mood: `m${step}` } } } };
      else if (r < 0.75) { const e = spend('2027-02-03', step + 1, `E${step}`); d.data = { ...d.data, months: { ...d.data.months, '2027-02': [...(d.data.months['2027-02'] ?? []), e] } }; }
      else if (r < 0.85) { h.down = true; await syncs[i]({ changed: true }).catch((e) => assert.equal(e.kind, 'offline')); h.down = false; }
      else if (r < 0.92) syncs[i] = make(i); // App neu gestartet
      else await Promise.all(syncs.map((s) => s({ changed: true })));
      if (Math.random() < 0.3) await syncs[i]({ changed: true });
    }
    for (let n = 0; n < 3; n++) for (const s of syncs) await s({ changed: true });
    assert.equal(view(ds[0].data), view(ds[1].data)); assert.equal(view(ds[1].data), view(ds[2].data)); assert.equal(text(ds[0].data.tasks), text(ds[1].data.tasks), 'auch die Reihenfolge');
    const ids = new Set(ds[0].data.tasks.map((t) => t.id));
    for (const id of alive) assert.equal(ids.has(id), !gone.has(id), 'jede neue Aufgabe ist da, jede gelöschte weg');
  }
});

test('Beschädigter Speicher löscht nichts auf den anderen Geräten', async () => {
  const h = hub(), a = device(h, full()), b = device(h);
  a.data.items = Array.from({ length: 60 }, (_, i) => book(`Buch ${i}`));
  const link = (await begin(a.host, TOKEN, false))!; await createSync(link, 'a', 'iPhone', a.host)({ changed: true }); await createSync(link, 'b', 'iPad', b.host)({ changed: true });
  a.data = empty(); // alles weg, der Vermerk des Abgleichs ist noch da
  await createSync(link, 'a', 'iPhone', a.host)({ changed: true }); await createSync(link, 'b', 'iPad', b.host)({ changed: true });
  assert.equal(a.data.items.length, 60); assert.equal(b.data.items.length, 60); assert.equal(b.data.calendar.events.length, 2);
});

test('Lässt sich nur ein Teil nicht lesen, gilt er nicht als gelöscht', async () => {
  const was = full(), run = async (hurt: boolean) => {
    const h = hub(), a = device(h, was), b = device(h), link = (await begin(a.host, TOKEN, false))!, sb = createSync(link, 'bbb', 'iPad', b.host);
    a.data = { ...a.data, timer: { ...a.data.timer, goal: 45 } };
    await createSync(link, 'aaa', 'iPhone', a.host)({ changed: true }); await sb({ changed: true });
    // Neustart: Listen, Timer und Budget sind unlesbar. Die Aufgaben sind in Ordnung, dort ist inzwischen eine dazugekommen und eine weg.
    const [gone, ...rest] = a.data.tasks; let healed = 0;
    a.data = { ...a.data, items: [], timer: emptyTimer(), settings: { income: [], fixed: [], env: [] }, tasks: [...rest, newTask({ title: 'Neu' } as never)] };
    a.host.hurt = () => hurt; a.host.healed = () => { healed++; };
    await createSync(link, 'aaa', 'iPhone', a.host)({ changed: true }); await sb({ changed: false });
    assert.equal(view(a.data), view(b.data)); assert.equal(healed, 1); assert.ok(gone && b.data.tasks.some((t) => t.title === 'Neu'));
    return b.data;
  };
  const r = await run(true);
  assert.equal(r.items.length, was.items.length); assert.equal(r.timer.goal, 45); assert.deepEqual(r.settings, was.settings);
  assert.equal((await run(false)).items.length, 0, 'ohne den Vermerk ist es ein normales Löschen');
});

test('Störungen: falscher Zugang, zu viele Anfragen, voller Speicher, gelöschter Abgleich, neuere Version', async () => {
  const h = hub(), a = device(h, full()), kind = async (p: Promise<unknown>) => p.then(() => 'ok', (e: SyncError) => e.kind);
  assert.equal(await kind(begin(a.host, 'github_pat_falsch', false)), 'key');
  const link = (await begin(a.host, TOKEN, false))!, s = createSync(link, 'a', 'iPhone', a.host); await s({ changed: true });
  h.bad = 403; await assert.rejects(s({ changed: true }), (e: SyncError) => e.kind === 'busy' && e.wait >= 60_000); h.bad = 0;
  const b = device(h); b.full = true; assert.equal(await kind(createSync(link, 'b', 'iPad', b.host)({ changed: true })), 'full'); assert.equal(b.saved, null, 'kein Vermerk, wenn nichts gespeichert wurde');
  b.full = false; await createSync(link, 'b', 'iPad', b.host)({ changed: true }); assert.equal(view(b.data), view(a.data));
  h.all.get(link.gist).files['geraet-c.txt'] = { content: await lockText(link.key, 'geraet-c.txt', JSON.stringify({ v: 99, name: 'x', at: 1, cells: {} })) }; h.all.get(link.gist).v++;
  assert.equal(await kind(s({ changed: false })), 'newer');
  h.all.delete(link.gist); assert.equal(await kind(s({ changed: false })), 'gone');
});

test('Fotos: viele auf einmal, spät hochgeladene kommen nach, unbenutzte verschwinden', async () => {
  const h = hub(), a = device(h), b = device(h);
  a.data.items = Array.from({ length: 74 }, (_, i) => book(`Buch ${i}`, { img: `cov${i}` })); a.data.items.forEach((x, i) => { a.photos[x.img!] = JPG(i); });
  const link = (await begin(a.host, TOKEN, false))!; await createSync(link, 'a', 'iPhone', a.host)({ changed: true }); assert.ok(h.writes < 10, `wenige Anfragen: ${h.writes}`);
  const sb = createSync(link, 'b', 'iPad', b.host); await sb({ changed: true }); assert.equal(Object.keys(b.photos).length, 74); assert.equal(b.photos.cov7, a.photos.cov7);
  a.data = { ...a.data, items: a.data.items.slice(1) }; await createSync(link, 'a', 'iPhone', a.host)({ changed: true });
  const names = [...h.all.values()].flatMap((g) => Object.keys(g.files)); assert.ok(!names.includes('foto-cov0.txt') && names.includes('foto-cov1.txt'));
  await sb({ changed: false }); assert.equal(b.data.items.length, 73);
});

test('Dienst für Mitteilungen: geht mit auf alle Geräte, jedes trägt sich selbst ein', () => {
  const sub = (id: string) => ({ id, endpoint: `https://web.push.apple.com/${id}`, p256dh: 'p', auth: 'a', pub: 'pub', name: id }), d = { url: 'https://planer.lena.workers.dev', key: 'k'.repeat(43), pub: 'pub' };
  const a: Shared = { ...empty(), push: { ...d, subs: [sub('handy')] } }, first = stamp({}, {}, flatten(a), 1, 'A').cells, prev = { timer: emptyTimer(), name: null };
  assert.deepEqual(build(first, prev).push, a.push); assert.equal('push' in build(stamp({}, {}, flatten(empty()), 1, 'A').cells, prev), false);
  // Beide tragen gleichzeitig ein Gerät ein: Beide bleiben.
  const base = texts(flatten(a)), onA = stamp(first, base, flatten({ ...a, push: { ...d, subs: [sub('handy'), sub('laptop')] } }), 5, 'A').cells, onB = stamp(first, base, flatten({ ...a, push: { ...d, subs: [sub('handy'), sub('ipad')] } }), 5, 'B').cells;
  const both = build(merge(onA, onB).cells, prev).push!; assert.deepEqual(both.subs.map((x) => x.id).sort(), ['handy', 'ipad', 'laptop']);
  // Getrennt: überall weg.
  assert.equal(build(merge(onB, stamp(first, base, flatten(empty()), 9, 'A').cells).cells, prev).push, undefined);
});
test('Ein Gerät mit älterem Stand kennt den Timer-Schalter nicht: Er bleibt an, die anderen gelten', () => {
  const v = { tasks: false, bills: true, eve: true, hour: false, work: true };
  assert.deepEqual(build({ 'x/remind': { t: 1, d: 'a', c: 1, v } }, { timer: emptyTimer(), name: null }).calendar.remind, { ...v, timer: true });
  assert.equal(build({ 'x/remind': { t: 1, d: 'a', c: 1, v: { ...v, timer: false } } }, { timer: emptyTimer(), name: null }).calendar.remind.timer, false);
});
