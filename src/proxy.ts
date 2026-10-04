// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE ROUTE & AUTHORIZATION PROXY (Next.js 16)
// Enforces:
// 1. Mandatory authenticated session for protected routes
// 2. Strict @mamcet.com domain requirement
// 3. Role-Based Access Control (RBAC):
//    - /dashboard/admin -> IT_ADMIN / SUPER_ADMIN only
//    - /dashboard/staff -> RESPONSIBLE_STAFF / TECHNICIAN / IT_ADMIN only
//    - /dashboard -> All authenticated verified users
//    - /report -> Authenticated verified users
//    - /api/admin/* -> IT_ADMIN / SUPER_ADMIN only
// ==============================================================================

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/session';

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 1. Define Route Matchers
  const isAdminRoute = pathname.startsWith('/dashboard/admin') || pathname.startsWith('/api/admin');
  const isStaffRoute = pathname.startsWith('/dashboard/staff');
  const isUserDashboard = pathname === '/dashboard';
  const isReportRoute = pathname.startsWith('/report');

  const isProtectedRoute =
    isAdminRoute || isStaffRoute || isUserDashboard || isReportRoute;

  if (!isProtectedRoute) {
    return NextResponse.next();
  }

  // 2. Retrieve and Validate Cryptographic Session Token
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  // 3. Handle Unauthenticated Requests
  if (!session) {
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

  // 4. Validate Domain Requirement Server-Side (@mamcet.com)
  if (!session.email.endsWith('@mamcet.com')) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { success: false, error: 'Forbidden. Access restricted to verified @mamcet.com accounts.' },
        { status: 403 }
      );
    }
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('error', 'domain_restricted');
    return NextResponse.redirect(loginUrl);
  }

  // 5. Enforce Email Verification Requirement
  if (!session.isEmailVerified) {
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

  // 6. Role-Based Access Control (RBAC) Enforcement
  const { role } = session;

  // 6.1 Admin Routes (/dashboard/admin, /api/admin/*)
  if (isAdminRoute) {
    if (role !== 'IT_ADMIN' && role !== 'SUPER_ADMIN') {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json(
          { success: false, error: 'Access denied. Administrative role required.' },
          { status: 403 }
        );
      }
      // Redirect unauthorized user to their respective dashboard
      const targetDashboard =
        role === 'TECHNICIAN' || role === 'RESPONSIBLE_STAFF'
          ? '/dashboard/staff'
          : '/dashboard';
      return NextResponse.redirect(new URL(targetDashboard, req.url));
    }
  }

  // 6.2 Staff Workspace Routes (/dashboard/staff)
  if (isStaffRoute) {
    const isStaffOrAdmin =
      role === 'RESPONSIBLE_STAFF' ||
      role === 'TECHNICIAN' ||
      role === 'IT_ADMIN' ||
      role === 'SUPER_ADMIN';

    if (!isStaffOrAdmin) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json(
          { success: false, error: 'Access denied. Staff operational role required.' },
          { status: 403 }
        );
      }
      return NextResponse.redirect(new URL('/dashboard', req.url));
    }
  }

  // Session is fully verified and authorized for the requested route
  const response = NextResponse.next();
  response.headers.set('x-user-id', session.userId);
  response.headers.set('x-user-email', session.email);
  response.headers.set('x-user-role', session.role);

  return response;
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/report/:path*',
    '/api/admin/:path*',
  ],
};
