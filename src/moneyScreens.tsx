// Rechnungen, Abos und Schulden.
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { MAX_CENTS, MONTHS, cents, dayLabel, eur, euro, perMonth, plural, type Row, type Settings } from './logic';
import { plusMonths, relDay, shortDay } from './calendar';
import { EVERY, billsByAccount, billsIn, leftOn, openPerAccount, schedule, unassigned, type Bill, type Debt, type MoneyData } from './money';
import { type as T } from './theme';
import { Bar, BottomAction, Card, CheckRow, Choice, DangerButton, DeleteButton, Field, Glass, GlassButton, Grid, Headline, MonthNav, PrimaryButton, Screen, TintButton, TopBar, useStyles } from './ui';
import { DateField } from './when';
import { NO_ACCOUNT, counts, labelled, type Account } from './accounts';
import { AfterBills, AssignCard, Badge } from './accountScreens';
import { useShell } from './shellContext';

const monthYear = (d: string) => `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
export const everyText = (n: number) => (n === 1 ? '' : EVERY.find((e) => e.id === n)?.label.toLowerCase() ?? '');
export const billInfo = (b: Bill, today: string) => [b.kind === 'debt' ? 'Rate' : '', b.date ? relDay(b.date, today) || shortDay(b.date) : 'Tag fehlt noch', everyText(b.every)].filter(Boolean).join(', ');
/** Welches Konto dran ist und ob der Betrag dort schon abging. */
const accInfo = (b: Bill, m: MoneyData, today: string) => {
  const x = b.paid ? m.moves.find((y) => y.id === b.key) : undefined, a = labelled(m.accounts).find((y) => y.id === (x?.acc ?? (b.paid ? '' : b.acc)));
  return !a ? '' : !x ? `, von ${a.name}` : counts(a, x, today) ? `, von ${a.name} abgebucht` : `, im Stand von ${a.name} schon enthalten`;
};
const isLate = (b: Bill, today: string) => !b.paid && !!b.date && b.date < today;

/* ---------------- Rechnungen ---------------- */
export function BillsScreen(p: {
  settings: Settings; money: MoneyData; /** Stand aller Konten. */ balance: Record<string, number>; today: string; vy: number; vm: number; notice?: React.ReactNode; onBack: () => void; onPrev: () => void; onNext: () => void;
  onPaid: (key: string) => void; /** Holt eine Rechnung zurück, die ausfallen sollte. */ onReturn: (b: Bill) => void; onOpen: (b: Bill) => void; onNew: () => void; onDebts: () => void; onAssign: (acc: string) => void;
}) {
  const { t, ink, muted } = useStyles(), { page } = useShell();
  const key = `${p.vy}-${String(p.vm + 1).padStart(2, '0')}`, list = billsIn(p.settings, p.money, key), out = billsIn(p.settings, p.money, key, true), open = list.filter((b) => !b.paid), sum = (l: Bill[]) => l.reduce((a, b) => a + b.amount, 0);
  const avg = p.settings.fixed.reduce((a, r) => a + perMonth(r), 0);
  const head = !list.length ? (out.length ? 'Diesen Monat ist nichts zu zahlen.' : 'Keine Rechnungen in diesem Monat.') : !open.length ? 'Alles bezahlt!' : `Noch ${euro(sum(open))} offen.`;
  const sub = !list.length ? out.length ? `Im ${MONTHS[p.vm]} fällt alles aus.` : 'Leg Miete, Handy, Abos und alles an, was regelmäßig abgeht.' : open.length ? `${plural(open.length, 'Rechnung', 'Rechnungen')} von ${list.length}, im ${MONTHS[p.vm]} sind es zusammen ${euro(sum(list))}.` : `Im ${MONTHS[p.vm]} waren es zusammen ${euro(sum(list))}.`;
  // Je Konto eine Karte. Vom Stand abgezogen wird nur, was jetzt offen ist oder im nächsten Monat kommt.
  const groups = billsByAccount(list, p.money), split = groups.some((g) => g.acc), now = p.today.slice(0, 7), next = plusMonths(now + '-01', 1).slice(0, 7);
  const due = (key === now ? [now] : key === next ? [now, next] : []).map((k) => ({ k, open: openPerAccount(p.settings, p.money, k) }));
  const row = (b: Bill, i: number) => <CheckRow key={b.key} line={i > 0} on={b.paid} label={b.name} sub={billInfo(b, p.today) + (isLate(b, p.today) ? ', überfällig' : '') + (split && !b.paid ? '' : accInfo(b, p.money, p.today))} right={euro(b.amount)} rightRed={isLate(b, p.today)} onCheck={() => p.onPaid(b.key)} onPress={() => p.onOpen(b)} />;
  const foot = (bills: Bill[], id?: string) => {
    const left = bills.filter((b) => !b.paid), minus = due.flatMap(({ k, open: o }) => (id && o[id] ? [{ ...o[id], ...(due.length > 1 ? { when: `im ${MONTHS[+k.slice(5, 7) - 1]}` } : {}) }] : []));
    return (
      <>
        {id && due.length ? <AfterBills balance={p.balance[id]} minus={minus} /> : null}
        <Text style={[T.small, muted, T.num, { marginTop: 8 }]}>
          {!id ? `${left.length ? `Noch ${euro(sum(left))} offen` : `Zusammen ${euro(sum(bills))}`}. Tippe auf eine Rechnung, um ein Konto zu wählen.`
            : !due.length ? `Zusammen ${euro(sum(bills))}${left.length && left.length < bills.length ? `, davon ${euro(sum(left))} offen` : ''}.`
              : key === next ? 'Einnahmen bis dahin sind noch nicht dabei.'
                : !left.length ? 'Hier ist alles bezahlt.' : left.some((b) => isLate(b, p.today)) ? 'Ist etwas Überfälliges schon abgebucht? Dann hak es ab, sonst wird es doppelt abgezogen.' : `Im ${MONTHS[p.vm]} sind es hier zusammen ${euro(sum(bills))}.`}
        </Text>
      </>
    );
  };
  const cards = groups.map(({ acc, bills }) => (
    <Card key={acc?.id ?? '-'}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 }}>
        {acc ? <Badge name={acc.name} color={acc.color} size={34} /> : null}
        <Text accessibilityRole="header" style={[T.h2, ink, { flex: 1, minWidth: 0 }]}>{acc?.name ?? 'Ohne Konto'}</Text>
      </View>
      {bills.map(row)}
      {foot(bills, acc?.id)}
    </Card>
  ));
  const outCard = out.length ? (
    <Card key="aus" title={`Fällt im ${MONTHS[p.vm]} aus`}>
      {out.map((b, i) => (
        <View key={b.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58, borderTopWidth: i ? 1 : 0, borderTopColor: t.track }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${b.name} öffnen, fällt aus, ${euro(b.amount)}`} onPress={() => p.onOpen(b)} style={({ pressed }) => [{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
            <Text style={[T.body, ink, { fontWeight: '600' }]}>{b.name}</Text>
            <Text style={[T.small, muted, T.num]}>{euro(b.amount)}{b.date ? `, ${relDay(b.date, p.today) || shortDay(b.date)}` : ''}</Text>
          </Pressable>
          <TintButton label="Doch zahlen" onPress={() => p.onReturn(b)} />
        </View>
      ))}
      <Text style={[T.small, muted, T.num, { marginTop: 8 }]}>{euro(sum(out))} weniger in diesem Monat. Danach geht es normal weiter.</Text>
    </Card>
  ) : null;
  const all = [...(split ? cards : list.length ? [<Card key="alle">{list.map(row)}</Card>] : []), ...(outCard ? [outCard] : [])], wide = all.length > 1 && (split || page);
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title="Rechnungen" action={{ label: 'Rechnung', onPress: p.onNew }} />
        <View style={{ alignItems: page ? 'flex-start' : 'center', marginTop: page ? 0 : 10 }}><MonthNav label={`${MONTHS[p.vm]} ${p.vy}`} minLabel={128} onPrev={p.onPrev} onNext={p.onNext} /></View>
        {p.notice}
        <Headline head={head} sub={sub} />
        {wide ? <Grid max={2}>{all}</Grid> : null}
        <View style={{ maxWidth: 720 }}>
        {wide ? null : all}
        <AssignCard accounts={p.money.accounts} count={unassigned(p.settings, p.money, p.today)} onAssign={p.onAssign} />
        <TintButton label="Zu den Schulden" onPress={p.onDebts} style={{ marginTop: 12 }} />
        <Text style={[T.small, muted, { margin: 12 }]}>
          Rechnungen sind deine Fixkosten{avg ? `, im Schnitt ${euro(avg)} im Monat` : ''}. Sie zählen nicht als Ausgabe aus einem Umschlag. Mit Tag stehen sie auch im Kalender. Möchtest du eine mal nicht zahlen, tippe sie an und lass sie für den Monat ausfallen.{p.money.accounts.length ? ' Hat eine Rechnung ein Konto, geht der Betrag beim Abhaken dort ab. Tippe auf eine Rechnung, um das Konto zu ändern.' : ''}
        </Text>
        </View>
      </Screen>
      <BottomAction><PrimaryButton label="Rechnung anlegen" onPress={p.onNew} /></BottomAction>
    </View>
  );
}

/** Auswahl, von welchem Konto etwas abgeht. Ohne Konten erscheint nichts. */
function AccountChoice({ accounts, value, onChange, hint }: { accounts: Account[]; value: string | null; onChange: (id: string | null) => void; hint: string }) {
  const { muted } = useStyles();
  if (!accounts.length) return null;
  return (
    <Card>
      <Choice first label="Von welchem Konto?" items={[...accounts.map((a) => ({ id: a.id as string | null, label: a.name })), { id: null, label: 'Kein Konto' }]} value={value} onChange={onChange} />
      <Text style={[T.small, muted, { marginHorizontal: 4, marginTop: 8 }]}>{hint}</Text>
    </Card>
  );
}
function DayPicker({ value, onChange, none }: { value: number | null; onChange: (d: number | null) => void; none?: boolean }) {
  const { t } = useStyles();
  return (
    <View role="radiogroup" aria-label="Tag im Monat" style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 2 }}>
      {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => {
        const on = d === value;
        return (
          <Pressable key={d} role="radio" aria-checked={on} accessibilityLabel={`Am ${d}.`} onPress={() => onChange(on && none ? null : d)} style={({ pressed }) => [{ width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
            <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.btn : t.field }}>
              <Text style={[T.num, { fontSize: 15, fontWeight: on ? '800' : '500', color: on ? t.btnText : t.ink }]}>{d}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function BillEditScreen(p: {
  row?: Row; month: number; accounts: Account[]; /** Der Monat, der ausfallen kann, als JJJJ-MM. */ pause?: { key: string; state: 'offen' | 'aus' | 'bezahlt' }; today: string;
  onPause: (off: boolean) => void; onCancel: () => void; /** stay: danach geht es im Formular noch weiter. */ onSave: (r: Omit<Row, 'id'>, stay?: boolean) => void; onDelete?: () => void;
}) {
  const { ink, muted } = useStyles();
  const [name, setName] = useState(p.row?.name ?? '');
  const [amount, setAmount] = useState(p.row?.amount ?? '');
  const [day, setDay] = useState<number | null>(p.row?.day ?? null);
  const [every, setEvery] = useState(p.row?.every ?? 1);
  const [month, setMonth] = useState(p.row?.month ?? p.month);
  const [acc, setAcc] = useState(p.accounts.find((a) => a.id === p.row?.acc)?.id ?? null);
  const c = cents(amount), bad = c > MAX_CENTS || c < 0, ok = !!name.trim() && c > 0 && !bad;
  const save = (stay = false) => p.onSave({ name: name.trim(), amount, ...(day ? { day } : {}), ...(every > 1 ? { every, month } : {}), ...(p.accounts.length ? { acc: acc ?? NO_ACCOUNT } : {}) }, stay);
  // Was im Formular schon geändert ist, geht beim Aussetzen nicht verloren.
  const r = p.row, dirty = !!r && (name !== r.name || amount !== r.amount || day !== (r.day ?? null) || every !== (r.every ?? 1) || (every > 1 && month !== r.month) || acc !== (p.accounts.find((a) => a.id === r.acc)?.id ?? null));
  const pause = (off: boolean) => { if (dirty) save(true); p.onPause(off); };
  const x = p.pause, when = x ? MONTHS[+x.key.slice(5) - 1] + (x.key.slice(0, 4) === p.today.slice(0, 4) ? '' : ` ${x.key.slice(0, 4)}`) : '';
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Abbrechen" onPress={p.onCancel} />} title={p.row ? 'Rechnung ändern' : 'Neue Rechnung'} />
        {x ? (
          <Card>
            <Text style={[T.body, ink, { fontWeight: '700' }]}>{x.state === 'bezahlt' ? `Im ${when} schon bezahlt` : x.state === 'aus' ? `Fällt im ${when} aus` : `Im ${when} nicht zahlen?`}</Text>
            <Text style={[T.small, muted, { marginTop: 2 }]}>{x.state === 'bezahlt' ? 'Soll sie doch ausfallen, nimm zuerst den Haken weg.' : x.state === 'aus' ? 'Sie zählt in diesem Monat nirgends mit. Danach geht es normal weiter.' : 'Dann zählt sie nur in diesem Monat nicht mit. Danach geht es normal weiter.'}</Text>
            {x.state === 'bezahlt' ? null : <TintButton label={x.state === 'aus' ? 'Doch zahlen' : `Im ${when} ausfallen lassen`} disabled={dirty && !ok} onPress={() => pause(x.state !== 'aus')} style={{ marginTop: 10, alignSelf: 'flex-start' }} />}
          </Card>
        ) : null}
        <Card>
          <Field first label="Wofür?" name="Bezeichnung" value={name} onChange={setName} placeholder="z. B. Handyvertrag" maxLength={60} />
          <Field label="Betrag" value={amount} onChange={setAmount} placeholder="0 €" money bad={bad} hint={bad ? 'Bitte prüfe den Betrag.' : c > 0 && every > 1 ? `Das sind ${euro(Math.round(c / every))} im Monat.` : undefined} />
          <Choice label="Wie oft?" items={EVERY} value={every} onChange={setEvery} />
          {every > 1 ? <Choice label={every === 12 ? 'In welchem Monat?' : 'Zum Beispiel in welchem Monat?'} items={MONTHS.map((m, i) => ({ id: i + 1, label: m.length > 4 ? m.slice(0, 3) + '.' : m }))} value={month} onChange={setMonth} /> : null}
        </Card>
        <Card title="Am wievielten?">
          <Text style={[T.small, muted, { marginBottom: 6 }]}>{day == null ? 'Mit Tag steht die Rechnung im Kalender.' : day > 28 ? 'Hat ein Monat den Tag nicht, zählt der letzte.' : `Immer am ${day}. des Monats.`}</Text>
          <DayPicker value={day} onChange={setDay} none />
        </Card>
        <AccountChoice accounts={p.accounts} value={acc} onChange={setAcc} hint={acc ? 'Hakst du die Rechnung als bezahlt ab, geht der Betrag dort ab.' : 'Die Rechnung ändert dann keinen Kontostand.'} />
        {p.onDelete ? <DangerButton label="Rechnung löschen" onPress={p.onDelete} /> : null}
      </Screen>
      <BottomAction>
        <PrimaryButton label={p.row ? 'Änderung speichern' : 'Rechnung speichern'} solid disabled={!ok} onPress={() => ok && save()} />
      </BottomAction>
    </View>
  );
}

/* ---------------- Schulden ---------------- */
const endText = (d: Debt, today: string) => {
  if (leftOn(d, today) === 0) return 'Abbezahlt!';
  const s = schedule(d);
  return s.ok ? `Schuldenfrei: ${monthYear(s.pays.length ? s.pays[s.pays.length - 1].date : today)}` : 'Die Rate deckt die Zinsen nicht.';
};
export function DebtsScreen(p: { debts: Debt[]; today: string; notice?: React.ReactNode; onBack: () => void; onOpen: (id: string) => void; onNew: () => void }) {
  const { ink, muted, red } = useStyles();
  const left = p.debts.reduce((a, d) => a + leftOn(d, p.today), 0), all = p.debts.reduce((a, d) => a + d.start, 0);
  const ends = p.debts.map((d) => schedule(d)), last = ends.flatMap((s) => (s.pays.length ? [s.pays[s.pays.length - 1].date] : [])).sort().pop();
  const head = !p.debts.length ? 'Keine Schulden eingetragen.' : left ? `Noch ${euro(left)} offen.` : 'Alles abbezahlt!';
  const sub = !p.debts.length ? 'Trag ein, was du abbezahlst, zum Beispiel eine Ratenzahlung. Dann siehst du, wann du fertig bist.' : left && ends.every((s) => s.ok) && last ? `Du bist im ${monthYear(last)} schuldenfrei.` : left ? '' : `Du hast ${euro(all)} geschafft.`;
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} title="Schulden" action={{ label: 'Schulden', onPress: p.onNew }} />
        {p.notice}
        <Headline head={head} sub={sub} />
        <Grid>{p.debts.map((d) => {
          const l = leftOn(d, p.today), ok = schedule(d).ok;
          return (
            <Pressable key={d.id} accessibilityRole="button" accessibilityLabel={`${d.name}, noch ${euro(l)} offen`} onPress={() => p.onOpen(d.id)} style={({ pressed }) => pressed && { opacity: 0.7 }}>
              <Glass style={{ marginTop: 12, padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
                  <Text style={[T.h2, ink, { flex: 1 }]}>{d.name}</Text>
                  <Text style={[ink, T.num, { fontSize: 16, fontWeight: '700' }]}>{euro(l)}</Text>
                </View>
                <Text style={[T.small, ok ? muted : red, T.num, { fontSize: 14, marginTop: 2 }]}>{euro(d.monthly)} am {d.day}., {endText(d, p.today)}</Text>
                <View style={{ marginTop: 4 }}><Bar pct={((d.start - l) / d.start) * 100} /></View>
              </Glass>
            </Pressable>
          );
        })}</Grid>
        <Text style={[T.small, muted, { margin: 12 }]}>Raten zählen im Budget wie Fixkosten und stehen im Kalender.</Text>
      </Screen>
      <BottomAction><PrimaryButton label="Schulden eintragen" onPress={p.onNew} /></BottomAction>
    </View>
  );
}

export function DebtScreen(p: { debt: Debt; today: string; onBack: () => void; onEdit: () => void; onExtra: (amount: number) => void; onRemoveExtra: (id: string) => void }) {
  const { ink, muted, red } = useStyles();
  const [text, setText] = useState('');
  const d = p.debt, left = leftOn(d, p.today), s = schedule(d), amt = cents(text), bad = amt > left;
  const next = s.pays.find((x) => x.date > p.today), rest = s.pays.filter((x) => x.date > p.today).length;
  return (
    <Screen>
      <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} right={<GlassButton label="Ändern" onPress={p.onEdit} />} />
      <Headline head={d.name} sub={endText(d, p.today)} over={!s.ok && left > 0} />
      <Card>
        <Text style={[ink, T.num, { fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.8 }]}>{euro(left)}</Text>
        <Text style={[T.body, muted, T.num]}>offen von {euro(d.start)}</Text>
        <Bar pct={((d.start - left) / d.start) * 100} />
        {next ? <Text style={[T.body, ink, T.num, { marginTop: 12, fontWeight: '600' }]}>Nächste Rate: {euro(next.pay)}, {relDay(next.date, p.today) || shortDay(next.date)}</Text> : null}
        <Text style={[T.small, muted, T.num, { fontSize: 14, marginTop: 2 }]}>{[s.ok && rest ? `noch ${plural(rest, 'Rate', 'Raten')}` : '', d.rate ? `${String(d.rate).replace('.', ',')} % Zinsen im Jahr` : 'ohne Zinsen'].filter(Boolean).join(', ')}</Text>
        {!s.ok && left ? <Text style={[T.body, red, { marginTop: 8, fontWeight: '600' }]}>So wird die Schuld nicht kleiner. Erhöhe die Rate.</Text> : null}
      </Card>
      {left ? (
        <Card title="Extra zurückgezahlt?">
          <Field label="Betrag" name="Sonderzahlung" value={text} onChange={setText} placeholder="0 €" money bad={bad} hint={bad ? `Offen sind nur ${euro(left)}.` : 'Zählt ab heute.'} />
          <PrimaryButton small label="Sonderzahlung eintragen" disabled={!(amt > 0) || bad} onPress={() => { p.onExtra(amt); setText(''); }} style={{ marginTop: 12 }} />
        </Card>
      ) : null}
      {d.extra.length ? (
        <Card title="Sonderzahlungen">
          {d.extra.slice().reverse().map((x) => (
            <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
              <Text style={[T.body, muted, { flex: 1 }]}>{dayLabel(x.date)}</Text>
              <Text style={[T.body, ink, T.num, { fontWeight: '600' }]}>{euro(x.amount)}</Text>
              <DeleteButton label={`Sonderzahlung über ${euro(x.amount)} löschen`} onPress={() => p.onRemoveExtra(x.id)} />
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

export function DebtEditScreen(p: { debt?: Debt; today: string; accounts: Account[]; onCancel: () => void; onSave: (d: Omit<Debt, 'id' | 'extra'>) => void; onDelete?: () => void }) {
  const o = p.debt;
  const [name, setName] = useState(o?.name ?? '');
  const [start, setStart] = useState(o ? eur(o.start) : '');
  const [monthly, setMonthly] = useState(o ? eur(o.monthly) : '');
  const [rate, setRate] = useState(o?.rate ? String(o.rate).replace('.', ',') : '');
  const [day, setDay] = useState<number | null>(o?.day ?? 1);
  const [since, setSince] = useState(o?.since ?? p.today);
  const [acc, setAcc] = useState(p.accounts.find((a) => a.id === o?.acc)?.id ?? null);
  const a = cents(start), m = cents(monthly), r = rate.trim() ? Number(rate.trim().replace('%', '').replace(',', '.')) : 0;
  const badA = a > MAX_CENTS, badM = m > MAX_CENTS, badR = !(r >= 0 && r <= 30);
  const ok = !!name.trim() && a > 0 && m > 0 && !badA && !badM && !badR && !!day;
  const test = ok ? schedule({ id: 'x', extra: o?.extra ?? [], name, start: a, monthly: m, rate: r, day: day!, since }) : null;
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Abbrechen" onPress={p.onCancel} />} title={o ? 'Schulden ändern' : 'Schulden eintragen'} />
        <Card>
          <Field first label="Wofür?" name="Bezeichnung" value={name} onChange={setName} placeholder="z. B. Laptop auf Raten" maxLength={60} />
          <Field label="Noch offen" value={start} onChange={setStart} placeholder="0 €" money bad={badA} hint={badA ? 'Höchstens 10.000.000,00 €.' : undefined} />
          <DateField label="Stand vom" value={since} required onChange={(d) => d && setSince(d)} today={p.today} />
          <Field label="Rate im Monat" value={monthly} onChange={setMonthly} placeholder="0 €" money bad={badM || (test ? !test.ok : false)} hint={test ? (test.ok ? (test.pays.length ? `Schuldenfrei: ${monthYear(test.pays[test.pays.length - 1].date)}` : '') : 'Die Rate deckt die Zinsen nicht.') : undefined} />
          <Field label="Zinsen im Jahr, in Prozent" name="Zinsen" value={rate} onChange={setRate} placeholder="0" money bad={badR} hint={badR ? 'Zwischen 0 und 30.' : undefined} />
        </Card>
        <Card title="Rate am wievielten?"><View style={{ marginTop: 6 }}><DayPicker value={day} onChange={setDay} /></View></Card>
        <AccountChoice accounts={p.accounts} value={acc} onChange={setAcc} hint={acc ? 'Hakst du eine Rate bei den Rechnungen ab, geht sie dort ab.' : 'Die Raten ändern dann keinen Kontostand.'} />
        {p.onDelete ? <DangerButton label="Schulden löschen" onPress={p.onDelete} /> : null}
      </Screen>
      <BottomAction><PrimaryButton label={o ? 'Änderung speichern' : 'Schulden speichern'} solid disabled={!ok} onPress={() => ok && p.onSave({ name: name.trim(), start: a, monthly: m, rate: r, day: day!, since, ...(p.accounts.length ? { acc: acc ?? NO_ACCOUNT } : {}) })} /></BottomAction>
    </View>
  );
}
