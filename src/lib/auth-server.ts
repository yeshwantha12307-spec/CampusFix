// ==============================================================================
// CAMPUSFIX AI — UNIFIED SERVER AUTHENTICATION RESOLVER
// Supports Supabase SSR Auth sessions (Google OAuth / Email) + HMAC fallback cookie
// Automatically syncs @mamcet.com user profile before mutations
// ==============================================================================

import type { SupabaseClient, User as SupabaseAuthUser } from '@supabase/supabase-js';
import { User } from '@/types';
import { getSessionFromRequest } from './session';
import { normalizeRole, validateMamcetDomain } from './auth';
import { serverDb } from './server-db';
import { createSupabaseServerClient } from './supabase/server';
import { hasSupabaseConfig } from './supabase/config';
import { ensureSupabaseUserProfile } from './supabase/service';

export interface ServerAuthContext {
  user: User | null;
  authUser: SupabaseAuthUser | null;
  supabase: SupabaseClient | null;
  isSupabaseSession: boolean;
  domainError?: string;
}

export async function resolveServerAuthContext(
  req?: Request
): Promise<ServerAuthContext> {
  const supabase = await createSupabaseServerClient();

  if (supabase && hasSupabaseConfig()) {
    try {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (authUser) {
        const domainCheck = validateMamcetDomain(authUser.email || '');
        if (!domainCheck.isValid) {
          return {
            user: null,
            authUser: null,
            supabase,
            isSupabaseSession: false,
            domainError:
              domainCheck.error ||
              'Access restricted strictly to official @mamcet.com accounts.',
          };
        }

        const syncedUser = await ensureSupabaseUserProfile(supabase, authUser);
        return {
          user: syncedUser,
          authUser,
          supabase,
          isSupabaseSession: true,
        };
      }
    } catch {
      // Fall through to signed session cookie check if Supabase session check fails
    }
  }

  if (req) {
    const session = await getSessionFromRequest(req);
    if (session) {
      const domainCheck = validateMamcetDomain(session.email);
      if (!domainCheck.isValid) {
        return {
          user: null,
          authUser: null,
          supabase,
          isSupabaseSession: false,
          domainError: domainCheck.error,
        };
      }

      const role = normalizeRole(session.role);
      const userFromDb = serverDb.findUserByEmail(session.email);
      const resolvedUser: User = userFromDb
        ? { ...userFromDb, role: normalizeRole(userFromDb.role) }
        : serverDb.upsertUser({
            id: session.userId,
            email: session.email,
            fullName: session.fullName,
            role,
            departmentId: session.departmentId || 'dept-it',
            departmentName:
              session.departmentName || 'Department of Information Technology',
            isEmailVerified: session.isEmailVerified,
            createdAt: new Date(session.iat * 1000).toISOString(),
          });

      return {
        user: resolvedUser,
        authUser: null,
        supabase,
        isSupabaseSession: false,
      };
    }
  }

  return {
    user: null,
    authUser: null,
    supabase,
    isSupabaseSession: false,
  };
}
