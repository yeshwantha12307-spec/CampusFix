// ==============================================================================
// CAMPUSFIX AI — INDIVIDUAL TICKET ACCESS & TRANSITION CONTROL API
// Enforces:
// 1. Report Access Control (Section 8)
// 2. Data isolation (Section 6)
// 3. Workflow & Transition integrity (Section 10 & 11)
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/session';
import { serverDb } from '@/lib/server-db';

interface RouteContext {
  params: Promise<{ id: string }>;
}

// GET /api/tickets/[id] - Secure individual ticket fetch
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const session = await getSessionFromRequest(req);

    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Authentication session required.' },
        { status: 401 }
      );
    }

    const ticket = serverDb.getProblemById(id);
    if (!ticket) {
      return NextResponse.json(
        { success: false, error: 'Ticket not found.' },
        { status: 404 }
      );
    }

    // Authorization check
    const isReporter =
      ticket.reporterId === session.userId ||
      ticket.reporterEmail.toLowerCase() === session.email.toLowerCase();

    const isAdmin = session.role === 'IT_ADMIN' || session.role === 'SUPER_ADMIN';

    const isAssignedStaff =
      ticket.assignedStaffId === session.userId ||
      (session.responsibleTeamId && ticket.responsibleTeamId === session.responsibleTeamId);

    if (!isReporter && !isAdmin && !isAssignedStaff) {
      return NextResponse.json(
        { success: false, error: 'Access denied: You do not have permission to view this ticket.' },
        { status: 403 }
      );
    }

    // Retrieve status history & comments
    const history = serverDb.getStatusHistory(ticket.id);
    // Hide internal comments from reporter/students
    const includeInternal = Boolean(isAdmin || isAssignedStaff);
    const comments = serverDb.getComments(ticket.id, includeInternal);

    return NextResponse.json({
      success: true,
      ticket,
      history,
      comments,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve ticket.' },
      { status: 500 }
    );
  }
}

// PATCH /api/tickets/[id] - Controlled status transitions & assignments
export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const session = await getSessionFromRequest(req);

    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Authentication session required.' },
        { status: 401 }
      );
    }

    const ticket = serverDb.getProblemById(id);
    if (!ticket) {
      return NextResponse.json(
        { success: false, error: 'Ticket not found.' },
        { status: 404 }
      );
    }

    const body = await req.json();
    const { action, status, resolutionNotes, resolutionProofUrl, assignedStaffId, assignedStaffName, responsibleTeamId, responsibleTeamName, severity } = body;

    const isAdmin = session.role === 'IT_ADMIN' || session.role === 'SUPER_ADMIN';
    const isAssignedStaff =
      ticket.assignedStaffId === session.userId ||
      session.role === 'RESPONSIBLE_STAFF' ||
      session.role === 'TECHNICIAN';

    // 1. Prohibit direct transition to CLOSED via PATCH (Requirement 10)
    if (status === 'CLOSED' || action === 'CLOSE') {
      return NextResponse.json(
        {
          success: false,
          error: 'Security violation: Tickets cannot be closed directly. Closure requires reporter verification.',
        },
        { status: 403 }
      );
    }

    // 2. Action: MARK RESOLVED BY STAFF
    if (action === 'MARK_RESOLVED' || status === 'RESOLVED_BY_STAFF' || status === 'AWAITING_CONFIRMATION') {
      if (!isAssignedStaff && !isAdmin) {
        return NextResponse.json(
          { success: false, error: 'Only assigned staff or IT admin can mark a ticket as resolved.' },
          { status: 403 }
        );
      }

      if (!resolutionNotes || typeof resolutionNotes !== 'string' || resolutionNotes.trim().length < 5) {
        return NextResponse.json(
          { success: false, error: 'Resolution notes (minimum 5 characters) are required.' },
          { status: 400 }
        );
      }

      const updated = serverDb.markResolvedByStaff(
        ticket.id,
        resolutionNotes.trim(),
        resolutionProofUrl ? resolutionProofUrl.trim() : undefined,
        {
          id: session.userId,
          email: session.email,
          fullName: session.fullName,
          role: session.role,
        }
      );

      return NextResponse.json({
        success: true,
        ticket: updated,
        message: 'Ticket marked resolved. Now awaiting reporter verification.',
      });
    }

    // 3. Action: START WORK / IN_PROGRESS
    if (status === 'IN_PROGRESS' || action === 'START_WORK') {
      if (!isAssignedStaff && !isAdmin) {
        return NextResponse.json(
          { success: false, error: 'Only assigned staff or IT admin can start work on this ticket.' },
          { status: 403 }
        );
      }

      const updated = serverDb.updateProblem(
        ticket.id,
        {
          status: 'IN_PROGRESS',
          resolutionStatus: 'IN_PROGRESS',
          assignedStaffId: assignedStaffId || session.userId,
          assignedStaffName: assignedStaffName || session.fullName,
        },
        {
          id: session.userId,
          email: session.email,
          fullName: session.fullName,
          role: session.role,
        }
      );

      return NextResponse.json({
        success: true,
        ticket: updated,
        message: 'Ticket status updated to IN_PROGRESS.',
      });
    }

    // 4. Action: ASSIGN / REASSIGN / ADMIN UPDATES
    if (isAdmin) {
      const updates: Record<string, unknown> = {};
      if (assignedStaffId !== undefined) updates.assignedStaffId = assignedStaffId;
      if (assignedStaffName !== undefined) updates.assignedStaffName = assignedStaffName;
      if (responsibleTeamId !== undefined) updates.responsibleTeamId = responsibleTeamId;
      if (responsibleTeamName !== undefined) updates.responsibleTeamName = responsibleTeamName;
      if (severity !== undefined) updates.severity = severity;
      if (status && status !== 'CLOSED') updates.status = status;

      const updated = serverDb.updateProblem(ticket.id, updates, {
        id: session.userId,
        email: session.email,
        fullName: session.fullName,
        role: session.role,
      });

      return NextResponse.json({
        success: true,
        ticket: updated,
        message: 'Ticket updated successfully by administrator.',
      });
    }

    return NextResponse.json(
      { success: false, error: 'Unauthorized status transition or update.' },
      { status: 403 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to update ticket.' },
      { status: 500 }
    );
  }
}
