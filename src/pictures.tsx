// Mitgelieferte Fotos und Bausteine zum Dekorieren.
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { until } from './days';
import { coverFor, type Plan } from './plans';
import { SCRIPT, gradient, type as T } from './theme';
import { useStyles } from './ui';

export const COVER_IMG: Record<string, ImageSourcePropType> = {
  palme: require('../assets/bilder/palme.webp'), meer: require('../assets/bilder/meer.webp'), kueste: require('../assets/bilder/kueste.webp'), japan: require('../assets/bilder/japan.webp'),
  altstadt: require('../assets/bilder/altstadt.webp'), berge: require('../assets/bilder/berge.webp'), stadt: require('../assets/bilder/stadt.webp'), wolken: require('../assets/bilder/wolken.webp'),
};
export const PICS = {
  blumen: require('../assets/bilder/blumen.webp') as ImageSourcePropType, ballon: require('../assets/bilder/ballon.webp') as ImageSourcePropType,
  buecher: require('../assets/bilder/buecher.webp') as ImageSourcePropType, geschenk: require('../assets/bilder/geschenk.webp') as ImageSourcePropType,
};
/** Eigenes Foto, sonst bei Reisen ein passendes mitgeliefertes. */
export const planImage = (p: Plan, photos: Record<string, string>): ImageSourcePropType | null => (p.img && photos[p.img] ? { uri: photos[p.img] } : p.kind === 'reise' ? COVER_IMG[coverFor(p)] : null);

const SHADE = 'linear-gradient(180deg, rgba(40,6,24,0.05) 0%, rgba(40,6,24,0.18) 45%, rgba(40,6,24,0.74) 100%)';
const SHADE_TOP = 'linear-gradient(180deg, rgba(40,6,24,0.5) 0%, rgba(40,6,24,0.14) 34%, rgba(40,6,24,0.2) 50%, rgba(40,6,24,0.74) 100%)';
/** Foto mit abgerundeten Ecken. Der Inhalt steht unten in Weiß auf einem dunklen Verlauf. */
export function Picture({ source, height, style, children, top, shade = true }: { source: ImageSourcePropType; height?: number; style?: StyleProp<ViewStyle>; children?: React.ReactNode; /** Oben links. */ top?: React.ReactNode; shade?: boolean }) {
  const { t } = useStyles();
  return (
    <View style={[{ borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: t.edge, boxShadow: t.glow, minHeight: height, backgroundColor: t.wine, justifyContent: 'flex-end' }, style]}>
      <View style={StyleSheet.absoluteFill}><Image source={source} resizeMode="cover" accessibilityIgnoresInvertColors aria-hidden style={{ width: '100%', height: '100%' }} /></View>
      {children && shade ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, gradient(top ? SHADE_TOP : SHADE)]} /> : null}
      {top ? <View style={{ position: 'absolute', top: 14, left: 16, right: 16 }}>{top}</View> : null}
      {children ? <View style={{ padding: 18 }}>{children}</View> : null}
    </View>
  );
}
export const WHITE = { color: '#FFFFFF', textShadow: '0px 1px 8px rgba(40,6,24,0.55)' } as object;

/** Ein Spruch für jeden Tag. */
const QUOTES = [
  'Kleine Schritte zählen auch.', 'Mach es für dich.', 'Heute ist ein guter Tag, um anzufangen.', 'Du bist weiter, als du denkst.', 'Erst du, dann die Liste.', 'Schönes braucht auch einen Termin.',
  'Eins nach dem anderen.', 'Träum groß, plan klein.', 'Dein Tempo ist richtig.', 'Weniger müssen, mehr mögen.', 'Fang da an, wo du gerade stehst.', 'Ordnung im Plan, Ruhe im Kopf.',
];
export const quoteFor = (day: number) => QUOTES[((day % QUOTES.length) + QUOTES.length) % QUOTES.length];
export function QuoteCard({ day, height, style }: { day: number; height?: number; style?: StyleProp<ViewStyle> }) {
  return <Picture source={PICS.blumen} height={height} style={style}><Text style={[WHITE, { fontFamily: SCRIPT, fontSize: 34, lineHeight: 44 }]}>{quoteFor(day)}</Text></Picture>;
}

/** Laufender Countdown in vier Kreisen. */
export function Countdown({ day, size = 66 }: { day: string; size?: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const u = until(day, now);
  if (!u) return null;
  return (
    <View accessible accessibilityLabel={`Noch ${u.d} Tage, ${u.h} Stunden`} style={{ flexDirection: 'row', gap: 10 }}>
      {([[u.d, u.d === 1 ? 'Tag' : 'Tage'], [u.h, 'Std.'], [u.m, 'Min.'], [u.s, 'Sek.']] as const).map(([n, label]) => (
        <View key={label} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.8)', backgroundColor: 'rgba(60,8,34,0.5)' }}>
          <Text style={[T.num, { color: '#FFFFFF', fontSize: size * 0.33, lineHeight: size * 0.4, fontWeight: '800' }]}>{n}</Text>
          <Text style={{ color: '#FFFFFF', fontSize: 11, lineHeight: 13, fontWeight: '600' }}>{label}</Text>
        </View>
      ))}
    </View>
  );
}
