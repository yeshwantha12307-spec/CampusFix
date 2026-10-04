// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE DOMAIN VALIDATION API
// Strictly enforces @mamcet.com requirement on backend
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { validateMamcetDomain } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email } = body;

    const validation = validateMamcetDomain(email);

    if (!validation.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: validation.error || 'Please use your official MAMCET email address ending with @mamcet.com.',
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      domain: 'mamcet.com',
      message: 'Official MAMCET institutional email verified.',
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Malformed request payload.' },
      { status: 400 }
    );
  }
}
