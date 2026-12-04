// ==============================================================================
// CAMPUSFIX AI — ADMIN ANALYTICS & METRICS API
// Strictly restricted to ADMIN (including legacy admin/staff role normalization)
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { resolveServerAuthContext } from '@/lib/auth-server';
import { isAdminRole } from '@/lib/auth';
import { serverDb } from '@/lib/server-db';
import {
  computeAnalyticsFromProblems,
  listSupabaseProblems,
} from '@/lib/supabase/service';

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
          error: 'Access denied: Administrative privileges required.',
        },
        { status: 403 }
      );
    }

    if (authCtx.isSupabaseSession && authCtx.supabase) {
      const problems = await listSupabaseProblems(authCtx.supabase, authCtx.user);
      const analytics = computeAnalyticsFromProblems(problems);
      return NextResponse.json({
        success: true,
        analytics,
      });
    }

    const analytics = serverDb.getAnalytics();

    return NextResponse.json({
      success: true,
      analytics,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve analytics metrics.' },
      { status: 500 }
    );
  }
}
