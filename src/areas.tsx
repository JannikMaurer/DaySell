// Meine Bereiche: Ordner mit Tiermuster.
import React from 'react';
import { Image, Pressable, Text, View, type ImageSourcePropType } from 'react-native';
import { useStyles } from './ui';

export type AreaId =
  | 'calendar' | 'training' | 'tasks' | 'overview' | 'bills' | 'goals' | 'ziel' | 'habits' | 'timer' | 'vision' | 'reise' | 'projekt' | 'lernen' | 'challenge' | 'liste';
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
  { id: 'liste', name: 'Listen', img: require('../assets/ordner/listen.webp') },
];

export function Folder({ id, width }: { id: AreaId; width: number }) {
  return <Image source={AREAS.find((a) => a.id === id)!.img} resizeMode="contain" accessibilityIgnoresInvertColors aria-hidden style={{ width, height: width * 0.9 }} />;
}

/** Drei Ordner je Reihe, darunter der Name und eine kurze Angabe. */
export function FolderGrid({ notes, onOpen }: { notes: Partial<Record<AreaId, string>>; onOpen: (id: AreaId) => void }) {
  const { ink, muted } = useStyles();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, rowGap: 12 }}>
      {AREAS.map((a) => (
        <Pressable key={a.id} accessibilityRole="button" accessibilityLabel={[a.name, notes[a.id]].filter(Boolean).join(', ')} onPress={() => onOpen(a.id)} style={({ pressed }) => [{ width: `${100 / 3}%`, alignItems: 'center' }, pressed && { transform: [{ scale: 0.95 }] }]}>
          <View style={{ width: '88%', aspectRatio: 120 / 108 }}><Image source={a.img} resizeMode="contain" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} /></View>
          <Text numberOfLines={1} style={[ink, { fontSize: 13, lineHeight: 17, fontWeight: '700', marginTop: 1 }]}>{a.name}</Text>
          <Text numberOfLines={1} style={[muted, { fontSize: 12, lineHeight: 16, minHeight: 16 }]}>{notes[a.id] ?? ''}</Text>
        </Pressable>
      ))}
    </View>
  );
}
