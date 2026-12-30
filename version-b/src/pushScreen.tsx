// Mitteilungen: Dienst verbinden, auf jedem Gerät einschalten, auswählen, woran erinnert wird.
import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import type { Remind } from './calendar';
import { listing } from './logic';
import { whenText, type Message } from './messages';
import { pushCode, type PushTrouble } from './push';
import { isApple } from './pushStore';
import { SERVICES } from './services';
import type { GuardState } from './guard';
import type { PushInfo } from './usePush';
import { CAN_SHARE, copyText, deviceName, shareText } from './syncStore';
import { type as T } from './theme';
import { Card, DangerButton, Field, GlassButton, PrimaryButton, Screen, Sheet, Switch, TintButton, TopBar, useStyles } from './ui';

/** Legt den kleinen Dienst im eigenen Cloudflare-Konto an. Cloudflare nimmt dafür nur diesen Ordner, nicht den Dienst von Version A. HEAD steht für den Hauptzweig: Sein Name enthält einen Schrägstrich und wäre in der Adresse nicht vom Ordner zu unterscheiden. */
const DEPLOY = 'https://deploy.workers.cloudflare.com/?url=https://github.com/JannikMaurer/DaySell/tree/HEAD/version-b';
const HELP: Record<PushTrouble, string> = {
  offline: 'Der Dienst ist gerade nicht erreichbar. Prüf dein Internet.',
  adresse: 'Unter dieser Adresse läuft kein Mitteilungsdienst. Sie endet auf workers.dev. Kopiere sie noch einmal ganz.',
  fremd: 'Dieser Dienst gehört schon zu einem anderen Gerät. Kopiere dort unter „Mitteilungen“ den Code und füge ihn hier ein.',
  fehler: 'Das hat gerade nicht geklappt. Versuch es gleich noch einmal.',
};
const LATER = { offline: true, adresse: false, fremd: false, fehler: true };
const WHAT: { id: keyof Remind; label: string; hint: string }[] = [
  { id: 'eve', label: 'Termine am Abend vorher', hint: 'Um 18 Uhr, zum Beispiel „Morgen: Fahrschule um 16:30 Uhr“' },
  { id: 'hour', label: 'Termine 1 Stunde vorher', hint: 'Nur, wenn eine Uhrzeit dabeisteht' },
  { id: 'work', label: 'Ausbildung', hint: 'Wann Berufsschule und Arbeit anfangen und enden, Seminare und Prüfungen auch eine Woche vorher' },
  { id: 'tasks', label: 'To-Dos', hint: 'Zur Uhrzeit, sonst um 9 Uhr am selben Tag' },
  { id: 'bills', label: 'Rechnungen und Raten', hint: 'Um 9 Uhr, wenn sie fällig sind' },
  { id: 'timer', label: 'Timer', hint: '5 Minuten vorher und wenn die Zeit um ist, auf dem Gerät, auf dem er läuft' },
];

export function PushScreen({ push, guard, next, remind, today, synced, handed, notice, onRemind, onCalendar, onSync, onBack }: {
  push: PushInfo; /** Erinnern ohne Internet, nur an Handy und iPad. */ guard: { state: GuardState; onStart: () => void; onStop: () => void; note: boolean; onNote: (on: boolean) => void } | null; next: Message[]; remind: Remind; today: string; /** Mit Abgleich kennen die anderen Geräte den Dienst schon. */ synced: boolean; /** Etwas steht schon im iPhone-Kalender. */ handed: boolean; notice?: React.ReactNode;
  onRemind: (r: Remind) => void; onCalendar: () => void; onSync?: () => void; onBack: () => void;
}) {
  const { t, ink, muted, red } = useStyles();
  const [text, setText] = useState(''), [msg, setMsg] = useState<{ text: string; ok?: boolean } | null>(null), [wait, setWait] = useState(false), [ask, setAsk] = useState(false);
  const small = { fontSize: 14, lineHeight: 20 }, name = deviceName(), here = /iPhone|iPad|Handy|Tablet|Mac|Windows/.test(name) ? `diesem ${name}` : 'diesem Gerät';
  const p = (s: string) => <Text style={[T.small, muted, small, { marginTop: 4 }]}>{s}</Text>;
  const step = (n: number, title: string, children: React.ReactNode) => (
    <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
      <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: t.btn }}><Text style={[T.num, { color: t.btnText, fontSize: 14, fontWeight: '800' }]}>{n}</Text></View>
      <View style={{ flex: 1, minWidth: 0 }}><Text style={[T.body, ink, { fontWeight: '700', lineHeight: 26 }]}>{title}</Text>{children}</View>
    </View>
  );
  const run = async (job: () => Promise<'ok' | 'nein' | PushTrouble>, ok: string) => {
    setWait(true); setMsg(null);
    const r = await job();
    setWait(false);
    if (r === 'ok') { setText(''); if (ok) setMsg({ text: ok, ok: true }); } else setMsg({ text: r === 'nein' ? 'Ohne deine Erlaubnis darf der Planer sich nicht melden.' : HELP[r] });
  };
  const note = msg ? <Text accessibilityLiveRegion="polite" style={[T.small, msg.ok ? ink : red, small, { fontWeight: '600', marginTop: 12 }]}>{msg.text}</Text> : null;
  const { data } = push, others = data?.subs.filter((s) => s.id !== push.mine).map((s) => s.name) ?? [], names = [...new Set(others)];
  const trouble = push.trouble ? <Text accessibilityLiveRegion="polite" style={[T.small, LATER[push.trouble] ? muted : red, small, { marginTop: 8, fontWeight: '600' }]}>{HELP[push.trouble]}{push.trouble === 'offline' ? ' Was schon geplant ist, kommt trotzdem.' : ''}</Text> : null;

  const offline = guard && push.can === 'ja' && !push.blocked ? (
    <Card title="Auch ohne Internet">
      {guard.state === 'aus' ? p('Für längere Zeit ohne Netz, zum Beispiel im Flugzeug: Der Planer bleibt im Hintergrund wach und meldet sich selbst. Wisch ihn danach nicht weg.')
        : <Text accessibilityLiveRegion="polite" style={[T.small, ink, small, { fontWeight: '600', marginTop: 4 }]}>{guard.state === 'ruht' ? 'Gerade angehalten, zum Beispiel durch Musik oder einen Anruf.' : next.length ? `Läuft. Als Nächstes: ${whenText(next[0].at, today)}` : 'Läuft. Gerade steht nichts an.'}</Text>}
      {p('Das läuft wie eine Wiedergabe: Auf dem Sperrbildschirm steht, was als Nächstes kommt, andere Musik hält so lange an, und der Akku leert sich etwas schneller.')}
      {guard.state === 'ruht' ? <PrimaryButton small label="Weiter erinnern" onPress={guard.onStart} style={{ marginTop: 12 }} /> : null}
      {guard.state === 'aus' ? <PrimaryButton small label="Ohne Internet erinnern" onPress={guard.onStart} style={{ marginTop: 12 }} /> : <TintButton label="Ausschalten" onPress={guard.onStop} style={{ alignSelf: 'flex-start', marginTop: 12 }} />}
      {push.on ? <View style={{ marginTop: 14, marginHorizontal: -4 }}><Switch label="Zettel auf dem Sperrbildschirm" hint="Was heute noch ansteht, sobald du den Planer schließt. Ohne Ton." on={guard.note} onChange={guard.onNote} /></View> : null}
    </Card>
  ) : null;
  const calendar = (
    <Card title="Im iPhone-Kalender">
      {p(`Übergib Termine, To-Dos und Rechnungen an deinen iPhone-Kalender. Er erinnert dich auch ohne Internet, zum Beispiel im Flugzeug. Neue Einträge musst du jedes Mal wieder übergeben.${push.on ? ' Hast du Internet, meldet sich beides.' : ''}`)}
      <TintButton label="An den Kalender übergeben" onPress={onCalendar} style={{ alignSelf: 'flex-start', marginTop: 12 }} />
    </Card>
  );

  return (
    <Screen>
      <TopBar left={<GlassButton label="Zurück" onPress={onBack} />} title="Mitteilungen" />
      {notice}
      {!SERVICES && !guard ? (
        <Card title="Am Laptop noch ohne Mitteilungen">{p('Hier meldet sich Version B noch nicht von selbst. Was heute ansteht, siehst du auf der Startseite.')}</Card>
      ) : push.can !== 'ja' ? (
        <Card title={push.can === 'home' ? 'Erst auf den Home-Bildschirm' : push.can === 'alt' ? 'Dein Gerät braucht ein Update' : 'Dieser Browser kann das nicht'}>
          {p(push.can === 'home' ? 'iPhone und iPad erlauben Mitteilungen nur für Apps auf dem Home-Bildschirm. Tippe in Safari auf „Teilen“, dann auf „Zum Home-Bildschirm“, und öffne den Planer über das neue Symbol.'
            : push.can === 'alt' ? 'Mitteilungen gehen ab iOS 16.4. Das Update findest du in den Einstellungen unter „Allgemein“, „Softwareupdate“.' : 'Öffne den Planer in Chrome, Edge, Firefox oder Safari.')}
        </Card>
      ) : !data ? !SERVICES ? null : (
        <Card>
          <Text style={[T.body, ink, { fontWeight: '600' }]}>Der Planer meldet sich von selbst, auch wenn er zu ist.</Text>
          {p('Damit das geht, muss ein kleiner Dienst im Internet auf die Uhr schauen. Er läuft kostenlos in deinem eigenen Konto bei Cloudflare und bekommt nur Uhrzeiten und verschlüsselte Texte. Einrichten musst du ihn nur einmal.')}
          {step(1, 'Dienst anlegen', <>
            {p('Melde dich an oder leg ein kostenloses Konto an. Verbinde dann GitHub, nenn das neue Repository „planer-b-mitteilungen“, lass alles andere, wie es ist, und tippe ganz unten auf „Deploy“ oder „Create and deploy“. Am Laptop geht das am leichtesten.')}
            <TintButton label="Cloudflare öffnen" onPress={() => { Linking.openURL(DEPLOY).catch(() => {}); }} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
          </>)}
          {step(2, 'Adresse kopieren', p('Nach ein bis zwei Minuten zeigt Cloudflare eine Adresse, die auf workers.dev endet. Öffne sie und tippe auf „Adresse kopieren“. Kommt keine? Dann öffne bei Cloudflare einmal „Workers & Pages“ und versuch es noch einmal.'))}
          {step(3, 'Hier einfügen', <>
            <View style={{ marginTop: 8 }}><Field first label="" name="Adresse oder Code" value={text} onChange={(v) => { setText(v); setMsg(null); }} placeholder="https:// … workers.dev" maxLength={500} onSubmit={() => text.trim() && !wait && run(() => push.connect(text), '')} /></View>
            <PrimaryButton small label={wait ? 'Wird verbunden …' : 'Verbinden'} disabled={!text.trim() || wait} onPress={() => run(() => push.connect(text), '')} style={{ marginTop: 10 }} />
            {note}
          </>)}
        </Card>
      ) : push.on ? (
        <Card title={`Eingeschaltet auf ${here}`}>
          {p('Der Planer meldet sich, auch wenn er zu ist.')}
          {names.length ? <Text style={[T.small, ink, small, { fontWeight: '600', marginTop: 6 }]}>Auch eingeschaltet: {listing(names)}</Text> : null}
          {handed ? p('Was du an den iPhone-Kalender übergeben hast, meldet sich dort weiterhin. Lösch es dort, wenn du nichts doppelt möchtest.') : null}
          {trouble}
          <TintButton label={wait ? 'Wird geschickt …' : 'Probe-Mitteilung schicken'} onPress={() => { if (!wait) run(push.test, 'Geschickt. Sie kommt in ein paar Sekunden.'); }} style={{ alignSelf: 'flex-start', marginTop: 12 }} />
          {note}
          <Text accessibilityRole="header" style={[T.body, ink, { fontWeight: '700', marginTop: 18 }]}>Als Nächstes</Text>
          {next.length ? next.slice(0, 5).map((m) => (
            <View key={m.tag + m.at} style={{ paddingVertical: 6 }}>
              <Text style={[T.small, ink, { fontSize: 14, fontWeight: '600' }]}>{m.title}</Text>
              <Text style={[T.small, muted, T.num]}>{whenText(m.at, today)}</Text>
            </View>
          )) : p('Es steht gerade nichts an, woran ich dich erinnern kann.')}
        </Card>
      ) : (
        <Card title={`Auf ${here} einschalten`}>
          {push.blocked ? <Text style={[T.small, red, small, { fontWeight: '600', marginTop: 4 }]}>{isApple() ? 'Mitteilungen sind für den Planer gesperrt. Erlaube sie in den Einstellungen deines Geräts unter „Mitteilungen“ und öffne den Planer dann noch einmal.' : 'Mitteilungen sind für diese Seite gesperrt. Klicke auf das Symbol links neben der Adresse, erlaube Mitteilungen und lade die Seite neu.'}</Text>
            : <>{p('Dein Gerät fragt gleich, ob der Planer dir Mitteilungen schicken darf. Tippe auf „Erlauben“.')}<PrimaryButton label={wait ? 'Einen Moment …' : 'Mitteilungen einschalten'} disabled={wait} onPress={() => run(push.enable, '')} style={{ marginTop: 12 }} /></>}
          {names.length ? <Text style={[T.small, ink, small, { fontWeight: '600', marginTop: 10 }]}>Schon eingeschaltet: {listing(names)}</Text> : null}
          {trouble}{note}
        </Card>
      )}
      {data && push.can === 'ja' ? (
        <>
          {offline}
          <Card title="Woran erinnern?">
            <View style={{ gap: 10, marginTop: 8, marginHorizontal: -4 }}>{WHAT.map((w) => <Switch key={w.id} label={w.label} hint={w.hint} on={remind[w.id]} onChange={(on) => onRemind({ ...remind, [w.id]: on })} />)}</View>
          </Card>
          <Card title="Auf iPhone, iPad und Laptop">
            {synced ? p('Öffne den Planer auf dem anderen Gerät und tippe auch dort auf „Mitteilungen einschalten“. Mehr brauchst du nicht.') : (
              <>
                {p('Kopiere diesen Code und füge ihn auf dem anderen Gerät unter „Mitteilungen“ ein. Mit dem Abgleich geht das von selbst, und beide Geräte erinnern dich an dasselbe.')}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                  <TintButton label="Code kopieren" onPress={() => { copyText(pushCode(data)).then((ok) => { if (!ok) shareText(pushCode(data)); }); }} />
                  {CAN_SHARE ? <TintButton label="Code teilen" onPress={() => { shareText(pushCode(data)); }} /> : null}
                  {onSync ? <TintButton label="Abgleich einrichten" onPress={onSync} /> : null}
                </View>
              </>
            )}
          </Card>
          {calendar}
          {push.on ? <DangerButton label="Auf diesem Gerät ausschalten" onPress={() => { setMsg(null); push.disable(); }} /> : null}
          <DangerButton label="Dienst trennen" onPress={() => setAsk(true)} />
        </>
      ) : <>{offline}{calendar}</>}
      {ask ? (
        <Sheet title="Dienst trennen?" text="Dann kommt auf keinem deiner Geräte mehr eine Mitteilung. Deine Einträge bleiben. Mit der Adresse des Dienstes kannst du ihn jederzeit wieder verbinden." onClose={() => setAsk(false)}>
          <PrimaryButton label="Trennen" onPress={() => { setAsk(false); run(push.end, 'Getrennt.'); }} />
          <GlassButton small={false} label="Verbunden lassen" onPress={() => setAsk(false)} style={{ marginTop: 8 }} />
        </Sheet>
      ) : null}
    </Screen>
  );
}
