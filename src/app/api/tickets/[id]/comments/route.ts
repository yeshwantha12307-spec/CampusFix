// ==============================================================================
// CAMPUSFIX AI — TICKET COMMENTS & COLLABORATION API
// Strict 2-Portal RBAC (ADMIN vs Original Reporter) + Internal Note Isolation
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { resolveServerAuthContext } from '@/lib/auth-server';
import { isAdminRole } from '@/lib/auth';
import { serverDb } from '@/lib/server-db';
import {
  addSupabaseComment,
  getSupabaseProblemDetail,
} from '@/lib/supabase/service';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const authCtx = await resolveServerAuthContext(req);

    if (!authCtx.user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Authentication session required.' },
        { status: 401 }
      );
    }

    if (authCtx.isSupabaseSession && authCtx.supabase) {
      const detail = await getSupabaseProblemDetail(
        authCtx.supabase,
        id,
        authCtx.user
      );
      if (!detail) {
        return NextResponse.json(
          { success: false, error: 'Ticket not found.' },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        comments: detail.comments,
      });
    }

    const ticket = serverDb.getProblemById(id);
    if (!ticket) {
      return NextResponse.json(
        { success: false, error: 'Ticket not found.' },
        { status: 404 }
      );
    }

    const isAdmin = isAdminRole(authCtx.user.role);
    const isReporter =
      ticket.reporterId === authCtx.user.id ||
      ticket.reporterEmail.toLowerCase() === authCtx.user.email.toLowerCase();

    if (!isReporter && !isAdmin) {
      return NextResponse.json(
        { success: false, error: 'Access denied.' },
        { status: 403 }
      );
    }

    const comments = serverDb.getComments(ticket.id, isAdmin);

    return NextResponse.json({
      success: true,
      comments,
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return NextResponse.json(
        { success: false, error: 'Access denied.' },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve comments.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const authCtx = await resolveServerAuthContext(req);

    if (!authCtx.user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Authentication session required.' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { comment, isInternalOnly } = body as {
      comment?: string;
      isInternalOnly?: boolean;
    };

    if (!comment || typeof comment !== 'string' || comment.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: 'Comment content cannot be empty.' },
        { status: 400 }
      );
    }

    if (authCtx.isSupabaseSession && authCtx.supabase) {
      const created = await addSupabaseComment(
        authCtx.supabase,
        authCtx.user,
        id,
        comment,
        Boolean(isInternalOnly)
      );
      return NextResponse.json({
        success: true,
        comment: created,
        message: 'Comment added to ticket log.',
      });
    }

    const ticket = serverDb.getProblemById(id);
    if (!ticket) {
      return NextResponse.json(
        { success: false, error: 'Ticket not found.' },
        { status: 404 }
      );
    }

    const isAdmin = isAdminRole(authCtx.user.role);
    const isReporter =
      ticket.reporterId === authCtx.user.id ||
      ticket.reporterEmail.toLowerCase() === authCtx.user.email.toLowerCase();

    if (!isReporter && !isAdmin) {
      return NextResponse.json(
        { success: false, error: 'Access denied to comment on this ticket.' },
        { status: 403 }
      );
    }

    const newComment = serverDb.addComment({
      problemId: ticket.id,
      userId: authCtx.user.id,
      userName: authCtx.user.fullName,
      userRole: authCtx.user.role,
      comment: comment.trim(),
      isInternalOnly: Boolean(isInternalOnly) && isAdmin,
    });

    return NextResponse.json({
      success: true,
      comment: newComment,
      message: 'Comment added to ticket log.',
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return NextResponse.json(
        { success: false, error: 'Access denied to comment on this ticket.' },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { success: false, error: 'Failed to post comment.' },
      { status: 500 }
    );
  }
}
