// Start: Begrüßung, der heutige Tag, alle Bereiche und der Assistent.
import React, { useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { euro, greeting, longDay, minutes, type MonthCalc } from './logic';
import { clock, dayNum, isoWeek, lastDay, type Occ } from './calendar';
import { EventRow, leadOf } from './calendarScreen';
import type { TaskItem } from './tasks';
import { taskInfo } from './taskScreens';
import type { Bill } from './money';
import { mmss, secondsLeft, type Advice, type TimerData } from './timer';
import { FolderGrid, type AreaId } from './areas';
import { scriptSize } from './script';
import { type as T } from './theme';
import { Card, CheckRow, Field, Glass, GlassButton, Icon, IconButton, PrimaryButton, Ring, Screen, TAB_SPACE, TintButton, useStyles } from './ui';
import { useTicking } from './timerScreen';

/** Begrüßung in Schreibschrift, immer auf einer Zeile. */
export function Greeting({ name, width, max }: { name: string; width: number; max?: number }) {
  const { ink } = useStyles();
  const text = greeting(name), size = scriptSize(text, width, max);
  return <Text accessibilityRole="header" numberOfLines={1} style={[T.script, ink, { fontSize: size, lineHeight: Math.round(size * 1.5), textAlign: 'center' }]}>{text}</Text>;
}

export function HomeScreen(p: {
  name: string | null; today: string; minute: number; notice?: React.ReactNode; hint?: React.ReactNode;
  /** Ausbildung: was heute ist und ob morgen ein Wechsel ansteht. */ dayText: string | null; change: string[]; holiday?: string;
  events: Occ[]; tasks: TaskItem[]; bills: Bill[]; habits: { due: number; done: number; open: number }; budget: MonthCalc; soon: Occ[];
  advice: Advice; timer: TimerData; notes: Partial<Record<AreaId, string>>;
  onName: (n: string) => void; onSettings: () => void; onOpen: (o: Occ) => void; onTask: (id: string, day: string | null) => void; onOpenTask: (id: string) => void;
  onPaid: (key: string) => void; onArea: (id: AreaId) => void; onStart: (min: number) => void; onReserve: () => void;
}) {
  const { t, ink, muted, red } = useStyles();
  const width = Math.min(useWindowDimensions().width, 560) - 28;
  const [name, setName] = useState('');
  const run = p.timer.run;
  useTicking(!!run && run.end != null);
  const y = +p.today.slice(0, 4), days = dayNum(`${y + 1}-01-01`) - dayNum(p.today);
  const pill = p.today.slice(5, 7) === '12' ? (days === 1 ? `Morgen ist ${y + 1}` : `Noch ${days} Tage bis ${y + 1}`) : `Kalenderwoche ${isoWeek(p.today)}`;
  const shown = p.tasks.slice(0, 5), more = p.tasks.length - shown.length;
  const nothing = !p.events.length && !p.tasks.length && !p.bills.length;
  const line = (text: string, area: AreaId, over?: boolean) => (
    <Pressable accessibilityRole="button" onPress={() => p.onArea(area)} style={({ pressed }) => [{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: t.track }, pressed && { opacity: 0.6 }]}>
      <Text style={[T.body, over ? red : ink, { flex: 1, fontWeight: '600' }]}>{text}</Text>
      <Icon name="next" size={18} color={t.muted} />
    </Pressable>
  );
  return (
    <Screen bottomSpace={TAB_SPACE}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Glass radius={22} style={{ height: 44, paddingHorizontal: 16, justifyContent: 'center' }}><Text style={[T.small, ink, T.num, { fontWeight: '700' }]}>{pill}</Text></Glass>
        <IconButton accessibilityLabel="Einstellungen" onPress={p.onSettings}><Icon name="gear" color={t.ink} /></IconButton>
      </View>
      {p.notice}
      <View style={{ paddingTop: 12 }}>
        <Greeting name={p.name ?? ''} width={width - 12} />
        <Text style={[T.body, muted, { textAlign: 'center', marginTop: -2 }]}>{[longDay(p.today), p.holiday].filter(Boolean).join(', ')}</Text>
      </View>
      {p.name == null ? (
        <Card title="Wie darf ich dich nennen?">
          <View style={{ marginTop: 8 }}><Field first label="" name="Dein Name" value={name} onChange={setName} placeholder="Dein Name" maxLength={24} onSubmit={() => name.trim() && p.onName(name.trim())} /></View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <PrimaryButton small label="Speichern" disabled={!name.trim()} onPress={() => p.onName(name.trim())} style={{ flex: 1 }} />
            <GlassButton label="Ohne Namen" onPress={() => p.onName('')} style={{ flex: 1 }} />
          </View>
        </Card>
      ) : null}
      {p.hint}

      <Card title="Heute" right={p.dayText ? <View style={{ flexShrink: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: t.tint }}><Text numberOfLines={1} style={{ color: t.accent, fontSize: 13, lineHeight: 18, fontWeight: '700' }}>{p.dayText}</Text></View> : undefined}>
        {p.change.map((c) => <Text key={c} style={[T.body, { color: t.accent, fontWeight: '700', marginTop: 4 }]}>{c}.</Text>)}
        {p.events.map((o) => <EventRow key={o.key} o={o} day={p.today} today={p.today} onPress={() => p.onOpen(o)} />)}
        {shown.map((i) => <CheckRow key={i.task.id + i.day} on={i.done} label={i.task.title} star={i.task.prio} sub={(i.day && i.day < p.today ? 'Überfällig, ' : '') + taskInfo(i, p.today, false)} onCheck={() => p.onTask(i.task.id, i.day)} onPress={() => p.onOpenTask(i.task.id)} />)}
        {more > 0 ? <TintButton label={`${more} weitere Aufgaben`} onPress={() => p.onArea('tasks')} style={{ marginVertical: 6 }} /> : null}
        {p.bills.map((b) => <CheckRow key={b.key} on={b.paid} label={b.name} sub={`${b.kind === 'debt' ? 'Rate' : 'Rechnung'}, ${b.date! < p.today ? 'überfällig' : 'heute fällig'}`} right={euro(b.amount)} onCheck={() => p.onPaid(b.key)} onPress={() => p.onArea('bills')} />)}
        {nothing ? <Text style={[T.body, muted, { marginTop: 2, marginBottom: 8 }]}>Keine Termine und keine Aufgaben.</Text> : null}
        {p.habits.due ? line(p.habits.open ? `${p.habits.done} von ${p.habits.due} Gewohnheiten geschafft` : 'Alle Gewohnheiten geschafft', 'habits') : null}
        {p.budget.budget ? line(p.budget.todayLeft >= 0 ? `Heute noch ${euro(p.budget.todayLeft)} frei` : `Heute ${euro(-p.budget.todayLeft)} über dem Tagesbudget`, 'overview', p.budget.todayLeft < 0) : null}
      </Card>

      <Text accessibilityRole="header" style={[T.h1, ink, { fontSize: 24, lineHeight: 30, marginTop: 22, marginHorizontal: 6 }]}>Meine Bereiche</Text>
      <FolderGrid notes={p.notes} onOpen={p.onArea} />

      <Card title="Zeit für mich" style={{ marginTop: 18 }}>
        {run ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Timer öffnen, noch ${minutes(Math.ceil(secondsLeft(run) / 60))}`} onPress={() => p.onArea('timer')} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 8 }, pressed && { opacity: 0.6 }]}>
            <Ring size={76} width={7} part={secondsLeft(run) / run.len}><Text style={[ink, T.num, { fontSize: 17, fontWeight: '700' }]}>{mmss(secondsLeft(run))}</Text></Ring>
            <View style={{ flex: 1 }}><Text style={[T.body, ink, { fontWeight: '700' }]}>{run.what || 'Nur für dich'}</Text><Text style={[T.small, muted]}>{run.end == null ? 'Pause' : 'läuft'}</Text></View>
            <Icon name="next" size={18} color={t.muted} />
          </Pressable>
        ) : (
          <>
            <Text style={[T.body, muted, { marginTop: 4 }]}>{p.advice.text}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {p.advice.at != null ? <PrimaryButton small label={`Um ${clock(p.advice.at)} Uhr freihalten`} onPress={p.onReserve} style={{ flexGrow: 1 }} /> : <PrimaryButton small label={`${p.advice.min} Minuten starten`} onPress={() => p.onStart(p.advice.min)} style={{ flexGrow: 1 }} />}
              <GlassButton label="Timer öffnen" onPress={() => p.onArea('timer')} style={{ flexGrow: 1 }} />
            </View>
          </>
        )}
      </Card>

      {p.soon.length ? (
        <Card title="Demnächst">
          {p.soon.map((o) => <EventRow key={o.key} o={o} day={o.start < p.today && lastDay(o) >= p.today ? p.today : o.start} today={p.today} lead={leadOf(o, p.today)} onPress={() => p.onOpen(o)} />)}
        </Card>
      ) : null}
    </Screen>
  );
}
