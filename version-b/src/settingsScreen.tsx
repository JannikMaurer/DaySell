// Einstellungen: Name, Bundesland, Sicherung und Bildnachweis.
import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { fmtDate } from './logic';
import { HOME_LAND, LANDS, NATIONWIDE } from './calendar';
import { CC_BY, CC_BY_4, FURS, LILY, UNSPLASH } from './credits';
import type { LookMode } from './prefs';
import { SERVICES } from './services';
import { type as T } from './theme';
import { Card, Chip, Field, GlassButton, Grid, Screen, Segments, TintButton, TopBar, useStyles } from './ui';

const LOOKS: { id: LookMode; label: string }[] = [{ id: 'auto', label: 'Auto' }, { id: 'light', label: 'Hell' }, { id: 'dark', label: 'Dunkel' }];
export type BackupProps = { last: string | null; msg: { text: string; error?: boolean } | null; onExport: () => void; onImport: () => void };

export function SettingsScreen(p: { /** Abgleich zwischen den Geräten: kurzer Stand, oder null, wo es ihn nicht gibt. */ sync: { on: boolean; line: string; bad: boolean } | null; onSync: () => void; /** Von einem Gerät oder Symbol aufs andere. */ onMove: () => void; name: string; land: string | null; notice?: React.ReactNode; backup: BackupProps; onBack: () => void; onName: (n: string) => void; onLand: (l: string | null) => void; onBudget: () => void; onRemind: () => void; /** Mitteilungen sind auf diesem Gerät an. */ pushOn: boolean; look: LookMode; onLook: (l: LookMode) => void }) {
  const { ink, muted, red } = useStyles();
  const [name, setName] = useState(p.name);
  const [furs, setFurs] = useState(false);
  const link = (label: string, url: string) => <Text key={label} accessibilityRole="link" onPress={() => { Linking.openURL(url).catch(() => {}); }} style={[T.small, ink, { fontSize: 14, paddingVertical: 6, textDecorationLine: 'underline' }]}>{label}</Text>;
  return (
    <Screen>
      <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title="Einstellungen" />
      {p.notice}
      <Grid min={340} max={2}>
      <Card>
        <Field first label="Wie darf ich dich nennen?" name="Dein Name" value={name} onChange={(v) => { setName(v); p.onName(v.trim()); }} placeholder="Dein Name" maxLength={24} />
      </Card>
      <Card title="Einträge mitnehmen">
        <Text style={[T.small, muted, { marginTop: 2, fontSize: 14 }]}>Du hast Version B zuerst in Safari benutzt und jetzt auf dem Home-Bildschirm? Nimm alles mit, statt es noch einmal einzutippen.</Text>
        <TintButton label="Daten übernehmen" onPress={p.onMove} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
      </Card>
      <Card title="Laptop, iPad und Handy">
        <Text style={[T.small, muted, { marginTop: 2, fontSize: 14 }]}>{p.sync?.on ? 'Alle verbundenen Geräte zeigen dasselbe.' : p.sync ? 'Noch hat jedes Gerät seine eigenen Daten. Mit dem Abgleich zeigen Handy, iPad und Laptop immer dasselbe.' : 'Jedes Gerät hat seine eigenen Daten: Speichere hier eine Sicherung und lies die Datei auf dem anderen Gerät ein.'}</Text>
        {p.sync?.on ? <Text style={[T.small, p.sync.bad ? red : ink, { marginTop: 8, fontWeight: '600', fontSize: 14 }]}>{p.sync.line}</Text> : null}
        {p.sync ? <TintButton label={p.sync.on ? 'Abgleich ansehen' : 'Abgleich einrichten'} onPress={p.onSync} style={{ marginTop: 12, alignSelf: 'flex-start' }} /> : null}
      </Card>
      <Card title="Aussehen">
        <View style={{ marginTop: 8 }}><Segments label="Aussehen" items={LOOKS} value={p.look} onChange={p.onLook} /></View>
      </Card>
      <Card title="Mitteilungen">
        <Text style={[T.small, muted, { fontSize: 14, marginTop: 2 }]}>{p.pushOn ? 'Auf diesem Gerät eingeschaltet. Der Planer meldet sich, auch wenn er zu ist.' : SERVICES ? 'Der Planer meldet sich bei Terminen, To-Dos und Rechnungen, vor Seminaren und Prüfungen und wenn Schule oder Arbeit anfängt, auch wenn er zu ist.' : 'Handy und iPad können dich an Termine, To-Dos und Rechnungen erinnern, solange der Planer im Hintergrund läuft.'}</Text>
        <TintButton label={p.pushOn ? 'Mitteilungen ansehen' : 'Mitteilungen einrichten'} onPress={p.onRemind} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
      </Card>
      <Card title="Feiertage">
        <Text style={[T.small, muted, { fontSize: 14, marginTop: 2, marginBottom: 10 }]}>In welchem Bundesland bist du? Dann stehen auch die Feiertage im Kalender, die nur dort gelten.</Text>
        <View role="radiogroup" aria-label="Bundesland" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip label="Nur bundesweite" selected={p.land === NATIONWIDE} onPress={() => p.onLand(NATIONWIDE)} />
          {LANDS.map(([id, label]) => <Chip key={id} label={label} selected={(p.land ?? HOME_LAND) === id} onPress={() => p.onLand(id)} />)}
        </View>
      </Card>
      <Card title="Budget">
        <TintButton label="Budget einrichten" onPress={p.onBudget} style={{ marginTop: 8, alignSelf: 'flex-start' }} />
      </Card>
      <Card title="Sicherung">
        <Text style={[T.small, muted, { marginTop: 2, fontSize: 14 }]}>{p.sync?.on ? 'Auch mit dem Abgleich lohnt sich eine eigene Datei.' : 'Alles liegt nur auf diesem Gerät.'} Speichere ab und zu eine Sicherung, am besten über „In Dateien sichern“ in iCloud Drive.</Text>
        <Text style={[T.small, ink, { marginTop: 8, fontWeight: '600', fontSize: 14 }]}>Letzte Sicherung: {p.backup.last ? fmtDate(p.backup.last) : 'noch nie'}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <TintButton label="Sicherung speichern" onPress={p.backup.onExport} />
          <TintButton label="Datei einlesen" onPress={p.backup.onImport} />
        </View>
        {p.backup.msg ? <Text accessibilityLiveRegion="polite" style={[T.small, { marginTop: 10, fontWeight: '600', fontSize: 14 }, p.backup.msg.error ? red : ink]}>{p.backup.msg.text}</Text> : null}
      </Card>
      <Card title="Bilder">
        <Text style={[T.small, muted, { marginTop: 2, fontSize: 14 }]}>Die Fotos bei Reisen, Listen und auf der Startseite sind von Unsplash, die roten Spinnenlilien von iNaturalist, zugeschnitten und in Licht und Farbe angepasst. Auf den Ordnern sind echte Fellfotos von Unsplash und Flickr, zugeschnitten und zum Teil rosa eingefärbt.</Text>
        <TintButton label={furs ? 'Fotografen ausblenden' : 'Fotografen ansehen'} onPress={() => setFurs(!furs)} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
        {furs ? <View style={{ marginTop: 8 }}>{FURS.map((f) => link(`Ordner ${f.area}: „${f.title}“ von ${f.by}`, f.url))}{link('Lizenz für die Ordner-Fotos: CC BY 2.0', CC_BY)}{link(`${LILY.title}: Foto von ${LILY.by}`, LILY.url)}{link('Lizenz für die Spinnenlilie: CC BY 4.0', CC_BY_4)}{link('Alle anderen Fotos: Unsplash-Lizenz', UNSPLASH)}</View> : null}
      </Card>
      </Grid>
    </Screen>
  );
}
