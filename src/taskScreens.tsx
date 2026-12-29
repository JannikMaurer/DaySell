// Aufgaben: alle ansehen, abhaken, anlegen und ändern.
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { longDay, plural } from './logic';
import { clock, relDay, ruleText, shortDay, weekday, type Rule } from './calendar';
import { sortDays } from './habits';
import { GROUPS, board, type Task, type TaskDraft, type TaskItem } from './tasks';
import { type as T } from './theme';
import { BottomAction, Card, CheckRow, Chip, Choice, DangerButton, Field, Glass, GlassButton, Grid, Headline, Icon, PageHead, PrimaryButton, Screen, Switch, TAB_SPACE, TintButton, TopBar, useStyles } from './ui';
import { DateField, RuleFields, TimeGrid } from './when';

/** „Morgen, 10:00 Uhr, Haushalt“ */
export function taskInfo(i: TaskItem, today: string, withDay = true): string {
  const { task, day } = i;
  return [withDay && day ? relDay(day, today) || shortDay(day) + (day.slice(0, 4) !== today.slice(0, 4) ? ` ${day.slice(0, 4)}` : '') : '', task.at != null ? `${clock(task.at)} Uhr` : '', task.group, task.rule && task.date ? ruleText(task.rule, task.date) : ''].filter(Boolean).join(', ');
}

export function TasksScreen(p: {
  tasks: Task[]; today: string; notice?: React.ReactNode;
  onToggle: (id: string, day: string | null) => void; onOpen: (id: string) => void; onQuick: (title: string, group?: string) => void; onCatchUp: () => void; onClearDone: () => void; onNew: () => void;
}) {
  const { t, ink, muted } = useStyles();
  const [text, setText] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const used = GROUPS.filter((g) => p.tasks.some((x) => x.group === g));
  const filter = group && used.includes(group) ? group : null;
  const b = board(filter ? p.tasks.filter((x) => x.group === filter) : p.tasks, p.today);
  const open = b.late.length + b.today.length;
  let head: string, sub = longDay(p.today);
  if (!p.tasks.length) { head = 'Was willst du erledigen?'; sub = 'Schreib es auf, dann ist der Kopf frei.'; }
  else if (open) head = open === 1 ? 'Heute steht eine Aufgabe an.' : `Heute stehen ${open} Aufgaben an.`;
  else head = b.done.some((i) => i.day === p.today) ? 'Alles erledigt für heute!' : 'Heute steht nichts an.';
  const add = () => { if (!text.trim()) return; p.onQuick(text.trim(), filter ?? undefined); setText(''); };
  const rows = (list: TaskItem[], withDay: boolean) => list.map((i, n) => (
    <CheckRow key={i.task.id + (i.day ?? '')} line={n > 0} on={i.done} label={i.task.title} star={i.task.prio} sub={taskInfo(i, p.today, withDay)} onCheck={() => p.onToggle(i.task.id, i.day)} onPress={() => p.onOpen(i.task.id)} />
  ));
  return (
    <Screen bottomSpace={TAB_SPACE}>
      <PageHead action={{ label: 'Aufgabe', onPress: p.onNew }} />
      {p.notice}
      <Headline head={head} sub={sub} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, maxWidth: 640 }}>
        <TextInput
          value={text} onChangeText={setText} maxLength={200} placeholder="Neue Aufgabe für heute" placeholderTextColor={t.faint} accessibilityLabel="Neue Aufgabe für heute" returnKeyType="done" onSubmitEditing={add} blurOnSubmit={false}
          style={{ flex: 1, minWidth: 0, height: 50, borderRadius: 25, borderWidth: 1, paddingHorizontal: 18, fontSize: 16, backgroundColor: t.field, borderColor: t.edge, color: t.ink }}
        />
        <Pressable accessibilityRole="button" accessibilityLabel="Hinzufügen" aria-disabled={!text.trim()} disabled={!text.trim()} onPress={add} style={({ pressed }) => [{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: text.trim() ? t.btn : t.track }, pressed && { opacity: 0.7 }]}>
          <Icon name="plus" size={24} color={text.trim() ? t.btnText : t.muted} width={2.5} />
        </Pressable>
      </View>
      {used.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10, marginHorizontal: -14 }} contentContainerStyle={{ paddingHorizontal: 14, gap: 8 }}>
          <Chip label="Alle" selected={!filter} onPress={() => setGroup(null)} />
          {used.map((g) => <Chip key={g} label={g} selected={g === filter} onPress={() => setGroup(g)} />)}
        </ScrollView>
      ) : null}
      <Grid min={320}>
      {b.late.length ? <Card title="Überfällig" right={<TintButton label="Alle auf heute" onPress={p.onCatchUp} />}>{rows(b.late, true)}</Card> : null}
      {b.today.length ? <Card title="Heute">{rows(b.today, false)}</Card> : null}
      {b.later.length ? <Card title="Demnächst">{rows(b.later, true)}</Card> : null}
      {b.someday.length ? <Card title="Irgendwann">{rows(b.someday, false)}</Card> : null}
      {b.done.length ? (
        <Glass style={{ marginTop: 12, paddingHorizontal: 16, paddingVertical: 10 }}>
          <Pressable accessibilityRole="button" aria-expanded={showDone} onPress={() => setShowDone(!showDone)} style={({ pressed }) => [{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, pressed && { opacity: 0.6 }]}>
            <Text style={[T.h2, ink]}>Erledigt</Text>
            <Text style={[T.body, muted]}>{b.done.length} {showDone ? 'ausblenden' : 'anzeigen'}</Text>
          </Pressable>
          {showDone ? rows(b.done, true) : null}
          {showDone && b.done.some((i) => !i.task.rule) ? <TintButton label="Erledigte löschen" onPress={p.onClearDone} style={{ marginTop: 8, marginBottom: 4 }} /> : null}
        </Glass>
      ) : null}
      </Grid>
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
        <TopBar left={<GlassButton label="Abbrechen" onPress={p.onCancel} />} title={old ? 'Aufgabe ändern' : 'Neue Aufgabe'} />
        <Card>
          <Field first label="Was ist zu tun?" name="Aufgabe" value={title} onChange={setTitle} placeholder="z. B. Unterlagen kopieren" />
          <Choice label="Bereich" items={GROUPS.map((g) => ({ id: g, label: g }))} value={group} onChange={setGroup} />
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
        {p.onDelete ? <DangerButton label="Aufgabe löschen" onPress={p.onDelete} /> : null}
      </Screen>
      <BottomAction>
        <PrimaryButton label={old ? 'Änderung speichern' : 'Aufgabe speichern'} solid disabled={!ok} onPress={() => ok && p.onSave({ title, group, date, at: date ? at : null, rule: date ? rule : null, prio, note: note.trim() })} />
      </BottomAction>
    </View>
  );
}
export const openText = (n: number) => (n ? plural(n, 'offen', 'offen') : '');
