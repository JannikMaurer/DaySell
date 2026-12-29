// Reisen: großes Bild der nächsten Reise mit Countdown, alle Reisen als Bildkarten, dazu Budget, Packliste und Fotos.
import React, { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { MAX_CENTS, cents, euro, plural } from './logic';
import { COST_CATS, KINDS, countdown, progress, sortPlans, tripDates, tripMoney, type Plan } from './plans';
import { SCRIPT, SERIF, type as T } from './theme';
import { COVER_IMG, Countdown, Picture, WHITE, planImage } from './pictures';
import { Bar, BottomAction, Card, CheckRow, Choice, DangerButton, DeleteButton, Field, GlassButton, Grid, PrimaryButton, Ring, Screen, Sheet, Split, TintButton, TopBar, useStyles } from './ui';
import { useShell } from './shellContext';

const last = (x: Plan) => x.end ?? x.start;
const isOver = (x: Plan, today: string) => !!last(x) && last(x)! < today;
const money = (x: Plan) => { const m = tripMoney(x); return x.money ? (m.left >= 0 ? `noch ${euro(m.left)} von ${euro(x.money)}` : `${euro(-m.left)} über dem Budget`) : m.spent ? `${euro(m.spent)} ausgegeben` : ''; };
/** Weiße Taste auf einem Foto. */
const OnPicture = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [{ height: 44, borderRadius: 22, paddingHorizontal: 20, alignSelf: 'flex-start', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.94)' }, pressed && { opacity: 0.7 }]}><Text style={{ color: '#7A1446', fontSize: 15, fontWeight: '700' }}>{label}</Text></Pressable>
);

function TripCard({ x, photos, today, onPress }: { x: Plan; photos: Record<string, string>; today: string; onPress: () => void }) {
  const s = progress(x), when = tripDates(x, today), info = [when, countdown(x, today)].filter(Boolean).join(', ');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={[x.title, info, money(x)].filter(Boolean).join(', ')} onPress={onPress} style={({ pressed }) => [{ marginTop: 14 }, pressed && { opacity: 0.8 }]}>
      <Picture source={planImage(x, photos)!} height={220} top={x.steps.length && !isOver(x, today) ? <View style={{ alignSelf: 'flex-end', height: 28, borderRadius: 14, paddingHorizontal: 11, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.92)' }}><Text style={[T.num, { color: '#7A1446', fontSize: 13, fontWeight: '800' }]}>{s.pct} %</Text></View> : undefined}>
        <Text style={[WHITE, { fontFamily: SERIF, fontSize: 25, lineHeight: 31 }]}>{x.title}</Text>
        {info ? <Text style={[T.small, WHITE, T.num, { fontWeight: '600' }]}>{info}</Text> : null}
        {money(x) ? <Text style={[T.small, WHITE, T.num]}>{money(x)}</Text> : null}
      </Picture>
    </Pressable>
  );
}

export function TripsScreen(p: { plans: Plan[]; photos: Record<string, string>; today: string; notice?: React.ReactNode; onBack: () => void; onOpen: (id: string) => void; onNew: () => void }) {
  const { ink, muted, t } = useStyles(), { inner } = useShell(), big = inner >= 860, k = KINDS.reise;
  const list = sortPlans(p.plans, 'reise', p.today), open = list.filter((x) => !isOver(x, p.today)), past = list.filter((x) => isOver(x, p.today)).reverse();
  const next = open.find((x) => x.start) ?? open[0], rest = open.filter((x) => x !== next), s = next ? progress(next) : null, m = next ? tripMoney(next) : null;
  const away = !!next?.start && next.start <= p.today;
  const h2 = (text: string) => <Text accessibilityRole="header" style={[T.h1, ink, { fontSize: 24, lineHeight: 30, marginTop: 24, marginHorizontal: 6 }]}>{text}</Text>;
  const prep = next && s && m ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <Ring size={92} width={9} part={next.steps.length ? s.pct / 100 : 0}><Text style={[ink, T.num, { fontSize: 19, fontWeight: '800' }]}>{next.steps.length ? `${s.pct} %` : '–'}</Text></Ring>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.h2, ink]}>Vorbereitung</Text>
        <Text style={[T.body, muted]}>{next.steps.length ? `${s.done} von ${s.all} erledigt` : 'Noch keine Packliste'}</Text>
        {next.money || m.spent ? <Text style={[T.body, m.left < 0 && next.money ? { color: t.red } : ink, T.num, { fontWeight: '600', marginTop: 2 }]}>{money(next).replace(/^n/, 'N')}</Text> : null}
        {next.money ? <Bar pct={(m.spent / next.money) * 100} over={m.left < 0} /> : null}
      </View>
    </View>
  ) : null;
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title={k.title} action={{ label: k.add, onPress: p.onNew }} />
        {p.notice}
        {next ? (
          <>
            <Picture source={planImage(next, p.photos)!} height={big ? 430 : inner >= 640 ? 380 : 340} style={{ marginTop: 10, borderRadius: 32 }} top={<Text style={[WHITE, { fontFamily: SCRIPT, fontSize: big ? 48 : 38, lineHeight: big ? 64 : 52 }]}>{away ? 'Gerade unterwegs' : 'Nächstes Ziel'}</Text>}>
              <View style={{ flexDirection: big ? 'row' : 'column', alignItems: big ? 'flex-end' : 'stretch', gap: 18 }}>
                <View style={{ flex: big ? 1 : undefined, minWidth: 0 }}>
                  <Text accessibilityRole="header" style={[WHITE, { fontFamily: SERIF, fontSize: big ? 46 : 34, lineHeight: big ? 56 : 42 }]}>{next.title}</Text>
                  <Text style={[T.body, WHITE, T.num, { fontWeight: '600', marginBottom: 12 }]}>{[tripDates(next, p.today), away ? countdown(next, p.today) : ''].filter(Boolean).join(', ') || 'Noch ohne Datum'}</Text>
                  {next.start && !away ? <View style={{ marginBottom: 14 }}><Countdown day={next.start} size={inner < 320 ? 58 : 66} /></View> : null}
                  <OnPicture label="Reise öffnen" onPress={() => p.onOpen(next.id)} />
                </View>
                {big ? <View style={{ width: 380 }}><Card style={{ marginTop: 0, backgroundColor: t.dark ? 'rgba(50,14,36,0.9)' : 'rgba(255,248,251,0.9)' }}>{prep}</Card></View> : null}
              </View>
            </Picture>
            {big ? null : <Card>{prep}</Card>}
          </>
        ) : (
          <Picture source={COVER_IMG.palme} height={big ? 420 : 340} style={{ marginTop: 10, borderRadius: 32 }} top={<Text style={[WHITE, { fontFamily: SCRIPT, fontSize: 38, lineHeight: 52 }]}>Fernweh?</Text>}>
            <Text accessibilityRole="header" style={[WHITE, { fontFamily: SERIF, fontSize: 30, lineHeight: 38 }]}>{k.empty}</Text>
            <Text style={[T.body, WHITE, { marginTop: 6, marginBottom: 14, maxWidth: 420 }]}>{k.hint}</Text>
            <OnPicture label="Erste Reise planen" onPress={p.onNew} />
          </Picture>
        )}
        {rest.length ? <>{h2('Kommt noch')}<Grid min={250} max={Math.max(2, Math.min(4, rest.length))}>{rest.map((x) => <TripCard key={x.id} x={x} photos={p.photos} today={p.today} onPress={() => p.onOpen(x.id)} />)}</Grid></> : null}
        {past.length ? <>{h2('Schon erlebt')}<Grid min={250} max={Math.max(2, Math.min(4, past.length))}>{past.map((x) => <TripCard key={x.id} x={x} photos={p.photos} today={p.today} onPress={() => p.onOpen(x.id)} />)}</Grid></> : null}
        {list.length > 1 ? <Text style={[T.small, muted, T.num, { margin: 14 }]}>{plural(list.length, 'Reise', 'Reisen')}, zusammen {euro(list.reduce((a, x) => a + tripMoney(x).spent, 0))} ausgegeben.</Text> : null}
      </Screen>
      <BottomAction><PrimaryButton label={k.add} onPress={p.onNew} /></BottomAction>
    </View>
  );
}

export function TripScreen(p: {
  plan: Plan; photos: Record<string, string>; today: string; notice?: React.ReactNode; onBack: () => void; onEdit: () => void;
  onStep: (id: string) => void; onAdd: (text: string) => void; onRemove: (id: string) => void;
  onCost: (text: string, amount: number, cat: string) => void; onDropCost: (id: string) => void; onPhoto: () => Promise<void>; onDropPhoto: (id: string) => void; onCover: (id: string) => void;
}) {
  const { t, ink, muted, red } = useStyles(), { full, wide } = useShell();
  const x = p.plan, k = KINDS.reise, s = progress(x), m = tripMoney(x), away = !!x.start && x.start <= p.today;
  const [step, setStep] = useState('');
  const [what, setWhat] = useState('');
  const [amount, setAmount] = useState('');
  const [cat, setCat] = useState(COST_CATS[0]);
  const [err, setErr] = useState('');
  const [show, setShow] = useState<string | null>(null);
  const c = cents(amount), bad = c < 0 || c > MAX_CENTS, ok = c > 0 && !bad;
  const addStep = () => { if (!step.trim()) return; p.onAdd(step); setStep(''); };
  const addCost = () => { if (!ok) return; p.onCost(what.trim() || cat, c, cat); setWhat(''); setAmount(''); };
  // Ohne Warten aufrufen: Der Browser öffnet die Fotoauswahl nur direkt beim Tippen.
  const pick = () => { setErr(''); p.onPhoto().catch((e) => setErr(e instanceof Error ? e.message : 'Das Foto ließ sich nicht laden.')); };
  const pics = x.pics.filter((id) => p.photos[id]);
  return (
    <Screen full>
      <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} right={<GlassButton label="Ändern" onPress={p.onEdit} />} />
      {p.notice}
      <Picture source={planImage(x, p.photos)!} height={full >= 640 ? 360 : 300} style={{ marginTop: 12, borderRadius: 32 }}>
        <Text accessibilityRole="header" style={[WHITE, { fontFamily: SERIF, fontSize: wide ? 44 : 34, lineHeight: wide ? 54 : 42 }]}>{x.title}</Text>
        <Text style={[T.body, WHITE, T.num, { fontWeight: '600' }]}>{[tripDates(x, p.today), x.start && !away ? '' : countdown(x, p.today)].filter(Boolean).join(', ') || 'Noch ohne Datum'}</Text>
        {x.start && !away ? <View style={{ marginTop: 12 }}><Countdown day={x.start} size={full < 320 ? 58 : 66} /></View> : null}
      </Picture>
      {x.start ? <Text style={[T.small, muted, { marginTop: 8, marginHorizontal: 10 }]}>Steht auch im Kalender.</Text> : null}
      <Split
        width={full}
        left={
          <>
            <Card title={k.steps} right={x.steps.length ? <Text style={[T.body, muted, T.num]}>{s.done} von {s.all}</Text> : undefined}>
              {x.steps.length ? <View style={{ marginBottom: 4 }}><Bar pct={s.pct} /></View> : null}
              {x.steps.map((st, i) => (
                <View key={st.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ flex: 1, minWidth: 0 }}><CheckRow line={i > 0} on={st.done} label={st.text} onCheck={() => p.onStep(st.id)} /></View>
                  <DeleteButton label={`${st.text} löschen`} onPress={() => p.onRemove(st.id)} />
                </View>
              ))}
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 10 }}>
                <View style={{ flex: 1 }}><Field first label="" name="Neuer Eintrag" value={step} onChange={setStep} placeholder={k.step} onSubmit={addStep} maxLength={300} /></View>
                <TintButton label="Hinzufügen" onPress={addStep} style={{ height: 46 }} />
              </View>
            </Card>
            {x.note ? <Card title="Notiz"><Text selectable style={[T.body, ink, { marginTop: 4 }]}>{x.note}</Text></Card> : null}
          </>
        }
        right={
          <>
            <Card title="Reisebudget">
              {x.money ? (
                <>
                  <Text style={[m.left < 0 ? red : ink, T.num, { fontSize: 30, lineHeight: 38, fontWeight: '800', letterSpacing: -0.6, marginTop: 2 }]}>{m.left >= 0 ? `Noch ${euro(m.left)}` : `${euro(-m.left)} drüber`}</Text>
                  <Text style={[T.body, muted, T.num]}>{euro(m.spent)} von {euro(x.money)} ausgegeben</Text>
                  <Bar pct={(m.spent / x.money) * 100} over={m.left < 0} />
                </>
              ) : <Text style={[T.body, muted, T.num, { marginTop: 2 }]}>{m.spent ? `${euro(m.spent)} ausgegeben. ` : ''}Unter „Ändern“ legst du fest, wie viel die Reise kosten darf.</Text>}
              {m.cats.length ? <View style={{ marginTop: 10 }}>{m.cats.map((y) => (
                <View key={y.cat} style={{ marginTop: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}><Text style={[T.body, ink, { fontWeight: '600' }]}>{y.cat}</Text><Text style={[T.body, muted, T.num]}>{euro(y.sum)}</Text></View>
                  <Bar pct={(y.sum / m.spent) * 100} />
                </View>
              ))}</View> : null}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
                <View style={{ flex: 1.5, minWidth: 0 }}><Field first label="Wofür?" name="Wofür auf der Reise" value={what} onChange={setWhat} placeholder="z. B. Hotel" maxLength={100} /></View>
                <View style={{ flex: 1, minWidth: 0 }}><Field first label="Betrag" name="Betrag für die Reise" value={amount} onChange={setAmount} placeholder="0 €" money bad={bad} onSubmit={addCost} /></View>
              </View>
              <Choice label="Bereich" items={COST_CATS.map((id) => ({ id, label: id }))} value={cat} onChange={setCat} />
              <PrimaryButton small label="Ausgabe eintragen" disabled={!ok} onPress={addCost} style={{ marginTop: 12 }} />
              {x.costs.length ? <View style={{ marginTop: 10 }}>{x.costs.slice().reverse().map((y) => (
                <View key={y.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderTopWidth: 1, borderTopColor: t.track }}>
                  <View style={{ flex: 1, minWidth: 0 }}><Text style={[T.body, ink, { fontWeight: '600' }]}>{y.text}</Text>{y.text !== y.cat ? <Text style={[T.small, muted]}>{y.cat}</Text> : null}</View>
                  <Text style={[T.body, ink, T.num, { fontWeight: '600' }]}>{euro(y.amount)}</Text>
                  <DeleteButton label={`${y.text}, ${euro(y.amount)} löschen`} onPress={() => p.onDropCost(y.id)} />
                </View>
              ))}</View> : null}
              <Text style={[T.small, muted, { marginTop: 10 }]}>Zählt nur für diese Reise, nicht für dein Monatsbudget.</Text>
            </Card>
            <Card title="Fotos" right={<TintButton label="Foto" icon="+" onPress={pick} />}>
              {pics.length ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3, marginTop: 6 }}>
                  {pics.map((id, i) => (
                    <Pressable key={id} accessibilityRole="button" accessibilityLabel={`Foto ${i + 1} öffnen`} onPress={() => setShow(id)} style={({ pressed }) => [{ width: `${100 / 3}%`, padding: 3 }, pressed && { opacity: 0.7 }]}>
                      <View style={{ aspectRatio: 1, borderRadius: 14, overflow: 'hidden' }}><Image source={{ uri: p.photos[id] }} resizeMode="cover" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} /></View>
                    </Pressable>
                  ))}
                </View>
              ) : <Text style={[T.body, muted, { marginTop: 2 }]}>Sammle hier Ideen vorher und Erinnerungen danach. Die Fotos bleiben auf diesem Gerät.</Text>}
              {err ? <Text accessibilityRole="alert" style={[T.small, red, { marginTop: 8, fontWeight: '600' }]}>{err}</Text> : null}
            </Card>
          </>
        }
      />
      {show && p.photos[show] ? (
        <Sheet title={x.title} onClose={() => setShow(null)}>
          <Image source={{ uri: p.photos[show] }} resizeMode="contain" accessibilityLabel="Foto" style={{ width: '100%', height: 380, borderRadius: 18 }} />
          {show !== x.img ? <TintButton label="Als Titelbild nehmen" onPress={() => { p.onCover(show); setShow(null); }} /> : null}
          <DangerButton label="Foto löschen" onPress={() => { p.onDropPhoto(show); setShow(null); }} />
        </Sheet>
      ) : null}
    </Screen>
  );
}
