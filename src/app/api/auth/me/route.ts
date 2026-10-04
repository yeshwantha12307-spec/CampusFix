// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE SESSION VALIDATION & PROFILE API
// Returns authenticated user profile from verified cryptographic session
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/session';
import { serverDb } from '@/lib/server-db';

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. No active session found.' },
        { status: 401 }
      );
    }

    // Refresh profile details from server database
    const freshUser = serverDb.findUserByEmail(session.email) || {
      id: session.userId,
      email: session.email,
      fullName: session.fullName,
      role: session.role,
      departmentId: session.departmentId,
      departmentName: session.departmentName,
      isEmailVerified: session.isEmailVerified,
      responsibleTeamId: session.responsibleTeamId,
      createdAt: new Date(session.iat * 1000).toISOString(),
    };

    return NextResponse.json({
      success: true,
      user: freshUser,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve session profile.' },
      { status: 500 }
    );
  }
}
