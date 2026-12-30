// Daten übernehmen: Jedes Gerät und jedes Symbol von Version B fängt leer an. Hier kommt alles von einem zum anderen. Mit Version A geht das nicht.
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { CAN_COPY, copyLater, readCopied } from './backup';
import type { BackupProps } from './settingsScreen';
import { type as T } from './theme';
import { Card, Field, GlassButton, PrimaryButton, Screen, Step, TintButton, TopBar, useStyles } from './ui';

export function MoveScreen(p: {
  /** Hier steht noch nichts: dann gibt es nur etwas zu holen. */ blank: boolean; notice?: React.ReactNode; backup: BackupProps;
  /** Alles als Text für die Zwischenablage. */ pack: () => Promise<string>; /** Übernimmt den Text. false: Es ist etwas anderes. */ onText: (text: string) => Promise<boolean>;
  /** Nur ohne Abgleich. */ onSync?: () => void; onBack: () => void; onHome: () => void;
}) {
  const { ink, muted, red } = useStyles();
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null), [field, setField] = useState(false), [busy, setBusy] = useState(false);
  const shown = msg ?? p.backup.msg, para = [T.small, muted, { fontSize: 14, lineHeight: 20, marginTop: 4 }];
  // Ohne Warten aufrufen: Safari erlaubt das Kopieren nur direkt nach dem Tippen.
  const copy = () => copyLater(p.pack()).then((ok) => setMsg(ok ? { text: 'Alles kopiert. Öffne Version B jetzt dort, wo du sie benutzen willst, und tippe auf „Einfügen“.' } : { text: 'Kopieren hat nicht geklappt. Nimm unten „Sicherung speichern“.', error: true }));
  const take = async (text: string) => {
    if (busy) return;
    setBusy(true); setMsg(null);
    const ok = await p.onText(text).finally(() => setBusy(false));
    if (ok) setField(false); else setMsg({ text: 'Das sind keine Einträge aus Version B. Tippe zuerst dort, wo sie stehen, auf „Alles kopieren“.', error: true });
  };
  const paste = async () => { const text = await readCopied(); if (text == null) { setMsg(null); setField(true); } else await take(text); };
  return (
    <Screen>
      <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title="Daten übernehmen" />
      {p.notice}
      {CAN_COPY ? (
        <Card title="Version B woanders weiter benutzen">
          <Text style={para}>In Safari und auf dem Home-Bildschirm hat Version B je eigene Einträge. Mit zwei Tipps kommt alles mit: Termine, Ausbildung, To-Dos, Finanzen, Listen und Bilder.</Text>
          <Step n={1} title={p.blank ? 'Dort kopieren' : 'Hier kopieren'}>
            <Text style={para}>{p.blank ? 'Öffne Version B dort, wo deine Einträge stehen, zum Beispiel in Safari. Tippe da auf Einstellungen, „Daten übernehmen“ und „Alles kopieren“.' : 'Nimm von hier alles mit.'}</Text>
            {p.blank ? null : <PrimaryButton small label="Alles kopieren" onPress={copy} style={{ marginTop: 10 }} />}
          </Step>
          <Step n={2} title={p.blank ? 'Hier einfügen' : 'Dort einfügen'}>
            <Text style={para}>Fragt das iPhone oder iPad nach, tippe auf „Einsetzen“. Was dort schon steht, bleibt, und doppelt ist danach nichts.</Text>
            {p.blank ? <PrimaryButton small label={busy ? 'Wird übernommen …' : 'Einfügen'} disabled={busy} onPress={paste} style={{ marginTop: 10 }} /> : <TintButton label="Einfügen" onPress={paste} style={{ marginTop: 10, alignSelf: 'flex-start' }} />}
            {field ? <View style={{ marginTop: 10 }}><Field first label="Lange ins Feld tippen und „Einsetzen“ wählen" name="Kopierte Daten" value="" onChange={(v) => { if (v.trim()) take(v); }} placeholder="Hier einsetzen" maxLength={100_000_000} /></View> : null}
          </Step>
        </Card>
      ) : null}
      {shown ? <Card><Text accessibilityLiveRegion="polite" style={[T.body, { fontWeight: '600' }, shown.error ? red : ink]}>{shown.text}</Text>{!shown.error && !msg ? <PrimaryButton small label="Zur Startseite" onPress={p.onHome} style={{ marginTop: 10 }} /> : null}</Card> : null}
      <Card title={CAN_COPY ? 'Oder als Datei' : 'Als Datei'}>
        <Text style={para}>Dort, wo deine Einträge stehen, „Sicherung speichern“ und „In Dateien sichern“ wählen, am neuen Ort „Datei einlesen“.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {p.blank ? null : <TintButton label="Sicherung speichern" onPress={() => { setMsg(null); p.backup.onExport(); }} />}
          <TintButton label="Datei einlesen" onPress={() => { setMsg(null); p.backup.onImport(); }} />
        </View>
      </Card>
      {p.onSync ? (
        <Card title="Immer dasselbe auf allen Geräten">
          <Text style={para}>Mit dem Abgleich zeigen Handy, iPad und Laptop von selbst dasselbe, und ein neues Gerät holt sich alles mit einem Code.</Text>
          <TintButton label="Abgleich einrichten" onPress={p.onSync} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
        </Card>
      ) : null}
    </Screen>
  );
}
