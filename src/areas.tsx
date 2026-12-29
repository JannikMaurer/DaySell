// Meine Bereiche: Ordner mit Tiermuster.
import React from 'react';
import { Image, Pressable, Text, View, type ImageSourcePropType } from 'react-native';
import { useStyles } from './ui';
import { useShell } from './shellContext';
import { type as T } from './theme';

export type AreaId =
  | 'calendar' | 'training' | 'tasks' | 'overview' | 'bills' | 'goals' | 'ziel' | 'habits' | 'timer' | 'vision' | 'reise' | 'projekt' | 'lernen' | 'challenge' | 'liste' | 'bucket' | 'wunsch' | 'buch';
export const AREAS: { id: AreaId; name: string; img: ImageSourcePropType }[] = [
  { id: 'calendar', name: 'Kalender', img: require('../assets/ordner/kalender.webp') },
  { id: 'training', name: 'Ausbildung', img: require('../assets/ordner/ausbildung.webp') },
  { id: 'tasks', name: 'Aufgaben', img: require('../assets/ordner/aufgaben.webp') },
  { id: 'overview', name: 'Finanzen', img: require('../assets/ordner/finanzen.webp') },
  { id: 'bills', name: 'Rechnungen', img: require('../assets/ordner/rechnungen.webp') },
  { id: 'goals', name: 'Sparziele', img: require('../assets/ordner/sparziele.webp') },
  { id: 'ziel', name: 'Ziele', img: require('../assets/ordner/ziele.webp') },
  { id: 'habits', name: 'Gewohnheiten', img: require('../assets/ordner/gewohnheiten.webp') },
  { id: 'timer', name: 'Zeit für mich', img: require('../assets/ordner/zeit.webp') },
  { id: 'vision', name: 'Vision Board', img: require('../assets/ordner/vision.webp') },
  { id: 'reise', name: 'Reisen', img: require('../assets/ordner/reisen.webp') },
  { id: 'projekt', name: 'Projekte', img: require('../assets/ordner/projekte.webp') },
  { id: 'lernen', name: 'Lernen', img: require('../assets/ordner/lernen.webp') },
  { id: 'challenge', name: 'Challenges', img: require('../assets/ordner/challenges.webp') },
  { id: 'bucket', name: 'Bucketlist', img: require('../assets/ordner/bucketlist.webp') },
  { id: 'wunsch', name: 'Wunschliste', img: require('../assets/ordner/wunschliste.webp') },
  { id: 'buch', name: 'Buchliste', img: require('../assets/ordner/buchliste.webp') },
  { id: 'liste', name: 'Listen', img: require('../assets/ordner/listen.webp') },
];

export function Folder({ id, width }: { id: AreaId; width: number }) {
  return <Image source={AREAS.find((a) => a.id === id)!.img} resizeMode="contain" accessibilityIgnoresInvertColors aria-hidden style={{ width, height: width * 0.9 }} />;
}

/** Am Handy drei Ordner je Reihe. Am iPad und Laptop erst Reisen, Projekte und Challenges in groß, dann die anderen. */
const BIG: AreaId[] = ['reise', 'projekt', 'challenge'];
export function FolderGrid({ notes, onOpen }: { notes: Partial<Record<AreaId, string>>; onOpen: (id: AreaId) => void }) {
  const { ink, muted } = useStyles(), { page } = useShell();
  const one = (a: (typeof AREAS)[number], per: number, big = false) => (
    <Pressable key={a.id} accessibilityRole="button" accessibilityLabel={[a.name, notes[a.id]].filter(Boolean).join(', ')} onPress={() => onOpen(a.id)} style={({ pressed }) => [{ width: `${100 / per}%`, alignItems: 'center' }, pressed && { transform: [{ scale: 0.95 }] }]}>
      <View style={{ width: '88%', maxWidth: big ? 270 : 170, aspectRatio: 120 / 108 }}><Image source={a.img} resizeMode="contain" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} /></View>
      <Text numberOfLines={1} style={[ink, big ? [T.h2, { marginTop: 2 }] : { fontSize: page ? 15 : 13, lineHeight: page ? 20 : 17, fontWeight: '700', marginTop: 1 }]}>{a.name}</Text>
      <Text numberOfLines={1} style={[muted, { fontSize: big ? 14 : 12, lineHeight: big ? 19 : 16, minHeight: 16 }]}>{notes[a.id] ?? ''}</Text>
    </Pressable>
  );
  const row = (children: React.ReactNode, top: number) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: top, rowGap: page ? 18 : 12 }}>{children}</View>;
  if (!page) return row(AREAS.map((a) => one(a, 3)), 8);
  return <>{row(BIG.map((id) => one(AREAS.find((a) => a.id === id)!, 3, true)), 8)}{row(AREAS.filter((a) => !BIG.includes(a.id)).map((a) => one(a, 5)), 22)}</>;
}
