// Leere Bereiche für Sicherungen, auf die es im jeweiligen Test nicht ankommt.
import { emptyMoney } from '../src/money';
import { emptyTimer } from '../src/timer';
import { emptyDays } from '../src/days';
import { emptySettings } from '../src/logic';
import { emptyHabits } from '../src/habits';
import { emptyCalendar } from '../src/calendar';
import { makeBackup, type AppData } from '../src/backupData';
import { combine } from '../src/carry';
import type { Shared } from '../src/sync';
export const REST = { tasks: [], plans: [], vision: [], money: emptyMoney(), timer: emptyTimer(), items: [], days: emptyDays(), folders: [], name: '', photos: {} };

/** Ein leerer Stand mit dem, worauf es ankommt. */
export const app = (x: Partial<Shared> = {}): Shared => ({ settings: emptySettings(), months: {}, habits: emptyHabits(), goals: [], calendar: emptyCalendar(), tasks: [], plans: [], vision: [], money: emptyMoney(), timer: emptyTimer(), items: [], days: emptyDays(), folders: [], name: null, ...x });
/** Liest zu dem, was hier steht, eine Sicherung von dort ein. */
export const load = (here: Partial<Shared>, there: Partial<Shared>): Shared => combine(app(here), makeBackup({ ...app(there), name: there.name ?? '', photos: {} } as AppData));
