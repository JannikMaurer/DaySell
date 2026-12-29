// Wochenplaner als Doppelseite: ein Feld für die Woche und eins für jeden Tag.
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { euro, longDay } from './logic';
import { DAY_SHORT } from './habits';
import { clock, holiday, isoWeek, monday, plusDays, shortDay, weekday, type CalData, type Occ } from './calendar';
import { LOOKS, type Look } from './training';
import { tasksOn, type Task } from './tasks';
import { setWeek, weekOf, type DayData } from './days';
import { billsIn } from './money';
import type { Settings } from './logic';
import { Mini } from './todayScreen';
import { QuickAdd, TopThree } from './book';
import { SCRIPT, SERIF, gradient, type as T } from './theme';
import { Check, Icon, useStyles } from './ui';
import type { DayActions } from './calendarScreen';
import { useShell } from './shellContext';

export function WeekBook(p: DayActions & {
  days: string[]; map: Record<string, Occ[]>; looks: Record<string, Look>; data: CalData; today: string; notes: DayData; settings: Settings; /** Nur der Ausbildungskalender: ohne Aufgaben und Rechnungen. */ school: boolean;
  onDays: (fn: (d: DayData) => DayData) => void; onOpen: (o: Occ) => void; onNew: (date: string) => void; onQuick: (title: string, date: string) => void; onDay: (d: string) => void;
}) {
  const { t, ink, muted } = useStyles(), { inner } = useShell();
  const cols = inner >= 860 ? 4 : inner >= 560 ? 2 : 1, mon = p.days[0], line = { borderColor: t.track };
  const cell = (i: number) => ({ width: `${100 / cols}%` as const, minHeight: cols === 1 ? 0 : 236, padding: cols === 1 ? 14 : 12, borderTopWidth: i >= cols ? 1 : 0, borderLeftWidth: i % cols ? 1 : 0, ...line });
  const week = (
    <View key="week" style={[cell(0), { backgroundColor: t.tint }]}>
      <Text accessibilityRole="header" style={{ fontFamily: SCRIPT, fontSize: 32, lineHeight: 42, color: t.accent }}>Woche {isoWeek(mon)}</Text>
      <Text style={[T.small, muted, { marginBottom: 6 }]}>{shortDay(mon)} bis {shortDay(p.days[6])}</Text>
      <Text style={[T.body, ink, { fontWeight: '700' }]}>Darum geht es</Text>
      <TopThree value={weekOf(p.notes, mon)} what="Wochenziel" onChange={(l) => p.onDays((d) => setWeek(d, mon, l))} />
    </View>
  );
  const day = (d: string, i: number) => {
    const now = d === p.today, look = p.looks[d], free = p.data.show.holidays ? holiday(d, p.data.land) : undefined;
    const occs = (p.map[d] ?? []).filter((o) => (!o.ev.kind || o.ev.kind === 'plan') && (o.ev.art !== 'schule' || o.ev.title !== 'Berufsschule'));
    const tasks = p.school ? [] : tasksOn(p.tasks, d), bills = p.school ? [] : billsIn(p.settings, p.money, d.slice(0, 7)).filter((b) => b.date === d);
    return (
      <View key={d} style={cell(i + 1)}>
        {look ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 60, backgroundColor: t.wash[look] }} /> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 40, marginBottom: 6 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${longDay(d)} öffnen`} onPress={() => p.onDay(d)} style={({ pressed }) => [{ flex: 1, minWidth: 0, minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 8 }, pressed && { opacity: 0.6 }]}>
            <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: now ? t.btn : 'transparent' }}><Text style={[T.num, { fontFamily: SERIF, fontSize: 21, lineHeight: 27, color: now ? t.btnText : free ? t.accent : t.ink }]}>{+d.slice(8)}</Text></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[ink, { fontSize: 14, lineHeight: 17, fontWeight: '700' }]}>{DAY_SHORT[weekday(d)]}</Text>
              {free || look ? <Text numberOfLines={1} style={[{ fontSize: 12, lineHeight: 15, fontWeight: '600' }, free ? { color: t.accent } : ink]}>{free ?? LOOKS.find((l) => l.id === look)!.name}</Text> : null}
            </View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Termin am ${longDay(d)} anlegen`} onPress={() => p.onNew(d)} style={({ pressed }) => [{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
            <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: t.page, borderWidth: 1, borderColor: t.tintEdge }}><Icon name="plus" size={16} color={t.accent} width={2.6} /></View>
          </Pressable>
        </View>
        <View style={{ gap: 4 }}>
          {occs.map((o) => <Mini key={o.key} small o={o} day={d} onPress={() => p.onOpen(o)} />)}
          {tasks.map((x) => (
            <View key={x.task.id} style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -8 }}>
              <Check on={x.done} label={x.task.title} onPress={() => p.onTask(x.task.id, x.day)} />
              <Pressable accessibilityRole="button" accessibilityLabel={`${x.task.title} öffnen`} onPress={() => p.onOpenTask(x.task.id)} style={({ pressed }) => [{ flex: 1, minWidth: 0, minHeight: 40, justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
                <Text style={[ink, { fontSize: 14, lineHeight: 18, fontWeight: '600' }, x.done && { textDecorationLine: 'line-through', opacity: 0.6 }]}>{x.task.at != null ? `${clock(x.task.at)} ` : ''}{x.task.title}</Text>
              </Pressable>
            </View>
          ))}
          {bills.map((b) => (
            <View key={b.key} style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -8 }}>
              <Check on={b.paid} label={b.name} onPress={() => p.onPaid(b.key)} />
              <Pressable accessibilityRole="button" accessibilityLabel={`${b.name} öffnen`} onPress={() => p.onOpenBill(b)} style={{ flex: 1, minWidth: 0, minHeight: 40, justifyContent: 'center' }}>
                <Text style={[ink, { fontSize: 14, lineHeight: 18, fontWeight: '600' }, b.paid && { textDecorationLine: 'line-through', opacity: 0.6 }]}>{b.name}</Text>
                <Text style={[muted, T.num, { fontSize: 12, lineHeight: 15 }]}>{euro(b.amount)}</Text>
              </Pressable>
            </View>
          ))}
        </View>
        {p.school ? null : <View style={{ marginTop: cols === 1 ? 8 : 'auto', paddingTop: 8 }}><QuickAdd small label={`Aufgabe für ${longDay(d)}`} placeholder="Aufgabe" onAdd={(text) => p.onQuick(text, d)} /></View>}
      </View>
    );
  };
  return (
    <View style={{ marginTop: 12, borderRadius: 28, borderWidth: 7, borderColor: t.wine, backgroundColor: t.page, boxShadow: t.glow, overflow: 'hidden' }}>
      <View style={{ flexDirection: cols === 1 ? 'column' : 'row', flexWrap: cols === 1 ? 'nowrap' : 'wrap' }}>{[week, ...p.days.map(day)]}</View>
      {cols > 1 ? <View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, left: '50%', width: 30, marginLeft: -15 }, gradient(`linear-gradient(90deg, rgba(58,11,36,0), rgba(58,11,36,${t.dark ? 0.5 : 0.16}) 50%, rgba(58,11,36,0))`)]} /> : null}
    </View>
  );
}
