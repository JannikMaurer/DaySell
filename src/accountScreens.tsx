// Konten: Übersicht, ein Konto mit seinen Buchungen, anlegen und ändern.
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { MAX_CENTS, MONTHS, cents, dayLabel, envName, eur, euro, longDay, mkey, plural, type Entry, type Settings } from './logic';
import { BANKS, COLORS, NO_ACCOUNT, counts, flow, flowAll, freeColor, linesOf, newest, type Account, type Line, type Move } from './accounts';
import type { CatId } from './calendar';
import { sinceText, type Booking, type Kind } from './entryScreen';
import { type as T } from './theme';
import { BottomAction, Card, DangerButton, Field, Glass, GlassButton, Grid, Headline, Icon, MonthNav, PrimaryButton, Screen, Split, Switch, TintButton, TopBar, useStyles } from './ui';
import { useShell } from './shellContext';

export const signed = (c: number) => (c > 0 ? '+' : '') + euro(c);
const nameOf = (list: Account[], id: string | undefined) => list.find((a) => a.id === id)?.name ?? '';

/** Farbiger Kreis mit dem Anfangsbuchstaben. */
function Badge({ name, color, size = 38 }: { name: string; color: CatId; size?: number }) {
  const { t, ink } = useStyles();
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: t.cat[color] + (t.dark ? '55' : '2E'), borderWidth: 2, borderColor: t.cat[color] }}>
      <Text style={[ink, { fontSize: size * 0.42, lineHeight: size * 0.54, fontWeight: '800' }]}>{name.trim().slice(0, 1).toUpperCase() || '?'}</Text>
    </View>
  );
}
/** Eine Zeile je Konto mit dem Stand. */
export function AccountRow({ a, value, sub, line, onPress }: { a: Account; value: number; sub?: string; line?: boolean; onPress: () => void }) {
  const { t, ink, muted, red } = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${a.name}, ${euro(value)}`} onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 6 }, line && { borderTopWidth: 1, borderTopColor: t.track }, pressed && { opacity: 0.6 }]}>
      <Badge name={a.name} color={a.color} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.body, ink, { fontWeight: '600' }]}>{a.name}</Text>
        {sub ? <Text style={[T.small, muted, T.num]}>{sub}</Text> : null}
      </View>
      <Text style={[T.body, T.num, value < 0 ? red : ink, { fontSize: 17, fontWeight: '700' }]}>{euro(value)}</Text>
    </Pressable>
  );
}
const lineTitle = (l: Line, accounts: Account[], s: Settings) => l.what || (l.other ? `${l.amount > 0 ? 'Von' : 'An'} ${nameOf(accounts, l.other)}` : l.entry ? envName(s, l.entry.env) : l.amount > 0 ? 'Einnahme' : 'Ausgabe');
function LineRow({ l, accounts, settings, sub, onPress }: { l: Line; accounts: Account[]; settings: Settings; /** Angabe davor, zum Beispiel das Konto. */ sub?: string; onPress: () => void }) {
  const { t, ink, muted } = useStyles();
  const title = lineTitle(l, accounts, settings), kind = l.other ? (l.what ? `Umbuchung ${l.amount > 0 ? 'von' : 'an'} ${nameOf(accounts, l.other)}` : 'Umbuchung') : l.entry ? envName(settings, l.entry.env) : l.move?.id.includes('@') ? 'Rechnung' : l.amount > 0 ? 'Einnahme' : 'Ohne Umschlag';
  const info = [sub, kind].filter((x) => x && x !== title).join(', ');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${signed(l.amount)}, bearbeiten`} onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingVertical: 8, borderTopWidth: 1, borderTopColor: t.track }, pressed && { opacity: 0.6 }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.body, ink, { fontWeight: '600' }]}>{title}</Text>
        {info ? <Text style={[T.small, muted]}>{info}</Text> : null}
      </View>
      <Text style={[T.body, T.num, l.amount > 0 ? { color: t.dark ? '#8FE0A6' : '#1F6B3A' } : ink, { fontWeight: '700' }]}>{signed(l.amount)}</Text>
    </Pressable>
  );
}
export function BookButtons({ many, onBook, style }: { /** Mehr als ein Konto: Umbuchen geht. */ many: boolean; onBook: (k: Kind) => void; style?: object }) {
  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, style]}>
      <PrimaryButton small label="Einnahme" onPress={() => onBook('in')} style={{ flexGrow: 1 }} />
      <PrimaryButton small label="Ausgabe" onPress={() => onBook('out')} style={{ flexGrow: 1 }} />
      {many ? <GlassButton label="Umbuchen" onPress={() => onBook('swap')} style={{ flexGrow: 1 }} /> : null}
    </View>
  );
}
const bookingOf = (l: Line): Booking => (l.entry ? { entry: l.entry } : { move: l.move! });
const flowText = (f: { in: number; out: number }, month: string) => (f.in || f.out ? `${MONTHS[+month.slice(5, 7) - 1]}: ${euro(f.in)} rein, ${euro(f.out)} raus` : `Im ${MONTHS[+month.slice(5, 7) - 1]} noch nichts gebucht`);

/** Dasselbe kurz, für die Zeile eines Kontos. */
const flowShort = (f: { in: number; out: number }, month: string) => `${[f.in ? signed(f.in) : '', f.out ? signed(-f.out) : ''].filter(Boolean).join(', ')} im ${MONTHS[+month.slice(5, 7) - 1]}`;

/** Fragt einmal für alle Rechnungen zusammen, von welchem Konto sie abgehen. */
export function AssignCard({ accounts, count, onAssign }: { accounts: Account[]; count: number; onAssign: (acc: string) => void }) {
  const { muted } = useStyles();
  if (!accounts.length || !count) return null;
  return (
    <Card title="Von welchem Konto gehen deine Rechnungen ab?">
      <Text style={[T.body, muted, { marginTop: 4 }]}>{count === 1 ? 'Eine Rechnung hat' : `${count} Rechnungen haben`} noch kein Konto. Hakst du sie später als bezahlt ab, geht der Betrag dort ab. Bei jeder Rechnung kannst du es einzeln ändern.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {accounts.map((a) => <TintButton key={a.id} label={a.name} onPress={() => onAssign(a.id)} />)}
        <TintButton label="Kein Konto" onPress={() => onAssign(NO_ACCOUNT)} />
      </View>
    </Card>
  );
}

/** Karte für die Finanz-Übersicht. */
export function AccountsCard(p: { accounts: Account[]; moves: Move[]; entries: Entry[]; balance: Record<string, number>; month: string; onAll: () => void; onOpen: (id: string) => void; onBook: (k: Kind) => void; onNew: () => void }) {
  const { ink, muted, red } = useStyles();
  const sum = p.accounts.reduce((a, x) => a + p.balance[x.id], 0);
  if (!p.accounts.length) return (
    <Card title="Konten">
      <Text style={[T.body, muted, { marginTop: 4 }]}>Trag ein, was auf deinen Konten ist, jedes mit seinem eigenen Stand. Einnahmen und Ausgaben rechnet die App dann mit.</Text>
      <PrimaryButton small label="Konto anlegen" onPress={p.onNew} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
    </Card>
  );
  return (
    <Card title="Konten" right={<TintButton label="Alle Buchungen" onPress={p.onAll} />}>
      <Text style={[T.num, sum < 0 ? red : ink, { fontSize: 28, lineHeight: 35, fontWeight: '800', letterSpacing: -0.6 }]}>{euro(sum)}</Text>
      <Text style={[T.small, muted, T.num, { marginBottom: 6 }]}>{flowText(flowAll(p.accounts, p.moves, p.entries, p.month), p.month)}</Text>
      {p.accounts.map((a) => <AccountRow key={a.id} a={a} value={p.balance[a.id]} line onPress={() => p.onOpen(a.id)} />)}
      <BookButtons many={false} onBook={p.onBook} style={{ marginTop: 10 }} />
    </Card>
  );
}

/* ---------------- Alle Konten ---------------- */
export function AccountsScreen(p: {
  settings: Settings; accounts: Account[]; moves: Move[]; entries: Entry[]; balance: Record<string, number>; today: string; notice?: React.ReactNode;
  onBack: () => void; onOpen: (id: string) => void; onNew: () => void; onBook: (k: Kind) => void; onEdit: (b: Booking) => void; /** Rechnungen, die noch kein Konto haben. */ open: number; onAssign: (acc: string) => void;
}) {
  const { muted } = useStyles(), { page } = useShell();
  const sum = p.accounts.reduce((a, x) => a + p.balance[x.id], 0), month = p.today.slice(0, 7);
  // Eine Umbuchung steht hier nur einmal, aus Sicht des Kontos, von dem sie kommt.
  const lines = newest(p.accounts.flatMap((a) => linesOf(a.id, p.moves, p.entries).filter((l) => !l.other || l.amount < 0).map((l) => ({ ...l, acc: a })))).slice(0, 12);
  const list = (
    <View>
      <Card style={{ paddingVertical: 6 }}>{p.accounts.map((a, i) => { const f = flow(linesOf(a.id, p.moves, p.entries), month); return <AccountRow key={a.id} a={a} value={p.balance[a.id]} line={i > 0} sub={f.in || f.out ? flowShort(f, month) : `Stand vom ${sinceText(a, p.today)}`} onPress={() => p.onOpen(a.id)} />; })}</Card>
      <BookButtons many={p.accounts.length > 1} onBook={p.onBook} style={{ marginTop: 12 }} />
      <AssignCard accounts={p.accounts} count={p.open} onAssign={p.onAssign} />
    </View>
  );
  const recent = (
    <Card title="Letzte Buchungen">
      {lines.length ? <View style={{ marginTop: 8 }}>{lines.map((l) => <LineRow key={l.acc.id + l.key} l={l} accounts={p.accounts} settings={p.settings} sub={`${l.acc.name}, ${dayLabel(l.date)}`} onPress={() => p.onEdit(bookingOf(l))} />)}</View>
        : <Text style={[T.body, muted, { marginTop: 4 }]}>Noch nichts gebucht. Trag eine Einnahme oder Ausgabe ein, dann ändert sich der Stand von selbst.</Text>}
    </Card>
  );
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title="Konten" action={{ label: 'Konto', onPress: p.onNew }} />
        {p.notice}
        {p.accounts.length ? (
          <>
            <Headline head={sum < 0 ? `Zusammen ${euro(-sum)} im Minus.` : `Zusammen hast du ${euro(sum)}.`} over={sum < 0} sub={p.accounts.length > 1 ? `Auf ${plural(p.accounts.length, 'Konto', 'Konten')}. ${flowText(flowAll(p.accounts, p.moves, p.entries, month), month)}.` : undefined} />
            {page ? <Split from={680} left={list} right={recent} /> : <>{list}{recent}</>}
          </>
        ) : (
          <>
            <Headline head="Noch kein Konto." sub="Leg deine Konten an, zum Beispiel das bei deiner Bank, ein Sparkonto oder dein Bargeld. Jedes hat seinen eigenen Stand." />
            <View style={{ flexDirection: 'row' }}><PrimaryButton small label="Konto anlegen" onPress={p.onNew} style={{ marginTop: 16, marginLeft: 6 }} /></View>
          </>
        )}
        <Text style={[T.small, muted, { margin: 12 }]}>Die App ist nicht mit deiner Bank verbunden. Sie rechnet nur mit dem, was du einträgst.</Text>
      </Screen>
      {p.accounts.length ? <BottomAction><PrimaryButton label="Konto anlegen" onPress={p.onNew} /></BottomAction> : null}
    </View>
  );
}

/* ---------------- Ein Konto ---------------- */
export function AccountScreen(p: {
  account: Account; settings: Settings; accounts: Account[]; moves: Move[]; entries: Entry[]; balance: number; today: string; vy: number; vm: number; canNext: boolean; notice?: React.ReactNode;
  onPrev: () => void; onNext: () => void; onBack: () => void; onEdit: () => void; onBook: (k: Kind) => void; onLine: (b: Booking) => void;
}) {
  const { t, ink, muted, red } = useStyles();
  const a = p.account, all = linesOf(a.id, p.moves, p.entries), key = mkey(p.vy, p.vm), lines = newest(all.filter((l) => l.date.startsWith(key))), f = flow(lines, key);
  const days = [...new Set(lines.map((l) => l.date))], old = lines.some((l) => l.date <= p.today && !counts(a, l, p.today)), year = p.vy !== +p.today.slice(0, 4) ? ` ${p.vy}` : '';
  const head = (
    <View>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Badge name={a.name} color={a.color} size={46} />
          <Text accessibilityRole="header" style={[T.h2, ink, { flex: 1, minWidth: 0 }]}>{a.name}</Text>
        </View>
        <Text accessibilityLabel={`Kontostand ${euro(p.balance)}`} style={[T.num, p.balance < 0 ? red : ink, { fontSize: 36, lineHeight: 44, fontWeight: '800', letterSpacing: -1, marginTop: 8 }]}>{euro(p.balance)}</Text>
        <Text style={[T.small, muted, T.num, { fontSize: 14 }]}>Gerechnet ab deinem Stand vom {sinceText(a, p.today)}: {euro(a.start)}.</Text>
        <TintButton label="Kontostand anpassen" onPress={p.onEdit} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
      </Card>
      <BookButtons many={p.accounts.length > 1} onBook={p.onBook} style={{ marginTop: 12 }} />
    </View>
  );
  const month = (
    <View>
      <View style={{ alignItems: 'center', marginTop: 16 }}><MonthNav label={`${MONTHS[p.vm]}${year}`} minLabel={110} onPrev={p.onPrev} onNext={p.onNext} canNext={p.canNext} /></View>
      <Card>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {([['Rein', f.in], ['Raus', f.out]] as [string, number][]).map(([label, v]) => <View key={label} style={{ flex: 1, minWidth: 0 }}><Text style={[T.small, muted]}>{label}</Text><Text style={[T.num, ink, { fontSize: 19, lineHeight: 25, fontWeight: '800' }]}>{euro(v)}</Text></View>)}
        </View>
        {days.map((d) => (
          <View key={d}>
            <Text style={[T.small, muted, { fontWeight: '700', marginTop: 16, marginBottom: 4 }]}>{dayLabel(d) === 'heute' ? 'Heute' : dayLabel(d) === 'gestern' ? 'Gestern' : longDay(d)}</Text>
            {lines.filter((l) => l.date === d).map((l) => <LineRow key={l.key} l={l} accounts={p.accounts} settings={p.settings} onPress={() => p.onLine(bookingOf(l))} />)}
          </View>
        ))}
        {lines.length ? null : <Text style={[T.body, muted, { marginTop: 12 }]}>In diesem Monat ist auf dem Konto nichts eingetragen.</Text>}
        {old ? <Text style={[T.small, muted, { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: t.track }]}>Was vor deinem Stand vom {sinceText(a, p.today)} war, steckt darin schon und wird nicht noch einmal gerechnet.</Text> : null}
      </Card>
    </View>
  );
  return (
    <Screen>
      <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} right={<GlassButton label="Ändern" onPress={p.onEdit} />} />
      {p.notice}
      {head}
      {month}
    </Screen>
  );
}

/* ---------------- Anlegen und ändern ---------------- */
export function AccountEditScreen(p: { account?: Account; accounts: Account[]; balance: number; onCancel: () => void; /** start fehlt, wenn der Stand gleich geblieben ist. */ onSave: (a: { name: string; color: CatId; start?: number }) => void; onDelete?: () => void }) {
  const { t, muted } = useStyles();
  const [name, setName] = useState(p.account?.name ?? '');
  const [text, setText] = useState(p.account ? eur(Math.abs(p.balance)) : '');
  const [minus, setMinus] = useState(!!p.account && p.balance < 0);
  const [color, setColor] = useState<CatId>(p.account?.color ?? freeColor(p.accounts));
  // Ein getipptes Minus zählt auch, auf dem iPhone hat der Ziffernblock keins.
  const typed = cents(text.replace(/[−–]/g, '-')), below = minus || typed < 0, value = Math.abs(typed), start = below && value ? -value : value;
  const bad = value > MAX_CENTS || (!!text.trim() && !/\d/.test(text)), same = !!p.account && start === p.balance;
  const twin = p.accounts.some((a) => a.id !== p.account?.id && a.name.trim().toLowerCase() === name.trim().toLowerCase()), ok = !!name.trim() && !bad && !twin;
  const ideas = p.account || name.trim() ? [] : BANKS.filter((b) => !p.accounts.some((a) => a.name.trim().toLowerCase() === b.toLowerCase()));
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Abbrechen" onPress={p.onCancel} />} title={p.account ? 'Konto ändern' : 'Neues Konto'} />
        <Card>
          <Field first label="Wie heißt das Konto?" name="Name des Kontos" value={name} onChange={setName} placeholder="z. B. Sparkasse" maxLength={40} bad={twin} hint={twin ? 'Ein Konto mit diesem Namen gibt es schon.' : undefined} />
          {ideas.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>{ideas.map((b) => <TintButton key={b} label={b} onPress={() => setName(b)} />)}</View> : null}
          <Field label="Was ist gerade drauf?" name="Kontostand" value={text} onChange={setText} placeholder="0 €" money bad={bad} hint={bad ? 'Bitte prüfe den Betrag.' : !p.account ? 'Schau kurz in deine Banking-App und trag den Stand von heute ein.' : same ? 'Stimmt der Stand nicht mehr, trag hier den richtigen ein.' : `Ab jetzt wird von ${euro(start)} an weitergerechnet.`} />
          <View style={{ marginTop: 6 }}><Switch label="Das Konto ist im Minus" on={below} onChange={(on) => { setMinus(on); if (!on) setText(text.replace(/[-−–]/g, '')); }} /></View>
        </Card>
        <Card title="Farbe">
          <View role="radiogroup" aria-label="Farbe" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {COLORS.map((c) => (
              <Pressable key={c.id} role="radio" aria-checked={c.id === color} accessibilityLabel={c.label} onPress={() => setColor(c.id)} style={({ pressed }) => [{ width: 46, height: 46, borderRadius: 23, borderWidth: 3, borderColor: c.id === color ? t.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
                <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: t.cat[c.id], alignItems: 'center', justifyContent: 'center' }}>{c.id === color ? <Icon name="check" size={16} width={3} color={t.dark ? '#1D0915' : '#FFFFFF'} /> : null}</View>
              </Pressable>
            ))}
          </View>
        </Card>
        <Text style={[T.small, muted, { margin: 12 }]}>Bitte keine PIN und kein Passwort eintragen. Die App braucht nur einen Namen und den Betrag.</Text>
        {p.onDelete ? <DangerButton label="Konto löschen" onPress={p.onDelete} /> : null}
      </Screen>
      <BottomAction><PrimaryButton label={p.account ? 'Änderung speichern' : 'Konto speichern'} solid disabled={!ok} onPress={() => ok && p.onSave({ name: name.trim(), color, ...(same ? {} : { start }) })} /></BottomAction>
    </View>
  );
}
