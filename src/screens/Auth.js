import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { useAuth, ROLES } from '../auth';
import { C, Card, Btn, Field } from '../theme';

const ROLE_KEYS = ['patient','asha','phc','doctor','pharmacy','lab','bpo','dist_hospital','gov','admin'];

export default function Auth() {
  const { signInEmail, signUpEmail } = useAuth();
  const [mode, setMode] = useState('login');      // login | register
  const [role, setRole] = useState('patient');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const submit = async () => {
    setMsg(null); setBusy(true);
    let res;
    if (mode === 'login') {
      res = await signInEmail({ email: email.trim(), password });
    } else {
      if (!fullName.trim()) { setBusy(false); return setMsg({ e: 'Name is required' }); }
      res = await signUpEmail({ email: email.trim(), password, full_name: fullName.trim(), role, phone: phone.trim() });
    }
    setBusy(false);
    if (res?.error) setMsg({ e: res.error });
    else if (mode === 'register') setMsg({ ok: 'Account created! Now log in with the same email and password.' });
  };

  return (
    <ScrollView contentContainerStyle={st.wrap}>
      <View style={st.brand}>
        <Text style={st.flag}>🇮🇳</Text>
        <View>
          <Text style={st.bTitle}>Bharat HIE Portal</Text>
          <Text style={st.bSub}>Health Information Exchange</Text>
        </View>
      </View>

      <Card style={{ width: '100%', maxWidth: 440 }}>
        <View style={st.tabs}>
          {['login','register'].map((m) => (
            <Pressable key={m} onPress={() => { setMode(m); setMsg(null); }}
              style={[st.tab, mode === m && st.tabOn]}>
              <Text style={[st.tabTxt, mode === m && st.tabTxtOn]}>
                {m === 'login' ? 'Login' : 'Register'}
              </Text>
            </Pressable>
          ))}
        </View>

        {mode === 'register' && (
          <>
            <Text style={st.lbl}>Who are you? (role)</Text>
            <View style={st.roleGrid}>
              {ROLE_KEYS.map((k) => (
                <Pressable key={k} onPress={() => setRole(k)}
                  style={[st.role, role === k && st.roleOn]}>
                  <Text style={{ fontSize: 17 }}>{ROLES[k].emoji}</Text>
                  <Text style={[st.roleTxt, role === k && st.roleTxtOn]}>{ROLES[k].label}</Text>
                </Pressable>
              ))}
            </View>
            <Field label="Full name" value={fullName} onChangeText={setFullName}
              placeholder="Your name" autoCapitalize="words" />
            <Field label="Mobile number" value={phone} onChangeText={setPhone}
              placeholder="+9198XXXXXXXX" keyboardType="phone-pad" />
          </>
        )}

        <Field label="Email" value={email} onChangeText={setEmail}
          placeholder="you@email.com" keyboardType="email-address" />
        <Field label="Password" value={password} onChangeText={setPassword}
          placeholder="••••••••" secureTextEntry />

        {msg?.e ? <Text style={st.err}>⚠️ {msg.e}</Text> : null}
        {msg?.ok ? <Text style={st.ok}>✅ {msg.ok}</Text> : null}

        <Btn title={mode === 'login' ? 'Login' : 'Create account'} onPress={submit}
          loading={busy} style={{ marginTop: 4 }} />

        <Text style={st.note}>
          📱 "OTP login by mobile number" for patients turns on after Twilio setup.
          For now, all roles sign in with email + password.
        </Text>
      </Card>

      <Text style={st.foot}>Preventive healthcare · AAM screening → report → doctor → pharmacy</Text>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  wrap: { flexGrow: 1, backgroundColor: C.bg, alignItems: 'center', padding: 20, paddingTop: 54 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 22 },
  flag: { fontSize: 34 },
  bTitle: { fontSize: 22, fontWeight: '900', color: C.ink },
  bSub: { fontSize: 13, color: C.sub, fontWeight: '600' },
  tabs: { flexDirection: 'row', backgroundColor: '#EEF3FA', borderRadius: 12, padding: 4, marginBottom: 16 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  tabOn: { backgroundColor: '#fff', shadowColor: '#1B3A5B', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  tabTxt: { fontWeight: '800', color: C.sub },
  tabTxtOn: { color: C.primary },
  lbl: { fontSize: 12.5, fontWeight: '700', color: C.sub, marginBottom: 8 },
  roleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  role: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 11,
    borderRadius: 10, borderWidth: 1.4, borderColor: C.line, backgroundColor: '#F7FAFE' },
  roleOn: { borderColor: C.primary, backgroundColor: C.primarySoft },
  roleTxt: { fontSize: 12.5, fontWeight: '700', color: C.sub },
  roleTxtOn: { color: C.primary },
  err: { color: C.red, fontSize: 13, marginBottom: 10, fontWeight: '600' },
  ok: { color: C.green, fontSize: 13, marginBottom: 10, fontWeight: '600' },
  note: { fontSize: 11.5, color: C.sub, marginTop: 14, lineHeight: 16 },
  foot: { fontSize: 12, color: C.sub, marginTop: 20, textAlign: 'center' },
});
