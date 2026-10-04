// ==============================================================================
// CAMPUSFIX AI — IT ADMIN AUDIT LOGS RETRIEVAL API
// Strictly restricted to IT_ADMIN and SUPER_ADMIN (Immutable Audit Trail)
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
        { success: false, error: 'Access denied: Administrative privileges required to view audit logs.' },
        { status: 403 }
      );
    }

    const logs = serverDb.getAuditLogs();

    return NextResponse.json({
      success: true,
      logs,
      count: logs.length,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve audit logs.' },
      { status: 500 }
    );
  }
}
