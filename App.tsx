import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Platform, View, useWindowDimensions } from 'react-native';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaInsetsContext, SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { calc, cents, emptySettings, euro, fmtDate, iso, minutes, mkey, plural, putIn, uid, type Entry, type Settings } from './src/logic';
import { budgetSet, text, type Shared } from './src/sync';
import { syncLine, useSync } from './src/useSync';
import { loadLink, watchStore } from './src/syncStore';
import { SyncScreen } from './src/syncScreen';
import { doneDays, emptyHabits, isDue, newHabit, putHabit, removeHabit, streak, todayState, toggleDay, type HabitData } from './src/habits';
import { addMove, putGoal, removeGoal, removeMove, saved, type Goal } from './src/goals';
import {
  addEvent, clock, editEvent, emptyCalendar, holiday, isOver, lastDay, newEvent, occAt, occurrences, paidKeys, plannedCost, plusDays, removeEvent,
  type CalData, type Draft, type Occ,
  shortDay,
} from './src/calendar';
import { applyPlan, dayKind, isPlanFile, notices, parsePlanFile, phases, schoolDays, workDay, type PlanFile } from './src/training';
import { dues, markHanded, pending, reminders } from './src/reminders';
import { catchUp, clearDone, isWorkTask, newTask, openNext, openNow, toggleTask, type Side, type Task, type TaskDraft } from './src/tasks';
import { KINDS, countdown, isReached, newCost, newPlan, newStep, sortPlans, toggleStep, toggleTick, unusedPhotos, type Kind, type Plan, type Vision } from './src/plans';
import { billsIn, bookedElsewhere, emptyMoney, isOff, leftOn, nextDue, openPerAccount, payBill, ratesPerMonth, setOff, togglePaid, unassigned, type MoneyData } from './src/money';
import { balances, dropAccount, labelled, legsOf, type Move } from './src/accounts';
import { advise, emptyTimer, endRun, isOverdue, pauseRun, praise, resumeRun, startRun, weekMinutes, type TimerData } from './src/timer';
import { derive } from './src/derived';
import { LISTS, newItem, seriesOf, split as splitItem, takeOver, tick, type Item, type ListId } from './src/collection';
import { emptyDays, type DayData } from './src/days';
import { emptyPrefs, type Prefs } from './src/prefs';
import { groupOf, type SectionId } from './src/sections';
import type { Target } from './src/search';
import { CAN_LOAD, dropPhoto, keepStorage, loadJson, loadPhotos, loadPicture, pickPhoto, savePhoto } from './src/photos';
import { choices, coverless, findCovers, readHits, coverUrl, searchUrl } from './src/covers';
import { isRinging, keepAwake, pauseTimer, playChime, playTimer, prepareChime, stopTimer } from './src/chime';
import { allEntries, replaceEntry, shiftMonth, todayIso, type Months } from './src/stats';
import { backupFileName, describeBackup, makeBackup, parseBackup } from './src/backupData';
import * as store from './src/storage';
import { confirm, exportFile, pickFile } from './src/backup';
import { combine, unwrap, wrap } from './src/carry';
import { MoveScreen } from './src/moveScreen';
import { ShopScreen, type ShopActions } from './src/shopScreen';
import { SHOP, addThings, clearThings, shopOf } from './src/shopping';
import { LookContext, useTheme } from './src/theme';
import { ShellContext, ShortContext, formOf } from './src/shellContext';
import { useShort } from './src/fit';
import { Drawer, MENU_WIDTH, Menu, RAIL_WIDTH, Rail } from './src/menu';
import { Backdrop, GlassButton, Notice, PrimaryButton, Sheet, TabBar, type Tab } from './src/ui';
import { ListScreen, Overview, SetupScreen, Welcome } from './src/screens';
import { isSalary, isShared, lastSplit, mainIncome, salaryPlan, shareOut, takeBack } from './src/salary';
import { SalaryCard, SalaryScreen } from './src/salaryScreen';
import { EntryScreen, SavedScreen, type Booking, type Kind as BookKind } from './src/entryScreen';
import { AccountEditScreen, AccountScreen, AccountsCard, AccountsScreen } from './src/accountScreens';
import { HabitEditScreen, HabitScreen, HabitsScreen } from './src/habitScreens';
import { GoalEditScreen, GoalScreen, GoalsScreen, PayScreen } from './src/goalScreens';
import { ReviewScreen } from './src/reviewScreen';
import { CalendarScreen, type CalPos } from './src/calendarScreen';
import { EventEditScreen, EventScreen } from './src/eventScreens';
import { HomeScreen, type Add } from './src/homeScreen';
import { TodayScreen } from './src/todayScreen';
import { TripScreen, TripsScreen } from './src/tripScreens';
import { ItemEditScreen, ItemsScreen, type CoverState } from './src/itemScreens';
import { SearchSheet } from './src/searchSheet';
import { TaskEditScreen, TasksScreen } from './src/taskScreens';
import { PlanEditScreen, PlanScreen, PlansScreen, VisionScreen } from './src/planScreens';
import { BillEditScreen, BillsScreen, DebtEditScreen, DebtScreen, DebtsScreen } from './src/moneyScreens';
import { TimerScreen } from './src/timerScreen';
import { TrainingScreen } from './src/trainingScreen';
import { SettingsScreen } from './src/settingsScreen';
import { ReminderHint, ReminderSheet, Strip } from './src/reminderSheet';
import { PushScreen } from './src/pushScreen';
import { isPocket, useDayNote, usePush } from './src/usePush';
import { startGuard, stopGuard, useGuard } from './src/guard';
import { askPermission, loadPush, permission, savePush, showNote } from './src/pushStore';
import { dayNote, messages, timerMessages } from './src/messages';
import type { PushData } from './src/push';
import { PlanSheet } from './src/planSheet';
import { VacationSheet } from './src/vacationSheet';
import { AssistantCard } from './src/assistantCard';
import { toDraft, toTask } from './src/assistant';
import type { AreaId } from './src/folders';
import { nowMinute, scrollFor } from './src/timeline';

/** Offene Bildschirme liegen übereinander, „Zurück“ nimmt den obersten weg. Ganz unten liegt immer ein Bereich der Leiste. */
type Route =
  | { n: Tab }
  | { n: 'today' } | { n: 'items'; list: ListId } | { n: 'item'; list: ListId; id?: string }
  | { n: 'settings' } | { n: 'training' } | { n: 'timer' } | { n: 'shop' } | { n: 'vision' }
  | { n: 'task'; id?: string; date?: string | null; group?: string; draft?: TaskDraft }
  | { n: 'plans'; kind: Kind } | { n: 'plan'; id: string } | { n: 'planEdit'; kind: Kind; id?: string }
  | { n: 'bills' } | { n: 'billEdit'; id?: string; /** Um welchen Monat es geht, als JJJJ-MM. */ month?: string } | { n: 'debts' } | { n: 'debt'; id: string } | { n: 'debtEdit'; id?: string }
  | { n: 'habits' } | { n: 'goals' } | { n: 'sync' } | { n: 'move' } | { n: 'push' }
  | { n: 'setup' } | { n: 'list' } | { n: 'saved' } | { n: 'review' }
  | { n: 'accounts' } | { n: 'salary' } | { n: 'account'; id: string } | { n: 'accountEdit'; id?: string; parent?: string }
  | { n: 'entry'; old?: Booking; draft?: Partial<Entry>; kind?: BookKind }
  | { n: 'event'; id: string; at: string }
  | { n: 'eventEdit'; id?: string; at?: string; copy?: boolean; date?: string; minute?: number; school?: boolean; draft?: Draft }
  | { n: 'habit'; id: string } | { n: 'habitEdit'; id?: string }
  | { n: 'goal'; id: string } | { n: 'goalEdit'; id?: string }
  | { n: 'pay'; id: string; take: boolean };

const FULL = 'Speichern hat nicht geklappt. Ist der Speicher voll?';

/** Zu welcher Seite im Menü ein Bildschirm gehört. Unterseiten und Formulare gehören zu keiner. */
function sectionOf(r: Route, view: CalPos['view']): SectionId | null {
  switch (r.n) {
    case 'calendar': return view === 'year' || view === 'week' ? view : 'month';
    case 'plans': return r.kind;
    case 'items': return r.list;
    case 'shop': return 'einkauf';
    case 'home': case 'today': case 'tasks': case 'timer': case 'overview': case 'accounts': case 'salary': case 'setup': case 'list': case 'bills': case 'goals': case 'debts': case 'review': case 'vision': case 'habits': case 'training': case 'settings': return r.n;
    default: return null;
  }
}

export default function App() {
  const [prefs, setPrefs] = useState<Prefs>(emptyPrefs);
  const look = prefs.look === 'auto' ? null : prefs.look;
  // Der Rand hinter der App und die Leiste des Browsers sollen dieselbe Farbe haben.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    document.body.style.background = look ? (look === 'dark' ? '#1D0915' : '#F8E4EE') : '';
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', (look ?? (/dark/.test(m.getAttribute('media') ?? '') ? 'dark' : 'light')) === 'dark' ? '#1D0915' : '#F8E4EE'));
  }, [look]);
  return (
    <SafeAreaProvider>
      <LookContext.Provider value={look}><Fit><Main prefs={prefs} setPrefs={setPrefs} /></Fit></LookContext.Provider>
    </SafeAreaProvider>
  );
}

/** Bleibt unter der Seite ein Streifen, liegt der Strich zum Wischen schon darin. Unten braucht es dann keinen Abstand mehr. */
function Fit({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets(), short = useShort();
  const fit = useMemo(() => (short ? { ...insets, bottom: 0 } : insets), [insets, short]);
  return <SafeAreaInsetsContext.Provider value={fit}><ShortContext.Provider value={short}>{children}</ShortContext.Provider></SafeAreaInsetsContext.Provider>;
}

function Main({ prefs, setPrefs }: { prefs: Prefs; setPrefs: React.Dispatch<React.SetStateAction<Prefs>> }) {
  const t = useTheme();
  const win = useWindowDimensions(), insets = useSafeAreaInsets(), form = formOf(win.width, win.height);
  const now = new Date();
  const today = todayIso();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [months, setMonths] = useState<Months>({});
  const [habits, setHabits] = useState<HabitData>(emptyHabits);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [calendar, setCalendar] = useState<CalData>(emptyCalendar);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [vision, setVision] = useState<Vision[]>([]);
  const [money, setMoney] = useState<MoneyData>(emptyMoney);
  const [timer, setTimer] = useState<TimerData>(emptyTimer);
  const [items, setItems] = useState<Item[]>([]);
  const [days, setDays] = useState<DayData>(emptyDays);
  const [pushData, setPushData] = useState<PushData | null>(loadPush);
  const [taskSide, setTaskSide] = useState<Side>('own'); // Aufgaben am Handy: Ausbildung oder Privat
  const [day, setDay] = useState(today); // aufgeschlagener Tag unter „Heute“
  const [folders, setFolders] = useState<AreaId[]>([]);
  const [name, setName] = useState<string | null>(null);
  // Fotos bleiben im Arbeitsspeicher: Safari erlaubt das Teilen der Sicherung nur sofort nach dem Tippen.
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [pos, setPos] = useState<CalPos>({ view: 'month', date: today, cal: 'all' });
  const [fonts, fontError] = useFonts({ Titel: require('./assets/fonts/Serif.ttf'), Pinyon: require('./assets/fonts/Pinyon.ttf') });
  const [late, setLate] = useState(false); // Schriften brauchen zu lange, dann ohne sie anfangen
  const [sheet, setSheet] = useState<'new' | 'remind' | 'vacation' | 'menu' | 'search' | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [plan, setPlan] = useState<PlanFile | null>(null); // eingelesen, wartet auf „Eintragen“
  const calScroll = useRef<number | null>(null);
  /** Text im Assistenten, solange ein Eintrag daraus im großen Formular offen ist. */
  const say = useRef('');
  // Immer der neueste Stand, damit schnelles Tippen nichts überschreibt.
  const live = useRef({ settings, months, habits, goals, calendar, tasks, plans, vision, money, timer, items, days, folders, name, photos, push: (pushData ?? undefined) as PushData | undefined });
  const [stack, setStack] = useState<Route[]>([{ n: 'home' }]);
  const [vy, setVy] = useState(now.getFullYear());
  const [vm, setVm] = useState(now.getMonth());
  const [firstRun, setFirstRun] = useState(false);
  const [undo, setUndo] = useState<Entry | null>(null);
  const [query, setQuery] = useState('');
  const [last, setLast] = useState<Booking | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const [welcome, setWelcome] = useState(true);
  const hiddenAt = useRef<number | null>(null);
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState<{ text: string; error?: boolean } | null>(null);
  live.current.settings = settings;
  live.current.name = name;
  /** Speichern hat nicht geklappt, der Speicher ist voll. Dann gleicht die App nichts mehr ab, damit nichts verloren geht. */
  const full = useRef(false);

  // Start: alles vom Gerät laden, dann erst anzeigen.
  useEffect(() => {
    (async () => {
      const [s, m, h, g, c, b, tk, pl, vi, mo, ti, na, ph, it, dy, fo, pr] = await Promise.all([
        store.loadSettings(), store.loadAllMonths(), store.loadHabits(), store.loadGoals(), store.loadCalendar(), store.loadLastBackup(),
        store.loadTasks(), store.loadPlans(), store.loadVision(), store.loadMoney(), store.loadTimer(), store.loadName(), loadPhotos(), store.loadItems(), store.loadDays(), store.loadFolders(), store.loadPrefs(), store.loadHurt(),
      ]);
      live.current = { settings: s, months: m, habits: h, goals: g, calendar: c, tasks: tk, plans: pl, vision: vi, money: mo, timer: ti, items: it, days: dy, folders: fo, name: na, photos: ph, push: live.current.push };
      setMonths(m); setHabits(h); setGoals(g); setCalendar(c); setTasks(tk); setPlans(pl); setVision(vi); setMoney(mo); setTimer(ti); setName(na); setPhotos(ph); setItems(it); setDays(dy); setFolders(fo); setPrefs(pr);
      setLastBackup(b);
      if (store.broken()) setNotice(loadLink() ? 'Ein Teil deiner Einträge war beschädigt. Der Abgleich holt ihn zurück.' : 'Ein Teil deiner Einträge ließ sich nicht öffnen. Lies bitte unter Einstellungen deine letzte Sicherung ein.');
      else if (s || na) keepStorage();
      if (!s && !na && !store.hurt.size) setFirstRun(true);
      setSettings(s ?? (store.hurt.has('settings') ? { income: [], fixed: [], env: [] } : emptySettings()));
      // Fotos, die zu nichts mehr gehören, belegen nur Platz.
      if (!store.hurt.size) for (const id of unusedPhotos(Object.keys(ph), pl, vi, it)) dropPhoto(id);
    })();
  }, []);

  useEffect(() => { const id = setTimeout(() => setLate(true), 1500); return () => clearTimeout(id); }, []);

  /* ---------- Speichern ---------- */
  const report = (ok: boolean) => { if (!ok) { full.current = true; setNotice(FULL); } return ok; };
  const writeMonths = (changes: Months) => {
    live.current.months = { ...live.current.months, ...changes };
    setMonths(live.current.months);
    return Promise.all(Object.keys(changes).map((k) => store.saveMonth(k, changes[k]))).then((r) => report(r.every(Boolean)));
  };
  const writeHabits = (fn: (d: HabitData) => HabitData) => {
    live.current.habits = fn(live.current.habits);
    setHabits(live.current.habits);
    return store.saveHabits(live.current.habits).then(report);
  };
  const writeGoals = (fn: (g: Goal[]) => Goal[]) => {
    live.current.goals = fn(live.current.goals);
    setGoals(live.current.goals);
    return store.saveGoals(live.current.goals).then(report);
  };

  const writeCalendar = (fn: (c: CalData) => CalData) => {
    live.current.calendar = fn(live.current.calendar);
    setCalendar(live.current.calendar);
    return store.saveCalendar(live.current.calendar).then(report);
  };

  const writeTasks = (fn: (l: Task[]) => Task[]) => { live.current.tasks = fn(live.current.tasks); setTasks(live.current.tasks); return store.saveTasks(live.current.tasks).then(report); };
  const writePlans = (fn: (l: Plan[]) => Plan[]) => { live.current.plans = fn(live.current.plans); setPlans(live.current.plans); return store.savePlans(live.current.plans).then(report); };
  const writeVision = (fn: (l: Vision[]) => Vision[]) => { live.current.vision = fn(live.current.vision); setVision(live.current.vision); return store.saveVision(live.current.vision).then(report); };
  const writeMoney = (fn: (m: MoneyData) => MoneyData) => { live.current.money = fn(live.current.money); setMoney(live.current.money); return store.saveMoney(live.current.money).then(report); };
  const writeTimer = (fn: (d: TimerData) => TimerData) => { live.current.timer = fn(live.current.timer); setTimer(live.current.timer); return store.saveTimer(live.current.timer).then(report); };
  const writeItems = (fn: (l: Item[]) => Item[]) => { live.current.items = fn(live.current.items); setItems(live.current.items); return store.saveItems(live.current.items).then(report); };
  const writeDays = (fn: (d: DayData) => DayData) => { live.current.days = fn(live.current.days); setDays(live.current.days); return store.saveDays(live.current.days).then(report); };
  const writeFolders = (ids: AreaId[]) => { live.current.folders = ids; setFolders(ids); return store.saveFolders(ids).then(report); };
  const writePush = (fn: (d: PushData | null) => PushData | null) => { live.current.push = fn(live.current.push ?? null) ?? undefined; setPushData(live.current.push ?? null); return savePush(live.current.push ?? null).then(report); };
  const setPref = (x: Partial<Prefs>) => setPrefs((o) => { const n = { ...o, ...x }; store.savePrefs(n); return n; });
  const writeName = (n: string) => { setName(n); return store.saveName(n).then(report); };
  const keepPhotos = (add: Record<string, string>) => {
    live.current.photos = { ...live.current.photos, ...add };
    setPhotos(live.current.photos);
    return Promise.all(Object.keys(add).map((id) => savePhoto(id, add[id]))).then((r) => report(r.every(Boolean)));
  };
  const addPhoto = async () => { const data = await pickPhoto(); if (!data) return null; const id = uid(); await keepPhotos({ [id]: data }); return id; };

  /* ---------- Abgleich mit den anderen Geräten ---------- */
  const shared = (): Shared => { const { photos: _, settings: s, ...rest } = live.current; return { ...rest, settings: s ?? emptySettings() }; };
  /** Übernimmt einen neuen Stand. Geschrieben und neu gezeichnet wird nur, was sich geändert hat. */
  const take = async (n: Shared): Promise<boolean> => {
    const l = live.current, other = (k: keyof Shared) => text(l[k]) !== text(n[k]), jobs: Promise<boolean>[] = [];
    if (other('settings')) { l.settings = n.settings; setSettings(n.settings); jobs.push(store.saveSettings(n.settings).then(report)); }
    const list: Months = {};
    for (const k of new Set([...Object.keys(l.months), ...Object.keys(n.months)])) if (text(l.months[k] ?? []) !== text(n.months[k] ?? [])) list[k] = n.months[k] ?? [];
    if (Object.keys(list).length) jobs.push(writeMonths(list));
    if (other('habits')) jobs.push(writeHabits(() => n.habits));
    if (other('goals')) jobs.push(writeGoals(() => n.goals));
    if (other('calendar')) jobs.push(writeCalendar(() => n.calendar));
    if (other('tasks')) jobs.push(writeTasks(() => n.tasks));
    if (other('plans')) jobs.push(writePlans(() => n.plans));
    if (other('vision')) jobs.push(writeVision(() => n.vision));
    if (other('money')) jobs.push(writeMoney(() => n.money));
    if (other('timer')) jobs.push(writeTimer(() => n.timer));
    if (other('items')) jobs.push(writeItems(() => n.items));
    if (other('days')) jobs.push(writeDays(() => n.days));
    if (other('folders')) jobs.push(writeFolders(n.folders));
    if (other('push')) jobs.push(writePush(() => n.push ?? null));
    if (n.name != null && n.name !== l.name) { l.name = n.name; jobs.push(writeName(n.name)); }
    // Was auf einem anderen Gerät gelöscht wurde, kann hier nicht offen bleiben.
    const there = (r: Route) => !('id' in r) || !r.id || (r.n === 'item' ? n.items : r.n === 'task' ? n.tasks : r.n === 'plan' || r.n === 'planEdit' ? n.plans : r.n === 'billEdit' ? n.settings.fixed : r.n === 'debt' || r.n === 'debtEdit' ? n.money.debts : r.n === 'account' || r.n === 'accountEdit' ? n.money.accounts
      : r.n === 'event' || r.n === 'eventEdit' ? n.calendar.events : r.n === 'habit' || r.n === 'habitEdit' ? n.habits.habits : n.goals).some((x) => x.id === r.id);
    setStack((s) => { const i = s.findIndex((r) => !there(r)); return i < 0 ? s : i ? s.slice(0, i) : [{ n: 'home' }]; });
    return (await Promise.all(jobs)).every(Boolean);
  };
  const sync = useSync(!!settings, {
    read: shared, write: take, photo: (id) => live.current.photos[id], keepPhotos: (p) => keepPhotos(p),
    settle: async () => {
      const l = live.current;
      if (l.settings && !(await store.saveSettings(l.settings))) report(false);
      // Hat etwas nicht gepasst, zählt es erst wieder, wenn alles zusammen gespeichert ist.
      if (full.current) full.current = !(await Promise.all([
        ...Object.keys(l.months).map((k) => store.saveMonth(k, l.months[k])), store.saveHabits(l.habits), store.saveGoals(l.goals), store.saveCalendar(l.calendar), store.saveTasks(l.tasks), store.savePlans(l.plans),
        store.saveVision(l.vision), store.saveMoney(l.money), store.saveTimer(l.timer), store.saveItems(l.items), store.saveDays(l.days), store.saveFolders(l.folders), l.name == null || store.saveName(l.name),
      ])).every(Boolean);
      return !full.current;
    },
  }, [settings, months, habits, goals, calendar, tasks, plans, vision, money, timer, items, days, folders, name, photos, pushData]);
  const state = syncLine(sync);
  // Mit Abgleich erst planen, wenn einmal nachgesehen wurde: Sonst könnte hier ein alter Stand liegen.
  const firstSync = useRef(sync.at), synced = !sync.on || sync.at !== firstSync.current || !!sync.trouble;
  // Zweites Fenster derselben App: Der Stand von dort gilt auch hier.
  useEffect(() => watchStore(async () => {
    const [s, m, h, g, c, tk, pl, vi, mo, ti, na, it, dy, fo] = await Promise.all([store.loadSettings(), store.loadAllMonths(), store.loadHabits(), store.loadGoals(), store.loadCalendar(), store.loadTasks(), store.loadPlans(), store.loadVision(), store.loadMoney(), store.loadTimer(), store.loadName(), store.loadItems(), store.loadDays(), store.loadFolders()]);
    if (store.broken()) return;
    take({ settings: s ?? live.current.settings ?? emptySettings(), months: m, habits: h, goals: g, calendar: c, tasks: tk, plans: pl, vision: vi, money: mo, timer: ti, name: na, items: it, days: dy, folders: fo, push: loadPush() ?? undefined });
    const ph = await loadPhotos(); live.current.photos = { ...ph, ...live.current.photos }; setPhotos(live.current.photos);
  }), []);

  /* ---------- Buchcover ---------- */
  const [covers, setCovers] = useState<CoverState>(null);
  const coverRun = useRef(0);
  const getCovers = async () => {
    const wants = coverless(live.current.items), run = ++coverRun.current;
    if (!wants.length) return;
    let n = 0;
    setCovers({ all: wants.length, done: 0 });
    const end = (text: string) => { if (coverRun.current === run) setCovers({ text }); };
    try {
      const r = await findCovers(wants, {
        search: loadJson, load: loadPicture, stopped: () => coverRun.current !== run,
        onStep: (done) => { if (coverRun.current === run) setCovers({ all: wants.length, done }); },
        onFound: async (id, data) => {
          const pic = uid();
          // Erst das Bild sichern, dann im Buch eintragen. Ein inzwischen selbst gewähltes Bild bleibt.
          if (!(await keepPhotos({ [pic]: data }))) throw new Error(FULL);
          n++;
          await writeItems((l) => l.map((i) => (i.id === id && !i.img ? { ...i, img: pic } : i)));
        },
      });
      end(`${plural(r.found, 'Cover', 'Cover')} geholt.${r.missed.length ? ` ${r.missed.length === 1 ? `Für „${r.missed[0].title}“ war keins dabei.` : `Für ${r.missed.length} Bücher war keins dabei.`} Tippe ein Buch an und wähle „Cover suchen“ oder nimm ein eigenes Bild.` : ''}`);
    } catch (e) {
      end(`${n ? `${plural(n, 'Cover', 'Cover')} geholt, dann ging es nicht weiter. ` : ''}${e instanceof Error && e.message === FULL ? FULL : 'Open Library antwortet gerade nicht. Prüf dein Internet und versuch es später noch einmal.'}`);
    }
  };
  const stopCovers = () => { coverRun.current++; setCovers(null); };
  /** Cover zur Auswahl für ein einzelnes Buch. */
  const lookCovers = async (title: string, by: string): Promise<string[]> => {
    const ask = async (q: { title?: string; by?: string }) => choices({ title, by }, readHits(await loadJson(searchUrl(q, 30))), 6);
    let hits = await ask({ title, by });
    if (!hits.length && by) hits = await ask({ title });
    return (await Promise.all(hits.map((h) => loadPicture(coverUrl(h.cover)).catch(() => null)))).filter((x): x is string => !!x);
  };
  const addCover = async (data: string) => { const id = uid(); await keepPhotos({ [id]: data }); return id; };

  /* ---------- Zeit für mich ---------- */
  const [sounding, setSounding] = useState(false);
  // Muss direkt beim Tippen laufen, sonst erlaubt das iPhone keinen Ton.
  const runTimer = (fn: (d: TimerData) => TimerData) => {
    prepareChime(); writeTimer(fn);
    const r = live.current.timer.run;
    if (r?.end != null && prefs.ring && isPocket()) playTimer(r, { onPause: holdTimer, onPlay: () => runTimer((d) => resumeRun(d)), onState: setSounding });
  };
  const holdTimer = () => { pauseTimer(); writeTimer((d) => pauseRun(d)); };
  const startTimer = (what: string, min: number) => { stopTimer(); runTimer((d) => startRun(d, what, min)); };
  const armed = useRef(false), zettel = useRef<ReturnType<typeof dayNote>>(null);
  const finishTimer = (byHand: boolean) => {
    const old = live.current.timer, r = old.run;
    if (!r) return;
    const { data, min } = endRun(old), late = r.end == null ? 0 : Date.now() - r.end;
    writeTimer(() => data);
    // Kommt man erst viel später zurück, wäre der Klang nur ein Schreck.
    if (byHand) stopTimer(); else if (late < 20_000 && !isRinging()) playChime();
    // Kam der Timer nicht bis zum Dienst, etwa ohne Internet, meldet sich das Gerät selbst.
    if (!byHand && late < 20_000 && !armed.current && live.current.calendar.remind.timer) { const m = timerMessages(r, r.end! - 1)[1]; if (m) showNote(m, true); }
    if (min) setDone(praise(r.what, min, weekMinutes(data, todayIso()), data.goal));
  };
  const runEnd = timer.run?.end ?? null;
  useEffect(() => {
    if (runEnd == null) return;
    const id = setInterval(() => { if (isOverdue(live.current.timer.run)) finishTimer(false); }, 500);
    return () => clearInterval(id);
  }, [runEnd]);

  // Einstellungen kurz nach jeder Änderung speichern.
  useEffect(() => {
    if (!settings) return;
    const id = setTimeout(() => { store.saveSettings(settings).then(report); }, 400);
    return () => clearTimeout(id);
  }, [settings]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') {
        if (hiddenAt.current == null) hiddenAt.current = Date.now();
        // Nicht auf die 400 ms warten, falls die App gleich beendet wird.
        const l = live.current;
        if (l.settings) store.saveSettings(l.settings);
        return;
      }
      // Neu zeichnen, damit „heute“ stimmt. Hat inzwischen ein neuer Monat angefangen, dorthin springen.
      setTick((x) => x + 1);
      if (hiddenAt.current == null) return;
      const before = new Date(hiddenAt.current), d = new Date();
      if (before.getMonth() !== d.getMonth() || before.getFullYear() !== d.getFullYear()) { setVy(d.getFullYear()); setVm(d.getMonth()); }
      // Stand der Kalender auf heute, dann auf das neue Heute.
      setPos((x) => (x.date === iso(before) ? { ...x, date: iso(d) } : x));
      setDay((x) => (x === iso(before) ? iso(d) : x));
      // Nach mehr als 5 Minuten im Hintergrund wieder begrüßen: Das iPhone startet die App
      // dann oft nicht neu, sondern holt sie nur nach vorn.
      if (Date.now() - hiddenAt.current > 5 * 60_000) setWelcome(true);
      hiddenAt.current = null;
    });
    return () => sub.remove();
  }, []);

  /* ---------- Wege durch die App ---------- */
  const nav = (next: (s: Route[]) => Route[]) => { setUndo(null); setBackupMsg(null); setStack(next); };
  const push = (r: Route) => nav((s) => [...s, r]);
  const replace = (r: Route) => nav((s) => [...s.slice(0, -1), r]);
  const pop = (n = 1) => nav((s) => s.slice(0, Math.max(1, s.length - n)));
  const openTab = (n: Tab) => nav(() => [{ n }]);
  const top = stack[stack.length - 1];
  const section = sectionOf(top, pos.view), active = [...stack].reverse().reduce<SectionId | null>((a, x) => a ?? sectionOf(x, pos.view), null);
  /** Eine Seite aus dem Menü öffnen. */
  const go = (id: SectionId) => {
    setSheet(null);
    if (id === 'home' || id === 'tasks' || id === 'overview') return openTab(id);
    if (id === 'week' || id === 'month' || id === 'year') { calScroll.current = null; setPos((x) => ({ ...x, view: id })); return openTab('calendar'); }
    if (id === 'bills' || id === 'accounts') showMonth(new Date().getFullYear(), new Date().getMonth());
    if (id === 'today') setDay(todayIso());
    if (id === 'list') setQuery('');
    const next: Route = id === 'ziel' || id === 'projekt' || id === 'lernen' || id === 'challenge' || id === 'liste' || id === 'reise' ? { n: 'plans', kind: id } : id === 'bucket' || id === 'wunsch' || id === 'buch' ? { n: 'items', list: id } : id === 'einkauf' ? { n: 'shop' } : { n: id };
    nav(() => [{ n: 'home' }, next]);
  };
  // Die Abteilung, in der man gerade ist, ist im Menü aufgeklappt.
  useEffect(() => { const g = active && groupOf(active); if (g && prefs.closed.includes(g)) setPref({ closed: prefs.closed.filter((x) => x !== g) }); }, [active]);
  // Strg K oder ⌘ K öffnet die Suche.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const on = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); setSheet((x) => (x === 'search' ? null : 'search')); } };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, []);

  // Zurück-Taste auf Android.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) { pop(); return true; }
      if (stack.length === 1 && top.n !== 'home') { openTab('home'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [stack]);

  const showMonth = (y: number, m: number) => { setVy(y); setVm(m); };
  const stepMonth = (by: number) => { const p = shiftMonth(vy, vm, by); showMonth(p.y, p.m); };

  /* ---------- Sicherung ---------- */
  // Ohne Warten aufrufen: Safari öffnet das Teilen-Menü nur direkt nach dem Tippen.
  const packed = () => JSON.stringify(makeBackup({ settings: settings ?? emptySettings(), months, habits, goals, calendar, tasks, plans, vision, money, timer, items, days, folders, name: name ?? '', photos: Object.fromEntries(Object.entries(photos).filter(([id]) => !unusedPhotos([id], plans, vision, items).length)) }));
  const doExport = () => {
    if (!settings) return;
    exportFile(packed(), backupFileName())
      .then((ok) => {
        if (!ok) return;
        const d = new Date().toISOString();
        setLastBackup(d);
        store.saveLastBackup(d);
        setBackupMsg({ text: 'Sicherung gespeichert.' });
      })
      .catch(() => setBackupMsg({ text: 'Die Sicherung hat nicht geklappt.', error: true }));
  };

  /** Hier steht noch nichts, etwa weil die App gerade neu auf dem Home-Bildschirm liegt. */
  const blank = !!settings && !budgetSet(settings) && ![calendar.events, habits.habits, goals, tasks, plans, vision, items, money.debts, money.accounts, Object.keys(days.days), ...Object.values(months)].some((l) => l.length);
  /** Nimmt den Inhalt einer Sicherung oder eines Ausbildungsplans auf. */
  const takeIn = async (text: string) => {
    let json: unknown = null;
    try { json = JSON.parse(text); } catch {}
    if (isPlanFile(json)) {
      setBackupMsg(null);
      setPlan(parsePlanFile(json));
      return;
    }
    const b = parseBackup(text), what = describeBackup(b);
    if (!blank && !(await confirm(
      'Daten übernehmen?',
      `Vom ${fmtDate(b.exported)}: ${what}. ` +
        `${budgetSet(b.settings) ? 'Dein Budget wird durch das von dort ersetzt. Alles andere' : 'Alles'} kommt zu dem dazu, was hier schon steht. Doppelt gibt es danach nichts.`,
      'Übernehmen',
    ))) return;
    const done = [await keepPhotos(b.photos), await take(combine(shared(), b))];
    if (!done.every(Boolean)) throw new Error(FULL);
    if (!loadLink()) store.healed();
    if (live.current.name == null) await writeName('');
    setBackupMsg({ text: `Übernommen: ${what}.` });
  };
  const failed = (e: unknown) => setBackupMsg({ text: e instanceof Error ? e.message : 'Die Daten ließen sich nicht einlesen.', error: true });
  const doImport = async () => {
    try {
      const text = await pickFile();
      if (text != null) await takeIn((await unwrap(text)) ?? text);
    } catch (e) { failed(e); }
  };
  /** Text aus der Zwischenablage. false: Es ist nichts aus dieser App. */
  const doPaste = async (text: string): Promise<boolean> => {
    setBackupMsg(null);
    try {
      const json = await unwrap(text);
      if (json == null) return false;
      await takeIn(json);
    } catch (e) { failed(e); }
    return true;
  };

  const savePlan = async (f: PlanFile) => {
    if (!(await writeCalendar((c) => applyPlan(c, f)))) return false;
    if (f.name && !name) await writeName(f.name);
    setBackupMsg({ text: `Ausbildungsplan eingetragen: ${plural(f.events.length, 'Eintrag', 'Einträge')}.` });
    return true;
  };

  /* ---------- Termine ---------- */
  const minute = nowMinute();
  const entries = useMemo(() => allEntries(months), [months]);
  const balance = useMemo(() => balances(money.accounts, money.moves, entries, today), [money, entries, today]);
  /** Welche Rechnungen dran sind und was diesen Monat noch kommt, je Konto. */
  const billsLeft = useMemo(() => (settings ? openPerAccount(settings, money, today) : {}), [settings, money, today]);
  const cash = money.accounts.length ? money.accounts.reduce((a, x) => a + balance[x.id], 0) : null;
  const banks = useMemo(() => labelled(money.accounts), [money.accounts]);
  // Der Gehaltsplan braucht alles zusammen: Budget, Rechnungen, Konten, Sparziele und Ausgaben.
  const salary = useMemo(() => (settings ? salaryPlan({ settings, money, goals, entries, balance, today }) : null), [settings, money, goals, entries, balance, today]);
  const bankName = (id?: string) => banks.find((a) => a.id === id)?.name ?? '';
  const paid = useMemo(() => paidKeys(entries), [entries]);
  const monthEnd = iso(new Date(now.getFullYear(), now.getMonth() + 1, 0, 12));
  // Berufsschule und Praxiseinsatz stehen als Zeile am Tag, nicht als einzelne Termine.
  const dated = useMemo(() => calendar.events.filter((e) => e.art !== 'schule' && e.art !== 'einsatz'), [calendar.events]);
  const derived = useMemo(() => (settings ? derive({ tasks, plans, settings, money, show: calendar.show, today }) : []), [tasks, plans, settings, money, calendar.show, today]);
  const trips = useMemo(() => derive({ tasks: [], plans, settings: emptySettings(), money: emptyMoney(), show: { ...calendar.show, plans: true }, today }), [plans, today]);
  const near = useMemo(() => occurrences([...dated, ...trips], today, plusDays(today, 13)), [dated, trips, today]);
  const planned = useMemo(() => plannedCost(occurrences(calendar.events, today, monthEnd).filter((o) => o.start >= today), paid), [calendar.events, today, monthEnd, paid]);
  const ahead = near.filter((o) => !isOver(o, today, minute));
  // Der Urlaub steht heute als Überschrift da, nicht noch einmal als Termin.
  const todays = near.filter((o) => o.start <= today && lastDay(o) >= today && o.ev.art !== 'urlaub');
  const open = todays.filter((o) => !isOver(o, today, minute));
  // Für die Begrüßung: am liebsten der nächste mit Uhrzeit, der noch nicht angefangen hat.
  const first = open.find((o) => o.start === today && o.ev.from != null && o.ev.from >= minute) ?? open[0];
  const greet = !first ? null
    : (open.length > 1 ? `Heute noch ${open.length} Termine, als Nächstes ` : 'Heute: ') + first.ev.title
      + (first.start === today && first.ev.from != null && first.ev.from >= minute ? ` um ${clock(first.ev.from)} Uhr.` : '.');
  const stages = useMemo(() => phases(calendar), [calendar]);
  const school = useMemo(() => new Set(schoolDays(calendar)), [calendar]);
  const kind = dayKind(calendar, stages, school, today);
  const work = useMemo(() => workDay(calendar, stages, school, today), [calendar, stages, school, today]);
  const change = notices(stages).filter((n) => n.date === today).map((n) => n.title);
  const due = useMemo(() => (settings ? dues({ tasks, settings, money, remind: calendar.remind, today }) : []), [tasks, settings, money, calendar.remind, today]);
  const unhanded = useMemo(() => pending(reminders(calendar, today, nowMinute(), 'abend', due), calendar), [calendar, due, today, Math.floor(minute / 15)]);
  // Mitteilungen: Der Plan wird jede Stunde weitergeschoben, solange die App offen ist.
  const next = useMemo(() => (settings ? messages(calendar, due, new Date()) : []), [!!settings, calendar, due, today, Math.floor(minute / 60)]);
  const push_ = usePush(!!settings, synced, pushData, writePush, next, calendar.remind.timer ? timer.run : null);
  useDayNote(prefs.note && push_.on, zettel);
  // Erinnern ohne Internet: Die App bleibt wach und meldet sich selbst. Der Ton muss direkt beim Tippen starten, auch vor der Frage nach der Erlaubnis.
  const guard = useGuard(next, push_.on);
  const guardOn = async () => {
    const on = startGuard(next), ask = permission() === 'granted' ? 'granted' : askPermission();
    if (!(await on)) setNotice('Das hat gerade nicht geklappt. Tippe bitte noch einmal.'); else if ((await ask) !== 'granted') { stopGuard(); setNotice('Ohne deine Erlaubnis darf der Planer sich nicht melden.'); }
  };
  // Meldet sich der Timer von selbst, darf das Handy den Bildschirm ausmachen.
  armed.current = push_.armed;
  useEffect(() => { keepAwake(runEnd != null && !((push_.armed || sounding) && isPocket())); }, [runEnd, push_.armed, sounding]);
  // Auch was gerade ausgeschaltet ist, bleibt als übergeben gemerkt.
  const handed = (is: (id: string) => boolean) => writeCalendar((c) => { const all = reminders(c, today, minute, 'abend', settings ? dues({ tasks, settings, money, remind: { tasks: true, bills: true }, today }) : []); return markHanded(c, all.filter((i) => is(i.id)), all); });
  const advice = advise(todays, today, minute);
  const openEvent = (o: Occ) => {
    const [from, id] = o.ev.id.split(':');
    if (!o.ev.kind) push({ n: 'event', id: o.ev.id, at: o.start });
    else if (from === 'task') push({ n: 'task', id });
    else if (from === 'plan') push({ n: 'plan', id });
    else if (from === 'debt') push({ n: 'debt', id });
    else openBills(o.start);
  };
  const openBills = (day: string) => { showMonth(+day.slice(0, 4), +day.slice(5, 7) - 1); push({ n: 'bills' }); };
  const openArea = (id: AreaId) => {
    if (id === 'calendar' || id === 'tasks' || id === 'overview') return openTab(id);
    if (id === 'bills') return openBills(today);
    if (id === 'bucket' || id === 'wunsch' || id === 'buch') return push({ n: 'items', list: id });
    if (id === 'training' || id === 'goals' || id === 'habits' || id === 'timer' || id === 'vision') return push({ n: id });
    push({ n: 'plans', kind: id });
  };

  const openAccount = (id: string) => { showMonth(+today.slice(0, 4), +today.slice(5, 7) - 1); push({ n: 'account', id }); };
  const pay = (key: string) => writeMoney((m) => (live.current.settings ? payBill(live.current.settings, m, key, today) : m));
  const pauseBill = (id: string, key: string, off: boolean) => writeMoney((m) => setOff(m, id, key, off));
  /** Alle Rechnungen und Raten, die noch kein Konto haben, gehen künftig von diesem ab. */
  const assign = (acc: string) => { setSettings((x) => x && { ...x, fixed: x.fixed.map((r) => (r.acc ? r : { ...r, acc })) }); writeMoney((m) => ({ ...m, debts: m.debts.map((d) => (d.acc ? d : { ...d, acc })) })); };
  /** Wechselt eine Rechnung oder Rate das Konto, kann mitkommen, was in den letzten Wochen schon abgebucht wurde. */
  const moveBooked = async (id: string, name: string, acc?: string) => {
    const l = acc ? bookedElsewhere(live.current.money, id, acc, today) : [], ids = l.map((x) => x.id);
    if (!l.length || !(await confirm('Auch die letzte Zahlung ändern?', `„${name}“ vom ${l.map((x) => shortDay(x.date).slice(4)).join(' und ')} ist schon von ${bankName(l[0].acc) || 'einem anderen Konto'} abgebucht. Soll das auch auf ${bankName(acc)} wechseln? Mit „Abbrechen“ gilt das neue Konto erst ab der nächsten Zahlung.`, 'Ändern'))) return;
    writeMoney((m) => ({ ...m, moves: m.moves.map((x) => (ids.includes(x.id) ? { ...x, acc: acc! } : x)) }));
  };
  const openTarget = (x: Target) => {
    setSheet(null);
    if (x.to === 'section') return go(x.id);
    if (x.to === 'occ') return openEvent(x.o);
    if (x.to === 'entry') return push({ n: 'entry', old: { entry: x.e } });
    if (x.to === 'move') return push({ n: 'entry', old: { move: x.m } });
    if (x.to === 'account') return openAccount(x.id);
    if (x.to === 'item') { const i = items.find((y) => y.id === x.id); return i && push({ n: 'item', list: i.list, id: i.id }); }
    push(x.to === 'bill' ? { n: 'billEdit', id: x.id } : { n: x.to, id: x.id });
  };
  const addNew = (what: Add) => push(what === 'termin' ? { n: 'eventEdit', date: today } : what === 'aufgabe' ? { n: 'task', date: today } : what === 'einkauf' ? { n: 'shop' } : what === 'ausgabe' ? { n: 'entry' } : what === 'ziel' ? { n: 'planEdit', kind: 'ziel' } : { n: 'item', list: what });

  if (!settings || !(fonts || fontError || late)) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={t.accent} />
      </View>
    );
  }

  const list = months[mkey(vy, vm)] ?? [];
  const canNext = vy < now.getFullYear() || (vy === now.getFullYear() && vm < now.getMonth());
  const noticeEl = notice ? <Notice text={notice} onClose={() => setNotice(null)} /> : null;
  const habitsNow = todayState(habits, today);
  const openTasks = openNow(tasks, today);
  const billsNow = occurrences(due.filter((e) => e.kind === 'bill' || e.kind === 'debt'), today, today).map((o) => o.ev.title);
  zettel.current = dayNote(today, open.filter((o) => !o.ev.kind && (o.start === today || o.ev.from != null)).map((o) => o.ev), openTasks.map((x) => x.task.title), billsNow);
  const jobGroup = work?.kind === 'schule' ? 'Berufsschule' : 'Arbeit';
  const rates = ratesPerMonth(money.debts, today);
  const thisMonth = calc(settings, months[today.slice(0, 7)] ?? [], now.getFullYear(), now.getMonth(), now);
  const bills = billsIn(settings, money, today.slice(0, 7));
  const openBillCount = bills.filter((b) => !b.paid).length;
  const noPush = !!pushData && push_.can === 'ja' && !push_.on;
  const openBell = () => push({ n: 'push' });
  const soon = next.find((m) => m.at - Date.now() < 24 * 3_600_000);
  const hint = guard.state !== 'aus' ? <Strip text={guard.state === 'an' ? 'Ich erinnere dich, auch ohne Internet.' : 'Das Erinnern ohne Internet ist angehalten.'} action="Ansehen" onPress={openBell} />
    : !guard.online && isPocket() && push_.can === 'ja' && !push_.blocked && soon ? <Strip text="Du bist offline. Ich kann dich trotzdem erinnern." action="Ansehen" onPress={openBell} />
    : <ReminderHint items={pushData ? [] : unhanded} off={noPush} onPress={openBell} />;

  /** Kurze Angabe unter den Ordnern. */
  const notes = (): Partial<Record<AreaId, string>> => {
    const of = (k: Kind) => sortPlans(plans, k, today), active = (k: Kind) => of(k).filter((x) => !isReached(x)).length;
    const trip = of('reise').find((x) => x.start && (x.end ?? x.start) >= today), run = of('challenge').find((x) => !isReached(x));
    const some = (n: number, one: string, many: string) => (n ? plural(n, one, many) : undefined);
    const week = weekMinutes(timer, today);
    return {
      calendar: open.length ? `${open.length} heute` : undefined,
      training: kind ? { schule: 'Berufsschule', arbeit: 'Arbeit', urlaub: 'Urlaub' }[kind.kind] : undefined,
      tasks: some(openTasks.length, 'offen', 'offen'),
      overview: thisMonth.budget ? `${euro(thisMonth.rest)}` : undefined,
      bills: some(openBillCount, 'offen', 'offen'),
      goals: goals.length ? euro(goals.reduce((a, g) => a + saved(g), 0)) : undefined,
      ziel: some(active('ziel'), 'Ziel', 'Ziele'),
      habits: habitsNow.due ? `${habitsNow.done} von ${habitsNow.due}` : undefined,
      timer: week ? minutes(week) : undefined,
      vision: some(vision.length, 'Bild', 'Bilder'),
      reise: trip ? countdown(trip, today) : undefined,
      projekt: some(active('projekt'), 'Projekt', 'Projekte'),
      lernen: some(active('lernen'), 'Thema', 'Themen'),
      challenge: run ? `Tag ${run.ticks.length} von ${run.days}` : undefined,
      liste: some(of('liste').length, 'Liste', 'Listen'),
      bucket: items.some((i) => i.list === 'bucket') ? `${items.filter((i) => i.list === 'bucket' && i.state === 2).length} von ${items.filter((i) => i.list === 'bucket').length}` : undefined,
      wunsch: some(items.filter((i) => i.list === 'wunsch' && i.state !== 2).length, 'Wunsch', 'Wünsche'),
      buch: some(items.filter((i) => i.list === 'buch' && i.state === 2).length, 'gelesen', 'gelesen'),
    };
  };
  const reserve = (what: string, min: number, at: number) => {
    const d: Draft = { title: what ? `Zeit für mich: ${what}` : 'Zeit für mich', cat: 'freizeit', start: today, end: today, from: at, to: at + min, rule: null, place: '', note: '', cost: 0, env: null };
    writeCalendar((c) => ({ ...c, events: addEvent(c.events, d) }));
    setDone(`Ich habe dir ${clock(at)} bis ${clock(at + min)} Uhr im Kalender freigehalten.`);
  };
  const remove = async (title: string, text: string, fn: () => void, back = 2) => { if (await confirm(title, text, 'Löschen')) { pop(back); fn(); } };

  const dropEntry = (e: Entry) => { const k = e.date.slice(0, 7); writeMonths({ [k]: (live.current.months[k] ?? []).filter((x) => x.id !== e.id) }); };
  /** Gehört eine Umbuchung aus dem Gehaltsplan zu einem Sparziel, ändert sich dort die Einzahlung mit. */
  const matchGoal = (id: string, to: { amount: number; date: string } | null) => {
    const k = id.replace(/~\d+$/, '');
    if (isShared(k) && live.current.goals.some((g) => g.moves.some((x) => x.id === k))) writeGoals((l) => l.map((g) => (g.moves.some((x) => x.id === k) ? { ...g, moves: to ? g.moves.map((x) => (x.id === k ? { ...x, ...to } : x)) : g.moves.filter((x) => x.id !== k) } : g)));
  };
  /** Löscht eine Buchung, bei einer Überweisung über mehrere Konten alle Schritte. */
  const dropMove = (y: Move) => { matchGoal(y.id, null); return writeMoney((m) => { const gone = legsOf(m.moves, y).map((x) => x.id); return { ...m, moves: m.moves.filter((x) => !gone.includes(x.id)) }; }); };
  /** Speichert eine Ausgabe oder eine Buchung. Aus dem einen kann beim Ändern auch das andere werden. */
  const saveBooking = (b: Booking, old?: Booking) => {
    const { entry: e, move } = b, ek = (e ?? move!).date.slice(0, 7), cur = live.current.months;
    if (e) { writeMonths(old?.entry ? replaceEntry(cur, old.entry, e) : { [ek]: [...(cur[ek] ?? []), e] }); if (old?.move) dropMove(old.move); }
    else {
      const legs = b.legs ?? [move!], keep = legs.map((x) => x.id);
      writeMoney((m) => { const gone = old?.move ? legsOf(m.moves, old.move).map((x) => x.id).filter((id) => !keep.includes(id)) : []; return { ...m, moves: legs.reduce((l, x) => putIn(l, x), m.moves.filter((x) => !gone.includes(x.id))) }; });
      if (old?.entry) dropEntry(old.entry);
      if (old?.move) matchGoal(old.move.id, move!.to ? { amount: Math.abs(move!.amount), date: move!.date } : null);
    }
    const [y, m] = ek.split('-').map(Number), from = stack[stack.length - 2]?.n;
    showMonth(y, m - 1);
    // Aus dem Kalender, einem Termin oder einem Konto heraus geht es dorthin zurück.
    // Beim Gehalt kommt immer die Bestätigung, von dort geht es zum Verteilen.
    if (old || e?.ev || stack[0].n === 'calendar' || ((from === 'account' || from === 'accounts') && !(move && isSalary(settings, move)))) pop(); else { setLast(b); replace({ n: 'saved' }); }
  };

  const shop = shopOf(plans), inShop = (fn: (y: Plan) => Plan) => writePlans((l) => { const x = shopOf(l); return x ? l.map((y) => (y.id === x.id ? fn(y) : y)) : l; });
  const shopping: ShopActions = { onAdd: (list) => { writePlans((l) => addThings(l, list)); }, onStep: (id) => { inShop((y) => toggleStep(y, id)); }, onClear: () => { inShop(clearThings); } };
  const shopScreen = () => <ShopScreen shop={shop} notice={noticeEl} {...shopping} onRemove={(id) => inShop((y) => ({ ...y, steps: y.steps.filter((z) => z.id !== id) }))} onBack={() => pop()} />;

  const screen = (): React.ReactNode => {
    switch (top.n) {
      case 'setup':
        return (
          <SetupScreen
            settings={settings}
            rates={rates}
            onChange={setSettings}
            onDone={() => { store.saveSettings(settings).then(report); pop(); }}
            onBills={() => openBills(today)}
            accounts={banks}
            onAccount={(row, acc) => { setSettings((x) => x && { ...x, fixed: x.fixed.map((r) => (r.id === row.id ? { ...r, acc } : r)) }); moveBooked(row.id, row.name.trim() || 'Ohne Namen', acc); }}
          />
        );
      case 'home':
        return (
          <HomeScreen
            name={name}
            today={today}
            minute={minute}
            notice={noticeEl}
            hint={hint}
            assistant={
              <AssistantCard
                today={today}
                minute={minute}
                memo={say}
                onShop={(list) => {
                  const old = shopOf(live.current.plans), had = new Map(old?.steps.map((x) => [x.id, x.done]));
                  shopping.onAdd(list);
                  return () => { if (old) inShop((y) => ({ ...y, steps: y.steps.filter((x) => had.has(x.id) || !list.includes(x.text)).map((x) => (had.get(x.id) && list.some((z) => z.toLowerCase() === x.text.toLowerCase()) ? { ...x, done: true } : x)) })); else writePlans((l) => l.filter((x) => x.id !== SHOP)); };
                }}
                onSave={(list) => {
                  const events = list.filter((x) => x.said.what !== 'aufgabe' && x.start).map((x) => newEvent(toDraft(x.said, x.start!))), added = list.filter((x) => x.said.what === 'aufgabe').map((x) => newTask(toTask(x.said, x.start)));
                  const ids = new Set([...events, ...added].map((x) => x.id));
                  if (events.length) writeCalendar((c) => ({ ...c, events: [...c.events, ...events] }));
                  if (added.length) writeTasks((l) => [...l, ...added]);
                  return () => {
                    if (events.length) writeCalendar((c) => ({ ...c, events: c.events.filter((e) => !ids.has(e.id)) }));
                    if (added.length) writeTasks((l) => l.filter((x) => !ids.has(x.id)));
                  };
                }}
                onDetail={(x) => (x.said.what === 'aufgabe' ? push({ n: 'task', draft: toTask(x.said, x.start) }) : push({ n: 'eventEdit', date: x.start ?? today, draft: toDraft(x.said, x.start ?? today) }))}
              />
            }
            work={work}
            change={change}
            holiday={calendar.show.holidays ? holiday(today, calendar.land) : undefined}
            events={todays}
            tasks={openTasks}
            later={openNext(tasks, today)}
            bills={bills.filter((b) => !b.paid && b.date && b.date <= today)}
            shop={shop}
            shopping={shopping}
            habits={{ any: habits.habits.length > 0, due: habitsNow.due, done: habitsNow.done, list: habits.habits.filter((h) => isDue(h, today)).map((h) => { const d = doneDays(habits, h.id); return { id: h.id, name: h.name, icon: h.icon, on: d.has(today), row: streak(h, d, today) }; }) }}
            onHabit={(id) => writeHabits((d) => toggleDay(d, id, today))}
            budget={thisMonth}
            soon={ahead.filter((o) => o.start > today)}
            advice={advice}
            timer={timer}
            notes={notes()}
            onName={writeName}
            onSettings={() => push({ n: 'settings' })}
            onMove={blank && !sync.on ? () => push({ n: 'move' }) : undefined}
            onOpen={openEvent}
            onTask={(id, day) => writeTasks((l) => toggleTask(l, id, day))}
            onOpenTask={(id) => push({ n: 'task', id })}
            onNewTask={(group) => push({ n: 'task', date: today, group })}
            onTasks={(side) => { setTaskSide(side); openTab('tasks'); }}
            onNewJob={() => push({ n: 'eventEdit', date: today, school: true })}
            onVacation={() => { const e = calendar.events.find((x) => x.art === 'urlaub' && x.start <= today && today <= x.end); if (e) push({ n: 'event', id: e.id, at: e.start }); }}
            cash={cash}
            salary={salary?.pay && !salary.done.length && salary.sum ? salary.rest : null}
            onPaid={pay}
            folders={folders}
            onFolders={writeFolders}
            onArea={openArea}
            onStart={(min) => { startTimer('', min); push({ n: 'timer' }); }}
            onReserve={() => advice.at != null && reserve('', advice.min, advice.at)}
            onGo={go}
            onAdd={addNew}
            photos={photos}
            trip={sortPlans(plans, 'reise', today).find((x) => x.start && (x.end ?? x.start) >= today)}
            onTrip={(id) => push({ n: 'plan', id })}
            reading={items.filter((i) => i.list === 'buch' && i.state === 1)}
            onItem={(id) => push({ n: 'item', list: 'buch', id })}
          />
        );
      case 'today':
        return (
          <TodayScreen
            date={day}
            onDate={setDay}
            data={calendar}
            derived={derived}
            days={days}
            habits={habits}
            settings={settings}
            money={money}
            tasks={tasks}
            today={today}
            budget={thisMonth}
            notice={noticeEl}
            hint={hint}
            onDays={writeDays}
            onOpen={openEvent}
            onNew={(date, min) => push({ n: 'eventEdit', date, minute: min })}
            onTask={(id, d) => writeTasks((l) => toggleTask(l, id, d))}
            onOpenTask={(id) => push({ n: 'task', id })}
            onNewTask={(date) => push({ n: 'task', date })}
            onQuick={(title, date) => writeTasks((l) => [...l, newTask({ title, date })])}
            onCatchUp={() => writeTasks((l) => catchUp(l, today))}
            onPaid={pay}
            onOpenBill={(b) => push(b.kind === 'debt' ? { n: 'debt', id: b.id } : { n: 'billEdit', id: b.id, month: b.key.slice(-7) })}
            onHabit={(id, date) => writeHabits((d) => toggleDay(d, id, date))}
            onSpend={(date) => push({ n: 'entry', draft: { date } })}
            onBack={() => pop()}
          />
        );
      case 'items':
        return (
          <ItemsScreen
            list={top.list}
            items={items}
            lists={plans}
            photos={photos}
            today={today}
            notice={noticeEl}
            onBack={() => pop()}
            onOpen={(id) => push({ n: 'item', list: top.list, id })}
            onNew={() => push({ n: 'item', list: top.list })}
            onQuick={(text) => writeItems((l) => [...l, newItem({ list: top.list, ...splitItem(top.list, text) })])}
            onTick={(id) => writeItems((l) => tick(l, id, today))}
            onImport={(rows) => writeItems((l) => takeOver(l, top.list, rows).items)}
            covers={covers}
            onCovers={CAN_LOAD && top.list === 'buch' ? getCovers : undefined}
            onStopCovers={stopCovers}
          />
        );
      case 'item': {
        const old = items.find((x) => x.id === top.id);
        if (top.id && !old) return null;
        return (
          <ItemEditScreen
            list={top.list}
            item={old}
            series={top.list === 'buch' ? seriesOf(items) : []}
            photos={photos}
            today={today}
            onPhoto={addPhoto}
            onLook={CAN_LOAD && top.list === 'buch' ? lookCovers : undefined}
            onCover={addCover}
            onCancel={() => pop()}
            onSave={(d) => { writeItems((l) => (old ? l.map((x) => (x.id === old.id ? { ...x, ...d } : x)) : [...l, newItem(d)])); pop(); }}
            onDelete={old ? () => remove(`${LISTS[old.list].one} löschen?`, `„${old.title}“ wird gelöscht.`, () => writeItems((l) => l.filter((x) => x.id !== old.id)), 1) : undefined}
          />
        );
      }
      case 'push':
        return (
          <PushScreen
            push={push_}
            next={guard.left()}
            remind={calendar.remind}
            today={today}
            synced={sync.on}
            handed={Object.keys(calendar.handed).length > 0}
            notice={noticeEl}
            onRemind={(remind) => writeCalendar((c) => ({ ...c, remind }))}
            onCalendar={() => setSheet('remind')}
            guard={isPocket() ? { state: guard.state, onStart: guardOn, onStop: stopGuard, note: prefs.note, onNote: (note) => setPref({ note }) } : null}
            onSync={sync.can && !sync.on ? () => push({ n: 'sync' }) : undefined}
            onBack={() => pop()}
          />
        );
      case 'move':
        return (
          <MoveScreen
            blank={blank}
            notice={noticeEl}
            backup={{ last: lastBackup, msg: backupMsg, onExport: doExport, onImport: doImport }}
            pack={() => wrap(packed())}
            onText={doPaste}
            onSync={sync.can && !sync.on ? () => push({ n: 'sync' }) : undefined}
            onBack={() => pop()}
            onHome={() => openTab('home')}
          />
        );
      case 'sync': return <SyncScreen sync={sync} notice={noticeEl} onBack={() => pop()} />;
      case 'settings':
        return (
          <SettingsScreen
            sync={sync.can ? { on: sync.on, line: state, bad: !!sync.trouble && !['offline', 'busy', 'other'].includes(sync.trouble) } : null}
            onSync={() => push({ n: 'sync' })}
            onMove={() => push({ n: 'move' })}
            name={name ?? ''}
            land={calendar.land}
            notice={noticeEl}
            backup={{ last: lastBackup, msg: backupMsg, onExport: doExport, onImport: doImport }}
            onBack={() => pop()}
            onName={writeName}
            onLand={(land) => writeCalendar((c) => ({ ...c, land }))}
            onBudget={() => push({ n: 'setup' })}
            onRemind={openBell}
            pushOn={push_.on}
            look={prefs.look}
            onLook={(look) => setPref({ look })}
          />
        );
      case 'training':
        return (
          <TrainingScreen
            cal={calendar}
            today={today}
            notice={noticeEl}
            hint={hint}
            msg={backupMsg}
            onBack={() => pop()}
            onOpen={openEvent}
            onNew={() => push({ n: 'eventEdit', date: today, school: true })}
            onImport={doImport}
            onRemind={() => setSheet('remind')}
            onCalendar={() => { setPos((x) => ({ ...x, view: x.view === 'year' ? 'year' : 'month', cal: 'ausbildung' })); openTab('calendar'); }}
            onVacation={() => setSheet('vacation')}
          />
        );
      case 'timer':
        return (
          <TimerScreen
            data={timer}
            today={today}
            advice={advice}
            notice={noticeEl}
            onBack={() => pop()}
            onStart={startTimer}
            onPause={holdTimer}
            onResume={() => runTimer((d) => resumeRun(d))}
            onEnd={() => finishTimer(true)}
            onReserve={reserve}
            onChange={(d) => writeTimer(() => d)}
            ring={isPocket() ? { on: prefs.ring, sounding, onChange: (ring) => setPref({ ring }) } : null}
            alert={{ on: push_.armed, pocket: isPocket(), onSetup: push_.can === 'nein' || (push_.on && calendar.remind.timer) ? undefined : () => push({ n: 'push' }) }}
          />
        );
      case 'tasks':
        return (
          <TasksScreen
            tasks={tasks}
            today={today}
            notice={<>{noticeEl}{hint}</>}
            onToggle={(id, day) => writeTasks((l) => toggleTask(l, id, day))}
            onOpen={(id) => push({ n: 'task', id })}
            onQuick={(title, group) => writeTasks((l) => [...l, newTask({ title, date: today, ...(group ? { group } : {}) })])}
            onCatchUp={(side) => writeTasks((l) => catchUp(l, today, side))}
            onClearDone={(side) => writeTasks((l) => clearDone(l, side))}
            onNew={(side) => push({ n: 'task', date: today, group: side === 'job' ? jobGroup : undefined })}
            split={stages.length > 0 || tasks.some(isWorkTask)}
            job={jobGroup}
            side={taskSide}
            onSide={setTaskSide}
          />
        );
      case 'task': {
        const old = tasks.find((x) => x.id === top.id);
        if (top.id && !old) return null;
        return (
          <TaskEditScreen
            task={old}
            date={top.date ?? null}
            group={top.group}
            draft={top.draft}
            today={today}
            onCancel={() => pop()}
            onSave={(d) => {
              // Wird aus einer einmaligen Aufgabe eine Serie oder umgekehrt, fängt das Abhaken neu an.
              writeTasks((l) => putIn(l, old ? { ...old, ...d, title: d.title.trim(), done: !old.rule === !d.rule ? old.done : [] } : newTask(d)));
              if (top.draft) say.current = '';
              pop();
            }}
            onDelete={old ? () => remove('To-Do löschen?', `„${old.title}“ wird gelöscht.`, () => writeTasks((l) => l.filter((x) => x.id !== old.id)), 1) : undefined}
          />
        );
      }
      case 'shop': return shopScreen();
      case 'plans':
        if (top.kind === 'reise') return <TripsScreen plans={plans} photos={photos} today={today} notice={noticeEl} onBack={() => pop()} onOpen={(id) => push({ n: 'plan', id })} onNew={() => push({ n: 'planEdit', kind: 'reise' })} />;
        return <PlansScreen kind={top.kind} plans={plans} photos={photos} today={today} notice={noticeEl} onBack={() => pop()} onOpen={(id) => push({ n: 'plan', id })} onNew={() => push({ n: 'planEdit', kind: top.kind })} />;
      case 'plan': {
        const x = plans.find((y) => y.id === top.id);
        if (!x) return null;
        if (x.id === shop?.id) return shopScreen();
        const change = (fn: (y: Plan) => Plan) => writePlans((l) => l.map((y) => (y.id === x.id ? fn(y) : y)));
        if (x.kind === 'reise') {
          return (
            <TripScreen
              plan={x}
              photos={photos}
              today={today}
              notice={noticeEl}
              onBack={() => pop()}
              onEdit={() => push({ n: 'planEdit', kind: 'reise', id: x.id })}
              onStep={(id) => change((y) => toggleStep(y, id))}
              onAdd={(text) => change((y) => ({ ...y, steps: [...y.steps, newStep(text)] }))}
              onRemove={(id) => change((y) => ({ ...y, steps: y.steps.filter((z) => z.id !== id) }))}
              onCost={(text, amount, cat) => change((y) => ({ ...y, costs: [...y.costs, newCost(text, amount, cat)] }))}
              onDropCost={(id) => change((y) => ({ ...y, costs: y.costs.filter((z) => z.id !== id) }))}
              onPhoto={async () => { const id = await addPhoto(); if (id) change((y) => ({ ...y, pics: [...y.pics, id] })); }}
              onDropPhoto={(id) => change((y) => ({ ...y, pics: y.pics.filter((z) => z !== id) }))}
              onCover={(img) => change((y) => ({ ...y, img }))}
            />
          );
        }
        return (
          <PlanScreen
            plan={x}
            photo={x.img ? photos[x.img] : undefined}
            today={today}
            notice={noticeEl}
            onBack={() => pop()}
            onEdit={() => push({ n: 'planEdit', kind: x.kind, id: x.id })}
            onStep={(id) => change((y) => toggleStep(y, id))}
            onAdd={(text) => change((y) => ({ ...y, steps: [...y.steps, newStep(text)] }))}
            onRemove={(id) => change((y) => ({ ...y, steps: y.steps.filter((z) => z.id !== id) }))}
            onTick={(n) => change((y) => toggleTick(y, n))}
            onDone={() => change((y) => ({ ...y, done: !y.done }))}
          />
        );
      }
      case 'planEdit': {
        const old = plans.find((y) => y.id === top.id);
        return (
          <PlanEditScreen
            kind={top.kind}
            plan={old}
            photos={photos}
            today={today}
            onPhoto={addPhoto}
            onCancel={() => pop()}
            onSave={(d) => {
              if (old) {
                writePlans((l) => l.map((y) => (y.id === old.id ? { ...y, ...d, steps: y.steps, title: d.title.trim(), note: d.note.trim(), ticks: y.ticks.filter((n) => n <= d.days) } : y)));
                return pop();
              }
              const x = newPlan(d);
              writePlans((l) => [...l, x]);
              replace({ n: 'plan', id: x.id });
            }}
            onDelete={old ? () => remove(`${KINDS[old.kind].one} löschen?`, `„${old.title}“ wird mit allem darin gelöscht.`, () => writePlans((l) => l.filter((y) => y.id !== old.id))) : undefined}
          />
        );
      }
      case 'vision':
        return (
          <VisionScreen
            items={vision}
            photos={photos}
            notice={noticeEl}
            onBack={() => pop()}
            onPhoto={addPhoto}
            onSave={(v) => writeVision((l) => { const old = l.find((x) => x.id === v.id); return putIn(l, { id: old?.id ?? uid(), t: old?.t ?? new Date().toISOString(), text: v.text.trim(), img: v.img }); })}
            onDelete={(id) => writeVision((l) => l.filter((x) => x.id !== id))}
          />
        );
      case 'bills':
        return (
          <BillsScreen
            settings={settings}
            money={money}
            balance={balance}
            today={today}
            vy={vy}
            vm={vm}
            notice={noticeEl}
            onBack={() => pop()}
            onPrev={() => stepMonth(-1)}
            onNext={() => stepMonth(1)}
            onPaid={pay}
            onReturn={(b) => pauseBill(b.id, b.key.slice(-7), false)}
            onOpen={(b) => push(b.kind === 'debt' ? { n: 'debt', id: b.id } : { n: 'billEdit', id: b.id, month: b.key.slice(-7) })}
            onNew={() => push({ n: 'billEdit' })}
            onDebts={() => push({ n: 'debts' })}
            onAssign={assign}
          />
        );
      case 'salary': {
        if (!salary) return null;
        const main = mainIncome(settings);
        return (
          <SalaryScreen
            key={salary.key ?? 'offen'}
            plan={salary}
            accounts={banks}
            goals={goals}
            balance={balance}
            last={lastSplit(money, goals, salary.key)}
            notice={noticeEl}
            onBack={() => pop()}
            onBook={() => push({ n: 'entry', kind: 'in', draft: { what: main?.name.trim() || 'Gehalt', ...(main ? { amount: cents(main.amount) } : {}) } })}
            onIncome={(amount) => setSettings({ ...settings, income: settings.income.length ? settings.income.map((r, i) => (i ? r : { ...r, name: r.name.trim() || 'Gehalt', amount })) : [{ id: uid(), name: 'Gehalt', amount }] })}
            onReady={(key) => writeMoney((m) => togglePaid(m, key))}
            onShare={(amounts) => { const r = shareOut(salary, amounts, live.current.money, live.current.goals, today); writeMoney((m) => ({ ...m, moves: r.moves })); writeGoals(() => r.goals); }}
            onTakeBack={async () => { if (!(await confirm('Verteilung zurücknehmen?', 'Die Umbuchungen und Einzahlungen von diesem Gehalt werden aus der App gelöscht. Dein Gehalt bleibt eingetragen.', 'Zurücknehmen'))) return; const r = takeBack(salary.key, live.current.money, live.current.goals); writeMoney((m) => ({ ...m, moves: r.moves })); writeGoals(() => r.goals); }}
            onGoal={() => push({ n: 'goalEdit' })}
            onAccount={() => push({ n: 'accountEdit' })}
            onBills={() => openBills(today)}
            onBudget={() => push({ n: 'setup' })}
          />
        );
      }
      case 'accounts':
        return (
          <AccountsScreen
            settings={settings}
            accounts={banks}
            moves={money.moves}
            entries={entries}
            balance={balance}
            due={billsLeft}
            today={today}
            notice={noticeEl}
            onBack={() => pop()}
            onOpen={openAccount}
            onNew={() => push({ n: 'accountEdit' })}
            open={unassigned(settings, money, today)}
            onAssign={assign}
            onBook={(kind) => push({ n: 'entry', kind })}
            onEdit={(old) => push({ n: 'entry', old })}
          />
        );
      case 'account': {
        const a = banks.find((x) => x.id === top.id);
        return a ? (
          <AccountScreen
            key={a.id}
            account={a}
            settings={settings}
            accounts={banks}
            moves={money.moves}
            entries={entries}
            balance={balance}
            due={billsLeft}
            onBills={() => openBills(today)}
            today={today}
            vy={vy}
            vm={vm}
            canNext={canNext}
            notice={noticeEl}
            onPrev={() => stepMonth(-1)}
            onNext={() => stepMonth(1)}
            onBack={() => pop()}
            onEdit={() => push({ n: 'accountEdit', id: a.id })}
            onBook={(kind) => push({ n: 'entry', kind, draft: { acc: a.id } })}
            onLine={(old) => push({ n: 'entry', old })}
            onOpen={(id) => { const b = stack[stack.length - 2]; if (b?.n === 'account' && b.id === id) pop(); else push({ n: 'account', id }); }}
            onNewSub={() => push({ n: 'accountEdit', parent: a.id })}
          />
        ) : null;
      }
      case 'accountEdit': {
        const old = money.accounts.find((x) => x.id === top.id);
        return (
          <AccountEditScreen
            account={old}
            accounts={money.accounts}
            parent={top.parent}
            balance={old ? balance[old.id] : 0}
            onCancel={() => pop()}
            onSave={({ start, ...a }) => {
              const stand = start == null ? { start: old?.start ?? 0, since: old?.since ?? today, at: old?.at ?? new Date().toISOString() } : { start, since: todayIso(), at: new Date().toISOString() };
              writeMoney((m) => ({ ...m, accounts: putIn(m.accounts, { id: old?.id ?? uid(), ...a, ...stand }) }));
              pop();
            }}
            onDelete={old ? () => remove('Konto löschen?', `„${bankName(old.id)}“ wird mit seinen Einnahmen und Buchungen gelöscht. Ausgaben aus deinen Umschlägen bleiben erhalten.${money.accounts.some((x) => x.parent === old.id) ? ' Die Unterkonten bleiben als eigene Konten stehen.' : ''}`, () => writeMoney((m) => dropAccount(m, old.id))) : undefined}
          />
        );
      }
      case 'billEdit': {
        const old = settings.fixed.find((r) => r.id === top.id);
        // Leere Zeilen aus dem Budget räumt das Speichern mit weg.
        const write = (fixed: Settings['fixed']) => setSettings({ ...settings, fixed });
        // Aus einer Liste geöffnet geht es um deren Monat, sonst um den nächsten, in dem sie ansteht.
        const key = old && cents(old.amount) > 0 ? (top.month ?? nextDue(old, money, today.slice(0, 7))) : null;
        const pause = old && key ? { key, state: money.paid.includes(`${old.id}@${key}`) ? 'bezahlt' as const : isOff(money, old.id, key) ? 'aus' as const : 'offen' as const } : undefined;
        return (
          <BillEditScreen
            row={old}
            accounts={banks}
            month={vm + 1}
            today={today}
            pause={pause}
            onPause={(off) => { if (!old || !pause) return; pauseBill(old.id, pause.key, off); pop(); if (!top.month) openBills(`${pause.key}-01`); }}
            onCancel={() => pop()}
            onSave={(r, stay) => { write(putIn(settings.fixed.filter((x) => x.id === old?.id || x.name.trim() || x.amount.trim()), { id: old?.id ?? uid(), ...r })); if (!stay) pop(); if (old && r.acc !== old.acc) moveBooked(old.id, r.name, r.acc); }}
            onDelete={old ? () => remove('Rechnung löschen?', `„${old.name.trim() || 'Ohne Namen'}“ wird aus deinen Fixkosten gelöscht.`, () => write(settings.fixed.filter((x) => x.id !== old.id)), 1) : undefined}
          />
        );
      }
      case 'debts':
        return <DebtsScreen debts={money.debts} today={today} notice={noticeEl} onBack={() => pop()} onOpen={(id) => push({ n: 'debt', id })} onNew={() => push({ n: 'debtEdit' })} />;
      case 'debt': {
        const d = money.debts.find((x) => x.id === top.id);
        const extra = (fn: (l: typeof money.debts[number]['extra']) => typeof money.debts[number]['extra']) => writeMoney((m) => ({ ...m, debts: m.debts.map((x) => (x.id === top.id ? { ...x, extra: fn(x.extra) } : x)) }));
        return d ? (
          <DebtScreen
            debt={d}
            today={today}
            onBack={() => pop()}
            onEdit={() => push({ n: 'debtEdit', id: d.id })}
            onExtra={(amount) => extra((l) => [...l, { id: uid(), amount, date: today }])}
            onRemoveExtra={(id) => extra((l) => l.filter((x) => x.id !== id))}
          />
        ) : null;
      }
      case 'debtEdit': {
        const old = money.debts.find((x) => x.id === top.id);
        return (
          <DebtEditScreen
            debt={old}
            accounts={banks}
            today={today}
            onCancel={() => pop()}
            onSave={(d) => { writeMoney((m) => ({ ...m, debts: putIn(m.debts, { id: old?.id ?? uid(), extra: old?.extra ?? [], ...d }) })); pop(); if (old && d.acc !== old.acc) moveBooked(old.id, d.name, d.acc); }}
            onDelete={old ? () => remove('Schulden löschen?', `„${old.name}“ und alle Sonderzahlungen werden gelöscht.`, () => writeMoney((m) => ({ ...m, debts: m.debts.filter((x) => x.id !== old.id) }))) : undefined}
          />
        );
      }
      case 'list':
        return (
          <ListScreen
            settings={settings}
            list={list}
            all={entries}
            vy={vy}
            vm={vm}
            ghost={undo}
            bank={bankName}
            query={query}
            onQuery={setQuery}
            onBack={() => pop()}
            onPrev={() => stepMonth(-1)}
            onNext={() => stepMonth(1)}
            canNext={canNext}
            onEdit={(e) => push({ n: 'entry', old: { entry: e } })}
            onDelete={(e) => {
              const k = e.date.slice(0, 7);
              writeMonths({ [k]: (live.current.months[k] ?? []).filter((x) => x.id !== e.id) });
              setUndo(e);
            }}
            onUndo={() => {
              if (!undo) return;
              const k = undo.date.slice(0, 7);
              writeMonths({ [k]: [...(live.current.months[k] ?? []), undo] });
              setUndo(null);
            }}
          />
        );
      case 'entry':
        return (
          <EntryScreen
            key={(top.old?.entry ?? top.old?.move)?.id ?? 'neu' + money.accounts.length}
            settings={settings}
            getList={(key) => months[key] ?? []}
            all={entries}
            accounts={banks}
            moves={money.moves}
            old={top.old}
            draft={top.draft}
            kind={top.kind}
            lastEnv={last?.entry?.env ?? null}
            onCancel={() => pop()}
            onSetup={() => replace({ n: 'setup' })}
            onAccount={() => { replace({ ...top, kind: 'in' }); push({ n: 'accountEdit' }); }}
            onSave={(b) => saveBooking(b, top.old)}
            onDelete={top.old ? () => { const { entry: e, move } = top.old!; const x = e ?? move!; remove(move?.to ? 'Umbuchung löschen?' : move && move.amount > 0 ? 'Einnahme löschen?' : 'Ausgabe löschen?', `${x.what ? `„${x.what}“ über ` : ''}${euro(Math.abs(x.amount))} wird gelöscht.${x.acc ? ' Der Kontostand wird neu gerechnet.' : ''}`, () => { if (e) dropEntry(e); else dropMove(move!); }, 1); } : undefined}
          />
        );
      case 'saved': {
        // Kam man vom Gehaltsplan oder von einem Konto, geht es dorthin zurück.
        const under = stack[stack.length - 2]?.n;
        return last ? (
          <SavedScreen
            settings={settings}
            saved={last}
            list={months[(last.entry ?? last.move).date.slice(0, 7)] ?? []}
            accounts={banks}
            balance={balance}
            salary={salary && last.move && salary.pay?.id === last.move.id ? { fix: salary.fix, rest: salary.rest, onOpen: () => (under === 'salary' ? pop() : replace({ n: 'salary' })) } : undefined}
            onHome={() => (under === 'account' || under === 'accounts' || under === 'salary' ? pop() : openTab('overview'))}
            onAgain={() => replace({ n: 'entry', kind: last.entry ? 'out' : last.move.to ? 'swap' : last.move.amount > 0 ? 'in' : 'out' })}
          />
        ) : null;
      }
      case 'calendar':
        return (
          <CalendarScreen
            data={calendar}
            derived={derived}
            tasks={tasks}
            money={money}
            hint={hint}
            pos={pos}
            today={today}
            settings={settings}
            months={months}
            habits={habits}
            notice={noticeEl}
            scroll={calScroll}
            onPos={setPos}
            onOpen={openEvent}
            onNew={(date, min) => push({ n: 'eventEdit', date, minute: min, school: pos.cal === 'ausbildung' })}
            onFocus={(month, text) => writeCalendar((c) => { const { [month]: _, ...rest } = c.focus; return { ...c, focus: text.trim() ? { ...rest, [month]: text } : rest }; })}
            onTask={(id, day) => writeTasks((l) => toggleTask(l, id, day))}
            onOpenTask={(id) => push({ n: 'task', id })}
            onNewTask={(date) => push({ n: 'task', date })}
            onPaid={pay}
            onOpenBill={(b) => push(b.kind === 'debt' ? { n: 'debt', id: b.id } : { n: 'billEdit', id: b.id, month: b.key.slice(-7) })}
            onShow={(show) => writeCalendar((c) => ({ ...c, show }))}
            onToggleHabit={(id, date) => writeHabits((d) => toggleDay(d, id, date))}
            onEntry={(e) => push({ n: 'entry', old: { entry: e } })}
            onSpend={(date) => push({ n: 'entry', draft: { date } })}
            notes={days}
            week={prefs.week ?? (form === 'phone' ? 'time' : 'book')}
            onWeek={(week) => { calScroll.current = null; setPref({ week }); }}
            onDays={writeDays}
            onQuick={(title, date) => writeTasks((l) => [...l, newTask({ title, date })])}
          />
        );
      case 'event': {
        const ev = calendar.events.find((e) => e.id === top.id);
        const o = ev && occAt(ev, top.at);
        if (!o) return null;
        return (
          <EventScreen
            o={o}
            today={today}
            settings={settings}
            entry={entries.find((e) => e.ev === o.key)}
            notice={noticeEl}
            onBack={() => pop()}
            onHanded={() => handed((id) => id === ev.id)}
            onEdit={() => push({ n: 'eventEdit', id: ev.id, at: o.start })}
            onCopy={() => replace({ n: 'eventEdit', id: ev.id, at: o.start, copy: true })}
            onDelete={(scope) => { pop(); writeCalendar((c) => ({ ...c, events: removeEvent(c.events, ev.id, o.start, scope) })); }}
            onSpend={() => push({ n: 'entry', draft: { amount: ev.cost, what: ev.title, env: ev.env ?? undefined, date: o.start, ev: o.key } })}
            onEntry={(e) => push({ n: 'entry', old: { entry: e } })}
          />
        );
      }
      case 'eventEdit': {
        const ev = calendar.events.find((e) => e.id === top.id);
        // Vom Assistenten: ein neuer Termin, der schon ausgefüllt ist.
        const made = top.draft && { ...top.draft, id: 'neu', skip: [] };
        const base = made ? { ev: made, start: made.start, end: made.end, key: 'neu' } : (ev && top.at && occAt(ev, top.at)) || undefined;
        const date = top.date ?? today;
        return (
          <EventEditScreen
            base={base}
            copy={top.copy || !!made}
            date={date}
            minute={top.minute ?? (date === today ? Math.min(23, now.getHours() + 1) * 60 : 9 * 60)}
            today={today}
            settings={settings}
            school={top.school}
            onCancel={() => pop()}
            onSave={(d, scope) => {
              calScroll.current = d.from == null ? null : scrollFor(d.from);
              if (!base || top.copy || made) {
                if (made) say.current = '';
                writeCalendar((c) => ({ ...c, events: addEvent(c.events, d) }));
                // Der neue Termin soll zu sehen sein, also notfalls den Filter lösen und aus dem Jahr in den Monat gehen.
                setPos((x) => ({ ...x, view: x.view === 'year' ? 'month' : x.view, date: d.start, cal: x.cal === 'all' || (x.cal === 'ausbildung') === !!d.art ? x.cal : 'all' }));
                pop();
                return;
              }
              const r = editEvent(live.current.calendar.events, base.ev.id, base.start, d, scope);
              writeCalendar((c) => ({ ...c, events: r.events }));
              // Schon eingetragene Ausgaben bleiben mit ihrem Termin verbunden.
              const changed: Months = {};
              for (const [k, l] of Object.entries(live.current.months)) if (l.some((e) => e.ev && r.move(e.ev) !== e.ev)) changed[k] = l.map((e) => (e.ev ? { ...e, ev: r.move(e.ev) } : e));
              if (Object.keys(changed).length) writeMonths(changed);
              setPos((x) => ({ ...x, date: r.key.at }));
              nav((s) => [...s.slice(0, -2), { n: 'event', ...r.key }]);
            }}
          />
        );
      }
      case 'habits':
        return (
          <HabitsScreen
            data={habits}
            today={today}
            notice={noticeEl}
            onBack={() => pop()}
            onToggle={(id, date) => writeHabits((d) => toggleDay(d, id, date))}
            onOpen={(id) => push({ n: 'habit', id })}
            onNew={() => push({ n: 'habitEdit' })}
            onIdea={(d) => writeHabits((x) => putHabit(x, newHabit(d, today)))}
          />
        );
      case 'habit': {
        const h = habits.habits.find((x) => x.id === top.id);
        return h ? (
          <HabitScreen
            habit={h}
            data={habits}
            today={today}
            onBack={() => pop()}
            onEdit={() => push({ n: 'habitEdit', id: h.id })}
            onToggle={(date) => writeHabits((d) => toggleDay(d, h.id, date))}
          />
        ) : null;
      }
      case 'habitEdit': {
        const h = habits.habits.find((x) => x.id === top.id);
        return (
          <HabitEditScreen
            habit={h}
            taken={habits.habits.map((x) => x.name)}
            onCancel={() => pop()}
            onSave={(d) => { writeHabits((x) => putHabit(x, h ? { ...h, ...d } : newHabit(d, today))); pop(); }}
            onDelete={h ? async () => {
              if (!(await confirm('Gewohnheit löschen?', `„${h.name}“ und alle abgehakten Tage werden gelöscht.`, 'Löschen'))) return;
              pop(2);
              writeHabits((x) => removeHabit(x, h.id));
            } : undefined}
          />
        );
      }
      case 'goals':
        return (
          <GoalsScreen
            goals={goals}
            settings={settings}
            rates={rates}
            onBack={() => pop()}
            notice={noticeEl}
            onOpen={(id) => push({ n: 'goal', id })}
            onNew={() => push({ n: 'goalEdit' })}
            onPay={(id) => push({ n: 'pay', id, take: false })}
          />
        );
      case 'goal': {
        const g = goals.find((x) => x.id === top.id);
        return g ? (
          <GoalScreen
            goal={g}
            onBack={() => pop()}
            onEdit={() => push({ n: 'goalEdit', id: g.id })}
            onPay={() => push({ n: 'pay', id: g.id, take: false })}
            onTake={() => push({ n: 'pay', id: g.id, take: true })}
            onRemoveMove={(id) => { writeGoals((l) => l.map((x) => (x.id === g.id ? removeMove(x, id) : x))); if (isShared(id)) writeMoney((m) => ({ ...m, moves: m.moves.filter((x) => x.id.replace(/~\d+$/, '') !== id) })); }}
          />
        ) : null;
      }
      case 'goalEdit': {
        const g = goals.find((x) => x.id === top.id);
        return (
          <GoalEditScreen
            goal={g}
            accounts={banks}
            onCancel={() => pop()}
            onSave={(d) => { writeGoals((l) => putGoal(l, g ? { ...g, ...d } : { id: uid(), moves: [], ...d })); pop(); }}
            onDelete={g ? async () => {
              if (!(await confirm('Sparziel löschen?', `„${g.name}“ und alle Buchungen werden gelöscht.`, 'Löschen'))) return;
              pop(2);
              writeGoals((l) => removeGoal(l, g.id));
            } : undefined}
          />
        );
      }
      case 'pay': {
        const g = goals.find((x) => x.id === top.id);
        return g ? (
          <PayScreen
            goal={g}
            take={top.take}
            onCancel={() => pop()}
            onSave={(amount) => { writeGoals((l) => l.map((x) => (x.id === g.id ? addMove(x, amount) : x))); pop(); }}
          />
        ) : null;
      }
      case 'review':
        return (
          <ReviewScreen
            settings={settings}
            months={months}
            vy={vy}
            vm={vm}
            notice={noticeEl}
            onBack={() => pop()}
            canNext={canNext}
            onPrev={() => stepMonth(-1)}
            onNext={() => stepMonth(1)}
            onMonth={showMonth}
          />
        );
      default:
        return (
          <Overview
            settings={settings}
            rates={rates}
            off={billsIn(settings, money, mkey(vy, vm), true).reduce((a, b) => a + Math.round(b.amount / b.every), 0)}
            list={list}
            vy={vy}
            vm={vm}
            onPrev={() => stepMonth(-1)}
            onNext={() => stepMonth(1)}
            canNext={canNext}
            onSetup={() => push({ n: 'setup' })}
            onList={() => { setQuery(''); push({ n: 'list' }); }}
            onEdit={(e) => push({ n: 'entry', old: { entry: e } })}
            notice={noticeEl}
            tiles={[
              { label: 'Rechnungen', value: bills.length ? (openBillCount ? `${openBillCount} offen` : 'alle bezahlt') : billsIn(settings, money, today.slice(0, 7), true).length ? 'fällt aus' : 'anlegen', onPress: () => openBills(vy === now.getFullYear() && vm === now.getMonth() ? today : `${mkey(vy, vm)}-01`) },
              { label: 'Schulden', value: money.debts.length ? euro(money.debts.reduce((a, d) => a + leftOn(d, today), 0)) : 'keine', onPress: () => push({ n: 'debts' }) },
              { label: 'Sparziele', value: goals.length ? euro(goals.reduce((a, g) => a + saved(g), 0)) : 'anlegen', onPress: () => push({ n: 'goals' }) },
            ]}
            bank={bankName}
            salary={salary ? <SalaryCard key="salary" plan={salary} onOpen={() => push({ n: 'salary' })} /> : null}
            accounts={<AccountsCard key="accounts" accounts={banks} moves={money.moves} entries={entries} balance={balance} due={billsLeft} month={mkey(vy, vm)} onAll={() => push({ n: 'accounts' })} onOpen={(id) => push({ n: 'account', id })} onBook={(kind) => push({ n: 'entry', kind })} onNew={() => push({ n: 'accountEdit' })} />}
            onBackup={() => push({ n: 'settings' })}
            soon={ahead.filter((o) => o.start <= plusDays(today, 6)).slice(0, 3)}
            planned={planned}
            today={today}
            onEvent={openEvent}
            onReview={() => push({ n: 'review' })}
            backupHint={!sync.on && (list.length > 0 || money.accounts.length > 0 || calendar.events.length > 0 || habits.habits.length > 0 || goals.length > 0 || tasks.length > 0 || plans.length > 0)}
            lastBackup={lastBackup}
            saved={state}
          />
        );
    }
  };

  const wideMenu = form === 'desk' && prefs.menu;
  const shell = {
    form, section, bell: pushData ? 0 : unhanded.length, room: win.width - (form === 'phone' ? 0 : wideMenu ? MENU_WIDTH : RAIL_WIDTH + insets.left),
    onMenu: () => setSheet('menu'), onSearch: () => setSheet('search'), onToday: () => go('today'), onBell: openBell, onLook: () => setPref({ look: t.dark ? 'light' : 'dark' }),
    onNew: () => (section === 'week' || section === 'month' || section === 'year' ? push({ n: 'eventEdit', date: pos.date, school: pos.cal === 'ausbildung' }) : section === 'today' ? push({ n: 'eventEdit', date: day }) : section === 'overview' || section === 'list' || section === 'review' ? push({ n: 'entry' }) : setSheet('new')),
  };
  const menu = { name: name ?? '', section: active, closed: prefs.closed, badges: { tasks: openTasks.length }, onGo: go, onSearch: () => setSheet('search'), saved: state };
  return (
    <ShellContext.Provider value={shell}>
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Backdrop />
      <View style={{ flex: 1, flexDirection: 'row' }}>
        {wideMenu ? <Menu {...menu} onClosed={(closed) => setPref({ closed })} onHide={() => setPref({ menu: false })} /> : form !== 'phone' ? <Rail {...menu} onMenu={() => (form === 'desk' ? setPref({ menu: true }) : setSheet('menu'))} /> : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          {/* Eigener Schlüssel je Bildschirm, damit jeder oben anfängt. */}
          <View key={stack.length + top.n + ('kind' in top ? top.kind : 'list' in top ? top.list : '')} style={{ flex: 1 }}>{screen()}</View>
          {stack.length === 1 && form === 'phone' ? (
            <TabBar
              tab={top.n as Tab}
              openTasks={openTasks.length}
              onTab={openTab}
              onNew={() => (top.n === 'home' ? setSheet('new') : push(top.n === 'calendar' ? { n: 'eventEdit', date: pos.date, school: pos.cal === 'ausbildung' } : top.n === 'tasks' ? { n: 'task', date: today, group: taskSide === 'job' ? jobGroup : undefined } : { n: 'entry' }))}
            />
          ) : null}
        </View>
      </View>
      {sheet === 'menu' ? <Drawer onClose={() => setSheet(null)}><Menu over {...menu} onClosed={(closed) => setPref({ closed })} onHide={() => setSheet(null)} /></Drawer> : null}
      {sheet === 'search' ? <SearchSheet pool={{ events: calendar.events, tasks, plans, vision, items, habits, goals, settings, money, entries, today }} onOpen={openTarget} onClose={() => setSheet(null)} /> : null}
      {sheet === 'new' ? (
        <Sheet title="Was kommt dazu?" onClose={() => setSheet(null)}>
          {([['Termin', { n: 'eventEdit', date: today }], ['To-Do', { n: 'task', date: today }], ['Einkauf', { n: 'shop' }], ['Zeit für mich', { n: 'timer' }]] as [string, Route][]).map(([label, r]) => (
            <GlassButton key={label} label={label} small={false} onPress={() => { setSheet(null); push(r); }} />
          ))}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {([['Ausgabe', 'out'], ['Einnahme', 'in']] as [string, BookKind][]).map(([label, kind]) => <GlassButton key={label} label={label} small={false} onPress={() => { setSheet(null); push({ n: 'entry', kind }); }} style={{ flex: 1 }} />)}
          </View>
          {stages.length ? <GlassButton label="Urlaub" small={false} onPress={() => setSheet('vacation')} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {([['Reise', { n: 'planEdit', kind: 'reise' }], ['Wunsch', { n: 'item', list: 'wunsch' }], ['Buch', { n: 'item', list: 'buch' }]] as [string, Route][]).map(([label, r]) => <GlassButton key={label} label={label} onPress={() => { setSheet(null); push(r); }} style={{ flex: 1 }} />)}
          </View>
        </Sheet>
      ) : null}
      {sheet === 'remind' ? (
        <ReminderSheet cal={calendar} due={due} today={today} minute={minute} onRemind={(remind) => writeCalendar((c) => ({ ...c, remind }))} onHanded={(items) => { const ids = new Set(items.map((i) => i.id)); handed((id) => ids.has(id)); }} onClose={() => setSheet(null)} />
      ) : null}
      {sheet === 'vacation' ? (
        <VacationSheet
          today={today}
          onSave={(start, end) => { setSheet(null); writeCalendar((c) => ({ ...c, events: addEvent(c.events, { title: 'Urlaub', cat: 'arbeit', art: 'urlaub', start, end, from: null, to: null, rule: null, place: '', note: '', cost: 0, env: null }) })); }}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {plan ? (
        <PlanSheet
          plan={plan}
          cal={calendar}
          onSave={() => savePlan(plan)}
          onCalendar={() => { setPlan(null); setPos({ view: 'month', date: today, cal: 'all' }); openTab('calendar'); }}
          onRemind={(pushData ? noPush : unhanded.length) ? () => { setPlan(null); openBell(); } : null}
          onClose={() => setPlan(null)}
        />
      ) : null}
      {done && !welcome ? <Sheet title="Zeit für mich" text={done} onClose={() => setDone(null)}><PrimaryButton label="Schön" onPress={() => setDone(null)} /></Sheet> : null}
      {welcome ? (
        <Welcome
          settings={settings}
          list={months[mkey(now.getFullYear(), now.getMonth())] ?? []}
          name={name ?? ''}
          lines={[...change.map((c) => c + '.'), greet ?? '', openTasks.length ? `${plural(openTasks.length, 'To-Do', 'To-Dos')} für heute.` : '', habitsNow.open ? `${plural(habitsNow.open, 'Gewohnheit', 'Gewohnheiten')} noch offen.` : ''].filter(Boolean)}
          firstRun={firstRun}
          onDone={() => { setWelcome(false); setFirstRun(false); }}
        />
      ) : null}
    </View>
    </ShellContext.Provider>
  );
}
