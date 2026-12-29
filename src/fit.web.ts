// Füllt auf dem iPhone den ganzen Bildschirm.
//
// Liegt die App auf dem Home-Bildschirm, rechnet das iPhone die Seite oft um die Höhe der Statusleiste zu kurz. Unten bleibt
// dann ein leerer Streifen, in den die App nicht zeichnen kann. Eine Seite mit 100vh (public/index.html, Klasse „ganz“)
// bringt das iPhone dazu, die Fläche kurz nach dem Start zu vergrößern.
//
// Macht ein Gerät das nicht mit, läge die Leiste halb im Streifen. Dann gilt wieder die kurze Seite (Klasse „kurz“), und die
// Leiste rückt an deren unteren Rand.
import { useEffect, useState } from 'react';

/** So lange darf das Vergrößern dauern. Gemessen wurden bis zu 0,9 Sekunden. */
const WAIT = 1300;
/** Höher ist keine Statusleiste. Fehlt mehr, ist gerade die Tastatur offen. */
const MOST = 100;

function missing() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;top:0;left:0;width:0;height:100vh;visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);
  const full = probe.getBoundingClientRect().height;
  probe.remove();
  return Math.round(full - window.innerHeight);
}

/** true, wenn unter der Seite ein Streifen bleibt, den die App nicht füllen kann. */
export function useShort() {
  const [short, setShort] = useState(false);
  useEffect(() => {
    const page = document.documentElement;
    if (!page.classList.contains('ganz')) return;
    let id: ReturnType<typeof setTimeout>;
    const look = () => {
      const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? ''), gap = missing();
      if (typing || gap > MOST || document.visibilityState !== 'visible') return;
      page.classList.toggle('kurz', gap > 8);
      setShort(gap > 8);
    };
    const soon = () => { clearTimeout(id); id = setTimeout(look, WAIT); };
    soon();
    const on: [EventTarget, string][] = [[window, 'resize'], [window, 'orientationchange'], [window, 'pageshow'], [window, 'focusout'], [document, 'visibilitychange']];
    on.forEach(([at, name]) => at.addEventListener(name, soon));
    return () => { clearTimeout(id); on.forEach(([at, name]) => at.removeEventListener(name, soon)); };
  }, []);
  return short;
}
