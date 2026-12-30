// Ausgabe, Einnahme oder Umbuchung erfassen und ändern.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MONTHS, calc, cents as toCents, dayLabel, envName, euro, iso, longDay, parseIso, pushDigits, uid, type Entry, type Settings } from './logic';
import { suggestions } from './stats';
import { balances, counts, incomeIdeas, lastUsed, legsOf, makeLegs, routeOf, stopNames, stopsOf, type Account, type Move, type Shown } from './accounts';
import { type as T } from './theme';
import { DateGrid } from './when';
import { Amount, BottomAction, Chip, DangerButton, Glass, GlassButton, Icon, IconButton, Keypad, PrimaryButton, Screen, Segments, Switch, TintButton, TopBar, useStyles } from './ui';

export type Kind = 'out' | 'in' | 'swap';
/** Aus einem Umschlag wird eine Ausgabe, alles andere ist eine Buchung auf einem Konto. */
export type Booking = { entry: Entry; move?: undefined; legs?: undefined } | { move: Move; /** Alle Schritte, wenn Geld über mehrere Konten geht. */ legs?: Move[]; entry?: undefined };
const TITLES: Record<Kind, [string, string, string]> = { out: ['Neue Ausgabe', 'Ausgabe ändern', 'Ausgabe speichern'], in: ['Neue Einnahme', 'Einnahme ändern', 'Einnahme speichern'], swap: ['Umbuchen', 'Umbuchung ändern', 'Umbuchung speichern'] };
const NONE = '';
export const sinceText = (a: Account, today: string) => `${+a.since.slice(8)}. ${MONTHS[+a.since.slice(5, 7) - 1]}${a.since.slice(0, 4) === today.slice(0, 4) ? '' : ` ${a.since.slice(0, 4)}`}`;

/** Der Weg des Geldes, ein Konto unter dem anderen. */
function Way({ rows }: { rows: { id: string; name: string; color: Account['color']; right: string; sub: string; bad?: boolean }[] }) {
  const { t, ink, muted, red } = useStyles();
  return (
    <View style={{ marginTop: 14 }}>
      {rows.map((r, i) => (
        <View key={r.id} style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 4 }}>
          <View aria-hidden style={{ width: 14, alignItems: 'center' }}>
            <View style={{ width: 14, height: 14, borderRadius: 7, marginTop: 4, backgroundColor: t.cat[r.color] }} />
            {i < rows.length - 1 ? <View style={{ flex: 1, width: 3, marginTop: 3, marginBottom: -1, borderRadius: 2, backgroundColor: t.cat[r.color] + '66' }} /> : null}
          </View>
          <View style={{ flex: 1, minWidth: 0, paddingBottom: i < rows.length - 1 ? 14 : 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
              <Text style={[T.body, ink, { flex: 1, minWidth: 0, fontWeight: '600' }]}>{r.name}</Text>
              <Text style={[T.body, T.num, ink, { fontWeight: '700' }]}>{r.right}</Text>
            </View>
            <Text style={[T.small, T.num, r.bad ? [red, { fontWeight: '600' }] : muted]}>{r.sub}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export function EntryScreen(p: {
  settings: Settings; getList: (key: string) => Entry[]; all: Entry[]; accounts: Shown[]; moves: Move[];
  /** Beim Bearbeiten, was bisher da stand. */ old?: Booking;
  /** Vorausgefüllt, zum Beispiel aus einem Termin. */ draft?: Partial<Entry>; kind?: Kind;
  lastEnv: string | null; onCancel: () => void; onSave: (b: Booking) => void; onSetup: () => void; onAccount: () => void; onDelete?: () => void;
}) {
  const { t, ink, muted, red } = useStyles();
  const envs = p.settings.env, today = iso(new Date()), e0 = p.old?.entry, m0 = p.old?.move, isBill = !!m0?.id.includes('@');
  const known = (id: string | null | undefined) => (id && envs.some((e) => e.id === id) ? id : null);
  const bank = (id: string | null | undefined) => p.accounts.find((a) => a.id === id);
  // Ein Schritt einer längeren Überweisung öffnet immer die ganze.
  const [legs0] = useState(() => (m0?.to ? legsOf(p.moves, m0) : [])), stops0 = legs0.length ? stopsOf(legs0) : [], t0 = e0?.t ?? legs0[0]?.t ?? m0?.t;
  const [kind, setKind] = useState<Kind>(e0 ? 'out' : m0 ? (m0.to ? 'swap' : m0.amount > 0 ? 'in' : 'out') : p.kind ?? 'out');
  const [cents, setCents] = useState(String(e0?.amount || Math.abs(m0?.amount ?? 0) || p.draft?.amount || ''));
  const [what, setWhat] = useState(e0?.what ?? m0?.what ?? p.draft?.what ?? '');
  const [date, setDate] = useState(e0?.date ?? m0?.date ?? p.draft?.date ?? today);
  const [cal, setCal] = useState(false);
  const [warn, setWarn] = useState(false);
  const [acc, setAcc] = useState<string>((p.old ? bank(e0?.acc ?? stops0[0] ?? m0?.acc)?.id : bank(p.draft?.acc)?.id ?? lastUsed(p.accounts, p.moves, p.all)) ?? NONE);
  const [to, setTo] = useState<string>(bank(stops0[stops0.length - 1])?.id ?? NONE);
  const [via, setVia] = useState(legs0.length !== 1);
  const [env, setEnv] = useState<string | null>(m0 ? NONE : e0 ? known(e0.env) : known(p.draft?.env) ?? known(p.lastEnv) ?? envs[0]?.id ?? NONE);
  const amt = parseInt(cents || '0', 10), out = kind === 'out', from = bank(acc);
  const target = kind === 'swap' ? bank(to === acc ? null : to) ?? (p.accounts.length === 2 ? p.accounts.find((a) => a.id !== acc) : bank(from?.parent)) : undefined;
  // Von einem Unterkonto geht es normalerweise erst auf das Konto der Bank und dann weiter.
  const route = !target ? [] : stops0.length > 2 && stops0[0] === acc && stops0[stops0.length - 1] === target.id && stops0.every(bank) ? stops0 : routeOf(p.accounts, acc, target.id);
  const stops = via || route.length < 3 ? route : [acc, target!.id];
  // Ohne Konto muss eine Ausgabe aus einem Umschlag kommen, sonst gäbe es keinen Platz für sie.
  const chosen = env === NONE && !from ? null : env;
  const ideas = useMemo(() => suggestions(p.all, what, p.settings), [p.all, what, p.settings]);
  const comes = useMemo(() => incomeIdeas([...(from?.parent ? [{ name: 'Zinsen', cents: 0 }] : []), ...p.settings.income.map((r) => ({ name: r.name, cents: toCents(r.amount) }))], p.moves, what), [p.settings, p.moves, what, from?.parent]);

  const press = (key: string) => {
    if (key === '⌫') { setCents(cents.slice(0, -1)); setWarn(false); return; }
    const r = pushDigits(cents, key);
    setCents(r.cents);
    setWarn(r.tooBig);
  };
  const shiftDay = (n: number) => {
    const d = parseIso(date);
    d.setDate(d.getDate() + n);
    if (iso(d) <= today) setDate(iso(d));
  };

  const ok = !!amt && (out ? chosen !== null : kind === 'in' ? !!from : !!from && !!target);
  const result = (): Booking => {
    const base = { id: (e0?.id ?? m0?.id ?? uid()).replace(/~\d+$/, ''), t: t0 ?? new Date().toISOString(), what: what.trim(), date }, ev = e0 ? e0.ev : p.draft?.ev;
    if (out && chosen) return { entry: { ...base, amount: amt, env: chosen, ...(ev ? { ev } : {}), ...(from ? { acc } : {}) } };
    if (target) { const legs = makeLegs({ ...base, stops, amount: amt }); return { move: legs[0], legs }; }
    return { move: { ...base, acc, amount: kind === 'in' ? amt : -amt } };
  };
  // Stand ohne diese Buchung, dann mit ihr.
  const before = useMemo(() => balances(p.accounts, p.moves.filter((x) => x.id !== m0?.id && !legs0.some((l) => l.id === x.id)), p.all.filter((x) => x.id !== e0?.id), today), [p.accounts, p.moves, p.all, today]);
  const after = (a: Account, sign: number): { text: string; bad?: boolean } => {
    if (!counts(a, { date, t: t0 ?? '9' }, today)) return { text: `Das steckt schon in deinem Stand vom ${sinceText(a, today)}. Der Kontostand von ${a.name} bleibt gleich.` };
    const v = before[a.id] + sign * amt;
    return v < 0 ? { text: `${amt ? 'Danach ist' : 'Gerade ist'} ${a.name} ${euro(-v)} im Minus.`, bad: true } : { text: `${amt ? 'Danach sind' : 'Gerade sind'} auf ${a.name} ${euro(v)}.` };
  };
  const wayRows = stopNames(p.accounts, stops).map((name, i) => {
    const a = bank(stops[i])!, sign = !i ? -1 : i === stops.length - 1 ? 1 : 0, v = before[a.id] + sign * amt, on = counts(a, { date, t: t0 ?? '9' }, today);
    return { id: a.id, name, color: a.color, right: !amt ? '' : sign ? (sign > 0 ? '+' : '') + euro(sign * amt) : 'geht durch', bad: on && !!sign && v < 0,
      sub: !on ? `Steckt schon im Stand vom ${sinceText(a, today)}, bleibt gleich` : !sign ? `Bleibt bei ${euro(v)}` : `${amt ? 'Danach' : 'Gerade'} ${v < 0 ? `${euro(-v)} im Minus` : euro(v)}` };
  });

  let hint = '', hintRed = false;
  if (warn) { hint = 'Höchstens 10.000.000,00 € auf einmal.'; hintRed = true; }
  else if (!out || chosen === NONE) hint = '';
  else if (!envs.length) { hint = p.accounts.length ? 'Wähle ein Konto oder lege einen Umschlag an.' : 'Lege zuerst einen Umschlag an.'; hintRed = true; }
  else if (!chosen) { hint = 'Wähle einen Umschlag aus.'; hintRed = true; }
  else {
    const [y, m] = date.split('-').map(Number);
    const others = p.getList(date.slice(0, 7)).filter((e) => e.id !== e0?.id);
    const e = calc(p.settings, others, y, m - 1).envs.find((x) => x.id === chosen)!;
    const rest = e.left - amt;
    if (!amt) { hint = e.left < 0 ? `${e.name} ist schon ${euro(-e.left)} über dem Budget.` : `In ${e.name} sind noch ${euro(e.left)} frei.`; hintRed = e.left < 0; }
    else if (rest >= 0) hint = `Danach bleiben in ${e.name} noch ${euro(rest)}.`;
    else { hint = `Damit liegt ${e.name} ${euro(-rest)} über dem Budget.`; hintRed = true; }
  }
  const small = (x: { text: string; bad?: boolean }) => <Text key={x.text} accessibilityLiveRegion="polite" style={[T.small, T.num, { marginHorizontal: 4, marginTop: 8, fontSize: 14 }, x.bad ? [red, { fontWeight: '600' }] : muted]}>{x.text}</Text>;
  const banks = (label: string, value: string, pick: (id: string) => void, list: Shown[], none?: string) => (
    <>
      <Text style={[s.label, muted, { marginTop: 14 }]}>{label}</Text>
      <View role="radiogroup" aria-label={label} style={s.chips}>
        {list.map((a) => <Chip key={a.id} label={a.name} selected={a.id === value} onPress={() => pick(a.id)} />)}
        {none ? <Chip label={none} selected={!value} onPress={() => pick(NONE)} /> : null}
      </View>
    </>
  );
  // Zu einem Termin oder einer Rechnung gehört immer eine Ausgabe.
  const fixed = isBill || !!(e0?.ev ?? p.draft?.ev);
  const tabs = fixed ? null : (
    <View style={{ marginTop: 12, maxWidth: 560, width: '100%' }}>
      <Segments label="Was möchtest du eintragen?" items={[{ id: 'out', label: 'Ausgabe' }, { id: 'in', label: 'Einnahme' }, ...(p.accounts.length > 1 ? [{ id: 'swap' as const, label: 'Umbuchen' }] : [])]} value={kind} onChange={(k) => { setKind(k); if (k !== 'out' && !from) setAcc(p.accounts[0]?.id ?? NONE); }} />
    </View>
  );
  const isToday = date === today, shown = isToday ? 'Heute' : dayLabel(date) === 'gestern' ? 'Gestern' : longDay(date) + (date.slice(0, 4) === today.slice(0, 4) ? '' : ` ${date.slice(0, 4)}`);

  if (!out && !p.accounts.length) return (
    <Screen>
      <TopBar left={<GlassButton label="Abbrechen" onPress={p.onCancel} />} title={TITLES[kind][0]} />
      {tabs}
      <Glass style={{ marginTop: 14, padding: 18 }}>
        <Text accessibilityRole="header" style={[T.h2, ink]}>Auf welches Konto?</Text>
        <Text style={[T.body, muted, { marginTop: 6 }]}>Leg zuerst ein Konto mit seinem Stand an. Danach trägst du hier ein, was dazukommt.</Text>
        <PrimaryButton small label="Konto anlegen" onPress={p.onAccount} style={{ marginTop: 14, alignSelf: 'flex-start' }} />
      </Glass>
    </Screen>
  );
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Abbrechen" onPress={p.onCancel} />} title={TITLES[kind][p.old ? 1 : 0]} />
        {tabs}
        <Amount cents={amt} />
        <Keypad onKey={press} />

        <Glass style={{ padding: 14, marginTop: 14 }}>
          {hint ? <Text style={[T.small, { marginHorizontal: 4, marginBottom: 12, fontSize: 14 }, hintRed ? [red, { fontWeight: '600' }] : muted]}>{hint}</Text> : null}
          {out && !envs.length && chosen === null ? <TintButton label="Budget einrichten" onPress={p.onSetup} style={{ alignSelf: 'flex-start', marginBottom: 12 }} /> : null}
          <Text style={[s.label, muted]}>{kind === 'in' ? 'Woher' : 'Wofür'}</Text>
          <TextInput
            value={what}
            onChangeText={setWhat}
            placeholder={kind === 'in' ? 'z. B. Gehalt' : kind === 'swap' ? 'z. B. Sparen' : 'z. B. Bäckerei'}
            placeholderTextColor={t.faint}
            accessibilityLabel={kind === 'in' ? 'Woher' : 'Wofür'}
            returnKeyType="done"
            maxLength={200}
            style={[s.field, { backgroundColor: t.field, borderColor: t.edge, color: t.ink }]}
          />
          {out && ideas.length ? (
            <View style={[s.chips, { marginTop: 8 }]}>
              {ideas.map((i) => (
                <TintButton key={i.what} label={i.what} onPress={() => { setWhat(i.what); if (i.env && !isBill) setEnv(i.env); }} style={{ maxWidth: '100%' }} />
              ))}
            </View>
          ) : null}
          {kind === 'in' && comes.length ? (
            <View style={[s.chips, { marginTop: 8 }]}>
              {comes.map((i) => (
                <TintButton key={i.what} label={i.amount ? `${i.what}, ${euro(i.amount)}` : i.what} onPress={() => { setWhat(i.what); if (i.amount && !amt) setCents(String(i.amount)); }} style={{ maxWidth: '100%' }} />
              ))}
            </View>
          ) : null}
          {out && !isBill && envs.length ? (
            <>
              <Text style={[s.label, muted, { marginTop: 14 }]}>Aus welchem Umschlag</Text>
              <View role="radiogroup" aria-label="Aus welchem Umschlag" style={s.chips}>
                {envs.map((e) => <Chip key={e.id} label={e.name.trim() || 'Ohne Namen'} selected={e.id === chosen} onPress={() => setEnv(e.id)} />)}
                {from && !fixed ? <Chip label="Ohne Umschlag" selected={chosen === NONE} onPress={() => setEnv(NONE)} /> : null}
              </View>
              {chosen === NONE ? small({ text: 'Zählt dann nicht in dein Budget, nur auf dem Konto.' }) : null}
            </>
          ) : null}
          {p.accounts.length ? (
            kind === 'swap' ? (
              <>
                {banks('Von', acc, (id) => { if (id === target?.id) setTo(acc); setAcc(id); }, p.accounts)}
                {banks('Nach', target?.id ?? NONE, setTo, p.accounts.filter((a) => a.id !== acc))}
                {route.length > 2 ? <View style={{ marginTop: 10 }}><Switch label={`Über ${route.slice(1, -1).map((id) => bank(id)!.name).join(' und ')}`} hint="Das Geld geht erst auf das normale Konto und dann weiter." on={via} onChange={setVia} /></View> : null}
                {stops.length ? <Way rows={wayRows} /> : null}
              </>
            ) : (
              <>
                {banks(kind === 'in' ? 'Auf welches Konto' : 'Von welchem Konto', acc, setAcc, p.accounts, out && !m0 && envs.length ? 'Kein Konto' : undefined)}
                {from ? small(after(from, kind === 'in' ? 1 : -1)) : null}
              </>
            )
          ) : null}
          <Text style={[s.label, muted, { marginTop: 14 }]}>Datum</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <IconButton accessibilityLabel="Einen Tag früher" onPress={() => shiftDay(-1)}><Icon name="back" size={20} color={t.ink} width={2.5} /></IconButton>
            <Pressable accessibilityRole="button" aria-expanded={cal} accessibilityLabel={`Datum: ${shown}`} onPress={() => setCal(!cal)} style={({ pressed }) => [{ flex: 1, minHeight: 44, justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
              <Text style={[T.body, ink, { textAlign: 'center', fontWeight: '600' }]}>{shown}</Text>
            </Pressable>
            <IconButton accessibilityLabel="Einen Tag später" disabled={date >= today} onPress={() => shiftDay(1)}><Icon name="next" size={20} color={t.ink} width={2.5} /></IconButton>
          </View>
          {cal ? <DateGrid value={date} max={today} onChange={(d) => { setDate(d); setCal(false); }} /> : null}
        </Glass>
        {p.onDelete ? <DangerButton label={kind === 'swap' ? 'Umbuchung löschen' : kind === 'in' ? 'Einnahme löschen' : 'Ausgabe löschen'} onPress={p.onDelete} /> : null}
      </Screen>
      <BottomAction>
        <PrimaryButton label={p.old ? 'Änderung speichern' : TITLES[kind][2]} solid disabled={!ok} onPress={() => ok && p.onSave(result())} />
      </BottomAction>
    </View>
  );
}

/* ---------------- Gespeichert ---------------- */
export function SavedScreen(p: { settings: Settings; saved: Booking; list: Entry[]; accounts: Shown[]; balance: Record<string, number>; /** Das war das Gehalt: was nach den Fixkosten bleibt. */ salary?: { fix: number; rest: number; onOpen: () => void }; onHome: () => void; onAgain: () => void }) {
  const { t, ink, muted } = useStyles();
  const x = p.saved.entry ?? p.saved.move, [y, m] = x.date.split('-').map(Number), entry = p.saved.entry, move = p.saved.move;
  const e = entry ? calc(p.settings, p.list, y, m - 1).envs.find((v) => v.id === entry.env) : undefined;
  const txt = !e ? '' : e.left >= 0
    ? `In ${e.name} bleiben noch ${euro(e.left)} für ${MONTHS[m - 1]}.`
    : `${e.name} liegt jetzt ${euro(-e.left)} über dem Budget. Du kannst unter „Budget einrichten“ Geld aus einem anderen Umschlag umverteilen.`;
  const stops = move?.to ? stopsOf(p.saved.legs ?? [move]) : [], names = stopNames(p.accounts, stops);
  const on = (stops.length ? [] : [x.acc]).flatMap((id) => p.accounts.filter((a) => a.id === id)).map((a) => (p.balance[a.id] < 0 ? `${a.name} ist jetzt ${euro(-p.balance[a.id])} im Minus.` : `Auf ${a.name} sind jetzt ${euro(p.balance[a.id])}.`));
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 14, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <Glass radius={32} style={{ padding: 22, paddingTop: 28, maxWidth: 532, width: '100%', alignSelf: 'center' }}>
        <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: t.today, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={[ink, { fontSize: 26, fontWeight: '700' }]}>✓</Text>
        </View>
        <Text accessibilityRole="header" style={[T.h1, ink, { marginTop: 14 }]}>{euro(Math.abs(x.amount))} {move?.to ? 'umgebucht' : move && move.amount > 0 ? 'eingenommen' : 'gespeichert'}.</Text>
        {[txt, ...on].filter(Boolean).map((l) => <Text key={l} style={[T.body, muted, T.num, { marginTop: 8 }]}>{l}</Text>)}
        {stops.length ? <Way rows={stops.flatMap((id, i) => p.accounts.filter((a) => a.id === id).map((a) => { const v = p.balance[id]; return { id, name: names[i], color: a.color, right: !i ? euro(-Math.abs(x.amount)) : i === stops.length - 1 ? `+${euro(Math.abs(x.amount))}` : 'geht durch', sub: v < 0 ? `Jetzt ${euro(-v)} im Minus` : `Jetzt ${euro(v)}`, bad: v < 0 }; }))} /> : null}
        {p.salary ? (
          <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: t.track }}>
            <Text style={[T.body, muted, T.num]}>{p.salary.rest >= 0 ? `Nach ${euro(p.salary.fix)} Fixkosten bleiben dir zum Planen` : `Für deine Fixkosten von ${euro(p.salary.fix)} fehlen`}</Text>
            <Text style={[T.num, ink, { fontSize: 30, lineHeight: 38, fontWeight: '800', letterSpacing: -0.7 }]}>{euro(Math.abs(p.salary.rest))}</Text>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
          {p.salary ? <PrimaryButton label="Gehalt verteilen" onPress={p.salary.onOpen} style={{ flexGrow: 1 }} /> : <PrimaryButton label="Zur Übersicht" onPress={p.onHome} style={{ flexGrow: 1 }} />}
          {p.salary ? <GlassButton label="Später" small={false} onPress={p.onHome} style={{ flexGrow: 1 }} /> : <GlassButton label="Noch eine" small={false} onPress={p.onAgain} style={{ flexGrow: 1 }} />}
        </View>
      </Glass>
    </View>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  label: { fontSize: 14, fontWeight: '600', marginHorizontal: 4, marginBottom: 6 },
  field: { height: 46, borderRadius: 23, borderWidth: 1, paddingHorizontal: 14, fontSize: 16 },
});
