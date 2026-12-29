// Assistent auf Start: einen Satz ansagen oder tippen, prüfen, mit einem Tipp eintragen.
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputKeyPressEvent } from 'react-native';
import { clock, labelOf, relDay, ruleText, type CalEvent } from './calendar';
import { toDraft, toTask, understand, type Said, type What } from './assistant';
import { shopping } from './shopping';
import { listing } from './logic';
import { colorOf, type as T } from './theme';
import { Glass, GlassButton, Icon, PrimaryButton, Segments, TintButton, useStyles } from './ui';
import { DateField, WeekField, dayText } from './when';

export type Ready = { said: Said; start: string | null };
const EXAMPLES = ['Klausur Mathe am 5.2. um 9 Uhr', 'Berichtsheft nächste Woche Samstag', 'Zahnarzt morgen um halb drei', 'Milch und Eier auf die Einkaufsliste'];
const KINDS: { id: What; label: string }[] = [{ id: 'privat', label: 'Privat' }, { id: 'ausbildung', label: 'Ausbildung' }, { id: 'aufgabe', label: 'To-Do' }];

const day = (d: string, today: string) => [relDay(d, today), dayText(d, today)].filter(Boolean).join(', ');
/** „Mi, 3. Feb. 2027, 09:00 bis 10:00 Uhr, Raum 204“ */
function detail({ said: x, start }: Ready, today: string): string {
  const rule = x.rule && start ? ruleText(x.rule, start) : '';
  if (x.what === 'aufgabe') return ['To-Do', start ? day(start, today) : 'ohne Tag', start && x.from != null ? `${clock(x.from)} Uhr` : '', rule].filter(Boolean).join(', ');
  const d = toDraft(x, start ?? today), kind = labelOf({ ...d, id: '', skip: [] } as CalEvent);
  const when = d.from == null || d.to == null ? '' : `${clock(d.from)} bis ${clock(d.to)} Uhr`;
  return [start ? day(start, today) + (d.end > d.start && !(when && d.to! < d.from!) ? ` bis ${dayText(d.end, today)}` : '') : '', when || (start ? 'ganztägig' : ''), rule, x.place, kind, x.note && `Notiz: ${x.note}`].filter(Boolean).join(', ');
}

export function AssistantCard(p: {
  today: string; minute: number;
  /** Bleibt stehen, während ein Eintrag im großen Formular offen ist. */ memo: React.MutableRefObject<string>;
  /** Trägt alles ein und gibt zurück, wie es sich zurücknehmen lässt. */ onSave: (l: Ready[]) => () => void;
  onDetail: (r: Ready) => void; /** Schreibt auf die Einkaufsliste, ebenso mit Rücknahme. */ onShop: (list: string[]) => () => void;
}) {
  const { t, ink, muted } = useStyles();
  const [text, setText] = useState(p.memo.current);
  const [focus, setFocus] = useState(false);
  const [round, setRound] = useState(0);
  /** Selbst Gewähltes. Ein Tag gilt nur, solange der Satz dieselbe Woche oder denselben Monat meint. */
  const [fix, setFix] = useState<Record<number, { what?: What; start?: string | null; of?: string }>>({});
  const [done, setDone] = useState<{ text: string; undo: () => void } | null>(null);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const buy = useMemo(() => shopping(text), [text]);
  const list = useMemo(() => (buy ? [] : understand(text, p.today, p.minute)), [text, buy, p.today, p.minute]);
  const about = (x: Said) => x.week ?? x.month ?? '';
  const items: Ready[] = list.map((x, i) => {
    const own = fix[i]?.of === about(x) ? fix[i]?.start ?? null : null;
    return { said: { ...x, what: fix[i]?.what ?? x.what }, start: x.week ? own ?? x.start : x.start ?? own };
  });
  const pick = (i: number, d: string | null) => { input.current?.blur(); setFix((f) => ({ ...f, [i]: { ...f[i], start: d, of: about(list[i]) } })); };
  const named = items.filter((i) => i.said.title);
  const ready = !!buy || !!items.length && items.every((i) => i.said.title && (i.start || i.said.what === 'aufgabe'));

  const write = (v: string) => { setText(v); p.memo.current = v; if (v) setDone(null); if (!v.trim()) setFix({}); };
  // Ein neues Feld: Was das Diktat nach dem Tippen noch nachreicht, landet so nicht ein zweites Mal im Text.
  const clear = () => { input.current?.blur(); setRound((n) => n + 1); setFocus(false); write(''); };
  const save = () => {
    if (buy) {
      const undo = p.onShop(buy);
      clear();
      return setDone({ text: `Auf der Einkaufsliste: ${listing(buy)}.`, undo });
    }
    if (!ready) return;
    const undo = p.onSave(items), one = items[0];
    clear();
    setDone({ text: items.length > 1 ? `${items.length} Einträge sind eingetragen.` : `Eingetragen: ${one.said.title}${one.start ? `, ${day(one.start, p.today)}` : ''}`.replace(/\.?$/, '.'), undo });
  };

  const enter = (e: TextInputKeyPressEvent) => {
    const k = e.nativeEvent as TextInputKeyPressEvent['nativeEvent'] & { shiftKey?: boolean; isComposing?: boolean };
    if (k.key !== 'Enter' || k.shiftKey || k.isComposing) return;
    e.preventDefault();
    if (ready) save(); else input.current?.blur();
  };

  return (
    <Glass style={{ marginTop: 14, ...(focus ? { borderColor: t.accent, boxShadow: `0px 0px 0px 1.5px ${t.accent}` } : null) }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', paddingLeft: 6, paddingRight: 6 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Ansagen" onPress={() => input.current?.focus()} style={({ pressed }) => [s.mic, { backgroundColor: t.btn }, pressed && { opacity: 0.7 }]}>
          <Icon name="mic" size={22} color={t.btnText} />
        </Pressable>
        <View style={s.grow}>
          {/* Unsichtbar derselbe Text: Er gibt dem Feld genau die Höhe, die der Satz braucht. */}
          <Text aria-hidden style={[s.input, s.mirror]}>{text + '\u200b'}</Text>
          <TextInput
            key={round} ref={input} value={text} onChangeText={write} multiline maxLength={1000} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
            // Eingabetaste, auf dem iPhone „Fertig“: eintragen. Mit Umschalt gibt es eine neue Zeile.
            enterKeyHint="done" onKeyPress={enter}
            placeholder="Sag mir, was ansteht" placeholderTextColor={t.muted} accessibilityLabel="Sag mir, was ansteht"
            style={[StyleSheet.absoluteFill, s.input, s.plain, { color: t.ink }]}
          />
        </View>
        {text ? <Pressable accessibilityRole="button" accessibilityLabel="Text löschen" onPress={clear} style={({ pressed }) => [s.clear, pressed && { opacity: 0.6 }]}><Icon name="close" size={18} color={t.muted} width={2.5} /></Pressable> : null}
      </View>

      {focus && !text.trim() ? (
        <View style={s.body}>
          <Text style={[T.body, ink]}>Tippe auf das Mikrofon deiner Tastatur und sprich einfach los, zum Beispiel:</Text>
          {EXAMPLES.map((e) => <Text key={e} style={[T.body, muted, { marginTop: 4 }]}>„{e}“</Text>)}
        </View>
      ) : null}

      {buy ? (
        <View style={s.body}>
          <View accessible accessibilityLabel={`Verstanden: Einkaufsliste, ${listing(buy)}`} style={{ flexDirection: 'row', gap: 12 }}>
            <Icon name="cart" size={24} color={t.accent} />
            <View style={{ flex: 1, minWidth: 0 }}><Text style={[T.h2, ink]}>Einkaufsliste</Text>{buy.map((x) => <Text key={x} style={[T.body, muted]}>{x}</Text>)}</View>
          </View>
          <PrimaryButton label="Auf die Einkaufsliste" onPress={save} style={{ marginTop: 14 }} />
        </View>
      ) : null}
      {text.trim() && !buy && !named.length ? <View style={s.body}><Text style={[T.body, muted]}>Sag dazu, was ansteht und wann, zum Beispiel „{EXAMPLES[0]}“.</Text></View> : null}
      {named.length ? (
        <View style={s.body}>
          {items.map((r, i) => (
            <View key={i} style={i ? [s.next, { borderTopColor: t.track }] : null}>
              <View accessible accessibilityLabel={`Verstanden: ${r.said.title || 'noch kein Name'}, ${detail(r, p.today)}`} style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ width: 5, borderRadius: 3, backgroundColor: r.said.what === 'aufgabe' ? t.accent : colorOf(t, r.said.what === 'ausbildung' ? { cat: 'arbeit', art: r.said.art } : { cat: r.said.cat }) }} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[T.h2, ink]}>{r.said.title || 'Was steht an?'}</Text>
                  <Text style={[T.body, muted, T.num]}>{detail(r, p.today)}</Text>
                </View>
              </View>
              {list[i].week ? <WeekField label="An welchem Tag?" first={list[i].week!} value={r.start} min={p.today} onChange={(d) => pick(i, d)} />
                : !list[i].start && (r.said.what !== 'aufgabe' || list[i].month) ? <DateField label="An welchem Tag?" value={r.start} none="Tag wählen" required today={p.today} min={p.today} near={list[i].month} onChange={(d) => pick(i, d)} /> : null}
              <View style={{ marginTop: 10 }}><Segments label={`Wohin mit „${r.said.title}“`} items={KINDS} value={r.said.what} onChange={(what) => setFix((f) => ({ ...f, [i]: { ...f[i], what } }))} /></View>
            </View>
          ))}
          <PrimaryButton label={items.length > 1 ? `Alle ${items.length} eintragen` : 'Eintragen'} disabled={!ready} onPress={save} style={{ marginTop: 14 }} />
          {items.length === 1 ? <TintButton label="Genauer eingeben" onPress={() => { input.current?.blur(); p.onDetail(items[0]); }} style={{ marginTop: 8 }} /> : null}
        </View>
      ) : null}

      {done && !text ? (
        <View style={[s.body, { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }]}>
          <Text accessibilityLiveRegion="polite" style={[T.body, ink, { flex: 1, minWidth: 150, fontWeight: '600' }]}>{done.text}</Text>
          <GlassButton label="Rückgängig" onPress={() => { done.undo(); setDone(null); }} />
        </View>
      ) : null}
    </Glass>
  );
}

const s = StyleSheet.create({
  mic: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginVertical: 6 },
  // 16 px und mehr: Sonst zoomt das iPhone beim Antippen in die Seite.
  input: { fontSize: 17, lineHeight: 22, paddingHorizontal: 12, paddingTop: 16, paddingBottom: 16, textAlignVertical: 'top', borderWidth: 0 },
  grow: { flex: 1, minWidth: 0, minHeight: 54 },
  // Etwas schmaler als das Feld, damit nie eine Zeile fehlt.
  mirror: { opacity: 0, paddingHorizontal: 14, maxHeight: 208, overflow: 'hidden' },
  // Den Rahmen zeigt beim Schreiben die ganze Karte.
  plain: { width: '100%', height: '100%', backgroundColor: 'transparent', outlineStyle: 'none' as 'solid' },
  clear: { width: 44, height: 54, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 16, paddingBottom: 16, paddingTop: 4 },
  next: { borderTopWidth: 1, marginTop: 16, paddingTop: 14 },
});
