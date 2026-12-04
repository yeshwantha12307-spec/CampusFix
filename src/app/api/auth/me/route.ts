// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE SESSION VALIDATION & PROFILE API
// Resolves verified @mamcet.com user from Supabase SSR Auth or signed cookie
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { resolveServerAuthContext } from '@/lib/auth-server';
import { createSessionToken, getSessionCookieOptions } from '@/lib/session';

export async function GET(req: NextRequest) {
  try {
    const authCtx = await resolveServerAuthContext(req);

    if (authCtx.domainError) {
      return NextResponse.json(
        { success: false, error: authCtx.domainError },
        { status: 403 }
      );
    }

    if (!authCtx.user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. No active session found.' },
        { status: 401 }
      );
    }

    const response = NextResponse.json({
      success: true,
      user: authCtx.user,
    });

    // Keep aligned HttpOnly cookie synchronized with verified Supabase profile
    if (authCtx.isSupabaseSession) {
      const token = await createSessionToken(authCtx.user);
      const cookieOpts = getSessionCookieOptions();
      response.cookies.set({
        name: cookieOpts.name,
        value: token,
        maxAge: cookieOpts.maxAge,
        httpOnly: cookieOpts.httpOnly,
        secure: cookieOpts.secure,
        sameSite: cookieOpts.sameSite,
        path: cookieOpts.path,
      });
    }

    return response;
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve session profile.' },
      { status: 500 }
    );
  }
}
