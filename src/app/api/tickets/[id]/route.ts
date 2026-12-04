// ==============================================================================
// CAMPUSFIX AI — INDIVIDUAL TICKET ACCESS & ADMIN TRANSITION CONTROL API
// Strictly enforces 2-Portal RBAC & Mandatory After-Work Proof Before Verification
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { resolveServerAuthContext } from '@/lib/auth-server';
import { isAdminRole } from '@/lib/auth';
import { serverDb } from '@/lib/server-db';
import {
  attachSupabaseComplaintPhoto,
  getSupabaseProblemDetail,
  transitionSupabaseProblem,
} from '@/lib/supabase/service';

interface RouteContext {
  params: Promise<{ id: string }>;
}

// GET /api/tickets/[id]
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
      try {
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
          ticket: detail.ticket,
          history: detail.history,
          comments: detail.comments,
        });
      } catch (err) {
        if (err instanceof Error && err.message === 'FORBIDDEN') {
          return NextResponse.json(
            {
              success: false,
              error: 'Access denied: You do not have permission to view this ticket.',
            },
            { status: 403 }
          );
        }
        throw err;
      }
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
        {
          success: false,
          error: 'Access denied: You do not have permission to view this ticket.',
        },
        { status: 403 }
      );
    }

    const history = serverDb.getStatusHistory(ticket.id);
    const comments = serverDb.getComments(ticket.id, isAdmin);

    return NextResponse.json({
      success: true,
      ticket,
      history,
      comments,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve ticket.' },
      { status: 500 }
    );
  }
}

// PATCH /api/tickets/[id]
export async function PATCH(req: NextRequest, context: RouteContext) {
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
    const {
      action,
      status,
      resolutionNotes,
      resolutionProofUrl,
      severity,
      photoUrl,
    } = body;

    // Reporter or Admin attaching an initial 'before' complaint photo right after ticket creation
    if (action === 'ATTACH_PHOTO') {
      if (!photoUrl || typeof photoUrl !== 'string' || !photoUrl.trim()) {
        return NextResponse.json(
          { success: false, error: 'Photo URL or storage path is required.' },
          { status: 400 }
        );
      }

      if (authCtx.isSupabaseSession && authCtx.supabase) {
        try {
          const updated = await attachSupabaseComplaintPhoto(
            authCtx.supabase,
            authCtx.user,
            id,
            photoUrl.trim()
          );
          return NextResponse.json({
            success: true,
            ticket: updated,
            message: 'Complaint evidence photo attached cleanly.',
          });
        } catch (err) {
          if (err instanceof Error && err.message === 'FORBIDDEN') {
            return NextResponse.json(
              {
                success: false,
                error: 'Forbidden. You can only attach photos to your own complaint.',
              },
              { status: 403 }
            );
          }
          throw err;
        }
      }

      const fallbackTicket = serverDb.getProblemById(id);
      if (!fallbackTicket) {
        return NextResponse.json(
          { success: false, error: 'Ticket not found.' },
          { status: 404 }
        );
      }
      const isOwner =
        fallbackTicket.reporterId === authCtx.user.id ||
        fallbackTicket.reporterEmail.toLowerCase() ===
          authCtx.user.email.toLowerCase();
      if (!isOwner && !isAdminRole(authCtx.user.role)) {
        return NextResponse.json(
          {
            success: false,
            error: 'Forbidden. You can only attach photos to your own complaint.',
          },
          { status: 403 }
        );
      }
      const updatedFallback = serverDb.updateProblem(
        fallbackTicket.id,
        { photoUrl: photoUrl.trim() },
        {
          id: authCtx.user.id,
          email: authCtx.user.email,
          fullName: authCtx.user.fullName,
          role: authCtx.user.role,
        }
      );
      return NextResponse.json({
        success: true,
        ticket: updatedFallback,
        message: 'Complaint evidence photo attached cleanly.',
      });
    }

    const isAdmin = isAdminRole(authCtx.user.role);
    if (!isAdmin) {
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden. Only administrators may transition ticket operational status.',
        },
        { status: 403 }
      );
    }

    // Prohibit direct closure via PATCH (must pass through reporter verification)
    if (status === 'CLOSED' || status === 'CONFIRMED' || action === 'CLOSE') {
      return NextResponse.json(
        {
          success: false,
          error:
            'Security violation: Tickets cannot be closed directly by administrators. Closure requires reporter confirmation.',
        },
        { status: 403 }
      );
    }

    const isResolveAction =
      action === 'MARK_RESOLVED' ||
      status === 'AWAITING_CONFIRMATION' ||
      status === 'RESOLVED_BY_STAFF';

    const isStartWorkAction =
      action === 'START_WORK' || status === 'IN_PROGRESS';

    if (isResolveAction) {
      if (
        !resolutionNotes ||
        typeof resolutionNotes !== 'string' ||
        resolutionNotes.trim().length < 5
      ) {
        return NextResponse.json(
          {
            success: false,
            error: 'Mandatory resolution notes (minimum 5 characters) are required.',
          },
          { status: 400 }
        );
      }

      if (
        !resolutionProofUrl ||
        typeof resolutionProofUrl !== 'string' ||
        !resolutionProofUrl.trim()
      ) {
        return NextResponse.json(
          {
            success: false,
            error:
              'Mandatory after-work evidence photo is required before marking resolved.',
          },
          { status: 400 }
        );
      }
    }

    if (authCtx.isSupabaseSession && authCtx.supabase) {
      const updated = await transitionSupabaseProblem(
        authCtx.supabase,
        authCtx.user,
        id,
        {
          action: isResolveAction
            ? 'MARK_RESOLVED'
            : isStartWorkAction
            ? 'START_WORK'
            : 'UPDATE',
          status,
          resolutionNotes,
          resolutionProofUrl,
          severity,
        }
      );

      return NextResponse.json({
        success: true,
        ticket: updated,
        message: isResolveAction
          ? 'Resolution proof uploaded. Ticket is now Awaiting Reporter Confirmation.'
          : 'Ticket status updated to IN_PROGRESS.',
      });
    }

    const ticket = serverDb.getProblemById(id);
    if (!ticket) {
      return NextResponse.json(
        { success: false, error: 'Ticket not found.' },
        { status: 404 }
      );
    }

    if (isResolveAction) {
      const updated = serverDb.markResolvedByStaff(
        ticket.id,
        resolutionNotes.trim(),
        resolutionProofUrl.trim(),
        {
          id: authCtx.user.id,
          email: authCtx.user.email,
          fullName: authCtx.user.fullName,
          role: 'ADMIN',
        }
      );

      return NextResponse.json({
        success: true,
        ticket: updated,
        message:
          'Resolution proof uploaded. Ticket is now Awaiting Reporter Confirmation.',
      });
    }

    if (isStartWorkAction) {
      const updated = serverDb.updateProblem(
        ticket.id,
        {
          status: 'IN_PROGRESS',
          resolutionStatus: 'IN_PROGRESS',
          assignedStaffId: authCtx.user.id,
          assignedStaffName: authCtx.user.fullName,
        },
        {
          id: authCtx.user.id,
          email: authCtx.user.email,
          fullName: authCtx.user.fullName,
          role: 'ADMIN',
        }
      );
      serverDb.addStatusHistory({
        problemId: ticket.id,
        ticketId: ticket.ticketId,
        previousStatus: ticket.status,
        newStatus: 'IN_PROGRESS',
        changedByUserId: authCtx.user.id,
        changedByName: authCtx.user.fullName,
        changedByRole: 'ADMIN',
        note: `Admin (${authCtx.user.fullName}) started work on complaint.`,
      });

      return NextResponse.json({
        success: true,
        ticket: updated,
        message: 'Ticket status updated to IN_PROGRESS.',
      });
    }

    const updated = serverDb.updateProblem(
      ticket.id,
      {
        ...(severity ? { severity } : {}),
        ...(status && status !== 'CLOSED' && status !== 'CONFIRMED'
          ? { status }
          : {}),
      },
      {
        id: authCtx.user.id,
        email: authCtx.user.email,
        fullName: authCtx.user.fullName,
        role: 'ADMIN',
      }
    );

    return NextResponse.json({
      success: true,
      ticket: updated,
      message: 'Ticket updated successfully by administrator.',
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to update ticket.';
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
