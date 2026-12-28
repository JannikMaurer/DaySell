// Kalender: Jahr, Monat, Woche, Tag und Liste.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MONTHS, envName, euro, longDay, plural, type Entry, type Settings } from './logic';
import { DAY_SHORT, isDue, type HabitData } from './habits';
import type { Months } from './stats';
import {
  WEEK, byDay, clock, holiday, isOver, isoWeek, labelOf, lanes, lastDay, monday, monthWeeks, occurrences, plusDays, plusMonths, relDay, searchEvents, shortDay,
  shortMonth, timeOn, type CalData, type CalEvent, type Occ, type Show,
} from './calendar';
import { dayKind, phases, schoolDays } from './training';
import { tasksOn, type Task } from './tasks';
import { billsIn, type Bill, type MoneyData } from './money';
import { Timeline, nowMinute } from './timeline';
import { SCRIPT, colorOf, type as T } from './theme';
import { CheckRow, Chip, Glass, GlassButton, Icon, IconButton, MonthNav, Screen, Segments, Sheet, Switch, TAB_SPACE, TintButton, useStyles, useSwipe } from './ui';

export type CalView = 'year' | 'month' | 'week' | 'day' | 'list';
/** cal: welcher Kalender zu sehen ist. */
export type Cal = 'all' | 'privat' | 'ausbildung';
export type CalPos = { view: CalView; date: string; cal: Cal };
const CALS: { id: Cal; label: string }[] = [{ id: 'all', label: 'Alles' }, { id: 'privat', label: 'Privat' }, { id: 'ausbildung', label: 'Ausbildung' }];
const VIEWS: { id: CalView; label: string }[] = [{ id: 'year', label: 'Jahr' }, { id: 'month', label: 'Monat' }, { id: 'week', label: 'Woche' }, { id: 'day', label: 'Tag' }, { id: 'list', label: 'Liste' }];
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

type DayActions = {
  tasks: Task[]; money: MoneyData; onTask: (id: string, day: string | null) => void; onOpenTask: (id: string) => void; onNewTask: (date: string) => void;
  onPaid: (key: string) => void; onOpenBill: (b: Bill) => void;
};
export function CalendarScreen(p: DayActions & {
  data: CalData; /** Aufgaben, Rechnungen und Pläne, die mit im Kalender stehen. */ derived: CalEvent[]; pos: CalPos; today: string; settings: Settings; months: Months; habits: HabitData; notice?: React.ReactNode;
  scroll: React.MutableRefObject<number | null>;
  onPos: (pos: CalPos) => void; onOpen: (o: Occ) => void; onNew: (date: string, minute?: number) => void; onShow: (s: Show) => void; onFocus: (month: string, text: string) => void; hint?: React.ReactNode;
  onToggleHabit: (id: string, date: string) => void; onEntry: (e: Entry) => void; onSpend: (date: string) => void;
}) {
  const { data, today } = p;
  const { t } = useStyles();
  const { view, date, cal } = p.pos;
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < 360;
  const [sheet, setSheet] = useState<'jump' | 'show' | null>(null);
  const y = +date.slice(0, 4), m = +date.slice(5, 7) - 1;
  const go = (d: string) => p.onPos({ view, date: d, cal });
  // Der Praxiseinsatz geht über Monate. Er steht bei der Ausbildung und als Zeile am Tag, nicht als Balken.
  const events = useMemo(() => [...data.events.filter((e) => e.art !== 'einsatz' && (cal === 'all' || !!e.art === (cal === 'ausbildung'))), ...(cal === 'ausbildung' ? [] : p.derived)], [data.events, p.derived, cal]);
  const school = useMemo(() => new Set(cal === 'privat' ? [] : schoolDays(data)), [data, cal]);
  const land = data.land;

  // Nur berechnen, was gerade zu sehen ist.
  const weeks = useMemo(() => monthWeeks(y, m), [y, m]);
  const weekStart = monday(date);
  const days = useMemo(() => (view === 'year' ? [`${y}-01-01`, `${y}-12-31`] : view === 'month' ? weeks.flat() : view === 'week' ? Array.from({ length: 7 }, (_, i) => plusDays(weekStart, i)) : [date]), [view, weeks, view === 'week' ? weekStart : view === 'year' ? y : date]);
  const occs = useMemo(() => (view === 'list' ? [] : occurrences(events, days[0], days[days.length - 1])), [events, days, view]);
  const map = useMemo(() => byDay(occs, days[0], days[days.length - 1]), [occs, days]);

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

  const head = (
    <View>
      <View style={[s.between, { minHeight: 44 }]}>
        <MonthNav label={label} unit={UNITS[view]} onPrev={() => step(-1)} onNext={() => step(1)} onLabel={() => setSheet('jump')} minLabel={narrow ? 84 : 116} />
        {date !== today ? <TintButton label="Heute" onPress={() => go(today)} /> : null}
      </View>
      {p.notice}
      <View style={{ marginTop: 10 }}>
        <Segments label="Ansicht" items={VIEWS} value={view} onChange={(v) => { p.scroll.current = null; p.onPos({ view: v, date, cal }); }} />
      </View>
      <View role="radiogroup" aria-label="Kalender" style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
        {CALS.map((c) => {
          const on = c.id === cal;
          return (
            <Pressable key={c.id} role="radio" aria-checked={on} accessibilityLabel={c.label} onPress={() => p.onPos({ view, date, cal: c.id })} style={({ pressed }) => [{ flex: 1, height: 44, justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
              <View style={{ height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: on ? t.accent : t.tintEdge, backgroundColor: on ? t.tint : 'transparent' }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: on ? t.accent : t.muted }}>{c.label}</Text>
              </View>
            </Pressable>
          );
        })}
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

  if (view === 'week' || view === 'day') {
    return (
      <View style={{ flex: 1, paddingTop: insets.top + 8, paddingHorizontal: 14, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        {head}
        <View style={{ flex: 1 }} {...swipe}>
          <Timeline
            key={view + days[0]}
            days={days}
            occs={occs}
            map={map}
            today={today}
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

  return (
    <Screen bottomSpace={TAB_SPACE}>
      {head}
      {p.hint}
      {view === 'year' ? (
        <YearGrid year={y} today={today} map={map} school={school} holidays={data.show.holidays} land={land} focus={data.focus} onPick={(first) => p.onPos({ view: 'month', date: first.slice(0, 7) === today.slice(0, 7) ? today : first, cal })} />
      ) : view === 'month' ? (
        <>
          <MonthTabs year={y} month={m} onPick={(i) => { const first = `${y}-${String(i + 1).padStart(2, '0')}-01`; go(first.slice(0, 7) === today.slice(0, 7) ? today : first); }} />
          <View style={{ borderRadius: 28, borderWidth: 6, borderColor: t.wine, backgroundColor: t.page, boxShadow: t.glow, paddingHorizontal: 5, paddingTop: 6, paddingBottom: 8 }}>
            <View {...swipe}>
              <Text accessibilityRole="header" style={{ fontFamily: SCRIPT, fontSize: 38, lineHeight: 54, color: t.ink, paddingHorizontal: 12 }}>{MONTHS[m]}</Text>
              <MonthGrid weeks={weeks} month={date.slice(0, 7)} date={date} today={today} occs={occs} map={map} school={school} holidays={data.show.holidays} land={land} onPick={go} />
            </View>
            <Focus key={date.slice(0, 7)} month={date.slice(0, 7)} value={data.focus[date.slice(0, 7)] ?? ''} onSave={p.onFocus} />
          </View>
          <Agenda {...p} date={date} occs={map[date] ?? []} />
        </>
      ) : <List {...p} events={events} date={date} />}
      <TintButton label="Anzeige anpassen" onPress={() => setSheet('show')} style={{ marginTop: 16, alignSelf: 'center' }} />
      {sheets}
    </Screen>
  );
}

/* ---------------- Monat ---------------- */
/** Reiter wie bei einem Buch, von Januar bis Dezember. */
function MonthTabs({ year, month, onPick }: { year: number; month: number; onPick: (m: number) => void }) {
  const { t } = useStyles();
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const first = useRef(true);
  const W = 54;
  useEffect(() => { ref.current?.scrollTo({ x: Math.max(0, month * W - 130), animated: !first.current }); first.current = false; }, [month]);
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8, marginHorizontal: 20, marginBottom: -7, flexGrow: 0 }}>
      <View role="tablist" aria-label={`Monate ${year}`} style={{ flexDirection: 'row' }}>
        {MONTHS.map((name, i) => {
          const on = i === month;
          return (
            <Pressable key={name} role="tab" aria-selected={on} accessibilityLabel={name} onPress={() => onPick(i)} style={({ pressed }) => [{ width: W, height: 50, paddingTop: 4, paddingRight: 3 }, pressed && { opacity: 0.7 }]}>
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

const MARKS = 3;
/** Getönte Tage: Berufsschule. */
const schoolTint = (t: ReturnType<typeof useStyles>['t']) => t.cat.arbeit + (t.dark ? '66' : '2E');
const MonthGrid = React.memo(function MonthGrid(p: {
  weeks: string[][]; month: string; date: string; today: string; occs: Occ[]; map: Record<string, Occ[]>; school: Set<string>; holidays: boolean; land: string | null; onPick: (d: string) => void;
}) {
  const { t, muted } = useStyles();
  // Berufsschultage sind getönt und brauchen keinen Strich.
  const bars = p.occs.filter((o) => o.ev.art !== 'schule');
  const anySchool = p.weeks.flat().some((d) => d.startsWith(p.month) && p.school.has(d));
  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        {WEEK.map((d) => <Text key={d} style={[muted, { flex: 1, fontSize: 12, fontWeight: '700', textAlign: 'center' }]}>{DAY_SHORT[d]}</Text>)}
      </View>
      <View role="radiogroup" aria-label="Tag wählen" style={{ marginTop: 4 }}>
        {p.weeks.map((week) => (
          <View key={week[0]} style={{ flexDirection: 'row', height: 58 }}>
            {week.map((d) => {
              const list = p.map[d] ?? [], own = list.filter((o) => !o.ev.kind).length, more = list.length - own;
              const on = d === p.date, now = d === p.today, free = p.holidays ? holiday(d, p.land) : undefined, school = p.school.has(d);
              return (
                <Pressable
                  key={d}
                  role="radio"
                  aria-checked={on}
                  accessibilityLabel={[longDay(d), now ? 'heute' : '', free, own ? plural(own, 'Termin', 'Termine') : '', school ? 'Berufsschule' : '', more ? plural(more, 'weiterer Eintrag', 'weitere Einträge') : ''].filter(Boolean).join(', ')}
                  onPress={() => p.onPick(d)}
                  style={({ pressed }) => [{ flex: 1, padding: 2 }, !d.startsWith(p.month) && { opacity: 0.4 }, pressed && { opacity: 0.5 }]}
                >
                  <View style={{ flex: 1, borderRadius: 12, alignItems: 'center', paddingTop: on ? 2 : 3, borderWidth: on ? 2 : 1, borderColor: on ? t.accent : t.tintEdge, backgroundColor: school ? schoolTint(t) : t.field }}>
                    <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: now ? t.btn : 'transparent' }}>
                      <Text style={[T.num, { fontSize: 15, fontWeight: on || now || free ? '800' : '600', color: now ? t.btnText : free ? t.accent : t.ink }]}>{+d.slice(8)}</Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
            {/* Ein Strich je Termin, bei mehrtägigen durchgehend. */}
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 35 }}>
              {lanes(bars, week).filter((l) => l.lane < MARKS).map((l) => {
                const wide = l.b > l.a || !l.begins || !l.ends;
                return (
                  <View key={l.o.key} style={{ position: 'absolute', top: l.lane * 6, left: `${(l.a / 7) * 100}%`, width: `${((l.b - l.a + 1) / 7) * 100}%`, paddingLeft: l.begins ? (wide ? 7 : 14) : 0, paddingRight: l.ends ? (wide ? 7 : 14) : 0 }}>
                    <View style={{ height: 4, borderRadius: 2, backgroundColor: colorOf(t, l.o.ev) }} />
                  </View>
                );
              })}
            </View>
          </View>
        ))}
      </View>
      {anySchool ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, marginHorizontal: 8 }}>
          <View style={{ width: 16, height: 16, borderRadius: 5, borderWidth: 1, borderColor: t.tintEdge, backgroundColor: schoolTint(t) }} />
          <Text style={[T.small, muted]}>Berufsschule</Text>
        </View>
      ) : null}
    </View>
  );
});

/* ---------------- Jahr ---------------- */
function YearGrid(p: { year: number; today: string; map: Record<string, Occ[]>; school: Set<string>; holidays: boolean; land: string | null; focus: Record<string, string>; onPick: (first: string) => void }) {
  const { t, ink, muted } = useStyles();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5, marginTop: 4 }}>
      {MONTHS.map((name, m) => {
        const key = `${p.year}-${String(m + 1).padStart(2, '0')}`, weeks = monthWeeks(p.year, m), days = weeks.flat().filter((d) => d.startsWith(key));
        const seen = new Set(days.flatMap((d) => (p.map[d] ?? []).filter((o) => !o.ev.kind && o.ev.art !== 'schule').map((o) => o.key))).size, inSchool = days.filter((d) => p.school.has(d)).length;
        return (
          <View key={key} style={{ width: '50%', padding: 5 }}>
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
                          <View key={d} style={{ flex: 1, height: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: p.school.has(d) ? schoolTint(t) : 'transparent' }}>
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
      <Text style={[T.small, muted, { marginHorizontal: 12, marginTop: 6 }]}>Umrandet: Termine.{p.school.size ? ' Getönt: Berufsschule.' : ''} Tippe auf einen Monat, um ihn zu öffnen.</Text>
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
