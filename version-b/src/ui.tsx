import React, { useContext, useDeferredValue, useEffect, useRef } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import Svg, { Circle, Path } from 'react-native-svg';
import { euro } from './logic';
import { gradient, useTheme, type as T } from './theme';
import { PAGE, ShortContext, useShell } from './shellContext';
import { sectionById } from './sections';

// Weichzeichner auf dem iPhone und im Browser (Safari kann das), Android ohne.
const BLUR = Platform.OS === 'ios' || Platform.OS === 'web';

/** Glasfläche: weichgezeichneter Hintergrund, helle Kante. Auf Android ohne Weichzeichner, dafür etwas dichter. */
export function Glass({ style, radius = 28, dense, children }: { style?: StyleProp<ViewStyle>; radius?: number; dense?: boolean; children?: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth * 2, borderColor: t.edge, boxShadow: t.glow }, style]}>
      {/* zIndex -1: Browser malen Ebenen mit absoluter Lage sonst über Eingabefelder und Zeichnungen. */}
      {BLUR && !dense ? (
        <BlurView intensity={t.dark ? 40 : 55} tint={t.dark ? 'dark' : 'light'} style={[StyleSheet.absoluteFill, { zIndex: -1, borderRadius: radius }]} />
      ) : null}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { zIndex: -1, borderRadius: radius, backgroundColor: dense ? t.bar : BLUR ? 'transparent' : t.dark ? 'rgba(9,41,82,0.72)' : 'rgba(255,255,255,0.72)' }, !dense && gradient(t.sheen)]}
      />
      {children}
    </View>
  );
}

/** Hintergrund mit weichen Farbflächen hinter dem Glas: Rosé, Pfirsich und Flieder. */
export function Backdrop() {
  const t = useTheme(), short = useContext(ShortContext);
  const [a, b, c, d] = t.blobs;
  const spot = (at: string, size: string, color: string) => `radial-gradient(${size} at ${at}, ${color}${t.dark ? 'B0' : 'CC'}, ${color}00 72%)`;
  if (Platform.OS === 'web') {
    return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.bg }, gradient([...(short ? [`linear-gradient(to top, ${t.bg}, ${t.bg}00 120px)`] : []), spot('4% 2%', '78vmax 52vmax', a), spot('104% 22%', '60vmax 46vmax', b), spot('92% 98%', '70vmax 48vmax', c), spot('0% 86%', '56vmax 40vmax', d)].join(', '))]} />;
  }
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.bg, overflow: 'hidden' }]}>
      <View style={[styles.blob, { width: 360, height: 360, left: -140, top: -80, backgroundColor: a }]} />
      <View style={[styles.blob, { width: 300, height: 300, right: -120, top: 180, backgroundColor: b }]} />
      <View style={[styles.blob, { width: 320, height: 320, right: -90, bottom: -40, backgroundColor: c }]} />
      <View style={[styles.blob, { width: 280, height: 280, left: -110, bottom: 40, backgroundColor: d }]} />
      {BLUR ? <BlurView intensity={80} tint={t.dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} /> : null}
    </View>
  );
}

const pressed = { transform: [{ scale: 0.96 }], opacity: 0.9 };

type BtnProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
  icon?: string;
  /** Deckend, auch wenn inaktiv: für Tasten, unter denen Inhalt durchscrollt. */
  solid?: boolean;
  accessibilityLabel?: string;
};

/** Hauptaktion: kräftiges Blau. */
export function PrimaryButton({ label, onPress, disabled, style, small, icon, solid }: BtnProps) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      aria-disabled={!!disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed: p }) => [
        styles.btn,
        { height: small ? 44 : 56, borderRadius: small ? 22 : 28, paddingHorizontal: small ? 20 : 24 },
        disabled
          ? { backgroundColor: solid ? t.bar : t.track, borderWidth: solid ? 1 : 0, borderColor: t.edge }
          : { backgroundColor: t.btn, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', boxShadow: `inset 0px 1.5px 1px rgba(255,255,255,0.5), 0px 8px 16px ${t.btn}4D` },
        p && !disabled && pressed,
        style,
      ]}
    >
      <Text style={{ color: disabled ? t.faint : t.btnText, fontSize: small ? 15 : 17, fontWeight: '700' }}>
        {icon ? icon + '  ' : ''}
        {label}
      </Text>
    </Pressable>
  );
}

/** Nebenaktion: klares Glas. */
export function GlassButton({ label, onPress, style, small = true, accessibilityLabel, textStyle }: BtnProps & { textStyle?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed: p }) => [p && pressed, style]}>
      <Glass radius={small ? 22 : 27} style={[styles.btn, { height: small ? 44 : 54, minWidth: 44, paddingHorizontal: label.length > 2 ? 16 : 0 }]}>
        <Text style={[{ color: t.ink, fontSize: small ? 15 : 16, fontWeight: small ? '600' : '700' }, textStyle]}>{label}</Text>
      </Glass>
    </Pressable>
  );
}

/** Linienzeichnungen statt Schriftzeichen: sehen auf allen Geräten gleich aus. */
const ICONS = {
  gear: 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z',
  wallet: 'M4 5h14a2 2 0 0 1 2 2v1M4 5a2 2 0 0 0 0 4h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM17 14.5h.01',
  habits: 'M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3',
  goal: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0zM18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  calendar: 'M19 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM16 2v4M8 2v4M3 10h18',
  repeat: 'M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3',
  check: 'M20 6 9 17l-5-5',
  home: 'M3 11l9-8 9 8M5.500 9v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9M10 21v-6h4v6',
  tasks: 'M9 6h12M9 12h12M9 18h12M3.500 6l1 1 2-2.200M3.500 12l1 1 2-2.200M3.500 18l1 1 2-2.200',
  timer: 'M12 5a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 9.500V14l3 1.800M9.500 2h5',
  camera: 'M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM12 10a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z',
  star: 'M12 3l2.700 5.700 6.100.8-4.500 4.300 1.100 6.200L12 17l-5.400 3 1.100-6.200L3.200 9.500l6.100-.8z',
  mic: 'M12 2.500a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0v-6a3 3 0 0 0-3-3zM18.500 11a6.500 6.500 0 0 1-13 0M12 17.500V21.500M8.500 21.500h7',
  back: 'M15 18l-6-6 6-6',
  next: 'M9 18l6-6-6-6',
  close: 'M6 6l12 12M18 6L6 18',
  menu: 'M4 7h16M4 12h16M4 17h11',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20.500 20.500l-4.500-4.500',
  bell: 'M18 9a6 6 0 0 0-12 0c0 6.500-2.500 8-2.500 8h17S18 15.500 18 9M10 20.500a2.200 2.200 0 0 0 4 0',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400',
  moon: 'M20.500 14.500A8.500 8.500 0 1 1 9.500 3.500a7 7 0 0 0 11 11z',
  week: 'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM12 4v16M6 8.500h3M6 12h3M15 8.500h3M15 12h3M15 15.500h3',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  sliders: 'M4 7h9M17 7h3M15 5v4M4 12h3M11 12h9M9 10v4M4 17h9M17 17h3M15 15v4',
  receipt: 'M6 3h12v18l-2-1.500-2 1.500-2-1.500-2 1.500-2-1.500L6 21zM9 8h6M9 12h6',
  bank: 'M3 10l9-6.500 9 6.500zM5.500 10v8M10 10v8M14 10v8M18.500 10v8M3 21h18',
  share: 'M12 3v5c0 4-7 3-7 10M12 8c0 4 7 3 7 10M2.500 15.500l2.500 3 2.500-3M16.500 15.500l2.500 3 2.500-3',
  coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15 9a4 4 0 1 0 0 6M8 11h5M8 13.500h5',
  trend: 'M3 7l6 6 4-4 8 8M21 11v6h-6',
  chart: 'M4 20h16M7 20v-7M12 20V5M17 20v-10',
  image: 'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.500 7.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zM21 15l-5-5L5 20',
  cap: 'M12 4L1.500 9.500 12 15l10.500-5.500zM6 12v5c0 1.500 3 3 6 3s6-1.500 6-3v-5M22.500 9.500V15',
  pen: 'M4 20l1-4L16.500 4.500a2.100 2.100 0 0 1 3 3L8 19zM14.500 6.500l3 3',
  gift: 'M4 11h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM3 7.500h18V11H3zM12 7.500V21M12 7.500c-5 0-5-4.500-2.500-4.500S12 7.500 12 7.500zM12 7.500c5 0 5-4.500 2.500-4.500S12 7.500 12 7.500z',
  book: 'M12 6.500C10 5 7 4.500 3 4.500V18.500c4 0 7 .5 9 2 2-1.500 5-2 9-2V4.500c-4 0-7 .5-9 2zM12 6.500v14',
  cart: 'M2.500 4h2.300l2.600 11.200h10.400l2.200-8H5.700M9 18.500a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400zM16.500 18.500a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400z',
  list: 'M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01',
  plane: 'M21 3L10 14M21 3l-6.500 18-4.500-7L3 9.500z',
  folder: 'M3 6a1 1 0 0 1 1-1h5l2 2.500h9a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
  flame: 'M12 2.500c1 4 6 6 6 11.500a6 6 0 0 1-12 0c0-2.500 1.500-4 2.500-5 .3 1.800 1.200 2.800 2 3 .8-3-.5-6 1.500-9.500z',
  link: 'M10 14a4.500 4.500 0 0 0 6.400 0l3-3A4.500 4.500 0 0 0 13 4.600l-1 1M14 10a4.500 4.500 0 0 0-6.400 0l-3 3A4.500 4.500 0 0 0 11 19.400l1-1',
  hide: 'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM9.500 4v16M16 9.500L13.500 12l2.500 2.500',
  down: 'M6 9l6 6 6-6',
} as const;
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22, color, width = 2 }: { name: IconName; size?: number; color: string; width?: number }) {
  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
        <Path d={ICONS[name]} />
      </Svg>
    </View>
  );
}

/** Runde Glas-Taste mit Symbol, 44 × 44. */
export function IconButton({ onPress, accessibilityLabel, disabled, children }: { onPress: () => void; accessibilityLabel: string; disabled?: boolean; children: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} disabled={disabled} onPress={onPress} style={({ pressed: p }) => [p && pressed, disabled && { opacity: 0.3 }]}>
      <Glass radius={22} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        {children}
      </Glass>
    </Pressable>
  );
}

/** Kleine Aktion: zart blau hinterlegt. */
export function TintButton({ label, onPress, disabled, style, icon }: BtnProps) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      aria-disabled={!!disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed: p }) => [styles.btn, { height: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: t.tint, borderWidth: 1, borderColor: t.tintEdge }, p && pressed, disabled && { opacity: 0.45 }, style]}
    >
      <Text numberOfLines={1} style={{ color: t.accent, fontSize: 15, fontWeight: '600' }}>
        {icon ? icon + ' ' : ''}
        {label}
      </Text>
    </Pressable>
  );
}

/** Löschen: ✕ in runder Fläche, Trefferfläche 44 × 44. */
export function DeleteButton({ onPress, label }: { onPress: () => void; label: string }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.x} hitSlop={4}>
      {({ pressed: p }) => (
        <View style={[styles.xc, { backgroundColor: p ? t.tint : t.track }]}>
          <Text style={{ color: p ? t.red : t.muted, fontSize: 13, fontWeight: '700' }}>✕</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Auswahl-Kapsel. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed: p }) => [
        styles.btn,
        { height: 44, borderRadius: 22, paddingHorizontal: 16, borderWidth: 1 },
        selected ? { backgroundColor: t.sel, borderColor: t.sel } : { backgroundColor: t.field, borderColor: t.edge },
        p && pressed,
      ]}
    >
      <Text style={{ color: selected ? t.selText : t.ink, fontSize: 15, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

/** Kopfzeile: links, Titel mittig, rechts. Seiten aus dem Menü bekommen am iPad und Laptop den großen Kopf mit action als Taste. */
export function TopBar({ left, title, right, action }: { left?: React.ReactNode; title?: string; right?: React.ReactNode; action?: { label: string; onPress: () => void } }) {
  const t = useTheme(), shell = useShell();
  if (shell.page) return <PageHead action={action} />;
  const menu = !right && !!shell.section;
  right ??= menu ? <IconButton accessibilityLabel="Menü" onPress={shell.onMenu}><Icon name="menu" color={t.ink} /></IconButton> : undefined;
  return (
    <View style={styles.top}>
      <View style={styles.side}>{left}</View>
      {title ? (
        <Text numberOfLines={2} style={[T.h2, { color: t.ink, flex: 1, minWidth: 0, textAlign: 'center' }]}>
          {title}
        </Text>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      <View style={[styles.side, { alignItems: 'flex-end' }, !right && { minWidth: 40 }, menu && shell.room < 360 && { minWidth: 44 }]}>{right}</View>
    </View>
  );
}

/** Kopf einer Seite aus dem Menü. Am iPad und Laptop groß mit Suche, Glocke und Hell/Dunkel, am Handy eine Zeile. */
export function PageHead({ title, action }: { /** Statt des Namens aus dem Menü. */ title?: string; /** Statt „Neu“. */ action?: { label: string; onPress: () => void } }) {
  const { t, ink, muted } = useStyles(), shell = useShell();
  if (!shell.section) return null;
  const s = sectionById(shell.section);
  const tool = (label: string, icon: IconName, onPress: () => void, badge = 0) => (
    <View>
      <IconButton accessibilityLabel={badge ? `${label}, ${badge} neu` : label} onPress={onPress}><Icon name={icon} color={t.ink} size={21} /></IconButton>
      {badge ? <View pointerEvents="none" style={[styles.badge, { left: undefined, marginLeft: 0, right: -3, top: -3, backgroundColor: t.btn }]}><Text style={{ color: t.btnText, fontSize: 11, lineHeight: 14, fontWeight: '800' }}>{badge > 99 ? '99+' : badge}</Text></View> : null}
    </View>
  );
  if (!shell.page) {
    return (
      <View style={styles.top}>
        {tool('Menü', 'menu', shell.onMenu)}
        <Text accessibilityRole="header" numberOfLines={1} style={[T.h2, ink, { flex: 1, textAlign: 'center' }]}>{title ?? s.title}</Text>
        {tool('Suche', 'search', shell.onSearch)}
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8, minHeight: 64 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text accessibilityRole="header" numberOfLines={1} style={[T.h1, ink, { fontSize: 32, lineHeight: 39 }]}>{title ?? s.title}</Text>
        <Text numberOfLines={1} style={[T.body, muted]}>{s.sub}</Text>
      </View>
      <PrimaryButton small icon="+" label={action?.label ?? 'Neu'} onPress={action?.onPress ?? shell.onNew} />
      {shell.form === 'rail' || ['home', 'today', 'week', 'month', 'year'].includes(shell.section) ? null : <GlassButton label="Heute" onPress={shell.onToday} />}
      {tool('Suche', 'search', shell.onSearch)}
      {tool('Erinnerungen', 'bell', shell.onBell, shell.bell)}
      {tool(t.dark ? 'Hell anzeigen' : 'Dunkel anzeigen', t.dark ? 'sun' : 'moon', shell.onLook)}
    </View>
  );
}

/** Lange Listen: Die ersten Zeilen stehen sofort da, der Rest kommt gleich danach, ohne dass das Tippen hakt. */
export const useRoom = (first: number) => useDeferredValue(Infinity, first);

/** Karten nebeneinander, soweit Platz ist. Jede Karte rückt in die nächste Spalte, so bleiben keine Löcher. */
export function Grid({ min = 300, max = 3, gap = 14, width, children }: { min?: number; max?: number; gap?: number; /** Verfügbare Breite, sonst die der Seite. */ width?: number; children: React.ReactNode }) {
  const { inner } = useShell(), list = React.Children.toArray(children);
  const n = Math.max(1, Math.min(max, Math.floor(((width ?? inner) + gap) / (min + gap))));
  if (n === 1) return <>{list}</>;
  return (
    <View style={{ flexDirection: 'row', gap }}>
      {Array.from({ length: n }, (_, c) => <View key={c} style={{ flex: 1, minWidth: 0 }}>{list.filter((_, i) => i % n === c)}</View>)}
    </View>
  );
}
/** Zwei feste Spalten ab der Breite from, darunter untereinander. */
export function Split({ from = 640, ratio = 1, left, right, gap = 16, width }: { from?: number; /** Breite links im Verhältnis zu rechts. */ ratio?: number; left: React.ReactNode; right: React.ReactNode; gap?: number; width?: number }) {
  const { inner } = useShell();
  if ((width ?? inner) < from) return <>{left}{right}</>;
  return <View style={{ flexDirection: 'row', gap }}><View style={{ flex: ratio, minWidth: 0 }}>{left}</View><View style={{ flex: 1, minWidth: 0 }}>{right}</View></View>;
}

export function Bar({ pct, over }: { pct: number; over?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ marginTop: 6, height: 8, borderRadius: 4, backgroundColor: t.track, overflow: 'hidden' }}>
      <View style={{ height: '100%', width: `${Math.max(0, Math.min(100, pct))}%`, borderRadius: 4, backgroundColor: over ? t.red : t.accent }} />
    </View>
  );
}

export const useStyles = () => {
  const t = useTheme();
  return { t, ink: { color: t.ink }, muted: { color: t.muted }, red: { color: t.red } };
};

/** Höhe der Leiste unten samt Abstand. Bildschirme mit Leiste lassen so viel Platz frei. */
export const TAB_SPACE = 100;

export function Screen({ children, bottomSpace = 24, maxWidth = 560, full }: { children: React.ReactNode; bottomSpace?: number; maxWidth?: number; /** Unterseite, die am iPad und Laptop die ganze Breite nutzt. */ full?: boolean }) {
  const insets = useSafeAreaInsets(), { page: isPage, wide } = useShell(), page = isPage || (wide && !!full);
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingTop: insets.top + (wide ? 18 : 8), paddingBottom: insets.bottom + (page ? 32 : bottomSpace), paddingHorizontal: page ? 28 : 14, maxWidth: page ? PAGE + 56 : maxWidth, width: '100%', alignSelf: 'center' }}
    >
      {children}
    </ScrollView>
  );
}

/** Hauptaktion, die unten stehen bleibt, während der Rest scrollt. */
export function BottomAction({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets(), { page } = useShell();
  if (page) return null; // steht dort oben im Kopf
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 14, right: 14, bottom: Math.max(insets.bottom, 14), alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 532 }}>{children}</View>
    </View>
  );
}

export function Notice({ text, onClose }: { text: string; onClose: () => void }) {
  const { t } = useStyles();
  return (
    <View accessibilityRole="alert" style={[styles.notice, { backgroundColor: t.tint, borderColor: t.red }]}>
      <Text style={[T.small, { color: t.red, fontWeight: '600', flex: 1 }]}>{text}</Text>
      <DeleteButton label="Hinweis schließen" onPress={onClose} />
    </View>
  );
}

/** Große Überschrift mit einem Satz darunter. */
export function Headline({ head, sub, over }: { head: string; sub?: string; over?: boolean }) {
  const { ink, muted, red } = useStyles();
  return (
    <View style={{ paddingHorizontal: 6, paddingTop: 18 }}>
      <Text accessibilityRole="header" style={[T.h1, over ? red : ink]}>{head}</Text>
      {sub ? <Text style={[T.body, muted, { marginTop: 8 }]}>{sub}</Text> : null}
    </View>
  );
}

/** Zeitraum mit Pfeilen links und rechts, meist ein Monat. Mit onLabel lässt sich auch die Mitte antippen. */
export function MonthNav({ label, onPrev, onNext, canNext = true, unit = ['Vorheriger Monat', 'Nächster Monat'], onLabel, minLabel }: {
  label: string; onPrev: () => void; onNext: () => void; canNext?: boolean; unit?: [string, string]; onLabel?: () => void;
  /** Feste Breite der Mitte, damit die Pfeile beim Blättern nicht wandern. */
  minLabel?: number;
}) {
  const { t, ink } = useStyles();
  const text = <Text numberOfLines={1} style={[ink, T.num, { fontSize: 15, lineHeight: 20, fontWeight: '700', textAlign: 'center', minWidth: minLabel }]}>{label}</Text>;
  return (
    <Glass radius={22} style={{ height: 44, flexDirection: 'row', alignItems: 'center' }}>
      <Pressable accessibilityRole="button" accessibilityLabel={unit[0]} onPress={onPrev} style={styles.x}>
        <Icon name="back" size={20} color={t.ink} width={2.5} />
      </Pressable>
      {onLabel ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}, anderen Monat wählen`} onPress={onLabel} style={({ pressed: p }) => [{ height: 44, justifyContent: 'center' }, p && { opacity: 0.6 }]}>{text}</Pressable>
      ) : text}
      <Pressable accessibilityRole="button" accessibilityLabel={unit[1]} disabled={!canNext} onPress={onNext} style={[styles.x, !canNext && { opacity: 0.3 }]}>
        <Icon name="next" size={20} color={t.ink} width={2.5} />
      </Pressable>
    </Glass>
  );
}

/** Umschalter zwischen gleichwertigen Ansichten. */
export function Segments<V extends string>({ label, items, value, onChange }: { label: string; items: { id: V; label: string }[]; value: V; onChange: (v: V) => void }) {
  const { t } = useStyles();
  return (
    <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', height: 48, borderRadius: 24, padding: 2, backgroundColor: t.track }}>
      {items.map((i) => {
        const on = i.id === value;
        return (
          <Pressable key={i.id} role="radio" aria-checked={on} accessibilityLabel={i.label} onPress={() => onChange(i.id)} style={[{ flex: 1, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }, on && { backgroundColor: t.sel }]}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: on ? t.selText : t.muted }}>{i.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Zeile zum Ein- und Ausschalten. */
export function Switch({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (on: boolean) => void }) {
  const { t, ink, muted } = useStyles();
  return (
    <Pressable role="switch" aria-checked={on} accessibilityLabel={label} onPress={() => onChange(!on)} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.body, ink, { fontWeight: '600' }]}>{label}</Text>
        {hint ? <Text style={[T.small, muted]}>{hint}</Text> : null}
      </View>
      <View style={{ width: 50, height: 30, borderRadius: 15, padding: 3, backgroundColor: on ? t.btn : t.faint, alignItems: on ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF' }} />
      </View>
    </Pressable>
  );
}

/** Auswahl, die von unten über den Bildschirm kommt. Tippen daneben schließt sie. */
/** Offene Blätter, das oberste zuletzt. */
const sheets: { close: () => void }[] = [];
export function Sheet({ title, text, onClose, children }: { title: string; text?: string; onClose: () => void; children: React.ReactNode }) {
  const { t, ink, muted } = useStyles();
  const insets = useSafeAreaInsets(), { wide } = useShell();
  // Escape schließt auch dann, wenn der Cursor in einem Feld steht. Felder geben Tasten sonst nicht weiter.
  const me = useRef({ close: onClose });
  me.current.close = onClose;
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const own = me.current, on = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.isComposing && sheets[sheets.length - 1] === own) { e.preventDefault(); e.stopPropagation(); own.close(); } };
    sheets.push(own);
    window.addEventListener('keydown', on, true);
    return () => { sheets.splice(sheets.indexOf(own), 1); window.removeEventListener('keydown', on, true); };
  }, []);
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: wide ? 'center' : 'flex-end', alignItems: 'center', padding: 10, paddingTop: Math.max(insets.top, 10), paddingBottom: Math.max(insets.bottom, 10) }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Schließen" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(6,17,33,0.5)' }]} />
        <View style={{ width: '100%', maxWidth: 540, maxHeight: '100%', borderRadius: 32, overflow: 'hidden', backgroundColor: t.bg, borderWidth: 1, borderColor: t.edge }}>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 18, gap: 10 }} keyboardShouldPersistTaps="handled">
            <Text accessibilityRole="header" style={[T.h2, ink, { fontSize: 19, marginHorizontal: 4 }]}>{title}</Text>
            {text ? <Text style={[T.body, muted, { marginHorizontal: 4 }]}>{text}</Text> : null}
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** Wischen nach links oder rechts zum Blättern. Senkrechtes Scrollen bleibt unberührt. */
export function useSwipe(onLeft: () => void, onRight: () => void) {
  const from = useRef<{ x: number; y: number } | null>(null);
  const at = (e: any) => { const p = e.nativeEvent.changedTouches?.[0] ?? e.nativeEvent; return { x: p.pageX as number, y: p.pageY as number }; };
  return {
    onTouchStart: (e: any) => { from.current = (e.nativeEvent.touches?.length ?? 1) > 1 ? null : at(e); },
    onTouchCancel: () => { from.current = null; },
    onTouchEnd: (e: any) => {
      if (!from.current) return;
      const p = at(e), dx = p.x - from.current.x, dy = p.y - from.current.y;
      from.current = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) (dx < 0 ? onLeft : onRight)();
    },
  };
}

/** Emoji auf getönter Fläche. */
export function Emoji({ icon, size = 44 }: { icon: string; size?: number }) {
  const { t } = useStyles();
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: t.tint, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.5, lineHeight: size * 0.66 }}>{icon}</Text>
    </View>
  );
}

/** Auswahl eines Emojis. */
export function EmojiPicker({ icons, value, onChange }: { icons: string[]; value: string; onChange: (icon: string) => void }) {
  const { t } = useStyles();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {icons.map((i) => (
        <Pressable
          key={i}
          role="radio"
          aria-checked={i === value}
          accessibilityLabel={`Symbol ${i}`}
          onPress={() => onChange(i)}
          style={({ pressed: p }) => [styles.x, { borderRadius: 14, borderWidth: 2, borderColor: i === value ? t.accent : 'transparent', backgroundColor: i === value ? t.tint : t.field }, p && pressed]}
        >
          <Text style={{ fontSize: 22, lineHeight: 29 }}>{i}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Großer Betrag über dem Ziffernblock. */
export function Amount({ cents }: { cents: number }) {
  const { t } = useStyles(), { inner } = useShell();
  const text = euro(cents);
  // adjustsFontSizeToFit gibt es im Browser nicht, deshalb nach Länge verkleinern.
  const size = Math.min(text.length > 13 ? 38 : text.length > 10 ? 48 : 60, Math.floor((inner - 16) / (text.length * 0.53)));
  return (
    <View style={{ height: 76, justifyContent: 'center', marginTop: 8, paddingHorizontal: 6 }}>
      <Text accessibilityLiveRegion="polite" numberOfLines={1} style={[T.num, { fontSize: size, fontWeight: '800', letterSpacing: -1.5, color: cents ? t.accent : t.faint }]}>
        {text}
      </Text>
    </View>
  );
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'];
/** Ziffernblock. onKey bekommt die Ziffern oder „⌫“. */
export function Keypad({ onKey }: { onKey: (key: string) => void }) {
  const { ink } = useStyles();
  return (
    <View style={{ gap: 8 }}>
      {[0, 3, 6, 9].map((start) => (
        <View key={start} style={{ flexDirection: 'row', gap: 8 }}>
          {KEYS.slice(start, start + 3).map((key) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={key === '⌫' ? 'Letzte Ziffer löschen' : key}
              onPress={() => onKey(key)}
              style={({ pressed: p }) => [{ flex: 1 }, p && { transform: [{ scale: 0.95 }] }]}
            >
              <Glass radius={25} style={{ height: 50, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={[ink, { fontSize: 22, fontWeight: '600' }]}>{key}</Text>
              </Glass>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

export type Tab = 'home' | 'calendar' | 'tasks' | 'overview';
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'home', label: 'Start', icon: 'home' },
  { id: 'calendar', label: 'Kalender', icon: 'calendar' },
  { id: 'tasks', label: 'To-Dos', icon: 'tasks' },
  { id: 'overview', label: 'Finanzen', icon: 'wallet' },
];
const NEW: Record<Tab, string> = { home: 'Neu eintragen', calendar: 'Termin anlegen', tasks: 'To-Do anlegen', overview: 'Ausgabe erfassen' };

/** Leiste unten aus nachtblauem Glas. In der Mitte das Plus, passend zum Bereich. */
export function TabBar({ tab, openTasks, onTab, onNew }: { tab: Tab; openTasks: number; onTab: (t: Tab) => void; onNew: () => void }) {
  const { t } = useStyles();
  const insets = useSafeAreaInsets();
  const item = (x: (typeof TABS)[number]) => {
    const on = x.id === tab;
    const badge = x.id === 'tasks' && openTasks > 0 ? openTasks : 0;
    return (
      <Pressable
        key={x.id}
        role="tab"
        aria-selected={on}
        accessibilityLabel={badge ? `${x.label}, heute noch ${badge} offen` : x.label}
        onPress={() => onTab(x.id)}
        style={({ pressed: p }) => [styles.tab, on && { backgroundColor: 'rgba(255,255,255,0.18)' }, p && pressed]}
      >
        <Icon name={x.icon} size={23} color="#FFFFFF" width={on ? 2.3 : 1.8} />
        <Text numberOfLines={1} style={{ fontSize: 11, lineHeight: 14, letterSpacing: -0.1, fontWeight: on ? '700' : '500', color: '#FFFFFF' }}>{x.label}</Text>
        {badge ? (
          <View style={[styles.badge, { backgroundColor: '#FFFFFF' }]}>
            <Text style={{ color: '#114C9F', fontSize: 11, lineHeight: 14, fontWeight: '800' }}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        ) : null}
      </Pressable>
    );
  };
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 10, right: 10, bottom: Math.max(insets.bottom - 13, 10), alignItems: 'center' }}>
      <View style={[styles.bar, { backgroundColor: BLUR ? 'transparent' : t.dark ? '#0A2F65' : '#113979' }]}>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 34 }, gradient(t.wineGlass)]} />
        <View role="tablist" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 }}>
          {/* Beide Hälften gleich breit, damit das Plus genau in der Mitte sitzt. */}
          <View style={styles.half}>{TABS.slice(0, 2).map(item)}</View>
          <Pressable accessibilityRole="button" accessibilityLabel={NEW[tab]} onPress={onNew} style={({ pressed: p }) => [styles.add, p && pressed]}>
            <Icon name="plus" size={26} color="#114C9F" width={2.6} />
          </Pressable>
          <View style={styles.half}>{TABS.slice(2).map(item)}</View>
        </View>
      </View>
    </View>
  );
}

/* ---------- Bausteine für Formulare und Listen ---------- */
/** Eingabefeld mit Beschriftung. */
export function Field({ label, value, onChange, placeholder, multiline, money, maxLength = 200, first, hint, bad, onSubmit, name }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean; money?: boolean; maxLength?: number;
  /** Erstes Feld einer Karte: ohne Abstand nach oben. */ first?: boolean; hint?: string; bad?: boolean; onSubmit?: () => void; name?: string;
}) {
  const { t, muted, red } = useStyles();
  return (
    <View style={{ marginTop: first ? 0 : 14 }}>
      {label ? <Text style={[styles.label, muted]}>{label}</Text> : null}
      <TextInput
        value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={t.faint} accessibilityLabel={name ?? label} maxLength={maxLength} multiline={multiline}
        keyboardType={money ? 'decimal-pad' : 'default'} returnKeyType="done" onSubmitEditing={onSubmit} blurOnSubmit={!onSubmit}
        style={[styles.field, money && T.num, { backgroundColor: t.field, borderColor: bad ? t.red : t.edge, color: t.ink }, multiline && { height: 104, borderRadius: 20, paddingTop: 11, paddingBottom: 11, textAlignVertical: 'top' }]}
      />
      {hint ? <Text accessibilityLiveRegion="polite" style={[T.small, bad ? [red, { fontWeight: '600' }] : muted, { marginHorizontal: 4, marginTop: 6 }]}>{hint}</Text> : null}
    </View>
  );
}

/** Beschriftete Auswahl aus Kapseln. */
export function Choice<V extends string | number | null>({ label, items, value, onChange, first }: { label: string; items: { id: V; label: string }[]; value: V; onChange: (v: V) => void; first?: boolean }) {
  const { muted } = useStyles();
  return (
    <View style={{ marginTop: first ? 0 : 14 }}>
      <Text style={[styles.label, muted]}>{label}</Text>
      <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {items.map((i) => <Chip key={String(i.id)} label={i.label} selected={i.id === value} onPress={() => onChange(i.id)} />)}
      </View>
    </View>
  );
}

/** Runder Haken in einer 44 Punkte großen Trefferfläche. */
export function Check({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  const { t } = useStyles();
  return (
    <Pressable role="checkbox" aria-checked={on} accessibilityLabel={label} onPress={onPress} style={({ pressed: p }) => [styles.x, p && pressed]}>
      <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center', borderColor: on ? t.btn : t.accent, backgroundColor: on ? t.btn : t.field }}>
        {on ? <Icon name="check" size={16} color={t.btnText} width={3} /> : null}
      </View>
    </Pressable>
  );
}

/** Zeile mit Haken links, Text zum Antippen und einer Angabe rechts. */
export function CheckRow({ on, label, sub, right, rightRed, star, line, onCheck, onPress }: {
  on: boolean; label: string; sub?: string; right?: string; rightRed?: boolean; /** Wichtig */ star?: boolean; line?: boolean; onCheck: () => void; onPress?: () => void;
}) {
  const { t, ink, muted, red } = useStyles();
  const body = (
    <>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.body, ink, { fontWeight: '600' }, on && { textDecorationLine: 'line-through', opacity: 0.65 }]}>{label}</Text>
        {sub ? <Text style={[T.small, muted]}>{sub}</Text> : null}
      </View>
      {star ? <Icon name="star" size={18} color={t.accent} /> : null}
      {right ? <Text style={[T.body, T.num, rightRed ? red : ink, { fontWeight: '700' }]}>{right}</Text> : null}
    </>
  );
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', minHeight: 50 }, line && { borderTopWidth: 1, borderTopColor: t.track }]}>
      <Check on={on} label={label} onPress={onCheck} />
      <Pressable accessibilityRole="button" accessibilityLabel={[onPress ? `${label} öffnen` : label, star ? 'wichtig' : '', sub, right].filter(Boolean).join(', ')} onPress={onPress ?? onCheck} style={({ pressed: p }) => [{ flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, paddingLeft: 4 }, p && { opacity: 0.6 }]}>
        {body}
      </Pressable>
    </View>
  );
}

/** Ring, der sich leert oder füllt. In der Mitte steht der Inhalt. */
export function Ring({ size, part, children, width = 12 }: { size: number; part: number; children?: React.ReactNode; width?: number }) {
  const { t } = useStyles();
  const r = (size - width) / 2, len = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={t.track} strokeWidth={width} />
          <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={t.btn} strokeWidth={width} strokeLinecap="round" strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - Math.max(0, Math.min(1, part)))} transform={`rotate(-90 ${size / 2} ${size / 2})`} opacity={part > 0 ? 1 : 0} />
        </Svg>
      </View>
      {children}
    </View>
  );
}

/** Karte mit Überschrift. */
/** Ein Schritt einer Anleitung, mit Nummer davor. */
export function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  const { t, ink } = useStyles();
  return (
    <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
      <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: t.btn }}><Text style={[T.num, { color: t.btnText, fontSize: 14, fontWeight: '800' }]}>{n}</Text></View>
      <View style={{ flex: 1, minWidth: 0 }}><Text style={[T.body, ink, { fontWeight: '700', lineHeight: 26 }]}>{title}</Text>{children}</View>
    </View>
  );
}

export function Card({ title, right, children, style }: { title?: string; right?: React.ReactNode; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { ink } = useStyles();
  return (
    <Glass style={[{ marginTop: 12, paddingHorizontal: 16, paddingVertical: 14 }, style]}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: right ? 44 : undefined }}>
          <Text accessibilityRole="header" style={[T.h2, ink, { flexShrink: 1 }]}>{title}</Text>
          {right}
        </View>
      ) : null}
      {children}
    </Glass>
  );
}

/** Unscheinbare Löschen-Taste am Ende eines Formulars. */
export function DangerButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { t } = useStyles();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed: p }) => [{ height: 48, marginTop: 14, alignItems: 'center', justifyContent: 'center' }, p && { opacity: 0.6 }]}>
      <Text style={{ color: t.red, fontSize: 15, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  blob: { position: 'absolute', borderRadius: 999, opacity: BLUR ? 0.65 : 0.28 },
  btn: { alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  x: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  xc: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  side: { minWidth: 84 },
  notice: { marginTop: 12, paddingLeft: 16, paddingRight: 4, borderRadius: 22, borderWidth: 1, flexDirection: 'row', alignItems: 'center' },
  bar: { width: '100%', maxWidth: 540, height: 68, borderRadius: 34, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', boxShadow: 'inset 0px 1.5px 1px rgba(255,255,255,0.5), inset 0px -1px 1px rgba(255,255,255,0.18), 0px 14px 34px rgba(9,28,63,0.3)' },
  label: { fontSize: 14, fontWeight: '600', marginHorizontal: 4, marginBottom: 6 },
  field: { height: 46, borderRadius: 23, borderWidth: 1, paddingHorizontal: 14, fontSize: 16 },
  tab: { flex: 1, borderRadius: 27, minWidth: 0, height: 54, alignItems: 'center', justifyContent: 'center', gap: 3 },
  half: { flex: 1, minWidth: 0, flexDirection: 'row' },
  add: { width: 52, height: 52, borderRadius: 26, marginHorizontal: 4, backgroundColor: '#FFFFFF', boxShadow: '0px 4px 12px rgba(4,19,45,0.35)', alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 3, left: '50%', marginLeft: 7, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
});
