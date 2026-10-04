// ==============================================================================
// CAMPUSFIX AI — TICKET COMMENTS & COLLABORATION API
// Enforces:
// 1. Internal comment confidentiality (Section 6 & 20)
// 2. Author identity immutability derived from authenticated session
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/session';
import { serverDb } from '@/lib/server-db';

interface RouteContext {
  params: Promise<{ id: string }>;
}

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

    const isReporter =
      ticket.reporterId === session.userId ||
      ticket.reporterEmail.toLowerCase() === session.email.toLowerCase();

    const isAdmin = session.role === 'IT_ADMIN' || session.role === 'SUPER_ADMIN';
    const isStaff =
      session.role === 'RESPONSIBLE_STAFF' ||
      session.role === 'TECHNICIAN' ||
      ticket.assignedStaffId === session.userId;

    if (!isReporter && !isAdmin && !isStaff) {
      return NextResponse.json(
        { success: false, error: 'Access denied.' },
        { status: 403 }
      );
    }

    // Confidentiality rule: Internal comments are restricted to staff and admin
    const canViewInternal = isAdmin || isStaff;
    const comments = serverDb.getComments(ticket.id, canViewInternal);

    return NextResponse.json({
      success: true,
      comments,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve comments.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest, context: RouteContext) {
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

    const isReporter =
      ticket.reporterId === session.userId ||
      ticket.reporterEmail.toLowerCase() === session.email.toLowerCase();

    const isAdmin = session.role === 'IT_ADMIN' || session.role === 'SUPER_ADMIN';
    const isStaff =
      session.role === 'RESPONSIBLE_STAFF' ||
      session.role === 'TECHNICIAN' ||
      ticket.assignedStaffId === session.userId;

    if (!isReporter && !isAdmin && !isStaff) {
      return NextResponse.json(
        { success: false, error: 'Access denied to comment on this ticket.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { comment, isInternalOnly } = body;

    if (!comment || typeof comment !== 'string' || comment.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: 'Comment content cannot be empty.' },
        { status: 400 }
      );
    }

    // Role check for internal comments: only staff and admin can create internal comments
    const safeInternal = Boolean(isInternalOnly) && (isAdmin || isStaff);

    const newComment = serverDb.addComment({
      problemId: ticket.id,
      userId: session.userId,
      userName: session.fullName,
      userRole: session.role,
      comment: comment.trim(),
      isInternalOnly: safeInternal,
    });

    return NextResponse.json({
      success: true,
      comment: newComment,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to post comment.' },
      { status: 500 }
    );
  }
}
