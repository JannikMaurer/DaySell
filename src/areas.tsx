// Meine Bereiche: Ordner mit Tiermuster, in der eigenen Reihenfolge.
import React, { useRef, useState } from 'react';
import { Image, Pressable, Text, View, type ImageSourcePropType } from 'react-native';
import { GlassButton, PrimaryButton, Sheet, TintButton, useStyles } from './ui';
import { useShell } from './shellContext';
import { useDrag } from './drag';
import { BIG, folderOrder, place, type AreaId } from './folders';
import { type as T } from './theme';

const AREAS: Record<AreaId, { name: string; img: ImageSourcePropType }> = {
  calendar: { name: 'Kalender', img: require('../assets/ordner/kalender.webp') },
  training: { name: 'Ausbildung', img: require('../assets/ordner/ausbildung.webp') },
  tasks: { name: 'To-Dos', img: require('../assets/ordner/aufgaben.webp') },
  overview: { name: 'Finanzen', img: require('../assets/ordner/finanzen.webp') },
  bills: { name: 'Rechnungen', img: require('../assets/ordner/rechnungen.webp') },
  goals: { name: 'Sparziele', img: require('../assets/ordner/sparziele.webp') },
  ziel: { name: 'Ziele', img: require('../assets/ordner/ziele.webp') },
  habits: { name: 'Gewohnheiten', img: require('../assets/ordner/gewohnheiten.webp') },
  timer: { name: 'Zeit für mich', img: require('../assets/ordner/zeit.webp') },
  vision: { name: 'Vision Board', img: require('../assets/ordner/vision.webp') },
  reise: { name: 'Reisen', img: require('../assets/ordner/reisen.webp') },
  projekt: { name: 'Projekte', img: require('../assets/ordner/projekte.webp') },
  lernen: { name: 'Lernen', img: require('../assets/ordner/lernen.webp') },
  challenge: { name: 'Challenges', img: require('../assets/ordner/challenges.webp') },
  bucket: { name: 'Bucketlist', img: require('../assets/ordner/bucketlist.webp') },
  wunsch: { name: 'Wunschliste', img: require('../assets/ordner/wunschliste.webp') },
  buch: { name: 'Buchliste', img: require('../assets/ordner/buchliste.webp') },
  liste: { name: 'Listen', img: require('../assets/ordner/listen.webp') },
};

export function Folder({ id, width }: { id: AreaId; width: number }) {
  return <Image source={AREAS[id].img} resizeMode="contain" accessibilityIgnoresInvertColors aria-hidden style={{ width, height: width * 0.9 }} />;
}

/** Am Handy drei Ordner je Reihe. Am iPad und Laptop drei große, dann fünf je Reihe. Beim Ordnen lassen sie sich ziehen oder antippen. */
export function Areas({ notes, own, onOrder, onOpen }: { notes: Partial<Record<AreaId, string>>; /** Eigene Reihenfolge, leer: wie am Anfang. */ own: AreaId[]; onOrder: (ids: AreaId[]) => void; onOpen: (id: AreaId) => void }) {
  const { t, ink, muted } = useStyles(), { page } = useShell(), box = useRef<React.ComponentRef<typeof View>>(null);
  const [on, setOn] = useState(false), [pick, setPick] = useState<AreaId | null>(null), [old, setOld] = useState<AreaId[]>([]), [up, setUp] = useState<AreaId | null>(null);
  const order = folderOrder(own, page), last = order.length - 1, at = pick ? order.indexOf(pick) : 0;
  const mark = useDrag(box, { on, order, onLift: (i) => { if (i != null) setOn(true); setUp(i == null ? null : order[i]); }, onDrop: (from, to) => onOrder(place(order, order[from], to)) });
  const move = (ids: AreaId[]) => { mark(); onOrder(ids); };
  const to = (label: string, n: number) => <TintButton label={label} disabled={n < 0 || n > last || n === at} onPress={() => move(place(order, pick!, n))} />;
  const line = page ? 34 : 30, gap = (44 - line) / 2;
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: (page ? 30 : 22) - gap, marginLeft: 6 }}>
        <Text accessibilityRole="header" style={[T.h1, ink, { fontSize: page ? 28 : 24, lineHeight: line }]}>Meine Bereiche</Text>
        {on ? <PrimaryButton small label="Fertig" onPress={() => setOn(false)} /> : <TintButton label="Ordnen" onPress={() => { setOld([]); setOn(true); }} />}
      </View>
      {on ? <Text style={[T.small, muted, { fontSize: 14, lineHeight: 20, marginHorizontal: 6, marginTop: 4, marginBottom: 12 }]}>{`Halte einen Ordner gedrückt und zieh ihn an seinen Platz. Oder tippe ihn an.${page ? ' Die ersten drei stehen groß da.' : ''}`}</Text> : null}
      <View ref={box} style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 - gap, rowGap: page ? 18 : 12 }}>
        {order.map((id, i) => {
          const a = AREAS[id], big = page && i < BIG;
          return (
            <View key={id} style={{ width: `${100 / (page && !big ? 5 : 3)}%`, marginBottom: big ? 4 : 0, transformOrigin: 'top' }}>
              {on ? <View style={{ position: 'absolute', top: -4, bottom: -4, left: 4, right: 4, borderRadius: 20, backgroundColor: up === id ? t.bg : t.tint, borderWidth: 1, borderColor: t.tintEdge, boxShadow: up === id ? '0px 12px 24px rgba(58,11,36,0.3)' : undefined }} /> : null}
              <Pressable accessibilityRole="button" accessibilityLabel={on ? `${a.name} verschieben, Platz ${i + 1} von ${last + 1}` : [a.name, notes[id]].filter(Boolean).join(', ')} onPress={() => (on ? setPick(id) : onOpen(id))} style={({ pressed }) => [{ width: '100%', alignItems: 'center' }, pressed && !on && { transform: [{ scale: 0.95 }] }]}>
                <View style={{ width: '88%', maxWidth: big ? 270 : 170, aspectRatio: 120 / 108 }}><Image source={a.img} resizeMode="contain" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} /></View>
                <Text numberOfLines={1} style={[ink, big ? [T.h2, { marginTop: 2 }] : { fontSize: page ? 15 : 13, lineHeight: page ? 20 : 17, fontWeight: '700', marginTop: 1 }]}>{a.name}</Text>
                <Text numberOfLines={1} style={[muted, { fontSize: big ? 14 : 12, lineHeight: big ? 19 : 16, minHeight: 16 }]}>{notes[id] ?? ''}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      {on && (own.length || old.length) ? <GlassButton label={own.length ? 'Wie am Anfang' : 'Meine Reihenfolge zurückholen'} onPress={() => { setOld(own); move(own.length ? [] : old); }} style={{ alignSelf: 'center', marginTop: 20 }} /> : null}
      {pick ? (
        <Sheet title={AREAS[pick].name} onClose={() => setPick(null)}>
          <Text accessibilityLiveRegion="polite" style={[T.body, muted, { marginHorizontal: 4 }]}>{`Platz ${at + 1} von ${last + 1}`}</Text>
          {to('Ganz nach vorne', 0)}
          {to('Einen Platz nach vorne', at - 1)}
          {to('Einen Platz nach hinten', at + 1)}
          {to('Ganz nach hinten', last)}
          <PrimaryButton label="Fertig" onPress={() => setPick(null)} style={{ marginTop: 6 }} />
        </Sheet>
      ) : null}
    </>
  );
}
