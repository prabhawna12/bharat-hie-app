import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { useAuth, ROLES } from '../auth';
import { C, Card, Btn, Field, Chip, RiskChip, Empty, SectionTitle } from '../theme';
import { CatalogSection, DetailView } from './Catalog';
import * as db from '../db';

const fmt = (t) => { try { return new Date(t).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };

function useLoader(fn, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    const r = await fn();
    setData(r.data); setLoading(false);
  }, deps); // eslint-disable-line
  useEffect(() => { reload(); }, [reload]);
  return { data: data || [], loading, reload };
}

export default function Home() {
  const { profile, role, signOut } = useAuth();
  const [selected, setSelected] = useState(null);
  const notif = useLoader(db.listNotifications, [role]);
  const unread = notif.data.filter((n) => !n.read).length;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={st.header}>
        <View style={st.hrow}>
          <View style={st.flag}>
            <View style={[st.band, { backgroundColor: '#FF9933' }]} />
            <View style={[st.band, { backgroundColor: '#fff' }]} />
            <View style={[st.band, { backgroundColor: '#138808' }]} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={st.brand}>Bharat HIE Portal</Text>
            <Text style={st.hsub}>{ROLES[role]?.emoji} {ROLES[role]?.label} · {profile?.full_name || 'User'}</Text>
          </View>
          <Pressable onPress={signOut} style={st.logout}><Text style={st.logoutTxt}>Logout</Text></Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 56 }} keyboardShouldPersistTaps="handled">
        <NotificationsBar notif={notif} unread={unread} />
        <RoleDash role={role} profile={profile} onChanged={notif.reload} />

        <View style={{ height: 10 }} />
        <Text style={st.catHead}>All-India services</Text>
        <CatalogSection onPick={setSelected} />
      </ScrollView>

      {selected && <DetailView service={selected} onClose={() => setSelected(null)} />}
    </View>
  );
}

function NotificationsBar({ notif, unread }) {
  const [open, setOpen] = useState(false);
  return (
    <Card style={{ marginBottom: 14 }}>
      <Pressable onPress={() => setOpen((o) => !o)} style={st.notifTop}>
        <Text style={st.notifTitle}>🔔 Notifications {unread > 0 ? <Text style={st.badge}> {unread} new </Text> : null}</Text>
        <Text style={{ color: C.primary, fontWeight: '700' }}>{open ? 'Hide' : 'Show'}</Text>
      </Pressable>
      {open && (
        notif.data.length === 0 ? <Empty emoji="🔕" text="No notifications yet." />
        : notif.data.slice(0, 15).map((n) => (
          <Pressable key={n.id} onPress={() => { db.markNotifRead(n.id).then(notif.reload); }}
            style={[st.nItem, !n.read && st.nUnread]}>
            <Text style={st.nTitle}>{n.title}</Text>
            {n.body ? <Text style={st.nBody}>{n.body}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, alignItems: 'center' }}>
              <Text style={st.nTime}>{fmt(n.created_at)}</Text>
              {(n.channels || []).filter((c) => c !== 'inapp').map((c) => (
                <Chip key={c} text={c.toUpperCase()} fg={C.amber} bg={C.amberSoft} />
              ))}
            </View>
          </Pressable>
        ))
      )}
    </Card>
  );
}

function RoleDash({ role, profile, onChanged }) {
  switch (role) {
    case 'patient': return <PatientDash onChanged={onChanged} />;
    case 'phc': case 'asha': return <PhcDash profile={profile} onChanged={onChanged} />;
    case 'doctor': return <DoctorDash profile={profile} onChanged={onChanged} />;
    case 'pharmacy': return <PharmacyDash onChanged={onChanged} />;
    case 'lab': return <LabDash onChanged={onChanged} />;
    case 'bpo': return <BpoDash onChanged={onChanged} />;
    default: return <StatsDash role={role} />;
  }
}

/* ---------------- PHC / ASHA ---------------- */
function PhcDash({ profile, onChanged }) {
  const patients = useLoader(db.listPatients, []);
  const [form, setForm] = useState({ full_name: '', phone: '', age: '', village: '' });
  const [sForm, setSForm] = useState(null); // screening target patient
  const [msg, setMsg] = useState(null);

  const register = async () => {
    if (!form.full_name.trim()) return setMsg({ e: 'Name is required' });
    const r = await db.createPatient({
      full_name: form.full_name.trim(), phone: form.phone.trim(),
      age: form.age ? parseInt(form.age) : null, village: form.village.trim(),
      centre_id: profile?.centre_id || null,
    });
    if (r.error) return setMsg({ e: r.error });
    setForm({ full_name: '', phone: '', age: '', village: '' }); setMsg({ ok: 'Patient registered!' });
    patients.reload();
  };

  return (
    <View>
      <SectionTitle>➕ Register a patient</SectionTitle>
      <Card style={{ marginBottom: 14 }}>
        <Field label="Name" value={form.full_name} onChangeText={(v) => setForm({ ...form, full_name: v })} placeholder="Patient's name" autoCapitalize="words" />
        <Field label="Mobile" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} placeholder="+9198XXXXXXXX" keyboardType="phone-pad" />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Field label="Age" value={form.age} onChangeText={(v) => setForm({ ...form, age: v })} placeholder="45" keyboardType="number-pad" /></View>
          <View style={{ flex: 2 }}><Field label="Village / area" value={form.village} onChangeText={(v) => setForm({ ...form, village: v })} placeholder="Village" autoCapitalize="words" /></View>
        </View>
        {msg?.e ? <Text style={st.err}>⚠️ {msg.e}</Text> : null}
        {msg?.ok ? <Text style={st.ok}>✅ {msg.ok}</Text> : null}
        <Btn title="Register patient" onPress={register} />
      </Card>

      <SectionTitle right={<Chip text={`${patients.data.length}`} />}>🧑‍🤝‍🧑 Patients</SectionTitle>
      {patients.data.length === 0 ? <Card><Empty emoji="🧑" text="No patients yet. Register one above." /></Card>
        : patients.data.map((p) => (
          <Card key={p.id} style={{ marginBottom: 10 }}>
            <View style={st.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={st.pName}>{p.full_name}</Text>
                <Text style={st.pMeta}>{p.phone || 'no phone'} · {p.village || '—'} {p.age ? `· ${p.age}y` : ''}</Text>
              </View>
              <Btn small title="Screening" kind="green" onPress={() => setSForm(sForm?.id === p.id ? null : p)} />
            </View>
            {sForm?.id === p.id && <ScreeningForm patient={p} profile={profile} onDone={() => { setSForm(null); onChanged && onChanged(); }} />}
          </Card>
        ))}
    </View>
  );
}

function ScreeningForm({ patient, profile, onDone }) {
  const [v, setV] = useState({ bp_sys: '', bp_dia: '', pulse: '', temp_c: '', spo2: '', blood_sugar: '', ecg_note: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const num = (x) => (x === '' ? null : Number(x));
  const save = async () => {
    setBusy(true); setMsg(null);
    const r = await db.createScreening({
      patient_id: patient.id, centre_id: profile?.centre_id || null, performed_by: profile?.id,
      bp_sys: num(v.bp_sys), bp_dia: num(v.bp_dia), pulse: num(v.pulse), temp_c: num(v.temp_c),
      spo2: num(v.spo2), blood_sugar: num(v.blood_sugar), ecg_note: v.ecg_note || null,
    });
    setBusy(false);
    if (r.error) return setMsg(r.error);
    onDone && onDone();
  };
  return (
    <View style={st.inner}>
      <Text style={st.innerTitle}>🩺 Screening — {patient.full_name}</Text>
      <View style={st.vrow}>
        <Mini label="BP Sys" v={v.bp_sys} set={(x) => setV({ ...v, bp_sys: x })} />
        <Mini label="BP Dia" v={v.bp_dia} set={(x) => setV({ ...v, bp_dia: x })} />
        <Mini label="Pulse" v={v.pulse} set={(x) => setV({ ...v, pulse: x })} />
      </View>
      <View style={st.vrow}>
        <Mini label="Temp °C" v={v.temp_c} set={(x) => setV({ ...v, temp_c: x })} />
        <Mini label="SpO2 %" v={v.spo2} set={(x) => setV({ ...v, spo2: x })} />
        <Mini label="Sugar" v={v.blood_sugar} set={(x) => setV({ ...v, blood_sugar: x })} />
      </View>
      <Field label="ECG note" value={v.ecg_note} onChangeText={(x) => setV({ ...v, ecg_note: x })} placeholder="Normal / abnormal" autoCapitalize="sentences" />
      {msg ? <Text style={st.err}>⚠️ {msg}</Text> : null}
      <Btn title="Submit screening → generate report" kind="green" onPress={save} loading={busy} />
      <Text style={st.hint}>Red / elevated risk is detected automatically and the doctor is notified.</Text>
    </View>
  );
}

function Mini({ label, v, set }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={st.miniLabel}>{label}</Text>
      <Field value={v} onChangeText={set} placeholder="—" keyboardType="numeric" />
    </View>
  );
}

/* ---------------- DOCTOR ---------------- */
function DoctorDash({ profile, onChanged }) {
  const screenings = useLoader(db.listScreenings, []);
  const [rxFor, setRxFor] = useState(null);
  return (
    <View>
      <SectionTitle right={<Chip text={`${screenings.data.length}`} />}>🩺 Incoming screenings</SectionTitle>
      {screenings.data.length === 0 ? <Card><Empty emoji="🩺" text="No screenings have come in yet." /></Card>
        : screenings.data.map((s) => (
          <Card key={s.id} style={{ marginBottom: 10 }}>
            <View style={st.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={st.pName}>{s.patients?.full_name || 'Patient'}</Text>
                <Text style={st.pMeta}>BP {s.bp_sys||'–'}/{s.bp_dia||'–'} · Pulse {s.pulse||'–'} · SpO2 {s.spo2||'–'} · Sugar {s.blood_sugar||'–'}</Text>
                <Text style={st.nTime}>{fmt(s.created_at)}</Text>
              </View>
              <RiskChip risk={s.risk} />
            </View>
            <Btn small title={rxFor?.id === s.id ? 'Close' : 'Consult + Prescription'} onPress={() => setRxFor(rxFor?.id === s.id ? null : s)} style={{ marginTop: 10 }} />
            {rxFor?.id === s.id && <RxForm screening={s} profile={profile} onDone={() => { setRxFor(null); screenings.reload(); onChanged && onChanged(); }} />}
          </Card>
        ))}
    </View>
  );
}

function RxForm({ screening, profile, onDone }) {
  const [meds, setMeds] = useState('');
  const [labs, setLabs] = useState('');
  const [advice, setAdvice] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const toArr = (txt) => txt.split(/[\n,]/).map((x) => x.trim()).filter(Boolean).map((name) => ({ name }));
  const save = async () => {
    setBusy(true); setMsg(null);
    const c = await db.createConsultation({ patient_id: screening.patient_id, doctor_id: profile?.id, screening_id: screening.id, status: 'completed', doctor_notes: advice });
    if (c.error) { setBusy(false); return setMsg(c.error); }
    const r = await db.createPrescription({
      consultation_id: c.data.id, patient_id: screening.patient_id, doctor_id: profile?.id,
      medicines: toArr(meds), lab_tests: toArr(labs), advice,
    });
    setBusy(false);
    if (r.error) return setMsg(r.error);
    onDone && onDone();
  };
  return (
    <View style={st.inner}>
      <Text style={st.innerTitle}>💊 Prescription</Text>
      <Field label="Medicines (comma / line separated)" value={meds} onChangeText={setMeds} placeholder="Amlodipine 5mg, Metformin 500mg" autoCapitalize="sentences" />
      <Field label="Lab tests" value={labs} onChangeText={setLabs} placeholder="HbA1c, Lipid profile" autoCapitalize="sentences" />
      <Field label="Advice" value={advice} onChangeText={setAdvice} placeholder="Low salt, 30 min walk" autoCapitalize="sentences" />
      {msg ? <Text style={st.err}>⚠️ {msg}</Text> : null}
      <Btn title="Save → notify patient + pharmacy + lab" kind="green" onPress={save} loading={busy} />
    </View>
  );
}

/* ---------------- PHARMACY ---------------- */
function PharmacyDash() {
  const orders = useLoader(db.listPharmacyOrders, []);
  const mark = async (id, status) => { await db.updatePharmacyOrder(id, { status }); orders.reload(); };
  return (
    <View>
      <SectionTitle right={<Chip text={`${orders.data.length}`} />}>💊 Pharmacy orders</SectionTitle>
      {orders.data.length === 0 ? <Card><Empty emoji="💊" text="No orders yet." /></Card>
        : orders.data.map((o) => (
          <Card key={o.id} style={{ marginBottom: 10 }}>
            <View style={st.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={st.pName}>{o.patients?.full_name || 'Patient'}</Text>
                <Text style={st.pMeta}>{(o.prescriptions?.medicines || []).map((m) => m.name).join(', ') || 'Medicines'}</Text>
                <Text style={st.nTime}>{fmt(o.created_at)}</Text>
              </View>
              <Chip text={(o.status || 'pending').toUpperCase()} fg={o.status === 'fulfilled' ? C.green : C.amber} bg={o.status === 'fulfilled' ? C.greenSoft : C.amberSoft} />
            </View>
            {o.status !== 'fulfilled' && <Btn small title="Mark fulfilled" kind="green" onPress={() => mark(o.id, 'fulfilled')} style={{ marginTop: 10 }} />}
          </Card>
        ))}
    </View>
  );
}

/* ---------------- LAB ---------------- */
function LabDash() {
  const orders = useLoader(db.listLabOrders, []);
  const mark = async (id, status) => { await db.updateLabOrder(id, { status }); orders.reload(); };
  return (
    <View>
      <SectionTitle right={<Chip text={`${orders.data.length}`} />}>🧪 Lab orders</SectionTitle>
      {orders.data.length === 0 ? <Card><Empty emoji="🧪" text="No lab orders yet." /></Card>
        : orders.data.map((o) => (
          <Card key={o.id} style={{ marginBottom: 10 }}>
            <View style={st.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={st.pName}>{o.patients?.full_name || 'Patient'}</Text>
                <Text style={st.pMeta}>{(o.tests || []).map((t) => t.name).join(', ') || 'Tests'}</Text>
                <Text style={st.nTime}>{fmt(o.created_at)}</Text>
              </View>
              <Chip text={(o.status || 'pending').toUpperCase()} fg={o.status === 'fulfilled' ? C.green : C.amber} bg={o.status === 'fulfilled' ? C.greenSoft : C.amberSoft} />
            </View>
            {o.status !== 'fulfilled' && <Btn small title="Mark done" kind="green" onPress={() => mark(o.id, 'fulfilled')} style={{ marginTop: 10 }} />}
          </Card>
        ))}
    </View>
  );
}

/* ---------------- BPO ---------------- */
function BpoDash() {
  const refs = useLoader(db.listReferrals, []);
  const mark = async (id, status) => { await db.updateReferral(id, { status }); refs.reload(); };
  return (
    <View>
      <SectionTitle right={<Chip text={`${refs.data.length}`} />}>📞 Red alerts & referrals</SectionTitle>
      {refs.data.length === 0 ? <Card><Empty emoji="✅" text="No red alerts — all clear." /></Card>
        : refs.data.map((r) => (
          <Card key={r.id} style={{ marginBottom: 10, borderColor: r.status === 'open' ? C.red + '55' : C.line }}>
            <View style={st.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={st.pName}>{r.patients?.full_name || 'Patient'}</Text>
                <Text style={st.pMeta}>{r.patients?.phone || 'no phone'} · {r.patients?.village || r.patients?.district || '—'}</Text>
                <Text style={st.nTime}>{r.reason} · {fmt(r.created_at)}</Text>
              </View>
              <Chip text={(r.status || 'open').toUpperCase()} fg={r.status === 'open' ? C.red : C.green} bg={r.status === 'open' ? C.redSoft : C.greenSoft} />
            </View>
            {r.status === 'open' && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <Btn small title="Mark contacted" onPress={() => mark(r.id, 'contacted')} />
                <Btn small title="Close" kind="green" onPress={() => mark(r.id, 'closed')} />
              </View>
            )}
            <Text style={st.hint}>SMS / Call will be sent right from here after Twilio setup.</Text>
          </Card>
        ))}
    </View>
  );
}

/* ---------------- GOV / DIST / ADMIN (stats) ---------------- */
function StatsDash({ role }) {
  const [s, setS] = useState(null);
  useEffect(() => { db.getStats().then(setS); }, []);
  const tiles = [
    { k: 'patients', label: 'Patients', emoji: '🧑', color: C.primary },
    { k: 'screenings', label: 'Screenings', emoji: '🩺', color: C.green },
    { k: 'red', label: 'Red alerts', emoji: '🚨', color: C.red },
    { k: 'referrals', label: 'Referrals', emoji: '🏥', color: C.amber },
    { k: 'consults', label: 'Consultations', emoji: '👨‍⚕️', color: '#6D28D9' },
  ];
  return (
    <View>
      <SectionTitle>📊 {ROLES[role]?.label} dashboard</SectionTitle>
      <View style={st.tileGrid}>
        {tiles.map((t) => (
          <View key={t.k} style={[st.tile, { borderColor: t.color + '33' }]}>
            <Text style={{ fontSize: 24 }}>{t.emoji}</Text>
            <Text style={[st.tileNum, { color: t.color }]}>{s ? s[t.k] : '—'}</Text>
            <Text style={st.tileLabel}>{t.label}</Text>
          </View>
        ))}
      </View>
      <Text style={st.hint}>Live counts across your entire Bharat HIE network. Panchayat → Country filters are coming in the next phase.</Text>
    </View>
  );
}

/* ---------------- PATIENT ---------------- */
function PatientDash({ onChanged }) {
  const me = useLoader(db.myPatient, []);
  const patient = me.data && !Array.isArray(me.data) ? me.data : null;
  if (me.loading) return <Card><Empty emoji="⏳" text="Loading..." /></Card>;
  if (!patient) return (
    <Card>
      <SectionTitle>🧑 My health record</SectionTitle>
      <Empty emoji="📋" text="Your record isn't linked yet. Ask your PHC / ASHA to register you with the same mobile number you logged in with — then your reports will appear here." />
    </Card>
  );
  return <PatientRecord patient={patient} onChanged={onChanged} />;
}

function PatientRecord({ patient, onChanged }) {
  const screenings = useLoader(() => db.listScreenings(patient.id), [patient.id]);
  const vitals = useLoader(() => db.listVitals(patient.id), [patient.id]);
  const [vit, setVit] = useState({ kind: 'bp', value_txt: '' });
  const addVital = async () => {
    if (!vit.value_txt.trim()) return;
    await db.addVital({ patient_id: patient.id, kind: vit.kind, value_txt: vit.value_txt.trim() });
    setVit({ kind: 'bp', value_txt: '' }); vitals.reload();
  };
  return (
    <View>
      <Card style={{ marginBottom: 14 }}>
        <Text style={st.pName}>{patient.full_name}</Text>
        <Text style={st.pMeta}>{patient.phone || ''} · {patient.village || ''} {patient.age ? `· ${patient.age}y` : ''}</Text>
      </Card>

      <SectionTitle right={<Chip text={`${screenings.data.length}`} />}>🩺 My reports</SectionTitle>
      {screenings.data.length === 0 ? <Card><Empty emoji="🩺" text="No screening reports yet." /></Card>
        : screenings.data.map((s) => (
          <Card key={s.id} style={{ marginBottom: 10 }}>
            <View style={st.rowBetween}>
              <Text style={st.pMeta}>BP {s.bp_sys||'–'}/{s.bp_dia||'–'} · Pulse {s.pulse||'–'} · SpO2 {s.spo2||'–'} · Sugar {s.blood_sugar||'–'}</Text>
              <RiskChip risk={s.risk} />
            </View>
            <Text style={st.nTime}>{fmt(s.created_at)}</Text>
          </Card>
        ))}

      <SectionTitle>➕ Vitals update</SectionTitle>
      <Card style={{ marginBottom: 14 }}>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
          {['bp', 'sugar', 'weight', 'pulse'].map((k) => (
            <Pressable key={k} onPress={() => setVit({ ...vit, kind: k })} style={[st.pill, vit.kind === k && st.pillOn]}>
              <Text style={[st.pillTxt, vit.kind === k && st.pillTxtOn]}>{k}</Text>
            </Pressable>
          ))}
        </View>
        <Field value={vit.value_txt} onChangeText={(x) => setVit({ ...vit, value_txt: x })} placeholder="e.g. 130/85" autoCapitalize="none" />
        <Btn title="Add vital" onPress={addVital} />
        {vitals.data.slice(0, 5).map((v) => (
          <Text key={v.id} style={st.vLine}>• {v.kind}: {v.value_txt || v.value_num} — {fmt(v.recorded_at)}</Text>
        ))}
      </Card>
    </View>
  );
}

const st = StyleSheet.create({
  header: { backgroundColor: '#fff', paddingTop: 44, paddingBottom: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: C.line },
  hrow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flag: { width: 28, height: 20, borderRadius: 3, overflow: 'hidden', borderWidth: 1, borderColor: '#E2E8F0' },
  band: { flex: 1 },
  brand: { fontSize: 17, fontWeight: '900', color: C.ink },
  hsub: { fontSize: 12, color: C.sub, fontWeight: '600', marginTop: 1 },
  logout: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 9, borderWidth: 1.3, borderColor: C.line },
  logoutTxt: { color: C.sub, fontWeight: '700', fontSize: 12.5 },
  catHead: { fontSize: 13, fontWeight: '800', color: C.sub, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 8, marginBottom: -4 },

  notifTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  notifTitle: { fontSize: 15, fontWeight: '800', color: C.ink },
  badge: { color: '#fff', backgroundColor: C.red, fontSize: 11, fontWeight: '800', borderRadius: 8, overflow: 'hidden' },
  nItem: { paddingVertical: 9, borderTopWidth: 1, borderTopColor: C.line, marginTop: 8 },
  nUnread: { },
  nTitle: { fontSize: 13.5, fontWeight: '700', color: C.ink },
  nBody: { fontSize: 12.5, color: C.sub, marginTop: 2 },
  nTime: { fontSize: 11, color: '#9AA9BC', marginTop: 2 },

  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  pName: { fontSize: 15, fontWeight: '800', color: C.ink },
  pMeta: { fontSize: 12.5, color: C.sub, marginTop: 2 },
  err: { color: C.red, fontSize: 12.5, marginBottom: 8, fontWeight: '600' },
  ok: { color: C.green, fontSize: 12.5, marginBottom: 8, fontWeight: '600' },
  hint: { fontSize: 11.5, color: C.sub, marginTop: 8, lineHeight: 16 },

  inner: { marginTop: 12, backgroundColor: '#F6F9FD', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: C.line },
  innerTitle: { fontSize: 14, fontWeight: '800', color: C.ink, marginBottom: 8 },
  vrow: { flexDirection: 'row', gap: 8 },
  miniLabel: { fontSize: 11, fontWeight: '700', color: C.sub, marginBottom: -2 },

  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '31%', minWidth: 96, flexGrow: 1, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, padding: 12, alignItems: 'center' },
  tileNum: { fontSize: 26, fontWeight: '900', marginTop: 2 },
  tileLabel: { fontSize: 11.5, color: C.sub, fontWeight: '600' },

  pill: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.3, borderColor: C.line, backgroundColor: '#fff' },
  pillOn: { borderColor: C.primary, backgroundColor: C.primarySoft },
  pillTxt: { fontSize: 12.5, fontWeight: '700', color: C.sub },
  pillTxtOn: { color: C.primary },
  vLine: { fontSize: 12.5, color: C.sub, marginTop: 6 },
});
