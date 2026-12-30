// Stundenplan für einen Tag oder eine Woche.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DAY_SHORT } from './habits';
import { longDay } from './logic';
import { clock, columns, holiday, isBanner, isOver, lanes, timeOn, weekday, type Occ } from './calendar';
import { colorOf, type as T, type Theme } from './theme';
import { LOOKS, type Look } from './training';
import { Glass, TAB_SPACE, useStyles } from './ui';
import { useShell } from './shellContext';

const HOUR = 54, GUTTER = 46, MAX_LANES = 3;
/** Stelle im Stundenplan, an der ein Termin gut zu sehen ist. */
export const scrollFor = (minute: number) => Math.max(0, ((minute - 60) / 60) * HOUR);
export const nowMinute = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

/** Getönte Fläche mit farbiger Kante. Der Text bleibt in der Schriftfarbe, damit er überall lesbar ist. */
export const block = (t: Theme, color: string) => ({ backgroundColor: color + (t.dark ? '55' : '2B'), borderLeftColor: color, borderLeftWidth: 4 });

export function Timeline(p: {
  days: string[]; occs: Occ[]; map: Record<string, Occ[]>; today: string; holidays: boolean; land: string | null; /** Berufsschule, Arbeit, Seminar oder Urlaub. */ looks: Record<string, Look>;
  /** Merkt sich die Stelle, damit man nach dem Öffnen eines Termins dort weitermacht. */
  scroll: React.MutableRefObject<number | null>;
  onOpen: (o: Occ) => void; onNew: (day: string, minute: number) => void; onDay: (day: string) => void;
}) {
  const { t, ink, muted } = useStyles();
  const insets = useSafeAreaInsets();
  const week = p.days.length > 1, tiny = week && !useShell().page; // in der Woche am Handy ist wenig Platz
  const [now, setNow] = useState(nowMinute);
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => { const id = setInterval(() => setNow(nowMinute()), 20_000); return () => clearInterval(id); }, []);
  useEffect(() => {
    const first = Math.min(...p.days.flatMap((d) => (p.map[d] ?? []).filter((o) => !isBanner(o)).map((o) => (o.start === d ? o.ev.from ?? 0 : 0))), 1440);
    const start = p.days.includes(p.today) ? now - 90 : first < 1440 ? first - 60 : 7 * 60;
    ref.current?.scrollTo({ y: p.scroll.current ?? Math.max(0, (start / 60) * HOUR), animated: false });
  }, []);

  const banners = useMemo(() => lanes(p.occs.filter(isBanner), p.days), [p.occs, p.days]);
  const rows = Math.max(0, ...banners.map((b) => b.lane + 1));
  const shown = week && rows > MAX_LANES ? MAX_LANES - 1 : rows;
  const plans = useMemo(() => p.days.map((d) => columns((p.map[d] ?? []).filter((o) => !isBanner(o)), d)), [p.map, p.days]);
  const names = p.holidays ? p.days.flatMap((d) => { const n = holiday(d, p.land); return n ? [week ? `${DAY_SHORT[weekday(d)]}: ${n}` : n] : []; }) : [];
  const laneH = tiny ? 20 : week ? 26 : 30;

  return (
    <Glass style={{ flex: 1, marginTop: 10, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }}>
      {week ? (
        <View style={{ flexDirection: 'row', paddingLeft: GUTTER, paddingTop: 6 }}>
          {p.days.map((d) => (
            <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${longDay(d)} öffnen`} onPress={() => p.onDay(d)} style={({ pressed }) => [{ flex: 1, height: 54, marginHorizontal: 1, marginBottom: 4, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, p.looks[d] && { backgroundColor: t.wash[p.looks[d]] }, pressed && { opacity: 0.6 }]}>
              <Text style={[muted, { fontSize: 12, lineHeight: 15 }]}>{DAY_SHORT[weekday(d)]}</Text>
              <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: d === p.today ? t.btn : 'transparent' }}>
                <Text style={[T.num, { fontSize: 16, fontWeight: '700', color: d === p.today ? t.btnText : p.holidays && holiday(d, p.land) ? t.accent : t.ink }]}>{+d.slice(8)}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
      {!week && p.looks[p.days[0]] ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 10, marginTop: 10, paddingHorizontal: 10, height: 32, borderRadius: 10, backgroundColor: t.wash[p.looks[p.days[0]]] }}>
          <Text style={[ink, { fontSize: 14, fontWeight: '700' }]}>{LOOKS.find((l) => l.id === p.looks[p.days[0]])!.name}</Text>
        </View>
      ) : null}
      {names.length ? (
        <Text style={{ paddingHorizontal: 14, paddingTop: week ? 0 : 10, paddingBottom: 4, textAlign: week ? 'center' : 'left', color: t.accent, fontWeight: '700', fontSize: week ? 12 : 14, lineHeight: 18 }}>{names.join(', ')}</Text>
      ) : null}
      {rows ? (
        <View style={{ marginLeft: week ? GUTTER : 10, marginRight: week ? 0 : 10, marginTop: week ? 0 : 8, marginBottom: 6, height: (shown + (shown < rows ? 1 : 0)) * laneH }}>
          {banners.filter((b) => b.lane < shown).map((b) => (
            <Pressable
              key={b.o.key}
              accessibilityRole="button"
              accessibilityLabel={`${b.o.ev.title}, ${timeOn(b.o, p.days[b.a])}`}
              onPress={() => p.onOpen(b.o)}
              style={({ pressed }) => [
                { position: 'absolute', top: b.lane * laneH, height: laneH - 2, left: `${(b.a / p.days.length) * 100}%`, width: `${((b.b - b.a + 1) / p.days.length) * 100}%`, paddingHorizontal: 1 },
                pressed && { opacity: 0.6 },
              ]}
            >
              <View style={[{ flex: 1, justifyContent: 'center', paddingHorizontal: week ? 3 : 8, borderRadius: week ? 5 : 10, overflow: 'hidden' }, block(t, colorOf(t, b.o.ev)), !b.begins && { borderTopLeftRadius: 0, borderBottomLeftRadius: 0 }, !b.ends && { borderTopRightRadius: 0, borderBottomRightRadius: 0 }]}>
                <Text numberOfLines={1} style={[ink, { fontSize: tiny ? 11 : week ? 13 : 14, lineHeight: tiny ? 14 : 18, fontWeight: '600' }]}>{b.o.ev.title}</Text>
              </View>
            </Pressable>
          ))}
          {shown < rows ? p.days.map((d, i) => {
            const more = banners.filter((b) => b.lane >= shown && b.a <= i && b.b >= i).length;
            return more ? (
              <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${more} weitere am ${longDay(d)}`} onPress={() => p.onDay(d)} style={{ position: 'absolute', top: shown * laneH, height: laneH, left: `${(i / p.days.length) * 100}%`, width: `${100 / p.days.length}%`, alignItems: 'center' }}>
                <Text style={[muted, { fontSize: 11, fontWeight: '700' }]}>+{more}</Text>
              </Pressable>
            ) : null;
          }) : null}
        </View>
      ) : null}
      <View style={{ height: 1, backgroundColor: t.track }} />
      <ScrollView ref={ref} style={{ flex: 1 }} scrollEventThrottle={100} onScroll={(e) => { p.scroll.current = e.nativeEvent.contentOffset.y; }} contentContainerStyle={{ paddingTop: 10, paddingBottom: insets.bottom + TAB_SPACE }}>
        <View style={{ height: 24 * HOUR, flexDirection: 'row', paddingLeft: GUTTER }}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {Array.from({ length: 25 }, (_, h) => (
              <View key={h} style={{ position: 'absolute', top: h * HOUR - 8, left: 0, right: 0, height: 16, flexDirection: 'row', alignItems: 'center' }}>
                <Text style={[muted, T.num, { width: GUTTER, fontSize: 11, textAlign: 'center' }]}>{h < 24 ? clock(h * 60) : ''}</Text>
                <View style={{ flex: 1, height: 1, backgroundColor: t.track }} />
              </View>
            ))}
          </View>
          {p.days.map((d, i) => (
            <View key={d} style={{ flex: 1, minWidth: 0, borderLeftWidth: week ? 1 : 0, borderLeftColor: t.track }}>
              {/* Freie Stelle antippen legt dort einen Termin an. Für Vorlesefunktionen gibt es dafür das Plus. */}
              <Pressable
                aria-hidden
                tabIndex={-1}
                testID={`frei-${d}`}
                onPress={(e) => {
                  const n = e.nativeEvent as unknown as { offsetY?: number; locationY?: number };
                  const y = n.offsetY ?? n.locationY ?? 9 * HOUR;
                  p.onNew(d, Math.max(0, Math.min(1410, Math.floor(y / HOUR * 2) * 30)));
                }}
                style={StyleSheet.absoluteFill}
              />
              {plans[i].map(({ o, a, b, col, cols }) => {
                const h = ((b - a) / 60) * HOUR - 2, slim = h < 40;
                return (
                  <Pressable
                    key={o.key}
                    accessibilityRole="button"
                    accessibilityLabel={`${o.ev.title}, ${timeOn(o, d)}`}
                    onPress={() => p.onOpen(o)}
                    style={({ pressed }) => [
                      { position: 'absolute', top: (a / 60) * HOUR + 1, height: h, left: `${(col / cols) * 100}%`, width: `${100 / cols}%`, paddingHorizontal: 1 },
                      isOver(o, p.today, now) && { opacity: 0.7 },
                      pressed && { opacity: 0.5 },
                    ]}
                  >
                    <View style={{ flex: 1, borderRadius: week ? 6 : 12, overflow: 'hidden', backgroundColor: t.bg }}>
                      <View style={[{ flex: 1, paddingHorizontal: tiny ? 2 : week ? 6 : 8, paddingVertical: tiny ? 2 : slim ? 3 : 5 }, block(t, colorOf(t, o.ev)), week && { borderLeftWidth: 3 }]}>
                        <Text numberOfLines={week ? Math.max(1, Math.floor((h - 4) / (tiny ? 12 : 17))) : slim ? 1 : 2} style={[ink, tiny ? { fontSize: 10, lineHeight: 12, fontWeight: '600' } : week ? { fontSize: 13, lineHeight: 17, fontWeight: '600' } : { fontSize: 14, lineHeight: 18, fontWeight: '700' }]}>
                          {o.ev.title}{!week && slim ? `, ${timeOn(o, d)}` : ''}
                        </Text>
                        {!week && !slim ? <Text numberOfLines={1} style={[muted, T.num, { fontSize: 13, lineHeight: 17 }]}>{timeOn(o, d)}{o.ev.place ? `, ${o.ev.place}` : ''}</Text> : null}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
              {d === p.today ? (
                <View pointerEvents="none" testID="jetzt" style={{ position: 'absolute', top: (now / 60) * HOUR - 1, left: -4, right: 0, height: 2, backgroundColor: t.red }}>
                  <View style={{ position: 'absolute', left: -1, top: -3, width: 8, height: 8, borderRadius: 4, backgroundColor: t.red }} />
                </View>
              ) : null}
            </View>
          ))}
        </View>
      </ScrollView>
    </Glass>
  );
}
