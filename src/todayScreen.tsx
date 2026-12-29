// Heute: eine aufgeschlagene Buchseite je Tag, mit Stunden, Prioritäten, Aufgaben und Gewohnheiten.
import React, { useMemo } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { MONTHS, euro, longDay, plural, type MonthCalc } from './logic';
import { DAY_SHORT, isDue, type HabitData } from './habits';
import { clock, holiday, isBanner, isoWeek, monday, occurrences, plusDays, relDay, shortDay, timeOn, weekday, type CalData, type CalEvent, type Occ } from './calendar';
import { billsIn, type MoneyData } from './money';
import type { Settings } from './logic';
import { openNow, tasksOn } from './tasks';
import { dayLooks, phases, schoolDays, workDay } from './training';
import { noteOf, setNote, type DayData } from './days';
import { nowMinute } from './timeline';
import type { DayActions } from './calendarScreen';
import { SCRIPT, SERIF, colorOf, type as T } from './theme';
import { Book, PageTitle, QuickAdd, TopThree } from './book';
import { CheckRow, Icon, MonthNav, PageHead, Screen, TintButton, TopBar, GlassButton, useStyles } from './ui';
import { useShell } from './shellContext';

const NAMES = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

/** Termin als kurze Zeile mit farbigem Rand. */
export function Mini({ o, day, onPress, small }: { o: Occ; day: string; onPress: () => void; small?: boolean }) {
  const { t, ink, muted } = useStyles(), time = timeOn(o, day), color = colorOf(t, o.ev);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${o.ev.title}, ${time} öffnen`} onPress={onPress} style={({ pressed }) => [{ minHeight: small ? 32 : 40, borderRadius: 10, borderLeftWidth: 4, borderLeftColor: color, backgroundColor: color + (t.dark ? '48' : '1F'), paddingHorizontal: 9, paddingVertical: small ? 4 : 6, justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
      <Text style={[ink, { fontSize: small ? 13 : 15, lineHeight: small ? 17 : 20, fontWeight: '600' }]}>{o.ev.title}</Text>
      {!small || time !== 'ganztägig' ? <Text numberOfLines={1} style={[muted, T.num, { fontSize: 12, lineHeight: 16 }]}>{[time, small ? '' : o.ev.place].filter(Boolean).join(', ')}</Text> : null}
    </Pressable>
  );
}

function Hours({ date, today, occs, onOpen, onNew }: { date: string; today: string; occs: Occ[]; onOpen: (o: Occ) => void; onNew: (date: string, minute: number) => void }) {
  const { t, muted } = useStyles(), now = date === today ? nowMinute() : -1;
  const timed = occs.filter((o) => !isBanner(o) && o.start === date), whole = occs.filter((o) => !timed.includes(o));
  const hour = (o: Occ) => Math.floor((o.ev.from ?? 0) / 60), first = Math.min(8, ...timed.map(hour)), last = Math.max(20, ...timed.map(hour));
  return (
    <View>
      {whole.length ? <View style={{ gap: 5, marginBottom: 8 }}>{whole.map((o) => <Mini key={o.key} o={o} day={date} onPress={() => onOpen(o)} />)}</View> : null}
      {Array.from({ length: last - first + 1 }, (_, i) => first + i).map((h) => {
        const here = timed.filter((o) => hour(o) === h), on = Math.floor(now / 60) === h;
        return (
          <View key={h} style={{ flexDirection: 'row', minHeight: 40, borderTopWidth: 1, borderTopColor: t.track }}>
            <Text style={[muted, T.num, { width: 40, fontSize: 13, lineHeight: 18, paddingTop: 4, fontWeight: on ? '800' : '500' }, on && { color: t.accent }]}>{String(h).padStart(2, '0')}</Text>
            <View style={{ flex: 1, minWidth: 0, justifyContent: 'center' }}>
              {here.length ? <View style={{ gap: 4, paddingVertical: 4 }}>{here.map((o) => <Mini key={o.key} o={o} day={date} onPress={() => onOpen(o)} />)}</View> : <Pressable accessibilityRole="button" accessibilityLabel={`Termin um ${h} Uhr anlegen`} onPress={() => onNew(date, h * 60)} style={({ pressed }) => [{ flex: 1, minHeight: 40 }, pressed && { backgroundColor: t.tint }]} />}
              {on ? <View pointerEvents="none" style={{ position: 'absolute', left: -6, right: 0, top: `${Math.min(97, ((now % 60) / 60) * 100)}%`, height: 2, backgroundColor: t.accent }}><View style={{ position: 'absolute', left: -4, top: -3, width: 8, height: 8, borderRadius: 4, backgroundColor: t.accent }} /></View> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function TodayScreen(p: DayActions & {
  date: string; onDate: (d: string) => void; data: CalData; derived: CalEvent[]; days: DayData; habits: HabitData; settings: Settings; money: MoneyData; today: string; /** Tagesbudget, nur für heute. */ budget: MonthCalc; notice?: React.ReactNode; hint?: React.ReactNode;
  onDays: (fn: (d: DayData) => DayData) => void; onOpen: (o: Occ) => void; onNew: (date: string, minute?: number) => void; onQuick: (title: string, date: string) => void; onCatchUp: () => void;
  onHabit: (id: string, date: string) => void; onSpend: (date: string) => void; onBack: () => void;
}) {
  const { t, ink, muted, red } = useStyles(), { inner, page } = useShell();
  const { today, data, date, onDate: setDate } = p;
  const two = inner >= 640, note = noteOf(p.days, date);
  const events = useMemo(() => [...data.events.filter((e) => e.art !== 'schule' && e.art !== 'einsatz'), ...p.derived.filter((e) => e.kind === 'plan')], [data.events, p.derived]);
  const occs = useMemo(() => occurrences(events, date, date), [events, date]);
  const week = useMemo(() => { const m = monday(date); return Array.from({ length: 7 }, (_, i) => plusDays(m, i)); }, [date]);
  const looks = useMemo(() => dayLooks(data, week), [data, week]);
  const work = useMemo(() => workDay(data, phases(data), new Set(schoolDays(data)), date), [data, date]);
  const free = data.show.holidays ? holiday(date, data.land) : undefined;
  const tasks = tasksOn(p.tasks, date), late = date === today ? openNow(p.tasks, today).filter((i) => i.day && i.day < today).length : 0;
  const bills = billsIn(p.settings, p.money, date.slice(0, 7)).filter((b) => b.date === date);
  const done = (id: string) => (p.habits.log[id] ?? []).includes(date), habits = date <= today ? p.habits.habits.filter((h) => done(h.id) || (h.created <= date && isDue(h, date))) : [];
  const write = (n: typeof note) => p.onDays((d) => setNote(d, date, n));
  const color = work ? (work.title === 'Prüfung' ? t.phase.pruefung : work.kind === 'termin' ? t.phase.seminar : work.kind === 'schule' || work.kind === 'urlaub' ? t.phase[work.kind] : t.phase.arbeit) : null;

  const headline = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <Text style={[ink, { fontFamily: SERIF, fontSize: two ? 78 : 62, lineHeight: two ? 88 : 72, letterSpacing: -2 }]}>{+date.slice(8)}</Text>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text accessibilityRole="header" accessibilityLabel={longDay(date)} numberOfLines={1} style={{ fontFamily: SCRIPT, fontSize: two ? 40 : 34, lineHeight: two ? 54 : 46, color: t.accent }}>{NAMES[weekday(date)]}</Text>
        <Text style={[T.body, muted, { marginTop: -4 }]}>{MONTHS[+date.slice(5, 7) - 1]} {date.slice(0, 4)}, KW {isoWeek(date)}</Text>
      </View>
    </View>
  );
  const left = (
    <View>
      {headline}
      {work && color ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: color + (t.dark ? '55' : '26') }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} /><Text style={[T.body, ink, { flex: 1, fontWeight: '700' }]}>{[work.title, work.place || work.sub].filter(Boolean).join(', ')}</Text></View> : null}
      {free ? <Text style={[T.body, { color: t.accent, fontWeight: '700', marginTop: 8, marginLeft: 4 }]}>{free}</Text> : null}
      <PageTitle right={<TintButton label="Termin" icon="+" onPress={() => p.onNew(date)} />}>Stunde für Stunde</PageTitle>
      <Hours date={date} today={today} occs={occs} onOpen={p.onOpen} onNew={p.onNew} />
    </View>
  );
  const right = (
    <View>
      <PageTitle first>Die drei wichtigsten Dinge</PageTitle>
      <TopThree value={note.top} what="Priorität" onChange={(top) => write({ ...note, top })} />
      <PageTitle>Wie soll sich der Tag anfühlen?</PageTitle>
      <TextInput value={note.mood} onChangeText={(mood) => write({ ...note, mood })} maxLength={120} placeholder="z. B. ruhig und leicht" placeholderTextColor={t.muted} accessibilityLabel="Wie soll sich der Tag anfühlen?" returnKeyType="done" style={{ height: 46, borderRadius: 16, paddingHorizontal: 14, fontSize: 16, fontWeight: '600', color: t.ink, backgroundColor: t.tint }} />
      <PageTitle right={tasks.length ? <Text style={[T.small, muted, T.num, { fontWeight: '700' }]}>{tasks.filter((i) => i.done).length} von {tasks.length}</Text> : undefined}>Checkliste</PageTitle>
      {late ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6, paddingLeft: 14, paddingRight: 6, paddingVertical: 5, borderRadius: 16, backgroundColor: t.tint }}>
          <Text style={[T.small, ink, { flex: 1, fontSize: 14, fontWeight: '600' }]}>{plural(late, 'Aufgabe', 'Aufgaben')} aus den letzten Tagen offen</Text>
          <TintButton label="Auf heute" onPress={p.onCatchUp} />
        </View>
      ) : null}
      {tasks.map((i, n) => <CheckRow key={i.task.id} line={n > 0} on={i.done} label={i.task.title} star={i.task.prio} sub={[i.task.at != null ? `${clock(i.task.at)} Uhr` : '', i.task.group].filter(Boolean).join(', ')} onCheck={() => p.onTask(i.task.id, i.day)} onPress={() => p.onOpenTask(i.task.id)} />)}
      {bills.map((b) => <CheckRow key={b.key} line on={b.paid} label={b.name} sub={b.kind === 'debt' ? 'Rate' : 'Rechnung'} right={euro(b.amount)} onCheck={() => p.onPaid(b.key)} onPress={() => p.onOpenBill(b)} />)}
      <View style={{ marginTop: 6 }}><QuickAdd label="Neue Aufgabe" placeholder="Neue Aufgabe" onAdd={(text) => p.onQuick(text, date)} /></View>
      {habits.length ? (
        <>
          <PageTitle>Gewohnheiten</PageTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {habits.map((h) => {
              const on = done(h.id);
              return (
                <Pressable key={h.id} role="checkbox" aria-checked={on} accessibilityLabel={h.name} onPress={() => p.onHabit(h.id, date)} style={({ pressed }) => [{ minHeight: 44, maxWidth: '100%', borderRadius: 22, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderColor: on ? t.btn : t.tintEdge, backgroundColor: on ? t.btn : t.field }, pressed && { opacity: 0.7 }]}>
                  <Text style={{ fontSize: 17, lineHeight: 23 }}>{h.icon}</Text>
                  <Text style={[T.body, { flexShrink: 1, fontWeight: '600', color: on ? t.btnText : t.ink }]}>{h.name}</Text>
                  {on ? <Icon name="check" size={15} color={t.btnText} width={3} /> : null}
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}
      {date === today && p.budget.budget ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, borderTopWidth: 1, borderTopColor: t.track, paddingTop: 10 }}>
          <Text style={[T.body, p.budget.todayLeft < 0 ? red : ink, T.num, { flex: 1, fontWeight: '600' }]}>{p.budget.todayLeft >= 0 ? `Heute noch ${euro(p.budget.todayLeft)} frei` : `Heute ${euro(-p.budget.todayLeft)} über dem Tagesbudget`}</Text>
          <TintButton label="Ausgabe" icon="+" onPress={() => p.onSpend(date)} />
        </View>
      ) : null}
    </View>
  );
  return (
    <Screen maxWidth={760}>
      <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title="Heute" />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: page ? 'flex-start' : 'space-between', gap: 10, marginTop: page ? 0 : 8 }}>
        <MonthNav label={relDay(date, today) || shortDay(date)} minLabel={96} unit={['Vorheriger Tag', 'Nächster Tag']} onPrev={() => setDate(plusDays(date, -1))} onNext={() => setDate(plusDays(date, 1))} />
        {date !== today ? <TintButton label="Zu heute" onPress={() => setDate(today)} /> : null}
      </View>
      {p.notice}
      {p.hint}
      <View role="tablist" aria-label="Tage der Woche" style={{ flexDirection: 'row', gap: 3, marginTop: 14, marginHorizontal: 26, marginBottom: -7, maxWidth: 620 }}>
        {week.map((d) => {
          const on = d === date, look = looks[d];
          return (
            <Pressable key={d} role="tab" aria-selected={on} accessibilityLabel={longDay(d)} onPress={() => setDate(d)} style={({ pressed }) => [{ flex: 1, minWidth: 0, height: 56, paddingBottom: 6, borderTopLeftRadius: 14, borderTopRightRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.wine : t.tab }, pressed && { opacity: 0.7 }]}>
              <Text style={{ fontSize: 11, lineHeight: 14, fontWeight: '600', color: on ? '#FFFFFF' : t.ink }}>{DAY_SHORT[weekday(d)]}</Text>
              <Text style={[T.num, { fontSize: 16, lineHeight: 20, fontWeight: '800', color: on ? '#FFFFFF' : d === today ? t.accent : t.ink }]}>{+d.slice(8)}</Text>
              {look ? <View style={{ position: 'absolute', bottom: 8, width: 14, height: 3, borderRadius: 2, backgroundColor: t.phase[look] }} /> : null}
            </Pressable>
          );
        })}
      </View>
      {/* Am Handy steht zuerst, was zu tun ist, darunter die Stunden. */}
      {two ? <Book two left={left} right={right} /> : <Book two={false} left={<>{headline}{work && color ? <Text style={[T.body, ink, { fontWeight: '700', marginBottom: 6 }]}>{[work.title, work.place || work.sub].filter(Boolean).join(', ')}</Text> : null}{free ? <Text style={[T.body, { color: t.accent, fontWeight: '700', marginBottom: 6 }]}>{free}</Text> : null}<View style={{ height: 8 }} />{right}</>} right={<><PageTitle first right={<TintButton label="Termin" icon="+" onPress={() => p.onNew(date)} />}>Stunde für Stunde</PageTitle><Hours date={date} today={today} occs={occs} onOpen={p.onOpen} onNew={p.onNew} /></>} />}
    </Screen>
  );
}
