import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, StyleSheet, useWindowDimensions, Platform } from 'react-native';
import { buildCatalogue, emojiFor, tierOfGroup, STATUS, GROUPS, TOTAL_SERVICES } from '../services';

// The 111-service catalogue, kept exactly as before, as an embeddable section.
export function CatalogSection({ onPick }) {
  const [query, setQuery] = useState('');
  const { width } = useWindowDimensions();
  const { tiers, total } = useMemo(() => buildCatalogue(query), [query]);

  const maxW = Math.min(width, 980);
  const pad = 16;
  const cols = Math.max(2, Math.floor((maxW - pad * 2) / 190));
  const gap = 12;
  const cardW = Math.floor((maxW - pad * 2 - gap * (cols - 1)) / cols);

  return (
    <View>
      <Text style={styles.h1}>Services catalogue</Text>
      <Text style={styles.lead}>
        {TOTAL_SERVICES} connected services across care, programmes, wellness and animal health — one health record.
      </Text>
      <View style={styles.searchWrap}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput style={styles.search} value={query} onChangeText={setQuery}
          placeholder="Search services, e.g. dialysis, pharmacy, TB" placeholderTextColor="#8A94A6"
          returnKeyType="search" autoCorrect={false} />
        {query ? <Pressable onPress={() => setQuery('')} hitSlop={10}><Text style={styles.clear}>✕</Text></Pressable> : null}
      </View>
      {query ? <Text style={styles.resultLine}>{total} {total === 1 ? 'service' : 'services'} match “{query}”</Text> : null}

      {tiers.length === 0 ? (
        <Text style={styles.empty}>Koi service nahi mili “{query}”. Dusra shabd try karein.</Text>
      ) : tiers.map((tier) => (
        <View key={tier.key} style={[styles.tier, { backgroundColor: tier.tint, borderColor: tier.color + '33' }]}>
          <View style={styles.tierHead}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.tierTitle, { color: tier.color }]}>{tier.title}</Text>
              <Text style={styles.tierSub}>{tier.subtitle}</Text>
            </View>
            <View style={[styles.tierCount, { backgroundColor: tier.color }]}>
              <Text style={styles.tierCountTxt}>{tier.count}</Text>
            </View>
          </View>
          {tier.groupList.map((g) => (
            <View key={g.key} style={styles.group}>
              <View style={styles.groupLabelRow}>
                <View style={[styles.dot, { backgroundColor: g.color }]} />
                <Text style={styles.groupLabel}>{g.label}</Text>
                <Text style={styles.groupCount}>{g.items.length}</Text>
              </View>
              <View style={[styles.grid, { marginHorizontal: -gap / 2 }]}>
                {g.items.map((s) => {
                  const st = STATUS[s.st] || STATUS.planned;
                  return (
                    <Pressable key={s.k} onPress={() => onPick(s)}
                      style={({ pressed }) => [styles.card, { width: cardW, marginHorizontal: gap / 2, marginBottom: gap, opacity: pressed ? 0.75 : 1 }]}>
                      <View style={styles.cardEmojiWrap}><Text style={styles.cardEmoji}>{emojiFor(s)}</Text></View>
                      <Text style={styles.cardName} numberOfLines={2}>{s.name}</Text>
                      <View style={[styles.statusChip, { backgroundColor: st.bg }]}>
                        <Text style={[styles.statusTxt, { color: st.fg }]}>{st.label}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export function DetailView({ service, onClose }) {
  const st = STATUS[service.st] || STATUS.planned;
  const tier = tierOfGroup(service.grp);
  return (
    <View style={styles.overlay}>
      <View style={styles.sheet}>
        <View style={styles.sheetHead}>
          <Pressable onPress={onClose} hitSlop={12} style={styles.back}><Text style={styles.backTxt}>‹ Back</Text></Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 4 }}>
          <View style={[styles.detailEmojiWrap, { backgroundColor: (tier?.tint) || '#EEF1F6' }]}>
            <Text style={styles.detailEmoji}>{emojiFor(service)}</Text>
          </View>
          <Text style={styles.detailName}>{service.name}</Text>
          <Text style={styles.detailDesc}>{service.desc}</Text>
          <View style={styles.rowChips}>
            <View style={[styles.statusChip, { backgroundColor: st.bg }]}><Text style={[styles.statusTxt, { color: st.fg }]}>{st.label}</Text></View>
            {tier ? <View style={[styles.statusChip, { backgroundColor: (tier.color + '1A') }]}><Text style={[styles.statusTxt, { color: tier.color }]}>{tier.title}</Text></View> : null}
          </View>
          <View style={styles.metaCard}>
            <MetaRow label="Category" value={GROUPS[service.grp]} />
            <MetaRow label="Reach" value={`${service.count} ${service.unit}`} />
            <MetaRow label="Service code" value={service.code} />
          </View>
          <Text style={styles.detailNote}>
            Part of the Bharat Health Information Exchange. Linked services share one consent-based health record.
          </Text>
        </ScrollView>
      </View>
    </View>
  );
}

function MetaRow({ label, value }) {
  if (!value) return null;
  return (
    <View style={styles.metaRow}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={styles.metaValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 22, fontWeight: '800', color: '#0B2545', letterSpacing: -0.5, marginTop: 8 },
  lead: { fontSize: 13, color: '#51607A', marginTop: 6, lineHeight: 19 },
  searchWrap: { flexDirection: 'row', alignItems: 'center', marginTop: 12, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#E1E8F2', paddingHorizontal: 12, height: 46 },
  searchIcon: { fontSize: 15, marginRight: 8, color: '#8A94A6' },
  search: { flex: 1, fontSize: 15, color: '#14213D', ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) },
  clear: { fontSize: 16, color: '#8A94A6', paddingHorizontal: 4 },
  resultLine: { fontSize: 12.5, color: '#51607A', marginTop: 8 },
  tier: { borderRadius: 18, borderWidth: 1, padding: 14, marginTop: 16 },
  tierHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  tierTitle: { fontSize: 16.5, fontWeight: '800', letterSpacing: -0.3 },
  tierSub: { fontSize: 12, color: '#5B6B82', marginTop: 2, lineHeight: 16 },
  tierCount: { minWidth: 30, height: 24, borderRadius: 12, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center' },
  tierCountTxt: { color: '#fff', fontSize: 12, fontWeight: '800' },
  group: { marginTop: 4 },
  groupLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8, marginBottom: 9, paddingHorizontal: 2 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  groupLabel: { fontSize: 12, fontWeight: '700', color: '#44536B', textTransform: 'uppercase', letterSpacing: 0.4 },
  groupCount: { fontSize: 12, color: '#8A94A6', fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  card: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#EAEFF6', paddingVertical: 14, paddingHorizontal: 8, alignItems: 'center', ...(Platform.OS === 'web' ? { cursor: 'pointer' } : {}) },
  cardEmojiWrap: { width: 46, height: 46, borderRadius: 13, backgroundColor: '#EEF3FA', alignItems: 'center', justifyContent: 'center', marginBottom: 9 },
  cardEmoji: { fontSize: 24 },
  cardName: { fontSize: 12.5, fontWeight: '600', color: '#2A2826', textAlign: 'center', lineHeight: 16, minHeight: 32 },
  statusChip: { marginTop: 8, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  statusTxt: { fontSize: 10.5, fontWeight: '700' },
  empty: { fontSize: 14, color: '#51607A', padding: 24, textAlign: 'center', lineHeight: 20 },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(11,37,69,0.35)', alignItems: 'center', justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 560, maxHeight: '92%', backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden' },
  sheetHead: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 2 },
  back: { alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 6 },
  backTxt: { fontSize: 16, color: '#0B57D0', fontWeight: '700' },
  detailEmojiWrap: { width: 72, height: 72, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  detailEmoji: { fontSize: 38 },
  detailName: { fontSize: 22, fontWeight: '800', color: '#0B2545', letterSpacing: -0.3 },
  detailDesc: { fontSize: 14.5, color: '#44536B', marginTop: 6, lineHeight: 21 },
  rowChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  metaCard: { backgroundColor: '#F6F9FD', borderRadius: 14, borderWidth: 1, borderColor: '#E8EFF7', padding: 4, marginTop: 18 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E3EAF3' },
  metaLabel: { fontSize: 13, color: '#6B7A90', fontWeight: '600' },
  metaValue: { fontSize: 13.5, color: '#1E2A3F', fontWeight: '700', flexShrink: 1, textAlign: 'right', marginLeft: 12 },
  detailNote: { fontSize: 13, color: '#5B6B82', lineHeight: 19, marginTop: 18, marginBottom: 8 },
});
