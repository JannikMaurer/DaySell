// Ziele, Reisen, Projekte, Lernen, Challenges, Listen und das Vision Board.
import React, { useEffect, useState } from 'react';
import { Image, Pressable, Text, View, type ImageSourcePropType } from 'react-native';
import { MAX_CENTS, cents, eur, euro, plural } from './logic';
import { shortDay } from './calendar';
import { AREAS as LIFE, COVERS, KINDS, countdown, coverFor, isReached, progress, sortPlans, type Kind, type Plan, type PlanDraft, type Vision } from './plans';
import { Folder } from './areas';
import { Bouquet, type Flower, COVER_IMG, COVER_SMALL, PICS, Picture, WHITE } from './pictures';
import { useShell } from './shellContext';
import { SCRIPT, SERIF, gradient, type as T } from './theme';
import { Bar, BottomAction, Card, CheckRow, Choice, DangerButton, DeleteButton, Field, Glass, GlassButton, Grid, PrimaryButton, Screen, Sheet, TintButton, TopBar, useStyles } from './ui';
import { DateField, dayText } from './when';

export const span = (p: Plan, today: string) => (p.start ? dayText(p.start, today) + (p.end && p.end !== p.start ? ` bis ${dayText(p.end, today)}` : '') : p.end ? (p.kind === 'reise' ? dayText(p.end, today) : `bis ${dayText(p.end, today)}`) : '');
const status = (p: Plan) => {
  const s = progress(p);
  if (p.kind === 'challenge') return `${s.done} von ${s.all} Tagen`;
  return p.steps.length ? `${s.done} von ${s.all} ${p.kind === 'liste' ? 'abgehakt' : 'Schritten'}` : '';
};

/** Farbverlauf als Ersatz, solange kein Foto da ist. */
const SOFT = ['linear-gradient(135deg, #F7B7CF, #F9D3BE)', 'linear-gradient(135deg, #E5C2F1, #F7B9D0)', 'linear-gradient(135deg, #FBD6BF, #F3A7C4)'];

/* ---------------- Alle eines Bereichs ---------------- */
/** Bild oben auf jeder Seite, bei Zielen auch passend zum Lebensbereich. */
const HERO: Record<Exclude<Kind, 'projekt' | 'challenge' | 'liste'>, ImageSourcePropType> = { ziel: COVER_IMG.berge, reise: COVER_IMG.palme, lernen: PICS.bibliothek };
/** Hier stehen Blumen frei neben der Überschrift. */
const BLOOM: Partial<Record<Kind, Flower>> = { projekt: 'rosen', challenge: 'spinnenlilien', liste: 'lilie' };
const LIFE_IMG: Record<string, ImageSourcePropType> = { Persönlich: PICS.kirsche, Gesundheit: COVER_IMG.meer, Beruf: COVER_IMG.stadt, Finanzen: PICS.sparen, Familie: PICS.ballon, Reisen: COVER_IMG.palme, Lernen: PICS.bibliothek };

export function PlansScreen(p: { kind: Kind; plans: Plan[]; photos: Record<string, string>; today: string; notice?: React.ReactNode; onBack: () => void; onOpen: (id: string) => void; onNew: () => void }) {
  const { ink, muted } = useStyles(), { inner } = useShell(), big = inner >= 640, bloom = BLOOM[p.kind];
  const k = KINDS[p.kind], list = sortPlans(p.plans, p.kind, p.today), open = list.filter((x) => !isReached(x)), steps = open.flatMap((x) => x.steps), left = steps.filter((x) => !x.done).length;
  const many: Record<Kind, [string, string]> = { ziel: ['Ziel', 'Ziele'], reise: ['Reise', 'Reisen'], projekt: ['Projekt', 'Projekte'], lernen: ['Thema', 'Themen'], challenge: ['Challenge', 'Challenges'], liste: ['Liste', 'Listen'] };
  const head = !list.length ? k.empty : p.kind === 'liste' ? `${plural(list.length, ...many.liste)}.` : open.length ? `${plural(open.length, ...many[p.kind])} in Arbeit.` : 'Alles geschafft!';
  const sub = !list.length ? k.hint : [left ? `${plural(left, p.kind === 'liste' ? 'Eintrag' : 'Schritt', p.kind === 'liste' ? 'Einträge' : 'Schritte')} offen` : '', open.length && open.length < list.length ? `${list.length - open.length} schon geschafft` : ''].filter(Boolean).join(', ');
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title={k.title} action={{ label: k.add, onPress: p.onNew }} />
        {p.notice}
        {bloom ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: big ? 36 : 14, marginTop: 10, paddingHorizontal: 4 }}>
            <View style={{ flex: big ? undefined : 1, flexShrink: 1, minWidth: 0 }}>
              <Text accessibilityRole="header" style={[ink, { fontFamily: SERIF, fontSize: big ? 36 : 26, lineHeight: big ? 45 : 33 }]}>{head}</Text>
              {sub ? <Text style={[T.body, muted, T.num, { fontWeight: '600', marginTop: 4, maxWidth: 520 }]}>{sub}</Text> : null}
            </View>
            <Bouquet of={bloom} height={big ? 220 : 158} />
          </View>
        ) : (
          <Picture source={HERO[p.kind as keyof typeof HERO]} height={big ? 230 : list.length ? 170 : 220} style={{ marginTop: 10, borderRadius: 32 }}>
            <Text accessibilityRole="header" style={[WHITE, { fontFamily: SERIF, fontSize: big ? 36 : 27, lineHeight: big ? 45 : 34 }]}>{head}</Text>
            {sub ? <Text style={[T.body, WHITE, T.num, { fontWeight: '600', marginTop: 2, maxWidth: 520 }]}>{sub}</Text> : null}
          </Picture>
        )}
        {!list.length ? <View style={{ alignItems: 'center', paddingTop: 26 }}><Folder id={p.kind} width={150} /></View> : null}
        <Grid max={3} min={290}>{list.map((x) => {
          const s = progress(x), img = x.img ? p.photos[x.img] : undefined, info = [countdown(x, p.today), x.kind === 'ziel' ? x.area : '', status(x)].filter(Boolean).join(', ');
          return (
            <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={[x.title, info, s.pct ? `${s.pct} %` : ''].filter(Boolean).join(', ')} onPress={() => p.onOpen(x.id)} style={({ pressed }) => pressed && { opacity: 0.7 }}>
              <Glass style={{ marginTop: 12 }}>
                {img || x.kind === 'ziel' ? <View style={{ width: '100%', height: img || big ? 170 : 110 }}><Image source={img ? { uri: img } : LIFE_IMG[x.area]} resizeMode="cover" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} /></View> : null}
                <View style={{ padding: 16 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
                    <Text style={[T.h2, ink, { flex: 1 }]}>{x.title}</Text>
                    {x.kind !== 'liste' && (x.kind === 'challenge' || x.steps.length || x.done) ? <Text style={[ink, T.num, { fontSize: 16, fontWeight: '700' }]}>{s.pct} %</Text> : null}
                  </View>
                  {info ? <Text style={[T.small, muted, T.num, { fontSize: 14, marginTop: 2 }]}>{info}</Text> : null}
                  {x.kind === 'challenge' || x.steps.length || x.done ? <View style={{ marginTop: 4 }}><Bar pct={s.pct} /></View> : null}
                </View>
              </Glass>
            </Pressable>
          );
        })}</Grid>
      </Screen>
      <BottomAction><PrimaryButton label={k.add} onPress={p.onNew} /></BottomAction>
    </View>
  );
}

/* ---------------- Ansehen und abhaken ---------------- */
export function PlanScreen(p: {
  plan: Plan; photo?: string; today: string; notice?: React.ReactNode; onBack: () => void; onEdit: () => void;
  onStep: (id: string) => void; onAdd: (text: string) => void; onRemove: (id: string) => void; onTick: (n: number) => void; onDone: () => void;
}) {
  const { t, ink, muted } = useStyles();
  const [text, setText] = useState('');
  const x = p.plan, k = KINDS[x.kind], s = progress(x), left = countdown(x, p.today);
  const add = () => { if (!text.trim()) return; p.onAdd(text); setText(''); };
  const next = x.kind === 'challenge' ? Array.from({ length: x.days }, (_, i) => i + 1).find((n) => !x.ticks.includes(n)) : undefined;
  const facts = [span(x, p.today), left, x.kind === 'ziel' ? x.area : '', x.money ? `Budget ${euro(x.money)}` : ''].filter(Boolean);
  return (
    <Screen>
      <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} right={<GlassButton label="Ändern" onPress={p.onEdit} />} />
      {p.notice}
      {p.photo ? <Glass style={{ marginTop: 12 }}><Image source={{ uri: p.photo }} resizeMode="cover" accessibilityLabel={`Foto zu ${x.title}`} style={{ width: '100%', aspectRatio: 4 / 3 }} /></Glass> : null}
      <View style={{ paddingHorizontal: 6, paddingTop: 18 }}>
        <Text accessibilityRole="header" style={[T.h1, ink]}>{x.title}</Text>
        {facts.length ? <Text style={[T.body, muted, T.num, { marginTop: 4 }]}>{facts.join(', ')}</Text> : null}
        {(x.kind === 'reise' && x.start) || (x.kind !== 'reise' && x.end) ? <Text style={[T.small, muted, { marginTop: 2 }]}>Steht auch im Kalender.</Text> : null}
      </View>
      {x.kind === 'challenge' ? (
        <Card title={s.pct === 100 ? 'Geschafft!' : `${s.done} von ${s.all} Tagen`}>
          <View style={{ marginTop: 2 }}><Bar pct={s.pct} /></View>
          {next ? <PrimaryButton small label={`Tag ${next} abhaken`} onPress={() => p.onTick(next)} style={{ marginTop: 14 }} /> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, rowGap: 6 }}>
            {Array.from({ length: x.days }, (_, i) => i + 1).map((n) => {
              const on = x.ticks.includes(n);
              return (
                <Pressable key={n} role="checkbox" aria-checked={on} accessibilityLabel={`Tag ${n}`} onPress={() => p.onTick(n)} style={({ pressed }) => [{ width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
                  <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: on ? t.btn : t.tintEdge, backgroundColor: on ? t.btn : t.field }}>
                    <Text style={[T.num, { fontSize: 14, fontWeight: '700', color: on ? t.btnText : t.ink }]}>{n}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Card>
      ) : (
        <Card title={k.steps} right={x.steps.length ? <Text style={[T.body, muted, T.num]}>{s.done} von {s.all}</Text> : undefined}>
          {x.steps.length ? <View style={{ marginBottom: 4 }}><Bar pct={s.pct} /></View> : null}
          {x.steps.map((st, i) => (
            <View key={st.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1, minWidth: 0 }}><CheckRow line={i > 0} on={st.done} label={st.text} onCheck={() => p.onStep(st.id)} /></View>
              <DeleteButton label={`${st.text} löschen`} onPress={() => p.onRemove(st.id)} />
            </View>
          ))}
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 10 }}>
            <View style={{ flex: 1 }}><Field first label="" name={k.step.startsWith('z. B.') ? 'Neuer Eintrag' : k.step} value={text} onChange={setText} placeholder={k.step} onSubmit={add} maxLength={300} /></View>
            <TintButton label="Hinzufügen" onPress={add} style={{ height: 46 }} />
          </View>
          {!x.steps.length && x.kind !== 'liste' && x.kind !== 'reise' ? <PrimaryButton small label={x.done ? 'Wieder öffnen' : 'Als geschafft abhaken'} onPress={p.onDone} style={{ marginTop: 14 }} /> : null}
          {isReached(x) && x.kind !== 'liste' && x.kind !== 'reise' ? <Text style={[T.body, ink, { marginTop: 12, fontWeight: '700' }]}>Geschafft!</Text> : null}
        </Card>
      )}
      {x.note ? <Card title="Notiz"><Text selectable style={[T.body, ink, { marginTop: 4 }]}>{x.note}</Text></Card> : null}
    </Screen>
  );
}

/* ---------------- Anlegen und ändern ---------------- */
const LENGTHS = [7, 14, 21, 30, 66, 100];
export function PlanEditScreen(p: {
  kind: Kind; plan?: Plan; photos: Record<string, string>; today: string; onPhoto: () => Promise<string | null>; onCancel: () => void; onSave: (d: PlanDraft) => void; onDelete?: () => void;
}) {
  const { t, ink, red } = useStyles();
  const old = p.plan, k = KINDS[p.kind], trip = p.kind === 'reise';
  const [title, setTitle] = useState(old?.title ?? '');
  const [area, setArea] = useState(old?.area ?? LIFE[0]);
  const [start, setStart] = useState(old?.start ?? null);
  const [end, setEnd] = useState(old?.end ?? null);
  const [money, setMoney] = useState(old?.money ? eur(old.money) : '');
  const [days, setDays] = useState(String(old?.days || 30));
  const [note, setNote] = useState(old?.note ?? '');
  const [img, setImg] = useState<string | null>(old?.img ?? null);
  const [cover, setCover] = useState(old?.cover ?? '');
  const [err, setErr] = useState('');
  const amount = cents(money), n = parseInt(days, 10) || 0;
  const badMoney = amount < 0 || amount > MAX_CENTS, badDays = p.kind === 'challenge' && (n < 1 || n > 366);
  const ok = !!title.trim() && !badMoney && !badDays;
  // Ohne Warten aufrufen: Der Browser öffnet die Fotoauswahl nur direkt beim Tippen.
  const pick = () => { setErr(''); p.onPhoto().then((id) => { if (id) setImg(id); }).catch((e) => setErr(e instanceof Error ? e.message : 'Das Foto ließ sich nicht laden.')); };
  const save = () => ok && p.onSave({ kind: p.kind, title, area, start: trip ? start : null, end, money: trip ? amount : 0, note, img, cover: trip ? cover : '', days: p.kind === 'challenge' ? n : 0, steps: old?.steps ?? [] });
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Abbrechen" onPress={p.onCancel} />} title={old ? k.edit : k.add} />
        <Card>
          <Field first label={k.ask} name="Titel" value={title} onChange={setTitle} placeholder={k.sample} />
          {p.kind === 'ziel' ? <Choice label="Lebensbereich" items={LIFE.map((a) => ({ id: a, label: a }))} value={area} onChange={setArea} /> : null}
          {p.kind === 'challenge' ? (
            <>
              <Choice label="Wie viele Tage?" items={LENGTHS.map((x) => ({ id: x, label: String(x) }))} value={n} onChange={(x) => setDays(String(x))} />
              <Field label="Oder eine eigene Zahl" name="Anzahl Tage" value={days} onChange={(v) => setDays(v.replace(/\D/g, '').slice(0, 3))} money bad={badDays} hint={badDays ? 'Zwischen 1 und 366 Tagen.' : undefined} />
            </>
          ) : null}
        </Card>
        {p.kind !== 'liste' && p.kind !== 'challenge' ? (
          <Card>
            {trip ? <DateField label="Von" value={start} onChange={(d) => { setStart(d); if (d && end && end < d) setEnd(d); if (!d) setEnd(null); }} today={p.today} /> : null}
            {!trip || start ? <DateField label={trip ? 'Bis' : 'Bis wann'} value={end} min={trip ? start ?? undefined : undefined} onChange={setEnd} today={p.today} /> : null}
            {trip ? <Field label="Budget" value={money} onChange={setMoney} placeholder="0 €" money bad={badMoney} hint={badMoney ? 'Bitte prüfe den Betrag.' : undefined} /> : null}
          </Card>
        ) : null}
        {p.kind !== 'liste' ? (
          <Card title={trip ? 'Titelbild' : 'Foto'}>
            {img && p.photos[img] ? <Image source={{ uri: p.photos[img] }} resizeMode="cover" accessibilityLabel="Ausgewähltes Foto" style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 18, marginTop: 8 }} /> : null}
            {trip && !(img && p.photos[img]) ? (
              <View role="radiogroup" aria-label="Titelbild" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {COVERS.map((c) => {
                  const on = c.id === coverFor({ cover, title });
                  return (
                    <Pressable key={c.id} role="radio" aria-checked={on} accessibilityLabel={c.name} onPress={() => setCover(c.id)} style={({ pressed }) => [{ width: '23%', flexGrow: 1, aspectRatio: 1.35, borderRadius: 16, borderWidth: 3, borderColor: on ? t.accent : 'transparent', padding: 2 }, pressed && { opacity: 0.7 }]}>
                      <View style={{ flex: 1, borderRadius: 11, overflow: 'hidden' }}><Image source={COVER_SMALL[c.id]} resizeMode="cover" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} /></View>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              <TintButton label={img ? 'Anderes Foto' : trip ? 'Eigenes Foto' : 'Foto aussuchen'} onPress={pick} />
              {img ? <TintButton label="Foto entfernen" onPress={() => setImg(null)} /> : null}
            </View>
            {err ? <Text accessibilityRole="alert" style={[T.small, red, { marginTop: 8, fontWeight: '600' }]}>{err}</Text> : null}
          </Card>
        ) : null}
        <Card><Field first label="Notiz" value={note} onChange={setNote} multiline maxLength={3000} /></Card>
        {!old && p.kind !== 'challenge' ? <Text style={[T.small, ink, { margin: 12, marginBottom: 0 }]}>{p.kind === 'liste' ? 'Die Einträge legst du gleich danach an.' : 'Die Schritte legst du gleich danach an.'}</Text> : null}
        {p.onDelete ? <DangerButton label={`${k.one} löschen`} onPress={p.onDelete} /> : null}
      </Screen>
      <BottomAction><PrimaryButton label={old ? 'Änderung speichern' : k.add} solid disabled={!ok} onPress={save} /></BottomAction>
    </View>
  );
}

/* ---------------- Vision Board ---------------- */
export function VisionScreen(p: {
  items: Vision[]; photos: Record<string, string>; notice?: React.ReactNode; onBack: () => void; onPhoto: () => Promise<string | null>;
  onSave: (v: { id?: string; text: string; img: string | null }) => void; onDelete: (id: string) => void;
}) {
  const { ink, muted, red } = useStyles();
  const [edit, setEdit] = useState<{ id?: string; text: string; img: string | null } | null>(null);
  const [err, setErr] = useState('');
  const [ratio, setRatio] = useState<Record<string, number>>({});
  const { inner, page } = useShell(), n = inner >= 1000 ? 5 : inner >= 860 ? 4 : inner >= 600 ? 3 : 2, width = (inner - 10 * (n - 1)) / n;
  useEffect(() => {
    for (const v of p.items) {
      const uri = v.img && p.photos[v.img];
      if (uri && !ratio[v.img!]) Image.getSize(uri, (w, h) => setRatio((r) => ({ ...r, [v.img!]: Math.max(0.55, Math.min(1.8, w / h)) })), () => {});
    }
  }, [p.items, p.photos]);
  const pick = () => { setErr(''); p.onPhoto().then((id) => { if (id) setEdit((e) => ({ id: e?.id, text: e?.text ?? '', img: id })); }).catch((e) => setErr(e instanceof Error ? e.message : 'Das Foto ließ sich nicht laden.')); };
  // Spalten wie bei Pinterest: Das nächste Bild kommt immer dorthin, wo noch am meisten Platz ist.
  const cols: Vision[][] = Array.from({ length: n }, () => []), high = cols.map(() => 0);
  for (const v of p.items) {
    const c = high.indexOf(Math.min(...high));
    cols[c].push(v);
    high[c] += v.img ? width / (ratio[v.img] ?? 1) + (v.text ? 50 : 10) : 150;
  }
  return (
    <Screen>
      <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title="Vision Board" action={{ label: 'Bild', onPress: pick }} />
      {p.notice}
      {!p.items.length ? (
        <View style={{ alignItems: 'center', paddingTop: 26 }}>
          <Folder id="vision" width={170} />
          <Text accessibilityRole="header" style={[T.h1, ink, { textAlign: 'center', marginTop: 14 }]}>Wovon träumst du?</Text>
          <Text style={[T.body, muted, { textAlign: 'center', marginTop: 8, maxWidth: 320 }]}>Sammle hier Bilder und Sprüche. Deine Fotos bleiben auf diesem Gerät.</Text>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14, maxWidth: page ? 170 : undefined }}>
        {page ? null : <PrimaryButton small label="Bild dazu" onPress={pick} style={{ flex: 1 }} />}
        <GlassButton label="Spruch dazu" onPress={() => { setErr(''); setEdit({ text: '', img: null }); }} style={{ flex: 1 }} />
      </View>
      {err ? <Text accessibilityRole="alert" style={[T.small, red, { margin: 8, fontWeight: '600' }]}>{err}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        {cols.map((list, c) => (
          <View key={c} style={{ flex: 1, gap: 10 }}>
            {list.map((v) => {
              const uri = v.img ? p.photos[v.img] : undefined;
              return (
                <Pressable key={v.id} accessibilityRole="button" accessibilityLabel={`${v.text || 'Bild'}, bearbeiten`} onPress={() => { setErr(''); setEdit({ id: v.id, text: v.text, img: v.img }); }} style={({ pressed }) => pressed && { opacity: 0.7 }}>
                  <Glass radius={22}>
                    {uri ? <Image source={{ uri }} resizeMode="cover" accessibilityIgnoresInvertColors style={{ width: '100%', aspectRatio: ratio[v.img!] ?? 1 }} /> : null}
                    {v.text ? (uri
                      ? <Text style={[T.small, ink, { padding: 12, paddingTop: 8, fontWeight: '600' }]}>{v.text}</Text>
                      : <View style={[{ minHeight: 140, padding: 16, justifyContent: 'center' }, gradient(SOFT[v.id.charCodeAt(v.id.length - 1) % 3])]}><Text style={{ fontFamily: SCRIPT, fontSize: v.text.length > 60 ? 20 : 26, lineHeight: v.text.length > 60 ? 27 : 34, textAlign: 'center', color: '#4A0D2E' }}>{v.text}</Text></View>) : null}
                  </Glass>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      {edit ? (
        <Sheet title={edit.id ? 'Bearbeiten' : edit.img ? 'Neues Bild' : 'Neuer Spruch'} onClose={() => setEdit(null)}>
          {edit.img && p.photos[edit.img] ? <Image source={{ uri: p.photos[edit.img] }} resizeMode="cover" accessibilityLabel="Ausgewähltes Bild" style={{ width: '100%', height: 200, borderRadius: 18 }} /> : null}
          <Field first label={edit.img ? 'Text dazu, wenn du magst' : 'Dein Spruch'} name="Text" value={edit.text} onChange={(text) => setEdit({ ...edit, text })} multiline={!edit.img} maxLength={300} placeholder={edit.img ? 'z. B. Meine erste Wohnung' : 'z. B. 2027 wird mein Jahr'} />
          <PrimaryButton label="Speichern" disabled={!edit.img && !edit.text.trim()} onPress={() => { p.onSave(edit); setEdit(null); }} />
          {edit.id ? <DangerButton label="Löschen" onPress={() => { p.onDelete(edit.id!); setEdit(null); }} /> : <TintButton label="Abbrechen" onPress={() => setEdit(null)} />}
        </Sheet>
      ) : null}
    </Screen>
  );
}
