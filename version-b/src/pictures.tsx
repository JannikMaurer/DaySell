// Mitgelieferte Fotos und Bausteine zum Dekorieren.
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { until } from './days';
import { coverFor, type Plan } from './plans';
import { SCRIPT, gradient, type as T } from './theme';
import { useStyles } from './ui';

/** Titelbilder für Reisen, 1920 Punkte breit. */
export const COVER_IMG: Record<string, ImageSourcePropType> = {
  palme: require('../assets/bilder/palme.webp'), meer: require('../assets/bilder/meer.webp'), kueste: require('../assets/bilder/kueste.webp'), japan: require('../assets/bilder/japan.webp'),
  altstadt: require('../assets/bilder/altstadt.webp'), berge: require('../assets/bilder/berge.webp'), stadt: require('../assets/bilder/stadt.webp'), wolken: require('../assets/bilder/wolken.webp'),
  insel: require('../assets/bilder/insel.webp'), bali: require('../assets/bilder/bali.webp'), italien: require('../assets/bilder/italien.webp'), paris: require('../assets/bilder/paris.webp'),
};
/** Dieselben winzig, für die Auswahl. */
export const COVER_SMALL: Record<string, ImageSourcePropType> = {
  palme: require('../assets/bilder/klein/palme.webp'), meer: require('../assets/bilder/klein/meer.webp'), kueste: require('../assets/bilder/klein/kueste.webp'), japan: require('../assets/bilder/klein/japan.webp'),
  altstadt: require('../assets/bilder/klein/altstadt.webp'), berge: require('../assets/bilder/klein/berge.webp'), stadt: require('../assets/bilder/klein/stadt.webp'), wolken: require('../assets/bilder/klein/wolken.webp'),
  insel: require('../assets/bilder/klein/insel.webp'), bali: require('../assets/bilder/klein/bali.webp'), italien: require('../assets/bilder/klein/italien.webp'), paris: require('../assets/bilder/klein/paris.webp'),
};
export const PICS: Record<'kirsche' | 'ballon' | 'buecher' | 'bibliothek' | 'geschenk' | 'sparen', ImageSourcePropType> = {
  kirsche: require('../assets/bilder/kirsche.webp'),
  ballon: require('../assets/bilder/ballon.webp'), buecher: require('../assets/bilder/buecher.webp'), bibliothek: require('../assets/bilder/bibliothek.webp'), geschenk: require('../assets/bilder/geschenk.webp'),
  sparen: require('../assets/bilder/sparen.webp'),
};
/** Blumen ohne Hintergrund. ratio: Breite durch Höhe. */
const FLOWERS = {
  strauss: { img: require('../assets/bilder/frei/strauss.webp') as ImageSourcePropType, ratio: 1.01 }, rosen: { img: require('../assets/bilder/frei/rosen.webp') as ImageSourcePropType, ratio: 0.718 },
  spinnenlilien: { img: require('../assets/bilder/frei/spinnenlilien.webp') as ImageSourcePropType, ratio: 0.886 }, lilie: { img: require('../assets/bilder/frei/lilie.webp') as ImageSourcePropType, ratio: 0.976 },
  pfingstrosen: { img: require('../assets/bilder/frei/pfingstrosen.webp') as ImageSourcePropType, ratio: 1.224 },
};
export type Flower = keyof typeof FLOWERS;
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
/** Freigestellte Blumen ohne Rahmen: Sie stehen direkt auf der Seite. */
export function Bouquet({ of, height, style }: { of: Flower; height: number; style?: StyleProp<ViewStyle> }) {
  const f = FLOWERS[of];
  return <View style={[{ height, width: height * f.ratio, maxWidth: '100%' }, style]}><Image source={f.img} resizeMode="contain" accessibilityIgnoresInvertColors aria-hidden style={{ width: '100%', height: '100%' }} /></View>;
}
/** Jeden Tag andere Blumen, darunter der Spruch. */
export function QuoteFlowers({ day, height, style }: { day: number; height: number; style?: StyleProp<ViewStyle> }) {
  const { ink } = useStyles(), all = Object.keys(FLOWERS) as Flower[];
  return (
    <View style={[{ alignItems: 'center', justifyContent: 'center' }, style]}>
      <Bouquet of={all[((day % all.length) + all.length) % all.length]} height={height} />
      <Text style={[ink, { fontFamily: SCRIPT, fontSize: 28, lineHeight: 38, textAlign: 'center', marginTop: 6 }]}>{quoteFor(day)}</Text>
    </View>
  );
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
