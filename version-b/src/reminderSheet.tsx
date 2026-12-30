// Erinnerungen einrichten: Termine, Aufgaben und Rechnungen auf einmal an den Kalender des iPhones übergeben.
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { plural } from './logic';
import type { CalData, CalEvent, Remind } from './calendar';
import { WHEN, countText, pending, reminders, toReminders, type Item, type When } from './reminders';
import { toIcsAll } from './ics';
import { handOver, packSmall, ways, type Handoff, type Way } from './handoff';
import { type as T } from './theme';
import { Chip, GlassButton, PrimaryButton, Sheet, Switch, useStyles } from './ui';

const LABEL: Record<Way, string> = { safari: 'Weiter in Safari', share: 'Als Datei teilen', download: 'Kalenderdatei speichern' };
const HOW: Record<Way, string> = {
  safari: 'Safari öffnet sich. Tippe dort auf „Alle zum Kalender hinzufügen“. Dein iPhone meldet sich dann von selbst, auch wenn diese App zu ist.',
  share: 'Teile die Datei mit deiner Kalender-App.',
  download: 'Öffne die Datei danach mit deinem Kalender.',
};

export function ReminderSheet({ cal, due, today, minute, onRemind, onHanded, onClose }: {
  cal: CalData; /** Aufgaben und Rechnungen, siehe dues(). */ due: CalEvent[]; today: string; minute: number;
  onRemind: (r: Remind) => void; onHanded: (items: Item[]) => void; onClose: () => void;
}) {
  const { t, ink, muted, red } = useStyles();
  const [when, setWhen] = useState<When>('abend');
  const [every, setEvery] = useState(false);
  // Der Stand beim Öffnen gilt: Nach der Übergabe soll die Liste nicht leer werden, falls man es noch einmal versucht.
  const [start] = useState(cal);
  const all = useMemo(() => reminders(start, today, minute, when, due), [start, today, when, due]);
  const open = useMemo(() => pending(all, start), [all, start]);
  const items = every || !open.length ? all : open;
  const [main, other] = useMemo(ways, []);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [ready, setReady] = useState<Handoff | null>(null);
  useEffect(() => {
    let on = true;
    setReady(null);
    if (!items.length) return;
    const h: Handoff = {
      title: items.length === 1 ? items[0].title : `${items.length} Erinnerungen`, many: items.length > 1, name: 'Termine.ics', ics: toIcsAll(toReminders(items)),
      when: items.slice(0, 5).map((i) => `${i.when}: ${i.title}`).join('\n') + (items.length > 5 ? `\nund ${items.length - 5} weitere` : ''),
    };
    packSmall(h).then((packed) => { if (on) setReady({ ...h, packed: packed || undefined }); });
    return () => { on = false; };
  }, [items]);
  const go = (way: Way) => {
    if (!ready) return;
    setMsg(null);
    // Ohne Warten aufrufen: Safari erlaubt das Öffnen und Teilen nur direkt beim Tippen.
    handOver(ready, way)
      .then((ok) => { if (!ok) return; onHanded(items); setMsg({ text: 'Übergeben. Hat das Hinzufügen nicht geklappt, tippe einfach noch einmal.' }); })
      .catch(() => setMsg({ text: 'Die Übergabe hat nicht geklappt.', bad: true }));
  };
  return (
    <Sheet title="Erinnerungen aufs iPhone" text="Du bekommst zu jedem Termin genau eine Nachricht, bei Berufsschule und Arbeit nur zum Wechsel." onClose={onClose}>
      <View>
        <Switch label="To-Dos" hint="Zur Uhrzeit, sonst um 9 Uhr am selben Tag" on={cal.remind.tasks} onChange={(tasks) => onRemind({ ...cal.remind, tasks })} />
        <Switch label="Rechnungen und Raten" hint="Um 9 Uhr, wenn sie fällig sind" on={cal.remind.bills} onChange={(bills) => onRemind({ ...cal.remind, bills })} />
      </View>
      {!all.length ? <Text style={[T.body, ink, { marginHorizontal: 4 }]}>Es steht nichts mit einem Tag an, an das ich dich erinnern kann.</Text> : (
        <>
          <Text style={[muted, { fontSize: 14, fontWeight: '600', marginHorizontal: 4 }]}>Wann an Termine erinnern?</Text>
          <View role="radiogroup" aria-label="Wann erinnern?" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {WHEN.map((w) => <Chip key={w.id} label={w.label} selected={w.id === when} onPress={() => setWhen(w.id)} />)}
          </View>
          <Text style={[T.small, muted, { marginHorizontal: 4 }]}>{WHEN.find((w) => w.id === when)!.label}, {WHEN.find((w) => w.id === when)!.text}.</Text>
          <Text style={[T.body, ink, { marginHorizontal: 4, fontWeight: '700' }]}>{every || !open.length ? plural(items.length, 'Erinnerung', 'Erinnerungen') : `${open.length} neu${all.length > open.length ? `, ${all.length - open.length} schon übergeben` : ''}`}</Text>
          <ScrollView style={{ maxHeight: 176 }} contentContainerStyle={{ paddingHorizontal: 4 }}>
            {items.map((i) => (
              <View key={i.id} style={{ paddingVertical: 5 }}>
                <Text style={[T.small, ink, { fontSize: 14, fontWeight: '600' }]}>{i.title}</Text>
                <Text style={[T.small, muted, T.num]}>{i.when}</Text>
              </View>
            ))}
          </ScrollView>
          <PrimaryButton label={LABEL[main]} disabled={!ready} onPress={() => go(main)} />
          <Text style={[T.small, muted, { marginHorizontal: 4 }]}>{HOW[main]}{items.some((i) => i.kind !== 'termin') ? ' Was du hier vorher abhakst, meldet sich dort trotzdem noch.' : ''}</Text>
          {msg ? <Text accessibilityLiveRegion="polite" style={[T.small, msg.bad ? red : ink, { marginHorizontal: 4, fontWeight: '600' }]}>{msg.text}</Text> : null}
          {other ? <GlassButton label={LABEL[other]} small={false} onPress={() => go(other)} /> : null}
          {open.length && open.length < all.length && !every ? <GlassButton label={`Alle ${all.length} noch einmal`} small={false} onPress={() => setEvery(true)} /> : null}
        </>
      )}
      <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [{ height: 44, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
        <Text style={{ color: t.accent, fontSize: 15, fontWeight: '700' }}>Schließen</Text>
      </Pressable>
    </Sheet>
  );
}

/** Hinweis mit Taste, solange etwas noch keine Erinnerung hat oder die Mitteilungen auf diesem Gerät noch aus sind. */
export function ReminderHint({ items, off, onPress }: { items: Item[]; off?: boolean; onPress: () => void }) {
  if (!items.length && !off) return null;
  return <Strip text={off ? 'Mitteilungen sind auf diesem Gerät noch aus.' : `${countText(items)} noch keine Erinnerung.`} action={off ? 'Einschalten' : 'Einrichten'} onPress={onPress} />;
}
/** Ein Satz und was man dazu tun kann. */
export function Strip({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  const { t, ink } = useStyles();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [{ marginTop: 12, minHeight: 48, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.tint, borderWidth: 1, borderColor: t.tintEdge }, pressed && { opacity: 0.6 }]}>
      <Text style={[T.small, ink, { flex: 1, fontSize: 14, fontWeight: '600' }]}>{text}</Text>
      <Text style={{ color: t.accent, fontSize: 15, fontWeight: '700' }}>{action}</Text>
    </Pressable>
  );
}
