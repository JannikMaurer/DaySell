// Mitteilungen: was wann kommt, die Verschlüsselung und der Dienst, der sie verschickt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { emptyCalendar, newEvent, weekday, type CalData, type CalEvent, type Rule } from '../src/calendar';
import { emptySettings } from '../src/logic';
import { emptyMoney } from '../src/money';
import { newTask, type Task } from '../src/tasks';
import { dues } from '../src/reminders';
import { dayNote, messages, timerMessages, timerNote, whenText } from '../src/messages';
import { address, cleanPush, connect, fromPushCode, plan, planTimer, pushCode, release, remove, sendNow, type PushData, type Sub } from '../src/push';
import { pauseRun, resumeRun, startRun, emptyTimer } from '../src/timer';
import { seal, unurl64, url64 } from '../src/webpush';
import dienst, { Dienst } from '../mitteilungen/dienst';

const E = (d: Partial<CalEvent> & { title: string; start: string }): CalEvent => newEvent({ cat: 'privat', end: d.start, from: null, to: null, rule: null, place: '', note: 'geheim', cost: 0, env: null, ...d } as any);
const cal = (events: CalEvent[], remind: Partial<CalData['remind']> = {}): CalData => ({ ...emptyCalendar(), events, remind: { ...emptyCalendar().remind, ...remind } });
const at = (s: string) => new Date(s).getTime();
const show = (l: ReturnType<typeof messages>) => l.map((m) => `${new Date(m.at - new Date(m.at).getTimezoneOffset() * 60000).toISOString().slice(0, 16)} ${m.title}${m.body ? ` / ${m.body.replace(/\n/g, ' | ')}` : ''}`);
const weekly: Rule = { freq: 'week', every: 1, days: [], nth: false, until: null };
const due = (c: CalData, tasks: Task[], fixed: any[] = [], today = '2027-01-04') => dues({ tasks, settings: { ...emptySettings(), fixed }, money: emptyMoney(), remind: c.remind, today });

test('Termin: am Abend vorher mit Uhrzeit und eine Stunde vorher', () => {
  const l = messages(cal([E({ title: 'Fahrschule', start: '2027-01-06', from: 990, to: 1080, place: 'Am Markt' })]), [], new Date('2027-01-04T10:00'));
  assert.deepEqual(show(l), ['2027-01-05T18:00 Morgen: Fahrschule um 16:30 Uhr / Am Markt', '2027-01-06T15:30 Fahrschule um 16:30 Uhr / In einer Stunde, Am Markt']);
  assert.ok(!JSON.stringify(l).includes('geheim'), 'Notizen bleiben in der App');
});
test('Mehrere Termine am selben Tag: abends eine Mitteilung für alle', () => {
  const l = messages(cal([E({ title: 'Zahnarzt', start: '2027-01-06', from: 540, to: 570 }), E({ title: 'Fahrschule', start: '2027-01-06', from: 990, to: 1080 }), E({ title: 'Geburtstag Oma', start: '2027-01-06' })], { hour: false }), [], new Date('2027-01-04T10:00'));
  assert.equal(l.length, 1); assert.equal(l[0].title, 'Morgen hast du 3 Termine');
  assert.deepEqual(l[0].body.split('\n').sort(), ['16:30 Uhr Fahrschule', '9:00 Uhr Zahnarzt', 'Geburtstag Oma'].map((x) => x.replace('9:00', l[0].body.includes('09:00') ? '09:00' : '9:00')).sort());
});
test('Kurzfristig eingetragen: Es kommt trotzdem noch etwas, aber nichts doppelt', () => {
  const now = new Date('2027-01-05T20:00');
  assert.deepEqual(show(messages(cal([E({ title: 'Ausflug', start: '2027-01-06' })]), [], now)), ['2027-01-06T07:00 Heute: Ausflug']);
  const f = E({ title: 'Friseur', start: '2027-01-06', from: 600, to: 660 });
  assert.deepEqual(show(messages(cal([f]), [], now)), ['2027-01-06T09:00 Friseur um 10:00 Uhr / In einer Stunde']);
  assert.deepEqual(show(messages(cal([f], { hour: false }), [], now)), ['2027-01-06T09:00 Friseur um 10:00 Uhr / In einer Stunde'], 'ohne „1 Stunde vorher“ nur, weil der Abend schon vorbei ist');
  assert.deepEqual(show(messages(cal([f], { hour: false }), [], new Date('2027-01-05T12:00'))), ['2027-01-05T18:00 Morgen: Friseur um 10:00 Uhr']);
  assert.deepEqual(show(messages(cal([f]), [], new Date('2027-01-06T09:30'))), ['2027-01-06T09:50 Friseur um 10:00 Uhr / In 10 Minuten']);
  assert.deepEqual(show(messages(cal([f]), [], new Date('2027-01-06T09:55'))), ['2027-01-06T10:00 Friseur um 10:00 Uhr / Jetzt']);
  assert.deepEqual(messages(cal([f]), [], new Date('2027-01-06T10:01')), []);
  // Beide Wege, einen Termin anzukündigen, tragen dieselbe Kennung wie die Mitteilung davor.
  const a = messages(cal([f]), [], new Date('2027-01-06T08:00'))[0], b = messages(cal([f]), [], new Date('2027-01-06T09:30'))[0];
  assert.deepEqual(a.about, b.about); assert.equal(a.tag, b.tag);
});
test('Serien: jede Woche, ohne Ausgelassenes, Tägliches nicht jeden Abend', () => {
  const l = messages(cal([{ ...E({ title: 'Fahrschule', start: '2027-01-05', from: 1020, to: 1080, rule: { ...weekly, days: [weekday('2027-01-05')], until: '2027-01-26' } }), skip: ['2027-01-12'] }]), [], new Date('2027-01-04T10:00'));
  assert.deepEqual(l.filter((m) => /^Morgen/.test(m.title)).map((m) => new Date(m.at).getDate()), [4, 18, 25]);
  const d = messages(cal([E({ title: 'Tablette', start: '2027-01-01', from: 480, to: 490, rule: { ...weekly, freq: 'day', until: '2027-01-07' } })]), [], new Date('2027-01-04T10:00'));
  assert.deepEqual(show(d), ['2027-01-05T07:00 Tablette um 08:00 Uhr / In einer Stunde', '2027-01-06T07:00 Tablette um 08:00 Uhr / In einer Stunde', '2027-01-07T07:00 Tablette um 08:00 Uhr / In einer Stunde']);
});
test('Ausbildung: Wechsel mit Ende, Seminare eine Woche, Prüfungen auch zwei Wochen vorher', () => {
  const job = (d: any) => E({ cat: 'arbeit', ...d });
  const c = cal([
    job({ title: 'Berufsschule', art: 'schule', start: '2027-01-11', end: '2027-01-22' }),
    job({ title: 'Musterseminar', art: 'seminar', start: '2027-02-10', from: 540, to: 960, place: 'Musterstadt' }), job({ title: 'Musterprüfung', art: 'pruefung', start: '2027-03-10' }),
  ]);
  const l = show(messages(c, [], new Date('2027-01-04T10:00'))), has = (re: RegExp) => assert.ok(l.some((x) => re.test(x)), `${re} fehlt in\n${l.join('\n')}`);
  has(/^2027-01-10T18:00 .*Berufsschule.* \/ Berufsschule bis Freitag, 22\. Januar/); has(/^2027-01-22T07:00 Letzter Berufsschultag/);
  has(/^2027-02-03T18:00 In einer Woche: Musterseminar \/ Mittwoch, 10\. Februar.*, 09:00 Uhr, Musterstadt$/); has(/^2027-02-09T18:00 Morgen: Musterseminar um 09:00 Uhr/);
  has(/^2027-02-24T18:00 In zwei Wochen: Musterprüfung/); has(/^2027-03-03T18:00 In einer Woche: Musterprüfung/); has(/^2027-03-09T18:00 Morgen: Musterprüfung/);
  assert.ok(!l.some((x) => /Morgen: Berufsschule|In zwei Wochen: Musterseminar/.test(x)));
  assert.deepEqual(messages({ ...c, remind: { ...c.remind, work: false } }, [], new Date('2027-01-04T10:00')), [], 'abgeschaltet');
});
test('Aufgaben und Rechnungen: an ihrem Tag, Erledigtes nicht', () => {
  const c = cal([]), t = [newTask({ title: 'Paket', date: '2027-01-05', at: 1020 }), newTask({ title: 'Heft', date: '2027-01-05' }), { ...newTask({ title: 'Müll', date: '2027-01-05' }), done: ['*'] }, newTask({ title: 'Brot', date: '2027-01-07' }), newTask({ title: 'Eier', date: '2027-01-07' }), newTask({ title: 'Irgendwann' })];
  const l = messages(c, due(c, t, [{ id: 'miete', name: 'Miete', amount: '500', day: 6 }]), new Date('2027-01-04T10:00')).filter((m) => m.at < at('2027-01-20T00:00'));
  assert.deepEqual(show(l).filter((x) => !/fällig/.test(x)), ['2027-01-05T09:00 Heute zu erledigen: Heft', '2027-01-05T17:00 To-Do: Paket / Heute um 17:00 Uhr', '2027-01-07T09:00 Heute sind 2 To-Dos dran / Brot | Eier']);
  assert.ok(!JSON.stringify(l).includes('500'), 'Beträge stehen nicht auf dem Sperrbildschirm');
});
test('Vorschau und Grenzen', () => {
  assert.equal(whenText(at('2027-01-04T18:00'), '2027-01-04'), 'Heute, 18:00 Uhr'); assert.equal(whenText(at('2027-01-05T09:00'), '2027-01-04'), 'Morgen, 09:00 Uhr');
  const many = messages(cal([E({ title: 'X', start: '2027-01-04', from: 600, to: 660, rule: { ...weekly, freq: 'day' } }), E({ title: 'Y', start: '2027-01-04', from: 700, to: 760, rule: { ...weekly, freq: 'day' } }), E({ title: 'Z', start: '2027-01-04', from: 800, to: 860, rule: { ...weekly, freq: 'day' } })]), [], new Date('2027-01-04T05:00'));
  assert.equal(many.length, 250); assert.ok(many.every((m, i) => !i || m.at >= many[i - 1].at));
});

/* ---------- Verschlüsselung ---------- */
const EC = { name: 'ECDH', namedCurve: 'P-256' }, U = new TextEncoder();
type Device = Sub & { open: (b: Uint8Array) => Promise<any> };
/** Ein Gerät mit eigenem Schlüssel, das Mitteilungen wieder lesen kann (RFC 8291 von der anderen Seite). */
async function device(id: string, pub = 'x', host = 'https://web.push.apple.com'): Promise<Device> {
  const pair = (await crypto.subtle.generateKey(EC, true, ['deriveBits'])) as CryptoKeyPair, mine = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  const hk = async (k: Uint8Array, salt: Uint8Array, info: Uint8Array, n: number) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info } as any, await crypto.subtle.importKey('raw', k as any, 'HKDF', false, ['deriveBits']), n * 8));
  return {
    id, name: id, pub, endpoint: `${host}/${id}`, p256dh: url64(mine), auth: url64(auth),
    open: async (b) => {
      const salt = b.slice(0, 16), n = b[20], from = b.slice(21, 21 + n), shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', from, EC, false, []) } as any, pair.privateKey, 256));
      const ikm = await hk(shared, auth, new Uint8Array([...U.encode('WebPush: info\0'), ...mine, ...from]), 32), key = await hk(ikm, salt, U.encode('Content-Encoding: aes128gcm\0'), 16), iv = await hk(ikm, salt, U.encode('Content-Encoding: nonce\0'), 12);
      const text = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['decrypt']), b.slice(21 + n)));
      assert.equal(text.at(-1), 2);
      return JSON.parse(new TextDecoder().decode(text.slice(0, -1)));
    },
  };
}
test('Verschlüsselt: nur das Gerät selbst kann lesen', async () => {
  const a = await device('a'), b = await device('b'), box = unurl64(await seal(a.p256dh, a.auth, '{"x":"Grüße 🎀"}'));
  assert.deepEqual(await a.open(box), { x: 'Grüße 🎀' }); await assert.rejects(b.open(box));
  assert.ok(!Buffer.from(box).includes('Gr'));
});
test('Adresse und Code', () => {
  for (const x of ['planer.lena.workers.dev', ' https://planer.lena.workers.dev/ ', 'Meine Adresse ist https://Planer.lena.workers.dev, ok?', 'http://planer.lena.workers.dev/x']) assert.equal(address(x), 'https://planer.lena.workers.dev', x);
  assert.equal(address('hallo'), null); assert.equal(address('http://localhost:8787'), 'http://localhost:8787');
  const d: PushData = { url: 'https://planer.lena.workers.dev', key: 'k'.repeat(43), pub: 'p', subs: [] };
  assert.deepEqual(fromPushCode(`Hier: ${pushCode(d)}`), { url: d.url, key: d.key }); assert.equal(fromPushCode('planer.lena.workers.dev'), null);
  assert.equal(cleanPush({ url: 'x' }), null); assert.deepEqual(cleanPush(d), d); assert.deepEqual(cleanPush({ ...d, subs: [{ id: 1 }, null] }), d);
});

/* ---------- Der Dienst ---------- */
type Got = { to: string; at: number; head: Headers; body: Uint8Array };
/** Der Dienst mit echter Datenbank, gestellter Uhr und nachgebauten Mitteilungsdiensten. */
function service(start: string) {
  const db = new DatabaseSync(':memory:'), got: Got[] = [], s = { now: at(start), alarm: null as number | null, answer: (_: string) => 201 as number, calls: [] as string[] };
  const sql = { exec: (q: string, ...v: any[]) => { const p = db.prepare(q); const rows = /^\s*SELECT/i.test(q) ? (p.all(...v) as any[]) : (p.run(...v), []); return { toArray: () => rows }; } };
  const env: any = {}, make = () => new Dienst({ storage: { sql, setAlarm: async (t) => { s.alarm = t; }, deleteAlarm: async () => { s.alarm = null; } } }, env);
  let obj = make();
  env.DIENST = { idFromName: (n: string) => n, get: () => obj };
  const real = { now: Date.now, fetch: globalThis.fetch };
  Date.now = () => s.now;
  globalThis.fetch = (async (u: string, o: any) => { const st = s.answer(String(u)); if (st === 0) throw new Error('Netz weg'); if (st < 300) got.push({ to: String(u).split('/').pop()!, at: s.now, head: new Headers(o.headers), body: new Uint8Array(o.body) }); return new Response(st < 300 ? null : '{"reason":"x"}', { status: st }); }) as any;
  const f = (async (u: string, o: any) => { s.calls.push(new URL(u).pathname); return dienst.fetch(new Request(u, o), env); }) as typeof fetch;
  return {
    s, got, f, db, restart: () => { obj = make(); },
    /** Lässt die Zeit laufen und weckt den Dienst wie bei Cloudflare. */
    until: async (t: string) => { for (let n = 0; s.alarm != null && s.alarm <= at(t); n++) { assert.ok(n < 500, 'Der Wecker dreht sich im Kreis'); s.now = Math.max(s.now, s.alarm); s.alarm = null; await obj.alarm(); } s.now = at(t); },
    end: () => { Date.now = real.now; globalThis.fetch = real.fetch; db.close(); },
  };
}
const HOME = 'https://beispiel.de/planer/', D = 'https://planer.lena.workers.dev';

test('Dienst: verschickt pünktlich, verschlüsselt und an alle Geräte genau einmal', async () => {
  const x = service('2027-01-04T10:00');
  try {
    let d = await connect(x.f, 'planer.lena.workers.dev', null);
    const phone = await device('handy', d.pub), pad = await device('ipad', d.pub), c = cal([E({ title: 'Fahrschule', start: '2027-01-06', from: 990, to: 1080 }), E({ title: 'Zahnarzt', start: '2027-01-08', from: 540, to: 570 })]);
    d = { ...d, subs: [phone, pad] };
    const go = () => plan(x.f, d, messages(c, [], new Date(x.s.now)), HOME);
    await go(); assert.deepEqual(x.s.calls, ['/start', '/plan', '/add']);
    assert.ok(!JSON.stringify(x.db.prepare('SELECT * FROM msgs').all()).match(/Fahrschule|Zahnarzt|planer\//), 'Beim Dienst liegt kein lesbarer Text');
    x.s.calls = []; await go(); assert.deepEqual(x.s.calls, ['/plan'], 'Gleicher Stand: nichts wird noch einmal geschickt');
    await x.until('2027-01-05T17:59'); assert.equal(x.got.length, 0); x.restart();
    await x.until('2027-01-05T18:01'); assert.deepEqual(x.got.map((g) => g.to).sort(), ['handy', 'ipad']); assert.equal(x.got[0].at, at('2027-01-05T18:00'));
    const m = await phone.open(x.got.find((g) => g.to === 'handy')!.body); assert.deepEqual(m, { web_push: 8030, notification: { title: 'Morgen: Fahrschule um 16:30 Uhr', navigate: HOME, tag: 'abend-2027-01-06', lang: 'de' } });
    // Ausweis: Unterschrift, Empfänger, höchstens 24 Stunden
    const h = x.got[0].head, [, t, k] = h.get('authorization')!.match(/^vapid t=(.+), k=(.+)$/)!, [a, b, sig] = t.split('.'); assert.equal(k, d.pub);
    const pub = await crypto.subtle.importKey('raw', unurl64(d.pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, unurl64(sig), U.encode(`${a}.${b}`)));
    const claim = JSON.parse(Buffer.from(b, 'base64url').toString()); assert.equal(claim.aud, 'https://web.push.apple.com'); assert.equal(claim.sub, D); assert.ok(claim.exp * 1000 - x.s.now <= 86_400_000 && claim.exp * 1000 > x.s.now);
    assert.equal(h.get('content-encoding'), 'aes128gcm'); assert.equal(h.get('urgency'), 'high'); assert.ok(+h.get('ttl')! > 0);
    await go(); await x.until('2027-01-06T20:00'); assert.equal(x.got.length, 4, 'eine Stunde vorher je Gerät noch eine'); await go(); await x.until('2027-01-20T10:00'); assert.equal(x.got.length, 8); assert.equal(x.s.alarm, null);
  } finally { x.end(); }
});
test('Dienst: Verschobenes und Gelöschtes meldet sich nicht mehr, Nachgetragenes nicht doppelt', async () => {
  const x = service('2027-01-04T10:00');
  try {
    let d = await connect(x.f, D, null); const phone = await device('handy', d.pub); d = { ...d, subs: [phone] };
    const go = (l: CalEvent[]) => plan(x.f, d, messages(cal(l), [], new Date(x.s.now)), HOME), titles = async () => (await Promise.all(x.got.map((g) => phone.open(g.body)))).map((m) => m.notification.title);
    const a = E({ title: 'Kino', start: '2027-01-06', from: 1200, to: 1300 }), b = E({ title: 'Sport', start: '2027-01-06', from: 600, to: 660 });
    await go([a, b]); await go([{ ...a, start: '2027-01-07', end: '2027-01-07' }]); await x.until('2027-01-06T17:00'); assert.deepEqual(await titles(), []);
    await x.until('2027-01-06T18:30'); assert.deepEqual(await titles(), ['Morgen: Kino um 20:00 Uhr']);
    // Um 18:30 kommt ein ganztägiger Termin dazu: Er meldet sich am Morgen, das Kino nicht noch einmal.
    await go([{ ...a, start: '2027-01-07', end: '2027-01-07' }, E({ title: 'Ausflug', start: '2027-01-07' })]); await x.until('2027-01-07T12:00'); assert.deepEqual((await titles()).slice(1), ['Heute: Ausflug']);
    await go([{ ...a, start: '2027-01-07', end: '2027-01-07' }]); await x.until('2027-01-07T19:10'); assert.deepEqual((await titles()).slice(2), ['Kino um 20:00 Uhr']);
    await go([{ ...a, start: '2027-01-07', end: '2027-01-07' }]); await x.until('2027-01-08T19:10'); assert.equal(x.got.length, 3, 'nicht noch einmal „In 10 Minuten“');
  } finally { x.end(); }
});
test('Dienst: Störung wird wiederholt, abgemeldete Geräte werden in Ruhe gelassen', async () => {
  const x = service('2027-01-04T10:00');
  try {
    let d = await connect(x.f, D, null); const phone = await device('handy', d.pub), pad = await device('ipad', d.pub); d = { ...d, subs: [phone, pad] };
    const l = messages(cal([E({ title: 'Kino', start: '2027-01-06', from: 1200, to: 1300 }), E({ title: 'Sport', start: '2027-01-09', from: 1200, to: 1300 })]), [], new Date(x.s.now)); await plan(x.f, d, l, HOME);
    let n = 0; x.s.answer = (u) => (u.endsWith('ipad') ? 410 : ++n === 1 ? 0 : n === 2 ? 503 : 201);
    await x.until('2027-01-05T19:00'); assert.deepEqual(x.got.map((g) => g.to), ['handy']); assert.ok(x.got[0].at > at('2027-01-05T18:00') && x.got[0].at < at('2027-01-05T18:10'));
    x.s.calls = []; const r = await plan(x.f, d, messages(cal([E({ title: 'Neu', start: '2027-01-12' })]), [], new Date(x.s.now)), HOME); assert.equal(r.ipad.dead, true); assert.equal(r.handy.dead, false); assert.equal((x.db.prepare("SELECT COUNT(*) AS n FROM msgs WHERE sub = 'ipad'").get() as any).n, 0);
    // Neu angemeldet: andere Adresse, ab da kommt wieder alles.
    x.s.answer = () => 201; const again = await device('ipad', d.pub); again.endpoint += '-neu'; d = { ...d, subs: [phone, again] }; await plan(x.f, d, messages(cal([E({ title: 'Neu', start: '2027-01-12' })]), [], new Date(x.s.now)), HOME);
    x.got.length = 0; await x.until('2027-01-11T18:30'); assert.deepEqual(x.got.map((g) => g.to).sort(), ['handy', 'ipad-neu']); assert.equal((await again.open(x.got.find((g) => g.to === 'ipad-neu')!.body)).notification.title, 'Morgen: Neu');
    // Lange gestört: Was nichts mehr nützt, wird nicht nachgeliefert.
    x.s.answer = () => 503; x.got.length = 0; await plan(x.f, d, messages(cal([E({ title: 'Kurs', start: '2027-01-14', from: 600, to: 660 })], { eve: false }), [], new Date(x.s.now)), HOME); await x.until('2027-01-14T12:00'); x.s.answer = () => 201; await x.until('2027-01-15T12:00'); assert.equal(x.got.length, 0); assert.equal(x.s.alarm, null);
  } finally { x.end(); }
});
test('Dienst: gehört nur einem Planer, nimmt keine fremden Empfänger, Probe und Abmelden', async () => {
  const x = service('2027-01-04T10:00');
  try {
    let d = await connect(x.f, D, null); const bad = async (p: Promise<unknown>, kind: string) => assert.rejects(p, (e: any) => e.kind === kind);
    await bad(connect(x.f, D, null), 'fremd'); assert.equal((await connect(x.f, pushCode(d), null)).key, d.key); assert.equal((await connect(x.f, D, d)).pub, d.pub, 'dasselbe Gerät darf sich neu verbinden');
    await bad(connect(x.f, 'hallo', null), 'adresse'); await bad(connect((async () => { throw new TypeError('x'); }) as any, D, null), 'offline'); await bad(connect((async () => new Response('<html>', { status: 200 })) as any, D, null), 'adresse');
    const phone = await device('handy', d.pub); d = { ...d, subs: [phone] };
    await bad(plan(x.f, { ...d, key: 'z'.repeat(43) }, [], HOME), 'fremd'); await bad(plan(x.f, { ...d, subs: [{ ...phone, endpoint: 'https://boese.example/x' }] }, [], HOME), 'fehler');
    assert.equal((await dienst.fetch(new Request(D + '/plan', { method: 'POST', body: '{}' }), { DIENST: { idFromName: (n) => n, get: () => ({ fetch: (r) => x.f(r.url, { method: 'POST', body: '{}' }) }) } })).status, 403, 'ohne Schlüssel');
    await sendNow(x.f, d, phone, { at: x.s.now, tag: 'probe', title: 'Klappt', body: '', ttl: 600, about: [] }, HOME); await plan(x.f, d, [], HOME); await x.until('2027-01-04T10:01'); assert.equal((await phone.open(x.got[0].body)).notification.title, 'Klappt');
    await plan(x.f, d, messages(cal([E({ title: 'Kino', start: '2027-01-06' })]), [], new Date(x.s.now)), HOME); await remove(x.f, d, 'handy'); assert.equal(x.s.alarm, null); await x.until('2027-01-08T10:01'); assert.equal(x.got.length, 1);
    // Freigegeben: Danach reicht die Adresse, und alles Alte ist weg.
    await release(x.f, d); await bad(plan(x.f, d, [], HOME), 'fremd'); const neu = await connect(x.f, D, null); assert.notEqual(neu.key, d.key); assert.notEqual(neu.pub, d.pub);
    const html = await dienst.fetch(new Request(D + '/'), {} as any); assert.match(await html.text(), /planer\.lena\.workers\.dev/); assert.equal((await dienst.fetch(new Request(D + '/plan', { method: 'OPTIONS' }), {} as any)).headers.get('access-control-allow-origin'), '*');
  } finally { x.end(); }
});
test('Timer: 5 Minuten vorher und am Ende, kurze nur am Ende', () => {
  const now = at('2027-01-04T15:20'), l = (what: string, min: number, t = now) => show(timerMessages(startRun(emptyTimer(), what, min, now).run, t).filter((m) => !!m) as any);
  assert.deepEqual(l('Lesen', 25), ['2027-01-04T15:40 Noch 5 Minuten / Lesen, bis 15:45 Uhr', '2027-01-04T15:45 Die Zeit ist um: Lesen / 25 Minuten geschafft.']);
  assert.deepEqual(l('', 60), ['2027-01-04T16:15 Noch 5 Minuten / Deine Zeit läuft bis 16:20 Uhr', '2027-01-04T16:20 Deine Zeit ist um / 60 Minuten geschafft.']);
  assert.deepEqual(l('Kaffee', 10), ['2027-01-04T15:30 Die Zeit ist um: Kaffee / 10 Minuten geschafft.']);
  assert.deepEqual(l('Lesen', 25, now + 21 * 60_000), ['2027-01-04T15:45 Die Zeit ist um: Lesen / 25 Minuten geschafft.'], 'in den letzten 5 Minuten nur noch das Ende');
  assert.deepEqual(timerMessages(null), [null, null]); assert.deepEqual(timerMessages(pauseRun(startRun(emptyTimer(), 'x', 25, now), now).run, now), [null, null]); assert.deepEqual(l('x', 25, now + 26 * 60_000), []);
  assert.deepEqual(timerNote(startRun(emptyTimer(), 'Lesen', 25, now).run!), { tag: 'timer', title: 'Timer läuft bis 15:45 Uhr', body: 'Lesen' });
});
test('Dienst: Timer meldet sich nur auf seinem Gerät, Pause und Neustart ersetzen den alten Stand', async () => {
  const x = service('2027-01-04T10:00');
  try {
    let d = await connect(x.f, D, null); const phone = await device('handy', d.pub), pad = await device('ipad', d.pub); d = { ...d, subs: [phone, pad] };
    const c = cal([E({ title: 'Kino', start: '2027-01-06' })]), all = () => plan(x.f, d, messages(c, [], new Date(x.s.now)), HOME), set = (t: ReturnType<typeof emptyTimer>) => planTimer(x.f, d, phone, timerMessages(t.run, x.s.now), HOME);
    const got = async () => Promise.all(x.got.splice(0).map(async (g) => `${g.to} ${new Date(g.at).toTimeString().slice(0, 5)} ${(await phone.open(g.body)).notification.title}`));
    await all(); let t = startRun(emptyTimer(), 'Lesen', 25, x.s.now); await set(t);
    assert.ok(!JSON.stringify(x.db.prepare('SELECT * FROM msgs').all()).includes('Lesen'), 'nicht lesbar');
    // Das iPad gleicht seinen Plan ab und kennt den Timer nicht: Er bleibt.
    await x.until('2027-01-04T10:05'); await all(); await x.until('2027-01-04T10:22'); assert.deepEqual(await got(), ['handy 10:20 Noch 5 Minuten']);
    // Pause drei Minuten vor dem Ende, zehn Minuten später weiter.
    t = pauseRun(t, x.s.now); await set(t); await x.until('2027-01-04T10:32'); assert.deepEqual(await got(), []);
    t = resumeRun(t, x.s.now); await set(t); await x.until('2027-01-04T11:00'); assert.deepEqual(await got(), ['handy 10:35 Die Zeit ist um: Lesen']);
    // Neu gestartet, bevor der alte um ist, dann in der letzten halben Minute beendet.
    await set(startRun(emptyTimer(), 'Alt', 25, x.s.now)); await x.until('2027-01-04T11:10'); t = startRun(emptyTimer(), 'Neu', 10, x.s.now); await set(t); await x.until('2027-01-04T11:19'); x.s.now += 40_000; await set(emptyTimer());
    await x.until('2027-01-04T12:00'); assert.deepEqual(await got(), []); await x.until('2027-01-05T18:30'); assert.equal(x.got.length, 2, 'der Plan läuft weiter'); assert.equal(x.s.alarm, null);
  } finally { x.end(); }
});
test('Zettel: Termine mit Uhrzeit, To-Dos und Zahlungen, höchstens sechs Zeilen', () => {
  const e = [E({ title: 'Zahnarzt', start: '2027-01-05', from: 870, to: 900 })];
  assert.deepEqual(dayNote('2027-01-05', e, ['Pflanzen gießen'], ['Miete']), { tag: 'heute', title: 'Noch offen, Dienstag, 5. Januar', body: `${messages(cal([E({ title: 'X', start: '2027-01-05', from: 870, to: 900 }), E({ title: 'Y', start: '2027-01-05', from: 870, to: 900 })], { hour: false }), [], new Date('2027-01-03T10:00'))[0].body.split(' X')[0]} Zahnarzt\nPflanzen gießen\nMiete bezahlen` });
  const viele = dayNote('2027-01-05', [], ['a', 'b', 'c', 'd', 'e', 'f', 'g'], [])!; assert.equal(viele.body.split('\n').length, 6); assert.ok(viele.body.endsWith('und 2 weitere'));
  assert.equal(dayNote('2027-01-05', [], ['a', 'b', 'c', 'd', 'e', 'f'], [])!.body, 'a\nb\nc\nd\ne\nf'); assert.equal(dayNote('2027-01-05', [], [], []), null);
});
