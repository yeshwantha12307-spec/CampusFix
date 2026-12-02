import { getSupabaseClient, getSupabaseConfigStatus, SupabaseConfigValidation } from './supabase';

export type SupabaseHealthState =
  | 'connected'
  | 'schema_missing'
  | 'not_configured'
  | 'invalid_config'
  | 'unreachable'
  | 'error';

export interface SupabaseHealthReport {
  status: SupabaseHealthState;
  isConnected: boolean;
  authReachable: boolean;
  schemaReady: boolean;
  latencyMs: number | null;
  checkedAt: string;
  message: string;
  config: SupabaseConfigValidation;
}

const SCHEMA_MISSING_CODES = new Set(['42P01', 'PGRST205', '42703']);

function isSchemaMissingError(
  code: string | undefined,
  status: number,
  message: string
): boolean {
  if (code && SCHEMA_MISSING_CODES.has(code)) return true;
  if (status === 404) return true;
  const lower = message.toLowerCase();
  return (
    lower.includes('could not find the table') ||
    lower.includes('does not exist') ||
    lower.includes('schema cache')
  );
}

/**
 * Performs a safe, non-destructive read-only health check against Supabase Auth and PostgreSQL.
 * Uses a real SELECT query (without `head: true`) on `public.colleges` so missing tables/columns
 * are accurately detected instead of masked by PostgREST HTTP 204 responses.
 * Does not mutate any rows, schemas, or localStorage state.
 */
export async function checkSupabaseHealth(): Promise<SupabaseHealthReport> {
  const checkedAt = new Date().toISOString();
  const config = getSupabaseConfigStatus();

  if (config.isSecurityViolation || (config.hasUrl && !config.isValidUrl)) {
    return {
      status: 'invalid_config',
      isConnected: false,
      authReachable: false,
      schemaReady: false,
      latencyMs: null,
      checkedAt,
      message: config.issues[0] || 'Invalid Supabase environment configuration.',
      config,
    };
  }

  if (!config.isConfigured) {
    return {
      status: 'not_configured',
      isConnected: false,
      authReachable: false,
      schemaReady: false,
      latencyMs: null,
      checkedAt,
      message: 'Supabase environment variables are not configured (.env.local missing or empty).',
      config,
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      status: 'not_configured',
      isConnected: false,
      authReachable: false,
      schemaReady: false,
      latencyMs: null,
      checkedAt,
      message: 'Supabase client could not be initialized.',
      config,
    };
  }

  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const baseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

  try {
    // 1. Safe read-only Auth endpoint reachability check
    let authReachable = false;
    if (baseUrl && anonKey) {
      const authRes = await fetch(`${baseUrl}/auth/v1/settings`, {
        method: 'GET',
        headers: { apikey: anonKey },
      });
      if (!authRes.ok) {
        const elapsed = Math.round(
          (typeof performance !== 'undefined' ? performance.now() : Date.now()) - start
        );
        return {
          status: 'error',
          isConnected: false,
          authReachable: false,
          schemaReady: false,
          latencyMs: elapsed,
          checkedAt,
          message: `Supabase Auth endpoint returned HTTP ${authRes.status}. Verify VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.`,
          config,
        };
      }
      authReachable = true;
    } else {
      const { error: authError } = await client.auth.getSession();
      if (authError) {
        const elapsed = Math.round(
          (typeof performance !== 'undefined' ? performance.now() : Date.now()) - start
        );
        return {
          status: 'error',
          isConnected: false,
          authReachable: false,
          schemaReady: false,
          latencyMs: elapsed,
          checkedAt,
          message: `Supabase Auth check failed: ${authError.message}`,
          config,
        };
      }
      authReachable = true;
    }

    // 2. Real read-only SELECT query on `public.colleges` (detects PGRST205 / 42P01 / 42703)
    const { error: dbError, status: dbStatus } = await client
      .from('colleges')
      .select('id')
      .limit(1);

    const elapsed = Math.round(
      (typeof performance !== 'undefined' ? performance.now() : Date.now()) - start
    );

    if (!dbError) {
      return {
        status: 'connected',
        isConnected: true,
        authReachable,
        schemaReady: true,
        latencyMs: elapsed,
        checkedAt,
        message: 'Connected to Supabase Auth and PostgreSQL schema (public.colleges reachable).',
        config,
      };
    }

    // Project & Auth reachable, but expected table/column is missing
    if (isSchemaMissingError(dbError.code, dbStatus, dbError.message)) {
      return {
        status: 'schema_missing',
        isConnected: false,
        authReachable,
        schemaReady: false,
        latencyMs: elapsed,
        checkedAt,
        message: `Supabase Auth is reachable, but schema validation failed (${dbError.code || dbStatus}): ${dbError.message}`,
        config,
      };
    }

    // PostgreSQL RLS permission error (42501) proves table exists and RLS is enforced
    if (dbError.code === '42501') {
      return {
        status: 'connected',
        isConnected: true,
        authReachable,
        schemaReady: true,
        latencyMs: elapsed,
        checkedAt,
        message: 'Connected to Supabase PostgreSQL (RLS active on public.colleges; sign in required).',
        config,
      };
    }

    return {
      status: 'error',
      isConnected: false,
      authReachable,
      schemaReady: false,
      latencyMs: elapsed,
      checkedAt,
      message: `Database check returned an error (${dbError.code || dbStatus}): ${dbError.message}`,
      config,
    };
  } catch (err: unknown) {
    const elapsed = Math.round(
      (typeof performance !== 'undefined' ? performance.now() : Date.now()) - start
    );
    const errMsg = err instanceof Error ? err.message : 'Network error reaching Supabase.';
    return {
      status: 'unreachable',
      isConnected: false,
      authReachable: false,
      schemaReady: false,
      latencyMs: elapsed,
      checkedAt,
      message: `Unable to reach Supabase: ${errMsg}`,
      config,
    };
  }
}
