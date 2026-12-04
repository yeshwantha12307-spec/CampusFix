// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE OTP VERIFICATION & ACCOUNT ACTIVATION API
// Activates verified @mamcet.com account and issues authenticated session cookie
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { serverDb } from '@/lib/server-db';
import { createSessionToken, getSessionCookieOptions } from '@/lib/session';
import {
  inferRoleFromMamcetEmail,
  isConfiguredAdminEmail,
  validateMamcetDomain,
} from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, code } = body as { email?: string; code?: string };

    if (!email || !code) {
      return NextResponse.json(
        { success: false, error: 'Email and verification code are required.' },
        { status: 400 }
      );
    }

    const domainCheck = validateMamcetDomain(email);
    if (!domainCheck.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: domainCheck.error || 'Only @mamcet.com emails can be verified.',
        },
        { status: 403 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();
    const verification = serverDb.verifyEmailWithCode(cleanEmail, code);

    if (!verification.success || !verification.user) {
      return NextResponse.json(
        {
          success: false,
          error:
            verification.error || 'Verification code is invalid or has expired.',
        },
        { status: 400 }
      );
    }

    const user = {
      ...verification.user,
      role: isConfiguredAdminEmail(cleanEmail)
        ? ('ADMIN' as const)
        : inferRoleFromMamcetEmail(cleanEmail, verification.user.role),
    };

    const sessionToken = await createSessionToken(user);
    const cookieOptions = getSessionCookieOptions();

    const response = NextResponse.json({
      success: true,
      user,
      message: 'MAMCET institutional email verified successfully! Account activated.',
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
        error: 'Verification service encountered an unexpected error.',
      },
      { status: 500 }
    );
  }
}
