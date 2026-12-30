// Alles auf einmal mitnehmen, zum Beispiel aus Safari auf den Home-Bildschirm: dort kopieren, hier einfügen. Nur innerhalb von Version B. Ohne React Native.
import type { Backup } from './backupData';
import { build, flatten, join, stamp, type Shared } from './sync';
import { fromB64, toB64 } from './syncBox';

const HEAD = 'PLANERB-DATEN1.';
const pipe = async (b: Uint8Array<ArrayBuffer>, by: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(by)).arrayBuffer());

/** Packt eine Sicherung in einen Text für die Zwischenablage, verkleinert, wo der Browser das kann. */
export async function wrap(json: string): Promise<string> {
  const b = new TextEncoder().encode(json) as Uint8Array<ArrayBuffer>;
  const [how, data] = typeof CompressionStream === 'undefined' ? ['p', b] as const : ['z', await pipe(b, new CompressionStream('gzip'))] as const;
  return HEAD + how + toB64(data);
}
/** Holt die Sicherung aus dem Text. Auch der Inhalt einer Sicherungsdatei geht. null: Es ist etwas anderes. */
export async function unwrap(text: string): Promise<string | null> {
  const s = text.trim(), at = s.indexOf(HEAD);
  if (at < 0) return s.startsWith('{') ? s : null;
  const x = s.slice(at + HEAD.length).replace(/\s+/g, '');
  try {
    const b = fromB64(x.slice(1));
    return new TextDecoder().decode(x[0] === 'z' ? await pipe(b, new DecompressionStream('gzip')) : b);
  } catch { throw new Error('Der Text ist nicht vollständig. Tippe dort, wo deine Einträge stehen, noch einmal auf „Alles kopieren“.'); }
}

/**
 * Bringt eine Sicherung zu dem, was hier schon steht. Es geht nichts verloren, und was in beiden steht, gibt es danach
 * nur einmal, auch wenn es hier neu eingetippt wurde. Budget und Name kommen aus der Sicherung, außer dort steht nichts.
 */
export function combine(mine: Shared, b: Backup): Shared {
  const { app: _a, version: _v, exported: _e, photos: _p, ...rest } = b;
  const there = stamp({}, {}, flatten({ ...rest, name: b.name || null }), 0, 'a'), r = join(mine, there.cells, there.clock, 'b');
  const out = build(r.cells, { timer: mine.timer, name: mine.name });
  // Was der Kalender zeigt und woran er erinnert, bleibt hier so eingestellt, wie es ist.
  return { ...out, calendar: { ...out.calendar, show: mine.calendar.show, remind: mine.calendar.remind, land: mine.calendar.land ?? b.calendar.land } };
}
