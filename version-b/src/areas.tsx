// Meine Bereiche: blaue Ordner mit dem Zeichen aus dem Menü.
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon, useStyles, type IconName } from './ui';
import { useShell } from './shellContext';
import { gradient, type as T } from './theme';

export type AreaId =
  | 'calendar' | 'training' | 'tasks' | 'overview' | 'bills' | 'goals' | 'ziel' | 'habits' | 'timer' | 'vision' | 'reise' | 'projekt' | 'lernen' | 'challenge' | 'liste' | 'bucket' | 'wunsch' | 'buch';
export const AREAS: { id: AreaId; name: string; icon: IconName; /** Welches Blau, siehe TONES. */ tone: number }[] = [
  { id: 'calendar', name: 'Kalender', icon: 'calendar', tone: 0 },
  { id: 'training', name: 'Ausbildung', icon: 'cap', tone: 1 },
  { id: 'tasks', name: 'To-Dos', icon: 'tasks', tone: 0 },
  { id: 'overview', name: 'Finanzen', icon: 'wallet', tone: 2 },
  { id: 'bills', name: 'Rechnungen', icon: 'repeat', tone: 2 },
  { id: 'goals', name: 'Sparziele', icon: 'coin', tone: 2 },
  { id: 'ziel', name: 'Ziele', icon: 'goal', tone: 3 },
  { id: 'habits', name: 'Gewohnheiten', icon: 'habits', tone: 3 },
  { id: 'timer', name: 'Fokus-Timer', icon: 'timer', tone: 0 },
  { id: 'vision', name: 'Vision Board', icon: 'image', tone: 3 },
  { id: 'reise', name: 'Reisen', icon: 'plane', tone: 1 },
  { id: 'projekt', name: 'Projekte', icon: 'sliders', tone: 0 },
  { id: 'lernen', name: 'Lernen', icon: 'pen', tone: 1 },
  { id: 'challenge', name: 'Challenges', icon: 'flame', tone: 2 },
  { id: 'bucket', name: 'Bucketlist', icon: 'star', tone: 3 },
  { id: 'wunsch', name: 'Wunschliste', icon: 'gift', tone: 3 },
  { id: 'buch', name: 'Buchliste', icon: 'book', tone: 3 },
  { id: 'liste', name: 'Listen', icon: 'list', tone: 3 },
];

/** Vorderseite von hell nach dunkel, dahinter die Lasche. Bereiche, die zusammengehören, haben dasselbe Blau. */
const TONES = [['#3F86EE', '#1553BE', '#0F3E92'], ['#2C5FB0', '#123672', '#0C2656'], ['#35A0CC', '#12678F', '#0D4C6C'], ['#7EA6E6', '#3F6DB8', '#2C5190']];
/** Ordner aus drei Lagen: Lasche, Papier, Vorderseite mit Zeichen. Füllt die Breite, in der er steht. */
function FolderArt({ area, icon }: { area: (typeof AREAS)[number]; icon: number }) {
  const [light, deep, back] = TONES[area.tone];
  return (
    <View aria-hidden style={{ width: '100%', aspectRatio: 120 / 100 }}>
      <View style={{ position: 'absolute', left: '4%', top: '3%', width: '40%', height: '30%', borderTopLeftRadius: 10, borderTopRightRadius: 12, backgroundColor: back }} />
      <View style={{ position: 'absolute', left: '4%', right: '4%', top: '13%', height: '50%', borderTopRightRadius: 10, backgroundColor: back }} />
      <View style={{ position: 'absolute', left: '9%', right: '9%', top: '18%', height: '40%', borderRadius: 6, backgroundColor: '#F4F8FF' }} />
      <View style={[{ position: 'absolute', left: 0, right: 0, top: '30%', bottom: '3%', borderRadius: 14, backgroundColor: deep, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', boxShadow: 'inset 0px 1.5px 1px rgba(255,255,255,0.45), 0px 6px 14px rgba(9,28,63,0.22)' }, gradient(`linear-gradient(160deg, ${light}, ${deep} 78%)`)]}>
        <Icon name={area.icon} size={icon} color="#FFFFFF" width={1.7} />
      </View>
    </View>
  );
}
export function Folder({ id, width }: { id: AreaId; width: number }) {
  return <View style={{ width }}><FolderArt area={AREAS.find((a) => a.id === id)!} icon={Math.round(width * 0.28)} /></View>;
}

/** Am Handy drei Ordner je Reihe. Am iPad und Laptop erst Reisen, Projekte und Challenges in groß, dann die anderen. */
const BIG: AreaId[] = ['reise', 'projekt', 'challenge'];
export function FolderGrid({ notes, onOpen }: { notes: Partial<Record<AreaId, string>>; onOpen: (id: AreaId) => void }) {
  const { ink, muted } = useStyles(), { page } = useShell();
  const one = (a: (typeof AREAS)[number], per: number, big = false) => (
    <Pressable key={a.id} accessibilityRole="button" accessibilityLabel={[a.name, notes[a.id]].filter(Boolean).join(', ')} onPress={() => onOpen(a.id)} style={({ pressed }) => [{ width: `${100 / per}%`, alignItems: 'center' }, pressed && { transform: [{ scale: 0.95 }] }]}>
      <View style={{ width: '84%', maxWidth: big ? 230 : 140, marginBottom: 6 }}><FolderArt area={a} icon={big ? 56 : page ? 38 : 30} /></View>
      <Text numberOfLines={1} style={[ink, big ? [T.h2, { marginTop: 2 }] : { fontSize: page ? 15 : 13, lineHeight: page ? 20 : 17, fontWeight: '700', marginTop: 1 }]}>{a.name}</Text>
      <Text numberOfLines={1} style={[muted, { fontSize: big ? 14 : 12, lineHeight: big ? 19 : 16, minHeight: 16 }]}>{notes[a.id] ?? ''}</Text>
    </Pressable>
  );
  const row = (children: React.ReactNode, top: number) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: top, rowGap: page ? 18 : 12 }}>{children}</View>;
  if (!page) return row(AREAS.map((a) => one(a, 3)), 8);
  return <>{row(BIG.map((id) => one(AREAS.find((a) => a.id === id)!, 3, true)), 8)}{row(AREAS.filter((a) => !BIG.includes(a.id)).map((a) => one(a, 5)), 22)}</>;
}
