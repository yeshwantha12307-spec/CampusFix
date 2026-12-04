// ==============================================================================
// CAMPUSFIX AI — ADMIN AUDIT LOGS RETRIEVAL API
// Strictly restricted to ADMIN
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { resolveServerAuthContext } from '@/lib/auth-server';
import { isAdminRole } from '@/lib/auth';
import { serverDb } from '@/lib/server-db';
import { getSupabaseAuditLogs } from '@/lib/supabase/service';

export async function GET(req: NextRequest) {
  try {
    const authCtx = await resolveServerAuthContext(req);
    if (!authCtx.user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Authentication session required.' },
        { status: 401 }
      );
    }

    if (!isAdminRole(authCtx.user.role)) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Access denied: Administrative privileges required to view audit logs.',
        },
        { status: 403 }
      );
    }

    if (authCtx.isSupabaseSession && authCtx.supabase) {
      const logs = await getSupabaseAuditLogs(authCtx.supabase);
      return NextResponse.json({
        success: true,
        logs,
        count: logs.length,
      });
    }

    const logs = serverDb.getAuditLogs();

    return NextResponse.json({
      success: true,
      logs,
      count: logs.length,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve audit logs.' },
      { status: 500 }
    );
  }
}
