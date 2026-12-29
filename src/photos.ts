// Fotos für Pläne und Vision Board: iPhone- und Android-App. Die Browser-Version steht in photos.web.ts.
import { Directory, File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import { isPhoto } from './plans';

const dir = () => { const d = new Directory(Paths.document, 'fotos'); if (!d.exists) d.create(); return d; };
const file = (id: string) => new File(dir(), `${id}.txt`);
const MAX = 4_000_000;

export async function loadPhotos(): Promise<Record<string, string>> {
  try {
    const out: Record<string, string> = {};
    for (const f of dir().list()) if (f instanceof File && f.name.endsWith('.txt')) { const v = await f.text(); if (isPhoto(v)) out[f.name.slice(0, -4)] = v; }
    return out;
  } catch { return {}; }
}
export async function savePhoto(id: string, data: string): Promise<boolean> {
  try { const f = file(id); if (!f.exists) f.create(); await f.write(data); return true; } catch { return false; }
}
export async function dropPhoto(id: string): Promise<boolean> {
  try { const f = file(id); if (f.exists) f.delete(); return true; } catch { return false; }
}

/** In der App bleibt ohnehin alles. */
export async function keepStorage(): Promise<void> {}

/** Lässt ein Foto aussuchen. null bei Abbruch, Fehler mit verständlichem Text, wenn es sich nicht öffnen lässt. */
export async function pickPhoto(): Promise<string | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['image/jpeg', 'image/png', 'image/webp'], copyToCacheDirectory: true });
  const a = r.canceled ? null : r.assets?.[0];
  if (!a) return null;
  if ((a.size ?? 0) > MAX) throw new Error('Dieses Bild ist zu groß. Nimm eins mit höchstens 4 MB.');
  const data = `data:${a.mimeType ?? 'image/jpeg'};base64,${await new File(a.uri).base64()}`;
  if (!isPhoto(data)) throw new Error('Dieses Bild lässt sich nicht öffnen.');
  return data;
}

/** Cover aus dem Internet gibt es nur in der Web-App. */
export const CAN_LOAD = false;
export async function loadJson(_url: string): Promise<unknown> { throw new Error('nicht hier'); }
export async function loadPicture(_url: string): Promise<string | null> { return null; }
