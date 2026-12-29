// Suche über die ganze App.
import React, { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { find, type Pool, type Target } from './search';
import { type as T } from './theme';
import { Icon, Sheet, useStyles, type IconName } from './ui';

export function SearchSheet(p: { pool: Pool; onOpen: (t: Target) => void; onClose: () => void }) {
  const { t, ink, muted } = useStyles();
  const [q, setQ] = useState('');
  const groups = useMemo(() => find(q, p.pool), [q, p.pool]);
  const first = groups[0]?.hits[0];
  return (
    <Sheet title="Suche" onClose={p.onClose}>
      <TextInput
        value={q} onChangeText={setQ} autoFocus autoCorrect={false} placeholder="Termine, Aufgaben, Reisen, Bücher …" placeholderTextColor={t.muted} accessibilityLabel="Alles durchsuchen" returnKeyType="search" onSubmitEditing={() => { if (q.trim() && first) p.onOpen(first.target); }}
        style={{ height: 50, borderRadius: 25, borderWidth: 1, paddingHorizontal: 18, fontSize: 17, backgroundColor: t.field, borderColor: t.accent, color: t.ink }}
      />
      {!groups.length ? <Text accessibilityLiveRegion="polite" style={[T.body, muted, { margin: 6 }]}>Nichts gefunden.</Text> : null}
      {groups.map((g) => (
        <View key={g.group}>
          <Text style={[T.small, muted, { fontWeight: '700', marginHorizontal: 6, marginTop: 4 }]}>{g.group}</Text>
          {g.hits.map((h) => (
            <Pressable key={h.key} accessibilityRole="button" accessibilityLabel={[h.label, h.sub].filter(Boolean).join(', ')} onPress={() => p.onOpen(h.target)} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, borderRadius: 14 }, (pressed || hovered) && { backgroundColor: t.tint }]}>
              <Icon name={h.icon as IconName} size={20} color={t.accent} />
              <View style={{ flex: 1, minWidth: 0, paddingVertical: 5 }}>
                <Text numberOfLines={2} style={[T.body, ink, { fontWeight: '600' }]}>{h.label}</Text>
                {h.sub ? <Text numberOfLines={2} style={[T.small, muted]}>{h.sub}</Text> : null}
              </View>
              <Icon name="next" size={16} color={t.muted} />
            </Pressable>
          ))}
        </View>
      ))}
    </Sheet>
  );
}
