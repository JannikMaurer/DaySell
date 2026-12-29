// „Zeit für mich“: Assistent, Timer und Wochenziel.
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { dayLabel, minutes } from './logic';
import { clock } from './calendar';
import { early } from './messages';
import { LENGTHS, THINGS, mmss, secondsLeft, weekMinutes, type Advice, type TimerData } from './timer';
import { type as T } from './theme';
import { Bar, Card, Chip, Choice, DeleteButton, Field, GlassButton, Headline, Split, PrimaryButton, Ring, Screen, Switch, TintButton, TopBar, useStyles } from './ui';

import { useShell } from './shellContext';

/** Zeichnet jede halbe Sekunde neu, solange der Timer läuft. */
export function useTicking(on: boolean) {
  const [, set] = useState(0);
  useEffect(() => { if (!on) return; const id = setInterval(() => set((n) => n + 1), 500); return () => clearInterval(id); }, [on]);
}

export function TimerScreen(p: {
  data: TimerData; today: string; advice: Advice; notice?: React.ReactNode; onBack: () => void;
  onStart: (what: string, min: number) => void; onPause: () => void; onResume: () => void; onEnd: () => void;
  onReserve: (what: string, min: number, at: number) => void; onChange: (d: TimerData) => void;
  /** Meldet sich der Timer auch bei ausgeschaltetem Bildschirm? pocket: Handy oder iPad. */ alert: { on: boolean; pocket: boolean; onSetup?: () => void };
  /** Restzeit auf dem Sperrbildschirm, nur auf Handy und iPad. sounding: Der Ton dafür läuft gerade. */ ring: { on: boolean; sounding: boolean; onChange: (on: boolean) => void } | null;
}) {
  const { ink, muted } = useStyles();
  const { data } = p, run = data.run;
  const { inner, page } = useShell(), size = Math.min(page ? 360 : 270, inner - 62);
  const [what, setWhat] = useState(data.things[0] ?? '');
  const [min, setMin] = useState(LENGTHS.includes(p.advice.min) ? p.advice.min : 25);
  const [own, setOwn] = useState('');
  useTicking(!!run && run.end != null);
  const week = weekMinutes(data, p.today), left = run ? secondsLeft(run) : 0;
  const addOwn = () => { const x = own.trim(); if (!x) return; if (!data.things.includes(x)) p.onChange({ ...data, things: [...data.things, x] }); setWhat(x); setOwn(''); };

  if (run) {
    return (
      <Screen>
        <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title="Zeit für mich" />
        {p.notice}
        <View style={{ alignItems: 'center', paddingTop: 26 }}>
          <Text accessibilityRole="header" style={[T.h1, ink, { textAlign: 'center' }]}>{run.what || 'Nur für dich'}</Text>
          <View style={{ marginTop: 24 }}>
            <Ring size={size} part={left / run.len} width={14}>
              <Text accessibilityLabel={`Noch ${minutes(Math.ceil(left / 60))}`} style={[ink, T.num, { fontSize: 58, lineHeight: 66, fontWeight: '300', letterSpacing: -1.5 }]}>{mmss(left)}</Text>
              <Text style={[T.body, muted]}>{run.end == null ? 'Pause' : `bis ${clock(new Date(run.end).getHours() * 60 + new Date(run.end).getMinutes())} Uhr`}</Text>
            </Ring>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 28, width: '100%', maxWidth: 460 }}>
            <PrimaryButton label={run.end == null ? 'Weiter' : 'Pause'} onPress={run.end == null ? p.onResume : p.onPause} style={{ flex: 1 }} />
            <GlassButton label="Beenden" small={false} onPress={p.onEnd} style={{ flex: 1 }} />
          </View>
          <Text style={[T.small, muted, { textAlign: 'center', marginTop: 16, maxWidth: 330 }]}>{run.end == null ? 'Die Zeit steht still, bis du auf „Weiter“ tippst.'
            : p.ring?.sounding ? 'Du kannst den Bildschirm ausmachen. Auf dem Sperrbildschirm läuft die Zeit mit, und am Ende klingelt es, auch ohne Internet.'
            : p.alert.on ? `Du kannst ${p.alert.pocket ? 'den Bildschirm ausmachen' : 'die App schließen'}. Ich melde mich${early(run) ? ' 5 Minuten vorher und' : ','} wenn die Zeit um ist.`
            : 'Lass die App offen, dann hörst du am Ende einen Klang. Ist sie zu, läuft die Zeit trotzdem richtig weiter, nur ohne Klang.'}</Text>
          {run.end != null && !p.ring?.sounding && !p.alert.on && p.alert.onSetup ? <TintButton label="Mitteilung am Ende einschalten" onPress={p.alert.onSetup} style={{ marginTop: 14 }} /> : null}
        </View>
      </Screen>
    );
  }
  return (
    <Screen>
      <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title="Zeit für mich" />
      {p.notice}
      <Headline head="Nimm dir einen Moment." sub={p.advice.text} />
      {p.advice.at != null ? <TintButton label={`Um ${clock(p.advice.at)} Uhr freihalten`} onPress={() => p.onReserve(what, p.advice.min, p.advice.at!)} style={{ marginTop: 12, marginLeft: 6, alignSelf: 'flex-start' }} /> : null}
      <Split left={
      <Card>
        <Choice first label="Worauf hast du Lust?" items={data.things.map((x) => ({ id: x, label: x }))} value={what} onChange={setWhat} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 10 }}>
          <View style={{ flex: 1 }}><Field first label="" name="Eigene Idee" value={own} onChange={setOwn} placeholder="Eigene Idee" maxLength={40} onSubmit={addOwn} /></View>
          <TintButton label="Hinzufügen" disabled={!own.trim()} onPress={addOwn} style={{ height: 46 }} />
        </View>
        {what && !THINGS.includes(what) ? <TintButton label={`„${what}“ entfernen`} onPress={() => { p.onChange({ ...data, things: data.things.filter((x) => x !== what) }); setWhat(data.things.find((x) => x !== what) ?? ''); }} style={{ marginTop: 8 }} /> : null}
        <Text style={[muted, { fontSize: 14, fontWeight: '600', marginHorizontal: 4, marginTop: 16, marginBottom: 6 }]}>Wie lange?</Text>
        <View role="radiogroup" aria-label="Wie lange?" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(LENGTHS.includes(min) ? LENGTHS : [...LENGTHS, min].sort((a, b) => a - b)).map((n) => <Chip key={n} label={`${n} Min`} selected={n === min} onPress={() => setMin(n)} />)}
        </View>
        {p.ring ? <View style={{ marginTop: 14 }}><Switch label="Restzeit auf dem Sperrbildschirm" hint="Klingelt am Ende auch ohne Internet. Andere Musik hält so lange an." on={p.ring.on} onChange={p.ring.onChange} /></View> : null}
        <PrimaryButton label={`${min} Minuten starten`} onPress={() => p.onStart(what, min)} style={{ marginTop: 18 }} />
      </Card>
      } right={
      <Card title="Diese Woche">
        <Text style={[T.body, ink, T.num, { fontWeight: '600' }]}>{minutes(week)} von {minutes(data.goal)}</Text>
        <Bar pct={(week / data.goal) * 100} />
        <Choice label="Mein Ziel pro Woche" items={[60, 120, 180, 300].map((n) => ({ id: n, label: minutes(n) }))} value={data.goal} onChange={(goal) => p.onChange({ ...data, goal })} />
        {data.log.slice(-5).reverse().map((x) => (
          <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, marginTop: 6 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[T.body, ink, { fontWeight: '600' }]}>{x.what || 'Nur für mich'}</Text>
              <Text style={[T.small, muted]}>{dayLabel(x.date)}, {minutes(x.min)}</Text>
            </View>
            <DeleteButton label={`${x.what || 'Eintrag'} löschen`} onPress={() => p.onChange({ ...data, log: data.log.filter((y) => y.id !== x.id) })} />
          </View>
        ))}
      </Card>
      } />
    </Screen>
  );
}
