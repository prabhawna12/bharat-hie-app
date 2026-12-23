import React, { useEffect } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/auth';
import { setupDailyNotifications } from './src/notifications';
import Auth from './src/screens/Auth';
import Home from './src/screens/Home';
import { C } from './src/theme';

function Splash({ text }) {
  return (
    <View style={styles.splash}>
      <Text style={styles.flag}>🇮🇳</Text>
      <Text style={styles.brand}>Bharat HIE Portal</Text>
      <ActivityIndicator color={C.primary} style={{ marginTop: 14 }} />
      {text ? <Text style={styles.stext}>{text}</Text> : null}
    </View>
  );
}

function Root() {
  const { loading, session, profile, backendReady } = useAuth();

  // 5 health & lifestyle tips a day (native only; no-op on web)
  useEffect(() => { setupDailyNotifications().catch(() => {}); }, []);

  if (!backendReady) {
    return <Splash text="Backend config missing — src/config.js me Supabase URL + key daalein." />;
  }
  if (loading) return <Splash />;
  if (!session) return <Auth />;
  if (!profile) return <Splash text="Profile load ho raha hai..." />;
  return <Home />;
}

export default function App() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Root />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 },
  flag: { fontSize: 44 },
  brand: { fontSize: 20, fontWeight: '900', color: C.ink, marginTop: 10 },
  stext: { fontSize: 13, color: C.sub, marginTop: 10, textAlign: 'center', ...(Platform.OS === 'web' ? {} : {}) },
});
