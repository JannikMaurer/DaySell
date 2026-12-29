// Aufgeschlagenes Buch in Weinrot: Rahmen, Seiten, Falz und Felder zum Hineinschreiben.
import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { TOPS, tickTop, tops, writeTop, type Top } from './days';
import { gradient, type as T } from './theme';
import { Icon, useStyles } from './ui';

export function Book({ left, right, two }: { left: React.ReactNode; right: React.ReactNode; /** Zwei Seiten nebeneinander. */ two: boolean }) {
  const { t } = useStyles();
  return (
    <View style={[{ borderRadius: 28, borderWidth: 7, borderColor: t.wine, backgroundColor: t.page, boxShadow: t.glow, overflow: 'hidden' }, two && { flexDirection: 'row' }]}>
      <View style={{ flex: two ? 1 : undefined, minWidth: 0, padding: two ? 20 : 14 }}>{left}</View>
      {two ? <View pointerEvents="none" style={[{ width: 26 }, gradient(`linear-gradient(90deg, rgba(58,11,36,0), rgba(58,11,36,${t.dark ? 0.55 : 0.17}) 50%, rgba(58,11,36,0))`)]} /> : <View style={{ height: 1, backgroundColor: t.track, marginHorizontal: 14 }} />}
      <View style={{ flex: two ? 1 : undefined, minWidth: 0, padding: two ? 20 : 14 }}>{right}</View>
    </View>
  );
}

/** Überschrift auf einer Buchseite. */
export function PageTitle({ children, right, first }: { children: string; right?: React.ReactNode; first?: boolean }) {
  const { ink } = useStyles();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: first ? 0 : 20, marginBottom: 4, minHeight: right ? 40 : 26 }}>
      <Text accessibilityRole="header" style={[T.h2, ink, { flexShrink: 1 }]}>{children}</Text>
      {right}
    </View>
  );
}

/** Drei Prioritäten zum Hinschreiben und Abhaken. */
export function TopThree({ value, onChange, what }: { value: Top[]; onChange: (l: Top[]) => void; /** „Priorität“ oder „Wochenziel“ */ what: string }) {
  const { t } = useStyles(), list = tops(value);
  return (
    <View>
      {Array.from({ length: TOPS }, (_, i) => {
        const x = list[i], can = !!x.text.trim();
        return (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: t.track }}>
            <Pressable role="checkbox" aria-checked={x.done} aria-disabled={!can} disabled={!can} accessibilityLabel={can ? x.text : `${what} ${i + 1}`} onPress={() => onChange(tickTop(list, i))} style={({ pressed }) => [{ width: 42, height: 44, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
              <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: x.done ? t.btn : can ? t.accent : t.track, backgroundColor: x.done ? t.btn : 'transparent' }}>
                {x.done ? <Icon name="check" size={15} color={t.btnText} width={3} /> : <Text style={[T.num, { fontSize: 13, lineHeight: 16, fontWeight: '700', color: can ? t.accent : t.muted }]}>{i + 1}</Text>}
              </View>
            </Pressable>
            <TextInput
              value={x.text} onChangeText={(v) => onChange(writeTop(list, i, v))} maxLength={120} placeholder={i ? '' : 'Was ist am wichtigsten?'} placeholderTextColor={t.muted} accessibilityLabel={`${what} ${i + 1} schreiben`} returnKeyType="done"
              style={[{ flex: 1, minWidth: 0, height: 44, fontSize: 16, color: t.ink, paddingHorizontal: 6, borderRadius: 10 }, x.done && { textDecorationLine: 'line-through', opacity: 0.6 }]}
            />
          </View>
        );
      })}
    </View>
  );
}

/** Feld zum schnellen Eintragen, mit Plus. */
export function QuickAdd({ label, placeholder, onAdd, small }: { label: string; placeholder: string; onAdd: (text: string) => void; small?: boolean }) {
  const { t } = useStyles();
  const [text, setText] = React.useState('');
  const add = () => { if (!text.trim()) return; onAdd(text.trim()); setText(''); };
  const h = small ? 40 : 48;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <TextInput value={text} onChangeText={setText} maxLength={200} placeholder={placeholder} placeholderTextColor={t.muted} accessibilityLabel={label} returnKeyType="done" onSubmitEditing={add} blurOnSubmit={false} style={{ flex: 1, minWidth: 0, height: h, borderRadius: h / 2, borderWidth: 1, paddingHorizontal: small ? 12 : 16, fontSize: 16, backgroundColor: t.field, borderColor: t.tintEdge, color: t.ink }} />
      {!small || text.trim() ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}: hinzufügen`} aria-disabled={!text.trim()} disabled={!text.trim()} onPress={add} style={({ pressed }) => [{ width: h, height: h, borderRadius: h / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: text.trim() ? t.btn : t.track }, pressed && { opacity: 0.7 }]}>
          <Icon name="plus" size={small ? 18 : 22} color={text.trim() ? t.btnText : t.muted} width={2.5} />
        </Pressable>
      ) : null}
    </View>
  );
}
