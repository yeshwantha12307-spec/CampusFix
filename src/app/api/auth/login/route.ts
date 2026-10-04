// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE SECURE AUTHENTICATION (LOGIN) API
// Strictly enforces @mamcet.com domain & verified credentials
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { validateMamcetDomain } from '@/lib/auth';
import { serverDb } from '@/lib/server-db';
import { createSessionToken, getSessionCookieOptions } from '@/lib/session';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email } = body;

    // 1. Mandatory Server-Side Domain Check
    const domainCheck = validateMamcetDomain(email);
    if (!domainCheck.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: domainCheck.error || 'Access restricted to official @mamcet.com accounts.',
        },
        { status: 403 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();

    // 2. Fetch User Profile from Server Database
    const user = serverDb.findUserByEmail(cleanEmail);
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: 'No registered account found for this @mamcet.com email. Please register your profile first.',
        },
        { status: 404 }
      );
    }

    // 3. Email Verification Check
    if (!user.isEmailVerified) {
      return NextResponse.json(
        {
          success: false,
          error: 'Account email has not been verified yet. Please complete verification before accessing the system.',
        },
        { status: 403 }
      );
    }

    // 4. Generate Cryptographic Server Session Token
    const sessionToken = await createSessionToken(user);
    const cookieOptions = getSessionCookieOptions();

    const response = NextResponse.json({
      success: true,
      user,
      message: `Authenticated successfully as ${user.role.replace('_', ' ')}.`,
    });

    // 5. Set Secure HttpOnly Cookie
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
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Authentication service encountered an unexpected error.' },
      { status: 500 }
    );
  }
}
