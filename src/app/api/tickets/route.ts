// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE PROBLEM TICKET DISPATCH & INTAKE API
// Enforces:
// 1. Mandatory authenticated session with verified @mamcet.com domain
// 2. Data isolation (students only view own tickets; staff views assigned; admin views all)
// 3. Immutable reporter identity derived solely from session (Requirement 7)
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/session';
import { serverDb } from '@/lib/server-db';
import { SeverityLevel } from '@/types';

// GET /api/tickets - List authorized tickets for current authenticated user
export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Authentication session required.' },
        { status: 401 }
      );
    }

    const tickets = serverDb.getProblemsForUser({
      id: session.userId,
      email: session.email,
      role: session.role,
      responsibleTeamId: session.responsibleTeamId,
    });

    return NextResponse.json({
      success: true,
      tickets,
      count: tickets.length,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve tickets.' },
      { status: 500 }
    );
  }
}

// POST /api/tickets - Create a new problem ticket with session-bound reporter identity
export async function POST(req: NextRequest) {
  try {
    // 1. Verify Authenticated Session
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Please sign in with your verified @mamcet.com account.' },
        { status: 401 }
      );
    }

    if (!session.email.endsWith('@mamcet.com')) {
      return NextResponse.json(
        { success: false, error: 'Forbidden. Access restricted to verified @mamcet.com accounts.' },
        { status: 403 }
      );
    }

    if (!session.isEmailVerified) {
      return NextResponse.json(
        { success: false, error: 'Forbidden. Account email must be verified before submitting reports.' },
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

    // 2. Input Validations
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

    if (!description || typeof description !== 'string' || description.trim().length < 10) {
      return NextResponse.json(
        { success: false, error: 'Detailed description (at least 10 characters) is required.' },
        { status: 400 }
      );
    }

    // Sanitize severity
    const validSeverities: SeverityLevel[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
    const safeSeverity: SeverityLevel = validSeverities.includes(severity) ? severity : 'MEDIUM';

    // 3. MANDATORY SECURITY REQUIREMENT 7:
    // Reporter identity is strictly derived from the authenticated session.
    // Client-supplied reporter values are discarded and overwritten.
    const author = {
      id: session.userId,
      email: session.email,
      fullName: session.fullName,
      role: session.role,
    };

    // 4. Create problem ticket in authoritative server database
    const newTicket = serverDb.createProblem(
      {
        reporterId: author.id,
        reporterName: author.fullName,
        reporterEmail: author.email,
        reporterRole: author.role,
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
        title: (title || `${categoryName} Issue`).trim(),
        description: description.trim(),
        photoUrl: photoUrl || undefined,
        severity: safeSeverity,
        aiSuggestedSeverity: aiSuggestedSeverity || safeSeverity,
        aiConfidence: typeof aiConfidence === 'number' ? aiConfidence : 0.85,
        aiAnalysisNotes: aiAnalysisNotes || 'Institutional report registered via CampusFix AI.',
        responsibleTeamId: responsibleTeamId || 'team_it_hardware',
        responsibleTeamName: responsibleTeamName || 'IT Systems & Hardware Team',
      },
      author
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
    return NextResponse.json(
      { success: false, error: 'Server error processing problem report.' },
      { status: 500 }
    );
  }
}
