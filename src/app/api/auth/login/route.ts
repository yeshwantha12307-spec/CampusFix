// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE AUTHENTICATION (LOGIN) API
// Strictly enforces @mamcet.com domain & supports Supabase Auth + Institutional Session
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import {
  inferRoleFromMamcetEmail,
  isConfiguredAdminEmail,
  normalizeRole,
  validateMamcetDomain,
} from '@/lib/auth';
import { serverDb } from '@/lib/server-db';
import { createSessionToken, getSessionCookieOptions } from '@/lib/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { hasSupabaseConfig } from '@/lib/supabase/config';
import { ensureSupabaseUserProfile } from '@/lib/supabase/service';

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
    let user = null;

    // 2. Authenticate against Supabase Auth when password + Supabase config are present
    if (hasSupabaseConfig() && typeof password === 'string' && password.length > 0) {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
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
          user = await ensureSupabaseUserProfile(supabase, data.user);
        }
      }
    }

    // 3. Institutional profile lookup (for registered accounts / non-Supabase fallback)
    if (!user) {
      const existing = serverDb.findUserByEmail(cleanEmail);
      if (!existing) {
        return NextResponse.json(
          {
            success: false,
            error: hasSupabaseConfig()
              ? 'Please sign in with "Continue with MAMCET Google (@mamcet.com)" or register your account first.'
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
        role: isConfiguredAdminEmail(cleanEmail)
          ? 'ADMIN'
          : normalizeRole(existing.role || inferRoleFromMamcetEmail(cleanEmail)),
      };
      serverDb.upsertUser(user);
    }

    // 4. Mint Aligned Server Session Token
    const sessionToken = await createSessionToken(user);
    const cookieOptions = getSessionCookieOptions();

    const response = NextResponse.json({
      success: true,
      user,
      message: `Authenticated successfully as ${user.role}.`,
    });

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
