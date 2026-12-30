// Tag, Uhrzeit und Wiederholung wählen: für Termine, Aufgaben und Pläne.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { longDay } from './logic';
import { DAY_SHORT, sortDays } from './habits';
import { WEEK, monthWeeks, nthText, plusDays, plusMonths, relDay, shortDay, shortMonth, weekday, type Freq, type Rule } from './calendar';
import { type as T } from './theme';
import { Chip, Icon, IconButton, MonthNav, TintButton, useStyles } from './ui';

export const dayText = (d: string, today: string) => shortDay(d) + (d.slice(0, 4) !== today.slice(0, 4) ? ` ${d.slice(0, 4)}` : '');

/** Taste mit dem aktuellen Wert. Tippen klappt die Auswahl darunter auf. */
export function Pill({ text, label, open, bad, onPress }: { text: string; label: string; open: boolean; bad?: boolean; onPress: () => void }) {
  const { t } = useStyles();
  return (
    <Pressable accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${label}: ${text}`} onPress={onPress} style={({ pressed }) => [s.pill, { backgroundColor: open ? t.sel : t.field, borderColor: bad ? t.red : t.edge }, pressed && { opacity: 0.6 }]}>
      <Text style={[T.num, { fontSize: 15, fontWeight: '600', color: open ? t.selText : bad ? t.red : t.ink }]}>{text}</Text>
    </Pressable>
  );
}

/** Zeile „Beschriftung … Tag“ mit aufklappbarem Monatsblatt. Ohne „required“ darf der Tag fehlen. */
export function DateField({ label, value, onChange, today, min, required, none = 'Kein Datum', quick, near }: {
  label: string; value: string | null; onChange: (d: string | null) => void; today: string; min?: string; required?: boolean; none?: string;
  /** Heute und Morgen als eigene Tasten. */ quick?: boolean; /** Hier schlägt der Kalender auf, solange noch kein Tag gewählt ist. */ near?: string;
}) {
  const { ink } = useStyles();
  const [open, setOpen] = useState(false);
  const pick = (d: string | null) => { onChange(d); setOpen(false); };
  return (
    <View>
      <View style={s.when}>
        <Text style={[T.body, ink, s.whenLabel]}>{label}</Text>
        <Pill text={value ? dayText(value, today) : none} label={label} open={open} onPress={() => setOpen(!open)} />
      </View>
      {quick ? (
        <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {[today, plusDays(today, 1)].map((d) => <Chip key={d} label={relDay(d, today)} selected={value === d} onPress={() => pick(d)} />)}
          <Chip label="Irgendwann" selected={!value} onPress={() => pick(null)} />
        </View>
      ) : null}
      {open ? <DateGrid value={value ?? (near ? '' : min && min > today ? min : today)} open={near && near > today ? near : today} min={min} onChange={pick} /> : null}
      {open && value && !required && !quick ? <TintButton label="Datum entfernen" onPress={() => pick(null)} style={{ marginTop: 6 }} /> : null}
    </View>
  );
}

/** Sieben Tasten für eine Woche: ein Tipp genügt. */
export function WeekField({ label, first, value, min, onChange }: { label: string; /** Montag. */ first: string; value: string | null; min: string; onChange: (d: string) => void }) {
  const { t, ink, muted } = useStyles();
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={[T.body, ink, { fontWeight: '600' }]}>{label}</Text>
      <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', gap: 4, marginTop: 8 }}>
        {WEEK.map((w, i) => {
          const d = plusDays(first, i), on = d === value, off = d < min;
          return (
            <Pressable key={d} role="radio" aria-checked={on} aria-disabled={off} disabled={off} accessibilityLabel={`${longDay(d)} ${d.slice(0, 4)}`} onPress={() => onChange(d)} style={({ pressed }) => [{ flex: 1, minWidth: 0, height: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: on ? t.btn : t.edge, backgroundColor: on ? t.btn : t.field }, off && { opacity: 0.4 }, pressed && { opacity: 0.6 }]}>
              <Text style={[{ fontSize: 13, fontWeight: '600' }, on ? { color: t.btnText } : muted]}>{DAY_SHORT[w]}</Text>
              <Text style={[T.num, { fontSize: 16, fontWeight: '700', color: on ? t.btnText : t.ink }]}>{+d.slice(8)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function DateGrid({ value, min, max, open, onChange }: { /** Leer: noch keiner gewählt. */ value: string; min?: string; max?: string; /** Tag in dem Monat, der dann zu sehen ist. */ open?: string; onChange: (d: string) => void }) {
  const { t, muted } = useStyles();
  const [mon, setMon] = useState((value || open || '').slice(0, 8) + '01');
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
            const on = d === value, off = (!!min && d < min) || (!!max && d > max);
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

export function TimeGrid({ value, onChange }: { value: number; onChange: (min: number) => void }) {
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

/* ---------------- Wiederholung ---------------- */
const FREQS: { id: Freq | 'none'; label: string }[] = [
  { id: 'none', label: 'Nie' }, { id: 'day', label: 'Täglich' }, { id: 'week', label: 'Wöchentlich' }, { id: 'month', label: 'Monatlich' }, { id: 'year', label: 'Jährlich' },
];
const UNIT: Record<Freq, [string, string]> = { day: ['Jeden Tag', 'Tage'], week: ['Jede Woche', 'Wochen'], month: ['Jeden Monat', 'Monate'], year: ['Jedes Jahr', 'Jahre'] };
/** Wie oft sich etwas wiederholt, mit Abstand, Wochentagen und Ende. */
export function RuleFields({ rule, start, today, error, onChange }: { rule: Rule | null; start: string; today: string; error?: string; onChange: (r: Rule | null) => void }) {
  const { t, ink, muted, red } = useStyles();
  const [open, setOpen] = useState(false);
  const pickFreq = (f: Freq | 'none') => {
    setOpen(false);
    onChange(f === 'none' ? null : { freq: f, every: 1, days: f === 'week' ? [weekday(start)] : [], nth: false, until: rule?.until ?? null });
  };
  return (
    <View>
      <Text style={[s.label, muted]}>Wiederholen</Text>
      <View role="radiogroup" aria-label="Wiederholen" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {FREQS.map((f) => <Chip key={f.id} label={f.label} selected={(rule?.freq ?? 'none') === f.id} onPress={() => pickFreq(f.id)} />)}
      </View>
      {rule ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
            <IconButton accessibilityLabel="Öfter wiederholen" disabled={rule.every <= 1} onPress={() => onChange({ ...rule, every: rule.every - 1 })}><Icon name="minus" size={20} color={t.ink} width={2.5} /></IconButton>
            <Text style={[T.body, ink, { flex: 1, textAlign: 'center', fontWeight: '600' }]}>{rule.every === 1 ? UNIT[rule.freq][0] : `Alle ${rule.every} ${UNIT[rule.freq][1]}`}</Text>
            <IconButton accessibilityLabel="Seltener wiederholen" disabled={rule.every >= 99} onPress={() => onChange({ ...rule, every: rule.every + 1 })}><Icon name="plus" size={20} color={t.ink} width={2.5} /></IconButton>
          </View>
          {rule.freq === 'week' ? (
            <View style={{ flexDirection: 'row', gap: 4, marginTop: 12 }}>
              {WEEK.map((d) => {
                const on = rule.days.includes(d);
                return (
                  <Pressable key={d} role="checkbox" aria-checked={on} accessibilityLabel={DAY_SHORT[d]} onPress={() => onChange({ ...rule, days: sortDays(on ? rule.days.filter((x) => x !== d) : [...rule.days, d]) })} style={({ pressed }) => [s.weekday, { backgroundColor: on ? t.btn : t.field, borderColor: on ? t.btn : t.edge }, pressed && { opacity: 0.7 }]}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: on ? t.btnText : t.ink }}>{DAY_SHORT[d]}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          {rule.freq === 'month' ? (
            <View role="radiogroup" aria-label="Tag im Monat" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              <Chip label={`Am ${+start.slice(8)}.`} selected={!rule.nth} onPress={() => onChange({ ...rule, nth: false })} />
              <Chip label={`Am ${nthText(start)}`} selected={rule.nth} onPress={() => onChange({ ...rule, nth: true })} />
            </View>
          ) : null}
          {(rule.freq === 'month' && !rule.nth && +start.slice(8) > 28) || (rule.freq === 'year' && start.slice(5) === '02-29')
            ? <Text style={[T.small, muted, s.hint]}>Gibt es den Tag in einem Monat nicht, zählt der letzte Tag.</Text> : null}
          <View style={s.when}>
            <Text style={[T.body, ink, s.whenLabel]}>Endet</Text>
            {rule.until ? <TintButton label="Kein Ende" onPress={() => { onChange({ ...rule, until: null }); setOpen(false); }} /> : null}
            <Pill text={rule.until ? dayText(rule.until, today) : 'Nie'} label="Wiederholung endet" open={open} bad={!!rule.until && rule.until < start} onPress={() => setOpen(!open)} />
          </View>
          {open ? <DateGrid value={rule.until ?? plusMonths(start, 1)} min={start} onChange={(d) => { onChange({ ...rule, until: d }); setOpen(false); }} /> : null}
          {error ? <Text accessibilityLiveRegion="polite" style={[T.small, red, s.hint, { fontWeight: '600' }]}>{error}</Text> : null}
        </>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', marginHorizontal: 4, marginBottom: 6 },
  pill: { height: 44, borderRadius: 22, borderWidth: 1, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  when: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginTop: 10 },
  whenLabel: { flexGrow: 1, minWidth: 44, marginHorizontal: 4, fontWeight: '600' },
  weekday: { flex: 1, height: 44, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  hint: { marginHorizontal: 4, marginTop: 8 },
});
