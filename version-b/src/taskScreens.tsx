// Aufgaben: alle ansehen, abhaken, anlegen und ändern.
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { longDay, plural } from './logic';
import { clock, relDay, ruleText, shortDay, weekday, type Rule } from './calendar';
import { sortDays } from './habits';
import { GROUPS, GROUPS_OF, board, isWorkTask, onSide, openNow, type Side, type Task, type TaskDraft, type TaskItem } from './tasks';
import { type as T } from './theme';
import { BottomAction, Card, CheckRow, Chip, Choice, DangerButton, Field, Glass, GlassButton, Grid, Headline, Icon, PageHead, PrimaryButton, Screen, Segments, Switch, TAB_SPACE, TintButton, TopBar, useStyles, useRoom } from './ui';
import { useShell } from './shellContext';
import { DateField, RuleFields, TimeGrid } from './when';

/** „Morgen, 10:00 Uhr, Haushalt“ */
export function taskInfo(i: TaskItem, today: string, withDay = true): string {
  const { task, day } = i;
  return [withDay && day ? relDay(day, today) || shortDay(day) + (day.slice(0, 4) !== today.slice(0, 4) ? ` ${day.slice(0, 4)}` : '') : '', task.at != null ? `${clock(task.at)} Uhr` : '', task.group, task.rule && task.date ? ruleText(task.rule, task.date) : ''].filter(Boolean).join(', ');
}

type ListProps = {
  tasks: Task[]; today: string;
  onToggle: (id: string, day: string | null) => void; onOpen: (id: string) => void; onQuick: (title: string, group?: string) => void; onCatchUp: (side: Side | null) => void; onClearDone: (side: Side | null) => void;
};
const SIDES: { id: Side; title: string; hint: string; none: string }[] = [
  { id: 'job', title: 'Ausbildung', hint: 'Neues To-Do für die Ausbildung', none: 'Keine To-Dos für die Ausbildung.' },
  { id: 'own', title: 'Privat', hint: 'Neues privates To-Do', none: 'Keine privaten To-Dos.' },
];

/** Eine Liste mit Feld zum Aufschreiben. side: nur Ausbildung oder nur Privat. group: Bereich für Neues, solange keiner gewählt ist. */
function TaskList(p: ListProps & { side: Side | null; group?: string; column?: boolean }) {
  const { t, ink, muted } = useStyles();
  const [text, setText] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const all = p.tasks.filter(onSide(p.side)), about = SIDES.find((x) => x.id === p.side);
  const used = GROUPS.filter((g) => all.some((x) => x.group === g));
  const filter = group && used.includes(group) ? group : null;
  const b = board(filter ? all.filter((x) => x.group === filter) : all, p.today);
  const room = useRoom(12);
  const add = () => { if (!text.trim()) return; p.onQuick(text.trim(), filter ?? p.group); setText(''); };
  const hint = about?.hint ?? 'Neues To-Do für heute';
  const rows = (list: TaskItem[], withDay: boolean) => list.slice(0, room).map((i, n) => (
    <CheckRow key={i.task.id + (i.day ?? '')} line={n > 0} on={i.done} label={i.task.title} star={i.task.prio} sub={taskInfo(i, p.today, withDay)} onCheck={() => p.onToggle(i.task.id, i.day)} onPress={() => p.onOpen(i.task.id)} />
  ));
  const cards = [
    b.late.length ? <Card key="late" title="Überfällig" right={<TintButton label="Alle auf heute" onPress={() => p.onCatchUp(p.side)} />}>{rows(b.late, true)}</Card> : null,
    b.today.length ? <Card key="today" title="Heute">{rows(b.today, false)}</Card> : null,
    b.later.length ? <Card key="later" title="Demnächst">{rows(b.later, true)}</Card> : null,
    b.someday.length ? <Card key="someday" title="Irgendwann">{rows(b.someday, false)}</Card> : null,
    b.done.length ? (
      <Glass key="done" style={{ marginTop: 12, paddingHorizontal: 16, paddingVertical: 10 }}>
        <Pressable accessibilityRole="button" aria-expanded={showDone} onPress={() => setShowDone(!showDone)} style={({ pressed }) => [{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, pressed && { opacity: 0.6 }]}>
          <Text style={[T.h2, ink]}>Erledigt</Text>
          <Text style={[T.body, muted]}>{b.done.length} {showDone ? 'ausblenden' : 'anzeigen'}</Text>
        </Pressable>
        {showDone ? rows(b.done, true) : null}
        {showDone && b.done.some((i) => !i.task.rule) ? <TintButton label="Erledigte löschen" onPress={() => p.onClearDone(p.side)} style={{ marginTop: 8, marginBottom: 4 }} /> : null}
      </Glass>
    ) : null,
  ];
  return (
    <View role={about ? 'region' : undefined} aria-label={about?.title}>
      {p.column && about ? <Text accessibilityRole="header" style={[T.h1, ink, { fontSize: 24, lineHeight: 30, marginTop: 22, marginHorizontal: 6 }]}>{about.title}</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: p.column ? 10 : 16, maxWidth: 640 }}>
        <TextInput
          value={text} onChangeText={setText} maxLength={200} placeholder={about ? 'Neues To-Do' : hint} placeholderTextColor={t.faint} accessibilityLabel={hint} returnKeyType="done" onSubmitEditing={add} blurOnSubmit={false}
          style={{ flex: 1, minWidth: 0, height: 50, borderRadius: 25, borderWidth: 1, paddingHorizontal: 18, fontSize: 16, backgroundColor: t.field, borderColor: t.edge, color: t.ink }}
        />
        <Pressable accessibilityRole="button" accessibilityLabel={p.column && about ? `Hinzufügen, ${about.title}` : 'Hinzufügen'} aria-disabled={!text.trim()} disabled={!text.trim()} onPress={add} style={({ pressed }) => [{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: text.trim() ? t.btn : t.track }, pressed && { opacity: 0.7 }]}>
          <Icon name="plus" size={24} color={text.trim() ? t.btnText : t.muted} width={2.5} />
        </Pressable>
      </View>
      {used.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={p.column ? { marginTop: 10 } : { marginTop: 10, marginHorizontal: -14 }} contentContainerStyle={{ paddingHorizontal: p.column ? 0 : 14, gap: 8 }}>
          <Chip label="Alle" selected={!filter} onPress={() => setGroup(null)} />
          {used.map((g) => <Chip key={g} label={g} selected={g === filter} onPress={() => setGroup(g)} />)}
        </ScrollView>
      ) : null}
      {about && !all.length ? <Card><Text style={[T.body, muted]}>{about.none}</Text></Card> : null}
      {p.column ? cards : <Grid min={320}>{cards}</Grid>}
    </View>
  );
}

/** split: Ausbildung und Privat getrennt. Am Laptop und iPad nebeneinander, am Handy zum Umschalten. */
export function TasksScreen(p: ListProps & { notice?: React.ReactNode; split: boolean; /** Bereich für Neues in der Ausbildung. */ job: string; side: Side; onSide: (s: Side) => void; onNew: (side: Side | null) => void }) {
  const { inner: width, page } = useShell(), wide = page && width >= 600;
  const now = openNow(p.tasks, p.today), open = now.length, jobs = now.filter((i) => isWorkTask(i.task)).length;
  let head: string, sub = longDay(p.today);
  if (!p.tasks.length) { head = 'Was willst du erledigen?'; sub = 'Schreib es auf, dann ist der Kopf frei.'; }
  else if (open) head = open === 1 ? 'Heute steht ein To-Do an.' : `Heute stehen ${open} To-Dos an.`;
  else head = board(p.tasks, p.today).done.some((i) => i.day === p.today) ? 'Alles erledigt für heute!' : 'Heute steht nichts an.';
  const { notice, split, job, side, onSide: pick, onNew, ...list } = p;
  const count: Record<Side, number> = { job: jobs, own: open - jobs };
  return (
    <Screen bottomSpace={TAB_SPACE}>
      <PageHead action={{ label: 'To-Do', onPress: () => onNew(split && !wide ? side : null) }} />
      {notice}
      <Headline head={head} sub={sub} />
      {!split ? <TaskList {...list} side={null} /> : wide ? (
        <View style={{ flexDirection: 'row', gap: 18 }}>{SIDES.map((x) => <View key={x.id} style={{ flex: 1, minWidth: 0 }}><TaskList {...list} side={x.id} group={x.id === 'job' ? job : undefined} column /></View>)}</View>
      ) : (
        <>
          <View style={{ marginTop: 16 }}><Segments label="Welche To-Dos" items={SIDES.map((x) => ({ id: x.id, label: count[x.id] ? `${x.title} (${count[x.id]})` : x.title }))} value={side} onChange={pick} /></View>
          <TaskList key={side} {...list} side={side} group={side === 'job' ? job : undefined} />
        </>
      )}
    </Screen>
  );
}

export function TaskEditScreen(p: { task?: Task; date: string | null; group?: string; /** Vorgabe vom Assistenten. */ draft?: TaskDraft; today: string; onCancel: () => void; onSave: (d: TaskDraft) => void; onDelete?: () => void }) {
  const old = p.task, init = old ?? p.draft;
  const [title, setTitle] = useState(init?.title ?? '');
  const [group, setGroup] = useState(init?.group ?? p.group ?? GROUPS[0]);
  const [date, setDate] = useState<string | null>(init ? init.date : p.date);
  const [at, setAt] = useState<number | null>(init?.at ?? null);
  const [rule, setRule] = useState<Rule | null>(init?.rule ?? null);
  const [prio, setPrio] = useState(init?.prio ?? false);
  const [note, setNote] = useState(init?.note ?? '');
  const move = (d: string | null) => {
    if (d && date && rule?.freq === 'week' && rule.days.includes(weekday(date))) setRule({ ...rule, days: sortDays([...rule.days.filter((x) => x !== weekday(date)), weekday(d)]) });
    setDate(d);
  };
  const error = date && rule ? (rule.freq === 'week' && !rule.days.length ? 'Wähle mindestens einen Wochentag.' : rule.until && rule.until < date ? 'Die Wiederholung endet vor dem ersten Tag.' : '') : '';
  const ok = !!title.trim() && !error;
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Abbrechen" onPress={p.onCancel} />} title={old ? 'To-Do ändern' : 'Neues To-Do'} />
        <Card>
          <Field first label="Was ist zu tun?" name="To-Do" value={title} onChange={setTitle} placeholder="z. B. Unterlagen kopieren" />
          <Choice label="Für die Ausbildung" items={GROUPS_OF.job.map((g) => ({ id: g, label: g }))} value={group} onChange={setGroup} />
          <Choice label="Privat" items={GROUPS_OF.own.map((g) => ({ id: g, label: g }))} value={group} onChange={setGroup} />
          <View style={{ marginTop: 10 }}><Switch label="Wichtig" hint="Steht in der Liste ganz oben" on={prio} onChange={setPrio} /></View>
        </Card>
        <Card>
          <DateField label="Wann" value={date} onChange={move} today={p.today} none="Kein Tag" quick />
          {date ? (
            <View style={{ marginTop: 8 }}>
              <Switch label="Mit Uhrzeit" hint={at != null ? `${clock(at)} Uhr` : undefined} on={at != null} onChange={(v) => setAt(v ? 9 * 60 : null)} />
              {at != null ? <TimeGrid value={at} onChange={setAt} /> : null}
            </View>
          ) : null}
        </Card>
        {date ? <Card><RuleFields rule={rule} start={date} today={p.today} error={error} onChange={setRule} /></Card> : null}
        <Card><Field first label="Notiz" value={note} onChange={setNote} multiline maxLength={3000} /></Card>
        {p.onDelete ? <DangerButton label="To-Do löschen" onPress={p.onDelete} /> : null}
      </Screen>
      <BottomAction>
        <PrimaryButton label={old ? 'Änderung speichern' : 'To-Do speichern'} solid disabled={!ok} onPress={() => ok && p.onSave({ title, group, date, at: date ? at : null, rule: date ? rule : null, prio, note: note.trim() })} />
      </BottomAction>
    </View>
  );
}
export const openText = (n: number) => (n ? plural(n, 'offen', 'offen') : '');
