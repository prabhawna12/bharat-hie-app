// ============================================================
// Bharat HIE — backend config
// Fill these two values from your Supabase project:
//   Supabase dashboard → Project Settings → API
//   • Project URL      → SUPABASE_URL
//   • anon public key  → SUPABASE_ANON_KEY   (safe for client apps)
// Leave them blank to run the app in "preview / demo" mode.
// ============================================================

export const SUPABASE_URL = 'https://hphkkxfjsyujffkibkiu.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_R4xhMIugFvREAs01UFTFRg_AmQa8euQ';

export const BACKEND_READY =
  SUPABASE_URL.startsWith('http') && SUPABASE_ANON_KEY.length > 20;
