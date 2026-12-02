import { createClient, SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseConfigValidation {
  isConfigured: boolean;
  hasUrl: boolean;
  hasAnonKey: boolean;
  isValidUrl: boolean;
  isSecurityViolation: boolean;
  issues: string[];
}

const PLACEHOLDER_PATTERNS = [
  'your-project-ref',
  'your-supabase-anon',
  'placeholder',
  'example.supabase.co',
];

function isPlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  return PLACEHOLDER_PATTERNS.some((pattern) => lower.includes(pattern));
}

function isValidSupabaseUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    const isHttps = parsed.protocol === 'https:';
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    return isHttps || isLocalHttp;
  } catch {
    return false;
  }
}

/**
 * Inspects a JWT payload (if the key is JWT-shaped) purely to ensure a
 * privileged `service_role` key was not accidentally placed in VITE_SUPABASE_ANON_KEY.
 */
function detectServiceRoleJwt(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    if (typeof atob !== 'function') return false;
    const decoded = atob(padded);
    const payload = JSON.parse(decoded) as { role?: string };
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}

const rawUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

/**
 * Validates frontend Supabase environment variables without logging or exposing secrets.
 */
export function getSupabaseConfigStatus(): SupabaseConfigValidation {
  const issues: string[] = [];

  const hasUrl = rawUrl.length > 0 && !isPlaceholder(rawUrl);
  const hasAnonKey = rawAnonKey.length > 0 && !isPlaceholder(rawAnonKey);
  const isValidUrl = hasUrl && isValidSupabaseUrl(rawUrl);
  const isSecurityViolation = hasAnonKey && detectServiceRoleJwt(rawAnonKey);

  if (!hasUrl) {
    issues.push('VITE_SUPABASE_URL is not configured.');
  } else if (!isValidUrl) {
    issues.push('VITE_SUPABASE_URL must be a valid https:// (or localhost) URL.');
  }

  if (!hasAnonKey) {
    issues.push('VITE_SUPABASE_ANON_KEY is not configured.');
  }

  if (isSecurityViolation) {
    issues.push(
      'Security violation: a service_role key was detected in VITE_SUPABASE_ANON_KEY. Only the public anon key may be used in frontend code.'
    );
  }

  const isConfigured = hasUrl && isValidUrl && hasAnonKey && !isSecurityViolation;

  return {
    isConfigured,
    hasUrl,
    hasAnonKey,
    isValidUrl,
    isSecurityViolation,
    issues,
  };
}

let cachedClient: SupabaseClient | null = null;

/**
 * Returns the singleton Supabase client when properly configured, or null otherwise.
 * Existing localStorage workflows remain unaffected when Supabase is not yet configured.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient) return cachedClient;

  const status = getSupabaseConfigStatus();
  if (!status.isConfigured) {
    return null;
  }

  cachedClient = createClient(rawUrl, rawAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
    global: {
      headers: {
        'x-application-name': 'campusfix-ai',
      },
    },
  });

  return cachedClient;
}

export const supabase: SupabaseClient | null = getSupabaseClient();
