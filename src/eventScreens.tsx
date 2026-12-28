// Ein Termin: ansehen, anlegen, ändern, löschen.
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MAX_CENTS, cents, envName, eur, euro, longDay, type Entry, type Settings } from './logic';
import { DAY_SHORT, sortDays } from './habits';
import {
  ARTS, CATS, clock, dayNum, monthWeeks, nthText, plusDays, plusMonths, ruleText, sameRule, shortDay, shortMonth, weekday, whenText,
  labelOf, type Art, type CalEvent, type CatId, type Draft, type Freq, type Occ, type Rule, type Scope,
} from './calendar';
import { ALARMS, defaultAlarm, icsName, toIcs, type Alarm } from './ics';
import { handOver, ways, type Way } from './handoff';
import { DateGrid, RuleFields, TimeGrid } from './when';
import { colorOf, type as T } from './theme';
import { BottomAction, Chip, DangerButton, Glass, GlassButton, Icon, IconButton, MonthNav, PrimaryButton, Screen, Segments, Sheet, Switch, TintButton, TopBar, useStyles } from './ui';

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

/* ---------------- An den Kalender des iPhones übergeben ---------------- */
const WAYS: Record<Way, string> = { safari: 'Weiter in Safari', share: 'Als Datei teilen', download: 'Kalenderdatei speichern' };
const WAY_TEXT: Record<Way, string> = {
  safari: 'Safari öffnet sich. Tippe dort auf „Zum Kalender hinzufügen“.',
  share: 'Teile die Datei mit deiner Kalender-App.',
  download: 'Öffne die Datei danach mit deinem Kalender.',
};
function HandoffSheet({ o, today, onHanded, onClose }: { o: Occ; today: string; onHanded: () => void; onClose: () => void }) {
  const { t, ink, muted, red } = useStyles();
  const { ev } = o;
  const [alarm, setAlarm] = useState<Alarm>(defaultAlarm(ev));
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [tried, setTried] = useState(false);
  const [main, other] = useMemo(ways, []);
  // Geht Safari nicht auf, bleibt die App im Vordergrund: Dann den zweiten Weg anbieten.
  useEffect(() => {
    if (!tried || !other) return;
    const id = setTimeout(() => setMsg({ text: 'Safari ist nicht aufgegangen? Dann nimm „Als Datei teilen“ und schick dir die Datei selbst per Mail. In der Mail-App kannst du sie antippen und hinzufügen.' }), 3000);
    return () => clearTimeout(id);
  }, [tried, other]);
  const go = (way: Way) => {
    setMsg(null);
    // Ohne Warten aufrufen: Safari erlaubt das Öffnen und Teilen nur direkt beim Tippen.
    handOver({ title: ev.title, when: whenText(o, today) + (ev.rule ? `\n${ruleText(ev.rule, ev.start)}` : ''), name: icsName(ev.title), ics: toIcs(ev, alarm) }, way)
      .then((ok) => {
        if (ok) onHanded();
        if (way === 'safari') setTried(true);
        else if (ok && way === 'download') setMsg({ text: 'Kalenderdatei gespeichert.' });
      })
      .catch(() => setMsg({ text: 'Die Übergabe hat nicht geklappt.', bad: true }));
  };
  return (
    <Sheet title="An den Kalender übergeben" text={`Dein Gerät erinnert dich dann an „${ev.title}“${ev.rule ? ' und alle Termine der Serie' : ''}.`} onClose={onClose}>
      <Text style={[s.label, muted, { marginBottom: 0 }]}>Wann erinnern?</Text>
      <View role="radiogroup" aria-label="Wann erinnern?" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(ev.from == null ? ALARMS.allDay : ALARMS.timed).map((a) => <Chip key={a.label} label={a.label} selected={a.id === alarm} onPress={() => setAlarm(a.id)} />)}
      </View>
      <PrimaryButton label={WAYS[main]} onPress={() => go(main)} style={{ marginTop: 6 }} />
      <Text style={[T.small, muted, { marginHorizontal: 4 }]}>{WAY_TEXT[main]} Änderst du den Termin später hier, ändere ihn auch dort.</Text>
      {msg ? <Text accessibilityLiveRegion="polite" style={[T.small, msg.bad ? red : ink, { marginHorizontal: 4, fontWeight: '600' }]}>{msg.text}</Text> : null}
      {other ? <GlassButton label={WAYS[other]} small={false} onPress={() => go(other)} /> : null}
      <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [{ height: 44, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
        <Text style={{ color: t.accent, fontSize: 15, fontWeight: '700' }}>Schließen</Text>
      </Pressable>
    </Sheet>
  );
}

/* ---------------- Ansehen ---------------- */
export function EventScreen(p: {
  o: Occ; today: string; settings: Settings; entry?: Entry; notice?: React.ReactNode;
  onBack: () => void; onEdit: () => void; onCopy: () => void; onDelete: (s: Scope) => void; onSpend: () => void; onEntry: (e: Entry) => void; onHanded: () => void;
}) {
  const { t, ink, muted } = useStyles();
  const [ask, setAsk] = useState(false);
  const [hand, setHand] = useState(false);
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
        <View style={{ width: 6, borderRadius: 3, backgroundColor: colorOf(t, ev) }} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text accessibilityRole="header" style={[T.h1, ink, { fontSize: 25, lineHeight: 30 }]}>{ev.title}</Text>
          <Text style={[T.body, muted, { marginTop: 2 }]}>{ev.art && ev.art !== 'sonst' ? `Ausbildung, ${labelOf(ev)}` : labelOf(ev)}</Text>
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
      {ev.art === 'schule' || ev.art === 'einsatz' || ev.art === 'urlaub' ? null : <TintButton label="Erinnerung über den Kalender" onPress={() => setHand(true)} style={{ marginTop: 14 }} />}
      <TintButton label="Termin duplizieren" onPress={p.onCopy} style={{ marginTop: 10 }} />
      <DangerButton label="Termin löschen" onPress={() => setAsk(true)} />
      {hand ? <HandoffSheet o={p.o} today={p.today} onHanded={p.onHanded} onClose={() => setHand(false)} /> : null}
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

/* ---------------- Anlegen und ändern ---------------- */
type Open = 'start' | 'end' | 'from' | 'to' | null;

export function EventEditScreen(p: {
  /** Beim Ändern oder Duplizieren das Vorkommen, von dem aus es losging. */
  base?: Occ; copy?: boolean;
  date: string; minute: number; today: string; settings: Settings; /** Neue Termine gehören zur Ausbildung. */ school?: boolean;
  onCancel: () => void; onSave: (d: Draft, scope: Scope) => void;
}) {
  const { t, ink, muted, red } = useStyles();
  const old: CalEvent | undefined = p.base?.ev;
  const edit = !!old && !p.copy;
  const [title, setTitle] = useState(old?.title ?? '');
  const [cat, setCat] = useState<CatId>(old?.cat ?? 'privat');
  const [art, setArt] = useState<Art | null>(old ? old.art ?? null : p.school ? 'sonst' : null);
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
  const pickCat = (c: CatId) => {
    setCat(c);
    // Geburtstage sind fast immer ganztägig und jährlich.
    if (c === 'geburtstag' && !old && !rule) { setAllDay(true); setEnd(start); setOpen(null); setRule({ freq: 'year', every: 1, days: [], nth: false, until: null }); }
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
  const draft: Draft = { title, cat, start, end, from: allDay ? null : from, to: allDay ? null : to, rule, place, note, cost: amount, env: amount ? env : null, ...(art ? { art, cat: 'arbeit' as const } : {}) };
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
          <View style={{ marginTop: 10 }}><Segments label="Kalender" items={[{ id: 'privat', label: 'Privat' }, { id: 'ausbildung', label: 'Ausbildung' }]} value={art ? 'ausbildung' : 'privat'} onChange={(v) => setArt(v === 'privat' ? null : art ?? 'sonst')} /></View>
          {art ? (
            <View role="radiogroup" aria-label="Art" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {ARTS.map((a) => <Chip key={a.id} label={a.id === 'sonst' ? 'Sonstiges' : a.name} selected={a.id === art} onPress={() => { setArt(a.id); if (!old && (a.id === 'schule' || a.id === 'einsatz' || a.id === 'urlaub')) { setAllDay(true); setOpen(null); if (!title.trim() && a.id !== 'einsatz') setTitle(a.name); } }} />)}
            </View>
          ) : <View role="radiogroup" aria-label="Kategorie" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            {CATS.map((c) => {
              const on = c.id === cat;
              return (
                <Pressable key={c.id} role="radio" aria-checked={on} accessibilityLabel={c.name} onPress={() => pickCat(c.id)} style={({ pressed }) => [s.pill, { gap: 8, backgroundColor: on ? t.sel : t.field, borderColor: on ? t.sel : t.edge }, pressed && { opacity: 0.7 }]}>
                  <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: t.cat[c.id], borderWidth: 1.5, borderColor: '#FFFFFF' }} />
                  <Text style={{ fontSize: 15, fontWeight: '600', color: on ? t.selText : t.ink }}>{c.name}</Text>
                </Pressable>
              );
            })}
          </View>}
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
          <RuleFields rule={rule} start={start} today={p.today} error={wrongEnd || amount > MAX_CENTS ? '' : error} onChange={setRule} />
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
