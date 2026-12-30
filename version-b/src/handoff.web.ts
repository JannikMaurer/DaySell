// Übergabe von Terminen an den Kalender des Geräts: Browser bzw. Web-App auf dem Home-Bildschirm.
import { pack } from './ics';

/** safari: Übergabeseite in Safari, share: Teilen-Menü, download: Datei herunterladen. */
export type Way = 'safari' | 'share' | 'download';
export type Handoff = { title: string; when: string; name: string; ics: string; many?: boolean; packed?: string };

/** Verkleinert eine Übergabe mit vielen Terminen, sonst würde die Adresse zu lang. Vor dem Tippen aufrufen, das dauert einen Moment. */
export async function packSmall(h: Handoff): Promise<string> {
  const plain = pack(h);
  try {
    const stream = new Blob([JSON.stringify(h)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    const data = new Uint8Array(await new Response(stream).arrayBuffer());
    let bin = '';
    for (const b of data) bin += String.fromCharCode(b);
    return 'z.' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch { return plain; }
}

// iPads geben sich als Mac aus, haben aber einen Touchscreen.
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const installed = () => (navigator as { standalone?: boolean }).standalone === true || window.matchMedia('(display-mode: standalone)').matches;
const toFile = (h: Handoff) => new File([h.ics], h.name, { type: 'text/calendar' });

export function ways(): Way[] {
  if (!isIOS()) return ['download'];
  const probe = { files: [new File(['x'], 'x.ics', { type: 'text/calendar' })] };
  return navigator.canShare?.(probe) ? ['safari', 'share'] : ['safari'];
}

/** Muss direkt beim Tippen aufgerufen werden, sonst blockiert Safari. false: abgebrochen oder nicht möglich. */
export async function handOver(h: Handoff, way: Way): Promise<boolean> {
  if (way === 'share') {
    try { await navigator.share({ files: [toFile(h)] }); return true; } catch { return false; }
  }
  const a = document.createElement('a');
  if (way === 'safari') {
    // Aus der Home-Bildschirm-App heraus muss es das richtige Safari sein: Nur das kann Termine hinzufügen.
    const url = new URL('kalender/', new URL('./', document.baseURI)).href + '#' + (h.packed ?? pack(h));
    a.href = installed() ? 'x-safari-' + url : url;
    if (!installed()) { a.target = '_blank'; a.rel = 'noopener'; }
  } else {
    a.href = URL.createObjectURL(toFile(h));
    a.download = h.name;
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }
  document.body.appendChild(a);
  a.click();
  a.remove();
  return true;
}
