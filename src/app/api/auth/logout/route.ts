// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE SESSION INVALIDATION (LOGOUT) API
// Clears Supabase Auth SSR cookies + CampusFix cryptographic session cookie
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { hasSupabaseConfig } from '@/lib/supabase/config';

export async function POST(req: NextRequest) {
  if (hasSupabaseConfig()) {
    try {
      const supabase = await createSupabaseServerClient();
      await supabase?.auth.signOut();
    } catch {
      // Continue clearing cookies cleanly
    }
  }

  const response = NextResponse.json({
    success: true,
    message: 'Signed out successfully. Session invalidated.',
  });

  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    maxAge: 0,
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
  });

  // Ensure any Supabase browser/SSR cookies on the request are cleared
  for (const cookie of req.cookies.getAll()) {
    if (cookie.name.startsWith('sb-')) {
      response.cookies.set({
        name: cookie.name,
        value: '',
        maxAge: 0,
        path: '/',
      });
    }
  }

  return response;
}
