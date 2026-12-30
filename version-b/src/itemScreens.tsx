// Bucketlist, Wunschliste und Buchliste.
import React, { useMemo, useState } from 'react';
import { Image, Linking, Platform, Pressable, Text, View } from 'react-native';
import { MAX_CENTS, cents, eur, euro, plural } from './logic';
import { LISTS, STATES, asLines, emptyItem, readLines, seriesOf, setState, sortItems, sums, takeOver, webLink, type Item, type ItemDraft, type Line, type ListId, type Series } from './collection';
import type { Plan } from './plans';
import { PICS, Picture, WHITE } from './pictures';
import { TITLE, gradient, type as T } from './theme';
import { Folder } from './areas';
import { Bar, BottomAction, Card, Check, Choice, DangerButton, Field, Glass, GlassButton, Grid, Icon, PrimaryButton, Screen, Sheet, Switch, TintButton, TopBar, useStyles, useRoom } from './ui';
import { QuickAdd } from './book';
import { DateField, dayText } from './when';
import { useShell } from './shellContext';

const HERO = { bucket: PICS.ballon, wunsch: PICS.geschenk, buch: PICS.buecher };
const COVERS = ['#0F4189,#1A60CC', '#3A2A5E,#6E4FA0', '#A3413F,#D98A6B', '#24505C,#4E8C93', '#153664,#406496', '#7B5A1E,#B99243', '#2F5136,#6B9468'];
const hash = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Buchdeckel: eigenes Foto oder ein schlichter Einband mit dem Titel. */
export function BookCover({ item, width, photo }: { item: Pick<Item, 'title' | 'by'>; width: number; photo?: string }) {
  // Der Titel soll auch bei langen Wörtern ohne Trennung passen. Auf kleinen Deckeln steht nur der Anfangsbuchstabe.
  const long = Math.max(...item.title.split(/[\s-]+/).map((x) => x.length), 1), size = Math.max(8, Math.min(width / 7.2, (width * 0.78) / (long * 0.56))), tiny = width < 60;
  return (
    <View aria-hidden style={{ width, height: width * 1.48, borderRadius: 5, borderTopRightRadius: 9, borderBottomRightRadius: 9, overflow: 'hidden', boxShadow: '0px 4px 10px rgba(9,28,63,0.28)' }}>
      {photo ? <Image source={{ uri: photo }} resizeMode="cover" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} /> : (
        <View style={[{ flex: 1, justifyContent: 'space-between', paddingVertical: width * 0.1, paddingLeft: width * 0.15, paddingRight: width * 0.07 }, gradient(`linear-gradient(150deg, ${COVERS[hash(item.title) % COVERS.length]})`)]}>
          <Text numberOfLines={tiny ? 1 : 5} style={{ fontFamily: TITLE, color: '#FFFFFF', fontSize: tiny ? width * 0.52 : size, lineHeight: tiny ? width * 0.7 : size * 1.22 }}>{tiny ? [...item.title.trim()][0]?.toUpperCase() : item.title}</Text>
          {item.by && !tiny ? <Text numberOfLines={2} style={{ color: 'rgba(255,255,255,0.88)', fontSize: size * 0.72, lineHeight: size * 0.95 }}>{item.by}</Text> : null}
        </View>
      )}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: width * 0.07, width: 1.5, backgroundColor: 'rgba(255,255,255,0.3)' }} />
    </View>
  );
}
const Stars = ({ n, size = 14 }: { n: number; size?: number }) => { const { t } = useStyles(); return n ? <View aria-hidden style={{ flexDirection: 'row', gap: 1 }}>{Array.from({ length: n }, (_, i) => <Icon key={i} name="star" size={size} color={t.accent} width={2.4} />)}</View> : null; };

/** null: nichts zu melden. Sonst der Fortschritt oder das Ergebnis der Cover-Suche. */
export type CoverState = { all: number; done: number } | { text: string } | null;

export function ItemsScreen(p: {
  list: ListId; items: Item[]; /** Eigene Listen, aus denen sich etwas übernehmen lässt. */ lists: Plan[]; photos: Record<string, string>; today: string; notice?: React.ReactNode;
  onBack: () => void; onOpen: (id: string) => void; onNew: () => void; onQuick: (text: string) => void; onTick: (id: string) => void; onImport: (rows: Line[]) => void;
  covers: CoverState; onCovers?: () => void; onStopCovers: () => void;
}) {
  const { t, ink, muted } = useStyles(), { inner } = useShell(), L = LISTS[p.list];
  const [many, setMany] = useState(false), [ask, setAsk] = useState(false);
  const bare = p.onCovers ? p.items.filter((i) => i.list === p.list && !i.img).length : 0, busy = !!p.covers && 'all' in p.covers;
  const all = useMemo(() => sortItems(p.items, p.list), [p.items, p.list]), n = sums(p.items, p.list, p.today);
  const open = all.filter((i) => i.state === 0), now = all.filter((i) => i.state === 1), done = all.filter((i) => i.state === 2);
  const series = useMemo(() => (p.list === 'buch' ? seriesOf(p.items) : []), [p.items, p.list]), single = open.filter((i) => !i.series.trim() || p.list !== 'buch');
  const year = p.today.slice(0, 4);
  let head: string, sub: string;
  if (!n.all) { head = L.empty; sub = L.hint; }
  else if (p.list === 'buch') { head = n.year ? `${plural(n.year, 'Buch', 'Bücher')} in ${year} gelesen.` : n.done ? `${plural(n.done, 'Buch', 'Bücher')} gelesen.` : `${plural(n.open, 'Buch wartet', 'Bücher warten')} auf dich.`; sub = [n.now ? `${n.now} liest du gerade` : '', open.length ? `${open.length} ${open.length === 1 ? 'steht' : 'stehen'} auf der Liste` : '', n.done > n.year && n.year ? `${n.done} insgesamt gelesen` : ''].filter(Boolean).join(', '); }
  else if (p.list === 'wunsch') { head = n.open ? `${plural(n.open, 'Wunsch', 'Wünsche')} offen.` : 'Alle Wünsche erfüllt!'; sub = n.money ? `Zusammen ${euro(n.money)}.` : ''; }
  else { head = `${n.done} von ${n.all} erlebt.`; sub = n.open ? 'Was kommt als Nächstes?' : 'Zeit für neue Träume!'; }

  const h2 = (text: string) => <Text accessibilityRole="header" style={[T.h1, ink, { fontSize: 22, lineHeight: 28, marginTop: 22, marginBottom: 2, marginHorizontal: 6 }]}>{text}</Text>;
  const info = (i: Item) => [i.by, i.series, i.price ? euro(i.price) : '', i.state === 2 && i.doneAt ? `${L.done} am ${dayText(i.doneAt, p.today)}` : ''].filter(Boolean).join(', ');
  const row = (i: Item) => {
    const photo = i.img ? p.photos[i.img] : undefined, reading = i.state === 1;
    return (
      <Glass key={i.id} radius={22} style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 6, paddingVertical: 8, minHeight: 64 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={[`${i.title} öffnen`, info(i)].filter(Boolean).join(', ')} onPress={() => p.onOpen(i.id)} style={({ pressed }) => [{ flex: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 14 }, pressed && { opacity: 0.6 }]}>
          {p.list === 'buch' ? <BookCover item={i} photo={photo} width={reading ? 74 : 44} /> : photo ? <View style={{ width: 60, height: 60, borderRadius: 14, overflow: 'hidden' }}><Image source={{ uri: photo }} resizeMode="cover" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} /></View> : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[T.body, ink, { fontSize: 16, fontWeight: '700' }, i.state === 2 && p.list !== 'bucket' && { opacity: 0.75 }]}>{i.title}</Text>
            {info(i) ? <Text style={[T.small, muted, T.num, { fontSize: 14 }]}>{info(i)}</Text> : null}
            {reading ? <Text style={[T.small, { color: t.accent, fontWeight: '700' }]}>Lese ich gerade</Text> : null}
            <Stars n={i.stars} />
          </View>
        </Pressable>
        <Check on={i.state === 2} label={`${i.title} ${L.tick}`} onPress={() => p.onTick(i.id)} />
      </Glass>
    );
  };
  // Wünsche als Bildkacheln.
  const cols = Math.max(2, Math.min(5, Math.floor((inner + 12) / 212))), tile = (inner - 12 * (cols - 1)) / cols;
  const wish = (i: Item) => {
    const photo = i.img ? p.photos[i.img] : undefined;
    return (
      <Glass key={i.id} radius={24} style={{ width: tile }}>
        <Pressable accessibilityRole="button" accessibilityLabel={[`${i.title} öffnen`, info(i)].filter(Boolean).join(', ')} onPress={() => p.onOpen(i.id)} style={({ pressed }) => pressed && { opacity: 0.7 }}>
          <View style={{ height: tile * 0.92, overflow: 'hidden' }}>
            {photo ? <Image source={{ uri: photo }} resizeMode="cover" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} /> : <View style={[{ flex: 1, alignItems: 'center', justifyContent: 'center' }, gradient(['linear-gradient(135deg, #B3CEF6, #C5EAF5)', 'linear-gradient(135deg, #C6D6FB, #B5CFF6)', 'linear-gradient(135deg, #C5EAF5, #A2C3F3)'][hash(i.title) % 3])]}><Icon name="gift" size={tile * 0.32} color="#114C9F" width={1.3} /></View>}
          </View>
        </Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 2, minHeight: 62, paddingVertical: 6 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={2} style={[ink, { fontSize: 15, lineHeight: 19, fontWeight: '700' }]}>{i.title}</Text>
            {i.price ? <Text style={[T.small, muted, T.num, { fontWeight: '600' }]}>{euro(i.price)}</Text> : null}
          </View>
          <Check on={false} label={`${i.title} ${L.tick}`} onPress={() => p.onTick(i.id)} />
        </View>
      </Glass>
    );
  };
  const room = useRoom(12);
  // Gelesene Bücher im Regal.
  const per = Math.max(3, Math.floor((inner - 24) / 104)), w = Math.min(92, (inner - 32) / per - 14), shelves = Array.from({ length: Math.ceil(done.length / per) }, (_, r) => done.slice(r * per, r * per + per));
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title={L.title} action={{ label: L.add, onPress: p.onNew }} />
        {p.notice}
        <Picture source={HERO[p.list]} height={inner >= 860 ? 260 : inner >= 640 ? 230 : 200} style={{ marginTop: 10, borderRadius: 32 }}>
          <Text accessibilityRole="header" style={[WHITE, { fontFamily: TITLE, fontSize: inner >= 640 ? 36 : 27, lineHeight: inner >= 640 ? 45 : 34 }]}>{head}</Text>
          {sub ? <Text style={[T.body, WHITE, T.num, { fontWeight: '600', marginTop: 2, maxWidth: 520 }]}>{sub}</Text> : null}
        </Picture>
        <View style={{ flexDirection: inner >= 560 ? 'row' : 'column', gap: 8, marginTop: 14 }}>
          <View style={{ flex: inner >= 560 ? 1 : undefined, minWidth: 0 }}><QuickAdd label={L.quick} placeholder={L.quick} onAdd={p.onQuick} /></View>
          <TintButton label="Mehrere auf einmal" onPress={() => setMany(true)} style={{ height: 48 }} />
          {bare && !busy ? <TintButton label={`Cover holen (${bare})`} onPress={() => setAsk(true)} style={{ height: 48 }} /> : null}
        </View>
        {p.onCovers && p.covers ? (
          <Glass radius={22} style={{ marginTop: 10, paddingHorizontal: 16, paddingVertical: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text accessibilityLiveRegion="polite" style={[T.body, ink, T.num, { flex: 1, fontWeight: '600' }]}>{'text' in p.covers ? p.covers.text : `Cover werden geholt: ${p.covers.done} von ${p.covers.all}`}</Text>
              <TintButton label={busy ? 'Anhalten' : 'Ok'} onPress={p.onStopCovers} />
            </View>
            {'all' in p.covers ? <Bar pct={(p.covers.done / p.covers.all) * 100} /> : null}
          </Glass>
        ) : null}
        {!n.all ? <View style={{ alignItems: 'center', paddingTop: 26 }}><Folder id={p.list} width={150} /></View> : null}
        {now.length ? <>{h2('Lese ich gerade')}<Grid min={300} max={3}>{now.slice(0, room).map(row)}</Grid></> : null}
        {series.length ? <>{h2('Meine Reihen')}<Grid min={300} max={3}>{series.map((s) => <SeriesCard key={s.key} s={s} photos={p.photos} onOpen={p.onOpen} onTick={p.onTick} />)}</Grid></> : null}
        {single.length ? <>{h2(p.list === 'buch' ? (series.length ? 'Einzelne Bücher' : 'Will ich lesen') : p.list === 'wunsch' ? 'Das hätte ich gern' : 'Das will ich erleben')}{p.list === 'wunsch' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 }}>{single.slice(0, room).map(wish)}</View> : <Grid min={300} max={3}>{single.slice(0, room).map(row)}</Grid>}</> : null}
        {done.length ? (
          <>
            {h2(L.done)}
            {p.list === 'buch' ? (
              <View style={{ marginTop: 10 }}>
                {shelves.slice(0, room).map((s, r) => (
                  <View key={r} style={{ marginBottom: 14 }}>
                    <View style={{ flexDirection: 'row', gap: 14, paddingHorizontal: 12, alignItems: 'flex-end' }}>
                      {s.map((i) => (
                        <Pressable key={i.id} accessibilityRole="button" accessibilityLabel={[`${i.title} öffnen`, i.by, i.stars ? `${i.stars} von 5 Sternen` : ''].filter(Boolean).join(', ')} onPress={() => p.onOpen(i.id)} style={({ pressed }) => [{ width: w, alignItems: 'center' }, pressed && { transform: [{ scale: 0.96 }] }]}>
                          <Stars n={i.stars} size={Math.min(13, w / 6.5)} />
                          <View style={{ height: 4 }} />
                          <BookCover item={i} photo={i.img ? p.photos[i.img] : undefined} width={w} />
                        </Pressable>
                      ))}
                    </View>
                    <View aria-hidden style={[{ height: 11, borderRadius: 4, boxShadow: '0px 6px 10px rgba(9,28,63,0.22)' }, gradient(t.wineGlass)]} />
                  </View>
                ))}
              </View>
            ) : <Grid min={300} max={3}>{done.slice(0, room).map(row)}</Grid>}
          </>
        ) : null}
      </Screen>
      <BottomAction><PrimaryButton label={L.add} onPress={p.onNew} /></BottomAction>
      {ask ? (
        <Sheet title="Cover holen" text={`Die App sucht für ${plural(bare, 'Buch', 'Bücher')} das Cover bei Open Library, einer freien Bibliothek im Internet. Dafür schickt sie nur Titel und Autor dorthin. Die Bilder werden auf diesem Gerät gespeichert und sind dann auch ohne Internet da.`} onClose={() => setAsk(false)}>
          <PrimaryButton label={`${bare} suchen`} onPress={() => { setAsk(false); p.onCovers?.(); }} />
          <GlassButton label="Abbrechen" onPress={() => setAsk(false)} />
        </Sheet>
      ) : null}
      {many ? <ManySheet {...p} onClose={() => setMany(false)} /> : null}
    </View>
  );
}

// Auf- oder zugeklappt bleibt, solange die App offen ist.
const folds = new Map<string, boolean>();
/** Eine Buchreihe zum Aufklappen. Angefangene Reihen sind von selbst offen. */
function SeriesCard({ s, photos, onOpen, onTick }: { s: Series; photos: Record<string, string>; onOpen: (id: string) => void; onTick: (id: string) => void }) {
  const { t, ink, muted } = useStyles();
  const pics = s.books.some((b) => b.img && photos[b.img]);
  const all = s.books.length, next = s.books.find((b) => b.state === 1) ?? s.books.find((b) => b.state === 0) ?? s.books[0];
  const [open, setOpen] = useState(() => folds.get(s.key) ?? ((s.done > 0 && s.done < all) || s.books.some((b) => b.state === 1)));
  const state = s.done === all ? (all === 1 ? 'Gelesen' : `Alle ${all} gelesen`) : `${s.done} von ${all} gelesen`;
  return (
    <Glass radius={22} style={{ marginTop: 10 }}>
      <Pressable role="button" aria-expanded={open} accessibilityLabel={[s.name, s.by, state].filter(Boolean).join(', ')} onPress={() => { folds.set(s.key, !open); setOpen(!open); }} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 12, paddingRight: 14, paddingVertical: 10 }, pressed && { opacity: 0.6 }]}>
        <BookCover item={next} photo={next.img ? photos[next.img] : undefined} width={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[T.body, ink, { fontSize: 16, fontWeight: '700' }]}>{s.name}</Text>
          {s.by ? <Text style={[T.small, muted, { fontSize: 14 }]}>{s.by}</Text> : null}
          <Text style={[T.small, T.num, s.done === all ? { color: t.accent } : ink, { fontWeight: '600', marginBottom: 2 }]}>{state}</Text>
          <Bar pct={(s.done / all) * 100} />
        </View>
        <View style={open && { transform: [{ rotate: '180deg' }] }}><Icon name="down" size={20} color={t.muted} /></View>
      </Pressable>
      {open ? s.books.map((b) => (
        <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginLeft: 16, paddingRight: 6, minHeight: 48, borderTopWidth: 1, borderTopColor: t.track }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${b.title} öffnen`} onPress={() => onOpen(b.id)} style={({ pressed }) => [{ flex: 1, minWidth: 0, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: pics ? 7 : 4 }, pressed && { opacity: 0.6 }]}>
            {pics ? <BookCover item={b} photo={b.img ? photos[b.img] : undefined} width={34} /> : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[T.body, ink, b.state === 2 && { opacity: 0.75 }]}>{b.title}</Text>
              {b.state === 1 ? <Text style={[T.small, { color: t.accent, fontWeight: '700' }]}>Lese ich gerade</Text> : null}
            </View>
          </Pressable>
          <Stars n={b.stars} size={11} />
          <Check on={b.state === 2} label={`${b.title} gelesen`} onPress={() => onTick(b.id)} />
        </View>
      )) : null}
    </Glass>
  );
}

/** Eine Liste aus den Notizen einfügen oder eine eigene Liste übernehmen. */
function ManySheet(p: { list: ListId; items: Item[]; lists: Plan[]; onImport: (rows: Line[]) => void; onClose: () => void }) {
  const { ink, muted } = useStyles(), L = LISTS[p.list];
  const [text, setText] = useState(''), [note, setNote] = useState('');
  const rows = useMemo(() => readLines(p.list, text), [p.list, text]), { added: add, filled } = useMemo(() => takeOver(p.items, p.list, rows), [p.items, p.list, rows]);
  const done = add.filter((r) => r.done).length, twice = rows.length - add.length, names = [...new Set(add.map((r) => r.series).filter(Boolean))], loose = add.filter((r) => !r.series).length;
  const clip = Platform.OS === 'web' && typeof navigator !== 'undefined' && !!navigator.clipboard?.readText;
  const paste = () => { setNote(''); navigator.clipboard.readText().then((v) => { if (v.trim()) setText(v.slice(0, 20000)); else setNote('In der Zwischenablage steht noch kein Text.'); }, () => setNote('Das hat nicht geklappt. Tippe lange in das Feld und wähle „Einfügen“.')); };
  const own = p.lists.filter((x) => x.kind === 'liste' && x.steps.length);
  return (
    <Sheet title="Mehrere auf einmal" text={`Kopiere deine Liste zum Beispiel aus den Notizen und füge sie hier ein. Jede Zeile wird ein Eintrag. Was dort abgehakt ist, gilt als ${L.tick}.${p.list === 'buch' ? ' Steht über den Büchern der Name der Reihe, bleiben sie zusammen.' : ''}`} onClose={p.onClose}>
      <Field first label="" name="Deine Liste" value={text} onChange={setText} multiline maxLength={20000} placeholder={L.paste} />
      {clip && !text.trim() ? <TintButton label="Kopierte Liste einfügen" onPress={paste} style={{ height: 48 }} /> : null}
      {note ? <Text accessibilityRole="alert" style={[T.small, ink, { marginHorizontal: 4 }]}>{note}</Text> : null}
      {own.length && !text.trim() ? (
        <View style={{ gap: 8 }}>
          <Text style={[T.small, muted, { fontWeight: '700', marginHorizontal: 4 }]}>Oder aus deinen Listen</Text>
          {own.slice(0, 6).map((x) => <TintButton key={x.id} label={`${x.title} (${x.steps.length})`} onPress={() => setText(asLines(x.steps))} />)}
        </View>
      ) : null}
      {rows.length ? <Text accessibilityLiveRegion="polite" style={[T.body, ink, { marginHorizontal: 4, fontWeight: '600' }]}>{[`${plural(add.length, 'neuer Eintrag', 'neue Einträge')}${names.length ? ` in ${plural(names.length, 'Reihe', 'Reihen')}` : ''}`, done ? `${done} davon ${L.tick}` : '', twice ? `${twice} ${twice === 1 ? 'steht' : 'stehen'} schon da` : '', filled ? `${filled} ${filled === 1 ? 'wird' : 'werden'} ergänzt` : ''].filter(Boolean).join(', ')}.</Text> : null}
      {names.length ? (
        <View style={{ marginHorizontal: 4, gap: 3 }}>
          {names.slice(0, 5).map((s) => { const own = add.filter((r) => r.series === s), n = own.filter((r) => r.done).length; return <Text key={s} numberOfLines={1} style={[T.small, muted]}>{s}: {plural(own.length, 'Buch', 'Bücher')}{n ? `, ${n} gelesen` : ''}</Text>; })}
          {names.length > 5 || loose ? <Text style={[T.small, muted]}>{[names.length > 5 ? `${plural(names.length - 5, 'weitere Reihe', 'weitere Reihen')}` : '', loose ? `${plural(loose, 'einzelnes Buch', 'einzelne Bücher')}` : ''].filter(Boolean).join(' und ')}</Text> : null}
        </View>
      ) : null}
      <PrimaryButton label={add.length ? `${add.length} übernehmen` : filled ? `${filled} ergänzen` : 'Übernehmen'} disabled={!add.length && !filled} onPress={() => { p.onImport(rows); p.onClose(); }} />
      <GlassButton label="Abbrechen" onPress={p.onClose} />
    </Sheet>
  );
}

export function ItemEditScreen(p: { list: ListId; item?: Item; /** Vorhandene Reihen zum Übernehmen. */ series: Series[]; photos: Record<string, string>; today: string; onPhoto: () => Promise<string | null>; /** Cover zur Auswahl. */ onLook?: (title: string, by: string) => Promise<string[]>; onCover: (data: string) => Promise<string>; onCancel: () => void; onSave: (d: ItemDraft) => void; onDelete?: () => void }) {
  const { t, ink, muted, red } = useStyles(), L = LISTS[p.list];
  const [d, setD] = useState<ItemDraft>(() => { const { id: _, t: __, ...rest } = p.item ?? { ...emptyItem(p.list), id: '', t: '' }; return rest; });
  const [price, setPrice] = useState(p.item?.price ? eur(p.item.price) : '');
  const [err, setErr] = useState(''), [part, setPart] = useState(p.item?.part ? String(p.item.part) : '');
  const like = d.series.trim().toLowerCase(), offer = like && !p.series.some((s) => s.key === like) ? p.series.filter((s) => s.key.includes(like)).slice(0, 3) : [];
  const set = (x: Partial<ItemDraft>) => setD((o) => ({ ...o, ...x }));
  const c = cents(price), bad = c < 0 || c > MAX_CENTS, url = webLink(d.link), badLink = !!d.link.trim() && !url, ok = !!d.title.trim() && !bad;
  const pick = () => { setErr(''); p.onPhoto().then((img) => { if (img) set({ img }); }).catch((e) => setErr(e instanceof Error ? e.message : 'Das Foto ließ sich nicht laden.')); };
  const photo = d.img ? p.photos[d.img] : undefined;
  const [found, setFound] = useState<string[] | 'wait' | null>(null);
  const look = () => {
    setErr(''); setFound('wait');
    p.onLook!(d.title.trim(), d.by.trim()).then((l) => { setFound(l.length ? l : null); if (!l.length) setErr('Dazu war kein Cover dabei. Prüf die Schreibweise oder nimm ein eigenes Bild.'); })
      .catch(() => { setFound(null); setErr('Open Library antwortet gerade nicht. Prüf dein Internet und versuch es später noch einmal.'); });
  };
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label={p.item ? 'Zurück' : 'Abbrechen'} onPress={p.onCancel} />} title={p.item ? L.one : L.add} />
        {p.list === 'buch' && d.title.trim() ? <View style={{ alignItems: 'center', paddingTop: 14 }}><BookCover item={d} width={120} photo={photo} /></View> : null}
        <Card>
          <Field first label={L.ask} name="Titel" value={d.title} onChange={(title) => set({ title })} placeholder={L.sample} />
          {p.list === 'buch' ? <Field label="Von wem?" name="Autor" value={d.by} onChange={(by) => set({ by })} placeholder="Autor oder Autorin" /> : null}
          {p.list === 'buch' ? <Field label="Reihe" value={d.series} onChange={(series) => set({ series })} placeholder="Nur, wenn es zu einer gehört" /> : null}
          {offer.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>{offer.map((s) => <TintButton key={s.key} label={s.name} onPress={() => set({ series: s.name, ...(d.by.trim() ? {} : { by: s.by }) })} />)}</View> : null}
          {p.list === 'buch' && like ? <Field label="Platz in der Reihe" value={part} onChange={(v) => setPart(v.replace(/\D/g, '').slice(0, 3))} placeholder="Am Ende" money /> : null}
          {p.list === 'wunsch' ? <Field label="Preis" value={price} onChange={setPrice} placeholder="0 €" money bad={bad} hint={bad ? 'Bitte prüfe den Betrag.' : undefined} /> : null}
          {p.list !== 'buch' ? <Field label="Link" value={d.link} onChange={(link) => set({ link })} placeholder="z. B. Seite des Shops" maxLength={2000} bad={badLink} hint={badLink ? 'Das sieht nicht nach einer Internetadresse aus.' : undefined} /> : null}
          {url && p.list !== 'buch' ? <TintButton label="Link öffnen" onPress={() => { Linking.openURL(url).catch(() => {}); }} style={{ marginTop: 10, alignSelf: 'flex-start' }} /> : null}
        </Card>
        <Card>
          {p.list === 'buch' ? <Choice first label="Stand" items={STATES} value={d.state} onChange={(s) => setD((o) => setState(o, s, p.today))} /> : <Switch label={p.list === 'wunsch' ? 'Schon gekauft' : 'Schon erlebt'} on={d.state === 2} onChange={(on) => setD((o) => setState(o, on ? 2 : 0, p.today))} />}
          {d.state === 2 ? <DateField label={`${L.done} am`} value={d.doneAt} today={p.today} none="Weiß ich nicht mehr" onChange={(doneAt) => set({ doneAt })} /> : null}
          {p.list === 'buch' && d.state > 0 ? (
            <>
              <Text style={[muted, { fontSize: 14, fontWeight: '600', marginHorizontal: 4, marginTop: 14 }]}>Wie gefällt es dir?</Text>
              <View role="radiogroup" aria-label="Sterne" style={{ flexDirection: 'row' }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Pressable key={n} role="radio" aria-checked={d.stars === n} accessibilityLabel={n === 1 ? '1 Stern' : `${n} Sterne`} onPress={() => set({ stars: d.stars === n ? 0 : n })} style={({ pressed }) => [{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
                    <Icon name="star" size={30} color={n <= d.stars ? t.accent : t.faint} width={n <= d.stars ? 2.8 : 1.6} />
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
        </Card>
        <Card title={p.list === 'buch' ? 'Foto vom Cover' : 'Bild'}>
          {photo && p.list !== 'buch' ? <Image source={{ uri: photo }} resizeMode="cover" accessibilityLabel="Ausgewähltes Bild" style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 18, marginTop: 8 }} /> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            {p.onLook && d.title.trim() ? <TintButton label={found === 'wait' ? 'Suche läuft …' : 'Cover suchen'} onPress={() => { if (found !== 'wait') look(); }} /> : null}
            <TintButton label={photo ? 'Anderes Bild' : 'Bild aussuchen'} onPress={pick} />
            {photo ? <TintButton label="Bild entfernen" onPress={() => set({ img: null })} /> : null}
          </View>
          {Array.isArray(found) ? (
            <>
              <Text style={[T.small, muted, { marginTop: 12, marginHorizontal: 4, fontWeight: '600' }]}>Tippe das passende an. Quelle: Open Library</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 }}>
                {found.map((x, i) => (
                  <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Cover ${i + 1} nehmen`} onPress={() => { setFound(null); p.onCover(x).then((img) => set({ img })); }} style={({ pressed }) => pressed && { transform: [{ scale: 0.96 }] }}>
                    <BookCover item={d} photo={x} width={84} />
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
          {err ? <Text accessibilityRole="alert" style={[T.small, red, { marginTop: 8, fontWeight: '600' }]}>{err}</Text> : null}
        </Card>
        <Card><Field first label="Notiz" value={d.note} onChange={(note) => set({ note })} multiline maxLength={3000} /></Card>
        {p.onDelete ? <DangerButton label={`${L.one} löschen`} onPress={p.onDelete} /> : null}
        {ok ? null : <Text style={[T.small, ink, { margin: 12 }]}>{bad ? '' : 'Es fehlt noch der Titel.'}</Text>}
      </Screen>
      <BottomAction><PrimaryButton label={p.item ? 'Änderung speichern' : L.add} solid disabled={!ok} onPress={() => ok && p.onSave({ ...d, title: d.title.trim(), by: d.by.trim(), series: p.list === 'buch' ? d.series.trim() : '', part: p.list === 'buch' && like ? +part || 0 : 0, note: d.note.trim(), link: d.link.trim(), price: p.list === 'wunsch' ? c : 0 })} /></BottomAction>
    </View>
  );
}
