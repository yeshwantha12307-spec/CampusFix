// ==============================================================================
// CAMPUSFIX AI — SERVER SUPABASE CLIENT (@supabase/ssr + Next.js 16 Cookies)
// ==============================================================================

import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { getSupabaseAnonKey, getSupabaseUrl, hasSupabaseConfig } from './config';

export async function createSupabaseServerClient(): Promise<SupabaseClient | null> {
  if (!hasSupabaseConfig()) return null;

  const cookieStore = await cookies();

  return createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot set response cookies directly; proxy handles refresh.
        }
      },
    },
  });
}

/**
 * Optional privileged server-only client when SUPABASE_SERVICE_ROLE_KEY is configured.
 * Never exposed to the browser.
 */
export function createSupabaseServiceClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceRoleKey) return null;

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
