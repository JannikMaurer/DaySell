// Das Menü in Weinrot: ausgeklappt am Laptop und iPad quer, als schmale Leiste am iPad hochkant, zum Aufklappen am Handy.
import React from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GROUPS, SECTIONS, SETTINGS, planerName, type GroupId, type Section, type SectionId } from './sections';
import { TITLE, gradient, useTheme } from './theme';
import { Icon, type IconName } from './ui';

export const MENU_WIDTH = 244, RAIL_WIDTH = 78;
const WHITE = '#FFFFFF', SOFT = 'rgba(255,255,255,0.78)', LINE = 'rgba(255,255,255,0.22)', ON = 'rgba(255,255,255,0.18)';
/** Mit der Maus reichen niedrige Zeilen, für den Finger müssen sie höher sein. */
const mouse = Platform.OS === 'web' && typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
const ROW = mouse ? 36 : 44;

type Props = { name: string; section: SectionId | null; closed: GroupId[]; badges: Partial<Record<SectionId, number>>; onGo: (id: SectionId) => void; onSearch: () => void; /** Wo die Daten liegen, zum Beispiel „Auf allen Geräten gleich“. */ saved: string };
const Badge = ({ n }: { n: number }) => <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: WHITE, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#114C9F', fontSize: 11, lineHeight: 14, fontWeight: '800' }}>{n > 99 ? '99+' : n}</Text></View>;

function Wine({ children, style }: { children: React.ReactNode; style: object }) {
  const t = useTheme();
  return <View role="navigation" aria-label="Menü" style={[{ backgroundColor: t.dark ? '#042450' : '#0C2F68' }, gradient(t.wineGlass), style]}>{children}</View>;
}

export function Menu(p: Props & { onClosed: (l: GroupId[]) => void; onHide: () => void; /** Liegt über der Seite und schließt sich nach der Wahl. */ over?: boolean }) {
  const insets = useSafeAreaInsets();
  const row = (s: Section, foot = false) => {
    const on = s.id === p.section, n = p.badges[s.id] ?? 0;
    return (
      <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={n ? `${s.label}, ${n} offen` : s.label} aria-current={on ? 'page' : undefined} onPress={() => p.onGo(s.id)} style={({ pressed }) => [{ height: ROW, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, marginLeft: foot ? 0 : 9 }, on && { backgroundColor: ON }, pressed && { opacity: 0.6 }]}>
        <Icon name={s.icon as IconName} size={18} color={on ? WHITE : SOFT} width={on ? 2.2 : 1.8} />
        <Text numberOfLines={1} style={{ flex: 1, minWidth: 0, color: WHITE, fontSize: 15, lineHeight: 20, fontWeight: on ? '700' : '500' }}>{s.label}</Text>
        {n ? <Badge n={n} /> : null}
      </Pressable>
    );
  };
  return (
    <Wine style={{ width: p.over ? '100%' : MENU_WIDTH, flex: p.over ? 1 : undefined, paddingTop: insets.top + 14, paddingBottom: Math.max(insets.bottom, 10), paddingLeft: insets.left }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 8, marginBottom: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ fontFamily: TITLE, fontSize: 22, lineHeight: 28, color: WHITE }}>{planerName(p.name)}</Text>
          <Text numberOfLines={1} style={{ fontSize: 12, lineHeight: 16, color: SOFT }}>Dein digitales Zuhause</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={p.over ? 'Menü schließen' : 'Menü einklappen'} onPress={p.onHide} style={({ pressed }) => [{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}><Icon name={p.over ? 'close' : 'hide'} size={20} color={SOFT} /></Pressable>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 12 }}>
        {GROUPS.map((g) => {
          const open = !p.closed.includes(g.id);
          return (
            <View key={g.id} style={{ marginTop: 4 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={g.label} aria-expanded={open} onPress={() => p.onClosed(open ? [...p.closed, g.id] : p.closed.filter((x) => x !== g.id))} style={({ pressed }) => [{ height: ROW, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8 }, pressed && { opacity: 0.6 }]}>
                <Text numberOfLines={1} style={{ flex: 1, minWidth: 0, fontFamily: TITLE, fontSize: 16, lineHeight: 21, color: WHITE }}>{g.label}</Text>
                <Icon name={open ? 'down' : 'next'} size={16} color={SOFT} width={2.4} />
              </Pressable>
              {open ? <View style={{ marginLeft: 13, borderLeftWidth: 1.5, borderLeftColor: LINE, gap: 1 }}>{g.items.map((s) => row(s))}</View> : null}
            </View>
          );
        })}
      </ScrollView>
      <View style={{ paddingHorizontal: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: LINE }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Alles durchsuchen" onPress={p.onSearch} style={({ pressed }) => [{ height: ROW, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10 }, pressed && { opacity: 0.6 }]}>
          <Icon name="search" size={18} color={SOFT} />
          <Text style={{ flex: 1, color: WHITE, fontSize: 15, lineHeight: 20, fontWeight: '500' }}>Suche</Text>
          {mouse ? <Text style={{ color: SOFT, fontSize: 12, fontWeight: '600' }}>{/Mac/.test(navigator.platform) ? '⌘ K' : 'Strg K'}</Text> : null}
        </Pressable>
        {row(SETTINGS, true)}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, height: 28 }}>
          <Icon name="check" size={13} color={SOFT} width={3} />
          <Text style={{ color: SOFT, fontSize: 12, lineHeight: 16 }}>{p.saved}</Text>
        </View>
      </View>
    </Wine>
  );
}

/** Schmale Leiste mit den wichtigsten Seiten. Ganz oben klappt das ganze Menü auf. */
export function Rail(p: Props & { onMenu: () => void }) {
  const insets = useSafeAreaInsets();
  const item = (key: string, label: string, short: string, icon: IconName, onPress: () => void, on = false, n = 0) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={n ? `${label}, ${n} offen` : label} aria-current={on ? 'page' : undefined} onPress={onPress} style={({ pressed }) => [{ width: 66, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 3 }, on && { backgroundColor: ON }, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} size={21} color={WHITE} width={on ? 2.2 : 1.8} />
      <Text numberOfLines={1} style={{ color: WHITE, fontSize: 11, lineHeight: 14, letterSpacing: -0.2, fontWeight: on ? '700' : '500' }}>{short}</Text>
      {n ? <View style={{ position: 'absolute', top: 2, right: 8 }}><Badge n={n} /></View> : null}
    </Pressable>
  );
  return (
    <Wine style={{ width: RAIL_WIDTH + insets.left, paddingLeft: insets.left, paddingTop: insets.top + 12, paddingBottom: Math.max(insets.bottom, 8) }}>
      <View style={{ alignItems: 'center', paddingBottom: 6 }}>{item('menu', 'Menü ausklappen', 'Menü', 'menu', p.onMenu)}</View>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center', gap: 3, paddingTop: 6, borderTopWidth: 1, borderTopColor: LINE }}>
        {SECTIONS.filter((s) => s.short).map((s) => item(s.id, s.label, s.short!, s.icon as IconName, () => p.onGo(s.id), s.id === p.section, p.badges[s.id] ?? 0))}
      </ScrollView>
      <View style={{ alignItems: 'center', gap: 3, paddingTop: 6, borderTopWidth: 1, borderTopColor: LINE }}>
        {item('settings', SETTINGS.label, 'Mehr', 'gear', () => p.onGo('settings'), p.section === 'settings')}
      </View>
    </Wine>
  );
}

/** Menü, das von links über die Seite kommt. Tippen daneben schließt es. */
export function Drawer({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Schließen" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(6,17,33,0.5)' }]} />
        <View style={{ width: 300, maxWidth: '86%', height: '100%', borderTopRightRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden', boxShadow: '8px 0px 40px rgba(6,17,33,0.4)' }}>{children}</View>
      </View>
    </Modal>
  );
}
