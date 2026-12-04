// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE REGISTRATION & OTP INTAKE API
// Strictly enforces @mamcet.com domain & 2-Portal role model (STUDENT | FACULTY | ADMIN)
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import {
  inferRoleFromMamcetEmail,
  isConfiguredAdminEmail,
  normalizeRole,
  validateMamcetDomain,
} from '@/lib/auth';
import { serverDb } from '@/lib/server-db';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { hasSupabaseConfig } from '@/lib/supabase/config';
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
    const resolvedRole = isConfiguredAdminEmail(cleanEmail)
      ? 'ADMIN'
      : role
      ? normalizeRole(role)
      : inferRoleFromMamcetEmail(cleanEmail);

    // Prevent self-escalation to ADMIN unless email is configured as an admin email
    const safeRole =
      resolvedRole === 'ADMIN' && !isConfiguredAdminEmail(cleanEmail)
        ? 'STUDENT'
        : resolvedRole;

    if (hasSupabaseConfig() && typeof password === 'string' && password.length >= 6) {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        const origin = new URL(req.url).origin;
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: `${origin}/auth/callback`,
            data: {
              full_name: fullName.trim(),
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
            safeRole
          );
          return NextResponse.json({
            success: true,
            autoActivated: true,
            user: profile,
            message: 'Account created and authenticated successfully.',
          });
        }

        return NextResponse.json({
          success: true,
          requiresEmailLink: true,
          email: cleanEmail,
          message: `Confirmation link sent to ${cleanEmail}. Check your MAMCET inbox or sign in with Google (@mamcet.com).`,
        });
      }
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
