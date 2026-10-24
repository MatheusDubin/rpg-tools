import React, { useState } from 'react';
import { View, Text, Pressable, TextInput, StyleSheet, Platform, Alert } from 'react-native';
import { useTheme } from './theme';
import { Rich } from './Rich';
import { USE } from './engine';

export function confirmAsync(msg: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve((globalThis as any).confirm ? (globalThis as any).confirm(msg) : true);
  return new Promise(res => Alert.alert('Confirmar', msg, [
    { text: 'Cancelar', style: 'cancel', onPress: () => res(false) },
    { text: 'OK', onPress: () => res(true) },
  ]));
}
export function alertMsg(msg: string) {
  if (Platform.OS === 'web') { (globalThis as any).alert?.(msg); return; }
  Alert.alert(msg);
}

export const BoxY = React.createContext<React.MutableRefObject<number> | null>(null);
export function Box({ children, style }: { children: React.ReactNode; style?: any }) {
  const T = useTheme();
  const y = React.useRef(0);
  return (
    <BoxY.Provider value={y}>
      <View onLayout={e => { y.current = e.nativeEvent.layout.y; }} style={[s.box, { backgroundColor: T.card, borderColor: T.border }, style]}>{children}</View>
    </BoxY.Provider>
  );
}
export function H2({ children }: { children: React.ReactNode }) {
  const T = useTheme();
  return <Text style={[s.h2, { color: T.text }]}>{children}</Text>;
}
export function H3({ children }: { children: React.ReactNode }) {
  const T = useTheme();
  return <Text style={[s.h3, { color: T.text }]}>{children}</Text>;
}
export function Note({ children, html, style }: { children?: React.ReactNode; html?: string; style?: any }) {
  const T = useTheme();
  if (html) return <Rich html={html} style={[{ opacity: 0.85 }, style]} />;
  return <Text style={[s.note, { color: T.muted }, style]}>{children}</Text>;
}
export function Stat({ v, l }: { v: React.ReactNode; l: string }) {
  const T = useTheme();
  return (
    <View style={[s.stat, { borderColor: T.border, backgroundColor: T.chip }]}>
      <Text style={[s.statV, { color: T.text }]}>{v}</Text>
      <Text style={[s.statL, { color: T.muted }]}>{l}</Text>
    </View>
  );
}
export function Grid({ children, cols = 2 }: { children: React.ReactNode; cols?: number }) {
  const kids = React.Children.toArray(children);
  return (
    <View style={s.grid}>
      {kids.map((k, i) => <View key={i} style={{ width: `${100 / cols}%`, padding: 3 }}>{k}</View>)}
    </View>
  );
}
export function Btn({ title, onPress, primary, small, style }: { title: string; onPress: () => void; primary?: boolean; small?: boolean; style?: any }) {
  const T = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.btn, small && s.btnSmall, { borderColor: T.border, backgroundColor: primary ? T.accent : T.chip, opacity: pressed ? 0.7 : 1 }, style]}>
      <Text style={[s.btnT, small && { fontSize: 13 }, { color: primary ? T.accentText : T.text }]}>{title}</Text>
    </Pressable>
  );
}
export function Field({ label, value, onChange, numeric, multiline, placeholder, minHeight }: { label?: string; value: string; onChange: (v: string) => void; numeric?: boolean; multiline?: boolean; placeholder?: string; minHeight?: number }) {
  const T = useTheme();
  return (
    <View style={{ flex: 1 }}>
      {label ? <Text style={[s.label, { color: T.muted }]}>{label}</Text> : null}
      <TextInput
        value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={T.muted}
        keyboardType={numeric ? 'numbers-and-punctuation' : 'default'} multiline={multiline}
        style={[s.input, { color: T.text, backgroundColor: T.input, borderColor: T.border }, multiline && { minHeight: minHeight || 90, textAlignVertical: 'top' }]}
      />
    </View>
  );
}
export function Pips({ total, used, onToggle, fail }: { total: number; used: number; onToggle: (i: number) => void; fail?: boolean }) {
  const T = useTheme();
  const on = fail ? T.fail : T.pipOn;
  return (
    <View style={s.pips}>
      {Array.from({ length: total }).map((_, i) => (
        <Pressable key={i} onPress={() => onToggle(i)} hitSlop={6}
          style={[s.pip, { borderColor: i < used ? on : T.border, backgroundColor: i < used ? on : T.pipOff }]} />
      ))}
    </View>
  );
}
export function Track({ label, sub, children }: { label: string; sub?: string; children: React.ReactNode }) {
  const T = useTheme();
  return (
    <View style={[s.track, { borderColor: T.border }]}>
      <View style={{ flex: 1, paddingRight: 8 }}>
        <Text style={{ color: T.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
        {sub ? <Text style={{ color: T.muted, fontSize: 12 }}>{sub}</Text> : null}
      </View>
      {children}
    </View>
  );
}
export function Tag({ text, kind }: { text: string; kind?: string }) {
  const T = useTheme();
  const colors: Record<string, string> = { action: '#8a3b2a', bonus: '#2a6f8a', reaction: '#7a5a1e', free: '#4f7a2a', passive: '#6b6459', ritual: '#5a3f8a', rest: '#3d6b5e', social: '#8a2a6a' };
  const bg = colors[kind || ''] || T.muted;
  return <View style={[s.tag, { backgroundColor: bg }]}><Text style={s.tagT}>{text}</Text></View>;
}
export function UseTags({ use }: { use: any }) {
  const list: string[] = (Array.isArray(use) ? use : [use]).filter(Boolean);
  return <>{list.map(k => <Tag key={k} text={USE[k] || k} kind={k} />)}</>;
}
export function Card({ title, sub, use, tag, children, open, onLayout }: { title: string; sub?: string; use?: any; tag?: string; children: React.ReactNode; open?: boolean; onLayout?: (y: number) => void }) {
  const T = useTheme();
  const [isOpen, setOpen] = useState(!!open);
  React.useEffect(() => { if (open) setOpen(true); }, [open]);
  const tagParts = tag ? (tag.includes(':') ? tag.split(':') : ['', tag]) : null;
  const boxY = React.useContext(BoxY);
  return (
    <View style={[s.card, { borderColor: T.border, backgroundColor: T.card }]} onLayout={e => onLayout?.(e.nativeEvent.layout.y + (boxY?.current || 0))}>
      <Pressable onPress={() => setOpen(o => !o)} style={s.cardHead}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
            <Text style={{ color: T.text, fontWeight: '700', fontSize: 15 }}>{title}</Text>
            <UseTags use={use} />
            {tagParts ? <Tag text={tagParts[1]} /> : null}
          </View>
          {sub ? <Text style={{ color: T.muted, fontSize: 12, marginTop: 2 }}>{sub}</Text> : null}
        </View>
        <Text style={{ color: T.muted, fontSize: 16, marginLeft: 6 }}>{isOpen ? '▾' : '▸'}</Text>
      </Pressable>
      {isOpen ? <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>{children}</View> : null}
    </View>
  );
}
export function Chip({ text, onPress, italic }: { text: string; onPress: () => void; italic?: boolean }) {
  const T = useTheme();
  return (
    <Pressable onPress={onPress} style={[s.chip, { backgroundColor: T.chip, borderColor: T.border }]}>
      <Text style={{ color: T.text, fontSize: 13, fontStyle: italic ? 'italic' : 'normal' }}>{text}</Text>
    </Pressable>
  );
}
export function Row({ children, style }: { children: React.ReactNode; style?: any }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6 }, style]}>{children}</View>;
}

const s = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10 },
  h2: { fontSize: 17, fontWeight: '700', marginBottom: 8 },
  h3: { fontSize: 14, fontWeight: '700', marginTop: 10, marginBottom: 2 },
  note: { fontSize: 12.5, lineHeight: 17, marginTop: 6 },
  stat: { borderWidth: 1, borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  statV: { fontSize: 22, fontWeight: '800' },
  statL: { fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 },
  btn: { borderWidth: 1, borderRadius: 10, paddingVertical: 11, paddingHorizontal: 12, alignItems: 'center' },
  btnSmall: { paddingVertical: 6, paddingHorizontal: 10 },
  btnT: { fontWeight: '600', fontSize: 15 },
  label: { fontSize: 12, marginBottom: 3, marginTop: 6 },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, fontSize: 16 },
  pips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end', maxWidth: '55%' },
  pip: { width: 22, height: 22, borderRadius: 11, borderWidth: 2 },
  track: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  tag: { borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 },
  tagT: { color: '#fff', fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.3 },
  card: { borderWidth: 1, borderRadius: 10, marginTop: 8 },
  cardHead: { flexDirection: 'row', alignItems: 'center', padding: 12 },
  chip: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 5, marginRight: 6, marginBottom: 6 },
});
