import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MAX_CENTS, MONTHS, cents as toCents, dayLabel, eur, euro, iso, pushDigits, totals, type Settings } from './logic';
import { plusMonths } from './calendar';
import type { Shown } from './accounts';
import { GOAL_ICONS, canRemoveMove, goalTotals, left, monthsToGo, percent, saved, sortedMoves, type Goal } from './goals';
import { type as T } from './theme';
import {
  Amount, Bar, BottomAction, DangerButton, DeleteButton, Emoji, EmojiPicker, Glass, GlassButton, Choice, Grid, Headline, Keypad, MonthNav, PrimaryButton, Screen, Switch, TintButton, TopBar, useStyles,
} from './ui';

import { useShell } from './shellContext';

export type GoalDraft = Pick<Goal, 'name' | 'icon' | 'target' | 'by' | 'acc'>;
const byText = (by: string) => `${MONTHS[+by.slice(5, 7) - 1]} ${by.slice(0, 4)}`;

/* ---------------- Alle Sparziele ---------------- */
export function GoalsScreen(p: {
  goals: Goal[]; settings: Settings; rates: number; notice?: React.ReactNode; onBack: () => void;
  onOpen: (id: string) => void; onNew: () => void; onPay: (id: string) => void;
}) {
  const { ink, muted } = useStyles(), { page } = useShell();
  const tt = goalTotals(p.goals);
  const free = totals(p.settings, p.rates).free;
  const months = monthsToGo(tt.left, free);
  let head: string, sub: string;
  if (!p.goals.length) {
    head = 'Worauf sparst du?';
    sub = 'Lege ein Ziel an, zum Beispiel einen Urlaub, und zahle ein, wann du willst.';
  } else if (!tt.left) {
    head = 'Alle Ziele erreicht!';
    sub = `Du hast ${euro(tt.saved)} gespart.`;
  } else {
    head = `Du hast ${euro(tt.saved)} gespart.`;
    sub = `Es fehlen noch ${euro(tt.left)}.` + (months
      ? ` Mit den ${euro(free)}, die pro Monat ohne Umschlag übrig sind, dauert das noch etwa ${months === 1 ? 'einen Monat' : `${months} Monate`}.`
      : '');
  }
  return (
    <Screen>
      <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title="Sparziele" action={{ label: 'Sparziel', onPress: p.onNew }} />
      {p.notice}
      <Headline head={head} sub={sub} />
      <Grid>{p.goals.map((g) => {
        const rest = left(g);
        return (
          <Glass key={g.id} style={{ marginTop: 12, padding: 14 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${g.name} öffnen`} onPress={() => p.onOpen(g.id)} style={({ pressed }) => pressed && { opacity: 0.6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Emoji icon={g.icon} size={48} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={2} style={[T.body, ink, { fontSize: 16, fontWeight: '700' }]}>{g.name}</Text>
                  <Text style={[T.small, muted, T.num]}>{euro(saved(g))} von {euro(g.target)}</Text>
                </View>
                <Text style={[ink, T.num, { fontSize: 20, fontWeight: '800' }]}>{percent(g)} %</Text>
              </View>
              <View style={{ marginTop: 6 }}><Bar pct={percent(g)} /></View>
            </Pressable>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 12 }}>
              <Text style={[T.small, muted, T.num, { flexShrink: 1, fontSize: 14 }]}>{rest ? `Noch ${euro(rest)}${g.by ? `, bis ${byText(g.by)}` : ''}` : 'Geschafft!'}</Text>
              <TintButton label="Einzahlen" icon="+" onPress={() => p.onPay(g.id)} />
            </View>
          </Glass>
        );
      })}</Grid>
      {page ? null : <TintButton label="Sparziel anlegen" icon="+" onPress={p.onNew} style={{ marginTop: 14 }} />}
      <Text style={[T.small, muted, { margin: 12 }]}>Einzahlungen zählen nicht als Ausgabe und ändern dein Tagesbudget nicht.</Text>
    </Screen>
  );
}

/* ---------------- Ein Sparziel ---------------- */
export function GoalScreen(p: {
  goal: Goal; onBack: () => void; onEdit: () => void; onPay: () => void; onTake: () => void; onRemoveMove: (id: string) => void;
}) {
  const { t, ink, muted, red } = useStyles();
  const [blocked, setBlocked] = useState(false);
  const g = p.goal;
  const rest = left(g);
  const sum = saved(g);
  return (
    <Screen>
      <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} right={<GlassButton label="Ändern" onPress={p.onEdit} />} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 6, paddingTop: 18 }}>
        <Emoji icon={g.icon} size={60} />
        <Text accessibilityRole="header" style={[T.h1, ink, { flex: 1, fontSize: 25, lineHeight: 29 }]}>{g.name}</Text>
      </View>
      <Glass style={{ marginTop: 16, padding: 18 }}>
        <Text style={[ink, T.num, { fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.8 }]}>{euro(sum)}</Text>
        <Text style={[T.body, muted, T.num]}>von {euro(g.target)}, {percent(g)} %</Text>
        <View style={{ marginTop: 6 }}><Bar pct={percent(g)} /></View>
        <Text style={[T.body, ink, T.num, { marginTop: 12, fontWeight: '600' }]}>{rest ? `Es fehlen noch ${euro(rest)}${g.by ? ` bis ${byText(g.by)}` : ''}.` : 'Geschafft! Das Ziel ist erreicht.'}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
          <PrimaryButton small label="Einzahlen" onPress={p.onPay} style={{ flexGrow: 1 }} />
          {sum > 0 ? <GlassButton label="Entnehmen" onPress={p.onTake} style={{ flexGrow: 1 }} /> : null}
        </View>
      </Glass>
      <Glass style={{ marginTop: 12, paddingHorizontal: 18, paddingVertical: 14 }}>
        <Text style={[T.h2, ink]}>Buchungen</Text>
        {blocked ? <Text accessibilityRole="alert" style={[T.small, red, { marginTop: 6, fontWeight: '600' }]}>Lösche zuerst die Entnahme, sonst wäre mehr entnommen als eingezahlt.</Text> : null}
        {g.moves.length === 0 ? <Text style={[T.small, muted, { marginTop: 6 }]}>Noch nichts eingezahlt.</Text> : null}
        {sortedMoves(g).map((m, i) => (
          <View key={m.id} style={[s.move, i > 0 && { borderTopWidth: 1, borderTopColor: t.edge }]}>
            <View style={{ flex: 1 }}>
              <Text style={[T.body, ink, { fontWeight: '600' }]}>{m.amount > 0 ? 'Eingezahlt' : 'Entnommen'}</Text>
              <Text style={[T.small, muted]}>{dayLabel(m.date)}{m.date.slice(0, 4) !== String(new Date().getFullYear()) ? ` ${m.date.slice(0, 4)}` : ''}</Text>
            </View>
            <Text style={[T.body, ink, T.num, { fontWeight: '600' }]}>{m.amount > 0 ? '+' : ''}{euro(m.amount)}</Text>
            <DeleteButton
              label={`Buchung über ${euro(Math.abs(m.amount))} löschen`}
              onPress={() => { const ok = canRemoveMove(g, m.id); setBlocked(!ok); if (ok) p.onRemoveMove(m.id); }}
            />
          </View>
        ))}
      </Glass>
    </Screen>
  );
}

/* ---------------- Einzahlen und entnehmen ---------------- */
export function PayScreen(p: { goal: Goal; take: boolean; onCancel: () => void; onSave: (amount: number) => void }) {
  const { muted, red } = useStyles();
  const [value, setValue] = useState('');
  const amt = parseInt(value || '0', 10);
  const sum = saved(p.goal);
  const max = p.take ? sum : MAX_CENTS - sum;
  const tooMuch = amt > max;
  let hint: string;
  if (tooMuch) hint = p.take ? `Es sind nur ${euro(sum)} da.` : 'So viel passt nicht in ein Sparziel.';
  else if (p.take) hint = amt ? `Danach sind noch ${euro(sum - amt)} da.` : `Du kannst bis zu ${euro(sum)} entnehmen.`;
  else {
    const rest = p.goal.target - sum - amt;
    hint = rest > 0 ? (amt ? `Danach fehlen noch ${euro(rest)}.` : `Es fehlen noch ${euro(rest)}.`) : 'Damit ist das Ziel erreicht!';
  }
  const ok = amt > 0 && !tooMuch;
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Abbrechen" onPress={p.onCancel} />} title={p.take ? 'Entnehmen' : 'Einzahlen'} />
        <Amount cents={amt} />
        <Text style={[T.body, tooMuch ? [red, { fontWeight: '600' }] : muted, { marginHorizontal: 6, marginBottom: 14, minHeight: 42 }]}>{p.goal.icon} {p.goal.name}: {hint}</Text>
        <Keypad onKey={(key) => setValue(key === '⌫' ? value.slice(0, -1) : pushDigits(value, key).cents)} />
      </Screen>
      <BottomAction>
        <PrimaryButton label={p.take ? 'Entnahme speichern' : 'Einzahlung speichern'} solid disabled={!ok} onPress={() => ok && p.onSave(p.take ? -amt : amt)} />
      </BottomAction>
    </View>
  );
}

/* ---------------- Sparziel anlegen und ändern ---------------- */
export function GoalEditScreen(p: { goal?: Goal; accounts: Shown[]; onCancel: () => void; onSave: (d: GoalDraft) => void; onDelete?: () => void }) {
  const { t, muted, red } = useStyles();
  const [name, setName] = useState(p.goal?.name ?? '');
  const [icon, setIcon] = useState(p.goal?.icon ?? GOAL_ICONS[0]);
  const [amount, setAmount] = useState(p.goal ? eur(p.goal.target) : '');
  const first = iso(new Date()).slice(0, 7), step = (k: string, n: number) => plusMonths(k + '-01', n).slice(0, 7);
  const [by, setBy] = useState<string | null>(p.goal?.by ?? null), [acc, setAcc] = useState<string | null>(p.accounts.find((a) => a.id === p.goal?.acc)?.id ?? null);
  const target = toCents(amount);
  const tooBig = target > MAX_CENTS;
  const ok = !!name.trim() && target > 0 && !tooBig;
  const icons = GOAL_ICONS.includes(icon) ? GOAL_ICONS : [icon, ...GOAL_ICONS];
  const field = [s.field, { backgroundColor: t.field, borderColor: t.edge, color: t.ink }];
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Abbrechen" onPress={p.onCancel} />} title={p.goal ? 'Sparziel ändern' : 'Neues Sparziel'} />
        <Glass style={{ marginTop: 12, padding: 14 }}>
          <Text style={[s.label, muted]}>Worauf sparst du?</Text>
          <TextInput value={name} onChangeText={setName} maxLength={60} placeholder="z. B. Urlaub" placeholderTextColor={t.faint} accessibilityLabel="Name des Sparziels" returnKeyType="done" style={field} />
          <Text style={[s.label, muted, { marginTop: 16 }]}>Wie viel brauchst du?</Text>
          <TextInput value={amount} onChangeText={setAmount} placeholder="0 €" placeholderTextColor={t.faint} keyboardType="decimal-pad" accessibilityLabel="Zielbetrag" style={[field, T.num]} />
          <Text style={[T.small, tooBig ? [red, { fontWeight: '600' }] : muted, { marginHorizontal: 4, marginTop: 6 }]}>
            {tooBig ? 'Höchstens 10.000.000,00 €.' : target > 0 ? `Ziel: ${euro(target)}` : 'Trag einen Betrag ein.'}
          </Text>
          <View style={{ marginTop: 10 }}><Switch label="Bis zu einem Monat" hint={by ? 'Dann rechnet der Gehaltsplan aus, wie viel du jeden Monat brauchst.' : 'Zum Beispiel, wenn der Urlaub schon feststeht.'} on={!!by} onChange={(on) => setBy(on ? step(first, 6) : null)} /></View>
          {by ? <View style={{ alignItems: 'flex-start', marginTop: 8 }}><MonthNav label={byText(by)} minLabel={130} onPrev={() => setBy(step(by, -1) > first ? step(by, -1) : step(first, 1))} onNext={() => setBy(step(by, 1))} /></View> : null}
          {p.accounts.length ? <><Choice label="Auf welchem Konto liegt das Geld?" items={[{ id: null as string | null, label: 'Nicht festgelegt' }, ...p.accounts.map((a) => ({ id: a.id as string | null, label: a.name }))]} value={acc} onChange={setAcc} /><Text style={[T.small, muted, { marginHorizontal: 4, marginTop: 6 }]}>{acc ? 'Verteilst du dein Gehalt, bucht die App den Betrag für dieses Ziel dorthin um.' : 'Das ist nur für den Gehaltsplan wichtig.'}</Text></> : null}
          <Text style={[s.label, muted, { marginTop: 16 }]}>Symbol</Text>
          <EmojiPicker icons={icons} value={icon} onChange={setIcon} />
        </Glass>
        {p.onDelete ? <DangerButton label="Sparziel löschen" onPress={p.onDelete} /> : null}
      </Screen>
      <BottomAction>
        <PrimaryButton label={p.goal ? 'Änderung speichern' : 'Sparziel anlegen'} solid disabled={!ok} onPress={() => ok && p.onSave({ name: name.trim(), icon, target, by: by ?? undefined, acc: acc ?? undefined })} />
      </BottomAction>
    </View>
  );
}

const s = StyleSheet.create({
  move: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 },
  label: { fontSize: 14, fontWeight: '600', marginHorizontal: 4, marginBottom: 6 },
  field: { height: 46, borderRadius: 23, borderWidth: 1, paddingHorizontal: 14, fontSize: 16 },
});
