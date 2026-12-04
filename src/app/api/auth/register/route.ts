// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE REGISTRATION & OTP INTAKE API
// Strictly enforces @mamcet.com domain & guarantees new public registrations
// ONLY create Reporter accounts (STUDENT or FACULTY); ADMIN is strictly locked
// to ADMIN_EMAILS ('yeshwanth.it24@mamcet.com').
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import {
  ADMIN_EMAILS,
  inferRoleFromMamcetEmail,
  isConfiguredAdminEmail,
  normalizeRole,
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

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, fullName, role, password } = body as {
      email?: string;
      fullName?: string;
      role?: string;
      password?: string;
    };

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

    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
      return NextResponse.json(
        { success: false, error: 'Full name (minimum 2 characters) is required.' },
        { status: 400 }
      );
    }

    const cleanEmail = (email || '').toLowerCase().trim();
    const isDesignatedAdmin =
      isConfiguredAdminEmail(cleanEmail) &&
      (ADMIN_EMAILS as readonly string[]).includes(cleanEmail);

    // Public registration strictly creates Reporter accounts (STUDENT or FACULTY);
    // only ADMIN_EMAILS can ever resolve to ADMIN.
    const requestedNormalized = role ? normalizeRole(role) : undefined;
    const safeRole = isDesignatedAdmin
      ? 'ADMIN'
      : requestedNormalized === 'FACULTY' || requestedNormalized === 'STUDENT'
      ? requestedNormalized
      : inferRoleFromMamcetEmail(cleanEmail);

    if (hasSupabaseConfig() && typeof password === 'string' && password.length >= 6) {
      const cookieStore = await cookies();
      const pendingCookies = new Map<
        string,
        { name: string; value: string; options?: Record<string, unknown> }
      >();

      const supabase = createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              pendingCookies.set(name, { name, value, options });
              try {
                cookieStore.set(name, value, options);
              } catch {
                // Attached onto response below
              }
            });
          },
        },
      });

      const origin = new URL(req.url).origin;
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: `${origin}/auth/callback`,
          data: {
            full_name: fullName.trim(),
            campusfix_role: safeRole,
          },
        },
      });

      if (error) {
        return NextResponse.json(
          { success: false, error: error.message },
          { status: 400 }
        );
      }

      if (data.user && data.session) {
        const profile = await ensureSupabaseUserProfile(
          supabase,
          data.user,
          safeRole,
          { syncAuthMetadata: true }
        );

        const sessionToken = await createSessionToken(profile);
        const cookieOptions = getSessionCookieOptions();

        const response = NextResponse.json({
          success: true,
          autoActivated: true,
          user: profile,
          message: 'Account created and authenticated successfully.',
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
      }

      return NextResponse.json({
        success: true,
        requiresEmailLink: true,
        email: cleanEmail,
        message: `Confirmation link sent to ${cleanEmail}. Check your MAMCET inbox or sign in with Google (@mamcet.com).`,
      });
    }

    const existing = serverDb.findUserByEmail(cleanEmail);
    if (existing && existing.isEmailVerified) {
      return NextResponse.json(
        {
          success: false,
          error:
            'An account with this official MAMCET email is already registered and verified. Please sign in.',
        },
        { status: 409 }
      );
    }

    serverDb.registerUser({
      email: cleanEmail,
      fullName: fullName.trim(),
      role: safeRole,
      departmentId: 'dept-it',
      departmentName: 'Department of Information Technology',
      isEmailVerified: false,
    });

    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    serverDb.setVerificationCode(cleanEmail, verificationCode);

    return NextResponse.json({
      success: true,
      message: `Verification code dispatched to ${cleanEmail}. Please enter the 6-digit code to activate your account.`,
      email: cleanEmail,
      simulatedCode:
        process.env.ENABLE_REAL_EMAIL_DELIVERY === 'true'
          ? undefined
          : verificationCode,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: 'Registration service encountered an unexpected error.',
      },
      { status: 500 }
    );
  }
}
