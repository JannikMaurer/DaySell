// Ausbildung: Berufsschule und Arbeit im Wechsel, Seminare und Prüfung.
import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { longDay } from './logic';
import { dayNum, lastDay, occurrences, plusDays, type CalData, type Occ } from './calendar';
import { daysLeft, nextPhase, phaseAt, phases, placeAt, training } from './training';
import { EventRow, leadOf } from './calendarScreen';
import { Folder } from './areas';
import { type as T } from './theme';
import { BottomAction, Card, GlassButton, Headline, Icon, IconButton, PrimaryButton, Screen, Split, TintButton, TopBar, useStyles } from './ui';
import { dayText } from './when';
import { useShell } from './shellContext';

const NAME = { schule: 'Berufsschule', arbeit: 'Arbeit', urlaub: 'Urlaub' };
const plainDay = (d: string, today: string) => longDay(d).replace(/^\w+, /, '') + (d.slice(0, 4) !== today.slice(0, 4) ? ` ${d.slice(0, 4)}` : '');

export function TrainingScreen(p: {
  cal: CalData; today: string; notice?: React.ReactNode; hint?: React.ReactNode; msg: { text: string; error?: boolean } | null;
  onBack: () => void; onOpen: (o: Occ) => void; onNew: () => void; onImport: () => void; onRemind: () => void; onCalendar: () => void; onVacation: () => void;
}) {
  const { t, ink, muted, red } = useStyles(), { page } = useShell();
  const { cal, today } = p;
  const [past, setPast] = useState(false);
  const list = useMemo(() => phases(cal), [cal]);
  const events = useMemo(() => training(cal), [cal]);
  const soon = useMemo(() => occurrences(events.filter((e) => e.art !== 'schule' && e.art !== 'einsatz'), today, plusDays(today, 730)).filter((o) => lastDay(o) >= today), [events, today]);
  const exam = soon.find((o) => o.ev.art === 'pruefung');
  const msg = p.msg ? <Text accessibilityLiveRegion="polite" style={[T.small, p.msg.error ? red : ink, { margin: 12, marginBottom: 0, fontWeight: '600', fontSize: 14 }]}>{p.msg.text}</Text> : null;

  if (!events.length) {
    return (
      <Screen>
        <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title="Ausbildung" />
        {p.notice}
        <View style={{ alignItems: 'center', paddingTop: 26 }}>
          <Folder id="training" width={170} />
          <Text accessibilityRole="header" style={[T.h1, ink, { textAlign: 'center', marginTop: 14 }]}>Dein Ausbildungskalender</Text>
          <Text style={[T.body, muted, { textAlign: 'center', marginTop: 8, maxWidth: 330 }]}>Lies deinen Plan als Datei ein oder trag Berufsschule, Seminare und Prüfungen selbst ein. Alles bleibt auf diesem Gerät.</Text>
        </View>
        {msg}
        <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center' }}>
          <PrimaryButton label="Plan einlesen" onPress={p.onImport} style={{ marginTop: 20 }} />
          <GlassButton label="Selbst eintragen" small={false} onPress={p.onNew} style={{ marginTop: 10 }} />
        </View>
      </Screen>
    );
  }
  const cur = phaseAt(list, today), nxt = nextPhase(list, today), at = placeAt(cal, today);
  const left = cur ? daysLeft(cur, cal, today) : null;
  let head: string, sub = '';
  if (cur) {
    head = cur.kind === 'arbeit' ? 'Du bist gerade in der Arbeitsphase.' : `Du hast gerade ${NAME[cur.kind]}.`;
    if (cur.to) sub = `Noch ${left === 1 ? 'ein' : left} ${cur.kind === 'schule' ? (left === 1 ? 'Schultag' : 'Schultage') : left === 1 ? 'Arbeitstag' : 'Arbeitstage'} bis zum ${plainDay(cur.to, today)}.`;
    if (cur.kind === 'urlaub') sub = `Noch bis zum ${plainDay(cur.to!, today)}.`;
    if (nxt) sub += `${sub ? ' ' : ''}Ab ${plainDay(nxt.from, today)} ist ${nxt.kind === 'arbeit' ? 'wieder Arbeit' : NAME[nxt.kind]}.`;
  } else if (nxt) {
    head = `Als Nächstes ist ${NAME[nxt.kind]}.`;
    sub = `Los geht es am ${plainDay(nxt.from, today)}.`;
  } else head = 'Deine Ausbildungstermine';
  const shown = past ? list : list.filter((x) => !x.to || x.to >= today);
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title="Ausbildung" action={{ label: 'Termin', onPress: p.onNew }} right={<IconButton accessibilityLabel="Neuer Termin" onPress={p.onNew}><Icon name="plus" color={t.ink} /></IconButton>} />
        {p.notice}
        <Headline head={head} sub={sub} />
        {at && cur?.kind === 'arbeit' ? <Text style={[T.body, ink, { marginHorizontal: 6, marginTop: 6, fontWeight: '600' }]}>{[at.title, at.place].filter(Boolean).join(', ')}</Text> : null}
        {msg}
        {p.hint}
        <Split left={<>
        {exam ? (
          <Card>
            <Text style={[T.small, muted]}>{exam.ev.title}</Text>
            <Text style={[T.h1, ink]}>{exam.start <= today ? 'Heute' : `Noch ${dayNum(exam.start) - dayNum(today)} ${dayNum(exam.start) - dayNum(today) === 1 ? 'Tag' : 'Tage'}`}</Text>
            <Text style={[T.small, muted, T.num, { fontSize: 14 }]}>{longDay(exam.start)} {exam.start.slice(0, 4)}</Text>
          </Card>
        ) : null}
        <Card title="Seminare und Termine">
          {soon.length ? soon.slice(0, 12).map((o) => <EventRow key={o.key} o={o} day={o.start} today={today} lead={leadOf(o, today)} onPress={() => p.onOpen(o)} />) : <Text style={[T.body, muted, { marginTop: 4 }]}>Gerade steht nichts an.</Text>}
        </Card>
        </>} right={<>
        {list.length ? (
          <Card title="Berufsschule und Arbeit" right={list.some((x) => x.to && x.to < today) ? <TintButton label={past ? 'Ab heute' : 'Frühere'} onPress={() => setPast(!past)} /> : undefined}>
            {shown.map((x, i) => {
              const on = x === cur;
              return (
                <View key={x.from} aria-current={on || undefined} style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 7 }, i > 0 && { borderTopWidth: 1, borderTopColor: t.track }]}>
                  <View style={{ width: 5, alignSelf: 'stretch', borderRadius: 3, backgroundColor: t.phase[x.kind] }} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[T.body, ink, { fontWeight: on ? '800' : '600' }]}>{NAME[x.kind]}{on ? ', jetzt' : ''}</Text>
                    <Text style={[T.small, muted, T.num, { fontSize: 14 }]}>{x.to ? `${dayText(x.from, today)} bis ${dayText(x.to, today)}` : `ab ${dayText(x.from, today)}`}</Text>
                  </View>
                </View>
              );
            })}
          </Card>
        ) : null}
        {page ? <TintButton label="Im Kalender ansehen" onPress={p.onCalendar} style={{ marginTop: 14 }} /> : null}
        <TintButton label="Erinnerungen einrichten" onPress={p.onRemind} style={{ marginTop: 14 }} />
        <TintButton label="Urlaub eintragen" onPress={p.onVacation} style={{ marginTop: 10 }} />
        <TintButton label="Neuer Termin" onPress={p.onNew} style={{ marginTop: 10 }} />
        <TintButton label="Neuen Plan einlesen" onPress={p.onImport} style={{ marginTop: 10 }} />
        </>} />
      </Screen>
      <BottomAction><PrimaryButton label="Im Kalender ansehen" onPress={p.onCalendar} /></BottomAction>
    </View>
  );
}
