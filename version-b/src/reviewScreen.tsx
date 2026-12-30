import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MONTHS, envName, euro, type Settings } from './logic';
import { lastMonths, review, type Months } from './stats';
import { type as T } from './theme';
import { Bar, Glass, GlassButton, Grid, Headline, MonthNav, PageHead, Screen, useStyles } from './ui';
import { useShell } from './shellContext';

const CHART = 120;

export function ReviewScreen(p: {
  settings: Settings; months: Months; vy: number; vm: number; notice?: React.ReactNode; onBack: () => void;
  onPrev: () => void; onNext: () => void; canNext: boolean; onMonth: (y: number, m: number) => void;
}) {
  const { t, ink, muted } = useStyles(), { page } = useShell();
  const now = new Date();
  const r = review(p.settings, p.months, p.vy, p.vm, now);
  // Das Diagramm endet immer beim laufenden Monat, außer man blättert weiter zurück.
  const back = (now.getFullYear() - p.vy) * 12 + now.getMonth() - p.vm;
  const end = back < 6 ? { y: now.getFullYear(), m: now.getMonth() } : { y: p.vy, m: p.vm };
  const bars = lastMonths(p.months, end.y, end.m, 6);
  const max = Math.max(...bars.map((b) => b.sum), 1);
  const year = p.vy !== now.getFullYear() ? ` ${p.vy}` : '';

  const head = r.spent ? `Im ${MONTHS[p.vm]} hast du ${euro(r.spent)} ausgegeben.` : `Im ${MONTHS[p.vm]} hast du nichts ausgegeben.`;
  const prevName = `im ${MONTHS[(p.vm + 11) % 12]}${r.prevDay ? ` bis zum ${r.prevDay}.` : ''}`;
  let sub = '';
  if (r.prev != null) {
    const diff = r.spent - r.prev;
    sub = `${diff === 0 ? 'Genauso viel wie' : `Das sind ${euro(Math.abs(diff))} ${diff < 0 ? 'weniger' : 'mehr'} als`} ${prevName}${r.prevDay ? '' : '.'}`;
  }

  const facts: [string, string][] = r.spent ? [['Durchschnitt pro Tag', euro(r.perDay)]] : [];
  if (r.biggest) facts.push(['Größte Ausgabe', `${r.biggest.what || envName(p.settings, r.biggest.env)}, ${euro(r.biggest.amount)}`]);
  if (r.days) facts.push(['Tage ohne Ausgaben', `${r.freeDays} von ${r.days}`]);
  if (r.days && r.okDays != null) facts.push(['Tage im Tagesbudget', `${r.okDays} von ${r.days}`]);

  return (
    <Screen>
      {page ? <PageHead /> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {page ? null : <GlassButton label="Zurück" onPress={p.onBack} />}
        <MonthNav label={MONTHS[p.vm] + year} onPrev={p.onPrev} onNext={p.onNext} canNext={p.canNext} />
      </View>
      {p.notice}
      <Headline head={head} sub={sub} />

      <Grid min={340} max={2}>
      <Glass style={{ marginTop: page ? 12 : 16, padding: 16, paddingBottom: 10 }}>
        <Text style={[T.h2, ink]}>Ausgaben pro Monat</Text>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
          {bars.map((b) => {
            const on = b.y === p.vy && b.m === p.vm;
            return (
              <Pressable
                key={`${b.y}-${b.m}`}
                accessibilityRole="button"
                accessibilityLabel={`${MONTHS[b.m]} ${b.y}: ${euro(b.sum)}`}
                aria-selected={on}
                onPress={() => p.onMonth(b.y, b.m)}
                style={({ pressed }) => [{ flex: 1, minWidth: 0, alignItems: 'center' }, pressed && { opacity: 0.6 }]}
              >
                <View style={{ height: CHART + 20, alignSelf: 'stretch', justifyContent: 'flex-end', alignItems: 'center' }}>
                  <Text numberOfLines={1} style={[T.num, on ? ink : muted, { fontSize: 12, lineHeight: 18, fontWeight: on ? '700' : '500' }]}>
                    {b.sum ? Math.round(b.sum / 100).toLocaleString('de-DE') + ' €' : ''}
                  </Text>
                  <View style={{ width: '70%', maxWidth: 36, height: Math.max(b.sum ? 4 : 2, (b.sum / max) * CHART), borderTopLeftRadius: b.sum ? 4 : 0, borderTopRightRadius: b.sum ? 4 : 0, backgroundColor: !b.sum ? t.track : on ? t.accent : t.rest }} />
                </View>
                <Text style={[{ fontSize: 12, lineHeight: 20 }, on ? [ink, { fontWeight: '700' }] : muted]}>{MONTHS[b.m].slice(0, 3)}</Text>
              </Pressable>
            );
          })}
        </View>
      </Glass>

      {facts.length ? (
        <Glass style={{ marginTop: 12, paddingHorizontal: 18, paddingVertical: 8 }}>
          {facts.map(([label, value], i) => (
            <View key={label} style={[s.fact, i > 0 && { borderTopWidth: 1, borderTopColor: t.edge }]}>
              <Text style={[T.body, muted, { flexShrink: 0 }]}>{label}</Text>
              <Text style={[T.body, ink, T.num, { fontWeight: '600', flexShrink: 1, textAlign: 'right' }]}>{value}</Text>
            </View>
          ))}
        </Glass>
      ) : null}

      {r.envs.length ? (
        <Glass style={{ marginTop: 12, padding: 18 }}>
          <Text style={[T.h2, ink]}>Wohin das Geld ging</Text>
          {r.envs.map((e) => {
            const pct = (e.spent / r.spent) * 100;
            return (
              <View key={e.id || 'orphan'} style={{ marginTop: 12 }}>
                <View style={s.line}>
                  <Text style={[T.body, ink, { fontWeight: '600', flexShrink: 1 }]}>{e.name}</Text>
                  <Text style={[T.body, muted, T.num]}>{euro(e.spent)}, {pct < 1 ? 'unter 1' : Math.round(pct)} %</Text>
                </View>
                <Bar pct={pct} />
              </View>
            );
          })}
        </Glass>
      ) : null}

      {r.top.length ? (
        <Glass style={{ marginTop: 12, padding: 18, paddingBottom: 10 }}>
          <Text style={[T.h2, ink, { marginBottom: 4 }]}>Wofür am meisten</Text>
          {r.top.map((x, i) => (
            <View key={x.what.toLowerCase()} style={[s.fact, i > 0 && { borderTopWidth: 1, borderTopColor: t.edge }]}>
              <Text style={[T.body, ink, { fontWeight: '600', flexShrink: 1 }]}>{x.what}</Text>
              <Text style={[T.body, muted, T.num]}>{x.count > 1 ? `${x.count}-mal, ` : ''}{euro(x.sum)}</Text>
            </View>
          ))}
        </Glass>
      ) : null}
      </Grid>
    </Screen>
  );
}

const s = StyleSheet.create({
  fact: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, minHeight: 44, paddingVertical: 8 },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 10 },
});
