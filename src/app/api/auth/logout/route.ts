// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE SESSION INVALIDATION (LOGOUT) API
// Clears cryptographic session cookie
// ==============================================================================

import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/session';

export async function POST() {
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

  return response;
}
