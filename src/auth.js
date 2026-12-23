import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase, BACKEND_READY } from './supabase';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export const ROLES = {
  patient:       { label: 'Patient / User', emoji: '🧑', desc: 'Apni screening reports, vitals, consultation' },
  asha:          { label: 'ASHA Worker',    emoji: '🧕', desc: 'User register karein + PHC le jayein' },
  phc:           { label: 'PHC / AAM Centre', emoji: '🏥', desc: 'User registration + screening' },
  doctor:        { label: 'Doctor',         emoji: '🩺', desc: 'Screenings, consultation, prescription' },
  pharmacy:      { label: 'Pharmacy',       emoji: '💊', desc: 'Prescription orders fulfil karein' },
  lab:           { label: 'Pathology Lab',  emoji: '🧪', desc: 'Lab test orders process karein' },
  bpo:           { label: 'BPO / KPO',      emoji: '📞', desc: 'Red alerts + referrals follow-up' },
  dist_hospital: { label: 'District Hospital', emoji: '🏨', desc: 'HMIS + referrals' },
  gov:           { label: 'Government',     emoji: '🏛️', desc: 'Panchayat→Country dashboards' },
  admin:         { label: 'Admin',          emoji: '🛡️', desc: 'Full access' },
};

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (uid) => {
    if (!uid || !supabase) { setProfile(null); return; }
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).single();
    setProfile(data || null);
  }, []);

  useEffect(() => {
    if (!BACKEND_READY || !supabase) { setLoading(false); return; }
    let sub;
    (async () => {
      const { data } = await supabase.auth.getSession();
      setSession(data.session);
      await loadProfile(data.session?.user?.id);
      setLoading(false);
      sub = supabase.auth.onAuthStateChange((_e, s) => {
        setSession(s);
        loadProfile(s?.user?.id);
      }).data.subscription;
    })();
    return () => sub && sub.unsubscribe();
  }, [loadProfile]);

  const signUpEmail = useCallback(async ({ email, password, full_name, role, phone }) => {
    if (!supabase) return { error: 'Backend not configured' };
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: { data: { full_name, role, phone } },
    });
    if (error) return { error: error.message };
    return { data };
  }, []);

  const signInEmail = useCallback(async ({ email, password }) => {
    if (!supabase) return { error: 'Backend not configured' };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? { error: error.message } : { ok: true };
  }, []);

  const requestPhoneOtp = useCallback(async ({ phone, full_name, role }) => {
    if (!supabase) return { error: 'Backend not configured' };
    const { error } = await supabase.auth.signInWithOtp({
      phone,
      options: { data: { full_name, role: role || 'patient' } },
    });
    return error ? { error: error.message } : { ok: true };
  }, []);

  const verifyPhoneOtp = useCallback(async ({ phone, token }) => {
    if (!supabase) return { error: 'Backend not configured' };
    const { error } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
    return error ? { error: error.message } : { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    setSession(null); setProfile(null);
  }, []);

  const value = {
    session, profile, loading,
    role: profile?.role || null,
    user: session?.user || null,
    backendReady: BACKEND_READY,
    signUpEmail, signInEmail, requestPhoneOtp, verifyPhoneOtp, signOut,
    reloadProfile: () => loadProfile(session?.user?.id),
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
