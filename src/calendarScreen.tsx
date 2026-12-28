// Kalender: Monat, Woche, Tag und Liste.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MONTHS, envName, euro, longDay, type Entry, type Settings } from './logic';
import { DAY_SHORT, isDue, type HabitData } from './habits';
import type { Months } from './stats';
import {
  WEEK, byDay, catName, clock, holiday, isOver, isoWeek, lanes, lastDay, monday, monthWeeks, occurrences, plusDays, plusMonths, relDay, searchEvents, shortDay,
  shortMonth, timeOn, type CalData, type Occ, type Show,
} from './calendar';
import { Timeline, nowMinute } from './timeline';
import { type as T } from './theme';
import { Chip, Glass, GlassButton, Icon, IconButton, MonthNav, Screen, Segments, Sheet, Switch, TAB_SPACE, TintButton, useStyles, useSwipe } from './ui';

export type CalView = 'month' | 'week' | 'day' | 'list';
export type CalPos = { view: CalView; date: string };
const VIEWS: { id: CalView; label: string }[] = [{ id: 'month', label: 'Monat' }, { id: 'week', label: 'Woche' }, { id: 'day', label: 'Tag' }, { id: 'list', label: 'Liste' }];
const UNITS: Record<CalView, [string, string]> = {
  month: ['Vorheriger Monat', 'Nächster Monat'], week: ['Vorherige Woche', 'Nächste Woche'], day: ['Vorheriger Tag', 'Nächster Tag'], list: ['Vorheriger Monat', 'Nächster Monat'],
};
const LIST_DAYS = 90;

/** Zeile für einen Termin. Links stehen zwei kurze Angaben, sonst Anfang und Ende. */
export function EventRow({ o, day, today, lead, onPress }: { o: Occ; day: string; today: string; lead?: [string, string]; onPress: () => void }) {
  const { t, ink, muted } = useStyles();
  const [a, b] = lead ?? timeOn(o, day).split(' bis ');
  const last = lastDay(o);
  const info = [last > day ? `bis ${shortDay(last)}` : '', catName(o.ev.cat), o.ev.place, o.ev.cost ? euro(o.ev.cost) : ''].filter(Boolean).join(', ');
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
      <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: t.cat[o.ev.cat] }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.body, ink, { fontWeight: '600' }]}>{o.ev.title}</Text>
        <Text numberOfLines={2} style={[T.small, muted]}>{info}</Text>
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

export function CalendarScreen(p: {
  data: CalData; pos: CalPos; today: string; settings: Settings; months: Months; habits: HabitData; notice?: React.ReactNode;
  scroll: React.MutableRefObject<number | null>;
  onPos: (pos: CalPos) => void; onOpen: (o: Occ) => void; onNew: (date: string, minute?: number) => void; onShow: (s: Show) => void;
  onToggleHabit: (id: string, date: string) => void; onEntry: (e: Entry) => void; onSpend: (date: string) => void;
}) {
  const { data, today } = p;
  const { view, date } = p.pos;
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < 360;
  const [sheet, setSheet] = useState<'jump' | 'show' | null>(null);
  const y = +date.slice(0, 4), m = +date.slice(5, 7) - 1;
  const go = (d: string) => p.onPos({ view, date: d });

  // Nur berechnen, was gerade zu sehen ist.
  const weeks = useMemo(() => monthWeeks(y, m), [y, m]);
  const weekStart = monday(date);
  const days = useMemo(() => (view === 'month' ? weeks.flat() : view === 'week' ? Array.from({ length: 7 }, (_, i) => plusDays(weekStart, i)) : [date]), [view, weeks, view === 'week' ? weekStart : date]);
  const occs = useMemo(() => (view === 'list' ? [] : occurrences(data.events, days[0], days[days.length - 1])), [data.events, days, view]);
  const map = useMemo(() => byDay(occs, days[0], days[days.length - 1]), [occs, days]);

  const step = (by: number) => {
    if (view === 'week') return go(plusDays(date, 7 * by));
    if (view === 'day') return go(plusDays(date, by));
    const first = plusMonths(date.slice(0, 8) + '01', by);
    go(first.slice(0, 7) === today.slice(0, 7) ? today : first);
  };
  const swipe = useSwipe(() => step(1), () => step(-1));
  const year = y !== +today.slice(0, 4) ? ` ${y}` : '';
  const month = narrow || view === 'week' ? shortMonth(m) : MONTHS[m];
  const label = view === 'month' ? month + year : view === 'week' ? `${month}, KW ${isoWeek(date)}` : view === 'day' ? shortDay(date) + (narrow ? '' : year) : `Ab ${+date.slice(8)}. ${shortMonth(m)}${narrow ? '' : year}`;

  const head = (
    <View>
      <View style={[s.between, { minHeight: 44 }]}>
        <MonthNav label={label} unit={UNITS[view]} onPrev={() => step(-1)} onNext={() => step(1)} onLabel={() => setSheet('jump')} minLabel={narrow ? 84 : 116} />
        {date !== today ? <TintButton label="Heute" onPress={() => go(today)} /> : null}
      </View>
      {p.notice}
      <View style={{ marginTop: 10 }}>
        <Segments label="Ansicht" items={VIEWS} value={view} onChange={(v) => { p.scroll.current = null; p.onPos({ view: v, date }); }} />
      </View>
    </View>
  );
  const sheets = (
    <>
      {sheet === 'jump' ? <JumpSheet date={date} today={today} onClose={() => setSheet(null)} onPick={(d) => { setSheet(null); go(d); }} /> : null}
      {sheet === 'show' ? (
        <Sheet title="Was soll der Kalender zeigen?" onClose={() => setSheet(null)}>
          <Switch label="Feiertage" hint="Alle, die in ganz Deutschland gelten" on={data.show.holidays} onChange={(v) => p.onShow({ ...data.show, holidays: v })} />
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
            scroll={p.scroll}
            onOpen={p.onOpen}
            onNew={p.onNew}
            onDay={(d) => p.onPos({ view: 'day', date: d })}
          />
        </View>
        {sheets}
      </View>
    );
  }

  return (
    <Screen bottomSpace={TAB_SPACE}>
      {head}
      {view === 'month' ? (
        <>
          <View {...swipe}>
            <MonthGrid weeks={weeks} month={date.slice(0, 7)} date={date} today={today} occs={occs} map={map} holidays={data.show.holidays} onPick={go} />
          </View>
          <Agenda {...p} date={date} occs={map[date] ?? []} />
        </>
      ) : <List {...p} date={date} />}
      <TintButton label="Anzeige anpassen" onPress={() => setSheet('show')} style={{ marginTop: 16, alignSelf: 'center' }} />
      {sheets}
    </Screen>
  );
}

/* ---------------- Monat ---------------- */
const MARKS = 3;
const MonthGrid = React.memo(function MonthGrid(p: {
  weeks: string[][]; month: string; date: string; today: string; occs: Occ[]; map: Record<string, Occ[]>; holidays: boolean; onPick: (d: string) => void;
}) {
  const { t, muted } = useStyles();
  return (
    <Glass style={{ marginTop: 10, paddingHorizontal: 6, paddingTop: 10, paddingBottom: 6 }}>
      <View style={{ flexDirection: 'row' }}>
        {WEEK.map((d) => <Text key={d} style={[muted, { flex: 1, fontSize: 12, textAlign: 'center' }]}>{DAY_SHORT[d]}</Text>)}
      </View>
      <View role="radiogroup" aria-label="Tag wählen">
        {p.weeks.map((week) => (
          <View key={week[0]} style={{ flexDirection: 'row', height: 56 }}>
            {week.map((d) => {
              const on = d === p.date, now = d === p.today, n = p.map[d]?.length ?? 0, free = p.holidays ? holiday(d) : undefined;
              return (
                <Pressable
                  key={d}
                  role="radio"
                  aria-checked={on}
                  accessibilityLabel={[longDay(d), now ? 'heute' : '', free, n === 1 ? '1 Termin' : n ? `${n} Termine` : ''].filter(Boolean).join(', ')}
                  onPress={() => p.onPick(d)}
                  style={({ pressed }) => [{ flex: 1, alignItems: 'center', paddingTop: 3 }, !d.startsWith(p.month) && { opacity: 0.45 }, pressed && { opacity: 0.5 }]}
                >
                  <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: on ? t.btn : now ? t.accent : 'transparent', backgroundColor: on ? t.btn : 'transparent' }}>
                    <Text style={[T.num, { fontSize: 16, fontWeight: on || now || free ? '800' : '500', color: on ? t.btnText : now || free ? t.accent : t.ink }]}>{+d.slice(8)}</Text>
                  </View>
                </Pressable>
              );
            })}
            {/* Ein Strich je Termin, bei mehrtägigen durchgehend. */}
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 39 }}>
              {lanes(p.occs, week).filter((l) => l.lane < MARKS).map((l) => {
                const wide = l.b > l.a || !l.begins || !l.ends;
                return (
                  <View key={l.o.key} style={{ position: 'absolute', top: l.lane * 5, left: `${(l.a / 7) * 100}%`, width: `${((l.b - l.a + 1) / 7) * 100}%`, paddingLeft: l.begins ? (wide ? 6 : 15) : 0, paddingRight: l.ends ? (wide ? 6 : 15) : 0 }}>
                    <View style={{ height: 4, borderRadius: 2, backgroundColor: t.cat[l.o.ev.cat] }} />
                  </View>
                );
              })}
            </View>
          </View>
        ))}
      </View>
    </Glass>
  );
});

/** Alles an einem Tag: Feiertag, Termine, Gewohnheiten und Ausgaben. */
function Agenda(p: {
  data: CalData; date: string; today: string; occs: Occ[]; settings: Settings; months: Months; habits: HabitData;
  onOpen: (o: Occ) => void; onNew: (date: string) => void; onToggleHabit: (id: string, date: string) => void; onEntry: (e: Entry) => void; onSpend: (date: string) => void;
}) {
  const { t, ink, muted } = useStyles();
  const { date, today, data } = p;
  const past = date <= today;
  const free = data.show.holidays ? holiday(date) : undefined;
  const isDone = (id: string) => (p.habits.log[id] ?? []).includes(date);
  const habits = data.show.habits && past ? p.habits.habits.filter((h) => isDone(h.id) || (h.created <= date && isDue(h, date))) : [];
  const entries = data.show.spending ? (p.months[date.slice(0, 7)] ?? []).filter((e) => e.date === date) : [];
  const rel = relDay(date, today);
  return (
    <Glass style={{ marginTop: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
      <Text accessibilityRole="header" style={[T.h2, ink]}>{rel ? `${rel}, ` : ''}{longDay(date)}</Text>
      {free ? <Text style={[T.body, { color: t.accent, fontWeight: '700', marginTop: 2 }]}>{free}</Text> : null}
      {p.occs.map((o) => <View key={o.key} style={[s.line, { borderTopColor: t.edge }]}><EventRow o={o} day={date} today={today} onPress={() => p.onOpen(o)} /></View>)}
      {!p.occs.length ? <Text style={[T.body, muted, { marginTop: 6 }]}>Keine Termine.</Text> : null}
      <TintButton label="Termin anlegen" icon="+" onPress={() => p.onNew(date)} style={{ marginTop: 10 }} />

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
      {data.show.spending && past ? <TintButton label="Ausgabe eintragen" icon="+" onPress={() => p.onSpend(date)} style={{ marginTop: 10 }} /> : null}
    </Glass>
  );
}

/* ---------------- Liste und Suche ---------------- */
function List(p: { data: CalData; date: string; today: string; onOpen: (o: Occ) => void }) {
  const { t, ink, muted } = useStyles();
  const [query, setQuery] = useState('');
  const [more, setMore] = useState(1);
  const end = plusDays(p.date, LIST_DAYS * more - 1);
  const groups = useMemo(() => {
    const out: Record<string, Occ[]> = {};
    // Mehrtägige stehen nur einmal da, am ersten sichtbaren Tag.
    for (const o of occurrences(p.data.events, p.date, end)) (out[o.start < p.date ? p.date : o.start] ??= []).push(o);
    if (p.data.show.holidays) for (let d = p.date; d <= end; d = plusDays(d, 1)) if (holiday(d)) out[d] ??= [];
    return Object.keys(out).sort().map((d) => ({ d, occs: out[d] }));
  }, [p.data, p.date, end]);
  const searching = !!query.trim();
  const hits = useMemo(() => searchEvents(p.data.events, query, p.today), [p.data.events, query, p.today]);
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
                {p.data.show.holidays && holiday(d) ? <Text style={[T.body, { color: t.accent, fontWeight: '700' }]}>{holiday(d)}</Text> : null}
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
