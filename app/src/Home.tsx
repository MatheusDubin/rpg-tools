import React from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from './theme';
import { CHARACTERS } from './characters';
import { fill, computed, baseState } from './engine';

export function Home({ onPick }: { onPick: (id: string) => void }) {
  const T = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: T.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 24 }}>
      <Text style={[s.title, { color: T.text }]}>Fichas</Text>
      <Text style={{ color: T.muted, marginBottom: 18 }}>Escolha um personagem. Tudo que você muda fica salvo neste aparelho.</Text>
      {CHARACTERS.map(C => {
        const initial = C.name.charAt(0);
        const sub = fill(C.subtitle, computed(C, baseState(C)));
        return (
          <Pressable key={C.id} onPress={() => onPick(C.id)} style={({ pressed }) => [s.card, { backgroundColor: T.card, borderColor: T.border, opacity: pressed ? 0.8 : 1 }]}>
            <View style={[s.avatar, { backgroundColor: T.accent }]}><Text style={{ color: T.accentText, fontSize: 24, fontWeight: '800' }}>{initial}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: T.text, fontSize: 18, fontWeight: '700' }}>{C.name}</Text>
              <Text style={{ color: T.muted, fontSize: 13, marginTop: 2 }}>{sub}</Text>
            </View>
            <Text style={{ color: T.muted, fontSize: 20 }}>›</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
const s = StyleSheet.create({
  title: { fontSize: 32, fontWeight: '800', marginBottom: 4 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 10 },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
