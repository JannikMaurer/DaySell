import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { emptySettings, fmtDate, iso, mkey, uid, type Entry, type Settings } from './src/logic';
import { emptyHabits, mergeHabits, newHabit, putHabit, removeHabit, todayState, toggleDay, type HabitData } from './src/habits';
import { addMove, mergeGoals, putGoal, removeGoal, removeMove, type Goal } from './src/goals';
import {
  addEvent, clock, editEvent, emptyCalendar, isOver, lastDay, mergeCalendar, occAt, occurrences, paidKeys, plannedCost, plusDays, removeEvent,
  type CalData, type Occ,
} from './src/calendar';
import { allEntries, replaceEntry, shiftMonth, todayIso, type Months } from './src/stats';
import { backupFileName, describeBackup, makeBackup, mergeMonths, parseBackup } from './src/backupData';
import {
  loadAllMonths, loadCalendar, loadGoals, loadHabits, loadLastBackup, loadSettings, saveCalendar, saveGoals, saveHabits, saveLastBackup, saveMonth, saveSettings,
} from './src/storage';
import { confirm, exportFile, pickFile } from './src/backup';
import { useTheme } from './src/theme';
import { Backdrop, Notice, TabBar, type Tab } from './src/ui';
import { EntryScreen, ListScreen, Overview, SavedScreen, SetupScreen, Welcome } from './src/screens';
import { HabitEditScreen, HabitScreen, HabitsScreen } from './src/habitScreens';
import { GoalEditScreen, GoalScreen, GoalsScreen, PayScreen } from './src/goalScreens';
import { ReviewScreen } from './src/reviewScreen';
import { CalendarScreen, type CalPos } from './src/calendarScreen';
import { EventEditScreen, EventScreen } from './src/eventScreens';
import { nowMinute, scrollFor } from './src/timeline';

/** Offene Bildschirme liegen übereinander, „Zurück“ nimmt den obersten weg. Ganz unten liegt immer ein Bereich der Leiste. */
type Route =
  | { n: Tab }
  | { n: 'setup' } | { n: 'list' } | { n: 'saved' } | { n: 'review' }
  | { n: 'entry'; edit?: Entry; draft?: Partial<Entry> }
  | { n: 'event'; id: string; at: string }
  | { n: 'eventEdit'; id?: string; at?: string; copy?: boolean; date?: string; minute?: number }
  | { n: 'habit'; id: string } | { n: 'habitEdit'; id?: string }
  | { n: 'goal'; id: string } | { n: 'goalEdit'; id?: string }
  | { n: 'pay'; id: string; take: boolean };

const FULL = 'Speichern hat nicht geklappt. Ist der Speicher voll?';

export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}

function Main() {
  const t = useTheme();
  const now = new Date();
  const today = todayIso();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [months, setMonths] = useState<Months>({});
  const [habits, setHabits] = useState<HabitData>(emptyHabits);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [calendar, setCalendar] = useState<CalData>(emptyCalendar);
  const [pos, setPos] = useState<CalPos>({ view: 'month', date: today });
  const calScroll = useRef<number | null>(null);
  // Immer der neueste Stand, damit schnelles Tippen nichts überschreibt.
  const live = useRef({ settings, months, habits, goals, calendar, firstRun: false });
  const [stack, setStack] = useState<Route[]>([{ n: 'overview' }]);
  const [vy, setVy] = useState(now.getFullYear());
  const [vm, setVm] = useState(now.getMonth());
  const [firstRun, setFirstRun] = useState(false);
  const [undo, setUndo] = useState<Entry | null>(null);
  const [query, setQuery] = useState('');
  const [last, setLast] = useState<Entry | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const [welcome, setWelcome] = useState(true);
  const hiddenAt = useRef<number | null>(null);
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState<{ text: string; error?: boolean } | null>(null);
  live.current.settings = settings;
  live.current.firstRun = firstRun;

  // Start: alles vom Gerät laden, dann erst anzeigen.
  useEffect(() => {
    (async () => {
      const [s, m, h, g, c, b] = await Promise.all([loadSettings(), loadAllMonths(), loadHabits(), loadGoals(), loadCalendar(), loadLastBackup()]);
      live.current.months = m; setMonths(m);
      live.current.habits = h; setHabits(h);
      live.current.goals = g; setGoals(g);
      live.current.calendar = c; setCalendar(c);
      setLastBackup(b);
      if (!s) { setFirstRun(true); setStack([{ n: 'overview' }, { n: 'setup' }]); }
      setSettings(s ?? emptySettings());
    })();
  }, []);

  /* ---------- Speichern ---------- */
  const report = (ok: boolean) => { if (!ok) setNotice(FULL); return ok; };
  const writeMonths = (changes: Months) => {
    live.current.months = { ...live.current.months, ...changes };
    setMonths(live.current.months);
    return Promise.all(Object.keys(changes).map((k) => saveMonth(k, changes[k]))).then((r) => report(r.every(Boolean)));
  };
  const writeHabits = (fn: (d: HabitData) => HabitData) => {
    live.current.habits = fn(live.current.habits);
    setHabits(live.current.habits);
    return saveHabits(live.current.habits).then(report);
  };
  const writeGoals = (fn: (g: Goal[]) => Goal[]) => {
    live.current.goals = fn(live.current.goals);
    setGoals(live.current.goals);
    return saveGoals(live.current.goals).then(report);
  };

  const writeCalendar = (fn: (c: CalData) => CalData) => {
    live.current.calendar = fn(live.current.calendar);
    setCalendar(live.current.calendar);
    return saveCalendar(live.current.calendar).then(report);
  };

  // Einstellungen kurz nach jeder Änderung speichern.
  useEffect(() => {
    if (!settings || firstRun) return;
    const id = setTimeout(() => { saveSettings(settings).then(report); }, 400);
    return () => clearTimeout(id);
  }, [settings, firstRun]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') {
        if (hiddenAt.current == null) hiddenAt.current = Date.now();
        // Nicht auf die 400 ms warten, falls die App gleich beendet wird.
        const l = live.current;
        if (l.settings && !l.firstRun) saveSettings(l.settings);
        return;
      }
      // Neu zeichnen, damit „heute“ stimmt. Hat inzwischen ein neuer Monat angefangen, dorthin springen.
      setTick((x) => x + 1);
      if (hiddenAt.current == null) return;
      const before = new Date(hiddenAt.current), d = new Date();
      if (before.getMonth() !== d.getMonth() || before.getFullYear() !== d.getFullYear()) { setVy(d.getFullYear()); setVm(d.getMonth()); }
      // Stand der Kalender auf heute, dann auf das neue Heute.
      setPos((x) => (x.date === iso(before) ? { ...x, date: iso(d) } : x));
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

  // Zurück-Taste auf Android.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1 && !firstRun) { pop(); return true; }
      if (stack.length === 1 && top.n !== 'overview') { openTab('overview'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [stack, firstRun]);

  const showMonth = (y: number, m: number) => { setVy(y); setVm(m); };
  const stepMonth = (by: number) => { const p = shiftMonth(vy, vm, by); showMonth(p.y, p.m); };

  /* ---------- Sicherung ---------- */
  // Ohne Warten aufrufen: Safari öffnet das Teilen-Menü nur direkt nach dem Tippen.
  const doExport = () => {
    if (!settings) return;
    const json = JSON.stringify(makeBackup({ settings, months, habits, goals, calendar }));
    exportFile(json, backupFileName())
      .then((ok) => {
        if (!ok) return;
        const d = new Date().toISOString();
        setLastBackup(d);
        saveLastBackup(d);
        setBackupMsg({ text: 'Sicherung gespeichert.' });
      })
      .catch(() => setBackupMsg({ text: 'Die Sicherung hat nicht geklappt.', error: true }));
  };

  const doImport = async () => {
    try {
      const text = await pickFile();
      if (text == null) return;
      const b = parseBackup(text);
      const what = describeBackup(b);
      const ok = await confirm(
        'Sicherung einlesen?',
        `Die Sicherung vom ${fmtDate(b.exported)} enthält ${what}. ` +
          'Dein Budget wird durch das aus der Sicherung ersetzt. Alles andere kommt zu deinen Daten dazu, doppelt gibt es danach nichts.',
        'Einlesen',
      );
      if (!ok) return;
      const done = [
        await writeMonths(mergeMonths(live.current.months, b.months)),
        await writeHabits((h) => mergeHabits(h, b.habits)),
        await writeGoals((g) => mergeGoals(g, b.goals)),
        await writeCalendar((c) => mergeCalendar(c, b.calendar)),
        await saveSettings(b.settings),
      ];
      if (!done.every(Boolean)) throw new Error(FULL);
      setSettings(b.settings);
      setFirstRun(false);
      setBackupMsg({ text: `Sicherung eingelesen: ${what}.` });
    } catch (e) {
      setBackupMsg({ text: e instanceof Error ? e.message : 'Die Sicherung ließ sich nicht einlesen.', error: true });
    }
  };

  /* ---------- Termine ---------- */
  const minute = nowMinute();
  const entries = useMemo(() => allEntries(months), [months]);
  const paid = useMemo(() => paidKeys(entries), [entries]);
  const monthEnd = iso(new Date(now.getFullYear(), now.getMonth() + 1, 0, 12));
  const nextWeek = useMemo(() => occurrences(calendar.events, today, plusDays(today, 6)), [calendar.events, today]);
  const planned = useMemo(() => plannedCost(occurrences(calendar.events, today, monthEnd).filter((o) => o.start >= today), paid), [calendar.events, today, monthEnd, paid]);
  const ahead = nextWeek.filter((o) => !isOver(o, today, minute));
  const todays = ahead.filter((o) => o.start <= today && lastDay(o) >= today);
  // Für die Begrüßung: am liebsten der nächste mit Uhrzeit, der noch nicht angefangen hat.
  const first = todays.find((o) => o.start === today && o.ev.from != null && o.ev.from >= minute) ?? todays[0];
  const greet = !first ? null
    : (todays.length > 1 ? `Heute noch ${todays.length} Termine, als Nächstes ` : 'Heute: ') + first.ev.title
      + (first.start === today && first.ev.from != null && first.ev.from >= minute ? ` um ${clock(first.ev.from)} Uhr.` : '.');
  const openEvent = (o: Occ) => push({ n: 'event', id: o.ev.id, at: o.start });

  if (!settings) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={t.accent} />
      </View>
    );
  }

  const list = months[mkey(vy, vm)] ?? [];
  const canNext = vy < now.getFullYear() || (vy === now.getFullYear() && vm < now.getMonth());
  const noticeEl = notice ? <Notice text={notice} onClose={() => setNotice(null)} /> : null;
  const openHabits = todayState(habits, today).open;

  const saveEntry = (e: Entry, old?: Entry) => {
    const ek = e.date.slice(0, 7);
    const cur = live.current.months;
    writeMonths(old ? replaceEntry(cur, old, e) : { [ek]: [...(cur[ek] ?? []), e] });
    const [y, m] = ek.split('-').map(Number);
    showMonth(y, m - 1);
    // Aus dem Kalender oder einem Termin heraus geht es dorthin zurück.
    if (old || e.ev || stack[0].n === 'calendar') pop(); else { setLast(e); replace({ n: 'saved' }); }
  };

  const screen = (): React.ReactNode => {
    switch (top.n) {
      case 'setup':
        return (
          <SetupScreen
            settings={settings}
            firstRun={firstRun}
            onChange={setSettings}
            onDone={() => { setFirstRun(false); saveSettings(settings).then(report); pop(); }}
            backup={{ last: lastBackup, msg: backupMsg, onExport: doExport, onImport: doImport }}
          />
        );
      case 'list':
        return (
          <ListScreen
            settings={settings}
            list={list}
            all={entries}
            vy={vy}
            vm={vm}
            ghost={undo}
            query={query}
            onQuery={setQuery}
            onBack={() => pop()}
            onEdit={(e) => push({ n: 'entry', edit: e })}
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
            key={top.edit?.id ?? 'neu'}
            settings={settings}
            getList={(key) => months[key] ?? []}
            all={entries}
            edit={top.edit}
            draft={top.draft}
            lastEnv={last?.env ?? null}
            onCancel={() => pop()}
            onSetup={() => replace({ n: 'setup' })}
            onSave={(e) => saveEntry(e, top.edit)}
          />
        );
      case 'saved':
        return last ? (
          <SavedScreen
            settings={settings}
            entry={last}
            list={months[last.date.slice(0, 7)] ?? []}
            onHome={() => openTab('overview')}
            onAgain={() => replace({ n: 'entry' })}
          />
        ) : null;
      case 'calendar':
        return (
          <CalendarScreen
            data={calendar}
            pos={pos}
            today={today}
            settings={settings}
            months={months}
            habits={habits}
            notice={noticeEl}
            scroll={calScroll}
            onPos={setPos}
            onOpen={openEvent}
            onNew={(date, min) => push({ n: 'eventEdit', date, minute: min })}
            onShow={(show) => writeCalendar((c) => ({ ...c, show }))}
            onToggleHabit={(id, date) => writeHabits((d) => toggleDay(d, id, date))}
            onEntry={(e) => push({ n: 'entry', edit: e })}
            onSpend={(date) => push({ n: 'entry', draft: { date } })}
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
            onEdit={() => push({ n: 'eventEdit', id: ev.id, at: o.start })}
            onCopy={() => replace({ n: 'eventEdit', id: ev.id, at: o.start, copy: true })}
            onDelete={(scope) => { pop(); writeCalendar((c) => ({ ...c, events: removeEvent(c.events, ev.id, o.start, scope) })); }}
            onSpend={() => push({ n: 'entry', draft: { amount: ev.cost, what: ev.title, env: ev.env ?? undefined, date: o.start, ev: o.key } })}
            onEntry={(e) => push({ n: 'entry', edit: e })}
          />
        );
      }
      case 'eventEdit': {
        const ev = calendar.events.find((e) => e.id === top.id);
        const base = (ev && top.at && occAt(ev, top.at)) || undefined;
        const date = top.date ?? today;
        return (
          <EventEditScreen
            base={base}
            copy={top.copy}
            date={date}
            minute={top.minute ?? (date === today ? Math.min(23, now.getHours() + 1) * 60 : 9 * 60)}
            today={today}
            settings={settings}
            onCancel={() => pop()}
            onSave={(d, scope) => {
              calScroll.current = d.from == null ? null : scrollFor(d.from);
              if (!base || top.copy) {
                writeCalendar((c) => ({ ...c, events: addEvent(c.events, d) }));
                setPos((x) => ({ ...x, date: d.start }));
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
              openTab('habits');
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
            onRemoveMove={(id) => writeGoals((l) => l.map((x) => (x.id === g.id ? removeMove(x, id) : x)))}
          />
        ) : null;
      }
      case 'goalEdit': {
        const g = goals.find((x) => x.id === top.id);
        return (
          <GoalEditScreen
            goal={g}
            onCancel={() => pop()}
            onSave={(d) => { writeGoals((l) => putGoal(l, g ? { ...g, ...d } : { id: uid(), moves: [], ...d })); pop(); }}
            onDelete={g ? async () => {
              if (!(await confirm('Sparziel löschen?', `„${g.name}“ und alle Buchungen werden gelöscht.`, 'Löschen'))) return;
              openTab('goals');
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
            list={list}
            vy={vy}
            vm={vm}
            onPrev={() => stepMonth(-1)}
            onNext={() => stepMonth(1)}
            canNext={canNext}
            onSetup={() => push({ n: 'setup' })}
            onList={() => { setQuery(''); push({ n: 'list' }); }}
            onEdit={(e) => push({ n: 'entry', edit: e })}
            notice={noticeEl}
            soon={ahead.slice(0, 3)}
            planned={planned}
            today={today}
            onEvent={openEvent}
            onReview={() => push({ n: 'review' })}
            backupHint={list.length > 0 || calendar.events.length > 0 || habits.habits.length > 0 || goals.length > 0}
            lastBackup={lastBackup}
          />
        );
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Backdrop />
      {/* Eigener Schlüssel je Bildschirm, damit jeder oben anfängt. */}
      <View key={stack.length + top.n} style={{ flex: 1 }}>{screen()}</View>
      {stack.length === 1 ? (
        <TabBar tab={top.n as Tab} openHabits={openHabits} onTab={openTab} onNew={() => push(top.n === 'calendar' ? { n: 'eventEdit', date: pos.date } : { n: 'entry' })} />
      ) : null}
      {welcome ? (
        <Welcome
          settings={settings}
          list={months[mkey(now.getFullYear(), now.getMonth())] ?? []}
          openHabits={openHabits}
          next={greet}
          firstRun={firstRun}
          onDone={() => setWelcome(false)}
        />
      ) : null}
    </View>
  );
}
