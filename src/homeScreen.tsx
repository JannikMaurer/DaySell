// Start: Begrüßung, der heutige Tag, alle Bereiche und der Assistent.
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { euro, greeting, longDay, minutes, type MonthCalc } from './logic';
import { clock, dayNum, isoWeek, lastDay, type Occ } from './calendar';
import { EventRow, leadOf } from './calendarScreen';
import { isWorkTask, type TaskItem } from './tasks';
import type { WorkDay } from './training';
import { taskInfo } from './taskScreens';
import type { Bill } from './money';
import { mmss, secondsLeft, type Advice, type TimerData } from './timer';
import { FolderGrid, type AreaId } from './areas';
import { scriptSize } from './script';
import { SERIF, type as T } from './theme';
import { Card, CheckRow, Field, Glass, GlassButton, Grid, Icon, IconButton, PageHead, PrimaryButton, Ring, Screen, TAB_SPACE, TintButton, useStyles, type IconName } from './ui';
import { useShell } from './shellContext';
import { sectionById, type SectionId } from './sections';
import type { Plan } from './plans';
import { countdown, tripDates, tripMoney } from './plans';
import { Picture, QuoteCard, WHITE, planImage } from './pictures';
import type { Item } from './collection';
import { BookCover } from './itemScreens';
import { useTicking } from './timerScreen';

/** Begrüßung in Schreibschrift, immer auf einer Zeile. */
export function Greeting({ name, width, max, left }: { name: string; width: number; max?: number; left?: boolean }) {
  const { ink } = useStyles();
  const text = greeting(name), size = scriptSize(text, width, max);
  return <Text accessibilityRole="header" numberOfLines={1} style={[T.script, ink, { fontSize: size, lineHeight: Math.round(size * 1.5), textAlign: left ? 'left' : 'center' }]}>{text}</Text>;
}

export type Add = 'termin' | 'aufgabe' | 'ausgabe' | 'ziel' | 'wunsch' | 'buch';
const ADDS: { id: Add; label: string; icon: IconName }[] = [{ id: 'termin', label: 'Termin', icon: 'calendar' }, { id: 'aufgabe', label: 'Aufgabe', icon: 'tasks' }, { id: 'ausgabe', label: 'Ausgabe', icon: 'wallet' }, { id: 'ziel', label: 'Ziel', icon: 'goal' }, { id: 'wunsch', label: 'Wunsch', icon: 'gift' }, { id: 'buch', label: 'Buch', icon: 'book' }];
const HQ: SectionId[] = ['today', 'week', 'month', 'year', 'tasks', 'timer'];

export function HomeScreen(p: {
  name: string | null; today: string; minute: number; notice?: React.ReactNode; hint?: React.ReactNode; /** Feld zum Ansagen. */ assistant: React.ReactNode;
  /** Ausbildung: was heute ist und ob morgen ein Wechsel ansteht. */ work: WorkDay | null; change: string[]; holiday?: string;
  events: Occ[]; tasks: TaskItem[]; bills: Bill[]; habits: { due: number; done: number; open: number }; budget: MonthCalc; soon: Occ[];
  advice: Advice; timer: TimerData; notes: Partial<Record<AreaId, string>>;
  onName: (n: string) => void; onSettings: () => void; onOpen: (o: Occ) => void; onTask: (id: string, day: string | null) => void; onOpenTask: (id: string) => void; onNewTask: (group?: string) => void; onVacation: () => void;
  onPaid: (key: string) => void; onArea: (id: AreaId) => void; onStart: (min: number) => void; onReserve: () => void;
  onGo: (id: SectionId) => void; onAdd: (what: Add) => void; photos: Record<string, string>; /** Nächste oder laufende Reise. */ trip?: Plan; onTrip: (id: string) => void; /** Bücher, die gerade gelesen werden. */ reading: Item[]; onItem: (id: string) => void;
}) {
  const { t, ink, muted, red } = useStyles();
  const { inner: width, page, onMenu } = useShell(), two = page && width >= 640;
  const [name, setName] = useState('');
  const run = p.timer.run;
  useTicking(!!run && run.end != null);
  const y = +p.today.slice(0, 4), days = dayNum(`${y + 1}-01-01`) - dayNum(p.today);
  const pill = p.today.slice(5, 7) === '12' ? (days === 1 ? `Morgen ist ${y + 1}` : `Noch ${days} Tage bis ${y + 1}`) : `Kalenderwoche ${isoWeek(p.today)}`;
  // Arbeit und Schule stehen getrennt von allem Privaten.
  const isWork = (o: Occ) => !o.ev.kind && (!!o.ev.art || o.ev.cat === 'arbeit');
  const jobs = p.tasks.filter((i) => isWorkTask(i.task)), own = p.tasks.filter((i) => !isWorkTask(i.task));
  const jobEvents = p.events.filter(isWork), ownEvents = p.events.filter((o) => !isWork(o));
  const hasJob = !!p.work || !!jobs.length || !!jobEvents.length;
  const away = p.work?.kind === 'urlaub' || p.work?.kind === 'frei';
  const rows = (events: Occ[], tasks: TaskItem[]) => (
    <>
      {events.map((o) => <EventRow key={o.key} o={o} day={p.today} today={p.today} onPress={() => p.onOpen(o)} />)}
      {tasks.slice(0, 5).map((i) => <CheckRow key={i.task.id + i.day} on={i.done} label={i.task.title} star={i.task.prio} sub={(i.day && i.day < p.today ? 'Überfällig, ' : '') + taskInfo(i, p.today, false)} onCheck={() => p.onTask(i.task.id, i.day)} onPress={() => p.onOpenTask(i.task.id)} />)}
      {tasks.length > 5 ? <TintButton label={tasks.length === 6 ? '1 weitere Aufgabe' : `${tasks.length - 5} weitere Aufgaben`} onPress={() => p.onArea('tasks')} style={{ marginVertical: 6 }} /> : null}
    </>
  );
  const none = <Text style={[T.body, muted, { marginTop: 2, marginBottom: 6 }]}>Keine Termine und keine Aufgaben.</Text>;
  const plus = (label: string, group?: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => p.onNewTask(group)} hitSlop={4} style={({ pressed }) => [{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: t.tint, borderWidth: 1, borderColor: t.tintEdge }, pressed && { opacity: 0.6 }]}>
      <Icon name="plus" size={20} color={t.accent} width={2.5} />
    </Pressable>
  );
  const head = (title: string, sub: string, color: string, right: React.ReactNode) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, marginBottom: 2 }}>
      <View style={{ width: 5, alignSelf: 'stretch', marginVertical: 2, borderRadius: 3, backgroundColor: color }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text accessibilityRole="header" style={[T.h2, ink]}>{title}</Text>
        {sub ? <Text style={[T.body, muted, { fontWeight: '600' }]}>{sub}</Text> : null}
      </View>
      {right}
    </View>
  );
  const line = (text: string, area: AreaId, over?: boolean) => (
    <Pressable accessibilityRole="button" onPress={() => p.onArea(area)} style={({ pressed }) => [{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: t.track }, pressed && { opacity: 0.6 }]}>
      <Text style={[T.body, over ? red : ink, { flex: 1, fontWeight: '600' }]}>{text}</Text>
      <Icon name="next" size={18} color={t.muted} />
    </Pressable>
  );
  const chip = (key: string, label: string, name: string, icon: IconName, onPress: () => void) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={name} onPress={onPress} style={({ pressed }) => [{ height: 44, borderRadius: 22, paddingLeft: 12, paddingRight: page ? 13 : 16, flexDirection: 'row', alignItems: 'center', gap: page ? 7 : 8, backgroundColor: t.field, borderWidth: 1, borderColor: t.tintEdge }, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} size={18} color={t.accent} />
      <Text style={[ink, { fontSize: 15, fontWeight: '600' }]}>{label}</Text>
    </Pressable>
  );
  const askName = p.name == null ? (
    <Card title="Wie darf ich dich nennen?">
      <View style={{ marginTop: 8 }}><Field first label="" name="Dein Name" value={name} onChange={setName} placeholder="Dein Name" maxLength={24} onSubmit={() => name.trim() && p.onName(name.trim())} /></View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <PrimaryButton small label="Speichern" disabled={!name.trim()} onPress={() => p.onName(name.trim())} style={{ flex: 1 }} />
        <GlassButton label="Ohne Namen" onPress={() => p.onName('')} style={{ flex: 1 }} />
      </View>
    </Card>
  ) : null;
  const dateLine = [longDay(p.today), p.holiday].filter(Boolean).join(', ');
  const workCard = hasJob ? (
    <Card key="work">
      {head(p.work?.title ?? 'Arbeit', p.work?.place || p.work?.sub || '', p.work?.title === 'Prüfung' ? t.phase.pruefung : p.work?.kind === 'termin' ? t.phase.seminar : p.work?.kind === 'schule' || p.work?.kind === 'urlaub' ? t.phase[p.work.kind] : t.phase.arbeit, p.work?.kind === 'urlaub' ? <TintButton label="Ändern" onPress={p.onVacation} /> : plus('Neue Aufgabe für die Arbeit', p.work?.kind === 'schule' ? 'Berufsschule' : 'Arbeit'))}
      {away ? null : p.change.map((c) => <Text key={c} style={[T.body, { color: t.accent, fontWeight: '700', marginTop: 4 }]}>{c}.</Text>)}
      {rows(jobEvents, jobs)}
      {!away && !jobEvents.length && !jobs.length ? none : null}
    </Card>
  ) : null;
  const ownCard = (
    <Card key="own">
      {head(hasJob ? 'Privat' : 'Heute', '', t.accent, plus(hasJob ? 'Neue private Aufgabe' : 'Neue Aufgabe'))}
      {rows(ownEvents, own)}
      {p.bills.map((b) => <CheckRow key={b.key} on={b.paid} label={b.name} sub={`${b.kind === 'debt' ? 'Rate' : 'Rechnung'}, ${b.date! < p.today ? 'überfällig' : 'heute fällig'}`} right={euro(b.amount)} onCheck={() => p.onPaid(b.key)} onPress={() => p.onArea('bills')} />)}
      {!ownEvents.length && !own.length && !p.bills.length ? none : null}
      {p.habits.due ? line(p.habits.open ? `${p.habits.done} von ${p.habits.due} Gewohnheiten geschafft` : 'Alle Gewohnheiten geschafft', 'habits') : null}
      {p.budget.budget ? line(p.budget.todayLeft >= 0 ? `Heute noch ${euro(p.budget.todayLeft)} frei` : `Heute ${euro(-p.budget.todayLeft)} über dem Tagesbudget`, 'overview', p.budget.todayLeft < 0) : null}
    </Card>
  );
  const areas = (
    <>
      <Text accessibilityRole="header" style={[T.h1, ink, { fontSize: page ? 28 : 24, lineHeight: page ? 34 : 30, marginTop: page ? 30 : 22, marginHorizontal: 6 }]}>Meine Bereiche</Text>
      <FolderGrid notes={p.notes} onOpen={p.onArea} />
    </>
  );
  const timerCard = (
    <Card key="timer" title="Zeit für mich" style={{ marginTop: page ? 12 : 18 }}>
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
  );
  const soonCard = p.soon.length ? (
    <Card key="soon" title="Demnächst">
      {p.soon.map((o) => <EventRow key={o.key} o={o} day={o.start < p.today && lastDay(o) >= p.today ? p.today : o.start} today={p.today} lead={leadOf(o, p.today)} onPress={() => p.onOpen(o)} />)}
    </Card>
  ) : null;
  const trip = p.trip, spent = trip ? tripMoney(trip) : null;
  const tripCard = trip ? (
    <Pressable key="trip" accessibilityRole="button" accessibilityLabel={`Nächste Reise, ${trip.title} ${tripDates(trip, p.today)}`} onPress={() => p.onTrip(trip.id)} style={({ pressed }) => [{ marginTop: 12 }, pressed && { opacity: 0.8 }]}>
      <Picture source={planImage(trip, p.photos)!} height={210}>
        <Text style={[T.small, WHITE, { fontWeight: '700' }]}>{trip.start && trip.start <= p.today ? 'Gerade unterwegs' : 'Nächste Reise'}</Text>
        <Text style={[WHITE, { fontFamily: SERIF, fontSize: 26, lineHeight: 33 }]}>{trip.title}</Text>
        <Text style={[T.small, WHITE, T.num, { fontWeight: '600' }]}>{[countdown(trip, p.today), trip.money && spent ? (spent.left >= 0 ? `noch ${euro(spent.left)} im Budget` : `${euro(-spent.left)} über dem Budget`) : ''].filter(Boolean).join(', ') || tripDates(trip, p.today)}</Text>
      </Picture>
    </Pressable>
  ) : null;
  const bookCard = p.reading.length ? (
    <Card key="book" title="Lese ich gerade">
      {p.reading.slice(0, 2).map((b) => (
        <Pressable key={b.id} accessibilityRole="button" accessibilityLabel={[`${b.title} öffnen`, b.by].filter(Boolean).join(', ')} onPress={() => p.onItem(b.id)} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 }, pressed && { opacity: 0.6 }]}>
          <BookCover item={b} width={54} photo={b.img ? p.photos[b.img] : undefined} />
          <View style={{ flex: 1, minWidth: 0 }}><Text style={[T.body, ink, { fontSize: 16, fontWeight: '700' }]}>{b.title}</Text>{b.by ? <Text style={[T.small, muted, { fontSize: 14 }]}>{b.by}</Text> : null}</View>
          <Icon name="next" size={18} color={t.muted} />
        </Pressable>
      ))}
    </Card>
  ) : null;

  if (page) {
    const col = two ? (width - 16) * 0.6 : width;
    return (
      <Screen>
        <PageHead />
        {p.notice}
        <View style={{ flexDirection: two ? 'row' : 'column', gap: 16 }}>
          <View style={{ width: two ? col : '100%', paddingTop: 6 }}>
            <Greeting left name={p.name ?? ''} width={col - 12} max={60} />
            <Text style={[T.body, muted, { fontSize: 16, marginLeft: 4 }]}>{[dateLine, pill].join('  ·  ')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>{ADDS.map((a) => chip(a.id, a.label, `${a.label} anlegen`, a.icon, () => p.onAdd(a.id)))}</View>
            {askName ?? p.assistant}
          </View>
          <View style={{ flex: two ? 1 : undefined, minWidth: 0 }}><QuoteCard day={dayNum(p.today)} height={230} style={two ? { flex: 1 } : undefined} /></View>
        </View>
        {p.hint}
        {/* Bei drei Spalten füllen Timer, Buch und Reise die Lücken darunter. */}
        {width >= 928 ? <><Grid>{[workCard, ownCard, soonCard, timerCard, bookCard, tripCard]}</Grid>{areas}</> : (
          <>
            <Grid>{[workCard, ownCard, soonCard, hasJob ? null : timerCard]}</Grid>
            {areas}
            <View style={{ height: 12 }} />
            <Grid>{[tripCard, bookCard, hasJob ? timerCard : null]}</Grid>
          </>
        )}
      </Screen>
    );
  }
  return (
    <Screen bottomSpace={TAB_SPACE}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton accessibilityLabel="Menü" onPress={onMenu}><Icon name="menu" color={t.ink} /></IconButton>
        <Glass radius={22} style={{ height: 44, paddingHorizontal: 16, justifyContent: 'center' }}><Text style={[T.small, ink, T.num, { fontWeight: '700' }]}>{pill}</Text></Glass>
        <IconButton accessibilityLabel="Einstellungen" onPress={p.onSettings}><Icon name="gear" color={t.ink} /></IconButton>
      </View>
      {p.notice}
      <View style={{ paddingTop: 12 }}>
        <Greeting name={p.name ?? ''} width={width - 12} />
        <Text style={[T.body, muted, { textAlign: 'center', marginTop: -2 }]}>{dateLine}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12, marginHorizontal: -14, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 14, gap: 8 }}>
        {HQ.map((id) => { const x = sectionById(id); return chip(id, x.short ?? x.label, `${x.label} öffnen`, x.icon as IconName, () => p.onGo(id)); })}
      </ScrollView>
      {askName ?? p.assistant}
      {p.hint}
      {workCard}
      {ownCard}
      {areas}
      {timerCard}
      {tripCard}
      {bookCard}
      {soonCard}
      <QuoteCard day={dayNum(p.today)} height={200} style={{ marginTop: 14 }} />
    </Screen>
  );
}
