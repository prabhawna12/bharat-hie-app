import React from 'react';
import { View, Text, Pressable, TextInput, ActivityIndicator, StyleSheet } from 'react-native';

export const C = {
  bg: '#EEF3FA',
  card: '#FFFFFF',
  ink: '#0F2A43',
  sub: '#5A6B7E',
  line: '#DCE6F1',
  primary: '#0B57D0',
  primarySoft: '#E7F0FD',
  saffron: '#FF8A00',
  green: '#0D8A4F',
  greenSoft: '#E4F6EC',
  red: '#C62828',
  redSoft: '#FDE7E7',
  amber: '#B06A00',
  amberSoft: '#FFF2DC',
};

export const RISK = {
  normal:   { label: 'Normal',   fg: C.green, bg: C.greenSoft },
  elevated: { label: 'Elevated', fg: C.amber, bg: C.amberSoft },
  red:      { label: 'RED ALERT', fg: C.red,  bg: C.redSoft },
};

export function Card({ children, style }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Btn({ title, onPress, kind = 'primary', disabled, loading, small, style }) {
  const bg = disabled ? '#A9BBD0'
    : kind === 'primary' ? C.primary
    : kind === 'green' ? C.green
    : kind === 'danger' ? C.red
    : kind === 'ghost' ? 'transparent' : C.primary;
  const fg = kind === 'ghost' ? C.primary : '#fff';
  return (
    <Pressable onPress={disabled || loading ? undefined : onPress}
      style={[s.btn, { backgroundColor: bg, borderWidth: kind === 'ghost' ? 1.4 : 0, borderColor: C.primary },
        small && { paddingVertical: 8, paddingHorizontal: 12 }, style]}>
      {loading ? <ActivityIndicator color={fg} />
        : <Text style={[s.btnTxt, { color: fg }, small && { fontSize: 13 }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, value, onChangeText, placeholder, keyboardType, secureTextEntry, autoCapitalize }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput
        value={value} onChangeText={onChangeText} placeholder={placeholder}
        placeholderTextColor="#9AA9BC" keyboardType={keyboardType}
        secureTextEntry={secureTextEntry} autoCapitalize={autoCapitalize || 'none'}
        style={s.input}
      />
    </View>
  );
}

export function Chip({ text, fg = C.primary, bg = C.primarySoft, style }) {
  return (
    <View style={[s.chip, { backgroundColor: bg }, style]}>
      <Text style={[s.chipTxt, { color: fg }]}>{text}</Text>
    </View>
  );
}

export function RiskChip({ risk }) {
  const r = RISK[risk] || RISK.normal;
  return <Chip text={r.label} fg={r.fg} bg={r.bg} />;
}

export function Empty({ emoji = '🗂️', text }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 28 }}>
      <Text style={{ fontSize: 34, marginBottom: 6 }}>{emoji}</Text>
      <Text style={{ color: C.sub, textAlign: 'center' }}>{text}</Text>
    </View>
  );
}

export function SectionTitle({ children, right }) {
  return (
    <View style={s.secRow}>
      <Text style={s.secTitle}>{children}</Text>
      {right}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: C.line,
    shadowColor: '#1B3A5B', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  btn: { borderRadius: 12, paddingVertical: 13, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  btnTxt: { fontWeight: '800', fontSize: 15 },
  label: { fontSize: 12.5, fontWeight: '700', color: C.sub, marginBottom: 5 },
  input: { backgroundColor: '#F4F8FD', borderWidth: 1.4, borderColor: C.line, borderRadius: 11,
    paddingHorizontal: 13, paddingVertical: 11, fontSize: 15, color: C.ink },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
  chipTxt: { fontSize: 11.5, fontWeight: '800' },
  secRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, marginTop: 4 },
  secTitle: { fontSize: 16, fontWeight: '800', color: C.ink },
});
