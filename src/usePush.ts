// Hält den Dienst für die Mitteilungen auf dem Stand der App: kurz nach jeder Änderung und beim Öffnen.
import { useEffect, useMemo, useRef, useState } from 'react';
import { DAY_NOTE, timerMessages, timerNote, type Message } from './messages';
import { PushError, connect, plan, planTimer, release, remove, sendNow, type PushData, type PushTrouble, type Report, type Sub } from './push';
import { ability, askPermission, clearNote, homeUrl, leaveNote, loadMe, permission, saveMe, showNote, subscribe, unsubscribe, type Ability, type Me } from './pushStore';
import { deviceName, isVisible, watch } from './syncStore';
import type { Run } from './timer';

/** So lange wartet die App nach einer Änderung, ob noch etwas kommt. Spätestens nach einem halben Tag wird nachgesehen. */
const SOON = 2_500, AGAIN = 60_000, HALF_DAY = 12 * 3_600_000;
/** Ein Gerät, das man weglegt und das dann den Bildschirm ausmacht. */
export const isPocket = () => /iPhone|iPad|Handy|Tablet/.test(deviceName());
export type PushInfo = {
  can: Ability; data: PushData | null; /** Auf diesem Gerät eingeschaltet. */ on: boolean; /** Vom Gerät gesperrt. */ blocked: boolean; mine: string; trouble: PushTrouble | null; report: Report; /** Der laufende Timer meldet sich von selbst. */ armed: boolean;
  connect: (text: string) => Promise<'ok' | PushTrouble>; enable: () => Promise<'ok' | 'nein' | PushTrouble>; disable: () => Promise<void>; test: () => Promise<'ok' | PushTrouble>; end: () => Promise<'ok' | PushTrouble>;
};
const kind = (e: unknown): PushTrouble => (e instanceof PushError ? e.kind : 'fehler');

/** settled: Der Abgleich hat schon einmal nachgesehen. Vorher könnte hier ein alter Stand liegen. run: der Timer auf diesem Gerät, null auch, wenn er sich nicht melden soll. */
export function usePush(ready: boolean, settled: boolean, data: PushData | null, write: (fn: (d: PushData | null) => PushData | null) => unknown, list: Message[], run: Run | null): PushInfo {
  const [me, setMe] = useState<Me>(loadMe);
  const [can] = useState(ability);
  const [state, setState] = useState<{ trouble: PushTrouble | null; report: Report }>({ trouble: null, report: {} });
  const [allowed, setAllowed] = useState(permission);
  const [turn, setTurn] = useState(0);
  const live = useRef({ me, data, list, running: false, due: false, renewed: '', run, want: '', timing: false });
  live.current.me = me; live.current.data = data; live.current.list = list; live.current.run = run;
  const keep = (x: Partial<Me>) => { const n = { ...live.current.me, ...x }; live.current.me = n; saveMe(n); setMe(n); };
  const without = (d: PushData) => d.subs.filter((s) => s.id !== live.current.me.id);
  const join = async (d: PushData, fresh = false) => {
    const a = await subscribe(d.pub, fresh), own: Sub = { id: live.current.me.id, name: deviceName(), ...a };
    if (JSON.stringify(live.current.data?.subs.find((s) => s.id === own.id)) !== JSON.stringify(own)) write((now) => (now && now.url === d.url ? { ...now, subs: [...without(now), own] } : now));
    return own;
  };

  // Beim Öffnen: Ist dieses Gerät noch angemeldet? Browser vergessen das manchmal.
  const own = data?.subs.find((s) => s.id === me.id), pub = data?.pub;
  useEffect(() => {
    if (!ready || !settled || !me.on) return;
    if (!data) { keep({ on: false }); unsubscribe().catch(() => {}); return; }
    if (can === 'ja' && allowed === 'granted') join(data).catch(() => {});
  }, [ready, settled, me.on, pub, !own, allowed]);
  useEffect(() => watch((what) => { if (what === 'back') { setAllowed(permission()); setTurn((n) => n + 1); } else if (live.current.due) go(); }), []);
  const on = me.on && !!own && allowed === 'granted';

  const sum = useMemo(() => (data ? digest(JSON.stringify([data.url, data.pub, data.subs, list])) : ''), [data, list]);
  const latest = useRef(sum); latest.current = sum;
  const go = async () => {
    const l = live.current, d = l.data, goal = latest.current;
    if (!d || l.running) return;
    l.running = true; l.due = false;
    try {
      const report = await plan(fetch, d, l.list, homeUrl());
      keep({ sum: goal, at: Date.now() });
      setState({ trouble: null, report });
      const mine = d.subs.find((s) => s.id === l.me.id);
      // Der Mitteilungsdienst kennt dieses Gerät nicht mehr: einmal neu anmelden.
      if (mine && l.me.on && report[l.me.id]?.dead && l.renewed !== mine.endpoint) { l.renewed = mine.endpoint; await join(d, true).catch(() => {}); }
    } catch (e) {
      setState((s) => ({ ...s, trouble: kind(e) }));
      setTimeout(() => { if (isVisible()) setTurn((n) => n + 1); }, AGAIN);
    } finally {
      l.running = false;
      if (latest.current !== goal) setTurn((n) => n + 1);
    }
  };
  useEffect(() => {
    if (!ready || !settled || !data?.subs.length || (me.sum === sum && Date.now() - me.at < HALF_DAY)) { live.current.due = false; return; }
    live.current.due = true;
    const t = setTimeout(go, SOON);
    return () => clearTimeout(t);
  }, [ready, settled, sum, turn]);

  // Timer: Die Kennung beginnt mit dem Ende. So ist später klar, ob beim Dienst noch etwas liegt.
  const want = ready && on && run?.end != null ? `${run.end} ${run.len} ${own!.endpoint} ${run.what}` : '';
  live.current.want = want;
  const goTimer = async () => {
    const l = live.current, goal = l.want, d = l.data, s = d?.subs.find((x) => x.id === l.me.id);
    if (l.timing || goal === l.me.timer) return;
    l.timing = true;
    try {
      if (d && s && (goal || parseFloat(l.me.timer) > Date.now())) await planTimer(fetch, d, s, timerMessages(goal ? l.run : null), homeUrl());
      keep({ timer: goal });
    } catch { setTimeout(() => { if (isVisible()) setTurn((n) => n + 1); }, AGAIN); }
    finally { l.timing = false; if (l.want !== goal) setTurn((n) => n + 1); }
  };
  useEffect(() => { if (ready) goTimer(); }, [ready, want, turn]);
  // Beim Weglegen steht auf dem Sperrbildschirm, wie lange der Timer läuft. Am Laptop hieße jeder Wechsel zu einer anderen Seite schon „weggelegt“.
  useEffect(() => {
    if (!on || !isPocket()) return;
    if (isVisible()) clearNote('timer');
    return watch(() => {
      const l = live.current;
      if (isVisible()) clearNote('timer'); else if (l.want && l.run!.end! - Date.now() > 60_000) showNote(timerNote(l.run!));
    });
  }, [on]);

  return {
    can, data, on, armed: !!want && me.timer === want, blocked: allowed === 'denied', mine: me.id, trouble: state.trouble, report: state.report,
    connect: async (text) => {
      try { const d = await connect(fetch, text, live.current.data); write(() => d); setState({ trouble: null, report: {} }); return 'ok'; } catch (e) { return kind(e); }
    },
    enable: async () => {
      // Ohne vorher zu warten: Das iPhone fragt nur direkt beim Tippen.
      const answer = await askPermission(), d = live.current.data;
      setAllowed(answer);
      if (answer !== 'granted' || !d) return 'nein';
      try { keep({ on: true }); await join(d); return 'ok'; } catch { keep({ on: false }); return 'fehler'; }
    },
    disable: async () => {
      const d = live.current.data, id = live.current.me.id;
      keep({ on: false }); write((now) => now && { ...now, subs: without(now) });
      await Promise.all([unsubscribe().catch(() => {}), d && remove(fetch, d, id).catch(() => {})]);
    },
    test: async () => {
      const d = live.current.data, s = d?.subs.find((x) => x.id === live.current.me.id);
      if (!d || !s) return 'fehler';
      try { await sendNow(fetch, d, s, { at: Date.now(), tag: 'probe', title: 'Klappt! 🎀', body: 'So melden sich ab jetzt deine Termine.', ttl: 600, about: [] }, homeUrl()); return 'ok'; } catch (e) { return kind(e); }
    },
    end: async () => {
      const d = live.current.data;
      // Ohne Internet bliebe der Dienst sonst für immer vergeben. Gehört er schon jemand anderem, ist hier nichts mehr freizugeben.
      try { if (d) await release(fetch, d); } catch (e) { if (kind(e) === 'offline' || kind(e) === 'fehler') return kind(e); }
      keep({ on: false }); write(() => null); setState({ trouble: null, report: {} });
      unsubscribe().catch(() => {});
      return 'ok';
    },
  };
}
/** Beim Schließen der App bleibt auf dem Sperrbildschirm stehen, was heute noch ansteht. Dafür braucht es weder Internet noch Dienst. */
export function useDayNote(on: boolean, live: { current: { tag: string; title: string; body: string } | null }): void {
  useEffect(() => {
    if (!isPocket()) return;
    if (!on) { clearNote(DAY_NOTE); return; }
    return watch(() => { if (!isVisible()) leaveNote(live.current, DAY_NOTE); else if (!live.current) clearNote(DAY_NOTE); });
  }, [on]);
}
/** Kurze Prüfsumme, nur zum Vergleichen mit dem letzten Stand. */
function digest(s: string): string {
  let a = 0x811c9dc5, b = 0x1505;
  for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 0x01000193); b = (Math.imul(b, 33) + s.charCodeAt(i)) | 0; }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${s.length.toString(36)}`;
}
