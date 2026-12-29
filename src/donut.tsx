// Ringdiagramm mit Legende: wohin das Geld geht.
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { euro } from './logic';
import { type as T, type Theme } from './theme';
import { useStyles } from './ui';

export type Slice = { id: string; name: string; value: number; color: string };
/** Reihenfolge geprüft: Nachbarn sind auch bei Farbfehlsichtigkeit unterscheidbar. */
export const seriesColors = (t: Theme) => [t.cat.privat, t.cat.arbeit, t.cat.freizeit, t.cat.familie, t.cat.gesund, t.cat.geburtstag];
/** Die Farbe gehört fest zum Eintrag, nicht zum Rang. Ab dem siebten kommt alles in „Andere“. */
export function slices(t: Theme, list: { id: string; name: string; value: number }[]): Slice[] {
  const colors = seriesColors(t), out: Slice[] = [];
  let rest = 0, more = 0;
  list.forEach((x, i) => { if (x.value <= 0) return; if (i < colors.length) out.push({ ...x, color: colors[i] }); else { rest += x.value; more++; } });
  if (rest) out.push({ id: 'rest', name: more === 1 ? list.slice(colors.length).find((x) => x.value > 0)!.name : 'Andere', value: rest, color: t.extra });
  return out;
}

function arc(c: number, r: number, inner: number, a: number, b: number) {
  const at = (rad: number, w: number) => `${(c + rad * Math.sin(w)).toFixed(2)} ${(c - rad * Math.cos(w)).toFixed(2)}`, big = b - a > Math.PI ? 1 : 0;
  return `M${at(r, a)}A${r} ${r} 0 ${big} 1 ${at(r, b)}L${at(inner, b)}A${inner} ${inner} 0 ${big} 0 ${at(inner, a)}Z`;
}

export function Donut({ data, label, size = 176 }: { data: Slice[]; /** Was die Zahl in der Mitte ist. */ label: string; size?: number }) {
  const { t, ink, muted } = useStyles();
  // Mit der Maus zeigt schon das Darüberfahren einen Teil, ein Klick hält ihn fest.
  const [pick, setPick] = useState<string | null>(null), [over, setOver] = useState<string | null>(null), shown = over ?? pick;
  const sum = data.reduce((a, x) => a + x.value, 0), on = data.find((x) => x.id === shown), c = size / 2, r = c - 2, inner = r * 0.66;
  // Schmaler Abstand zwischen den Stücken, bei nur einem ein ganzer Ring.
  const gap = data.length > 1 ? 2.4 / r : 0;
  let at = 0;
  const share = (v: number) => { const p = (v / sum) * 100; return p < 1 ? 'unter 1 %' : `${Math.round(p)} %`; };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 22, rowGap: 14, marginTop: 10 }}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <View aria-hidden style={{ position: 'absolute', top: 0, left: 0 }}>
          <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            {data.map((x) => {
              const a = at, b = (at += (x.value / sum) * Math.PI * 2), thin = b - a <= gap * 1.5;
              return <Path key={x.id} d={arc(c, r, inner, thin ? a : a + gap / 2, Math.min(thin ? b : b - gap / 2, a + Math.PI * 2 - 0.0005))} fill={x.color} opacity={on && on.id !== x.id ? 0.35 : 1} />;
            })}
          </Svg>
        </View>
        <Text numberOfLines={1} style={[muted, { fontSize: 12, lineHeight: 16, maxWidth: inner * 1.7 }]}>{on ? on.name : label}</Text>
        <Text numberOfLines={1} style={[ink, T.num, { fontSize: 19, lineHeight: 25, fontWeight: '800', letterSpacing: -0.4 }]}>{euro(on ? on.value : sum)}</Text>
        {on ? <Text style={[muted, T.num, { fontSize: 12, lineHeight: 16 }]}>{share(on.value)}</Text> : null}
      </View>
      <View style={{ flexGrow: 1, flexBasis: 260, minWidth: 0 }}>
        {data.map((x) => (
          <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={`${x.name}, ${euro(x.value)}, ${share(x.value)}`} aria-pressed={pick === x.id} onPress={() => setPick(pick === x.id ? null : x.id)} onHoverIn={() => setOver(x.id)} onHoverOut={() => setOver(null)} style={[{ minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, borderRadius: 12 }, shown === x.id && { backgroundColor: t.tint }]}>
            <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: x.color }} />
            <Text numberOfLines={2} style={[T.body, ink, { flex: 1, minWidth: 0, fontWeight: '600' }]}>{x.name}</Text>
            <Text style={[T.small, muted, T.num]}>{share(x.value)}</Text>
            <Text style={[T.body, ink, T.num, { fontWeight: '600' }]}>{euro(x.value)}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
