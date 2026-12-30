// Gehaltsplan: was nach den Fixkosten bleibt, wie viel in welchen Spartopf passt und was zum Ausgeben übrig ist.
import React, { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { MAX_CENTS, MONTHS, cents, eur, euro, plural } from './logic';
import { reason, shortfall, split, suggestTotal, type Cost, type Level, type Pot, type SalaryPlan } from './salary';
import { routeOf, wayText, type Shown } from './accounts';
import { shortDay } from './calendar';
import { everyText } from './moneyScreens';
import type { Goal } from './goals';
import { useShell } from './shellContext';
import { type as T, type Theme } from './theme';
import { BottomAction, Card, Emoji, Field, GlassButton, Headline, Icon, PrimaryButton, Screen, Segments, Split, Switch, TintButton, TopBar, useStyles } from './ui';

/** Runde Beträge ohne „,00“, das lässt sich leichter ändern. */
const plain = (c: number) => eur(c).replace(/,00$/, '');
const dayText = (d: string) => `${+d.slice(8)}. ${MONTHS[+d.slice(5, 7) - 1]}`;
const PARTS = (t: Theme) => ({ fix: t.cat.arbeit, save: t.cat.privat, free: t.cat.freizeit });

/** Balken: Fixkosten, Sparen, Ausgeben. Daneben stehen immer die Zahlen. */
function SplitBar({ fix, save, free }: { fix: number; save: number; free: number }) {
  const { t } = useStyles(), c = PARTS(t), l = ([[fix, c.fix], [save, c.save], [free, c.free]] as [number, string][]).filter(([v]) => v > 0);
  return <View aria-hidden style={{ flexDirection: 'row', gap: 2, height: 14, borderRadius: 7, overflow: 'hidden', marginTop: 10, marginBottom: 6, backgroundColor: t.track }}>{l.map(([v, color]) => <View key={color} style={{ flex: v, minWidth: 3, backgroundColor: color }} />)}</View>;
}
function Line({ label, sub, value, dot, strong, top, bad }: { label: string; sub?: string; value: string; dot?: string; strong?: boolean; top?: boolean; bad?: boolean }) {
  const { t, ink, muted, red } = useStyles();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: strong ? 46 : 40, paddingVertical: 4, borderTopWidth: top ? (strong ? 1.5 : 1) : 0, borderTopColor: strong ? t.accent : t.track }}>
      {dot ? <View aria-hidden style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dot }} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.body, ink, { fontWeight: strong ? '700' : '500' }]}>{label}</Text>
        {sub ? <Text style={[T.small, muted]}>{sub}</Text> : null}
      </View>
      <Text style={[T.num, bad ? red : ink, strong ? { fontSize: 20, lineHeight: 26, fontWeight: '800' } : { fontSize: 16, lineHeight: 22, fontWeight: '600' }]}>{value}</Text>
    </View>
  );
}
const costText = (c: Cost) => c.paid ? 'Schon bezahlt' : !c.due ? `${everyText(c.every)}, wieder im ${MONTHS[+c.date!.slice(5, 7) - 1]}. Das ist der Anteil für jetzt.` : [c.debt ? 'Rate' : '', c.date ? shortDay(c.date) : '', everyText(c.every)].filter(Boolean).join(', ') || 'Jeden Monat';

export function SalaryScreen(p: {
  plan: SalaryPlan; accounts: Shown[]; goals: Goal[]; balance: Record<string, number>; /** Was beim letzten Mal verteilt wurde. */ last: Record<string, number> | null; notice?: React.ReactNode;
  onBack: () => void; /** Das Gehalt ist da und wird eingetragen. */ onBook: () => void; /** Gehalt fürs Budget, wenn dort noch keins steht. */ onIncome: (text: string) => void; onReady: (key: string) => void;
  onShare: (amounts: Record<string, number>) => void; onTakeBack: () => void; onGoal: () => void; onAccount: () => void; onBills: () => void; onBudget: () => void;
}) {
  const { t, ink, muted, red } = useStyles(), { page } = useShell(), x = p.plan, c = PARTS(t);
  const [level, setLevel] = useState<Level>('mittel'), [typed, setTyped] = useState<Record<string, string>>({}), [open, setOpen] = useState(false), [again, setAgain] = useState(false), [pay, setPay] = useState('');
  const idea = useMemo(() => split(x, suggestTotal(x, level)), [x, level]);
  const want = (y: Pot) => (typed[y.id] != null ? cents(typed[y.id]) : idea[y.id] ?? 0), bad = (y: Pot) => want(y) < 0 || want(y) > MAX_CENTS || (!!typed[y.id]?.trim() && !/\d/.test(typed[y.id]));
  const shared = x.done.length > 0 && !again, sum = x.pots.reduce((a, y) => a + want(y), 0), save = shared ? x.put : sum, free = x.rest - save, left = free - x.spent - x.aside, wrong = x.pots.some(bad);
  const from = p.accounts.find((a) => a.id === x.pay?.acc), short = shared ? shortfall(x, 0, p.balance) : shortfall(x, x.pots.filter((y) => !y.goal || p.accounts.some((a) => a.id === p.goals.find((g) => g.id === y.id)?.acc && a.id !== from?.id)).reduce((a, y) => a + want(y), 0), x.before);
  const fill = (l: Record<string, number>) => setTyped(Object.fromEntries(x.pots.map((y) => [y.id, plain(Math.min(l[y.id] ?? 0, y.left ?? Infinity))])));
  // Was nicht vom Gehaltskonto abgeht, muss auf dem anderen Konto da sein.
  const others = p.accounts.filter((a) => from && a.id !== from.id).map((a) => { const l = x.costs.filter((y) => y.due && y.acc === a.id), need = l.filter((y) => !y.paid).reduce((s, y) => s + y.full, 0); return { a, sum: l.reduce((s, y) => s + y.full, 0), miss: need - (p.balance[a.id] ?? 0) }; }).filter((y) => y.sum > 0);
  /** Wohin das Geld eines Topfs geht. */
  const way = (id: string, amount?: number) => {
    const g = p.goals.find((y) => y.id === id), to = g ? p.accounts.find((a) => a.id === g.acc)?.id : p.accounts.find((a) => a.id === id)?.id;
    return !from ? '' : to && to !== from.id ? wayText(p.accounts, routeOf(p.accounts, from.id, to)) : g ? `Bleibt auf ${from.name}, für ${g.name} reserviert` : '';
  };

  const top = <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title="Gehaltsplan" />;
  if (!x.sum) return (
    <Screen>
      {top}{p.notice}
      <Headline head="Wie viel Gehalt bekommst du?" sub="Dann zieht die App deine Fixkosten ab und schlägt dir vor, wie viel du sparen kannst." />
      <Card style={{ marginTop: 16 }}>
        <Field first label="Gehalt im Monat, netto" value={pay} onChange={setPay} placeholder="0 €" money bad={cents(pay) > MAX_CENTS} hint={cents(pay) > MAX_CENTS ? 'Bitte prüfe den Betrag.' : 'Das ist der Betrag, der auf dem Konto ankommt.'} />
        <PrimaryButton small label="Gehalt speichern" disabled={cents(pay) <= 0 || cents(pay) > MAX_CENTS} onPress={() => p.onIncome(pay.trim())} style={{ marginTop: 14, alignSelf: 'flex-start' }} />
      </Card>
    </Screen>
  );

  const flow = (
    <Card title="So teilt es sich auf">
      <SplitBar fix={x.fix} save={Math.max(0, save)} free={Math.max(0, free)} />
      {x.income.map((y, i) => <Line key={y.name + i} top={i > 0} label={y.name} sub={y.date ? `Eingegangen am ${dayText(y.date)}` : 'Aus deinem Budget'} value={euro(y.amount)} />)}
      <Line top label="Fixkosten" dot={c.fix} value={euro(-x.fix)} />
      <TintButton label={open ? 'Fixkosten ausblenden' : 'Fixkosten ansehen'} onPress={() => setOpen(!open)} style={{ alignSelf: 'flex-start', marginBottom: 8 }} />
      {open ? (
        <View style={{ marginLeft: 20, marginBottom: 6 }}>
          {x.costs.map((y, i) => <Line key={y.id} top={i > 0} label={y.name} sub={costText(y) + (p.accounts.some((a) => a.id === y.acc) ? `, von ${p.accounts.find((a) => a.id === y.acc)!.name}` : '')} value={euro(y.amount)} />)}
          {others.map((y) => <Text key={y.a.id} style={[T.small, T.num, muted, { marginTop: 6 }]}>{euro(y.sum)} davon gehen von {y.a.name} ab.</Text>)}
          {x.costs.length ? null : <Text style={[T.small, muted]}>Noch keine eingetragen.</Text>}
          <TintButton label="Zu den Rechnungen" onPress={p.onBills} style={{ alignSelf: 'flex-start', marginTop: 8, marginBottom: 4 }} />
        </View>
      ) : null}
      {others.filter((y) => y.miss > 0).map((y) => <Text key={y.a.id} accessibilityLiveRegion="polite" style={[T.small, T.num, red, { fontWeight: '600', marginBottom: 8 }]}>Auf {y.a.name} fehlen noch {euro(y.miss)} für die Rechnungen, die dort abgehen. Denk ans Umbuchen.</Text>)}
      {x.costs.filter((y) => y.ready).map((y) => <View key={y.id} style={{ borderTopWidth: 1, borderTopColor: t.track }}><Switch label={`${y.name}: schon angespart`} hint={y.ready!.on ? `Fällig sind ${euro(y.full)}. Abgezogen wird nur der Anteil von ${euro(y.ready!.share)}.` : `Diesmal sind die ganzen ${euro(y.full)} dran und werden abgezogen.`} on={y.ready!.on} onChange={() => p.onReady(y.ready!.key)} /></View>)}
      <Line top strong label="Bleibt zum Planen" value={euro(x.rest)} bad={x.rest < 0} />
      <Line top label={shared ? 'Zurückgelegt' : 'Sparen'} sub={shared || !x.pots.length ? undefined : Object.keys(typed).length ? 'Deine Beträge' : 'Mein Vorschlag'} dot={c.save} value={euro(-save)} />
      <Line top strong label="Zum Ausgeben" dot={c.free} value={euro(free)} bad={free < 0} />
    </Card>
  );
  const tight = x.living > 0 && free < x.living;
  const rest = (
    <Card title={x.pay ? 'Noch verfügbar' : 'Verfügbar'}>
      <Text accessibilityLabel={`Verfügbar ${euro(left)}`} style={[T.num, left < 0 ? red : ink, { fontSize: 34, lineHeight: 42, fontWeight: '800', letterSpacing: -0.9, marginTop: 2 }]}>{euro(left)}</Text>
      <Text style={[T.body, muted, T.num]}>{left > 0 ? `Etwa ${euro(Math.floor(left / x.days / 100) * 100)} pro Tag bis zum ${dayText(x.until)}.` : left < 0 ? 'Damit bist du über dem, was dein Gehalt hergibt.' : 'Damit ist alles verteilt.'}</Text>
      {x.spent ? <Text style={[T.small, muted, T.num, { marginTop: 8 }]}>Seit dem {dayText(x.start)} schon ausgegeben: {euro(x.spent)}</Text> : null}
      {x.aside ? <Text style={[T.small, muted, T.num, { marginTop: 4 }]}>{x.aside > 0 ? `Zusätzlich zurückgelegt: ${euro(x.aside)}` : `Vom Ersparten geholt: ${euro(-x.aside)}`}</Text> : null}
      {x.living > 0 ? <Text style={[T.small, tight ? [red, { fontWeight: '600' }] : muted, T.num, { marginTop: 8 }]}>{tight ? `Für deine Umschläge hast du ${euro(x.living)} eingeplant. Dafür fehlen ${euro(x.living - free)}.` : `Darin stecken ${euro(x.living)} für deine Umschläge.`}</Text>
        : <TintButton label="Umschläge einrichten" onPress={p.onBudget} style={{ alignSelf: 'flex-start', marginTop: 10 }} />}
    </Card>
  );
  const warn = short ? <Text accessibilityLiveRegion="polite" style={[T.small, T.num, red, { fontWeight: '600', marginTop: 10 }]}>Auf {from!.name} {shared ? 'sind' : 'wären danach'} {euro(short.left)}. Für die offenen Rechnungen dort brauchst du {euro(short.bills)}.</Text> : null;
  const badge = (y: { goal: boolean; icon?: string; color?: Pot['color']; name: string }) => y.goal ? <Emoji icon={y.icon ?? '🎯'} size={38} /> : <View aria-hidden style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: t.cat[y.color ?? 'privat'], backgroundColor: t.cat[y.color ?? 'privat'] + (t.dark ? '55' : '2E') }}><Icon name="bank" size={17} color={t.ink} /></View>;

  const potsEmpty = (
    <Card title="Wohin mit dem Ersparten?">
      <Text style={[T.body, muted, T.num, { marginTop: 4 }]}>{suggestTotal(x, 'mittel') > 0 ? `Ungefähr ${euro(suggestTotal(x, 'mittel'))} könntest du diesmal zurücklegen. ` : ''}Leg dafür ein Sparziel an{p.accounts.length ? ' oder ein Unterkonto wie Tagesgeld' : ' oder trag dein Tagesgeld bei den Konten ein'}, dann schlage ich dir vor, wie viel wohin passt.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}><TintButton label="Sparziel anlegen" icon="+" onPress={p.onGoal} /><TintButton label="Konto anlegen" icon="+" onPress={p.onAccount} /></View>
    </Card>
  );
  const plan = (
    <Card title="Mein Vorschlag zum Sparen">
      {x.rest <= 0 ? <Text style={[T.body, muted, { marginTop: 4 }]}>Nach den Fixkosten bleibt diesmal nichts zum Sparen. Schau, ob du bei den Rechnungen etwas kürzen kannst.</Text> : (
        <>
          <Text style={[T.small, muted, { marginTop: 2, marginBottom: 10 }]}>{x.living ? 'Gerechnet mit dem, was nach Fixkosten und Umschlägen bleibt.' : 'Eine Faustregel ist, ein Fünftel vom Gehalt zu sparen.'} Du kannst jeden Betrag ändern.</Text>
          <Segments label="Wie viel möchtest du sparen?" items={[{ id: 'wenig', label: 'Weniger' }, { id: 'mittel', label: 'Mittel' }, { id: 'viel', label: 'Mehr' }]} value={level} onChange={(v) => { setLevel(v); setTyped({}); }} />
        </>
      )}
      <View style={{ marginTop: 6 }}>
        {x.pots.map((y, i) => (
          <View key={y.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: t.track }}>
            {badge(y)}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[T.body, ink, { fontWeight: '600' }]}>{y.name}</Text>
              <Text style={[T.small, muted, T.num]}>{reason(x, y, want(y))}</Text>
            </View>
            <View>
              <TextInput value={typed[y.id] ?? plain(idea[y.id] ?? 0)} onChangeText={(v) => setTyped({ ...typed, [y.id]: v })} onFocus={() => { if (!want(y)) setTyped({ ...typed, [y.id]: '' }); }} placeholder="0" placeholderTextColor={t.faint} keyboardType="decimal-pad" returnKeyType="done" maxLength={14}
                accessibilityLabel={`Betrag für ${y.name}`} style={[T.num, { width: 104, height: 44, borderRadius: 22, borderWidth: 1, paddingLeft: 10, paddingRight: 28, fontSize: 16, fontWeight: '600', textAlign: 'right', backgroundColor: t.field, borderColor: bad(y) ? t.red : t.edge, color: t.ink }]} />
              <Text aria-hidden style={[T.body, muted, { position: 'absolute', right: 12, top: 11, pointerEvents: 'none' }]}>€</Text>
            </View>
          </View>
        ))}
      </View>
      <Line top strong label="Zusammen" value={euro(sum)} bad={sum > x.rest} />
      {sum > Math.max(0, x.rest) ? <Text accessibilityLiveRegion="polite" style={[T.small, T.num, red, { fontWeight: '600' }]}>Das sind {euro(sum - Math.max(0, x.rest))} mehr, als nach den Fixkosten bleibt.</Text> : null}
      {warn}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        {p.last && x.pots.some((y) => p.last![y.id]) ? <TintButton label="Wie letztes Mal" onPress={() => fill(p.last!)} /> : null}
        {Object.keys(typed).length ? <TintButton label="Vorschlag wiederherstellen" onPress={() => setTyped({})} /> : null}
        <TintButton label="Sparziel" icon="+" onPress={p.onGoal} />
        {again && x.done.length ? <TintButton label="Doch so lassen" onPress={() => { setAgain(false); setTyped({}); }} /> : null}
      </View>
      {x.key == null ? <Text style={[T.small, muted, { marginTop: 10 }]}>Sobald dein Gehalt da ist, trägst du es ein. Dann kannst du es mit einem Tipp verteilen.</Text> : null}
    </Card>
  );
  const done = (
    <Card title="So hast du verteilt">
      {x.done.map((y, i) => { const pot = x.pots.find((z) => z.id === y.id), w = way(y.id); return (
        <View key={y.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: t.track }}>
          {badge(pot ?? { goal: false, name: y.name })}
          <View style={{ flex: 1, minWidth: 0 }}><Text style={[T.body, ink, { fontWeight: '600' }]}>{y.name}</Text>{w ? <Text style={[T.small, muted]}>{w}</Text> : null}</View>
          <Text style={[T.body, ink, T.num, { fontWeight: '700' }]}>{euro(y.amount)}</Text>
        </View>
      ); })}
      <Line top strong label="Zusammen" value={euro(x.put)} />
      {warn}
      {from && x.done.some((y) => / → /.test(way(y.id))) ? <Text style={[T.small, muted, { marginTop: 6 }]}>In der App ist alles eingetragen. Das Geld selbst überweist du in deiner Banking-App.</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        <TintButton label="Neu verteilen" onPress={() => { fill(Object.fromEntries(x.done.map((y) => [y.id, y.amount]))); setAgain(true); }} />
        <TintButton label="Rückgängig machen" onPress={p.onTakeBack} />
      </View>
    </Card>
  );
  const action = shared || !x.pots.length && x.key != null ? null : x.key == null ? <PrimaryButton label="Gehalt eintragen" onPress={p.onBook} /> : x.pots.length ? <PrimaryButton label={sum > 0 && !wrong ? `${euro(sum)} verteilen` : 'Verteilen'} solid disabled={wrong || sum <= 0 || sum > x.rest} onPress={() => { p.onShare(Object.fromEntries(x.pots.map((y) => [y.id, want(y)]))); setAgain(false); setTyped({}); }} /> : null;
  const side = shared ? done : x.pots.length ? plan : potsEmpty;
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={action && !page ? 92 : 24}>
        {top}{p.notice}
        <Headline over={x.rest < 0} head={x.rest < 0 ? `Für die Fixkosten fehlen ${euro(-x.rest)}.` : `Nach den Fixkosten bleiben ${euro(x.rest)}.`} sub={x.pay ? `Dein Gehalt vom ${dayText(x.pay.date)} ist für die Zeit bis zum ${dayText(x.until)}.` : 'So sieht es aus, wenn dein nächstes Gehalt kommt.'} />
        {page ? <Split from={680} left={<>{flow}{rest}</>} right={<>{side}{action ? <View style={{ marginTop: 14 }}>{action}</View> : null}</>} /> : <>{flow}{side}{rest}</>}
        <Text style={[T.small, muted, { margin: 12 }]}>Das ist eine Rechenhilfe mit einfachen Faustregeln und keine Finanzberatung.</Text>
      </Screen>
      {action ? <BottomAction>{action}</BottomAction> : null}
    </View>
  );
}

/** Karte für die Finanz-Übersicht. */
export function SalaryCard({ plan: x, onOpen }: { plan: SalaryPlan; onOpen: () => void }) {
  const { ink, muted, red } = useStyles(), done = x.done.length > 0, left = x.rest - x.put - x.spent - x.aside;
  if (!x.sum) return (
    <Card title="Gehaltsplan">
      <Text style={[T.body, muted, { marginTop: 4 }]}>Trag dein Gehalt ein. Dann siehst du, was nach den Fixkosten bleibt und wie viel du sparen kannst.</Text>
      <TintButton label="Gehaltsplan öffnen" onPress={onOpen} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
    </Card>
  );
  return (
    <Card title="Gehaltsplan" right={x.pay && !done ? undefined : <TintButton label="Ansehen" onPress={onOpen} />}>
      <Text style={[T.num, (done ? left : x.rest) < 0 ? red : ink, { fontSize: 28, lineHeight: 35, fontWeight: '800', letterSpacing: -0.6 }]}>{euro(done ? left : x.rest)}</Text>
      <Text style={[T.small, muted, T.num]}>{done ? `noch verfügbar bis zum ${dayText(x.until)}, ${euro(x.put)} zurückgelegt` : x.pay ? `bleiben nach den Fixkosten von deinem Gehalt vom ${dayText(x.pay.date)}` : 'bleiben nach den Fixkosten, wenn dein Gehalt kommt'}</Text>
      {x.pay && !done ? <PrimaryButton small label="Gehalt verteilen" onPress={onOpen} style={{ marginTop: 12, alignSelf: 'flex-start' }} /> : null}
    </Card>
  );
}
