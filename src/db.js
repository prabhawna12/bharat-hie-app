import { supabase } from './supabase';

const ok = (p) => p.then(({ data, error }) => ({ data: data || null, error: error?.message || null }));

// ---------- Notifications ----------
export const listNotifications = () =>
  ok(supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50));
export const markNotifRead = (id) =>
  ok(supabase.from('notifications').update({ read: true }).eq('id', id));

// ---------- Centres ----------
export const listCentres = () =>
  ok(supabase.from('centres').select('*').order('name'));
export const createCentre = (row) =>
  ok(supabase.from('centres').insert(row).select().single());

// ---------- Patients ----------
export const listPatients = () =>
  ok(supabase.from('patients').select('*').order('created_at', { ascending: false }).limit(200));
export const getPatient = (id) =>
  ok(supabase.from('patients').select('*').eq('id', id).single());
export const myPatient = () =>
  ok(supabase.from('patients').select('*').order('created_at', { ascending: false }).limit(1).maybeSingle());
export const createPatient = (row) =>
  ok(supabase.from('patients').insert(row).select().single());

// ---------- Screenings ----------
export const listScreenings = (patientId) => {
  let q = supabase.from('screenings').select('*, patients(full_name, phone)').order('created_at', { ascending: false }).limit(100);
  if (patientId) q = q.eq('patient_id', patientId);
  return ok(q);
};
export const createScreening = (row) =>
  ok(supabase.from('screenings').insert(row).select().single());

// ---------- Documents & vitals ----------
export const listDocuments = (patientId) =>
  ok(supabase.from('documents').select('*').eq('patient_id', patientId).order('created_at', { ascending: false }));
export const addDocument = (row) =>
  ok(supabase.from('documents').insert(row).select().single());
export const listVitals = (patientId) =>
  ok(supabase.from('vitals').select('*').eq('patient_id', patientId).order('recorded_at', { ascending: false }).limit(50));
export const addVital = (row) =>
  ok(supabase.from('vitals').insert(row).select().single());

// ---------- Consultations ----------
export const listConsultations = () =>
  ok(supabase.from('consultations').select('*, patients(full_name, phone)').order('created_at', { ascending: false }).limit(100));
export const createConsultation = (row) =>
  ok(supabase.from('consultations').insert(row).select().single());
export const updateConsultation = (id, patch) =>
  ok(supabase.from('consultations').update(patch).eq('id', id));

// ---------- Prescriptions ----------
export const listPrescriptions = () =>
  ok(supabase.from('prescriptions').select('*, patients(full_name, phone)').order('created_at', { ascending: false }).limit(100));
export const createPrescription = (row) =>
  ok(supabase.from('prescriptions').insert(row).select().single());

// ---------- Orders ----------
export const listPharmacyOrders = () =>
  ok(supabase.from('pharmacy_orders').select('*, patients(full_name, phone), prescriptions(medicines)').order('created_at', { ascending: false }).limit(100));
export const updatePharmacyOrder = (id, patch) =>
  ok(supabase.from('pharmacy_orders').update(patch).eq('id', id));
export const listLabOrders = () =>
  ok(supabase.from('lab_orders').select('*, patients(full_name, phone)').order('created_at', { ascending: false }).limit(100));
export const updateLabOrder = (id, patch) =>
  ok(supabase.from('lab_orders').update(patch).eq('id', id));

// ---------- Referrals ----------
export const listReferrals = () =>
  ok(supabase.from('referrals').select('*, patients(full_name, phone, village, district)').order('created_at', { ascending: false }).limit(100));
export const updateReferral = (id, patch) =>
  ok(supabase.from('referrals').update(patch).eq('id', id));

// ---------- Stats (dashboards) ----------
export async function getStats() {
  const count = (t, mod) => {
    let q = supabase.from(t).select('*', { count: 'exact', head: true });
    if (mod) q = mod(q);
    return q.then(({ count }) => count || 0);
  };
  const [patients, screenings, red, referrals, consults] = await Promise.all([
    count('patients'),
    count('screenings'),
    count('screenings', (q) => q.eq('risk', 'red')),
    count('referrals'),
    count('consultations'),
  ]);
  return { patients, screenings, red, referrals, consults };
}
