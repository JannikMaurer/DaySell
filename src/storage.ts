import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Entry, Settings } from './logic';
import { cleanHabits, type HabitData } from './habits';
import { cleanGoals, type Goal } from './goals';
import { cleanCalendar, type CalData } from './calendar';
import { cleanTasks, type Task } from './tasks';
import { cleanPlans, cleanVision, type Plan, type Vision } from './plans';
import { cleanMoney, type MoneyData } from './money';
import { cleanTimer, type TimerData } from './timer';
import { cleanItems, type Item } from './collection';
import { cleanDays, type DayData } from './days';
import { cleanPrefs, type Prefs } from './prefs';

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
export const loadTasks = async (): Promise<Task[]> => cleanTasks(await loadJson('tasks'));
export const saveTasks = (v: Task[]) => saveJson('tasks', v);
export const loadPlans = async (): Promise<Plan[]> => cleanPlans(await loadJson('plans'));
export const savePlans = (v: Plan[]) => saveJson('plans', v);
export const loadVision = async (): Promise<Vision[]> => cleanVision(await loadJson('vision'));
export const saveVision = (v: Vision[]) => saveJson('vision', v);
export const loadMoney = async (): Promise<MoneyData> => cleanMoney(await loadJson('money'));
export const saveMoney = (v: MoneyData) => saveJson('money', v);
export const loadTimer = async (): Promise<TimerData> => cleanTimer(await loadJson('timer'));
export const saveTimer = (v: TimerData) => saveJson('timer', v);
export const loadItems = async (): Promise<Item[]> => cleanItems(await loadJson('items'));
export const saveItems = (v: Item[]) => saveJson('items', v);
export const loadDays = async (): Promise<DayData> => cleanDays(await loadJson('days'));
export const saveDays = (v: DayData) => saveJson('days', v);
/** Aussehen und Menü. Gehört zum Gerät, nicht in die Sicherung. */
export const loadPrefs = async (): Promise<Prefs> => cleanPrefs(await loadJson('prefs'));
export const savePrefs = (v: Prefs) => saveJson('prefs', v);
/** null: noch nie gefragt, '': ohne Namen. */
export const loadName = async (): Promise<string | null> => { const v = await loadJson('name'); return typeof v === 'string' ? v.slice(0, 40) : null; };
export const saveName = (v: string) => saveJson('name', v);

/** Alle Monate auf einmal. Das ist auch nach Jahren nur wenig Text. */
export async function loadAllMonths(): Promise<Record<string, Entry[]>> {
  const keys = await listMonthKeys();
  const lists = await Promise.all(keys.map(loadMonth));
  return Object.fromEntries(keys.map((k, i) => [k, lists[i]]));
}
