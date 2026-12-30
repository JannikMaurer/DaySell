// Konten: Übersicht, ein Konto mit seinen Buchungen, anlegen und ändern.
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { MAX_CENTS, MONTHS, cents, dayLabel, envName, eur, euro, longDay, mkey, plural, type Entry, type Settings } from './logic';
import { BANKS, COLORS, NO_ACCOUNT, SUBS, counts, flow, flowAll, freeColor, legsOf, linesOf, nearName, newest, shortName, stopNames, stopsOf, subsOf, transfers, wayText, type Account, type Line, type Move, type Shown } from './accounts';
import type { CatId } from './calendar';
import type { Open } from './money';
import { sinceText, type Booking, type Kind } from './entryScreen';
import { type as T } from './theme';
import { BottomAction, Card, Choice, DangerButton, Field, Glass, GlassButton, Grid, Headline, Icon, MonthNav, PrimaryButton, Screen, Segments, Split, Switch, TintButton, TopBar, useStyles } from './ui';
import { useShell } from './shellContext';

export const signed = (c: number) => (c > 0 ? '+' : '') + euro(c);

/** Farbiger Kreis mit dem Anfangsbuchstaben. */
export function Badge({ name, color, size = 38 }: { name: string; color: CatId; size?: number }) {
  const { t, ink } = useStyles();
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: t.cat[color] + (t.dark ? '55' : '2E'), borderWidth: 2, borderColor: t.cat[color] }}>
      <Text style={[ink, { fontSize: size * 0.42, lineHeight: size * 0.54, fontWeight: '800' }]}>{name.trim().slice(0, 1).toUpperCase() || '?'}</Text>
    </View>
  );
}
/** Rechnet vor, was nach den fälligen Rechnungen auf einem Konto bleibt. Was erst später im Monat kommt, steht nur dabei. */
export function AfterBills({ balance, open, plain }: { balance: number; open?: Open; /** Der Kontostand steht schon darüber. */ plain?: boolean }) {
  const { t, ink, muted, red } = useStyles(), left = balance - (open?.sum ?? 0), later = open?.later ?? [], first = later[0]?.date;
  const row = (label: string, value: string, strong = false) => (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: strong ? 6 : 4 }}>
      <Text style={[T.body, strong ? ink : muted, { flex: 1 }, strong && { fontWeight: '700' }]}>{label}</Text>
      <Text style={[T.body, T.num, strong && left < 0 ? red : ink, { fontWeight: strong ? '800' : '600' }, strong && { fontSize: 19, lineHeight: 25 }]}>{value}</Text>
    </View>
  );
  return (
    <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: t.track }}>
      {plain ? null : row('Kontostand jetzt', euro(balance))}
      {open?.count ? row(open.count === 1 ? '1 fällige Rechnung' : `${open.count} fällige Rechnungen`, euro(-open.sum)) : null}
      {open?.count ? row(left < 0 ? 'Es fehlen' : 'Bleibt übrig', euro(Math.abs(left)), true) : null}
      {first ? <Text style={[T.small, muted, T.num, { marginTop: 6 }]}>{later.every((b) => b.date === first) ? 'Am' : 'Ab dem'} {+first.slice(8)}. {MONTHS[+first.slice(5, 7) - 1]} gehen noch {euro(later.reduce((a, b) => a + b.amount, 0))} ab.</Text> : null}
    </View>
  );
}
/** Eine Zeile je Konto mit dem Stand. small: Unterkonto unter seiner Bank, dort reicht der kurze Name. */
export function AccountRow({ a, value, sub, open, line, small, onPress }: { a: Shown; value: number; sub?: string; /** Rechnungen, die jetzt dran sind. */ open?: Open; line?: boolean; small?: boolean; onPress: () => void }) {
  const { t, ink, muted, red } = useStyles(), rest = open?.count ? `Nach Rechnungen ${euro(value - open.sum)}` : '';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={[a.name, euro(value), rest].filter(Boolean).join(', ')} onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: small ? 48 : 56, paddingVertical: small ? 4 : 6 }, line && { borderTopWidth: 1, borderTopColor: t.track }, pressed && { opacity: 0.6 }]}>
      {small ? null : <Badge name={a.name} color={a.color} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.body, ink, { fontWeight: '600' }]}>{small ? a.short : a.name}</Text>
        {sub ? <Text style={[T.small, muted, T.num]}>{sub}</Text> : null}
        {open?.count ? <Text style={[T.small, T.num, value < open.sum ? red : muted, value < open.sum && { fontWeight: '700' }]}>{rest}</Text> : null}
      </View>
      <Text style={[T.body, T.num, value < 0 ? red : ink, { fontSize: small ? 16 : 17, fontWeight: small ? '600' : '700' }]}>{euro(value)}</Text>
    </Pressable>
  );
}
/** Alle Konten, die Unterkonten eingerückt unter ihrer Bank. */
function AccountTree({ accounts, balance, open, first, info, onOpen }: { accounts: Shown[]; balance: Record<string, number>; open: Record<string, Open>; /** Ohne Linie darüber. */ first?: boolean; info?: (a: Shown) => string; onOpen: (id: string) => void }) {
  const { t, muted } = useStyles();
  return <>{accounts.filter((a) => !a.parent).map((a, i) => {
    const subs = subsOf(accounts, a.id);
    return (
      <View key={a.id} style={first && !i ? null : { borderTopWidth: 1, borderTopColor: t.track }}>
        <AccountRow a={a} value={balance[a.id]} sub={info?.(a)} open={open[a.id]} onPress={() => onOpen(a.id)} />
        {subs.length ? (
          <View style={{ marginLeft: 18, paddingLeft: 30, marginBottom: 10, borderLeftWidth: 2, borderLeftColor: t.cat[a.color] + '88' }}>
            {subs.map((x) => <AccountRow key={x.id} small line a={x} value={balance[x.id]} sub={info?.(x)} open={open[x.id]} onPress={() => onOpen(x.id)} />)}
            <Text style={[T.small, muted, T.num, { paddingTop: 6, borderTopWidth: 1, borderTopColor: t.track }]}>{a.name} zusammen {euro(balance[a.id] + subs.reduce((s, x) => s + balance[x.id], 0))}</Text>
          </View>
        ) : null}
      </View>
    );
  })}</>;
}
const lineTitle = (l: Line, seen: string, accounts: Shown[], s: Settings) => l.what || (l.other ? `${l.amount > 0 ? 'Von' : 'An'} ${nearName(accounts, l.other, seen)}` : l.entry ? envName(s, l.entry.env) : l.amount > 0 ? 'Einnahme' : 'Ausgabe');
/** Bei einer Überweisung über mehrere Konten: woher das Geld kam oder wohin es weitergeht. */
function onward(l: Line, seen: string, accounts: Shown[], moves: Move[]): string {
  const legs = l.move?.to ? legsOf(moves, l.move) : [];
  if (legs.length < 2) return '';
  const last = legs[legs.length - 1].to!, more = l.move!.to !== last;
  return more ? `dann weiter an ${nearName(accounts, last, seen)}` : `kommt von ${nearName(accounts, legs[0].acc, seen)}`;
}
function LineRow({ l, seen, accounts, moves, settings, sub, onPress }: { l: Line; /** Das Konto, auf dem man es sieht. */ seen: string; accounts: Shown[]; moves: Move[]; settings: Settings; /** Angabe davor, zum Beispiel das Konto. */ sub?: string; onPress: () => void }) {
  const { t, ink, muted } = useStyles();
  const title = lineTitle(l, seen, accounts, settings), kind = l.other ? (l.what ? `Umbuchung ${l.amount > 0 ? 'von' : 'an'} ${nearName(accounts, l.other, seen)}` : 'Umbuchung') : l.entry ? envName(settings, l.entry.env) : l.move?.id.includes('@') ? 'Rechnung' : l.amount > 0 ? 'Einnahme' : 'Ohne Umschlag';
  const info = [sub, kind, onward(l, seen, accounts, moves)].filter((x) => x && x !== title).join(', ');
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
/** Eine Umbuchung mit ihrem ganzen Weg. Zusammen gesehen wird das Geld weder mehr noch weniger, deshalb ohne Vorzeichen. */
function TransferRow({ legs, accounts, onPress }: { legs: Move[]; accounts: Shown[]; onPress: () => void }) {
  const { t, ink, muted } = useStyles();
  const stops = stopsOf(legs), names = stopNames(accounts, stops), x = legs[0], sum = euro(Math.abs(x.amount));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Umbuchung von ${names[0]}${names.slice(1, -1).map((n) => ` über ${n}`).join('')} an ${names[names.length - 1]}, ${sum}, bearbeiten`} onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingVertical: 8, borderTopWidth: 1, borderTopColor: t.track }, pressed && { opacity: 0.6 }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.body, ink, { fontWeight: '600' }]}>{wayText(accounts, stops)}</Text>
        <Text style={[T.small, muted]}>{[x.what, 'Umbuchung', dayLabel(x.date)].filter(Boolean).join(', ')}</Text>
      </View>
      <Text style={[T.body, T.num, ink, { fontWeight: '700' }]}>{sum}</Text>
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
const flowText = (f: { in: number; out: number }, month: string) => (f.in || f.out ? `${MONTHS[+month.slice(5, 7) - 1]}: ${euro(f.in)} rein, ${euro(f.out)} raus` : `Im ${MONTHS[+month.slice(5, 7) - 1]} noch keine Einnahmen und Ausgaben`);

/** Dasselbe kurz, für die Zeile eines Kontos. */
const flowShort = (f: { in: number; out: number }, month: string) => `${[f.in ? signed(f.in) : '', f.out ? signed(-f.out) : ''].filter(Boolean).join(', ')} im ${MONTHS[+month.slice(5, 7) - 1]}`;

/** Fragt einmal für alle Rechnungen zusammen, von welchem Konto sie abgehen. */
export function AssignCard({ accounts, count, onAssign }: { accounts: Account[];  count: number; onAssign: (acc: string) => void }) {
  const { muted } = useStyles();
  if (!accounts.length || !count) return null;
  return (
    <Card title="Von welchem Konto gehen deine Rechnungen ab?">
      <Text style={[T.body, muted, { marginTop: 4 }]}>{count === 1 ? 'Eine Rechnung hat' : `${count} Rechnungen haben`} noch kein Konto. Hakst du sie später als bezahlt ab, geht der Betrag dort ab. Im Budget kannst du es danach für jede einzeln ändern.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {accounts.filter((a) => !a.parent).map((a) => <TintButton key={a.id} label={a.name} onPress={() => onAssign(a.id)} />)}
        <TintButton label="Kein Konto" onPress={() => onAssign(NO_ACCOUNT)} />
      </View>
    </Card>
  );
}

/** Karte für die Finanz-Übersicht. */
export function AccountsCard(p: { accounts: Shown[]; moves: Move[]; entries: Entry[]; balance: Record<string, number>; due: Record<string, Open>; month: string; onAll: () => void; onOpen: (id: string) => void; onBook: (k: Kind) => void; onNew: () => void }) {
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
      <AccountTree accounts={p.accounts} balance={p.balance} open={p.due} onOpen={p.onOpen} />
      <BookButtons many={false} onBook={p.onBook} style={{ marginTop: 10 }} />
    </Card>
  );
}

/* ---------------- Alle Konten ---------------- */
export function AccountsScreen(p: {
  settings: Settings; accounts: Shown[]; moves: Move[]; entries: Entry[]; balance: Record<string, number>; /** Rechnungen, die diesen Monat noch offen sind, je Konto. */ due: Record<string, Open>; today: string; notice?: React.ReactNode;
  onBack: () => void; onOpen: (id: string) => void; onNew: () => void; onBook: (k: Kind) => void; onEdit: (b: Booking) => void; /** Rechnungen, die noch kein Konto haben. */ open: number; onAssign: (acc: string) => void;
}) {
  const { muted } = useStyles(), { page } = useShell();
  const sum = p.accounts.reduce((a, x) => a + p.balance[x.id], 0), month = p.today.slice(0, 7);
  const [only, setOnly] = useState<'all' | 'swap'>('all'), [max, setMax] = useState(12);
  // Eine Umbuchung steht hier nur einmal, mit ihrem ganzen Weg.
  const swaps = transfers(p.moves).map((legs) => ({ date: legs[0].date, t: legs[0].t, legs, line: null, acc: null }));
  const all = newest([...swaps, ...(only === 'swap' ? [] : p.accounts.flatMap((a) => linesOf(a.id, p.moves, p.entries).filter((l) => !l.other).map((l) => ({ date: l.date, t: l.t, legs: null, line: l, acc: a }))))]);
  const list = (
    <View>
      <Card style={{ paddingVertical: 6 }}><AccountTree first accounts={p.accounts} balance={p.balance} open={p.due} info={(a) => { const f = flow(linesOf(a.id, p.moves, p.entries), month); return f.in || f.out ? flowShort(f, month) : `Stand vom ${sinceText(a, p.today)}`; }} onOpen={p.onOpen} /></Card>
      <BookButtons many={p.accounts.length > 1} onBook={p.onBook} style={{ marginTop: 12 }} />
      <AssignCard accounts={p.accounts} count={p.open} onAssign={p.onAssign} />
    </View>
  );
  const recent = (
    <Card title="Letzte Buchungen">
      {swaps.length ? <View style={{ marginTop: 10 }}><Segments label="Welche Buchungen?" items={[{ id: 'all', label: 'Alles' }, { id: 'swap', label: 'Umbuchungen' }]} value={only} onChange={(v) => { setOnly(v); setMax(12); }} /></View> : null}
      {all.length ? (
        <View style={{ marginTop: 8 }}>
          {all.slice(0, max).map((x) => (x.legs ? <TransferRow key={'u' + x.legs[0].id} legs={x.legs} accounts={p.accounts} onPress={() => p.onEdit({ move: x.legs[0] })} />
            : <LineRow key={x.acc.id + x.line.key} l={x.line} seen={x.acc.id} accounts={p.accounts} moves={p.moves} settings={p.settings} sub={`${x.acc.name}, ${dayLabel(x.date)}`} onPress={() => p.onEdit(bookingOf(x.line))} />))}
          {all.length > max ? <TintButton label="Ältere zeigen" onPress={() => setMax(max + 30)} style={{ alignSelf: 'flex-start', marginTop: 10 }} /> : null}
        </View>
      )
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
            <Headline head={sum < 0 ? `Zusammen ${euro(-sum)} im Minus.` : `Zusammen hast du ${euro(sum)}.`} over={sum < 0} sub={p.accounts.length > 1 ? `Auf ${p.accounts.length} Konten. ${flowText(flowAll(p.accounts, p.moves, p.entries, month), month)}.` : undefined} />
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
  account: Shown; settings: Settings; accounts: Shown[]; moves: Move[]; entries: Entry[]; balance: Record<string, number>; due: Record<string, Open>; today: string; vy: number; vm: number; canNext: boolean; notice?: React.ReactNode;
  onPrev: () => void; onNext: () => void; onBack: () => void; onEdit: () => void; onBook: (k: Kind) => void; onLine: (b: Booking) => void; onOpen: (id: string) => void; onNewSub: () => void; onBills: () => void;
}) {
  const { t, ink, muted, red } = useStyles();
  const a = p.account, all = linesOf(a.id, p.moves, p.entries), key = mkey(p.vy, p.vm), lines = newest(all.filter((l) => l.date.startsWith(key))), f = flow(lines, key);
  const now = p.balance[a.id], bank = p.accounts.find((x) => x.id === a.parent), subs = subsOf(p.accounts, a.id);
  const days = [...new Set(lines.map((l) => l.date))], old = lines.some((l) => l.date <= p.today && !counts(a, l, p.today)), year = p.vy !== +p.today.slice(0, 4) ? ` ${p.vy}` : '';
  const head = (
    <View>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Badge name={a.name} color={a.color} size={46} />
          <Text accessibilityRole="header" style={[T.h2, ink, { flex: 1, minWidth: 0 }]}>{a.name}</Text>
        </View>
        <Text accessibilityLabel={`Kontostand ${euro(now)}`} style={[T.num, now < 0 ? red : ink, { fontSize: 36, lineHeight: 44, fontWeight: '800', letterSpacing: -1, marginTop: 8 }]}>{euro(now)}</Text>
        <Text style={[T.small, muted, T.num, { fontSize: 14 }]}>Gerechnet ab deinem Stand vom {sinceText(a, p.today)}: {euro(a.start)}.</Text>
        {p.due[a.id] ? <AfterBills plain balance={now} open={p.due[a.id]} /> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <TintButton label="Kontostand anpassen" onPress={p.onEdit} />
          {p.due[a.id] ? <TintButton label="Rechnungen ansehen" onPress={p.onBills} /> : null}
          {bank ? <TintButton label={`Zu ${bank.name}`} onPress={() => p.onOpen(bank.id)} /> : null}
        </View>
      </Card>
      <BookButtons many={p.accounts.length > 1} onBook={p.onBook} style={{ marginTop: 12 }} />
      {bank ? null : (
        <Card title="Unterkonten" right={subs.length ? <TintButton label="Neu" onPress={p.onNewSub} /> : undefined}>
          {subs.length ? (
            <View style={{ marginTop: 4 }}>
              {subs.map((x, i) => <AccountRow key={x.id} small line={i > 0} a={x} value={p.balance[x.id]} open={p.due[x.id]} onPress={() => p.onOpen(x.id)} />)}
              <Text style={[T.small, muted, T.num, { paddingTop: 8, borderTopWidth: 1, borderTopColor: t.track }]}>{a.name} zusammen {euro(now + subs.reduce((s, x) => s + p.balance[x.id], 0))}</Text>
            </View>
          ) : (
            <>
              <Text style={[T.body, muted, { marginTop: 4 }]}>Hast du hier auch ein Tagesgeld oder Flexgeld? Es bekommt seinen eigenen Stand.</Text>
              <TintButton label="Unterkonto anlegen" onPress={p.onNewSub} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
            </>
          )}
        </Card>
      )}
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
            {lines.filter((l) => l.date === d).map((l) => <LineRow key={l.key} l={l} seen={a.id} accounts={p.accounts} moves={p.moves} settings={p.settings} onPress={() => p.onLine(bookingOf(l))} />)}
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
export function AccountEditScreen(p: { account?: Account; accounts: Account[]; /** Neues Unterkonto von diesem Konto. */ parent?: string; balance: number; onCancel: () => void; /** start fehlt, wenn der Stand gleich geblieben ist. */ onSave: (a: { name: string; color: CatId; parent?: string; start?: number }) => void; onDelete?: () => void }) {
  const { t, muted } = useStyles();
  const [name, setName] = useState(p.account?.name ?? '');
  const [text, setText] = useState(p.account ? eur(Math.abs(p.balance)) : '');
  const [minus, setMinus] = useState(!!p.account && p.balance < 0);
  const [color, setColor] = useState<CatId>(p.account?.color ?? freeColor(p.accounts));
  // Ein Konto mit eigenen Unterkonten kann nicht selbst eins sein.
  const mains = p.accounts.filter((a) => !a.parent && a.id !== p.account?.id), hasSubs = !!p.account && subsOf(p.accounts, p.account.id).length > 0;
  const [under, setUnder] = useState<string | null>(p.account?.parent ?? p.parent ?? null), bank = hasSubs ? undefined : mains.find((a) => a.id === under);
  const near = p.accounts.filter((a) => a.id !== p.account?.id && (a.parent ?? null) === (bank?.id ?? null)), low = (s: string) => shortName(bank?.name ?? '', s.trim()).toLowerCase();
  // Ein getipptes Minus zählt auch, auf dem iPhone hat der Ziffernblock keins.
  const typed = cents(text.replace(/[−–]/g, '-')), below = minus || typed < 0, value = Math.abs(typed), start = below && value ? -value : value;
  const bad = value > MAX_CENTS || (!!text.trim() && !/\d/.test(text)), same = !!p.account && start === p.balance;
  const twin = near.some((a) => low(a.name) === low(name)), ok = !!name.trim() && !bad && !twin;
  const ideas = p.account || name.trim() ? [] : (bank ? SUBS : BANKS).filter((b) => !near.some((a) => low(a.name) === b.toLowerCase()));
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Abbrechen" onPress={p.onCancel} />} title={bank ? (p.account ? 'Unterkonto ändern' : 'Neues Unterkonto') : p.account ? 'Konto ändern' : 'Neues Konto'} />
        <Card>
          {mains.length && !hasSubs ? <View style={{ marginBottom: 14 }}><Choice first label="Zu welchem Konto gehört es?" items={[{ id: null as string | null, label: 'Eigenes Konto' }, ...mains.map((a) => ({ id: a.id as string | null, label: a.name }))]} value={bank?.id ?? null} onChange={setUnder} /></View> : null}
          <Field first label={bank ? 'Wie heißt das Unterkonto?' : 'Wie heißt das Konto?'} name="Name des Kontos" value={name} onChange={setName} placeholder={bank ? 'z. B. Tagesgeld' : 'z. B. Sparkasse'} maxLength={40} bad={twin} hint={twin ? (bank ? `Bei ${bank.name} gibt es das schon.` : 'Ein Konto mit diesem Namen gibt es schon.') : undefined} />
          {ideas.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>{ideas.map((b) => <TintButton key={b} label={b} onPress={() => setName(b)} />)}</View> : null}
          <Field label="Was ist gerade drauf?" name="Kontostand" value={text} onChange={setText} placeholder="0 €" money bad={bad} hint={bad ? 'Bitte prüfe den Betrag.' : !p.account ? 'Schau kurz in deine Banking-App und trag den Stand von heute ein.' : same ? 'Stimmt der Stand nicht mehr, trag hier den richtigen ein.' : `Ab jetzt wird von ${euro(start)} an weitergerechnet.`} />
          <View style={{ marginTop: 6 }}><Switch label="Das Konto ist im Minus" on={below} onChange={(on) => { setMinus(on); if (!on) setText(text.replace(/[-−–]/g, '')); }} /></View>
        </Card>
        {bank ? null : <Card title="Farbe">
          <View role="radiogroup" aria-label="Farbe" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {COLORS.map((c) => (
              <Pressable key={c.id} role="radio" aria-checked={c.id === color} accessibilityLabel={c.label} onPress={() => setColor(c.id)} style={({ pressed }) => [{ width: 46, height: 46, borderRadius: 23, borderWidth: 3, borderColor: c.id === color ? t.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
                <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: t.cat[c.id], alignItems: 'center', justifyContent: 'center' }}>{c.id === color ? <Icon name="check" size={16} width={3} color={t.dark ? '#1D0915' : '#FFFFFF'} /> : null}</View>
              </Pressable>
            ))}
          </View>
        </Card>}
        <Text style={[T.small, muted, { margin: 12 }]}>Bitte keine PIN und kein Passwort eintragen. Die App braucht nur einen Namen und den Betrag.</Text>
        {p.onDelete ? <DangerButton label="Konto löschen" onPress={p.onDelete} /> : null}
      </Screen>
      <BottomAction><PrimaryButton label={p.account ? 'Änderung speichern' : 'Konto speichern'} solid disabled={!ok} onPress={() => ok && p.onSave({ name: name.trim(), color: bank?.color ?? color, ...(bank ? { parent: bank.id } : {}), ...(same ? {} : { start }) })} /></BottomAction>
    </View>
  );
}
