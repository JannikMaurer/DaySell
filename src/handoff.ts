// Übergabe eines Termins an den Kalender des Geräts: iPhone- und Android-App.
// Die Browser-Version steht in handoff.web.ts.
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export type Way = 'safari' | 'share' | 'download';
export type Handoff = { title: string; when: string; name: string; ics: string; many?: boolean; packed?: string };
export const packSmall = async (_h: Handoff): Promise<string> => '';

export const ways = (): Way[] => ['share'];

export async function handOver(h: Handoff, _way: Way): Promise<boolean> {
  try {
    const file = new File(Paths.cache, h.name);
    if (file.exists) file.delete();
    file.create();
    await file.write(h.ics);
    await Sharing.shareAsync(file.uri, { mimeType: 'text/calendar', UTI: 'com.apple.ical.ics', dialogTitle: 'Termin übergeben' });
    return true;
  } catch {
    return false;
  }
}
