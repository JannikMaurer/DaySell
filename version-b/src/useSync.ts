// Hält die Geräte im Hintergrund gleich: kurz nach jeder Änderung, beim Öffnen und alle paar Sekunden, solange die App offen ist.
import { healed, hurt } from './storage';
import { useEffect, useRef, useState } from 'react';
import { uid } from './logic';
import { SyncError, begin, check, createSync, type Device, type Host, type Sync, type Trouble } from './syncEngine';
import { fromCode, toCode, tokenIn } from './syncBox';
import { CAN_SYNC, deviceName, isVisible, loadLink, loadSaved, saveLink, watch, writeSaved, type Mine } from './syncStore';

/** So oft wird nachgesehen: öfter, solange die App gerade benutzt wird. */
const EVERY = 5_000, CALM = 20_000, ACTIVE = 3 * 60_000, SOON = 1_200;
/** GitHub erlaubt 500 Uploads in der Stunde. Nach 30 in fünf Minuten gibt es deshalb Pausen dazwischen. */
const MANY = 30, SPAN = 5 * 60_000, GAP = 10_000;
export type SyncInfo = {
  can: boolean; on: boolean; busy: boolean; /** Letzter gelungener Abgleich. */ at: number | null; trouble: Trouble | null; devices: Device[]; device: string;
  /** Geräte-Code für ein weiteres Gerät. */ code: string;
  /** „da“: In dem Konto gibt es schon einen Abgleich. „leer“: Im Text steckt weder Code noch Schlüssel. */
  connect: (text: string, force?: boolean) => Promise<'ok' | 'da' | 'leer' | Trouble>; stop: () => void; now: () => void;
};
type Parts = Pick<Host, 'read' | 'write' | 'settle' | 'photo' | 'keepPhotos'>;

export function useSync(ready: boolean, parts: Parts, changes: unknown[]): SyncInfo {
  const [link, setLink] = useState<Mine | null>(() => (CAN_SYNC ? loadLink() : null));
  const [state, setState] = useState<{ busy: boolean; trouble: Trouble | null; devices: Device[] }>({ busy: false, trouble: null, devices: [] });
  const live = useRef(parts); live.current = parts;
  const me = useRef({ sync: null as Sync | null, running: false, again: false, dirty: true, last: 0, sent: [] as number[], used: Date.now(), timer: undefined as ReturnType<typeof setTimeout> | undefined, link });
  me.current.link = link;
  const host: Host = {
    fetch: (...a) => fetch(...a), now: Date.now, load: loadSaved, save: writeSaved, hurt: () => hurt.size > 0, healed,
    read: () => live.current.read(), write: (s) => live.current.write(s), settle: () => live.current.settle(), photo: (id) => live.current.photo(id), keepPhotos: (p) => live.current.keepPhotos(p),
  };
  const plan = (ms: number) => { const m = me.current; clearTimeout(m.timer); m.timer = setTimeout(() => go(), ms); };
  const go = async (quick = false) => {
    const m = me.current, sync = m.sync;
    if (!sync) return;
    if (m.running) { m.again = true; return; }
    if (!quick && !isVisible()) return;
    clearTimeout(m.timer);
    m.running = true; m.again = false;
    const changed = m.dirty; m.dirty = false;
    if (changed) m.sent = [...m.sent.filter((t) => t > Date.now() - SPAN), Date.now()];
    if (changed) setState((s) => ({ ...s, busy: true }));
    const pace = Date.now() - m.used < ACTIVE ? EVERY : CALM;
    let wait = pace;
    try {
      const devices = await sync({ changed, quick });
      if (m.sync !== sync) return;
      m.last = Date.now();
      const next = m.link && { ...m.link, at: m.last };
      if (next && (!m.link!.at || changed || m.last - m.link!.at > 50_000)) { saveLink(next); setLink(next); }
      setState((s) => (!s.busy && !s.trouble && JSON.stringify(s.devices) === JSON.stringify(devices) ? s : { busy: false, trouble: null, devices }));
    } catch (e) {
      if (m.sync !== sync) return;
      m.dirty = m.dirty || changed;
      const x = e instanceof SyncError ? e : new SyncError('other', 30_000);
      wait = Math.max(pace, x.wait, ['key', 'rights', 'gone', 'code', 'newer', 'full'].includes(x.kind) ? 5 * 60_000 : 0);
      setState((s) => ({ ...s, busy: false, trouble: x.kind }));
    } finally {
      m.running = false;
      if (m.sync === sync) plan(m.again && wait === pace ? (m.sent.length < MANY ? SOON : GAP) : wait);
    }
  };
  // Verbunden: Ablauf anlegen, sobald alles geladen ist.
  const id = link && `${link.gist} ${link.key} ${link.token}`;
  useEffect(() => {
    const m = me.current;
    if (!ready || !link) { m.sync = null; return; }
    m.sync = createSync(link, link.device, deviceName(), host); m.dirty = true;
    go();
    const off = watch((what) => { if (what === 'back') { m.used = Date.now(); go(); } else if (m.dirty) go(true); });
    return () => { off(); clearTimeout(m.timer); m.sync = null; };
  }, [ready, id]);
  // Nach jeder Änderung kurz warten, ob noch etwas kommt.
  useEffect(() => {
    const m = me.current;
    if (!ready) return;
    m.dirty = true; m.used = Date.now();
    if (m.running) m.again = true; else if (m.sync) plan(m.sent.length < MANY ? SOON : GAP);
  }, changes);

  const connect: SyncInfo['connect'] = async (text, force = false) => {
    const code = fromCode(text), token = tokenIn(text);
    if (!code && !token) return 'leer';
    try {
      // Schon verbunden: Ein neuer Schlüssel von GitHub ersetzt nur den alten, die Daten bleiben dieselben.
      const old = me.current.link, same = code ?? (old && { token: token!, key: old.key, gist: old.gist });
      if (same) await check(host, same);
      const next = same ?? (await begin(host, token!, force));
      if (!next) return 'da';
      const mine: Mine = { ...next, device: old?.device ?? uid(), at: null };
      if (!saveLink(mine)) return 'full';
      setState({ busy: true, trouble: null, devices: [] });
      setLink(mine);
      return 'ok';
    } catch (e) { return e instanceof SyncError ? e.kind : 'other'; }
  };
  return {
    can: CAN_SYNC, on: !!link, at: link?.at ?? null, ...state, device: link?.device ?? '', code: link ? toCode(link) : '', connect,
    stop: () => { saveLink(null); setLink(null); setState({ busy: false, trouble: null, devices: [] }); },
    now: () => { me.current.dirty = true; setState((s) => ({ ...s, busy: true })); go(); },
  };
}

/** Kurzer Stand für das Menü und die Einstellungen. */
export function syncLine(s: SyncInfo): string {
  if (!s.on) return 'Auf diesem Gerät gespeichert';
  if (s.trouble === 'offline') return 'Offline, wird nachgeholt';
  if (s.trouble === 'busy' || s.trouble === 'other') return 'Wird gleich noch einmal versucht';
  if (s.trouble) return 'Abgleich angehalten';
  return s.busy || !s.at ? 'Wird abgeglichen …' : 'Auf allen Geräten gleich';
}
