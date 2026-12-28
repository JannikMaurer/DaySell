// Ein Termin: ansehen, anlegen, ändern, löschen.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MAX_CENTS, cents, envName, eur, euro, longDay, type Entry, type Settings } from './logic';
import { DAY_SHORT, sortDays } from './habits';
import {
  CATS, WEEK, catName, clock, dayNum, monthWeeks, nthText, plusDays, plusMonths, ruleText, sameRule, shortDay, shortMonth, weekday, whenText,
  type CalEvent, type CatId, type Draft, type Freq, type Occ, type Rule, type Scope,
} from './calendar';
import { DangerButton } from './habitScreens';
import { type as T } from './theme';
import { BottomAction, Chip, Glass, GlassButton, Icon, IconButton, MonthNav, PrimaryButton, Screen, Sheet, Switch, TintButton, TopBar, useStyles } from './ui';

/** Fragt bei Serien, was gemeint ist. */
function ScopeSheet({ title, scopes, danger, onPick, onClose }: { title: string; scopes: Scope[]; danger?: boolean; onPick: (s: Scope) => void; onClose: () => void }) {
  const names: Record<Scope, string> = { one: 'Nur diesen Termin', following: 'Diesen und alle folgenden', all: 'Alle Termine der Serie' };
  const { t } = useStyles();
  return (
    <Sheet title={title} text="Der Termin wiederholt sich." onClose={onClose}>
      {scopes.map((s) => <GlassButton key={s} label={names[s]} small={false} onPress={() => onPick(s)} textStyle={danger ? { color: t.red } : undefined} />)}
      <TintButton label="Abbrechen" onPress={onClose} />
    </Sheet>
  );
}

/* ---------------- Ansehen ---------------- */
export function EventScreen(p: {
  o: Occ; today: string; settings: Settings; entry?: Entry; notice?: React.ReactNode;
  onBack: () => void; onEdit: () => void; onCopy: () => void; onDelete: (s: Scope) => void; onSpend: () => void; onEntry: (e: Entry) => void;
}) {
  const { t, ink, muted } = useStyles();
  const [ask, setAsk] = useState(false);
  const { ev } = p.o;
  const fact = (label: string, value: string, extra?: string) => (
    <View style={{ paddingVertical: 9 }}>
      <Text style={[T.small, muted]}>{label}</Text>
      <Text selectable style={[T.body, ink, { fontSize: 16, lineHeight: 23, fontWeight: '600' }]}>{value}</Text>
      {extra ? <Text style={[T.small, muted, { fontSize: 14 }]}>{extra}</Text> : null}
    </View>
  );
  return (
    <Screen>
      <TopBar left={<GlassButton label="Zurück" onPress={p.onBack} />} right={<GlassButton label="Ändern" onPress={p.onEdit} />} />
      {p.notice}
      <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 6, paddingTop: 18 }}>
        <View style={{ width: 6, borderRadius: 3, backgroundColor: t.cat[ev.cat] }} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text accessibilityRole="header" style={[T.h1, ink, { fontSize: 25, lineHeight: 30 }]}>{ev.title}</Text>
          <Text style={[T.body, muted, { marginTop: 2 }]}>{catName(ev.cat)}</Text>
        </View>
      </View>
      <Glass style={{ marginTop: 16, paddingHorizontal: 18, paddingVertical: 8 }}>
        {fact('Wann', whenText(p.o, p.today), ev.rule ? ruleText(ev.rule, ev.start) : undefined)}
        {ev.place ? fact('Wo', ev.place) : null}
        {ev.note ? fact('Notiz', ev.note) : null}
      </Glass>
      {ev.cost || p.entry ? (
        <Glass style={{ marginTop: 12, paddingHorizontal: 18, paddingVertical: 12 }}>
          {p.entry ? (
            <>
              <Text style={[T.body, ink, { fontWeight: '600' }]}>{euro(p.entry.amount)} als Ausgabe eingetragen.</Text>
              <TintButton label="Ausgabe ändern" onPress={() => p.onEntry(p.entry!)} style={{ marginTop: 10 }} />
            </>
          ) : (
            <>
              <Text style={[T.body, ink, { fontWeight: '600' }]}>{euro(ev.cost)} eingeplant{ev.env && p.settings.env.some((e) => e.id === ev.env) ? ` aus ${envName(p.settings, ev.env)}` : ''}</Text>
              {p.o.start <= p.today
                ? <PrimaryButton small label="Als Ausgabe eintragen" onPress={p.onSpend} style={{ marginTop: 10 }} />
                : <Text style={[T.small, muted, { marginTop: 2 }]}>Ab dem Termin kannst du das hier als Ausgabe eintragen.</Text>}
            </>
          )}
        </Glass>
      ) : null}
      <TintButton label="Termin duplizieren" onPress={p.onCopy} style={{ marginTop: 14 }} />
      <DangerButton label="Termin löschen" onPress={() => setAsk(true)} />
      {ask && ev.rule ? <ScopeSheet title="Was möchtest du löschen?" danger scopes={['one', 'following', 'all']} onPick={p.onDelete} onClose={() => setAsk(false)} /> : null}
      {ask && !ev.rule ? (
        <Sheet title="Termin löschen?" text={`„${ev.title}“ wird gelöscht.${p.entry ? ' Die Ausgabe dazu bleibt.' : ''}`} onClose={() => setAsk(false)}>
          <GlassButton label="Löschen" small={false} onPress={() => p.onDelete('all')} textStyle={{ color: t.red }} />
          <TintButton label="Abbrechen" onPress={() => setAsk(false)} />
        </Sheet>
      ) : null}
    </Screen>
  );
}

/* ---------------- Datum und Uhrzeit wählen ---------------- */
function DateGrid({ value, min, onChange }: { value: string; min?: string; onChange: (d: string) => void }) {
  const { t, muted } = useStyles();
  const [mon, setMon] = useState(value.slice(0, 8) + '01');
  const y = +mon.slice(0, 4), m = +mon.slice(5, 7) - 1;
  const weeks = useMemo(() => monthWeeks(y, m), [y, m]);
  return (
    <View style={{ marginTop: 10 }}>
      <View style={{ alignItems: 'center' }}>
        <MonthNav label={`${shortMonth(m)} ${y}`} minLabel={96} onPrev={() => setMon(plusMonths(mon, -1))} onNext={() => setMon(plusMonths(mon, 1))} />
      </View>
      <View style={{ flexDirection: 'row', marginTop: 8 }}>
        {WEEK.map((d) => <Text key={d} style={[muted, { flex: 1, fontSize: 12, textAlign: 'center' }]}>{DAY_SHORT[d]}</Text>)}
      </View>
      {weeks.map((w) => (
        <View key={w[0]} style={{ flexDirection: 'row' }}>
          {w.map((d) => {
            if (!d.startsWith(mon.slice(0, 7))) return <View key={d} style={{ flex: 1 }} />;
            const on = d === value, off = !!min && d < min;
            return (
              <Pressable key={d} role="radio" aria-checked={on} aria-disabled={off} disabled={off} accessibilityLabel={`${longDay(d)} ${y}`} onPress={() => onChange(d)} style={({ pressed }) => [{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' }, (pressed || off) && { opacity: 0.35 }]}>
                <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.btn : 'transparent' }}>
                  <Text style={[T.num, { fontSize: 16, fontWeight: on ? '800' : '500', color: on ? t.btnText : t.ink }]}>{+d.slice(8)}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function TimeGrid({ value, onChange }: { value: number; onChange: (min: number) => void }) {
  const { t, muted } = useStyles();
  const h = Math.floor(value / 60), mi = value % 60;
  const grid = (label: string, items: number[], cur: number, pick: (n: number) => void) => (
    <View role="radiogroup" aria-label={label}>
      <Text style={[T.small, muted, { marginTop: 8, marginHorizontal: 4 }]}>{label}</Text>
      {Array.from({ length: items.length / 6 }, (_, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
          {items.slice(r * 6, r * 6 + 6).map((n) => {
            const on = n === cur;
            return (
              <Pressable key={n} role="radio" aria-checked={on} accessibilityLabel={`${n} ${label === 'Stunde' ? 'Uhr' : 'Minuten'}`} onPress={() => pick(n)} style={({ pressed }) => [{ flex: 1, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.btn : t.field }, pressed && { opacity: 0.6 }]}>
                <Text style={[T.num, { fontSize: 16, fontWeight: on ? '800' : '500', color: on ? t.btnText : t.ink }]}>{String(n).padStart(2, '0')}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
  return (
    <View style={{ marginTop: 4 }}>
      {grid('Stunde', Array.from({ length: 24 }, (_, i) => i), h, (n) => onChange(n * 60 + mi))}
      {grid('Minute', Array.from({ length: 12 }, (_, i) => i * 5), mi, (n) => onChange(h * 60 + n))}
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 8 }}>
        <TintButton label="1 Minute früher" onPress={() => onChange((value + 1439) % 1440)} />
        <TintButton label="1 Minute später" onPress={() => onChange((value + 1) % 1440)} />
      </View>
    </View>
  );
}

/* ---------------- Anlegen und ändern ---------------- */
const FREQS: { id: Freq | 'none'; label: string }[] = [
  { id: 'none', label: 'Nie' }, { id: 'day', label: 'Täglich' }, { id: 'week', label: 'Wöchentlich' }, { id: 'month', label: 'Monatlich' }, { id: 'year', label: 'Jährlich' },
];
const UNIT: Record<Freq, [string, string]> = { day: ['Jeden Tag', 'Tage'], week: ['Jede Woche', 'Wochen'], month: ['Jeden Monat', 'Monate'], year: ['Jedes Jahr', 'Jahre'] };
type Open = 'start' | 'end' | 'from' | 'to' | 'until' | null;

export function EventEditScreen(p: {
  /** Beim Ändern oder Duplizieren das Vorkommen, von dem aus es losging. */
  base?: Occ; copy?: boolean;
  date: string; minute: number; today: string; settings: Settings;
  onCancel: () => void; onSave: (d: Draft, scope: Scope) => void;
}) {
  const { t, ink, muted, red } = useStyles();
  const old: CalEvent | undefined = p.base?.ev;
  const edit = !!old && !p.copy;
  const [title, setTitle] = useState(old?.title ?? '');
  const [cat, setCat] = useState<CatId>(old?.cat ?? 'privat');
  const [allDay, setAllDay] = useState(old ? old.from == null : false);
  const [start, setStart] = useState(p.base?.start ?? p.date);
  const [from, setFrom] = useState(old?.from ?? p.minute);
  const [end, setEnd] = useState(p.base?.end ?? (p.minute + 60 >= 1440 ? plusDays(p.date, 1) : p.date));
  const [to, setTo] = useState(old?.to ?? (p.minute + 60) % 1440);
  const [rule, setRule] = useState<Rule | null>(old?.rule ?? null);
  const [place, setPlace] = useState(old?.place ?? '');
  const [note, setNote] = useState(old?.note ?? '');
  const [cost, setCost] = useState(old?.cost ? eur(old.cost) : '');
  const [env, setEnv] = useState<string | null>(old?.env ?? null);
  const [open, setOpen] = useState<Open>(null);
  const [ask, setAsk] = useState(false);

  const moveStart = (d: string) => {
    // Die Dauer bleibt gleich. Der Wochentag einer Serie zieht mit.
    setEnd(plusDays(d, dayNum(end) - dayNum(start)));
    if (rule?.freq === 'week' && rule.days.includes(weekday(start))) setRule({ ...rule, days: sortDays([...rule.days.filter((x) => x !== weekday(start)), weekday(d)]) });
    setStart(d);
  };
  const moveFrom = (min: number) => {
    const total = dayNum(end) * 1440 + to + min - from;
    setEnd(plusDays(end, Math.floor(total / 1440) - dayNum(end)));
    setTo(((total % 1440) + 1440) % 1440);
    setFrom(min);
  };
  const pickFreq = (f: Freq | 'none') => {
    setOpen(null);
    setRule(f === 'none' ? null : { freq: f, every: 1, days: f === 'week' ? [weekday(start)] : [], nth: false, until: rule?.until ?? null });
  };
  const pickCat = (c: CatId) => {
    setCat(c);
    // Geburtstage sind fast immer ganztägig und jährlich.
    if (c === 'geburtstag' && !old && !rule) { setAllDay(true); setEnd(start); setOpen(null); pickFreq('year'); }
  };

  const amount = cents(cost);
  const wrongEnd = end < start || (!allDay && end === start && to < from);
  const wrongUntil = !!rule?.until && rule.until < start;
  const error =
    wrongEnd ? 'Das Ende liegt vor dem Beginn.'
    : rule?.freq === 'week' && !rule.days.length ? 'Wähle mindestens einen Wochentag.'
    : wrongUntil ? 'Die Wiederholung endet vor dem ersten Termin.'
    : amount < 0 || amount > MAX_CENTS ? 'Bitte prüfe den Betrag bei den Kosten.' : '';
  const ok = !!title.trim() && !error;
  const draft: Draft = { title, cat, start, end, from: allDay ? null : from, to: allDay ? null : to, rule, place, note, cost: amount, env: amount ? env : null };
  // Wer die Wiederholung ändert, meint nicht nur einen Termin.
  const scopes: Scope[] = sameRule(rule, old?.rule ?? null) ? ['one', 'following', 'all'] : ['following', 'all'];
  const save = () => { if (!ok) return; if (edit && old?.rule) setAsk(true); else p.onSave(draft, 'all'); };

  const input = { backgroundColor: t.field, borderColor: t.edge, color: t.ink };
  const pill = (id: Exclude<Open, null>, text: string, label: string, bad?: boolean) => (
    <Pressable accessibilityRole="button" aria-expanded={open === id} accessibilityLabel={`${label}: ${text}`} onPress={() => setOpen(open === id ? null : id)} style={({ pressed }) => [s.pill, { backgroundColor: open === id ? t.sel : t.field, borderColor: bad ? t.red : t.edge }, pressed && { opacity: 0.6 }]}>
      <Text style={[T.num, { fontSize: 15, fontWeight: '600', color: open === id ? t.selText : bad ? t.red : t.ink }]}>{text}</Text>
    </Pressable>
  );
  const day = (d: string) => shortDay(d) + (d.slice(0, 4) !== p.today.slice(0, 4) ? ` ${d.slice(0, 4)}` : '');

  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={92}>
        <TopBar left={<GlassButton label="Abbrechen" onPress={p.onCancel} />} title={edit ? 'Termin ändern' : 'Neuer Termin'} />
        <Glass style={{ marginTop: 12, padding: 14 }}>
          <Text style={[s.label, muted]}>Was steht an?</Text>
          <TextInput value={title} onChangeText={setTitle} maxLength={120} placeholder="z. B. Zahnarzt" placeholderTextColor={t.faint} accessibilityLabel="Titel" returnKeyType="done" style={[s.field, input]} />
          <View role="radiogroup" aria-label="Kategorie" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            {CATS.map((c) => {
              const on = c.id === cat;
              return (
                <Pressable key={c.id} role="radio" aria-checked={on} accessibilityLabel={c.name} onPress={() => pickCat(c.id)} style={({ pressed }) => [s.pill, { gap: 8, backgroundColor: on ? t.sel : t.field, borderColor: on ? t.sel : t.edge }, pressed && { opacity: 0.7 }]}>
                  <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: t.cat[c.id], borderWidth: 1.5, borderColor: '#FFFFFF' }} />
                  <Text style={{ fontSize: 15, fontWeight: '600', color: on ? t.selText : t.ink }}>{c.name}</Text>
                </Pressable>
              );
            })}
          </View>
        </Glass>

        <Glass style={{ marginTop: 12, padding: 14 }}>
          <Switch label="Ganztägig" on={allDay} onChange={(v) => { setAllDay(v); setOpen(null); }} />
          <View style={s.when}>
            <Text style={[T.body, ink, s.whenLabel]}>Beginn</Text>
            {pill('start', day(start), 'Beginn, Tag')}
            {allDay ? null : pill('from', clock(from), 'Beginn, Uhrzeit')}
          </View>
          {open === 'start' ? <DateGrid value={start} onChange={(d) => { moveStart(d); setOpen(null); }} /> : null}
          {open === 'from' && !allDay ? <TimeGrid value={from} onChange={moveFrom} /> : null}
          <View style={s.when}>
            <Text style={[T.body, ink, s.whenLabel]}>Ende</Text>
            {pill('end', day(end), 'Ende, Tag', wrongEnd)}
            {allDay ? null : pill('to', clock(to), 'Ende, Uhrzeit', wrongEnd)}
          </View>
          {open === 'end' ? <DateGrid value={end} min={start} onChange={(d) => { setEnd(d); setOpen(null); }} /> : null}
          {open === 'to' && !allDay ? <TimeGrid value={to} onChange={setTo} /> : null}
          {wrongEnd ? <Text accessibilityLiveRegion="polite" style={[T.small, red, s.hint, { fontWeight: '600' }]}>{error}</Text> : null}
        </Glass>

        <Glass style={{ marginTop: 12, padding: 14 }}>
          <Text style={[s.label, muted]}>Wiederholen</Text>
          <View role="radiogroup" aria-label="Wiederholen" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {FREQS.map((f) => <Chip key={f.id} label={f.label} selected={(rule?.freq ?? 'none') === f.id} onPress={() => pickFreq(f.id)} />)}
          </View>
          {rule ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
                <IconButton accessibilityLabel="Öfter wiederholen" disabled={rule.every <= 1} onPress={() => setRule({ ...rule, every: rule.every - 1 })}><Icon name="minus" size={20} color={t.ink} width={2.5} /></IconButton>
                <Text style={[T.body, ink, { flex: 1, textAlign: 'center', fontWeight: '600' }]}>{rule.every === 1 ? UNIT[rule.freq][0] : `Alle ${rule.every} ${UNIT[rule.freq][1]}`}</Text>
                <IconButton accessibilityLabel="Seltener wiederholen" disabled={rule.every >= 99} onPress={() => setRule({ ...rule, every: rule.every + 1 })}><Icon name="plus" size={20} color={t.ink} width={2.5} /></IconButton>
              </View>
              {rule.freq === 'week' ? (
                <View style={{ flexDirection: 'row', gap: 4, marginTop: 12 }}>
                  {WEEK.map((d) => {
                    const on = rule.days.includes(d);
                    return (
                      <Pressable key={d} role="checkbox" aria-checked={on} accessibilityLabel={DAY_SHORT[d]} onPress={() => setRule({ ...rule, days: sortDays(on ? rule.days.filter((x) => x !== d) : [...rule.days, d]) })} style={({ pressed }) => [s.weekday, { backgroundColor: on ? t.btn : t.field, borderColor: on ? t.btn : t.edge }, pressed && { opacity: 0.7 }]}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: on ? t.btnText : t.ink }}>{DAY_SHORT[d]}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
              {rule.freq === 'month' ? (
                <View role="radiogroup" aria-label="Tag im Monat" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                  <Chip label={`Am ${+start.slice(8)}.`} selected={!rule.nth} onPress={() => setRule({ ...rule, nth: false })} />
                  <Chip label={`Am ${nthText(start)}`} selected={rule.nth} onPress={() => setRule({ ...rule, nth: true })} />
                </View>
              ) : null}
              {(rule.freq === 'month' && !rule.nth && +start.slice(8) > 28) || (rule.freq === 'year' && start.slice(5) === '02-29')
                ? <Text style={[T.small, muted, s.hint]}>Gibt es den Tag in einem Monat nicht, zählt der letzte Tag.</Text> : null}
              <View style={s.when}>
                <Text style={[T.body, ink, s.whenLabel]}>Endet</Text>
                {rule.until ? <TintButton label="Kein Ende" onPress={() => { setRule({ ...rule, until: null }); setOpen(null); }} /> : null}
                {pill('until', rule.until ? day(rule.until) : 'Nie', 'Wiederholung endet', wrongUntil)}
              </View>
              {open === 'until' ? <DateGrid value={rule.until ?? plusMonths(start, 1)} min={start} onChange={(d) => { setRule({ ...rule, until: d }); setOpen(null); }} /> : null}
              {error && !wrongEnd && amount <= MAX_CENTS ? <Text accessibilityLiveRegion="polite" style={[T.small, red, s.hint, { fontWeight: '600' }]}>{error}</Text> : null}
            </>
          ) : null}
        </Glass>

        <Glass style={{ marginTop: 12, padding: 14 }}>
          <Text style={[s.label, muted]}>Ort</Text>
          <TextInput value={place} onChangeText={setPlace} maxLength={200} placeholder="z. B. Praxis am Markt" placeholderTextColor={t.faint} accessibilityLabel="Ort" returnKeyType="done" style={[s.field, input]} />
          <Text style={[s.label, muted, { marginTop: 14 }]}>Notiz</Text>
          <TextInput value={note} onChangeText={setNote} maxLength={3000} multiline placeholder="z. B. Versichertenkarte mitnehmen" placeholderTextColor={t.faint} accessibilityLabel="Notiz" style={[s.field, input, { height: 92, borderRadius: 20, paddingTop: 11, paddingBottom: 11, textAlignVertical: 'top' }]} />
          <Text style={[s.label, muted, { marginTop: 14 }]}>Kostet voraussichtlich</Text>
          <TextInput value={cost} onChangeText={setCost} placeholder="0 €" placeholderTextColor={t.faint} keyboardType="decimal-pad" accessibilityLabel="Voraussichtliche Kosten" style={[s.field, T.num, input]} />
          {amount > 0 && p.settings.env.length ? (
            <View role="radiogroup" aria-label="Umschlag" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {p.settings.env.map((e) => <Chip key={e.id} label={e.name.trim() || 'Ohne Namen'} selected={e.id === env} onPress={() => setEnv(e.id === env ? null : e.id)} />)}
            </View>
          ) : null}
          <Text style={[T.small, amount > MAX_CENTS ? [red, { fontWeight: '600' }] : muted, s.hint]}>
            {amount > MAX_CENTS ? 'Höchstens 10.000.000,00 €.' : 'Zählt erst als Ausgabe, wenn du sie am Termin einträgst.'}
          </Text>
        </Glass>
      </Screen>
      <BottomAction>
        <PrimaryButton label={edit ? 'Änderung speichern' : 'Termin speichern'} solid disabled={!ok} onPress={save} />
      </BottomAction>
      {ask ? <ScopeSheet title="Was möchtest du ändern?" scopes={scopes} onPick={(x) => { setAsk(false); p.onSave(draft, x); }} onClose={() => setAsk(false)} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', marginHorizontal: 4, marginBottom: 6 },
  field: { height: 46, borderRadius: 23, borderWidth: 1, paddingHorizontal: 14, fontSize: 16 },
  pill: { height: 44, borderRadius: 22, borderWidth: 1, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  when: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginTop: 10 },
  whenLabel: { flexGrow: 1, minWidth: 44, marginHorizontal: 4, fontWeight: '600' },
  weekday: { flex: 1, height: 44, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  hint: { marginHorizontal: 4, marginTop: 8 },
});
