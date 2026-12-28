import React, { useRef } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import Svg, { Path } from 'react-native-svg';
import { euro } from './logic';
import { useTheme, type as T } from './theme';

// Weichzeichner auf dem iPhone und im Browser (Safari kann das), Android ohne.
const BLUR = Platform.OS === 'ios' || Platform.OS === 'web';

/** Glasfläche: weichgezeichneter Hintergrund, helle Kante. Auf Android ohne Weichzeichner, dafür etwas dichter. */
export function Glass({ style, radius = 28, dense, children }: { style?: StyleProp<ViewStyle>; radius?: number; dense?: boolean; children?: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth * 2, borderColor: t.edge }, style]}>
      {/* zIndex -1: Browser malen Ebenen mit absoluter Lage sonst über Eingabefelder und Zeichnungen. */}
      {BLUR && !dense ? (
        <BlurView intensity={t.dark ? 40 : 55} tint={t.dark ? 'dark' : 'light'} style={[StyleSheet.absoluteFill, { zIndex: -1, borderRadius: radius }]} />
      ) : null}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { zIndex: -1, borderRadius: radius, backgroundColor: dense ? t.bar : BLUR ? t.glass : t.dark ? 'rgba(72,18,50,0.72)' : 'rgba(255,255,255,0.72)' }]}
      />
      {children}
    </View>
  );
}

/** Hintergrund mit weichen Farbflächen hinter dem Glas. */
export function Backdrop() {
  const t = useTheme();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.bg, overflow: 'hidden' }]}>
      <View style={[styles.blob, { width: 360, height: 360, left: -140, top: -80, backgroundColor: t.blobs[0] }]} />
      <View style={[styles.blob, { width: 300, height: 300, right: -120, top: 260, backgroundColor: t.blobs[1] }]} />
      <View style={[styles.blob, { width: 340, height: 340, left: -60, bottom: -40, backgroundColor: t.blobs[2] }]} />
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

/** Hauptaktion: blau getönt. */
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
          : { backgroundColor: t.btn, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', shadowColor: t.btn, shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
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
  back: 'M15 18l-6-6 6-6',
  next: 'M9 18l6-6-6-6',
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
export function TintButton({ label, onPress, style, icon }: BtnProps) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed: p }) => [styles.btn, { height: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: t.tint, borderWidth: 1, borderColor: t.tintEdge }, p && pressed, style]}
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

/** Auswahl-Kapsel für Umschläge. */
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

/** Kopfzeile: links, Titel mittig, rechts. */
export function TopBar({ left, title, right }: { left?: React.ReactNode; title?: string; right?: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={styles.top}>
      <View style={styles.side}>{left}</View>
      {title ? (
        <Text numberOfLines={2} style={[T.h2, { color: t.ink, flex: 1, textAlign: 'center' }]}>
          {title}
        </Text>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      <View style={[styles.side, { alignItems: 'flex-end' }, !right && { minWidth: 40 }]}>{right}</View>
    </View>
  );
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

export function Screen({ children, bottomSpace = 24 }: { children: React.ReactNode; bottomSpace?: number }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + bottomSpace, paddingHorizontal: 14, maxWidth: 560, width: '100%', alignSelf: 'center' }}
    >
      {children}
    </ScrollView>
  );
}

/** Hauptaktion, die unten stehen bleibt, während der Rest scrollt. */
export function BottomAction({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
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
  const text = <Text numberOfLines={1} style={[T.h2, ink, { fontSize: 15, textAlign: 'center', minWidth: minLabel }]}>{label}</Text>;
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
export function Sheet({ title, text, onClose, children }: { title: string; text?: string; onClose: () => void; children: React.ReactNode }) {
  const { t, ink, muted } = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center', padding: 10, paddingBottom: Math.max(insets.bottom, 10) }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Schließen" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(29,9,21,0.5)' }]} />
        <View style={{ width: '100%', maxWidth: 540, borderRadius: 32, padding: 18, gap: 10, backgroundColor: t.bg, borderWidth: 1, borderColor: t.edge }}>
          <Text accessibilityRole="header" style={[T.h2, ink, { fontSize: 19, marginHorizontal: 4 }]}>{title}</Text>
          {text ? <Text style={[T.body, muted, { marginHorizontal: 4 }]}>{text}</Text> : null}
          {children}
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
  const { t } = useStyles();
  const text = euro(cents);
  // adjustsFontSizeToFit gibt es im Browser nicht, deshalb nach Länge verkleinern.
  const size = text.length > 13 ? 38 : text.length > 10 ? 48 : 60;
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

export type Tab = 'overview' | 'calendar' | 'habits' | 'goals';
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'overview', label: 'Budget', icon: 'wallet' },
  { id: 'habits', label: 'Gewohnheiten', icon: 'habits' },
  { id: 'calendar', label: 'Kalender', icon: 'calendar' },
  { id: 'goals', label: 'Sparziele', icon: 'goal' },
];

/** Leiste unten: vier Bereiche, in der Mitte das Plus: im Kalender für einen Termin, sonst für eine Ausgabe. */
export function TabBar({ tab, openHabits, onTab, onNew }: { tab: Tab; openHabits: number; onTab: (t: Tab) => void; onNew: () => void }) {
  const { t } = useStyles();
  const insets = useSafeAreaInsets();
  const item = (x: (typeof TABS)[number]) => {
    const on = x.id === tab;
    const badge = x.id === 'habits' && openHabits > 0 ? openHabits : 0;
    return (
      <Pressable
        key={x.id}
        role="tab"
        aria-selected={on}
        accessibilityLabel={badge ? `${x.label}, heute noch ${badge} offen` : x.label}
        onPress={() => onTab(x.id)}
        style={({ pressed: p }) => [styles.tab, p && pressed]}
      >
        <Icon name={x.icon} size={23} color={on ? t.accent : t.muted} width={on ? 2.5 : 2} />
        <Text numberOfLines={1} style={{ fontSize: 10, lineHeight: 13, letterSpacing: -0.1, fontWeight: on ? '700' : '600', color: on ? t.accent : t.muted }}>{x.label}</Text>
        {badge ? (
          <View style={[styles.badge, { backgroundColor: t.btn }]}>
            <Text style={{ color: t.btnText, fontSize: 10, lineHeight: 13, fontWeight: '700' }}>{badge}</Text>
          </View>
        ) : null}
      </Pressable>
    );
  };
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 10, right: 10, bottom: Math.max(insets.bottom - 8, 10), alignItems: 'center' }}>
      <Glass dense radius={34} style={{ width: '100%', maxWidth: 540, height: 68 }}>
        <View role="tablist" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 }}>
          {/* Beide Hälften gleich breit, damit das Plus genau in der Mitte sitzt. */}
          <View style={styles.half}>{TABS.slice(0, 2).map(item)}</View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tab === 'calendar' ? 'Termin anlegen' : 'Ausgabe erfassen'}
            onPress={onNew}
            style={({ pressed: p }) => [styles.add, { backgroundColor: t.btn }, p && pressed]}
          >
            <Icon name="plus" size={26} color={t.btnText} width={2.6} />
          </Pressable>
          <View style={styles.half}>{TABS.slice(2).map(item)}</View>
        </View>
      </Glass>
    </View>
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
  tab: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 0, height: 56, alignItems: 'center', justifyContent: 'center', gap: 3 },
  half: { flex: 1, minWidth: 0, flexDirection: 'row' },
  add: { width: 52, height: 52, borderRadius: 26, marginHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 3, left: '50%', marginLeft: 6, minWidth: 17, height: 17, paddingHorizontal: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
});
