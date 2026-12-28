import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Entry, Settings } from './logic';
import { cleanHabits, type HabitData } from './habits';
import { cleanGoals, type Goal } from './goals';
import { cleanCalendar, type CalData } from './calendar';

// Alles bleibt auf dem Gerät. Pro Monat ein Eintrag, damit nichts zu groß wird.
const PREFIX = 'ausgaben:';

export async function loadSettings(): Promise<Settings | null> {
  try {
    const s = await AsyncStorage.getItem(PREFIX + 'settings');
    return s ? (JSON.parse(s) as Settings) : null;
  } catch {
    return null;
  }
}

export async function saveSettings(s: Settings): Promise<boolean> {
  try {
    await AsyncStorage.setItem(PREFIX + 'settings', JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

export async function loadMonth(key: string): Promise<Entry[]> {
  try {
    const s = await AsyncStorage.getItem(PREFIX + 'm-' + key);
    const v = s ? JSON.parse(s) : null;
    return v && Array.isArray(v.entries) ? (v.entries as Entry[]) : [];
  } catch {
    return [];
  }
}

export async function saveMonth(key: string, entries: Entry[]): Promise<boolean> {
  try {
    await AsyncStorage.setItem(PREFIX + 'm-' + key, JSON.stringify({ entries }));
    return true;
  } catch {
    return false;
  }
}

/** Schlüssel aller gespeicherten Monate, z. B. „2026-11“. */
export async function listMonthKeys(): Promise<string[]> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    return keys.filter((k) => k.startsWith(PREFIX + 'm-')).map((k) => k.slice(PREFIX.length + 2)).sort();
  } catch {
    return [];
  }
}

export async function loadLastBackup(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(PREFIX + 'lastBackup');
  } catch {
    return null;
  }
}

export async function saveLastBackup(isoDate: string): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFIX + 'lastBackup', isoDate);
  } catch {}
}

async function loadJson(key: string): Promise<unknown> {
  try {
    const s = await AsyncStorage.getItem(PREFIX + key);
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}
async function saveJson(key: string, value: unknown): Promise<boolean> {
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const loadHabits = async (): Promise<HabitData> => cleanHabits(await loadJson('habits'));
export const saveHabits = (d: HabitData) => saveJson('habits', d);
export const loadGoals = async (): Promise<Goal[]> => cleanGoals(await loadJson('goals'));
export const saveGoals = (g: Goal[]) => saveJson('goals', g);
export const loadCalendar = async (): Promise<CalData> => cleanCalendar(await loadJson('calendar'));
export const saveCalendar = (c: CalData) => saveJson('calendar', c);

/** Alle Monate auf einmal. Das ist auch nach Jahren nur wenig Text. */
export async function loadAllMonths(): Promise<Record<string, Entry[]>> {
  const keys = await listMonthKeys();
  const lists = await Promise.all(keys.map(loadMonth));
  return Object.fromEntries(keys.map((k, i) => [k, lists[i]]));
}
