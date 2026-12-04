// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE 2-PORTAL ROUTE GUARD PROXY (Next.js 16)
// Enforces:
// 1. Authenticated verified @mamcet.com session for /dashboard, /report, /admin
// 2. Clean 2-Portal RBAC:
//    - ADMIN visiting /dashboard (or legacy /dashboard/admin, /dashboard/staff) -> /admin
//    - STUDENT / FACULTY visiting /admin (or legacy /dashboard/admin, /dashboard/staff) -> /dashboard
//    - /api/admin/* -> ADMIN only
// ==============================================================================

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/session';
import { inferRoleFromMamcetEmail, normalizeRole, validateMamcetDomain } from '@/lib/auth';
import { getSupabaseAnonKey, getSupabaseUrl, hasSupabaseConfig } from '@/lib/supabase/config';
import { UserRole } from '@/types';

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isAdminPortal = pathname.startsWith('/admin');
  const isAdminApi = pathname.startsWith('/api/admin');
  const isLegacyAdminOrStaff =
    pathname.startsWith('/dashboard/admin') || pathname.startsWith('/dashboard/staff');
  const isReporterPortal =
    (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) &&
    !isLegacyAdminOrStaff;
  const isReportRoute = pathname.startsWith('/report');

  const isProtectedRoute =
    isAdminPortal ||
    isAdminApi ||
    isLegacyAdminOrStaff ||
    isReporterPortal ||
    isReportRoute;

  if (!isProtectedRoute) {
    return NextResponse.next();
  }

  let response = NextResponse.next({
    request: {
      headers: req.headers,
    },
  });

  let activeUserId: string | null = null;
  let activeEmail: string | null = null;
  let activeRole: UserRole = 'STUDENT';
  let activeVerified = false;

  // 1. Check Supabase SSR auth cookies first if configured
  const hasSbCookie = req.cookies.getAll().some((c) => c.name.startsWith('sb-'));
  if (hasSupabaseConfig() && hasSbCookie) {
    try {
      const supabase = createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
        cookies: {
          getAll() {
            return req.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              req.cookies.set(name, value);
              response.cookies.set(name, value, options);
            });
          },
        },
      });

      const {
        data: { user: sbUser },
      } = await supabase.auth.getUser();

      if (sbUser && sbUser.email) {
        activeUserId = sbUser.id;
        activeEmail = sbUser.email.toLowerCase().trim();
        activeVerified = true;

        // Read aligned session cookie if same user, else resolve from public.users / email
        const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
        const parsedCookie = await verifySessionToken(token);
        if (parsedCookie && parsedCookie.email.toLowerCase() === activeEmail) {
          activeRole = normalizeRole(parsedCookie.role);
        } else {
          const { data: userRow } = await supabase
            .from('users')
            .select('role')
            .eq('id', sbUser.id)
            .maybeSingle();
          activeRole = inferRoleFromMamcetEmail(
            activeEmail,
            typeof userRow?.role === 'string' ? userRow.role : null
          );
        }
      }
    } catch {
      // Fallback cleanly to signed session cookie below
    }
  }

  // 2. Fallback to cryptographic session cookie
  if (!activeUserId) {
    const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = await verifySessionToken(token);
    if (session) {
      activeUserId = session.userId;
      activeEmail = session.email.toLowerCase().trim();
      activeRole = normalizeRole(session.role);
      activeVerified = session.isEmailVerified;
    }
  }

  // 3. Reject unauthenticated traffic
  if (!activeUserId || !activeEmail) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Authentication session required.' },
        { status: 401 }
      );
    }
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 4. Enforce @mamcet.com domain
  if (!validateMamcetDomain(activeEmail).isValid) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden. Access restricted to verified @mamcet.com accounts.',
        },
        { status: 403 }
      );
    }
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('error', 'invalid_domain');
    return NextResponse.redirect(loginUrl);
  }

  if (!activeVerified) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { success: false, error: 'Forbidden. Email verification required.' },
        { status: 403 }
      );
    }
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('error', 'unverified_email');
    return NextResponse.redirect(loginUrl);
  }

  // 5. Enforce strict 2-Portal Boundaries
  if (isLegacyAdminOrStaff) {
    return NextResponse.redirect(
      new URL(activeRole === 'ADMIN' ? '/admin' : '/dashboard', req.url)
    );
  }

  if (isAdminPortal || isAdminApi) {
    if (activeRole !== 'ADMIN') {
      if (isAdminApi) {
        return NextResponse.json(
          { success: false, error: 'Access denied. Administrative role required.' },
          { status: 403 }
        );
      }
      return NextResponse.redirect(new URL('/dashboard', req.url));
    }
  }

  if (isReporterPortal && activeRole === 'ADMIN') {
    return NextResponse.redirect(new URL('/admin', req.url));
  }

  response.headers.set('x-user-id', activeUserId);
  response.headers.set('x-user-email', activeEmail);
  response.headers.set('x-user-role', activeRole);

  return response;
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/report/:path*',
    '/admin/:path*',
    '/api/admin/:path*',
  ],
};
