// Kacheln mit Finger oder Maus an einen anderen Platz ziehen.
//
// Beim Ziehen ändert sich nur, wo die Kacheln gezeichnet werden. Erst beim Loslassen kommt die neue Reihenfolge in die App.
// So bleibt es flüssig, und die Kachel unter dem Finger wird nie ausgetauscht: Das iPhone verlöre sonst die Berührung.
//
// Der Finger muss kurz liegen bleiben, bevor sich eine Kachel löst. Wer gleich wischt, scrollt wie immer.
import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { Drag } from './drag';

/** So lange liegt der Finger still, bis sich eine Kachel löst: beim Ordnen und sonst. */
const HOLD = 180, LONG = 480;
/** Ab so viel Weg ist es kein ruhiger Finger und kein Klick mehr. */
const SLOP = 8;
/** So nah am Rand scrollt die Seite mit. Unten liegt am Handy noch die Leiste darüber. */
const EDGE = 110;
/** Platz einer Kachel, gemessen ab der Ecke der Fläche. cx: Mitte, pic: Breite des Bildes. */
type Slot = { x: number; y: number; w: number; h: number; cx: number; pic: number };

const shift = (a: Slot, b: Slot) => `translate(${b.cx - a.cx}px, ${b.y - a.y}px) scale(${b.pic / a.pic})`;
/** Das Bild in der Kachel. Es ist je nach Platz verschieden groß. */
const picture = (tile: HTMLElement) => tile.lastElementChild!.firstElementChild as HTMLElement;
function scrollerOf(el: HTMLElement) {
  let x = el.parentElement;
  while (x && !(x.scrollHeight > x.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(x).overflowY))) x = x.parentElement;
  return x;
}

export function useDrag(box: RefObject<unknown>, drag: Drag): () => void {
  const live = useRef(drag), api = useRef({ mark: () => {}, settle: () => {}, keep: () => {} });
  live.current = drag;
  useLayoutEffect(() => api.current.settle(), [drag.order.join()]);
  useLayoutEffect(() => api.current.keep(), [drag.on]);
  useLayoutEffect(() => {
    const root = box.current as unknown as HTMLElement, tiles = () => [...root.children] as HTMLElement[];
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let at: { el: HTMLElement; from: number; to: number; pointer: number; touch: boolean; /** Ein ruhiger Finger beim Ordnen: Das bleibt ein Antippen, auch wenn es etwas dauert. */ tap: boolean; /** Wo es losging, erst im Fenster, dann auch in der Fläche. */ x1: number; y1: number; x0: number; y0: number; /** Wo der Finger jetzt ist. */ x: number; y: number } | null = null;
    let lifted = false, blocked = false, timer = 0, frame = 0, top = 0, slots: Slot[] = [], all: HTMLElement[] = [], scroller: HTMLElement | null = null;
    let marks: Map<HTMLElement, DOMRect> | null = null, upper: HTMLElement | null = null, playing: Animation[] = [];

    const stop = () => { clearTimeout(timer); cancelAnimationFrame(frame); at = null; if (lifted) { lifted = false; live.current.onLift(null); } };
    const mark = () => { marks = new Map(tiles().map((t) => [t, picture(t).getBoundingClientRect()])); };
    /** Alle Kacheln stehen wieder an ihrem echten Platz. Was sich seit mark verschoben hat, gleitet dorthin. */
    const settle = () => {
      const was = marks, first = upper;
      stop(); marks = upper = null; root.style.zIndex = '';
      for (const t of tiles()) { Object.assign(t.style, { transform: '', translate: '', scale: '', transition: '', zIndex: '', transformOrigin: 'top' }); }
      if (!was || still) return;
      const now = tiles().map((t) => [t, was.get(t), picture(t).getBoundingClientRect()] as const);
      playing = now.flatMap(([t, a, b]) => {
        if (!a?.width || !b.width) return [];
        const dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top - b.top, s = a.width / b.width, zIndex = t === first ? 5 : 1;
        return Math.abs(dx) + Math.abs(dy) < 1 && Math.abs(s - 1) < 0.01 ? [] : [t.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${s})`, zIndex }, { transform: 'none', zIndex }], { duration: 220, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })];
      });
    };

    const draw = () => {
      if (!at) return;
      const r = root.getBoundingClientRect(), x = at.x - r.left, y = at.y - r.top;
      top = r.top;
      const far = (s: Slot) => Math.hypot(Math.max(s.x - x, 0, x - s.x - s.w), Math.max(s.y - y, 0, y - s.y - s.h));
      const to = slots.reduce((best, s, i) => (far(s) < far(slots[best]) ? i : best), 0), { from, el } = at;
      if (to !== at.to) {
        at.to = to;
        all.forEach((t, i) => { if (i !== from) { const j = i > from && i <= to ? i - 1 : i < from && i >= to ? i + 1 : i; t.style.transform = i === j ? '' : shift(slots[i], slots[j]); } });
      }
      // Über einem kleineren Platz wird auch die Kachel am Finger kleiner.
      el.style.translate = `${x - at.x0}px ${y - at.y0}px`; el.style.scale = `${(1.08 * slots[to].pic) / slots[from].pic}`;
    };
    /** Am Rand scrollt die Seite mit, aber nur so weit, wie es dort noch Kacheln gibt. */
    const roll = () => {
      if (!at || !lifted) return;
      if (scroller) {
        const s = scroller.getBoundingClientRect(), r = root.getBoundingClientRect(), up = s.top + EDGE - at.y, down = at.y - (s.bottom - EDGE);
        const by = up > 0 && r.top < s.top + EDGE ? -up : down > 0 && r.bottom > s.bottom - EDGE ? down : 0;
        if (by) { scroller.scrollTop += Math.sign(by) * Math.ceil(Math.min(Math.abs(by), EDGE) / 9); draw(); }
      }
      frame = requestAnimationFrame(roll);
    };
    const lift = () => {
      if (!at) return;
      playing.forEach((a) => a.cancel()); playing = [];
      const r = root.getBoundingClientRect();
      all = tiles(); scroller = scrollerOf(root); lifted = blocked = true; top = r.top;
      slots = all.map((t) => { const b = t.getBoundingClientRect(); return { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height, cx: b.left - r.left + b.width / 2, pic: picture(t).offsetWidth }; });
      at.x0 = at.x1 - r.left; at.y0 = at.y1 - r.top;
      root.style.zIndex = '1';
      if (!still) for (const t of all) t.style.transition = t === at.el ? 'scale 0.15s ease' : 'transform 0.2s ease';
      at.el.style.zIndex = '5'; at.el.style.transformOrigin = `${at.x0 - slots[at.from].x}px ${at.y0 - slots[at.from].y}px`;
      if (!at.touch) root.setPointerCapture(at.pointer);
      live.current.onLift(at.from);
      draw(); frame = requestAnimationFrame(roll);
    };
    const drop = (keep: boolean) => {
      const a = at, up = lifted;
      stop();
      if (!a || !up) return;
      mark(); upper = a.el;
      if (a.tap && keep) blocked = false;
      setTimeout(() => { blocked = false; }, 300);
      if (keep && a.to !== a.from) live.current.onDrop(a.from, a.to); else settle();
    };

    const down = (e: PointerEvent) => {
      if (e.button || !e.isPrimary) return;
      if (at) drop(false);
      blocked = false;
      const el = tiles().find((t) => t.contains(e.target as Node)), touch = e.pointerType !== 'mouse', { on } = live.current;
      if (!el || (!touch && !on)) return;
      const from = tiles().indexOf(el);
      at = { el, from, to: from, pointer: e.pointerId, touch, tap: on, x1: e.clientX, y1: e.clientY, x0: 0, y0: 0, x: e.clientX, y: e.clientY };
      if (touch) timer = window.setTimeout(lift, on ? HOLD : LONG);
    };
    const move = (e: PointerEvent) => {
      if (!at || e.pointerId !== at.pointer) return;
      const far = Math.hypot(e.clientX - at.x1, e.clientY - at.y1) >= SLOP;
      at.x = e.clientX; at.y = e.clientY;
      if (far) at.tap = false;
      if (lifted) draw(); else if (far) { if (at.touch) stop(); else lift(); }
    };
    const end = (e: PointerEvent) => { if (at && e.pointerId === at.pointer) drop(e.type === 'pointerup'); };
    // Solange eine Kachel am Finger hängt, scrollt die Seite nicht. Danach zählt das Loslassen nicht als Antippen.
    const touch = (e: TouchEvent) => { if (lifted && e.cancelable) e.preventDefault(); };
    const click = (e: Event) => { if (blocked) { blocked = false; e.stopPropagation(); e.preventDefault(); } };
    const menu = (e: Event) => { if (at?.touch) e.preventDefault(); };
    const none = (e: Event) => e.preventDefault();

    // Langes Drücken soll auf dem iPhone weder Text markieren noch das Bild anbieten.
    root.style.setProperty('-webkit-user-select', 'none'); root.style.setProperty('user-select', 'none'); root.style.setProperty('-webkit-touch-callout', 'none');
    root.addEventListener('pointerdown', down);
    root.addEventListener('touchmove', touch, { passive: false });
    root.addEventListener('click', click, true);
    root.addEventListener('contextmenu', menu);
    root.addEventListener('dragstart', none);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    // Schaltet langes Drücken das Ordnen ein, kommt oben der Hinweis dazu. Die Ordner bleiben trotzdem unter dem Finger.
    api.current = { mark, settle, keep: () => { if (lifted && scroller) scroller.scrollTop += root.getBoundingClientRect().top - top; } };
    return () => {
      stop();
      api.current = { mark: () => {}, settle: () => {}, keep: () => {} };
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
    };
  }, []);
  return () => api.current.mark();
}
