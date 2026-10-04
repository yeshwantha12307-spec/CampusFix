// ==============================================================================
// CAMPUSFIX AI — IT ADMIN ANALYTICS & METRICS API
// Strictly restricted to IT_ADMIN and SUPER_ADMIN
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/session';
import { serverDb } from '@/lib/server-db';

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Authentication session required.' },
        { status: 401 }
      );
    }

    if (session.role !== 'IT_ADMIN' && session.role !== 'SUPER_ADMIN') {
      return NextResponse.json(
        { success: false, error: 'Access denied: Administrative privileges required.' },
        { status: 403 }
      );
    }

    const analytics = serverDb.getAnalytics();

    return NextResponse.json({
      success: true,
      analytics,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve analytics metrics.' },
      { status: 500 }
    );
  }
}
