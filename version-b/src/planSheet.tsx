// Ausbildungsplan aus einer Datei: zeigen, was drin ist, und alles mit einem Tipp in den Kalender eintragen.
import React, { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { fmtDate, plural } from './logic';
import type { CalData } from './calendar';
import { isPlanEvent, planLines, type PlanFile } from './training';
import { type as T } from './theme';
import { GlassButton, PrimaryButton, Sheet, useStyles } from './ui';

export function PlanSheet({ plan, cal, onSave, onCalendar, onRemind, onClose }: {
  plan: PlanFile; cal: CalData; onSave: () => Promise<boolean>; onCalendar: () => void; onRemind: (() => void) | null; onClose: () => void;
}) {
  const { ink, muted, red } = useStyles();
  const [step, setStep] = useState<'ask' | 'busy' | 'done' | 'bad'>('ask');
  const [old] = useState(() => cal.events.some(isPlanEvent));
  const n = plan.events.length;
  // Ein versehentlicher Doppeltipp soll die Erfolgsmeldung nicht gleich wieder wegdrücken.
  const at = useRef(0);
  const calm = (fn: () => void) => () => { if (Date.now() - at.current > 600) fn(); };
  if (step === 'done') {
    return (
      <Sheet title="Fertig, alles ist eingetragen" text={`${n === 1 ? 'Der Eintrag steht' : `Alle ${n} Einträge stehen`} jetzt in deinem Kalender. Du musst nichts mehr anlegen.`} onClose={calm(onClose)}>
        <PrimaryButton label="Kalender ansehen" onPress={calm(onCalendar)} style={{ marginTop: 4 }} />
        {onRemind ? <GlassButton label="Erinnerungen einrichten" small={false} onPress={calm(onRemind)} /> : null}
        <GlassButton label="Schließen" small={false} onPress={calm(onClose)} />
      </Sheet>
    );
  }
  const save = () => {
    if (step === 'busy') return;
    setStep('busy');
    onSave().then((ok) => { at.current = Date.now(); setStep(ok ? 'done' : 'bad'); }, () => setStep('bad'));
  };
  return (
    <Sheet title="Dein Ausbildungsplan" text={`${plural(n, 'Eintrag', 'Einträge')} gefunden${plan.stand ? `, Stand ${fmtDate(plan.stand)}` : ''}.`} onClose={onClose}>
      <View style={{ marginHorizontal: 4, gap: 4 }}>
        {planLines(plan).map((l) => <Text key={l} style={[T.body, ink, { fontWeight: '600' }]}>{l}</Text>)}
        <Text style={[T.small, muted, { fontSize: 14, marginTop: 4 }]}>{old ? 'Der bisherige Plan wird ersetzt, nichts steht doppelt da. ' : ''}Deine eigenen Termine bleiben.</Text>
      </View>
      {step === 'bad' ? <Text accessibilityLiveRegion="polite" style={[T.small, red, { marginHorizontal: 4, fontSize: 14, fontWeight: '600' }]}>Das Eintragen hat nicht geklappt. Vielleicht ist der Speicher voll. Tippe bitte noch einmal.</Text> : null}
      <PrimaryButton label="Alles eintragen" disabled={step === 'busy'} onPress={save} style={{ marginTop: 4 }} />
      <GlassButton label="Abbrechen" small={false} onPress={onClose} />
    </Sheet>
  );
}
