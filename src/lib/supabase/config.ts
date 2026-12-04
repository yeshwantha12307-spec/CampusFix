// ==============================================================================
// CAMPUSFIX AI — SUPABASE ENVIRONMENT CONFIGURATION
// Supports NEXT_PUBLIC_SUPABASE_* and legacy VITE_SUPABASE_* env names cleanly
// ==============================================================================

export function getSupabaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  ).trim();
}

export function getSupabaseAnonKey(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
}

export function hasSupabaseConfig(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseAnonKey());
}
