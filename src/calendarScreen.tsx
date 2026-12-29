// Kalender: Jahr, Monat, Woche, Tag und Liste.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MONTHS, envName, euro, longDay, plural, type Entry, type Settings } from './logic';
import { DAY_SHORT, isDue, type HabitData } from './habits';
import type { Months } from './stats';
import {
  WEEK, byDay, clock, dayNotes, holiday, isLong, isOver, isoWeek, labelOf, lanes, lastDay, monday, monthWeeks, occurrences, plusDays, plusMonths, relDay, searchEvents, shortDay,
  shortMonth, timeOn, type CalData, type CalEvent, type Occ, type Show,
} from './calendar';
import { LOOKS, dayKind, dayLooks, phases, schoolDays, type Look } from './training';
import { tasksOn, type Task } from './tasks';
import { billsIn, type Bill, type MoneyData } from './money';
import { Timeline, nowMinute } from './timeline';
import type { DayData } from './days';
import { WeekBook } from './weekBook';
import { PAGE, useShell } from './shellContext';
import { SCRIPT, colorOf, type as T, type Theme } from './theme';
import { CheckRow, Chip, Glass, GlassButton, Icon, IconButton, MonthNav, PageHead, Screen, Segments, Sheet, Switch, TAB_SPACE, TintButton, useStyles, useSwipe } from './ui';

export type CalView = 'year' | 'month' | 'week' | 'day' | 'list';
/** cal: welcher Kalender zu sehen ist. */
export type Cal = 'all' | 'privat' | 'ausbildung';
export type CalPos = { view: CalView; date: string; cal: Cal };
const CALS: { id: Cal; label: string }[] = [{ id: 'all', label: 'Alles' }, { id: 'privat', label: 'Privat' }, { id: 'ausbildung', label: 'Ausbildung' }];
const VIEWS: { id: CalView; label: string }[] = [{ id: 'year', label: 'Jahr' }, { id: 'month', label: 'Monat' }, { id: 'week', label: 'Woche' }, { id: 'day', label: 'Tag' }, { id: 'list', label: 'Liste' }];
const WEEKS: { id: 'book' | 'time'; label: string }[] = [{ id: 'book', label: 'Buch' }, { id: 'time', label: 'Stunden' }];
const UNITS: Record<CalView, [string, string]> = {
  year: ['Vorheriges Jahr', 'Nächstes Jahr'],
   month: ['Vorheriger Monat', 'Nächster Monat'], week: ['Vorherige Woche', 'Nächste Woche'], day: ['Vorheriger Tag', 'Nächster Tag'], list: ['Vorheriger Monat', 'Nächster Monat'],
};
const LIST_DAYS = 90;

/** Zeile für einen Termin. Links stehen zwei kurze Angaben, sonst Anfang und Ende. */
export function EventRow({ o, day, today, lead, onPress }: { o: Occ; day: string; today: string; lead?: [string, string]; onPress: () => void }) {
  const { t, ink, muted } = useStyles();
  const [a, b] = lead ?? timeOn(o, day).split(' bis ');
  const last = lastDay(o);
  const info = [last > day ? `bis ${shortDay(last)}` : '', labelOf(o.ev) === o.ev.title ? '' : labelOf(o.ev), o.ev.place, o.ev.cost ? euro(o.ev.cost) : ''].filter(Boolean).join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${o.ev.title}, ${lead ? `${longDay(o.start)}, ` : ''}${timeOn(o, day)}, ${info}`}
      onPress={onPress}
      style={({ pressed }) => [s.row, isOver(o, today, nowMinute()) && { opacity: 0.7 }, pressed && { opacity: 0.5 }]}
    >
      <View style={{ width: 66 }}>
        <Text style={[ink, T.num, { fontSize: 13, lineHeight: 18, fontWeight: '700' }]}>{a}</Text>
        {b ? <Text style={[muted, T.num, { fontSize: 13, lineHeight: 18 }]}>{b}</Text> : null}
      </View>
      <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: colorOf(t, o.ev) }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.body, ink, { fontWeight: '600' }]}>{o.ev.title}</Text>
        {info ? <Text numberOfLines={2} style={[T.small, muted]}>{info}</Text> : null}
      </View>
      {o.ev.rule ? <Icon name="repeat" size={16} color={t.muted} /> : null}
    </Pressable>
  );
}

/** Kurze Angaben für Listen ohne eigene Tagesüberschrift: Tag und Uhrzeit. */
export const leadOf = (o: Occ, today: string): [string, string] => {
  const d = o.start < today && lastDay(o) >= today ? today : o.start;
  const far = d.slice(0, 4) !== today.slice(0, 4);
  return [relDay(d, today) || `${+d.slice(8)}. ${shortMonth(+d.slice(5, 7) - 1)}`, far ? d.slice(0, 4) : o.ev.from == null || o.start < d ? 'ganztägig' : clock(o.ev.from)];
};

export type DayActions = {
  tasks: Task[]; money: MoneyData; onTask: (id: string, day: string | null) => void; onOpenTask: (id: string) => void; onNewTask: (date: string) => void;
  onPaid: (key: string) => void; onOpenBill: (b: Bill) => void;
};
export function CalendarScreen(p: DayActions & {
  data: CalData; /** Aufgaben, Rechnungen und Pläne, die mit im Kalender stehen. */ derived: CalEvent[]; pos: CalPos; today: string; settings: Settings; months: Months; habits: HabitData; notice?: React.ReactNode;
  scroll: React.MutableRefObject<number | null>;
  onPos: (pos: CalPos) => void; onOpen: (o: Occ) => void; onNew: (date: string, minute?: number) => void; onShow: (s: Show) => void; onFocus: (month: string, text: string) => void; hint?: React.ReactNode;
  onToggleHabit: (id: string, date: string) => void; onEntry: (e: Entry) => void; onSpend: (date: string) => void;
  notes: DayData; /** Woche als Buch oder als Stundenplan. */ week: 'book' | 'time'; onWeek: (w: 'book' | 'time') => void; onDays: (fn: (d: DayData) => DayData) => void; onQuick: (title: string, date: string) => void;
}) {
  const { data, today } = p;
  const { t } = useStyles();
  const { page, room, inner } = useShell();
  const { view, date, cal } = p.pos;
  const insets = useSafeAreaInsets();
  const narrow = room < 360, two = page && inner >= 900;
  const [sheet, setSheet] = useState<'jump' | 'show' | null>(null);
  const y = +date.slice(0, 4), m = +date.slice(5, 7) - 1;
  const go = (d: string) => p.onPos({ view, date: d, cal });
  // Der Praxiseinsatz geht über Monate. Er steht bei der Ausbildung und als Zeile am Tag, nicht als Balken.
  const events = useMemo(() => [...data.events.filter((e) => e.art !== 'einsatz' && (cal === 'all' || !!e.art === (cal === 'ausbildung'))), ...(cal === 'ausbildung' ? [] : p.derived)], [data.events, p.derived, cal]);
  const land = data.land;

  // Nur berechnen, was gerade zu sehen ist.
  const weeks = useMemo(() => monthWeeks(y, m), [y, m]);
  const weekStart = monday(date);
  const days = useMemo(() => (view === 'year' ? [`${y}-01-01`, `${y}-12-31`] : view === 'month' ? weeks.flat() : view === 'week' ? Array.from({ length: 7 }, (_, i) => plusDays(weekStart, i)) : [date]), [view, weeks, view === 'week' ? weekStart : view === 'year' ? y : date]);
  const occs = useMemo(() => (view === 'list' ? [] : occurrences(events, days[0], days[days.length - 1])), [events, days, view]);
  const map = useMemo(() => byDay(occs, days[0], days[days.length - 1]), [occs, days]);

  // Getönte Tage: Berufsschule, Arbeit, Seminar und Urlaub. Im privaten Kalender nicht.
  const looks = useMemo<Record<string, Look>>(() => {
    if (cal === 'privat' || view === 'list') return {};
    const all: string[] = [];
    for (let d = days[0]; d <= days[days.length - 1]; d = plusDays(d, 1)) all.push(d);
    return dayLooks(data, all);
  }, [data, cal, view, days]);

  const step = (by: number) => {
    if (view === 'week') return go(plusDays(date, 7 * by));
    if (view === 'day') return go(plusDays(date, by));
    if (view === 'year') { const d = plusMonths(date, 12 * by); return go(d.slice(0, 4) === today.slice(0, 4) ? today : `${d.slice(0, 4)}-01-01`); }
    const first = plusMonths(date.slice(0, 8) + '01', by);
    go(first.slice(0, 7) === today.slice(0, 7) ? today : first);
  };
  const swipe = useSwipe(() => step(1), () => step(-1));
  const year = y !== +today.slice(0, 4) ? ` ${y}` : '';
  const month = narrow || view === 'week' ? shortMonth(m) : MONTHS[m];
  const label = view === 'year' ? String(y) : view === 'month' ? month + year : view === 'week' ? `${month}, KW ${isoWeek(date)}` : view === 'day' ? shortDay(date) + (narrow ? '' : year) : `Ab ${+date.slice(8)}. ${shortMonth(m)}${narrow ? '' : year}`;

  const nav = <MonthNav label={label} unit={UNITS[view]} onPrev={() => step(-1)} onNext={() => step(1)} onLabel={() => setSheet('jump')} minLabel={narrow ? 84 : 116} />;
  const toToday = date !== today ? <TintButton label="Heute" onPress={() => go(today)} /> : null;
  const views = <Segments label="Ansicht" items={VIEWS} value={view} onChange={(v) => { p.scroll.current = null; p.onPos({ view: v, date, cal }); }} />;
  const cals = CALS.map((c) => {
    const on = c.id === cal;
    return (
      <Pressable key={c.id} role="radio" aria-checked={on} accessibilityLabel={c.label} onPress={() => p.onPos({ view, date, cal: c.id })} style={({ pressed }) => [{ flex: page ? undefined : 1, height: 44, justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
        <View style={{ height: 34, borderRadius: 17, paddingHorizontal: page ? 14 : 0, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: on ? t.accent : t.tintEdge, backgroundColor: on ? t.tint : 'transparent' }}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: on ? t.accent : t.muted }}>{c.label}</Text>
        </View>
      </Pressable>
    );
  });
  const head = page ? (
    <View>
      <PageHead title={view === 'day' ? 'Tagesplan' : view === 'list' ? 'Terminliste' : undefined} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8, marginBottom: 4 }}>
        {nav}
        {toToday}
        <View style={{ width: 330 }}>{views}</View>
        {view === 'week' ? <View style={{ width: 180 }}><Segments label="Darstellung" items={WEEKS} value={p.week} onChange={p.onWeek} /></View> : null}
        <View role="radiogroup" aria-label="Kalender" style={{ flexDirection: 'row', gap: 6 }}>{cals}</View>
      </View>
      {p.notice}
    </View>
  ) : (
    <View>
      <PageHead title="Kalender" />
      <View style={[s.between, { minHeight: 44, marginTop: 6 }]}>{nav}{toToday}</View>
      {p.notice}
      <View style={{ marginTop: 10 }}>{views}</View>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
        <View role="radiogroup" aria-label="Kalender" style={{ flex: 1, flexDirection: 'row', gap: 6 }}>{cals}</View>
        {view === 'week' ? (
          <Pressable accessibilityRole="button" accessibilityLabel={p.week === 'book' ? 'Als Stundenplan anzeigen' : 'Als Buch anzeigen'} onPress={() => p.onWeek(p.week === 'book' ? 'time' : 'book')} style={({ pressed }) => [{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
            <View style={{ width: 44, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.tintEdge, backgroundColor: t.tint }}><Icon name={p.week === 'book' ? 'timer' : 'book'} size={19} color={t.accent} /></View>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
  const sheets = (
    <>
      {sheet === 'jump' ? <JumpSheet date={date} today={today} onClose={() => setSheet(null)} onPick={(d) => { setSheet(null); go(d); }} /> : null}
      {sheet === 'show' ? (
        <Sheet title="Was soll der Kalender zeigen?" onClose={() => setSheet(null)}>
          <Switch label="Feiertage" hint={land ? undefined : 'Dein Bundesland wählst du in den Einstellungen.'} on={data.show.holidays} onChange={(v) => p.onShow({ ...data.show, holidays: v })} />
          <Switch label="Aufgaben" on={data.show.tasks} onChange={(v) => p.onShow({ ...data.show, tasks: v })} />
          <Switch label="Rechnungen und Raten" on={data.show.bills} onChange={(v) => p.onShow({ ...data.show, bills: v })} />
          <Switch label="Reisen und Ziele" on={data.show.plans} onChange={(v) => p.onShow({ ...data.show, plans: v })} />
          <Switch label="Gewohnheiten" on={data.show.habits} onChange={(v) => p.onShow({ ...data.show, habits: v })} />
          <Switch label="Ausgaben" on={data.show.spending} onChange={(v) => p.onShow({ ...data.show, spending: v })} />
          <GlassButton label="Fertig" small={false} onPress={() => setSheet(null)} />
        </Sheet>
      ) : null}
    </>
  );

  if (view === 'week' && p.week === 'book') {
    return (
      <Screen key="book" bottomSpace={TAB_SPACE} maxWidth={MONTH_WIDTH}>
        {head}
        <View {...swipe}>
          <WeekBook days={days} map={map} looks={looks} data={data} today={today} notes={p.notes} settings={p.settings} school={cal === 'ausbildung'} tasks={p.tasks} money={p.money} onTask={p.onTask} onOpenTask={p.onOpenTask} onNewTask={p.onNewTask} onPaid={p.onPaid} onOpenBill={p.onOpenBill}
            onDays={p.onDays} onOpen={p.onOpen} onNew={p.onNew} onQuick={p.onQuick} onDay={(d) => p.onPos({ view: 'day', date: d, cal })} />
        </View>
        <Legend looks={looks} />
        {sheets}
      </Screen>
    );
  }
  if (view === 'week' || view === 'day') {
    return (
      <View style={{ flex: 1, paddingTop: insets.top + (page ? 18 : 8), paddingHorizontal: page ? 28 : 14, maxWidth: page ? PAGE + 56 : 560, width: '100%', alignSelf: 'center' }}>
        {head}
        <View style={{ flex: 1 }} {...swipe}>
          <Timeline
            key={view + days[0]}
            days={days}
            occs={occs}
            map={map}
            today={today}
            looks={looks}
            holidays={data.show.holidays}
            land={land}
            scroll={p.scroll}
            onOpen={p.onOpen}
            onNew={p.onNew}
            onDay={(d) => p.onPos({ view: 'day', date: d, cal })}
          />
        </View>
        {sheets}
      </View>
    );
  }

  const month0 = date.slice(0, 7), split = two && view === 'month', width = page ? (split ? (inner - 16) * 0.66 : inner) : Math.min(room, MONTH_WIDTH) - 28;
  // Was in dem Monat noch ansteht, ohne Aufgaben und Rechnungen. Vergangene Monate ganz.
  const ahead = split ? occs.filter((o) => (!o.ev.kind || o.ev.kind === 'plan') && o.ev.art !== 'schule' && o.start <= `${month0}-31` && lastDay(o) >= (month0 === today.slice(0, 7) ? today : `${month0}-01`)) : [];
  const book = view === 'month' ? (
    <>
      <MonthTabs year={y} month={m} fit={width >= 720} onPick={(i) => { const first = `${y}-${String(i + 1).padStart(2, '0')}-01`; go(first.slice(0, 7) === today.slice(0, 7) ? today : first); }} />
      <View style={{ borderRadius: 28, borderWidth: 6, borderColor: t.wine, backgroundColor: t.page, boxShadow: t.glow, paddingHorizontal: 3, paddingTop: 6, paddingBottom: 8 }}>
        <View {...swipe}>
          <Text accessibilityRole="header" style={{ fontFamily: SCRIPT, fontSize: 38, lineHeight: 54, color: t.ink, paddingHorizontal: 12 }}>{MONTHS[m]}</Text>
          <MonthGrid weeks={weeks} month={month0} date={date} today={today} occs={occs} map={map} looks={looks} cell={(width - 18) / 7} holidays={data.show.holidays} land={land} onPick={go} />
        </View>
        <Focus key={month0} month={month0} value={data.focus[month0] ?? ''} onSave={p.onFocus} />
      </View>
    </>
  ) : null;
  return (
    <Screen key={view} bottomSpace={TAB_SPACE} maxWidth={view === 'month' ? MONTH_WIDTH : undefined}>
      {head}
      {p.hint}
      {view === 'year' ? (
        <YearGrid cols={page ? (inner >= 1000 ? 4 : inner >= 640 ? 3 : 2) : 2} year={y} today={today} map={map} looks={looks} holidays={data.show.holidays} land={land} focus={data.focus} onPick={(first) => p.onPos({ view: 'month', date: first.slice(0, 7) === today.slice(0, 7) ? today : first, cal })} />
      ) : view === 'month' ? (
        split ? (
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <View style={{ width }}>{book}</View>
            <View style={{ flex: 1, minWidth: 0, paddingTop: 2 }}>
              <Agenda {...p} date={date} occs={map[date] ?? []} />
              <Glass style={{ marginTop: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
                <Text accessibilityRole="header" style={[T.h2, { color: t.ink }]}>{month0 === today.slice(0, 7) ? 'Kommt diesen Monat' : `Im ${MONTHS[m]}`}</Text>
                {ahead.slice(0, 8).map((o) => <EventRow key={o.key} o={o} day={o.start < today && lastDay(o) >= today ? today : o.start} today={today} lead={leadOf(o, today)} onPress={() => p.onOpen(o)} />)}
                {ahead.length > 8 ? <TintButton label={`${ahead.length - 8} weitere in der Liste`} onPress={() => p.onPos({ view: 'list', date, cal })} style={{ marginTop: 8 }} /> : null}
                {!ahead.length ? <Text style={[T.body, { color: t.muted, marginTop: 4 }]}>Keine Termine.</Text> : null}
              </Glass>
            </View>
          </View>
        ) : <>{book}<Agenda {...p} date={date} occs={map[date] ?? []} /></>
      ) : <View style={{ maxWidth: 760 }}><List {...p} events={events} date={date} /></View>}
      <TintButton label="Anzeige anpassen" onPress={() => setSheet('show')} style={{ marginTop: 16, alignSelf: 'center' }} />
      {sheets}
    </Screen>
  );
}

/* ---------------- Monat ---------------- */
/** Reiter wie bei einem Buch, von Januar bis Dezember. */
function MonthTabs({ year, month, fit, onPick }: { year: number; month: number; /** Alle zwölf passen nebeneinander. */ fit?: boolean; onPick: (m: number) => void }) {
  const { t } = useStyles();
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const first = useRef(true);
  const W = 54;
  useEffect(() => { ref.current?.scrollTo({ x: Math.max(0, month * W - 130), animated: !first.current }); first.current = false; }, [month]);
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8, marginHorizontal: 20, marginBottom: -7, flexGrow: 0 }} contentContainerStyle={fit && { flexGrow: 1 }}>
      <View role="tablist" aria-label={`Monate ${year}`} style={[{ flexDirection: 'row' }, fit && { flex: 1 }]}>
        {MONTHS.map((name, i) => {
          const on = i === month;
          return (
            <Pressable key={name} role="tab" aria-selected={on} accessibilityLabel={name} onPress={() => onPick(i)} style={({ pressed }) => [{ width: fit ? undefined : W, flex: fit ? 1 : undefined, height: 50, paddingTop: 4, paddingRight: 3 }, pressed && { opacity: 0.7 }]}>
              <View style={{ flex: 1, borderTopLeftRadius: 14, borderTopRightRadius: 14, alignItems: 'center', justifyContent: 'center', paddingBottom: 5, backgroundColor: on ? t.wine : t.tab }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: on ? '#FFFFFF' : t.ink }}>{name.slice(0, 3)}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

/** Worum es in dem Monat geht. Speichert beim Verlassen des Feldes und kurz nach dem Tippen. */
function Focus({ month, value, onSave }: { month: string; value: string; onSave: (month: string, text: string) => void }) {
  const { t } = useStyles();
  const [text, setText] = useState(value);
  const last = useRef({ text: value, saved: value, onSave });
  last.current.text = text;
  last.current.onSave = onSave;
  const flush = () => { const l = last.current; if (l.text !== l.saved) { l.saved = l.text; l.onSave(month, l.text); } };
  useEffect(() => { const id = setTimeout(flush, 500); return () => clearTimeout(id); }, [text]);
  useEffect(() => flush, []);
  const label = `Worum geht es im ${MONTHS[+month.slice(5) - 1]}?`;
  return (
    <TextInput
      value={text} onChangeText={setText} onBlur={flush} placeholder={label} placeholderTextColor={t.muted} accessibilityLabel={label} maxLength={120} returnKeyType="done"
      style={{ height: 44, borderRadius: 16, marginTop: 8, marginHorizontal: 4, paddingHorizontal: 14, fontSize: 16, fontWeight: '600', color: t.ink, backgroundColor: t.tint }}
    />
  );
}

/** So viele Einträge stehen höchstens auf einem Feld, weitere als „+2“. */
const MARKS = 3, MONTH_WIDTH = 760;
/** Breite eines Textes, grob geschätzt: Passt er in eine Zeile? */
const textWidth = (text: string, size: number) => [...text].reduce((n, c) => n + (/[iljtfrI.,:;'!| ()-]/.test(c) ? 0.34 : /[mwMWGOQ]/.test(c) ? 0.88 : /[A-ZÄÖÜ]/.test(c) ? 0.7 : 0.6), 0) * size;
/** Bricht lange Wörter zur Not mitten im Wort um, mit Trennstrich, wo der Browser das kann. */
const BREAK = { hyphens: 'auto', overflowWrap: 'anywhere' } as object;

/** Was die Farben der Tage bedeuten. */
function Legend({ looks, days }: { looks: Record<string, Look>; days?: string[] }) {
  const { t, muted } = useStyles();
  const seen = new Set(days ? days.map((d) => looks[d]) : Object.values(looks));
  const shown = LOOKS.filter((l) => seen.has(l.id));
  if (!shown.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginTop: 8, marginHorizontal: 8 }}>
      {shown.map((l) => (
        <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 16, height: 16, borderRadius: 5, borderWidth: 1.5, borderColor: t.phase[l.id], backgroundColor: t.wash[l.id] }} />
          <Text style={[T.small, muted, { fontWeight: '600' }]}>{l.name}</Text>
        </View>
      ))}
    </View>
  );
}

/** Kleiner Zettel mit farbigem Rand. Der Untergrund ist deckend, damit er sich auch auf getönten Tagen abhebt. */
function Slip({ text, color, size: normal, width, lines, begins = true, ends = true }: { text: string; color: string; size: number; /** Platz für den Text. */ width: number; lines: number; begins?: boolean; ends?: boolean }) {
  const { t } = useStyles();
  // Lieber einen Hauch kleiner als mitten im Wort getrennt.
  const word = text.split(/[ -]/).reduce((a, b) => (textWidth(b, 1) > textWidth(a, 1) ? b : a)), size = [normal, normal - 0.5, normal - 1].find((n) => textWidth(word, n) - 0.2 * word.length <= width) ?? normal;
  return (
    <View style={[{ borderWidth: 1, borderColor: color, backgroundColor: t.dark ? '#2A0C20' : '#FFFFFF', overflow: 'hidden' }, begins ? { borderTopLeftRadius: 5, borderBottomLeftRadius: 5 } : { borderLeftWidth: 0 }, ends ? { borderTopRightRadius: 5, borderBottomRightRadius: 5 } : { borderRightWidth: 0 }]}>
      <View style={{ backgroundColor: color + (t.dark ? '59' : '24'), paddingVertical: 0.5 }}>
        <Text numberOfLines={lines} style={[{ fontSize: size, lineHeight: normal + 2, letterSpacing: -0.2, fontWeight: '600', textAlign: 'center', color: t.ink }, lines > 1 && BREAK]}>{text}</Text>
      </View>
    </View>
  );
}

const MonthGrid = React.memo(function MonthGrid(p: {
  weeks: string[][]; month: string; date: string; today: string; occs: Occ[]; map: Record<string, Occ[]>; looks: Record<string, Look>; /** Breite eines Feldes. */ cell: number; holidays: boolean; land: string | null; onPick: (d: string) => void;
}) {
  const { t, muted } = useStyles();
  const wide = p.cell > 70, size = wide ? 12 : 10, inner = p.cell - 8;
  // Die Berufsschule zeigt schon die Farbe. Steht etwas Eigenes darin, etwa „Klausur“, steht es auch auf dem Feld.
  const named = (o: Occ) => o.ev.art !== 'schule' || o.ev.title !== 'Berufsschule';
  const long = p.occs.filter((o) => isLong(o) && named(o));
  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        {WEEK.map((d) => <Text key={d} style={[muted, { flex: 1, fontSize: 12, fontWeight: '700', textAlign: 'center' }]}>{DAY_SHORT[d]}</Text>)}
      </View>
      <View role="radiogroup" aria-label="Tag wählen" style={{ marginTop: 4 }}>
        {p.weeks.map((week) => {
          // Mehrtägiges geht als Balken durch, darunter hat jeder Tag seine eigenen Zettel.
          const all = lanes(long, week), bars = all.filter((b) => b.lane < MARKS).map((b) => ({ ...b, lines: textWidth(b.o.ev.title, size) > (b.b - b.a + 1) * p.cell - 10 ? 2 : 1 }));
          const tops = [0];
          for (let i = 0; i < MARKS; i++) tops.push(tops[i] + Math.max(0, ...bars.filter((b) => b.lane === i).map((b) => b.lines * (size + 2) + 5)));
          return (
            <View key={week[0]} style={{ flexDirection: 'row' }}>
              {week.map((d, i) => {
                const list = p.map[d] ?? [], own = list.filter((o) => !o.ev.kind), more = list.length - own.length;
                const on = d === p.date, now = d === p.today, free = p.holidays ? holiday(d, p.land) : undefined, look = p.looks[d];
                const over = bars.filter((b) => b.a <= i && b.b >= i), notes = dayNotes(list.filter(named));
                // Ein einzelner weiterer Eintrag braucht nicht mehr Platz als „+1“.
                const room = Math.max(0, MARKS - over.length - (free ? 1 : 0)), shown = notes.length <= room + 1 ? notes : notes.slice(0, room);
                const hidden = notes.length - shown.length + all.filter((b) => b.lane >= MARKS && b.a <= i && b.b >= i).length;
                return (
                  <Pressable
                    key={d}
                    role="radio"
                    aria-checked={on}
                    accessibilityLabel={[longDay(d), now ? 'heute' : '', free, own.length ? plural(own.length, 'Termin', 'Termine') : '', look ? LOOKS.find((l) => l.id === look)!.name : '', more ? plural(more, 'weiterer Eintrag', 'weitere Einträge') : ''].filter(Boolean).join(', ')}
                    onPress={() => p.onPick(d)}
                    style={({ pressed }) => [{ flex: 1, minWidth: 0, minHeight: wide ? 84 : 58, padding: 1.5 }, !d.startsWith(p.month) && { opacity: 0.4 }, pressed && { opacity: 0.5 }]}
                  >
                    <View style={{ flex: 1, borderRadius: 11, paddingTop: on ? 1 : 2, paddingBottom: on ? 2 : 3, borderWidth: on ? 2 : 1, borderColor: on ? t.accent : t.tintEdge, backgroundColor: look ? t.wash[look] : t.field }}>
                      <View style={{ width: 26, height: 26, borderRadius: 13, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: now ? t.btn : 'transparent' }}>
                        <Text style={[T.num, { fontSize: 15, fontWeight: on || now || free ? '800' : '600', color: now ? t.btnText : free ? t.accent : t.ink }]}>{+d.slice(8)}</Text>
                      </View>
                      <View style={{ marginTop: tops[Math.max(0, ...over.map((b) => b.lane + 1))], gap: 2 }}>
                        {free ? <Slip text={free} color={t.accent} size={size} width={inner} lines={shown.length ? 3 : 4} /> : null}
                        {shown.map((o) => <Slip key={o.key} text={(wide && o.ev.from != null ? `${clock(o.ev.from)} ` : '') + o.ev.title} color={colorOf(t, o.ev)} size={size} width={inner} lines={free || shown.length > 1 ? 3 : 4} />)}
                        {hidden ? <Text style={[T.num, { textAlign: 'center', fontSize: 11, lineHeight: 13, fontWeight: '700', color: t.ink }]}>+{hidden}</Text> : null}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
              <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
                {bars.map((b) => (
                  <View key={b.o.key} style={{ position: 'absolute', top: 30 + tops[b.lane], left: `${(b.a / 7) * 100}%`, width: `${((b.b - b.a + 1) / 7) * 100}%`, paddingLeft: b.begins ? 3 : 0, paddingRight: b.ends ? 3 : 0 }}>
                    <Slip text={b.o.ev.title} color={colorOf(t, b.o.ev)} size={size} width={(b.b - b.a + 1) * p.cell - 10} lines={b.lines} begins={b.begins} ends={b.ends} />
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </View>
      <Legend looks={p.looks} days={p.weeks.flat().filter((d) => d.startsWith(p.month))} />
    </View>
  );
});

/* ---------------- Jahr ---------------- */
function YearGrid(p: { cols: number; year: number; today: string; map: Record<string, Occ[]>; looks: Record<string, Look>; holidays: boolean; land: string | null; focus: Record<string, string>; onPick: (first: string) => void }) {
  const { t, ink, muted } = useStyles();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5, marginTop: 4 }}>
      {MONTHS.map((name, m) => {
        const key = `${p.year}-${String(m + 1).padStart(2, '0')}`, weeks = monthWeeks(p.year, m), days = weeks.flat().filter((d) => d.startsWith(key));
        const seen = new Set(days.flatMap((d) => (p.map[d] ?? []).filter((o) => !o.ev.kind && o.ev.art !== 'schule').map((o) => o.key))).size, inSchool = days.filter((d) => p.looks[d] === 'schule').length;
        return (
          <View key={key} style={{ width: `${100 / p.cols}%`, padding: 5 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={[`${name} ${p.year}`, seen ? plural(seen, 'Termin', 'Termine') : '', inSchool ? plural(inSchool, 'Berufsschultag', 'Berufsschultage') : '', p.focus[key]].filter(Boolean).join(', ')} onPress={() => p.onPick(`${key}-01`)} style={({ pressed }) => pressed && { opacity: 0.6 }}>
              <Glass radius={20} style={{ paddingHorizontal: 8, paddingTop: 8, paddingBottom: 8, minHeight: 176 }}>
                <Text style={[T.h2, ink, { fontSize: 17, marginHorizontal: 4 }]}>{name}</Text>
                {p.focus[key] ? <Text numberOfLines={1} style={[muted, { fontSize: 12, lineHeight: 15, marginHorizontal: 4 }]}>{p.focus[key]}</Text> : null}
                <View style={{ marginTop: 4 }}>
                  {weeks.map((w) => (
                    <View key={w[0]} style={{ flexDirection: 'row' }}>
                      {w.map((d) => {
                        if (!d.startsWith(key)) return <View key={d} style={{ flex: 1, height: 21 }} />;
                        const now = d === p.today, free = p.holidays && holiday(d, p.land), has = (p.map[d] ?? []).some((o) => !o.ev.kind && o.ev.art !== 'schule');
                        return (
                          <View key={d} style={{ flex: 1, height: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: p.looks[d] ? t.wash[p.looks[d]] : 'transparent' }}>
                            <View style={{ width: 19, height: 19, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: has && !now ? 1.5 : 0, borderColor: t.accent, backgroundColor: now ? t.btn : 'transparent' }}>
                              <Text style={[T.num, { fontSize: 11, lineHeight: 14, fontWeight: now || free || has ? '800' : '500', color: now ? t.btnText : free ? t.accent : t.ink }]}>{+d.slice(8)}</Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ))}
                </View>
              </Glass>
            </Pressable>
          </View>
        );
      })}
      <View style={{ width: '100%', paddingHorizontal: 5 }}><Legend looks={p.looks} /></View>
      <Text style={[T.small, muted, { marginHorizontal: 12, marginTop: 6 }]}>Umrandet: Termine. Tippe auf einen Monat, um ihn zu öffnen.</Text>
    </View>
  );
}

/** Alles an einem Tag: Feiertag, Termine, Gewohnheiten und Ausgaben. */
function Agenda(p: DayActions & {
  data: CalData; pos: CalPos; date: string; today: string; occs: Occ[]; settings: Settings; months: Months; habits: HabitData;
  onOpen: (o: Occ) => void; onNew: (date: string) => void; onToggleHabit: (id: string, date: string) => void; onEntry: (e: Entry) => void; onSpend: (date: string) => void;
}) {
  const { t, ink, muted } = useStyles();
  const { date, today, data } = p;
  const past = date <= today;
  const free = data.show.holidays ? holiday(date, data.land) : undefined;
  const own = p.pos.cal !== 'ausbildung';
  const kind = useMemo(() => (p.pos.cal === 'privat' ? null : dayKind(data, phases(data), new Set(schoolDays(data)), date)), [data, date, p.pos.cal]);
  // Aufgaben und Rechnungen stehen hier zum Abhaken, auch wenn sie schon erledigt sind.
  const tasks = own && data.show.tasks ? tasksOn(p.tasks, date) : [];
  const bills = own && data.show.bills ? billsIn(p.settings, p.money, date.slice(0, 7)).filter((b) => b.date === date) : [];
  const occs = p.occs.filter((o) => o.ev.kind == null || o.ev.kind === 'plan');
  const isDone = (id: string) => (p.habits.log[id] ?? []).includes(date);
  const habits = own && data.show.habits && past ? p.habits.habits.filter((h) => isDone(h.id) || (h.created <= date && isDue(h, date))) : [];
  const entries = own && data.show.spending ? (p.months[date.slice(0, 7)] ?? []).filter((e) => e.date === date) : [];
  const rel = relDay(date, today);
  return (
    <Glass style={{ marginTop: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
      <Text accessibilityRole="header" style={[T.h2, ink]}>{rel ? `${rel}, ` : ''}{longDay(date)}</Text>
      {free ? <Text style={[T.body, { color: t.accent, fontWeight: '700', marginTop: 2 }]}>{free}</Text> : null}
      {kind?.kind === 'arbeit' ? <Text style={[T.body, muted, { fontWeight: '600', marginTop: 2 }]}>{kind.text}</Text> : null}
      {occs.map((o) => <View key={o.key} style={[s.line, { borderTopColor: t.edge }]}><EventRow o={o} day={date} today={today} onPress={() => p.onOpen(o)} /></View>)}
      {!occs.length ? <Text style={[T.body, muted, { marginTop: 6 }]}>Keine Termine.</Text> : null}
      {tasks.length ? <Text style={[T.small, muted, s.section]}>Aufgaben</Text> : null}
      {tasks.map((i) => <CheckRow key={i.task.id} on={i.done} label={i.task.title} star={i.task.prio} sub={i.task.at != null ? `${clock(i.task.at)} Uhr` : undefined} onCheck={() => p.onTask(i.task.id, i.day)} onPress={() => p.onOpenTask(i.task.id)} />)}
      {bills.length ? <Text style={[T.small, muted, s.section]}>Rechnungen</Text> : null}
      {bills.map((b) => <CheckRow key={b.key} on={b.paid} label={b.name} sub={b.kind === 'debt' ? 'Rate' : undefined} right={euro(b.amount)} onCheck={() => p.onPaid(b.key)} onPress={() => p.onOpenBill(b)} />)}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        <TintButton label="Termin anlegen" icon="+" onPress={() => p.onNew(date)} style={{ flexGrow: 1 }} />
        {own ? <TintButton label="Aufgabe anlegen" icon="+" onPress={() => p.onNewTask(date)} style={{ flexGrow: 1 }} /> : null}
      </View>

      {habits.length ? <Text style={[T.small, muted, s.section]}>Gewohnheiten</Text> : null}
      {habits.map((h) => {
        const done = isDone(h.id);
        return (
          <Pressable key={h.id} role="checkbox" aria-checked={done} accessibilityLabel={h.name} onPress={() => p.onToggleHabit(h.id, date)} style={({ pressed }) => [s.habit, pressed && { opacity: 0.6 }]}>
            <Text style={{ fontSize: 20, lineHeight: 27 }}>{h.icon}</Text>
            <Text style={[T.body, ink, { flex: 1, minWidth: 0, fontWeight: '600' }]}>{h.name}</Text>
            <View style={[s.check, done ? { backgroundColor: t.btn, borderColor: t.btn } : { borderColor: t.accent }]}>{done ? <Icon name="check" size={16} color={t.btnText} width={3} /> : null}</View>
          </Pressable>
        );
      })}

      {entries.length ? (
        <View style={[s.between, s.section]}>
          <Text style={[T.small, muted, { fontWeight: '700' }]}>Ausgaben</Text>
          <Text style={[T.small, muted, T.num, { fontWeight: '700' }]}>{euro(entries.reduce((a, e) => a + e.amount, 0))}</Text>
        </View>
      ) : null}
      {entries.map((e) => (
        <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={`${e.what || envName(p.settings, e.env)}, ${euro(e.amount)}, bearbeiten`} onPress={() => p.onEntry(e)} style={({ pressed }) => [s.habit, pressed && { opacity: 0.6 }]}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[T.body, ink, { fontWeight: '600' }]}>{e.what || envName(p.settings, e.env)}</Text>
            {e.what ? <Text style={[T.small, muted]}>{envName(p.settings, e.env)}</Text> : null}
          </View>
          <Text style={[T.body, ink, T.num, { fontWeight: '600' }]}>{euro(e.amount)}</Text>
        </Pressable>
      ))}
      {own && data.show.spending && past ? <TintButton label="Ausgabe eintragen" icon="+" onPress={() => p.onSpend(date)} style={{ marginTop: 10 }} /> : null}
    </Glass>
  );
}

/* ---------------- Liste und Suche ---------------- */
function List(p: { data: CalData; events: CalEvent[]; date: string; today: string; onOpen: (o: Occ) => void }) {
  const { t, ink, muted } = useStyles();
  const [query, setQuery] = useState('');
  const [more, setMore] = useState(1);
  const end = plusDays(p.date, LIST_DAYS * more - 1);
  const groups = useMemo(() => {
    const out: Record<string, Occ[]> = {};
    // Mehrtägige stehen nur einmal da, am ersten sichtbaren Tag.
    for (const o of occurrences(p.events, p.date, end)) (out[o.start < p.date ? p.date : o.start] ??= []).push(o);
    if (p.data.show.holidays) for (let d = p.date; d <= end; d = plusDays(d, 1)) if (holiday(d, p.data.land)) out[d] ??= [];
    return Object.keys(out).sort().map((d) => ({ d, occs: out[d] }));
  }, [p.data, p.events, p.date, end]);
  const searching = !!query.trim();
  const hits = useMemo(() => searchEvents(p.events, query, p.today), [p.events, query, p.today]);
  const none = !groups.some((g) => g.occs.length);
  return (
    <>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Alle Termine durchsuchen"
        placeholderTextColor={t.faint}
        accessibilityLabel="Termine durchsuchen"
        returnKeyType="search"
        autoCorrect={false}
        style={[s.field, { marginTop: 10, backgroundColor: t.field, borderColor: t.edge, color: t.ink }]}
      />
      {searching ? (
        <>
          <Text accessibilityLiveRegion="polite" style={[T.small, ink, { marginHorizontal: 14, marginTop: 10, fontWeight: '600', fontSize: 14 }]}>
            {hits.length ? `${hits.length} Treffer` : 'Keine Treffer.'}
          </Text>
          {hits.length ? (
            <Glass style={{ marginTop: 10, paddingHorizontal: 16, paddingVertical: 6 }}>
              {hits.map((o, i) => <View key={o.key} style={i ? [s.line, { borderTopColor: t.edge }] : null}><EventRow o={o} day={o.start} today={p.today} lead={leadOf(o, p.today)} onPress={() => p.onOpen(o)} /></View>)}
            </Glass>
          ) : null}
        </>
      ) : (
        <>
          {none ? <Text style={[T.body, muted, { margin: 12, marginBottom: 0 }]}>Keine Termine bis zum {+end.slice(8)}. {MONTHS[+end.slice(5, 7) - 1]}{end.slice(0, 4) !== p.today.slice(0, 4) ? ` ${end.slice(0, 4)}` : ''}. Tippe unten auf das Plus, um einen anzulegen.</Text> : null}
          {groups.map(({ d, occs }) => {
            const rel = relDay(d, p.today);
            return (
              <Glass key={d} style={{ marginTop: 10, paddingHorizontal: 16, paddingVertical: 12 }}>
                <Text accessibilityRole="header" style={[T.small, muted, { fontSize: 14, fontWeight: '700' }]}>{rel ? `${rel}, ` : ''}{longDay(d)}{d.slice(0, 4) !== p.today.slice(0, 4) ? ` ${d.slice(0, 4)}` : ''}</Text>
                {p.data.show.holidays && holiday(d, p.data.land) ? <Text style={[T.body, { color: t.accent, fontWeight: '700' }]}>{holiday(d, p.data.land)}</Text> : null}
                {occs.map((o) => <EventRow key={o.key} o={o} day={d} today={p.today} onPress={() => p.onOpen(o)} />)}
              </Glass>
            );
          })}
          <TintButton label={`Weitere ${LIST_DAYS} Tage`} onPress={() => setMore(more + 1)} style={{ marginTop: 14 }} />
        </>
      )}
    </>
  );
}

/* ---------------- Zu einem Monat springen ---------------- */
function JumpSheet(p: { date: string; today: string; onClose: () => void; onPick: (d: string) => void }) {
  const { t, ink } = useStyles();
  const [y, setY] = useState(+p.date.slice(0, 4));
  const m = +p.date.slice(5, 7) - 1;
  return (
    <Sheet title="Zu welchem Monat?" onClose={p.onClose}>
      <View style={[s.between, { justifyContent: 'center', gap: 18 }]}>
        <IconButton accessibilityLabel="Ein Jahr früher" disabled={y <= 1900} onPress={() => setY(y - 1)}><Icon name="back" size={20} color={t.ink} width={2.5} /></IconButton>
        <Text style={[T.h2, ink, T.num, { fontSize: 20, minWidth: 56, textAlign: 'center' }]}>{y}</Text>
        <IconButton accessibilityLabel="Ein Jahr später" disabled={y >= 2199} onPress={() => setY(y + 1)}><Icon name="next" size={20} color={t.ink} width={2.5} /></IconButton>
      </View>
      {[0, 3, 6, 9].map((r) => (
        <View key={r} style={{ flexDirection: 'row', gap: 8 }}>
          {[r, r + 1, r + 2].map((i) => {
            const first = `${y}-${String(i + 1).padStart(2, '0')}-01`;
            return <View key={i} style={{ flex: 1 }}><Chip label={shortMonth(i)} selected={i === m && y === +p.date.slice(0, 4)} onPress={() => p.onPick(first.slice(0, 7) === p.today.slice(0, 7) ? p.today : first)} /></View>;
          })}
        </View>
      ))}
    </Sheet>
  );
}

const s = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 7 },
  line: { borderTopWidth: StyleSheet.hairlineWidth * 2, marginTop: 4, paddingTop: 2 },
  section: { fontWeight: '700', marginTop: 18, marginBottom: 2 },
  habit: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  field: { height: 46, borderRadius: 23, borderWidth: 1, paddingHorizontal: 14, fontSize: 16 },
});
