// Einkaufsliste: Karte auf der Startseite und eigene Seite.
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { plural } from './logic';
import type { Plan, Step } from './plans';
import { things } from './shopping';
import { Bouquet } from './pictures';
import { useShell } from './shellContext';
import { SERIF, type as T } from './theme';
import { Card, CheckRow, DeleteButton, Field, GlassButton, Grid, Icon, Screen, TintButton, TopBar, useStyles } from './ui';

export type ShopActions = { onAdd: (list: string[]) => void; onStep: (id: string) => void; onClear: () => void };

/** Feld zum Aufschreiben. Mehrere Sachen gehen auf einmal, durch Komma getrennt. */
function ShopField({ onAdd }: { onAdd: (list: string[]) => void }) {
  const { t } = useStyles();
  const [text, setText] = useState('');
  const none = !things(text).length, add = () => { if (none) return; onAdd(things(text)); setText(''); };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 4 }}>
      <View style={{ flex: 1, minWidth: 0 }}><Field first label="" name="Was fehlt?" value={text} onChange={setText} placeholder="Milch, Eier, Brot" onSubmit={add} maxLength={1000} /></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Auf die Einkaufsliste" aria-disabled={none} disabled={none} onPress={add} style={({ pressed }) => [{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: none ? t.track : t.btn }, pressed && { opacity: 0.6 }]}>
        <Icon name="plus" size={21} color={none ? t.muted : t.btnText} width={2.5} />
      </Pressable>
    </View>
  );
}

const left = (p?: Plan) => p?.steps.filter((x) => !x.done) ?? [];
const got = (p?: Plan) => p?.steps.filter((x) => x.done) ?? [];
export const shopCount = (p?: Plan) => left(p).length;

/** Inhalt der Karte auf der Startseite: Was fehlt, zuerst, darunter, was schon im Wagen ist. */
export function ShopPart({ shop, max, onOpen, ...p }: ShopActions & { shop?: Plan; max: number; onOpen: () => void }) {
  const open = left(shop), done = got(shop), show = [...open.slice(0, max), ...done.slice(0, Math.max(0, Math.min(3, max - open.length)))], more = open.length - max;
  return (
    <>
      <ShopField onAdd={p.onAdd} />
      {show.map((x) => <CheckRow key={x.id} on={x.done} label={x.text} onCheck={() => p.onStep(x.id)} />)}
      {more > 0 || done.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 6 }}>
          {more > 0 ? <TintButton label={more === 1 ? '1 weitere Sache' : `${more} weitere Sachen`} onPress={onOpen} /> : null}
          {done.length ? <TintButton label="Abgehakte entfernen" onPress={p.onClear} /> : null}
        </View>
      ) : null}
    </>
  );
}

export function ShopScreen({ shop, ...p }: ShopActions & { shop?: Plan; notice?: React.ReactNode; onRemove: (id: string) => void; onBack: () => void }) {
  const { ink, muted } = useStyles(), { inner } = useShell(), big = inner >= 640, open = left(shop), done = got(shop);
  const rows = (list: Step[]) => list.map((x, i) => (
    <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1, minWidth: 0 }}><CheckRow line={i > 0} on={x.done} label={x.text} onCheck={() => p.onStep(x.id)} /></View>
      <DeleteButton label={`${x.text} löschen`} onPress={() => p.onRemove(x.id)} />
    </View>
  ));
  return (
    <Screen>
      <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title="Einkaufsliste" />
      {p.notice}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: big ? 36 : 14, marginTop: 10, paddingHorizontal: 4 }}>
        <View style={{ flex: big ? undefined : 1, flexShrink: 1, minWidth: 0 }}>
          <Text accessibilityRole="header" style={[ink, { fontFamily: SERIF, fontSize: big ? 36 : 26, lineHeight: big ? 45 : 33 }]}>{open.length ? (open.length === 1 ? 'Eine Sache fehlt noch.' : `${open.length} Sachen fehlen noch.`) : done.length ? 'Alles im Wagen!' : 'Was brauchst du?'}</Text>
          {done.length ? <Text style={[T.body, muted, T.num, { fontWeight: '600', marginTop: 4 }]}>{plural(done.length, 'Sache', 'Sachen')} schon im Wagen</Text> : null}
        </View>
        <Bouquet of="pfingstrosen" height={big ? 190 : 126} />
      </View>
      <Grid max={2} min={330}>
        <Card title="Fehlt noch">
          <ShopField onAdd={p.onAdd} />
          {open.length ? rows(open) : <Text style={[T.body, muted, { marginTop: 6 }]}>Schreib mehrere Sachen auf einmal auf, mit Komma dazwischen. Oder sag dem Assistenten: „Milch und Eier auf die Einkaufsliste“.</Text>}
        </Card>
        {done.length ? <Card title="Im Wagen">{rows(done)}<TintButton label="Abgehakte entfernen" onPress={p.onClear} style={{ alignSelf: 'flex-start', marginTop: 10 }} /></Card> : null}
      </Grid>
    </Screen>
  );
}
