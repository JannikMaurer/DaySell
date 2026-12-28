import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MONTHS, longDay, parseIso } from './logic';
import {
  ALL_DAYS, DAY_SHORT, HABIT_ICONS, HABIT_IDEAS, addDays, bestStreak, daysLabel, doneDays, isDue, monthGrid, rate, sortDays, streak,
  todayState, type Habit, type HabitData, type HabitDraft,
} from './habits';
import { shiftMonth } from './stats';
import { type as T } from './theme';
import {
  Bar, BottomAction, Emoji, EmojiPicker, Glass, GlassButton, Headline, Icon, MonthNav, PrimaryButton, Screen, TAB_SPACE, TintButton, TopBar, useStyles,
} from './ui';

const daysText = (n: number) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;

/** Runder Haken für einen Tag. */
function DayDot({ done, faded, today, size = 34, label }: { done: boolean; faded?: boolean; today?: boolean; size?: number; label?: string }) {
  const { t } = useStyles();
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center',
        backgroundColor: done ? t.btn : t.field,
        borderWidth: today && !done ? 2 : 1,
        borderColor: done ? t.btn : today ? t.accent : t.track,
        opacity: faded && !done ? 0.45 : 1,
      }}
    >
      {label ? (
        <Text style={[T.num, { fontSize: 14, fontWeight: today || done ? '700' : '500', color: done ? t.btnText : t.ink }]}>{label}</Text>
      ) : done ? (
        <Icon name="check" size={size * 0.5} color={t.btnText} width={3} />
      ) : null}
    </View>
  );
}

/* ---------------- Übersicht der Gewohnheiten ---------------- */
export function HabitsScreen(p: {
  data: HabitData; today: string; notice?: React.ReactNode;
  onToggle: (id: string, date: string) => void; onOpen: (id: string) => void; onNew: () => void; onIdea: (d: HabitDraft) => void;
}) {
  const { t, ink, muted } = useStyles();
  const { habits } = p.data;
  const st = todayState(p.data, p.today);
  let head: string, sub = longDay(p.today);
  if (!habits.length) {
    head = 'Welche Gewohnheit willst du aufbauen?';
    sub = 'Tippe auf einen Vorschlag oder lege eine eigene an.';
  } else if (!st.due) head = 'Heute steht nichts an.';
  else if (!st.open) head = 'Alles geschafft für heute!';
  else if (!st.done) head = st.due === 1 ? 'Heute steht eine Gewohnheit an.' : `Heute stehen ${st.due} Gewohnheiten an.`;
  else head = `${st.done} von ${st.due} geschafft.`;
  const week = Array.from({ length: 7 }, (_, i) => addDays(p.today, i - 6));
  // Was heute dran ist, steht oben.
  const order = [...habits.filter((h) => isDue(h, p.today)), ...habits.filter((h) => !isDue(h, p.today))];

  return (
    <Screen bottomSpace={TAB_SPACE}>
      {p.notice}
      <Headline head={head} sub={sub} />
      {st.due ? <View style={{ marginHorizontal: 6, marginTop: 6 }}><Bar pct={(st.done / st.due) * 100} /></View> : null}

      {!habits.length ? (
        <Glass style={{ marginTop: 16, padding: 10 }}>
          {HABIT_IDEAS.map((d) => (
            <Pressable key={d.name} accessibilityRole="button" accessibilityLabel={`${d.name} hinzufügen`} onPress={() => p.onIdea(d)} style={({ pressed }) => [s.idea, pressed && { opacity: 0.6 }]}>
              <Emoji icon={d.icon} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[T.body, ink, { fontWeight: '600' }]}>{d.name}</Text>
                <Text style={[T.small, muted]}>{daysLabel(d.days)}</Text>
              </View>
              <Icon name="plus" color={t.accent} width={2.5} />
            </Pressable>
          ))}
        </Glass>
      ) : null}

      {order.map((h) => {
        const done = doneDays(p.data, h.id);
        const n = streak(h, done, p.today);
        const doneToday = done.has(p.today);
        const due = isDue(h, p.today);
        return (
          <Glass key={h.id} style={{ marginTop: 12, padding: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`${h.name} öffnen`} onPress={() => p.onOpen(h.id)} style={({ pressed }) => [s.main, pressed && { opacity: 0.6 }]}>
                <Emoji icon={h.icon} size={48} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={2} style={[T.body, ink, { fontSize: 16, fontWeight: '700' }]}>{h.name}</Text>
                  <Text style={[T.small, muted]}>
                    {n > 0 ? `${daysText(n)} in Folge` : due ? 'Heute anfangen' : 'Heute frei'}
                  </Text>
                </View>
              </Pressable>
              <Pressable
                role="checkbox"
                aria-checked={doneToday}
                accessibilityLabel={`${h.name} heute erledigt`}
                onPress={() => p.onToggle(h.id, p.today)}
                style={({ pressed }) => [s.big, doneToday ? { backgroundColor: t.btn, borderColor: t.btn } : { backgroundColor: t.field, borderColor: due ? t.accent : t.track }, pressed && { transform: [{ scale: 0.9 }] }]}
              >
                <Icon name="check" size={26} color={doneToday ? t.btnText : due ? t.accent : t.faint} width={3} />
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', marginTop: 10 }}>
              {week.map((d) => (
                <Pressable
                  key={d}
                  role="checkbox"
                  aria-checked={done.has(d)}
                  accessibilityLabel={`${h.name}, ${longDay(d)}`}
                  onPress={() => p.onToggle(h.id, d)}
                  style={({ pressed }) => [s.day, pressed && { opacity: 0.6 }]}
                >
                  <Text style={[{ fontSize: 12, lineHeight: 16 }, d === p.today ? [ink, { fontWeight: '700' }] : muted]}>{DAY_SHORT[parseIso(d).getDay()]}</Text>
                  <DayDot done={done.has(d)} faded={!isDue(h, d)} today={d === p.today} />
                </Pressable>
              ))}
            </View>
          </Glass>
        );
      })}
      <TintButton label="Eigene Gewohnheit anlegen" icon="+" onPress={p.onNew} style={{ marginTop: 14 }} />
    </Screen>
  );
}

/* ---------------- Eine Gewohnheit im Detail ---------------- */
export function HabitScreen(p: {
  habit: Habit; data: HabitData; today: string;
  onBack: () => void; onEdit: () => void; onToggle: (date: string) => void;
}) {
  const { t, ink, muted } = useStyles();
  const [ty, tm] = p.today.split('-').map(Number);
  const [mon, setMon] = useState({ y: ty, m: tm - 1 });
  const done = doneDays(p.data, p.habit.id);
  const r = rate(p.habit, done, p.today);
  const canNext = mon.y < ty || (mon.y === ty && mon.m < tm - 1);
  const stats = [
    { label: 'Aktuelle Serie', value: daysText(streak(p.habit, done, p.today)) },
    { label: 'Beste Serie', value: daysText(bestStreak(p.habit, done, p.today)) },
    { label: 'Letzte 30 Tage', value: r.due ? `${Math.round((r.done / r.due) * 100)} %` : '–' },
  ];
  return (
    <Screen>
      <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} right={<GlassButton label="Ändern" onPress={p.onEdit} />} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 6, paddingTop: 18 }}>
        <Emoji icon={p.habit.icon} size={60} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text accessibilityRole="header" style={[T.h1, ink, { fontSize: 25, lineHeight: 29 }]}>{p.habit.name}</Text>
          <Text style={[T.body, muted, { marginTop: 2 }]}>{daysLabel(p.habit.days)}</Text>
        </View>
      </View>
      <Glass style={{ marginTop: 16, paddingVertical: 14, paddingHorizontal: 8 }}>
        <View style={{ flexDirection: 'row' }}>
          {stats.map((x) => (
            <View key={x.label} style={{ flex: 1, alignItems: 'center', paddingHorizontal: 2 }}>
              <Text style={[ink, { fontSize: 20, lineHeight: 26, fontWeight: '800' }]}>{x.value}</Text>
              <Text style={[T.small, muted, { fontSize: 12, textAlign: 'center' }]}>{x.label}</Text>
            </View>
          ))}
        </View>
      </Glass>
      <Glass style={{ marginTop: 12, padding: 12 }}>
        <View style={{ alignItems: 'center' }}>
          <MonthNav
            label={MONTHS[mon.m] + (mon.y !== ty ? ` ${mon.y}` : '')}
            canNext={canNext}
            onPrev={() => setMon(shiftMonth(mon.y, mon.m, -1))}
            onNext={() => setMon(shiftMonth(mon.y, mon.m, 1))}
          />
        </View>
        <View style={{ flexDirection: 'row', marginTop: 12 }}>
          {ALL_DAYS.map((d) => <Text key={d} style={[muted, s.cell, { fontSize: 12, textAlign: 'center' }]}>{DAY_SHORT[d]}</Text>)}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {monthGrid(mon.y, mon.m).map((d, i) =>
            d ? (
              <Pressable
                key={d}
                role="checkbox"
                aria-checked={done.has(d)}
                aria-disabled={d > p.today}
                disabled={d > p.today}
                accessibilityLabel={longDay(d)}
                onPress={() => p.onToggle(d)}
                style={({ pressed }) => [s.cell, { height: 46, alignItems: 'center', justifyContent: 'center' }, (pressed || d > p.today) && { opacity: 0.35 }]}
              >
                <DayDot size={38} done={done.has(d)} today={d === p.today} faded={!isDue(p.habit, d)} label={String(+d.slice(8))} />
              </Pressable>
            ) : <View key={'leer' + i} style={s.cell} />,
          )}
        </View>
        <Text style={[T.small, muted, { margin: 6, textAlign: 'center' }]}>Tippe auf einen Tag, um ihn nachzutragen.</Text>
      </Glass>
    </Screen>
  );
}

/* ---------------- Gewohnheit anlegen und ändern ---------------- */
export function HabitEditScreen(p: {
  habit?: Habit; taken: string[]; onCancel: () => void; onSave: (d: HabitDraft) => void; onDelete?: () => void;
}) {
  const { t, muted, red } = useStyles();
  const [name, setName] = useState(p.habit?.name ?? '');
  const [icon, setIcon] = useState(p.habit?.icon ?? HABIT_ICONS[0]);
  const [days, setDays] = useState<number[]>(p.habit?.days ?? ALL_DAYS);
  const ok = !!name.trim() && days.length > 0;
  const ideas = p.habit || name.trim() ? [] : HABIT_IDEAS.filter((d) => !p.taken.includes(d.name));
  // Ein mitgebrachtes Symbol aus einer Sicherung bleibt wählbar.
  const icons = HABIT_ICONS.includes(icon) ? HABIT_ICONS : [icon, ...HABIT_ICONS];
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Abbrechen" onPress={p.onCancel} />} title={p.habit ? 'Gewohnheit ändern' : 'Neue Gewohnheit'} />
        <Glass style={{ marginTop: 12, padding: 14 }}>
          <Text style={[s.label, muted]}>Was nimmst du dir vor?</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            maxLength={60}
            placeholder="z. B. 10 Minuten lesen"
            placeholderTextColor={t.faint}
            accessibilityLabel="Name der Gewohnheit"
            returnKeyType="done"
            style={[s.field, { backgroundColor: t.field, borderColor: t.edge, color: t.ink }]}
          />
          {ideas.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              {ideas.map((d) => <TintButton key={d.name} label={d.name} icon={d.icon} onPress={() => { setName(d.name); setIcon(d.icon); setDays(d.days); }} />)}
            </View>
          ) : null}
          <Text style={[s.label, muted, { marginTop: 16 }]}>An welchen Tagen?</Text>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {ALL_DAYS.map((d) => {
              const on = days.includes(d);
              return (
                <Pressable
                  key={d}
                  role="checkbox"
                  aria-checked={on}
                  accessibilityLabel={DAY_SHORT[d]}
                  onPress={() => setDays(sortDays(on ? days.filter((x) => x !== d) : [...days, d]))}
                  style={({ pressed }) => [s.weekday, on ? { backgroundColor: t.btn, borderColor: t.btn } : { backgroundColor: t.field, borderColor: t.edge }, pressed && { opacity: 0.7 }]}
                >
                  <Text style={{ fontSize: 14, fontWeight: '700', color: on ? t.btnText : t.ink }}>{DAY_SHORT[d]}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[T.small, days.length ? muted : [red, { fontWeight: '600' }], { marginHorizontal: 4, marginTop: 6 }]}>
            {days.length ? daysLabel(days) : 'Wähle mindestens einen Tag.'}
          </Text>
          <Text style={[s.label, muted, { marginTop: 16 }]}>Symbol</Text>
          <EmojiPicker icons={icons} value={icon} onChange={setIcon} />
        </Glass>
        {p.onDelete ? <DangerButton label="Gewohnheit löschen" onPress={p.onDelete} /> : null}
      </Screen>
      <BottomAction>
        <PrimaryButton label={p.habit ? 'Änderung speichern' : 'Gewohnheit anlegen'} solid disabled={!ok} onPress={() => ok && p.onSave({ name: name.trim(), icon, days })} />
      </BottomAction>
    </View>
  );
}

/** Löschen am Ende eines Formulars. */
export function DangerButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { t } = useStyles();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [{ height: 48, marginTop: 14, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
      <Text style={{ color: t.red, fontSize: 15, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  idea: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, minHeight: 60 },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  big: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  day: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 2 },
  cell: { width: `${100 / 7}%` },
  weekday: { flex: 1, height: 44, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14, fontWeight: '600', marginHorizontal: 4, marginBottom: 6 },
  field: { height: 46, borderRadius: 23, borderWidth: 1, paddingHorizontal: 14, fontSize: 16 },
});
