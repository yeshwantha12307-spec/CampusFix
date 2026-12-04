// ==============================================================================
// CAMPUSFIX AI — UNIFIED SERVER AUTHENTICATION RESOLVER
// Supports Supabase SSR Auth sessions (Google OAuth / Email) + HMAC fallback cookie
// Automatically syncs @mamcet.com user profile before mutations
// ==============================================================================

import type { SupabaseClient, User as SupabaseAuthUser } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { User } from '@/types';
import { getSessionFromRequest, SESSION_COOKIE_NAME, verifySessionToken } from './session';
import {
  ADMIN_EMAILS,
  inferRoleFromMamcetEmail,
  isConfiguredAdminEmail,
  validateMamcetDomain,
} from './auth';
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

function buildFallbackUserFromAuth(authUser: SupabaseAuthUser): User {
  const cleanEmail = (authUser.email || '').trim().toLowerCase();
  const meta = (authUser.user_metadata || {}) as Record<string, unknown>;
  const fullName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    cleanEmail.split('@')[0] ||
    'MAMCET User';
  const avatarUrl =
    (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
    (typeof meta.picture === 'string' && meta.picture) ||
    undefined;

  const resolvedRole = isConfiguredAdminEmail(cleanEmail)
    ? 'ADMIN'
    : inferRoleFromMamcetEmail(
        cleanEmail,
        typeof meta.campusfix_role === 'string' ? meta.campusfix_role : null
      );

  const fallbackUser: User = {
    id: authUser.id,
    email: cleanEmail,
    fullName,
    role:
      resolvedRole === 'ADMIN' && !ADMIN_EMAILS.includes(cleanEmail as (typeof ADMIN_EMAILS)[number])
        ? inferRoleFromMamcetEmail(cleanEmail)
        : resolvedRole,
    departmentId:
      (typeof meta.department_id === 'string' && meta.department_id) || 'dept-it',
    departmentName: 'Department of Information Technology',
    isEmailVerified: true,
    avatarUrl,
    createdAt: authUser.created_at || new Date().toISOString(),
  };

  return serverDb.upsertUser(fallbackUser);
}

export async function resolveServerAuthContext(
  req?: Request
): Promise<ServerAuthContext> {
  const supabase = await createSupabaseServerClient();

  if (supabase && hasSupabaseConfig()) {
    try {
      const {
        data: { user: authUser },
        error: authError,
      } = await supabase.auth.getUser();

      if (
        authError &&
        !authError.message?.toLowerCase().includes('session missing')
      ) {
        console.warn('[auth-server] supabase.auth.getUser warning:', authError.message);
      }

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

        let syncedUser: User;
        try {
          syncedUser = await ensureSupabaseUserProfile(supabase, authUser);
        } catch (profileErr) {
          console.warn(
            '[auth-server] ensureSupabaseUserProfile fallback:',
            profileErr instanceof Error ? profileErr.message : profileErr
          );
          syncedUser = buildFallbackUserFromAuth(authUser);
        }

        return {
          user: syncedUser,
          authUser,
          supabase,
          isSupabaseSession: true,
        };
      }
    } catch (err) {
      console.warn(
        '[auth-server] Supabase session check fallback:',
        err instanceof Error ? err.message : err
      );
    }
  }

  let session = req ? await getSessionFromRequest(req) : null;
  if (!session && !req) {
    try {
      const cookieStore = await cookies();
      const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
      session = await verifySessionToken(token);
    } catch {
      session = null;
    }
  }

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

    const role = inferRoleFromMamcetEmail(session.email, session.role);
    const userFromDb = serverDb.findUserByEmail(session.email);
    const resolvedUser: User = userFromDb
      ? {
          ...userFromDb,
          role: inferRoleFromMamcetEmail(session.email, userFromDb.role),
        }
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

  return {
    user: null,
    authUser: null,
    supabase,
    isSupabaseSession: false,
  };
}
