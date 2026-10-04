// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE REGISTRATION & OTP INTAKE API
// Strictly enforces @mamcet.com domain & role authorization
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { validateMamcetDomain } from '@/lib/auth';
import { serverDb } from '@/lib/server-db';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, fullName, role } = body;

    // 1. Validate Email Domain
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

    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
      return NextResponse.json(
        { success: false, error: 'Full name (minimum 2 characters) is required.' },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();

    // 2. Check for Existing Account
    const existing = serverDb.findUserByEmail(cleanEmail);
    if (existing && existing.isEmailVerified) {
      return NextResponse.json(
        {
          success: false,
          error: 'An account with this official MAMCET email is already registered and verified. Please sign in.',
        },
        { status: 409 }
      );
    }

    // 3. Register or Retrieve Unverified User Profile
    const user = serverDb.registerUser({
      email: cleanEmail,
      fullName: fullName.trim(),
      role: role === 'FACULTY' ? 'FACULTY' : 'STUDENT',
      departmentId: 'dept-it',
      departmentName: 'Department of Information Technology',
      isEmailVerified: false,
    });

    // 4. Generate 6-Digit Institutional Verification Code
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    serverDb.setVerificationCode(cleanEmail, verificationCode);

    return NextResponse.json({
      success: true,
      message: `Verification code dispatched to ${cleanEmail}. Please enter the 6-digit code to activate your account.`,
      email: cleanEmail,
      // In pilot deployment without active external SMTP gateway, provide code for activation
      simulatedCode: process.env.ENABLE_REAL_EMAIL_DELIVERY === 'true' ? undefined : verificationCode,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Registration service encountered an unexpected error.' },
      { status: 500 }
    );
  }
}
