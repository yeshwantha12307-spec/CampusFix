// ==============================================================================
// CAMPUSFIX AI — GOOGLE WORKSPACE SSO CALLBACK HANDLER
// Exchanging OAuth code -> Strict @mamcet.com verification -> Profile auto-sync ->
// Role-based portal redirect (/admin vs /dashboard)
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getSupabaseAnonKey, getSupabaseUrl, hasSupabaseConfig } from '@/lib/supabase/config';
import { ensureSupabaseUserProfile } from '@/lib/supabase/service';
import { getRoleDashboardPath, validateMamcetDomain } from '@/lib/auth';
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from '@/lib/session';

function getSafeRedirectPath(rawNext: string | null, role: 'STUDENT' | 'FACULTY' | 'ADMIN'): string {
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
  const code = requestUrl.searchParams.get('code');
  const oauthError = requestUrl.searchParams.get('error');
  const nextParam = requestUrl.searchParams.get('next') || requestUrl.searchParams.get('redirect');

  if (oauthError) {
    const failUrl = new URL('/login', requestUrl.origin);
    failUrl.searchParams.set('error', 'oauth_failed');
    return NextResponse.redirect(failUrl);
  }

  if (!code || !hasSupabaseConfig()) {
    const failUrl = new URL('/login', requestUrl.origin);
    failUrl.searchParams.set('error', 'oauth_failed');
    return NextResponse.redirect(failUrl);
  }

  const cookieStore = await cookies();
  const pendingCookies: Array<{
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }> = [];

  const supabase = createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          pendingCookies.push({ name, value, options });
          try {
            cookieStore.set(name, value, options);
          } catch {
            // Forwarded explicitly onto NextResponse below
          }
        });
      },
    },
  });

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data?.user) {
    const failUrl = new URL('/login', requestUrl.origin);
    failUrl.searchParams.set('error', 'oauth_failed');
    return NextResponse.redirect(failUrl);
  }

  const email = (data.user.email || '').trim().toLowerCase();
  const domainCheck = validateMamcetDomain(email);

  // Strictly block non-@mamcet.com Google accounts
  if (!domainCheck.isValid) {
    await supabase.auth.signOut();

    const invalidDomainUrl = new URL('/login', requestUrl.origin);
    invalidDomainUrl.searchParams.set('error', 'invalid_domain');
    const redirectResponse = NextResponse.redirect(invalidDomainUrl);

    // Ensure session & Supabase auth cookies are completely cleared
    redirectResponse.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: '',
      maxAge: 0,
      path: '/',
    });
    for (const c of cookieStore.getAll()) {
      if (c.name.startsWith('sb-')) {
        redirectResponse.cookies.set({
          name: c.name,
          value: '',
          maxAge: 0,
          path: '/',
        });
      }
    }

    return redirectResponse;
  }

  // Provision or synchronize profile in public.users + infer role cleanly
  const syncedProfile = await ensureSupabaseUserProfile(supabase, data.user);
  const destination = getSafeRedirectPath(nextParam, syncedProfile.role);
  const redirectResponse = NextResponse.redirect(new URL(destination, requestUrl.origin));

  // Forward Supabase SSR cookies onto the redirect response
  for (const cookie of pendingCookies) {
    redirectResponse.cookies.set(cookie.name, cookie.value, cookie.options);
  }

  // Mint aligned CampusFix server session cookie for fast Edge/proxy validation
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
}
