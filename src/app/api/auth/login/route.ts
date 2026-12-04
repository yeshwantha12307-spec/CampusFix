// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE AUTHENTICATION (LOGIN) API
// Strictly enforces @mamcet.com domain & single ADMIN_EMAILS allowlist
// ('yeshwanth.it24@mamcet.com' -> ADMIN/IT_ADMIN; all others -> Reporter)
// Supports Supabase Auth password login (including yeshwanth.it24@mamcet.com / ADMIN@IT)
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import {
  ADMIN_EMAILS,
  inferRoleFromMamcetEmail,
  isConfiguredAdminEmail,
  validateMamcetDomain,
} from '@/lib/auth';
import { serverDb } from '@/lib/server-db';
import { createSessionToken, getSessionCookieOptions } from '@/lib/session';
import {
  getSupabaseAnonKey,
  getSupabaseUrl,
  hasSupabaseConfig,
} from '@/lib/supabase/config';
import { ensureSupabaseUserProfile } from '@/lib/supabase/service';
import { User } from '@/types';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = body as { email?: string; password?: string };

    // 1. Mandatory Server-Side Domain Check
    const domainCheck = validateMamcetDomain(email || '');
    if (!domainCheck.isValid) {
      return NextResponse.json(
        {
          success: false,
          error:
            domainCheck.error ||
            'Access restricted to official @mamcet.com accounts.',
        },
        { status: 403 }
      );
    }

    const cleanEmail = (email || '').toLowerCase().trim();
    const isDesignatedAdmin =
      isConfiguredAdminEmail(cleanEmail) &&
      (ADMIN_EMAILS as readonly string[]).includes(cleanEmail);

    let user: User | null = null;
    const pendingCookies = new Map<
      string,
      { name: string; value: string; options?: Record<string, unknown> }
    >();

    // 2. Authenticate against Supabase Auth when password + Supabase config are present
    if (hasSupabaseConfig() && typeof password === 'string' && password.length > 0) {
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
              pendingCookies.set(name, { name, value, options });
              try {
                cookieStore.set(name, value, options);
              } catch {
                // Attached onto NextResponse below
              }
            });
          },
        },
      });

      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        return NextResponse.json(
          {
            success: false,
            error:
              error.message ||
              'Invalid credentials or unverified @mamcet.com account. You can also use Continue with MAMCET Google.',
          },
          { status: 401 }
        );
      }

      if (data.user) {
        user = await ensureSupabaseUserProfile(supabase, data.user, undefined, {
          syncAuthMetadata: true,
        });
      }
    }

    // 3. Institutional fallback store lookup (when Supabase config/password not used)
    if (!user) {
      const existing = serverDb.findUserByEmail(cleanEmail);
      if (!existing) {
        return NextResponse.json(
          {
            success: false,
            error: hasSupabaseConfig()
              ? 'Please enter your password, use "Continue with MAMCET Google (@mamcet.com)", or register your account first.'
              : 'No registered account found for this @mamcet.com email. Please register your profile first.',
          },
          { status: 404 }
        );
      }

      if (!existing.isEmailVerified) {
        return NextResponse.json(
          {
            success: false,
            error:
              'Account email has not been verified yet. Please complete verification before accessing the system.',
          },
          { status: 403 }
        );
      }

      user = {
        ...existing,
        role: isDesignatedAdmin
          ? 'ADMIN'
          : inferRoleFromMamcetEmail(cleanEmail, existing.role),
      };
      serverDb.upsertUser(user);
    }

    // Enforce single-admin rule cleanly before issuing session token
    user = {
      ...user,
      role: isDesignatedAdmin ? 'ADMIN' : inferRoleFromMamcetEmail(cleanEmail, user.role),
    };
    serverDb.upsertUser(user);

    // 4. Mint Aligned Server Session Token + forward Supabase cookies
    const sessionToken = await createSessionToken(user);
    const cookieOptions = getSessionCookieOptions();

    const response = NextResponse.json({
      success: true,
      user,
      message: `Authenticated successfully as ${user.role}.`,
    });

    for (const c of pendingCookies.values()) {
      response.cookies.set(c.name, c.value, c.options);
    }

    response.cookies.set({
      name: cookieOptions.name,
      value: sessionToken,
      maxAge: cookieOptions.maxAge,
      httpOnly: cookieOptions.httpOnly,
      secure: cookieOptions.secure,
      sameSite: cookieOptions.sameSite,
      path: cookieOptions.path,
    });

    return response;
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: 'Authentication service encountered an unexpected error.',
      },
      { status: 500 }
    );
  }
}
