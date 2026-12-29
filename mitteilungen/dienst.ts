// Verschickt die Mitteilungen des Planers zur richtigen Zeit. Läuft als kostenloser Worker im eigenen Cloudflare-Konto.
// Hier liegen nur Uhrzeiten und verschlüsselte Texte: Lesen kann sie nur das Gerät, das sie bekommt.
// Ein einziges Durable Object merkt sich alles und stellt sich selbst den Wecker auf die nächste Mitteilung.

type Row = Record<string, any>;
type Storage = { sql: { exec: (q: string, ...v: unknown[]) => { toArray: () => Row[] } }; setAlarm: (t: number) => Promise<void>; deleteAlarm: () => Promise<void> };
type Env = { DIENST: { idFromName: (n: string) => unknown; get: (id: unknown) => { fetch: (r: Request) => Promise<Response> } }; /** Nur zum Testen: weiterer erlaubter Empfänger. */ PROBE_HOST?: string };

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' };
const json = (v: object, status = 200) => Response.json({ planer: 1, ...v }, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } });
const url64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const U = new TextEncoder(), EC = { name: 'ECDSA', namedCurve: 'P-256' };
/** Nur an die Mitteilungsdienste der Browser. */
const HOSTS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const AT_ONCE = 36, MINUTE = 60_000, DAY = 86_400_000;

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (req.method === 'POST') return env.DIENST.get(env.DIENST.idFromName('planer')).fetch(req);
    return new URL(req.url).pathname === '/' ? page(new URL(req.url).origin) : json({ error: 'nicht gefunden' }, 404);
  },
};

export class Dienst {
  private sql: Storage['sql'];
  constructor(private state: { storage: Storage; blockConcurrencyWhile?: (f: () => Promise<void>) => void }, private env: Env) {
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS conf (k TEXT PRIMARY KEY, v TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS subs (id TEXT PRIMARY KEY, endpoint TEXT, dead INTEGER DEFAULT 0, ok INTEGER DEFAULT 0, fail TEXT DEFAULT \'\')');
    this.sql.exec('CREATE TABLE IF NOT EXISTS msgs (id TEXT PRIMARY KEY, sub TEXT, at INTEGER, due INTEGER, ttl INTEGER, g TEXT, b TEXT, once INTEGER DEFAULT 0, tries INTEGER DEFAULT 0)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS msgs_due ON msgs (due)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS sent (sub TEXT, g TEXT, at INTEGER, PRIMARY KEY (sub, g))');
  }
  private all(q: string, ...v: unknown[]) { return this.sql.exec(q, ...v).toArray(); }
  private get(k: string): string | null { return this.all('SELECT v FROM conf WHERE k = ?', k)[0]?.v ?? null; }
  private set(k: string, v: string) { this.sql.exec('INSERT OR REPLACE INTO conf (k, v) VALUES (?, ?)', k, v); }

  async fetch(req: Request): Promise<Response> {
    const key = req.headers.get('Authorization')?.match(/^Bearer ([\w-]{43})$/)?.[1], path = new URL(req.url).pathname;
    if (!key) return json({ error: 'ohne Schlüssel' }, 403);
    const mark = url64(await crypto.subtle.digest('SHA-256', U.encode(key))), owner = this.get('owner');
    // Wer sich zuerst meldet, dem gehört der Dienst.
    if (owner ? owner !== mark : path !== '/start') return json({ error: 'gehört zu einem anderen Planer' }, 403);
    let v: any;
    try { v = await req.json(); } catch { return json({ error: 'unlesbar' }, 400); }
    try {
      if (path === '/start') return json({ pub: await this.start(mark, new URL(req.url).origin) });
      if (path === '/plan') return json(await this.plan(v));
      if (path === '/add') return json(await this.add(v));
      if (path === '/remove') return json(await this.remove(String(v.id)));
      if (path === '/end') return json(await this.end());
    } catch (e) { return json({ error: e instanceof Error ? e.message : 'Fehler' }, 400); }
    return json({ error: 'nicht gefunden' }, 404);
  }

  private async start(mark: string, origin: string): Promise<string> {
    if (!this.get('pub')) {
      const pair = (await crypto.subtle.generateKey(EC, true, ['sign', 'verify'])) as CryptoKeyPair;
      const secret = JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey)), pub = url64((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer);
      // Zwei erste Anfragen gleichzeitig: Es bleibt bei der ersten.
      if (!this.get('pub')) { this.set('secret', secret); this.set('pub', pub); }
    }
    const owner = this.get('owner');
    if (owner && owner !== mark) throw new Error('gehört zu einem anderen Planer');
    this.set('owner', mark); this.set('origin', origin);
    return this.get('pub')!;
  }

  private keepSubs(list: any) {
    if (!Array.isArray(list) || list.length > 20) throw new Error('Geräte');
    for (const s of list) {
      const u = new URL(String(s.endpoint));
      if (!(u.protocol === 'https:' && HOSTS.test(u.hostname)) && u.host !== this.env.PROBE_HOST) throw new Error('Empfänger nicht erlaubt');
      const old = this.all('SELECT endpoint FROM subs WHERE id = ?', s.id)[0];
      if (old?.endpoint === s.endpoint) continue;
      this.sql.exec('INSERT OR REPLACE INTO subs (id, endpoint) VALUES (?, ?)', String(s.id), s.endpoint);
      if (old) this.sql.exec('DELETE FROM msgs WHERE sub = ?', s.id);
    }
  }
  /** Der ganze Plan für diese Geräte, nur als Kennungen. Was nicht mehr darin steht, fällt weg. Zurück kommt, was noch fehlt. */
  private async plan(v: any) {
    this.keepSubs(v.subs);
    if (!Array.isArray(v.msgs) || v.msgs.length > 6000) throw new Error('Plan');
    const want = new Set<string>(v.msgs.map((m: any) => m[0])), have = new Set<string>(), soon = Date.now() + MINUTE;
    const subs = this.all('SELECT * FROM subs'), mine = new Set<string>(v.subs.map((s: any) => s.id)), dead = new Set(subs.filter((s) => s.dead).map((s) => s.id));
    for (const m of this.all('SELECT id, sub, at, once FROM msgs')) {
      if (!mine.has(m.sub)) continue;
      // Was gerade verschickt wird, bleibt: Die App rechnet damit schon nicht mehr.
      if (!want.has(m.id) && !m.once && m.at > soon) this.sql.exec('DELETE FROM msgs WHERE id = ?', m.id); else have.add(m.id);
    }
    const sent = new Set(this.all('SELECT sub, g FROM sent').map((x) => `${x.sub} ${x.g}`));
    const need = v.msgs.filter(([id, s, g]: [string, string, string[]]) => !have.has(id) && mine.has(s) && !dead.has(s) && !(g.length && g.every((x) => sent.has(`${s} ${x}`)))).map((m: any) => m[0]);
    await this.wake();
    return { need, subs: Object.fromEntries(subs.map((s) => [s.id, { dead: !!s.dead, ok: s.ok, fail: s.fail }])) };
  }
  private async add(v: any) {
    if (v.subs) this.keepSubs(v.subs);
    if (!Array.isArray(v.msgs) || v.msgs.length > 200) throw new Error('Mitteilungen');
    const known = new Set(this.all('SELECT id FROM subs').map((s) => s.id));
    for (const m of v.msgs) {
      if (!known.has(m.s) || !Number.isFinite(m.at) || typeof m.b !== 'string' || m.b.length > 5400) throw new Error('Mitteilung');
      this.sql.exec('INSERT OR REPLACE INTO msgs (id, sub, at, due, ttl, g, b, once) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', String(m.id), m.s, m.at, m.at, Math.max(60, Math.min(Number(m.ttl) || 3600, 2 * 86_400)), JSON.stringify(m.g ?? []), m.b, m.once ? 1 : 0);
    }
    await this.wake();
    return {};
  }
  private async remove(id: string) {
    this.sql.exec('DELETE FROM subs WHERE id = ?', id); this.sql.exec('DELETE FROM msgs WHERE sub = ?', id); this.sql.exec('DELETE FROM sent WHERE sub = ?', id);
    await this.wake();
    return {};
  }
  /** Alles vergessen. Danach kann sich wieder ein Planer verbinden. */
  private async end() {
    for (const t of ['conf', 'subs', 'msgs', 'sent']) this.sql.exec(`DELETE FROM ${t}`);
    await this.wake();
    return {};
  }
  private async wake() {
    const next = this.all('SELECT MIN(due) AS t FROM msgs')[0]?.t;
    if (next == null) await this.state.storage.deleteAlarm(); else await this.state.storage.setAlarm(Math.max(next, Date.now()));
  }

  async alarm(): Promise<void> {
    const now = Date.now();
    const list = this.all('SELECT msgs.*, subs.endpoint, subs.dead FROM msgs LEFT JOIN subs ON subs.id = msgs.sub WHERE due <= ? ORDER BY due LIMIT ?', now + 500, AT_ONCE);
    try { await Promise.all(list.map((m) => this.send(m, now))); }
    finally {
      this.sql.exec('DELETE FROM sent WHERE at < ?', now - 20 * DAY);
      await this.wake();
    }
  }
  private async send(m: Row, now: number) {
    const drop = () => this.sql.exec('DELETE FROM msgs WHERE id = ?', m.id), about: string[] = JSON.parse(m.g), left = Math.round((m.at + m.ttl * 1000 - now) / 1000);
    const done = about.length > 0 && about.every((g) => this.all('SELECT 1 FROM sent WHERE sub = ? AND g = ?', m.sub, g).length);
    if (!m.endpoint || m.dead || left <= 0 || done) { drop(); return; }
    let status = 0, why = '';
    try {
      const r = await fetch(m.endpoint, {
        method: 'POST', body: un64(m.b), signal: AbortSignal.timeout(10_000),
        headers: { Authorization: `vapid t=${await this.token(new URL(m.endpoint).origin)}, k=${this.get('pub')}`, 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(left), Urgency: 'high' },
      });
      status = r.status;
      if (!r.ok) why = (await r.text().catch(() => '')).slice(0, 120);
    } catch (e) { why = String(e).slice(0, 120); }
    if (status >= 200 && status < 300) {
      drop();
      for (const g of about) this.sql.exec('INSERT OR REPLACE INTO sent (sub, g, at) VALUES (?, ?, ?)', m.sub, g, now);
      this.sql.exec('UPDATE subs SET ok = ?, fail = \'\' WHERE id = ?', now, m.sub);
    } else if (status === 404 || status === 410) {
      // Das Gerät hat sich abgemeldet, etwa weil die App gelöscht wurde. Beim nächsten Öffnen meldet sie sich neu an.
      this.sql.exec('UPDATE subs SET dead = 1, fail = ? WHERE id = ?', `${status}`, m.sub); this.sql.exec('DELETE FROM msgs WHERE sub = ?', m.sub);
    } else {
      this.sql.exec('UPDATE subs SET fail = ? WHERE id = ?', `${status} ${why}`.trim(), m.sub);
      const again = now + MINUTE * 2 ** Math.min(m.tries, 5);
      // 400, 403 und 413 werden beim Wiederholen nicht besser, bei Störungen schon.
      if ((status && status < 500 && status !== 429 && status !== 408) || again > m.at + m.ttl * 1000) drop();
      else this.sql.exec('UPDATE msgs SET due = ?, tries = tries + 1 WHERE id = ?', again, m.id);
    }
  }
  /** Ausweis für die Mitteilungsdienste. Er gilt 12 Stunden und wird so lange wiederverwendet. */
  private async token(aud: string): Promise<string> {
    const now = Math.floor(Date.now() / 1000), old = JSON.parse(this.get(`jwt ${aud}`) ?? 'null');
    if (old && old.exp - now > 3600) return old.t;
    const exp = now + 12 * 3600, body = [{ typ: 'JWT', alg: 'ES256' }, { aud, exp, sub: this.get('origin') }].map((x) => url64(U.encode(JSON.stringify(x)))).join('.');
    const key = await crypto.subtle.importKey('jwk', JSON.parse(this.get('secret')!), EC, false, ['sign']);
    const t = `${body}.${url64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, U.encode(body)))}`;
    this.set(`jwt ${aud}`, JSON.stringify({ t, exp }));
    return t;
  }
}

const page = (origin: string) => new Response(`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Mitteilungen für den Planer</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:17px/1.5 system-ui,sans-serif;color:#3d0b26;background:linear-gradient(160deg,#fbd3e4,#fde3d3 60%,#e6d3fa)}main{max-width:420px;margin:20px;padding:28px;border-radius:28px;background:#fffc}h1{margin:0 0 8px;font-size:24px}code{display:block;margin:16px 0;padding:14px;border-radius:14px;background:#f8dbe8;word-break:break-all;font-size:16px}button{width:100%;height:50px;border:0;border-radius:25px;background:#c8186c;color:#fff;font:700 17px system-ui,sans-serif}</style>
<main><h1>Dein Dienst läuft.</h1>Kopiere diese Adresse und füge sie im Planer unter „Mitteilungen“ ein.<code id="a">${origin}</code><button id="b">Adresse kopieren</button></main>
<script>b.onclick=()=>navigator.clipboard.writeText(a.textContent).then(()=>{b.textContent='Kopiert'},()=>{getSelection().selectAllChildren(a)})</script></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex' } });
