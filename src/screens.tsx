import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  MONTHS, backupDue, calc, dayLabel, envName, euro, fmtDate, greeting, iso, longDay, parseIso, pushDigits, sorted, totals, uid,
  type Entry, type Row, type Settings,
} from './logic';
import { search, suggestions } from './stats';
import { lastDay, type Occ } from './calendar';
import { EventRow, leadOf } from './calendarScreen';
import { type as T } from './theme';
import {
  Amount, Bar, BottomAction, Chip, DeleteButton, Glass, GlassButton, Headline, Icon, IconButton, Keypad, MonthNav, PrimaryButton,
  Screen, TAB_SPACE, TintButton, TopBar, useStyles,
} from './ui';

/* ---------------- Begrüßung ---------------- */
/** Kurze Begrüßung beim Öffnen: Symbol, Tageszeit, Tagesbudget. Blendet sich selbst aus, Tippen überspringt. */
export function Welcome(p: { settings: Settings; list: Entry[]; openHabits: number; next: string | null; firstRun: boolean; onDone: () => void }) {
  const { t, ink, muted, red } = useStyles();
  const fade = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const done = useRef(false);
  const native = Platform.OS !== 'web';

  const close = () => {
    if (done.current) return;
    done.current = true;
    Animated.timing(fade, { toValue: 0, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: native }).start(() => p.onDone());
  };
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      Animated.timing(lift, { toValue: 1, duration: 520, easing: Easing.out(Easing.back(1.6)), useNativeDriver: native }),
    ]).start();
    const id = setTimeout(close, 1700);
    return () => clearTimeout(id);
  }, []);

  const now = new Date();
  let sub: string, over = false;
  const c = calc(p.settings, p.list, now.getFullYear(), now.getMonth(), now);
  if (p.firstRun) sub = 'Schön, dass du da bist. Richten wir kurz dein Budget ein.';
  else if (c.budget) {
    if (c.todayLeft >= 0) sub = `Heute kannst du noch ${euro(c.todayLeft)} ausgeben.`;
    else { sub = `Heute bist du ${euro(-c.todayLeft)} über dem Tagesbudget.`; over = true; }
  } else sub = longDay(iso(now));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, zIndex: 10 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Begrüßung überspringen" onPress={close} style={[StyleSheet.absoluteFill, s.welcome, { backgroundColor: t.bg }]}>
        <Animated.View style={{ alignItems: 'center', transform: [{ scale: lift.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}>
          <Image source={require('../assets/icon.png')} style={s.welcomeIcon} accessibilityIgnoresInvertColors />
          <Text accessibilityRole="header" style={[T.h1, ink, { marginTop: 22, textAlign: 'center' }]}>
            {p.firstRun ? 'Willkommen!' : greeting(now) + '!'}
          </Text>
          <Text style={[T.body, over ? [red, { fontWeight: '600' }] : muted, { marginTop: 8, textAlign: 'center', fontSize: 17, lineHeight: 23 }]}>{sub}</Text>
          {!p.firstRun && p.next ? <Text style={[T.body, ink, { marginTop: 4, textAlign: 'center', fontSize: 17, lineHeight: 23, fontWeight: '600' }]}>{p.next}</Text> : null}
          {!p.firstRun && p.openHabits ? (
            <Text style={[T.body, muted, { marginTop: 4, textAlign: 'center', fontSize: 17, lineHeight: 23 }]}>
              {p.openHabits === 1 ? 'Eine Gewohnheit ist noch offen.' : `${p.openHabits} Gewohnheiten sind noch offen.`}
            </Text>
          ) : null}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

/* ---------------- Übersicht ---------------- */
export function Overview(p: {
  settings: Settings; list: Entry[]; vy: number; vm: number;
  onPrev: () => void; onNext: () => void; canNext: boolean;
  onSetup: () => void; onList: () => void; onEdit: (e: Entry) => void; notice?: React.ReactNode;
  backupHint: boolean; lastBackup: string | null;
  /** Die nächsten Termine und was für Termine bis zum Monatsende eingeplant ist. */
  soon: Occ[]; planned: number; today: string; onEvent: (o: Occ) => void; onReview: () => void;
}) {
  const { t, ink, muted, red } = useStyles();
  const narrow = useWindowDimensions().width < 360;
  const c = calc(p.settings, p.list, p.vy, p.vm);
  let head: string, sub: string, over = false;
  if (!c.budget) {
    head = 'Richte zuerst dein Budget ein.';
    sub = 'Leg fest, wie viel du pro Monat in jedem Umschlag ausgeben willst.';
  } else if (c.cur) {
    if (c.todayLeft >= 0) head = `Heute kannst du noch ${euro(c.todayLeft)} ausgeben.`;
    else { head = `Heute bist du ${euro(-c.todayLeft)} über deinem Tagesbudget.`; over = true; }
    sub = c.rest >= 0
      ? `Bis zum ${c.n}. bleiben insgesamt ${euro(c.rest)} frei` + (c.n > c.d ? `, danach etwa ${euro(c.future)} pro Tag.` : '.')
      : `Der Monat liegt ${euro(-c.rest)} über dem Budget.`;
  } else {
    head = `Im ${MONTHS[p.vm]} hast du ${euro(c.spent)} ausgegeben.`;
    sub = c.rest >= 0 ? `Das sind ${euro(c.rest)} weniger als geplant.` : `Das sind ${euro(-c.rest)} mehr als geplant.`;
  }
  const max = Math.max(...c.perDay, c.cur ? c.future : 0, c.budget / c.n, 100) * 1.1;
  const daysLeft = c.cur ? c.n - c.d + 1 : 0;
  const recent = sorted(p.list).slice(0, 3);
  const yearSuffix = p.vy !== new Date().getFullYear() ? ` ${p.vy}` : '';

  return (
      <Screen bottomSpace={TAB_SPACE}>
        <View style={s.row}>
          <MonthNav label={MONTHS[p.vm] + yearSuffix} onPrev={p.onPrev} onNext={p.onNext} canNext={p.canNext} />
          <View style={[s.row, { gap: 8 }]}>
            {c.cur && !narrow ? (
              <Glass radius={22} style={{ height: 44, paddingHorizontal: 14, justifyContent: 'center' }}>
                <Text style={[T.small, ink, { fontWeight: '500' }]}>Noch {daysLeft} {daysLeft === 1 ? 'Tag' : 'Tage'}</Text>
              </Glass>
            ) : null}
            <IconButton accessibilityLabel="Budget einrichten" onPress={p.onSetup}><Icon name="gear" color={t.ink} /></IconButton>
          </View>
        </View>
        {p.notice}

        <Headline head={head} sub={sub} over={over} />
        {!c.budget ? <TintButton label="Budget einrichten" onPress={p.onSetup} style={{ marginTop: 12, marginLeft: 6, alignSelf: 'flex-start' }} /> : null}

        <Glass style={{ marginTop: 16, padding: 16, paddingBottom: 10 }}>
          <View accessible accessibilityLabel="Ausgaben pro Tag. Gestrichelte Linie zeigt das Tagesbudget." style={{ height: 96, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
            {c.budget ? (
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: `${Math.min(100, (c.budget / c.n / max) * 100)}%`, flexDirection: 'row', justifyContent: 'space-between' }}>
                {Array.from({ length: 40 }, (_, i) => <View key={i} style={{ width: 4, height: 1.5, backgroundColor: t.faint }} />)}
              </View>
            ) : null}
            {c.perDay.map((v, i) => {
              const fut = c.cur && i + 1 > c.d;
              const now = c.cur && i + 1 === c.d;
              const val = fut ? c.future : v;
              const h = `${Math.min(100, (val / max) * 100)}%` as const;
              return (
                <View key={i} style={{ flex: 1, height: '100%', justifyContent: 'flex-end', borderRadius: 4, backgroundColor: now ? t.today : 'transparent' }}>
                  <View style={[{ height: h, borderRadius: 3 }, fut ? { borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.faint } : { backgroundColor: now ? t.ink : t.accent }]} />
                </View>
              );
            })}
          </View>
          <View style={[s.row, { marginTop: 6 }]}>
            <Text style={[T.small, muted, { fontSize: 12 }]}>1.</Text>
            {c.cur ? <Text style={[T.small, ink, { fontSize: 12, fontWeight: '700' }]}>Heute ist der {c.d}.</Text> : null}
            <Text style={[T.small, muted, { fontSize: 12 }]}>{c.n}.</Text>
          </View>
          <TintButton label="Zum Rückblick" onPress={p.onReview} style={{ marginTop: 10, marginBottom: 6 }} />
        </Glass>

        {c.cur && (p.soon.length || p.planned) ? (
          <Glass style={{ marginTop: 12, paddingHorizontal: 18, paddingVertical: 14 }}>
            <Text style={[T.h2, ink]}>Demnächst</Text>
            {p.planned ? <Text style={[T.small, muted, { fontSize: 14, marginTop: 2 }]}>Für Termine bis zum {c.n}. sind noch {euro(p.planned)} eingeplant.</Text> : null}
            {p.soon.map((o) => <EventRow key={o.key} o={o} day={o.start < p.today && lastDay(o) >= p.today ? p.today : o.start} today={p.today} lead={leadOf(o, p.today)} onPress={() => p.onEvent(o)} />)}
          </Glass>
        ) : null}

        <Glass style={{ marginTop: 12, padding: 18, paddingBottom: 8 }}>
          <View style={s.wrapRow}>
            <Text style={[T.h2, ink]}>Umschläge</Text>
            <Text style={[T.small, muted, T.num]}>{euro(c.spent)} von {euro(c.budget)}</Text>
          </View>
          {c.envs.length === 0 ? <Text style={[T.small, muted, { marginTop: 8 }]}>Noch keine Umschläge angelegt.</Text> : null}
          {c.envs.map((e) => {
            const isOver = e.left < 0;
            const note = e.orphan ? euro(e.spent) : isOver ? `${euro(-e.left)} drüber` : `noch ${euro(e.left)}`;
            const pct = e.budget > 0 ? (e.spent / e.budget) * 100 : e.spent ? 100 : 0;
            return (
              <View key={e.id || 'orphan'} style={{ marginTop: 12 }}>
                <View style={s.wrapRow}>
                  <Text style={[T.body, ink, { fontWeight: '600', flexShrink: 1 }]}>{e.name}</Text>
                  <Text style={[T.body, T.num, isOver ? [red, { fontWeight: '600' }] : muted]}>{note}</Text>
                </View>
                <Bar pct={pct} over={isOver} />
              </View>
            );
          })}

          <View style={[s.wrapRow, { marginTop: 18, marginBottom: 10, alignItems: 'center' }]}>
            <Text style={[T.h2, ink]}>Zuletzt</Text>
            {p.list.length ? <TintButton label={`Alle ${p.list.length} anzeigen`} onPress={p.onList} /> : null}
          </View>
          {recent.length === 0 ? (
            <Text style={[T.small, muted, { paddingBottom: 10 }]}>Noch keine Ausgaben in diesem Monat. Tippe unten auf das Plus, um eine zu erfassen.</Text>
          ) : (
            recent.map((e) => <ItemRow key={e.id} e={e} settings={p.settings} onEdit={() => p.onEdit(e)} />)
          )}
        </Glass>
        {p.backupHint && backupDue(p.lastBackup) ? (
          <View style={[s.wrapRow, { margin: 12, alignItems: 'center', rowGap: 8 }]}>
            <Text style={[T.small, muted, { flexShrink: 1 }]}>
              Nur auf diesem Gerät gespeichert. Letzte Sicherung: {p.lastBackup ? fmtDate(p.lastBackup) : 'noch nie'}.
            </Text>
            <TintButton label="Jetzt sichern" onPress={p.onSetup} />
          </View>
        ) : (
          <Text style={[T.small, muted, { margin: 12 }]}>Auf diesem Gerät gespeichert.</Text>
        )}
      </Screen>
  );
}

/** Eine Ausgabe. Tippen öffnet sie zum Bearbeiten. */
function ItemRow({ e, settings, showDate = true, onEdit, onDelete }: { e: Entry; settings: Settings; showDate?: boolean; onEdit: () => void; onDelete?: () => void }) {
  const { t, ink, muted } = useStyles();
  const env = envName(settings, e.env);
  const what = e.what || env;
  return (
    <View style={[s.item, { borderTopColor: t.edge }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${what}, ${euro(e.amount)}, bearbeiten`} onPress={onEdit} style={({ pressed }) => [s.itemMain, pressed && { opacity: 0.6 }]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[T.body, ink, { fontWeight: '600' }]}>{what}</Text>
          <Text style={[T.small, muted]}>{env}{showDate ? ', ' + dayLabel(e.date) : ''}</Text>
        </View>
        <Text style={[T.body, ink, T.num, { fontWeight: '600' }]}>{euro(e.amount)}</Text>
      </Pressable>
      {onDelete ? <DeleteButton label={`${what} löschen`} onPress={onDelete} /> : null}
    </View>
  );
}

/* ---------------- Liste ---------------- */
export function ListScreen(p: {
  settings: Settings; list: Entry[]; all: Entry[]; vy: number; vm: number; ghost: Entry | null;
  query: string; onQuery: (q: string) => void;
  onBack: () => void; onEdit: (e: Entry) => void; onDelete: (e: Entry) => void; onUndo: () => void;
}) {
  const { t, ink, muted } = useStyles();
  const searching = !!p.query.trim();
  const key = `${p.vy}-${String(p.vm + 1).padStart(2, '0')}`;
  // Die eben gelöschte Ausgabe bleibt als Zeile mit „Rückgängig“ stehen.
  const withGhost = (l: Entry[]) => (p.ghost ? [...l, p.ghost] : l);
  const shown = searching
    ? search(withGhost(p.all), p.query, p.settings)
    : sorted(p.ghost?.date.startsWith(key) ? withGhost(p.list) : p.list);
  const real = shown.filter((e) => e.id !== p.ghost?.id);
  const groups: Record<string, Entry[]> = {};
  for (const e of shown) (groups[e.date] = groups[e.date] || []).push(e);
  const thisYear = String(new Date().getFullYear());
  return (
    <Screen>
      <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title={searching ? 'Suche' : MONTHS[p.vm] + (String(p.vy) !== thisYear ? ` ${p.vy}` : '')} />
      <TextInput
        value={p.query}
        onChangeText={p.onQuery}
        placeholder="Alle Monate durchsuchen"
        placeholderTextColor={t.faint}
        accessibilityLabel="Ausgaben durchsuchen"
        returnKeyType="search"
        autoCorrect={false}
        style={[s.field, { marginTop: 12, backgroundColor: t.field, borderColor: t.edge, color: t.ink }]}
      />
      {searching ? (
        <Text accessibilityLiveRegion="polite" style={[T.small, ink, T.num, { marginHorizontal: 14, marginTop: 10, fontWeight: '600', fontSize: 14 }]}>
          {real.length === 0 ? 'Keine Treffer.' : `${real.length} Treffer, zusammen ${euro(real.reduce((a, e) => a + e.amount, 0))}`}
        </Text>
      ) : null}
      {shown.length || !searching ? (
        <Glass style={{ marginTop: 12, paddingHorizontal: 18, paddingVertical: 8 }}>
          {shown.length === 0 ? <Text style={[T.body, muted, { paddingVertical: 12 }]}>Keine Ausgaben in diesem Monat.</Text> : null}
          {Object.keys(groups).map((d) => {
            const sum = groups[d].filter((e) => e.id !== p.ghost?.id).reduce((a, e) => a + e.amount, 0);
            return (
              <View key={d}>
                <View style={[s.wrapRow, { marginTop: 14, marginBottom: 2 }]}>
                  <Text style={[T.small, muted, { fontWeight: '700' }]}>{longDay(d)}{d.startsWith(thisYear) ? '' : ` ${d.slice(0, 4)}`}</Text>
                  <Text style={[T.small, muted, T.num, { fontWeight: '700' }]}>{euro(sum)}</Text>
                </View>
                {groups[d].map((e) =>
                  e.id === p.ghost?.id ? (
                    <View key={e.id + '-gone'} accessibilityLiveRegion="polite" style={[s.item, { borderTopColor: t.edge }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[T.body, muted]}>Gelöscht: {e.what || envName(p.settings, e.env)}</Text>
                        <Text style={[T.small, muted, T.num]}>{euro(e.amount)}</Text>
                      </View>
                      <TintButton label="Rückgängig" onPress={p.onUndo} />
                    </View>
                  ) : (
                    <ItemRow key={e.id} e={e} settings={p.settings} showDate={false} onEdit={() => p.onEdit(e)} onDelete={() => p.onDelete(e)} />
                  ),
                )}
              </View>
            );
          })}
        </Glass>
      ) : null}
    </Screen>
  );
}

/* ---------------- Ausgabe erfassen und bearbeiten ---------------- */
export function EntryScreen(p: {
  settings: Settings; getList: (key: string) => Entry[]; all: Entry[];
  /** Beim Bearbeiten die bisherige Ausgabe. */
  edit?: Entry;
  /** Vorausgefüllt, zum Beispiel aus einem Termin. */
  draft?: Partial<Entry>;
  lastEnv: string | null; onCancel: () => void; onSave: (e: Entry) => void; onSetup: () => void;
}) {
  const { t, ink, muted, red } = useStyles();
  const envs = p.settings.env;
  const known = (id: string | null | undefined) => (id && envs.some((e) => e.id === id) ? id : null);
  const [cents, setCents] = useState(String(p.edit?.amount || p.draft?.amount || ''));
  const [what, setWhat] = useState(p.edit?.what ?? p.draft?.what ?? '');
  const [date, setDate] = useState(p.edit?.date ?? p.draft?.date ?? iso(new Date()));
  const [warn, setWarn] = useState(false);
  const [env, setEnv] = useState<string | null>(p.edit ? known(p.edit.env) : known(p.draft?.env) ?? known(p.lastEnv) ?? envs[0]?.id ?? null);
  const amt = parseInt(cents || '0', 10);
  const ideas = useMemo(() => suggestions(p.all, what, p.settings), [p.all, what, p.settings]);

  const press = (key: string) => {
    if (key === '⌫') { setCents(cents.slice(0, -1)); setWarn(false); return; }
    const r = pushDigits(cents, key);
    setCents(r.cents);
    setWarn(r.tooBig);
  };
  const shiftDay = (n: number) => {
    const d = parseIso(date);
    d.setDate(d.getDate() + n);
    if (iso(d) <= iso(new Date())) setDate(iso(d));
  };

  let hint: string, hintRed = false;
  if (warn) { hint = 'Höchstens 10.000.000,00 € pro Ausgabe.'; hintRed = true; }
  else if (!envs.length) { hint = 'Lege zuerst einen Umschlag an.'; hintRed = true; }
  else if (!env) { hint = 'Wähle einen Umschlag aus.'; hintRed = true; }
  else {
    const [y, m] = date.split('-').map(Number);
    const others = p.getList(date.slice(0, 7)).filter((e) => e.id !== p.edit?.id);
    const e = calc(p.settings, others, y, m - 1).envs.find((x) => x.id === env)!;
    const after = e.left - amt;
    if (!amt) { hint = e.left < 0 ? `${e.name} ist schon ${euro(-e.left)} über dem Budget.` : `In ${e.name} sind noch ${euro(e.left)} frei.`; hintRed = e.left < 0; }
    else if (after >= 0) hint = `Danach bleiben in ${e.name} noch ${euro(after)}.`;
    else { hint = `Damit liegt ${e.name} ${euro(-after)} über dem Budget.`; hintRed = true; }
  }
  const isToday = date === iso(new Date());
  const save = () => {
    if (!env || !amt) return;
    const base = p.edit ?? { id: uid(), t: new Date().toISOString(), ev: p.draft?.ev };
    p.onSave({ id: base.id, t: base.t, amount: amt, what: what.trim(), env, date, ...(base.ev ? { ev: base.ev } : {}) });
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Abbrechen" onPress={p.onCancel} />} title={p.edit ? 'Ausgabe ändern' : 'Neue Ausgabe'} />
        <Amount cents={amt} />
        <Keypad onKey={press} />

        <Glass style={{ padding: 14, marginTop: 14 }}>
          <Text style={[T.small, { marginHorizontal: 4, marginBottom: 12, fontSize: 14 }, hintRed ? [red, { fontWeight: '600' }] : muted]}>{hint}</Text>
          {!envs.length ? <TintButton label="Budget einrichten" onPress={p.onSetup} style={{ alignSelf: 'flex-start', marginBottom: 12 }} /> : null}
          <Text style={[s.label, muted]}>Wofür</Text>
          <TextInput
            value={what}
            onChangeText={setWhat}
            placeholder="z. B. Bäckerei"
            placeholderTextColor={t.faint}
            accessibilityLabel="Wofür"
            returnKeyType="done"
            style={[s.field, { backgroundColor: t.field, borderColor: t.edge, color: t.ink }]}
          />
          {ideas.length ? (
            <View style={s.chips}>
              {ideas.map((i) => (
                <TintButton key={i.what} label={i.what} onPress={() => { setWhat(i.what); if (i.env) setEnv(i.env); }} style={{ maxWidth: '100%' }} />
              ))}
            </View>
          ) : null}
          <Text style={[s.label, muted, { marginTop: 14 }]}>Aus welchem Umschlag</Text>
          <View role="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {envs.map((e) => (
              <Chip key={e.id} label={e.name.trim() || 'Ohne Namen'} selected={e.id === env} onPress={() => setEnv(e.id)} />
            ))}
          </View>
          <Text style={[s.label, muted, { marginTop: 14 }]}>Datum</Text>
          <View style={[s.row, { gap: 8 }]}>
            <IconButton accessibilityLabel="Einen Tag früher" onPress={() => shiftDay(-1)}><Icon name="back" size={20} color={t.ink} width={2.5} /></IconButton>
            <Text style={[T.body, ink, { flex: 1, textAlign: 'center', fontWeight: '600' }]}>
              {isToday ? 'Heute' : dayLabel(date) === 'gestern' ? 'Gestern' : longDay(date)}
            </Text>
            <IconButton accessibilityLabel="Einen Tag später" disabled={isToday} onPress={() => shiftDay(1)}><Icon name="next" size={20} color={t.ink} width={2.5} /></IconButton>
          </View>
        </Glass>
      </Screen>
      <BottomAction>
        <PrimaryButton label={p.edit ? 'Änderung speichern' : 'Ausgabe speichern'} solid disabled={!amt || !env} onPress={save} />
      </BottomAction>
    </View>
  );
}

/* ---------------- Gespeichert ---------------- */
export function SavedScreen(p: { settings: Settings; entry: Entry; list: Entry[]; onHome: () => void; onAgain: () => void }) {
  const { t, ink, muted } = useStyles();
  const [y, m] = p.entry.date.split('-').map(Number);
  const e = calc(p.settings, p.list, y, m - 1).envs.find((x) => x.id === p.entry.env);
  const txt = !e ? '' : e.left >= 0
    ? `In ${e.name} bleiben noch ${euro(e.left)} für ${MONTHS[m - 1]}.`
    : `${e.name} liegt jetzt ${euro(-e.left)} über dem Budget. Du kannst unter „Budget einrichten“ Geld aus einem anderen Umschlag umverteilen.`;
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 14, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <Glass radius={32} style={{ padding: 22, paddingTop: 28, maxWidth: 532, width: '100%', alignSelf: 'center' }}>
        <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: t.today, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={[ink, { fontSize: 26, fontWeight: '700' }]}>✓</Text>
        </View>
        <Text accessibilityRole="header" style={[T.h1, ink, { marginTop: 14 }]}>{euro(p.entry.amount)} gespeichert.</Text>
        <Text style={[T.body, muted, { marginTop: 8 }]}>{txt}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
          <PrimaryButton label="Zur Übersicht" onPress={p.onHome} style={{ flexGrow: 1, flexBasis: 140 }} />
          <GlassButton label="Noch eine" small={false} onPress={p.onAgain} style={{ flexGrow: 1, flexBasis: 140 }} />
        </View>
      </Glass>
    </View>
  );
}

/* ---------------- Budget einrichten ---------------- */
export type BackupProps = {
  last: string | null; msg: { text: string; error?: boolean } | null;
  onExport: () => void; onImport: () => void;
};

export function SetupScreen(p: {
  settings: Settings; firstRun: boolean; onChange: (s: Settings) => void; onDone: () => void; backup: BackupProps;
}) {
  const { t, ink, muted, red } = useStyles();
  const tt = totals(p.settings);
  const narrow = useWindowDimensions().width < 380;
  const set = (list: keyof Settings, rows: Row[]) => p.onChange({ ...p.settings, [list]: rows });
  const update = (list: keyof Settings, id: string, field: 'name' | 'amount', value: string) =>
    set(list, p.settings[list].map((r) => (r.id === id ? { ...r, [field]: value } : r)));

  const section = (title: string, list: keyof Settings, ph: string, add: string, hint: string, total: number) => (
    <Glass style={{ marginTop: 12, padding: 12, paddingTop: 16 }}>
      <View style={[s.wrapRow, { paddingHorizontal: 4 }]}>
        <Text style={[T.h2, ink]}>{title}</Text>
        <Text style={[T.small, ink, T.num, { fontWeight: '600', fontSize: 14 }]}>{euro(total)}</Text>
      </View>
      {hint ? <Text style={[T.small, muted, { marginHorizontal: 4, marginTop: 2 }]}>{hint}</Text> : null}
      {p.settings[list].map((r) => (
        <View key={r.id} style={[s.row, { gap: 6, marginTop: narrow ? 14 : 10, flexWrap: narrow ? 'wrap' : 'nowrap' }]}>
          <TextInput
            value={r.name}
            onChangeText={(v) => update(list, r.id, 'name', v)}
            placeholder={ph}
            placeholderTextColor={t.faint}
            accessibilityLabel="Bezeichnung"
            style={[s.field, narrow ? { width: '100%' } : { flex: 1, minWidth: 0 }, { backgroundColor: t.field, borderColor: t.edge, color: t.ink }]}
          />
          <TextInput
            value={r.amount}
            onChangeText={(v) => update(list, r.id, 'amount', v)}
            placeholder="0 €"
            placeholderTextColor={t.faint}
            keyboardType="decimal-pad"
            accessibilityLabel={`Betrag für ${r.name || ph}`}
            style={[s.field, T.num, narrow ? { flex: 1, minWidth: 0 } : { width: 118, textAlign: 'right' }, { backgroundColor: t.field, borderColor: t.edge, color: t.ink }]}
          />
          <DeleteButton label={`${r.name || 'Zeile'} entfernen`} onPress={() => set(list, p.settings[list].filter((x) => x.id !== r.id))} />
        </View>
      ))}
      <TintButton label={add} icon="+" onPress={() => set(list, [...p.settings[list], { id: uid(), name: '', amount: '' }])} style={{ marginTop: 12, marginBottom: 4 }} />
    </Glass>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <TopBar title="Budget einrichten" right={<PrimaryButton small label="Fertig" onPress={p.onDone} />} />
        {p.firstRun ? (
          <Text style={[T.body, muted, { marginTop: 14, marginHorizontal: 6 }]}>
            Trag dein Einkommen, deine festen Kosten und deine Umschläge ein. Du kannst alles später ändern.
          </Text>
        ) : null}
        <Glass style={{ marginTop: 12, padding: 18 }}>
          <Text style={[T.body, muted]}>Pro Monat ohne Umschlag</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[T.num, { fontSize: 34, fontWeight: '800', letterSpacing: -1, marginTop: 4 }, tt.free < 0 ? red : ink]}>
            {euro(tt.free)}
          </Text>
          <Text style={[T.small, muted, { marginTop: 4, fontSize: 14 }]}>
            {tt.free < 0
              ? 'Du hast mehr verteilt, als nach den Fixkosten übrig ist. Kürze einen Umschlag oder eine Fixkosten-Position.'
              : 'Einkommen minus Fixkosten minus Umschläge. Der Rest bleibt frei, zum Beispiel zum Sparen.'}
          </Text>
        </Glass>
        {section('Einkommen', 'income', 'z. B. Gehalt', 'Einnahme hinzufügen', '', tt.inc)}
        {section('Fixkosten', 'fixed', 'z. B. Miete', 'Fixkosten hinzufügen', 'Gehen jeden Monat automatisch ab.', tt.fix)}
        {section('Umschläge', 'env', 'z. B. Kleidung', 'Umschlag hinzufügen', 'So viel willst du pro Monat in jedem Bereich ausgeben.', tt.env)}
        <Glass style={{ marginTop: 12, padding: 16 }}>
          <Text style={[T.h2, ink, { marginHorizontal: 4 }]}>Sicherung</Text>
          <Text style={[T.small, muted, { marginHorizontal: 4, marginTop: 4, fontSize: 14 }]}>
            {p.firstRun
              ? 'Hast du schon eine Sicherung? Dann lies sie hier ein, statt alles neu einzutragen.'
              : 'Ausgaben, Termine, Gewohnheiten und Sparziele liegen nur auf diesem Gerät. Speichere ab und zu eine Sicherung, am besten über „In Dateien sichern“ in iCloud Drive.'}
          </Text>
          <Text style={[T.small, ink, { marginHorizontal: 4, marginTop: 8, fontWeight: '600', fontSize: 14 }]}>
            Letzte Sicherung: {p.backup.last ? fmtDate(p.backup.last) : 'noch nie'}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            <TintButton label="Sicherung speichern" onPress={p.backup.onExport} />
            <TintButton label="Sicherung einlesen" onPress={p.backup.onImport} />
          </View>
          {p.backup.msg ? (
            <Text accessibilityLiveRegion="polite" style={[T.small, { marginHorizontal: 4, marginTop: 10, fontWeight: '600', fontSize: 14 }, p.backup.msg.error ? red : ink]}>
              {p.backup.msg.text}
            </Text>
          ) : null}
        </Glass>
        <Text style={[T.small, muted, { margin: 12 }]}>Deine Angaben bleiben auf diesem Gerät.</Text>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  welcome: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  welcomeIcon: { width: 96, height: 96, borderRadius: 22 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 10, rowGap: 2 },
  itemMain: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: StyleSheet.hairlineWidth * 2 },
  label: { fontSize: 14, fontWeight: '600', marginHorizontal: 4, marginBottom: 6 },
  field: { height: 46, borderRadius: 23, borderWidth: 1, paddingHorizontal: 14, fontSize: 16 },
});
