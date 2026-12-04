// ==============================================================================
// CAMPUSFIX AI — GOOGLE WORKSPACE SSO CALLBACK HANDLER
// Exchanging OAuth code -> Strict @mamcet.com verification -> RLS-safe Profile Sync
// -> Diagnostic error propagation -> Role-based portal redirect (/admin vs /dashboard)
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getSupabaseAnonKey, getSupabaseUrl, hasSupabaseConfig } from '@/lib/supabase/config';
import { ensureSupabaseUserProfile } from '@/lib/supabase/service';
import {
  ADMIN_EMAILS,
  getRoleDashboardPath,
  inferRoleFromMamcetEmail,
  validateMamcetDomain,
} from '@/lib/auth';
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from '@/lib/session';
import { serverDb } from '@/lib/server-db';
import { User } from '@/types';

function getRequestOrigin(req: NextRequest, requestUrl: URL): string {
  const forwardedHost = req.headers.get('x-forwarded-host');
  const forwardedProto = req.headers.get('x-forwarded-proto') || 'https';
  if (forwardedHost && process.env.NODE_ENV !== 'development') {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return requestUrl.origin;
}

function sanitizeErrorDescription(raw: unknown): string {
  const text =
    typeof raw === 'string'
      ? raw
      : raw instanceof Error
      ? raw.message
      : String(raw || 'Unknown authentication error');
  return text.replace(/\s+/g, ' ').trim().slice(0, 320);
}

function redirectAuthFailure(
  origin: string,
  errorCode: string,
  description: unknown
): NextResponse {
  const cleanDescription = sanitizeErrorDescription(description);
  console.error('[auth/callback] Redirecting to login with failure:', {
    errorCode,
    errorDescription: cleanDescription,
  });

  const failUrl = new URL('/login', origin);
  failUrl.searchParams.set('error', errorCode);
  if (cleanDescription) {
    failUrl.searchParams.set('error_description', cleanDescription);
  }
  return NextResponse.redirect(failUrl);
}

function getSafeRedirectPath(
  rawNext: string | null,
  role: 'STUDENT' | 'FACULTY' | 'ADMIN'
): string {
  const defaultDest = getRoleDashboardPath(role);
  if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//')) {
    return defaultDest;
  }

  // Enforce 2-Portal boundary on post-login redirect targets
  if (role === 'ADMIN') {
    if (rawNext.startsWith('/dashboard')) return '/admin';
    return rawNext;
  }

  if (rawNext.startsWith('/admin')) return '/dashboard';
  return rawNext;
}

export async function GET(req: NextRequest) {
  const requestUrl = new URL(req.url);
  const origin = getRequestOrigin(req, requestUrl);
  const code = requestUrl.searchParams.get('code');
  const oauthError = requestUrl.searchParams.get('error');
  const oauthErrorCode = requestUrl.searchParams.get('error_code');
  const oauthErrorDescription = requestUrl.searchParams.get('error_description');
  const nextParam =
    requestUrl.searchParams.get('next') || requestUrl.searchParams.get('redirect');

  if (oauthError) {
    const detailed = [oauthError, oauthErrorCode, oauthErrorDescription]
      .filter(Boolean)
      .join(' — ');
    return redirectAuthFailure(origin, 'auth_failed', detailed || oauthError);
  }

  if (!hasSupabaseConfig()) {
    return redirectAuthFailure(
      origin,
      'auth_failed',
      'Supabase server configuration (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY) is missing.'
    );
  }

  if (!code) {
    return redirectAuthFailure(
      origin,
      'auth_failed',
      'Missing OAuth authorization code in callback URL. Confirm Google OAuth PKCE flow and Supabase Redirect URL are configured.'
    );
  }

  const cookieStore = await cookies();
  const cookieJar = new Map<string, string>();
  for (const c of req.cookies.getAll()) {
    cookieJar.set(c.name, c.value);
  }
  for (const c of cookieStore.getAll()) {
    if (!cookieJar.has(c.name)) {
      cookieJar.set(c.name, c.value);
    }
  }

  const pendingResponseCookies = new Map<
    string,
    { name: string; value: string; options?: Record<string, unknown> }
  >();

  const supabase = createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    cookies: {
      getAll() {
        return Array.from(cookieJar.entries()).map(([name, value]) => ({
          name,
          value,
        }));
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          if (value === '') {
            cookieJar.delete(name);
          } else {
            cookieJar.set(name, value);
          }
          pendingResponseCookies.set(name, { name, value, options });
          try {
            cookieStore.set(name, value, options);
          } catch {
            // Forwarded explicitly onto NextResponse below
          }
        });
      },
    },
  });

  // 1. Exchange PKCE OAuth authorization code for verified Supabase session
  let authUser = null;
  try {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data?.user) {
      const hasVerifierCookie = Array.from(cookieJar.keys()).some((k) =>
        k.includes('code-verifier')
      );
      const detail = error?.message
        ? `${error.message}${hasVerifierCookie ? '' : ' (PKCE code-verifier cookie missing)'}`
        : 'exchangeCodeForSession completed without a user session.';
      return redirectAuthFailure(origin, 'auth_failed', detail);
    }
    authUser = data.user;
  } catch (exchangeErr) {
    return redirectAuthFailure(
      origin,
      'auth_failed',
      exchangeErr instanceof Error
        ? `exchangeCodeForSession threw: ${exchangeErr.message}`
        : 'exchangeCodeForSession threw an unexpected exception.'
    );
  }

  // 2. Strictly allow only verified @mamcet.com Workspace accounts
  const email = (authUser.email || '').trim().toLowerCase();
  const domainCheck = validateMamcetDomain(email);

  if (!domainCheck.isValid) {
    try {
      await supabase.auth.signOut();
    } catch {
      // Continue clearing cookies cleanly
    }

    const invalidDomainUrl = new URL('/login', origin);
    invalidDomainUrl.searchParams.set('error', 'invalid_domain');
    invalidDomainUrl.searchParams.set(
      'error_description',
      domainCheck.error || `Account ${email || '(unknown)'} is not an @mamcet.com address.`
    );
    const redirectResponse = NextResponse.redirect(invalidDomainUrl);

    redirectResponse.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: '',
      maxAge: 0,
      path: '/',
    });
    for (const c of cookieJar.keys()) {
      if (c.startsWith('sb-')) {
        redirectResponse.cookies.set({
          name: c,
          value: '',
          maxAge: 0,
          path: '/',
        });
      }
    }

    return redirectResponse;
  }

  // 3. Provision/sync profile cleanly (never crashes when public.users blocks direct INSERT under RLS)
  let syncedProfile: User;
  try {
    syncedProfile = await ensureSupabaseUserProfile(supabase, authUser, undefined, {
      syncAuthMetadata: true,
    });
  } catch (profileErr) {
    console.warn(
      '[auth/callback] Profile sync fell back to verified auth session:',
      profileErr instanceof Error ? profileErr.message : profileErr
    );
    const meta = (authUser.user_metadata || {}) as Record<string, unknown>;
    const fullName =
      (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
      (typeof meta.name === 'string' && meta.name.trim()) ||
      email.split('@')[0] ||
      'MAMCET User';
    const isSingleAdmin = (ADMIN_EMAILS as readonly string[]).includes(email);
    syncedProfile = serverDb.upsertUser({
      id: authUser.id,
      email,
      fullName,
      role: isSingleAdmin ? 'ADMIN' : inferRoleFromMamcetEmail(email),
      departmentId: 'dept-it',
      departmentName: 'Department of Information Technology',
      isEmailVerified: true,
      createdAt: authUser.created_at || new Date().toISOString(),
    });
  }

  try {
    const destination = getSafeRedirectPath(nextParam, syncedProfile.role);
    const redirectResponse = NextResponse.redirect(new URL(destination, origin));

    // Forward latest Supabase SSR cookies onto the redirect response
    for (const cookie of pendingResponseCookies.values()) {
      redirectResponse.cookies.set(cookie.name, cookie.value, cookie.options);
    }

    // Mint aligned CampusFix server session cookie for Edge/proxy validation
    const sessionToken = await createSessionToken(syncedProfile);
    const cookieOpts = getSessionCookieOptions();
    redirectResponse.cookies.set({
      name: cookieOpts.name,
      value: sessionToken,
      maxAge: cookieOpts.maxAge,
      httpOnly: cookieOpts.httpOnly,
      secure: cookieOpts.secure,
      sameSite: cookieOpts.sameSite,
      path: cookieOpts.path,
    });

    return redirectResponse;
  } catch (finalizeErr) {
    return redirectAuthFailure(
      origin,
      'auth_failed',
      finalizeErr instanceof Error
        ? `Session finalization error: ${finalizeErr.message}`
        : 'Unexpected error creating session response.'
    );
  }
}
