// Urlaub eintragen: nur Beginn und Ende, dann steht auf Start „Urlaub“ statt „Arbeit“.
import React, { useState } from 'react';
import { Text } from 'react-native';
import { type as T } from './theme';
import { GlassButton, PrimaryButton, Sheet, useStyles } from './ui';
import { DateField } from './when';

export function VacationSheet({ today, onSave, onClose }: { today: string; onSave: (from: string, to: string) => void; onClose: () => void }) {
  const { muted } = useStyles();
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState<string | null>(null);
  return (
    <Sheet title="Urlaub eintragen" text="Dann steht auf Start „Urlaub“ statt „Arbeit“, und dein iPhone kann dich am Abend vor dem ersten Arbeitstag erinnern." onClose={onClose}>
      <DateField label="Erster Tag" value={from} onChange={(d) => { if (!d) return; setFrom(d); if (to && to < d) setTo(null); }} today={today} required />
      <DateField label="Letzter Tag" value={to} onChange={setTo} today={today} min={from} none="Tag wählen" required />
      <Text style={[T.small, muted, { marginHorizontal: 4 }]}>Bist du schon im Urlaub, reicht heute als erster Tag. Berufsschultage bleiben, wie sie sind.</Text>
      <PrimaryButton label="Urlaub speichern" disabled={!to} onPress={() => to && onSave(from, to)} />
      <GlassButton label="Abbrechen" small={false} onPress={onClose} />
    </Sheet>
  );
}
