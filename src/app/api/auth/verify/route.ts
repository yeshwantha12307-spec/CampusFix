// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE OTP VERIFICATION & ACCOUNT ACTIVATION API
// Activates account and issues authenticated session cookie
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { serverDb } from '@/lib/server-db';
import { createSessionToken, getSessionCookieOptions } from '@/lib/session';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, code } = body;

    if (!email || !code) {
      return NextResponse.json(
        { success: false, error: 'Email and verification code are required.' },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();
    const verification = serverDb.verifyEmailWithCode(cleanEmail, code);

    if (!verification.success || !verification.user) {
      return NextResponse.json(
        { success: false, error: verification.error || 'Verification code is invalid or has expired.' },
        { status: 400 }
      );
    }

    const user = verification.user;

    // Issue cryptographic session token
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
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Verification service encountered an unexpected error.' },
      { status: 500 }
    );
  }
}
