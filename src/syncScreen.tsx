// Abgleich einrichten und ansehen: erstes Gerät mit einem Schlüssel von GitHub, jedes weitere mit dem Geräte-Code.
import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { clock } from './calendar';
import { fmtDate, listing } from './logic';
import { type as T } from './theme';
import type { Trouble } from './syncEngine';
import type { SyncInfo } from './useSync';
import { CAN_SHARE, copyText, shareText } from './syncStore';
import { Card, DangerButton, Field, GlassButton, PrimaryButton, Screen, Segments, Sheet, TintButton, TopBar, useStyles } from './ui';

const TOKEN_PAGE = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: 'Mein Planer', description: 'Abgleich der Planer-App', expires_in: 'none', gists: 'write' })}`;
const HELP: Record<Trouble | 'leer', string> = {
  offline: 'GitHub ist gerade nicht erreichbar. Prüf dein Internet. Alles, was du einträgst, wird nachgeholt.',
  key: 'GitHub nimmt den Schlüssel nicht an. Vielleicht wurde er gelöscht oder nicht ganz kopiert. Hol dir bei GitHub einen neuen.',
  rights: 'Dem Schlüssel fehlt die Erlaubnis für „Gists“. Hol dir über „GitHub öffnen“ einen neuen, dort ist sie schon eingestellt.',
  gone: 'Der Abgleich ist auf GitHub nicht mehr da. Beende ihn hier und richte ihn neu ein. Deine Einträge bleiben auf dem Gerät.',
  code: 'Dieser Code passt nicht zu den Daten auf GitHub. Kopiere ihn noch einmal ganz vom anderen Gerät.',
  newer: 'Auf einem anderen Gerät läuft schon eine neuere Version der App. Schließ die App hier ganz und öffne sie neu.',
  full: 'Der Speicher auf diesem Gerät ist voll. Es wurde nichts überschrieben.',
  busy: 'GitHub braucht eine kurze Pause. Die App versucht es gleich noch einmal.',
  other: 'Das hat gerade nicht geklappt. Die App versucht es gleich noch einmal.',
  leer: 'Darin steckt kein Schlüssel und kein Geräte-Code. Kopiere ihn noch einmal ganz.',
};
/** „heute um 14:02 Uhr“ */
const when = (ms: number) => { const d = new Date(ms), n = new Date(); return `${d.toDateString() === n.toDateString() ? 'heute' : `am ${fmtDate(d.toISOString())}`} um ${clock(d.getHours() * 60 + d.getMinutes())} Uhr`; };

export function SyncScreen({ sync, notice, onBack }: { sync: SyncInfo; notice?: React.ReactNode; onBack: () => void }) {
  const { t, ink, muted, red } = useStyles();
  const [way, setWay] = useState<'first' | 'more'>('first'), [text, setText] = useState(''), [msg, setMsg] = useState<{ text: string; ok?: boolean } | null>(null);
  const [wait, setWait] = useState(false), [ask, setAsk] = useState<'new' | 'stop' | null>(null);
  const connect = async (force = false) => {
    setAsk(null); setWait(true); setMsg(null);
    const r = await sync.connect(text, force);
    setWait(false);
    if (r === 'da') return setAsk('new');
    if (r === 'ok') { setText(''); return; }
    setMsg({ text: HELP[r] });
  };
  const small = { fontSize: 14, lineHeight: 20 };
  const p = (s: string) => <Text style={[T.small, muted, small, { marginTop: 4 }]}>{s}</Text>;
  const step = (n: number, title: string, children: React.ReactNode) => (
    <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
      <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: t.btn }}><Text style={[T.num, { color: t.btnText, fontSize: 14, fontWeight: '800' }]}>{n}</Text></View>
      <View style={{ flex: 1, minWidth: 0 }}><Text style={[T.body, ink, { fontWeight: '700', lineHeight: 26 }]}>{title}</Text>{children}</View>
    </View>
  );
  const field = (label: string, placeholder: string) => (
    <>
      <View style={{ marginTop: 8 }}><Field first label="" name={label} value={text} onChange={(v) => { setText(v); setMsg(null); }} placeholder={placeholder} maxLength={2000} onSubmit={() => text.trim() && !wait && connect()} /></View>
      <PrimaryButton small label={wait ? 'Wird verbunden …' : 'Verbinden'} disabled={!text.trim() || wait} onPress={() => connect()} style={{ marginTop: 10 }} />
    </>
  );
  /** Schlüssel abgelaufen oder gelöscht: neuen einsetzen, ohne von vorn anzufangen. */
  const renew = sync.trouble === 'key' || sync.trouble === 'rights' || sync.trouble === 'code';
  const github = <TintButton label="GitHub öffnen" onPress={() => { Linking.openURL(TOKEN_PAGE).catch(() => {}); }} style={{ alignSelf: 'flex-start', marginTop: 10 }} />;
  const note = msg ? <Text accessibilityLiveRegion="polite" style={[T.small, msg.ok ? ink : red, small, { fontWeight: '600', marginTop: 12 }]}>{msg.text}</Text> : null;
  const other = sync.devices.filter((d) => d.id !== sync.device).map((d) => d.name), names = [...new Set(other)].map((n) => { const c = other.filter((x) => x === n).length; return c > 1 ? `${c}-mal ${n}` : n; });

  return (
    <Screen>
      <TopBar left={<GlassButton label="Zurück" onPress={onBack} />} title="Abgleich" />
      {notice}
      {sync.on ? (
        <>
          <Card title={sync.trouble ? 'Gerade nicht abgeglichen' : sync.at ? 'Auf allen Geräten gleich' : 'Wird zum ersten Mal abgeglichen …'}>
            {sync.trouble ? <Text accessibilityLiveRegion="polite" style={[T.small, sync.trouble === 'offline' || sync.trouble === 'busy' ? muted : red, small, { marginTop: 4 }]}>{HELP[sync.trouble]}</Text> : p('Was du hier einträgst, steht nach ein paar Sekunden auch auf deinen anderen Geräten, sobald dort die App offen ist.')}
            {sync.at ? <Text style={[T.small, ink, small, { fontWeight: '600', marginTop: 8 }]}>Zuletzt abgeglichen {when(sync.at)}</Text> : null}
            <Text style={[T.small, ink, small, { fontWeight: '600', marginTop: 2 }]}>{names.length ? `Verbunden mit ${listing(names)}` : 'Noch kein weiteres Gerät verbunden'}</Text>
            {renew ? (
              <View style={{ marginTop: 6 }}>
                {github}
                {field('Neuer Schlüssel oder Geräte-Code', 'github_pat_ …')}
                {note}
                {p('Danach kopierst du auf diesem Gerät den Geräte-Code und fügst ihn auf den anderen an derselben Stelle ein.')}
              </View>
            ) : null}
            <TintButton label={sync.busy ? 'Wird abgeglichen …' : 'Jetzt abgleichen'} onPress={() => { if (!sync.busy) sync.now(); }} style={{ alignSelf: 'flex-start', marginTop: 12 }} />
          </Card>
          <Card title="Weiteres Gerät dazunehmen">
            {step(1, 'Code kopieren', <>
              {p('Schick ihn nur an dich selbst, zum Beispiel über AirDrop oder in deine Notizen. Wer den Code hat, kann alles lesen.')}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                <PrimaryButton small label="Code kopieren" onPress={() => { copyText(sync.code).then((ok) => setMsg(ok ? { text: 'Code kopiert.', ok } : { text: 'Kopieren hat nicht geklappt. Nimm „Code teilen“.' })); }} style={{ flexGrow: 1 }} />
                {CAN_SHARE ? <GlassButton label="Code teilen" onPress={() => { shareText(sync.code); }} style={{ flexGrow: 1 }} /> : null}
              </View>
              {renew ? null : note}
            </>)}
            {step(2, 'App auf dem anderen Gerät öffnen', p('Dieselbe Adresse wie hier. Am iPad und iPhone am besten über das Symbol auf dem Home-Bildschirm.'))}
            {step(3, 'Code dort einfügen', p('Unter Einstellungen, „Abgleich einrichten“, „Weiteres Gerät“. Was dort schon steht, bleibt und kommt dazu.'))}
          </Card>
          <DangerButton label="Abgleich auf diesem Gerät beenden" onPress={() => setAsk('stop')} />
        </>
      ) : (
        <>
          <Card>
            <Text style={[T.body, ink, { fontWeight: '600' }]}>Handy, iPad und Laptop zeigen dann immer dasselbe.</Text>
            {p('Deine Daten liegen dafür verschlüsselt in deinem GitHub-Konto. Lesen können sie nur deine eigenen Geräte. Ohne Internet läuft alles weiter und wird später nachgeholt.')}
            <View style={{ marginTop: 14 }}><Segments label="Welches Gerät ist das?" items={[{ id: 'first', label: 'Erstes Gerät' }, { id: 'more', label: 'Weiteres Gerät' }]} value={way} onChange={(v) => { setWay(v); setText(''); setMsg(null); }} /></View>
            {way === 'first' ? (
              <>
                {step(1, 'Schlüssel bei GitHub holen', <>
                  {p('Melde dich an. Unter „Permissions“ muss „Gists“ mit „Read and write“ stehen. Tippe ganz unten auf „Generate token“, bestätige und kopiere den Schlüssel. Er fängt mit github_pat_ an.')}
                  {github}
                </>)}
                {step(2, 'Schlüssel hier einfügen', field('Schlüssel von GitHub', 'github_pat_ …'))}
              </>
            ) : (
              <>
                {step(1, 'Code vom ersten Gerät holen', p('Öffne dort Einstellungen, „Abgleich“ und tippe auf „Code kopieren“ oder „Code teilen“.'))}
                {step(2, 'Code hier einfügen', field('Geräte-Code', 'PLANER1 …'))}
                {p('Was auf diesem Gerät schon steht, bleibt und kommt zu allem anderen dazu. Doppelte Einträge fasst die App zusammen.')}
              </>
            )}
            {note}
          </Card>
        </>
      )}
      {ask === 'new' ? (
        <Sheet title="Es gibt schon einen Abgleich" text="In deinem GitHub-Konto liegt schon einer von einem anderen Gerät. Damit alles zusammenkommt, brauchst du hier den Geräte-Code von dort. Nur wenn du kein Gerät mehr hast, das verbunden ist, fang neu an." onClose={() => setAsk(null)}>
          <PrimaryButton label="Code eingeben" onPress={() => { setAsk(null); setWay('more'); setText(''); }} />
          <GlassButton small={false} label="Neu anfangen" onPress={() => connect(true)} style={{ marginTop: 8 }} />
        </Sheet>
      ) : null}
      {ask === 'stop' ? (
        <Sheet title="Abgleich beenden?" text="Alle Einträge bleiben auf diesem Gerät. Neues kommt dann nicht mehr auf den anderen an. Mit dem Geräte-Code kannst du es jederzeit wieder verbinden." onClose={() => setAsk(null)}>
          <PrimaryButton label="Beenden" onPress={() => { setAsk(null); sync.stop(); }} />
          <GlassButton small={false} label="Weiter abgleichen" onPress={() => setAsk(null)} style={{ marginTop: 8 }} />
        </Sheet>
      ) : null}
    </Screen>
  );
}
