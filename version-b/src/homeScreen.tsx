// Start: Begrüßung, der heutige Tag, alle Bereiche und der Assistent.
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { MONTHS, euro, greeting, longDay, minutes, type MonthCalc } from './logic';
import { clock, dayNum, isoWeek, type Occ } from './calendar';
import { EventRow, leadOf } from './calendarScreen';
import { isWorkTask, type Side, type TaskItem } from './tasks';
import type { WorkDay } from './training';
import { taskInfo } from './taskScreens';
import type { Bill } from './money';
import { mmss, secondsLeft, type Advice, type TimerData } from './timer';
import { FolderGrid, type AreaId } from './areas';
import { scriptSize } from './script';
import { SERIF, type as T } from './theme';
import { Bar, Card, Check, CheckRow, Field, Glass, GlassButton, Grid, Icon, IconButton, PageHead, PrimaryButton, Ring, Screen, TAB_SPACE, TintButton, useStyles, type IconName } from './ui';
import { useShell } from './shellContext';
import { sectionById, type SectionId } from './sections';
import type { Plan } from './plans';
import { countdown, tripDates, tripMoney } from './plans';
import { Picture, QuoteFlowers, WHITE, planImage } from './pictures';
import type { Item } from './collection';
import { BookCover } from './itemScreens';
import { useTicking } from './timerScreen';
import { ShopPart, shopCount, type ShopActions } from './shopScreen';

/** Begrüßung in Schreibschrift, immer auf einer Zeile. */
export function Greeting({ name, width, max, left }: { name: string; width: number; max?: number; left?: boolean }) {
  const { ink } = useStyles();
  const text = greeting(name), size = scriptSize(text, width, max);
  return <Text accessibilityRole="header" numberOfLines={1} style={[T.script, ink, { fontSize: size, lineHeight: Math.round(size * 1.5), textAlign: left ? 'left' : 'center' }]}>{text}</Text>;
}

export type Add = 'termin' | 'aufgabe' | 'einkauf' | 'ausgabe' | 'ziel' | 'wunsch' | 'buch';
const ADDS: { id: Add; label: string; icon: IconName }[] = [{ id: 'termin', label: 'Termin', icon: 'calendar' }, { id: 'aufgabe', label: 'To-Do', icon: 'tasks' }, { id: 'einkauf', label: 'Einkauf', icon: 'cart' }, { id: 'ausgabe', label: 'Ausgabe', icon: 'wallet' }, { id: 'ziel', label: 'Ziel', icon: 'goal' }, { id: 'wunsch', label: 'Wunsch', icon: 'gift' }, { id: 'buch', label: 'Buch', icon: 'book' }];
const HQ: SectionId[] = ['today', 'week', 'month', 'year', 'tasks', 'einkauf', 'timer'];

export function HomeScreen(p: {
  name: string | null; today: string; minute: number; notice?: React.ReactNode; hint?: React.ReactNode; /** Feld zum Ansagen. */ assistant: React.ReactNode;
  /** Ausbildung: was heute ist und ob morgen ein Wechsel ansteht. */ work: WorkDay | null; change: string[]; holiday?: string;
  events: Occ[]; tasks: TaskItem[]; /** Aufgaben ab morgen und ohne Tag. */ later: TaskItem[]; bills: Bill[]; budget: MonthCalc; /** Alles ab morgen, das Nächste zuerst. */ soon: Occ[];
  /** Was heute dran ist. row: Tage in Folge. */ habits: { any: boolean; due: number; done: number; list: { id: string; name: string; icon: string; on: boolean; row: number }[] }; onHabit: (id: string) => void;
  /** Einkaufsliste, sobald etwas daraufsteht. */ shop?: Plan; shopping: ShopActions; advice: Advice; timer: TimerData; notes: Partial<Record<AreaId, string>>;
  /** Nur solange hier noch nichts steht. */ onMove?: () => void; onName: (n: string) => void; onSettings: () => void; onOpen: (o: Occ) => void; onTask: (id: string, day: string | null) => void; onOpenTask: (id: string) => void; onNewTask: (group?: string) => void; /** Aufgaben der Ausbildung oder private Aufgaben. */ onTasks: (side: Side) => void; /** Neuer Termin für die Ausbildung. */ onNewJob: () => void; onVacation: () => void;
  /** Stand aller Konten zusammen, solange es welche gibt. */ cash: number | null; /** Das Gehalt ist da und noch nicht verteilt: was nach den Fixkosten bleibt. */ salary: number | null; onPaid: (key: string) => void; onArea: (id: AreaId) => void; onStart: (min: number) => void; onReserve: () => void;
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
  const hasJob = !!p.work || !!jobs.length || !!jobEvents.length || p.later.some((i) => isWorkTask(i.task));
  const away = p.work?.kind === 'urlaub' || p.work?.kind === 'frei';
  const empty = (text: string) => <Text style={[T.body, muted, { marginTop: 2, marginBottom: 6 }]}>{text}</Text>;
  const small = (text: string) => <Text style={[T.small, muted, { fontWeight: '700', marginTop: 8, marginBottom: 2 }]}>{text}</Text>;
  const eventRows = (events: Occ[]) => events.map((o) => <EventRow key={o.key} o={o} day={p.today} today={p.today} onPress={() => p.onOpen(o)} />);
  const taskRow = (i: TaskItem, withDay: boolean) => <CheckRow key={i.task.id + i.day} on={i.done} label={i.task.title} star={i.task.prio} sub={(i.day && i.day < p.today ? 'Überfällig, ' : '') + taskInfo(i, p.today, withDay)} onCheck={() => p.onTask(i.task.id, i.day)} onPress={() => p.onOpenTask(i.task.id)} />;
  /** Offene Aufgaben einer Abteilung, darunter die nächsten drei. */
  const taskRows = (side: Side, tasks: TaskItem[], later: TaskItem[]) => (
    <>
      {tasks.length ? null : empty('Für heute ist nichts offen.')}
      {tasks.slice(0, 5).map((i) => taskRow(i, false))}
      {tasks.length > 5 ? <TintButton label={tasks.length === 6 ? '1 weiteres To-Do' : `${tasks.length - 5} weitere To-Dos`} onPress={() => p.onTasks(side)} style={{ marginVertical: 6 }} /> : null}
      {later.length ? <>{small('Demnächst')}{later.slice(0, 3).map((i) => taskRow(i, true))}</> : null}
    </>
  );
  const add = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={({ pressed }) => [{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: t.tint, borderWidth: 1, borderColor: t.tintEdge }, pressed && { opacity: 0.6 }]}>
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
  const moveCard = p.onMove ? (
    <Card title="Version B schon woanders benutzt?">
      <Text style={[T.body, muted, { marginTop: 2 }]}>Dann hol deine Einträge aus Safari oder von deinem anderen Gerät. Du musst nichts neu eintippen.</Text>
      <PrimaryButton small label="Meine Daten holen" onPress={p.onMove} style={{ marginTop: 12 }} />
    </Card>
  ) : null;
  const dateLine = [longDay(p.today), p.holiday].filter(Boolean).join(', ');
  // Laptop: Was ansteht, bekommt eine eigene Karte. Am Handy steht es gleich darunter in derselben.
  const next = (list: Occ[]) => list.map((o) => <EventRow key={o.key} o={o} day={o.start} today={p.today} lead={leadOf(o, p.today)} onPress={() => p.onOpen(o)} />);
  const jobSoon = p.soon.filter(isWork).slice(0, page ? 4 : 2), ownSoon = p.soon.filter((o) => !isWork(o)).slice(0, page ? 3 : 2);
  const workCard = hasJob ? (
    <Card key="work" style={{ flexGrow: 1 }}>
      {head(p.work?.title ?? 'Arbeit', p.work?.place || p.work?.sub || '', p.work?.title === 'Prüfung' ? t.phase.pruefung : p.work?.kind === 'termin' ? t.phase.seminar : p.work?.kind === 'schule' || p.work?.kind === 'urlaub' ? t.phase[p.work.kind] : t.phase.arbeit, p.work?.kind === 'urlaub' ? <TintButton label="Ändern" onPress={p.onVacation} /> : add('Neuer Termin für die Ausbildung', p.onNewJob))}
      {away ? null : p.change.map((c) => <Text key={c} style={[T.body, { color: t.accent, fontWeight: '700', marginTop: 4 }]}>{c}.</Text>)}
      {eventRows(jobEvents)}
      {!away && !jobEvents.length ? empty('Heute keine Termine.') : null}
      {!page && jobSoon.length ? <>{small('Demnächst')}{next(jobSoon)}</> : null}
    </Card>
  ) : null;
  const workSoon = page && hasJob && jobSoon.length ? <Card title="Demnächst" style={{ flexGrow: 1 }}>{next(jobSoon)}</Card> : null;

  // Privat: vier eigene Karten. Der Titel öffnet den Bereich.
  const part = (key: string, title: string, icon: IconName, open: () => void, right: React.ReactNode, body: React.ReactNode, label = `${title} öffnen`) => (
    <Card key={key} style={{ flexGrow: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, marginBottom: 2 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={open} style={({ pressed }) => [{ flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 }, pressed && { opacity: 0.6 }]}>
          <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: t.tint }}><Icon name={icon} size={18} color={t.accent} /></View>
          <Text accessibilityRole="header" style={[T.h2, ink, { flexShrink: 1 }]}>{title}</Text>
        </Pressable>
        {right}
      </View>
      {body}
    </Card>
  );
  const eventsPart = part('events', 'Termine', 'calendar', () => p.onGo('month'), add('Neuer Termin', () => p.onAdd('termin')), (
    <>
      {ownEvents.length ? eventRows(ownEvents) : empty('Heute keine Termine.')}
      {ownSoon.length ? <>{small('Demnächst')}{next(ownSoon)}</> : null}
    </>
  ));
  const tasksPart = part('tasks', 'To-Dos', 'tasks', () => p.onTasks('own'), add(hasJob ? 'Neues privates To-Do' : 'Neues To-Do', () => p.onNewTask()), taskRows('own', own, p.later.filter((i) => !isWorkTask(i.task))), hasJob ? 'Private To-Dos öffnen' : 'To-Dos öffnen');
  const jobTasks = part('jobs', 'To-Dos', 'tasks', () => p.onTasks('job'), add('Neues To-Do für die Ausbildung', () => p.onNewTask(p.work?.kind === 'schule' ? 'Berufsschule' : 'Arbeit')), taskRows('job', jobs, p.later.filter((i) => isWorkTask(i.task))), 'To-Dos für die Ausbildung öffnen');
  const missing = shopCount(p.shop);
  const shopPart = part('shop', 'Einkaufsliste', 'cart', () => p.onGo('einkauf'), missing ? <Text style={[T.small, T.num, ink, { fontWeight: '700' }]}>{missing} offen</Text> : null, <ShopPart shop={p.shop} max={6} onOpen={() => p.onGo('einkauf')} {...p.shopping} />);
  const m = p.budget, over = m.todayLeft < 0;
  const moneyPart = part('money', 'Finanzen', 'wallet', () => p.onArea('overview'), add('Neue Ausgabe', () => p.onAdd('ausgabe')), (
    <>
      {m.budget ? (
        <View style={{ marginTop: 2, marginBottom: p.bills.length ? 6 : 4 }}>
          <Text style={[T.small, muted, { fontWeight: '600' }]}>{over ? 'Heute über dem Tagesbudget' : 'Heute noch frei'}</Text>
          <Text style={[T.num, over ? red : ink, { fontSize: 26, lineHeight: 33, fontWeight: '800' }]}>{euro(Math.abs(m.todayLeft))}</Text>
          <Bar pct={(m.spent / m.budget) * 100} over={m.spent > m.budget} />
          <Text style={[T.small, muted, T.num, { marginTop: 5 }]}>{euro(m.spent)} von {euro(m.budget)} im {MONTHS[+p.today.slice(5, 7) - 1]}</Text>
        </View>
      ) : <>{empty('Mit einem Budget siehst du hier, was du heute noch ausgeben kannst.')}<TintButton label="Budget einrichten" onPress={() => p.onGo('setup')} style={{ alignSelf: 'flex-start', marginVertical: 4 }} /></>}
      {p.salary != null ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Gehalt verteilen, ${euro(p.salary)} zum Planen`} onPress={() => p.onGo('salary')} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, borderTopWidth: 1, borderTopColor: t.track }, pressed && { opacity: 0.6 }]}>
          <Icon name="share" size={18} color={t.accent} />
          <Text style={[T.body, ink, { flex: 1, fontWeight: '600' }]}>Gehalt verteilen</Text>
          <Text style={[T.body, T.num, p.salary < 0 ? red : ink, { fontWeight: '700' }]}>{euro(p.salary)}</Text>
        </Pressable>
      ) : null}
      {p.cash != null ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Konten öffnen, zusammen ${euro(p.cash)}`} onPress={() => p.onGo('accounts')} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, borderTopWidth: 1, borderTopColor: t.track }, pressed && { opacity: 0.6 }]}>
          <Icon name="bank" size={18} color={t.accent} />
          <Text style={[T.body, ink, { flex: 1, fontWeight: '600' }]}>Auf den Konten</Text>
          <Text style={[T.body, T.num, p.cash < 0 ? red : ink, { fontWeight: '700' }]}>{euro(p.cash)}</Text>
        </Pressable>
      ) : null}
      {p.bills.map((b) => <CheckRow key={b.key} on={b.paid} label={b.name} sub={`${b.kind === 'debt' ? 'Rate' : 'Rechnung'}, ${b.date! < p.today ? 'überfällig' : 'heute fällig'}`} right={euro(b.amount)} onCheck={() => p.onPaid(b.key)} onPress={() => p.onArea('bills')} />)}
    </>
  ));
  const h = p.habits;
  const habitsPart = part('habits', 'Gewohnheiten', 'habits', () => p.onArea('habits'), h.due ? <Text style={[T.small, T.num, h.done === h.due ? { color: t.accent } : ink, { fontWeight: '700' }]}>{h.done} von {h.due}</Text> : null, (
    <>
      {h.list.slice(0, 6).map((x) => (
        <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
          <Text aria-hidden style={{ fontSize: 20, lineHeight: 26, width: 28, textAlign: 'center' }}>{x.icon}</Text>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[T.body, ink, { fontWeight: '600' }, x.on && { opacity: 0.65 }]}>{x.name}</Text>
            {x.row > 1 ? <Text style={[T.small, muted, T.num]}>{x.row} Tage in Folge</Text> : null}
          </View>
          <Check on={x.on} label={x.name} onPress={() => p.onHabit(x.id)} />
        </View>
      ))}
      {h.list.length > 6 ? <TintButton label={h.list.length === 7 ? '1 weitere Gewohnheit' : `${h.list.length - 6} weitere Gewohnheiten`} onPress={() => p.onArea('habits')} style={{ marginVertical: 6 }} /> : null}
      {h.any ? (h.due ? null : empty('Heute steht keine an.')) : <>{empty('Kleine Dinge, die du jeden Tag tun willst.')}<TintButton label="Gewohnheit anlegen" onPress={() => p.onArea('habits')} style={{ alignSelf: 'flex-start', marginVertical: 4 }} /></>}
    </>
  ));
  // Am Handy bleiben Finanzen und Gewohnheiten weg, solange es dort noch nichts gibt.
  const parts = [eventsPart, tasksPart, shopPart, page || m.budget || p.cash != null || p.bills.length ? moneyPart : null, page || h.any ? habitsPart : null];
  /** Abteilung mit Überschrift. */
  const section = (title: string, children: React.ReactNode) => (
    <View role="region" aria-label={title}>
      <Text accessibilityRole="header" style={[T.h1, ink, { fontSize: page ? 26 : 23, lineHeight: page ? 32 : 29, marginTop: page ? 24 : 20, marginHorizontal: 6 }]}>{title}</Text>
      {children}
    </View>
  );
  /** Gleich hohe Spalten nebeneinander. Bleibt in der letzten Reihe Platz, werden die Karten dort breiter. */
  const columns = (list: React.ReactNode[], n: number) => {
    const all = list.filter(Boolean);
    return Array.from({ length: Math.ceil(all.length / n) }, (_, r) => (
      <View key={r} style={{ flexDirection: 'row', gap: 14 }}>
        {all.slice(r * n, r * n + n).map((x, c) => <View key={c} style={{ flex: 1, minWidth: 0 }}>{x}</View>)}
      </View>
    ));
  };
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
    const col = two ? (width - 16) * (width >= 1100 ? 0.67 : 0.6) : width;
    return (
      <Screen>
        <PageHead />
        {p.notice}
        <View style={{ flexDirection: two ? 'row' : 'column', gap: 16 }}>
          <View style={{ width: two ? col : '100%', paddingTop: 6 }}>
            <Greeting left name={p.name ?? ''} width={col - 12} max={60} />
            <Text style={[T.body, muted, { fontSize: 16, marginLeft: 4 }]}>{[dateLine, pill, 'Version B'].join('  ·  ')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>{ADDS.map((a) => chip(a.id, a.label, `${a.label} anlegen`, a.icon, () => p.onAdd(a.id)))}</View>
            {moveCard}
            {askName ?? p.assistant}
          </View>
          <View style={{ flex: two ? 1 : undefined, minWidth: 0 }}><QuoteFlowers day={dayNum(p.today)} height={210} style={two ? { flex: 1 } : undefined} /></View>
        </View>
        {p.hint}
        {hasJob ? section('Ausbildung', columns([workCard, jobTasks, workSoon], width >= 900 ? 3 : two ? 2 : 1)) : null}
        {section(hasJob ? 'Privat' : 'Heute', columns(parts, width >= 900 ? 3 : two ? 2 : 1))}
        <View style={{ height: 2 }} />
        <Grid>{[timerCard, tripCard, bookCard]}</Grid>
        {areas}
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
        <Text style={[T.body, muted, { textAlign: 'center', marginTop: -2 }]}>{dateLine}  ·  Version B</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12, marginHorizontal: -14, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 14, gap: 8 }}>
        {HQ.map((id) => { const x = sectionById(id); return chip(id, x.short ?? x.label, `${x.label} öffnen`, x.icon as IconName, () => p.onGo(id)); })}
      </ScrollView>
      {moveCard}
      {askName ?? p.assistant}
      {p.hint}
      {hasJob ? section('Ausbildung', [workCard, jobTasks]) : null}
      {section(hasJob ? 'Privat' : 'Heute', parts)}
      {areas}
      {timerCard}
      {tripCard}
      {bookCard}
      <QuoteFlowers day={dayNum(p.today)} height={190} style={{ marginTop: 24 }} />
    </Screen>
  );
}
