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
import { cleanFolders, type AreaId } from './folders';

// Alles bleibt auf dem Gerät. Pro Monat ein Eintrag, damit nichts zu groß wird.
const PREFIX = 'ausgaben:';

/** Was gespeichert ist, sich aber nicht lesen lässt. Das ist nicht dasselbe wie leer: Nichts davon darf als gelöscht gelten. */
export const hurt = new Set<string>();
/** Der Vermerk bleibt, bis der Abgleich oder eine Sicherung alles zurückgeholt hat, auch wenn die App dazwischen zugeht. */
const MARK = PREFIX + 'schaden';
export const loadHurt = async () => { if (await AsyncStorage.getItem(MARK).catch(() => null)) hurt.add('früher'); };
/** Gerade jetzt ist etwas unlesbar. */
export const broken = () => [...hurt].some((k) => k !== 'früher');
export const healed = () => { if (!hurt.size) return; hurt.clear(); AsyncStorage.removeItem(MARK).catch(() => {}); };
async function read(key: string): Promise<unknown> {
  let s: string | null = null;
  try {
    s = await AsyncStorage.getItem(PREFIX + key);
    const v = s ? JSON.parse(s) : null;
    hurt.delete(key);
    return v;
  } catch {
    // Aussehen und Menü stehen danach einfach wieder auf Anfang.
    if (key === 'prefs') return null;
    hurt.add(key).add('früher');
    await AsyncStorage.setItem(MARK, '1').catch(() => {});
    // Der alte Text bleibt daneben liegen, bevor etwas Neues darüber geschrieben wird.
    if (s) await AsyncStorage.setItem(PREFIX + 'kaputt-' + key, s).catch(() => {});
    return null;
  }
}

export async function loadSettings(): Promise<Settings | null> {
  return (await read('settings')) as Settings | null;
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
  const v = (await read('m-' + key)) as { entries?: unknown } | null;
  return v && Array.isArray(v.entries) ? (v.entries as Entry[]) : [];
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

async function saveJson(key: string, value: unknown): Promise<boolean> {
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const loadHabits = async (): Promise<HabitData> => cleanHabits(await read('habits'));
export const saveHabits = (d: HabitData) => saveJson('habits', d);
export const loadGoals = async (): Promise<Goal[]> => cleanGoals(await read('goals'));
export const saveGoals = (g: Goal[]) => saveJson('goals', g);
export const loadCalendar = async (): Promise<CalData> => cleanCalendar(await read('calendar'));
export const saveCalendar = (c: CalData) => saveJson('calendar', c);
export const loadTasks = async (): Promise<Task[]> => cleanTasks(await read('tasks'));
export const saveTasks = (v: Task[]) => saveJson('tasks', v);
export const loadPlans = async (): Promise<Plan[]> => cleanPlans(await read('plans'));
export const savePlans = (v: Plan[]) => saveJson('plans', v);
export const loadVision = async (): Promise<Vision[]> => cleanVision(await read('vision'));
export const saveVision = (v: Vision[]) => saveJson('vision', v);
export const loadMoney = async (): Promise<MoneyData> => cleanMoney(await read('money'));
export const saveMoney = (v: MoneyData) => saveJson('money', v);
export const loadTimer = async (): Promise<TimerData> => cleanTimer(await read('timer'));
export const saveTimer = (v: TimerData) => saveJson('timer', v);
export const loadItems = async (): Promise<Item[]> => cleanItems(await read('items'));
export const saveItems = (v: Item[]) => saveJson('items', v);
export const loadDays = async (): Promise<DayData> => cleanDays(await read('days'));
export const saveDays = (v: DayData) => saveJson('days', v);
/** Reihenfolge der Ordner in „Meine Bereiche“, auf allen Geräten gleich. */
export const loadFolders = async (): Promise<AreaId[]> => cleanFolders(await read('folders'));
export const saveFolders = (v: AreaId[]) => saveJson('folders', v);
/** Aussehen und Menü. Gehört zum Gerät, nicht in die Sicherung. */
export const loadPrefs = async (): Promise<Prefs> => cleanPrefs(await read('prefs'));
export const savePrefs = (v: Prefs) => saveJson('prefs', v);
/** null: noch nie gefragt, '': ohne Namen. */
export const loadName = async (): Promise<string | null> => { const v = await read('name'); return typeof v === 'string' ? v.slice(0, 40) : null; };
export const saveName = (v: string) => saveJson('name', v);

/** Alle Monate auf einmal. Das ist auch nach Jahren nur wenig Text. */
export async function loadAllMonths(): Promise<Record<string, Entry[]>> {
  const keys = await listMonthKeys();
  const lists = await Promise.all(keys.map(loadMonth));
  return Object.fromEntries(keys.map((k, i) => [k, lists[i]]));
}
