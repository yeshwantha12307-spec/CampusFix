// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE PROBLEM TICKET DISPATCH & INTAKE API
// Fixes Student complaint submission by:
// 1. Explicitly permitting both STUDENT and FACULTY (and ADMIN) case-insensitively
// 2. Automatically syncing/upserting the user profile in DB prior to ticket insert
// 3. Persisting to Supabase PostgreSQL when session active (with server fallback)
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { resolveServerAuthContext } from '@/lib/auth-server';
import {
  canSubmitProblem,
  isAdminRole,
  isConfiguredAdminEmail,
  normalizeRole,
  validateMamcetDomain,
} from '@/lib/auth';
import { serverDb } from '@/lib/server-db';
import { hasSupabaseConfig } from '@/lib/supabase/config';
import { createSupabaseServiceClient } from '@/lib/supabase/server';
import {
  createSupabaseProblem,
  listSupabaseProblems,
} from '@/lib/supabase/service';
import { SeverityLevel } from '@/types';

// GET /api/tickets - List role-scoped tickets for authenticated user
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
        { success: false, error: 'Unauthorized. Authentication session required.' },
        { status: 401 }
      );
    }

    const isAdmin =
      isAdminRole(authCtx.user.role) || isConfiguredAdminEmail(authCtx.user.email);
    const adminUser = isAdmin
      ? { ...authCtx.user, role: 'ADMIN' as const }
      : authCtx.user;

    // Ensure authenticated ADMIN users reliably fetch all Supabase campus tickets
    // even if SSR session vs cookie vs service-role headers vary
    const serviceClient = createSupabaseServiceClient();
    const supabaseClient = isAdmin
      ? serviceClient || authCtx.supabase
      : authCtx.isSupabaseSession
      ? authCtx.supabase
      : serviceClient;

    if (hasSupabaseConfig() && supabaseClient && (authCtx.isSupabaseSession || isAdmin)) {
      const tickets = await listSupabaseProblems(supabaseClient, adminUser);
      return NextResponse.json({
        success: true,
        tickets,
        count: tickets.length,
      });
    }

    const tickets = serverDb.getProblemsForUser({
      id: adminUser.id,
      email: adminUser.email,
      role: adminUser.role,
      responsibleTeamId: adminUser.responsibleTeamId,
    });

    return NextResponse.json({
      success: true,
      tickets,
      count: tickets.length,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to retrieve tickets.';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

// POST /api/tickets - Create a new problem ticket with synced profile identity
export async function POST(req: NextRequest) {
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
        {
          success: false,
          error:
            'Unauthorized. Please sign in with your verified @mamcet.com account.',
        },
        { status: 401 }
      );
    }

    const domainCheck = validateMamcetDomain(authCtx.user.email);
    if (!domainCheck.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden. Access restricted to verified @mamcet.com accounts.',
        },
        { status: 403 }
      );
    }

    if (!authCtx.user.isEmailVerified) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Forbidden. Account email must be verified before submitting reports.',
        },
        { status: 403 }
      );
    }

    // Explicitly verify STUDENT, FACULTY, and ADMIN are all permitted to submit complaints
    const safeRole = normalizeRole(authCtx.user.role);
    if (!canSubmitProblem(safeRole)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden. Your account role is not authorized to submit reports.',
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      locationId,
      locationName,
      locationType,
      floorName,
      buildingName,
      assetId,
      assetName,
      assetCode,
      assetType,
      categoryId,
      categoryName,
      problemTypeId,
      problemTypeName,
      title,
      description,
      photoUrl,
      severity,
      aiSuggestedSeverity,
      aiConfidence,
      aiAnalysisNotes,
      responsibleTeamId,
      responsibleTeamName,
    } = body;

    if (!locationId || !locationName) {
      return NextResponse.json(
        { success: false, error: 'Location selection is required.' },
        { status: 400 }
      );
    }

    if (!categoryId || !categoryName) {
      return NextResponse.json(
        { success: false, error: 'Issue category is required.' },
        { status: 400 }
      );
    }

    if (
      !description ||
      typeof description !== 'string' ||
      description.trim().length < 10
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Detailed description (at least 10 characters) is required.',
        },
        { status: 400 }
      );
    }

    const validSeverities: SeverityLevel[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
    const normalizedSeverity = (
      typeof severity === 'string' ? severity.toUpperCase() : 'MEDIUM'
    ) as SeverityLevel;
    const safeSeverity: SeverityLevel = validSeverities.includes(normalizedSeverity)
      ? normalizedSeverity
      : 'MEDIUM';

    const resolvedTitle = (title || `${categoryName} Issue`).trim();

    if (authCtx.isSupabaseSession && authCtx.supabase && authCtx.authUser) {
      const createdTicket = await createSupabaseProblem(
        authCtx.supabase,
        authCtx.authUser,
        {
          locationId,
          locationName,
          floorName,
          categoryId,
          categoryName,
          problemTypeId,
          problemTypeName,
          assetId,
          assetName,
          title: resolvedTitle,
          description: description.trim(),
          photoUrl: photoUrl || undefined,
          severity: safeSeverity,
          aiSuggestedSeverity: aiSuggestedSeverity || safeSeverity,
          aiConfidence:
            typeof aiConfidence === 'number' ? aiConfidence : 0.85,
          aiAnalysisNotes:
            aiAnalysisNotes || 'Institutional report registered via CampusFix AI.',
          responsibleTeamId,
          responsibleTeamName,
        }
      );

      return NextResponse.json(
        {
          success: true,
          ticket: createdTicket,
          message: 'Official problem ticket registered successfully.',
        },
        { status: 201 }
      );
    }

    // Ensure profile exists in serverDb before creating ticket
    const syncedUser = serverDb.upsertUser({
      ...authCtx.user,
      role: safeRole,
    });

    const newTicket = serverDb.createProblem(
      {
        reporterId: syncedUser.id,
        reporterName: syncedUser.fullName,
        reporterEmail: syncedUser.email,
        reporterRole: safeRole,
        locationId,
        locationName,
        locationType: locationType || 'CLASSROOM',
        floorName: floorName || 'Ground Floor',
        buildingName: buildingName || 'IT Block',
        assetId: assetId || undefined,
        assetName: assetName || undefined,
        assetCode: assetCode || undefined,
        assetType: assetType || undefined,
        categoryId,
        categoryName,
        problemTypeId: problemTypeId || undefined,
        problemTypeName: problemTypeName || undefined,
        title: resolvedTitle,
        description: description.trim(),
        photoUrl: photoUrl || undefined,
        severity: safeSeverity,
        aiSuggestedSeverity: aiSuggestedSeverity || safeSeverity,
        aiConfidence: typeof aiConfidence === 'number' ? aiConfidence : 0.85,
        aiAnalysisNotes:
          aiAnalysisNotes || 'Institutional report registered via CampusFix AI.',
        responsibleTeamId: responsibleTeamId || 'team-it-tech',
        responsibleTeamName: responsibleTeamName || 'IT Technical Support',
      },
      {
        id: syncedUser.id,
        email: syncedUser.email,
        fullName: syncedUser.fullName,
        role: safeRole,
      }
    );

    return NextResponse.json(
      {
        success: true,
        ticket: newTicket,
        message: 'Official problem ticket registered successfully.',
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Server error processing problem report.';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
