// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE REPORTER CONFIRMATION ENFORCEMENT
// Non-Negotiable Rule: ONLY the original reporter can mark CONFIRMED or REOPENED.
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { resolveServerAuthContext } from '@/lib/auth-server';
import { serverDb } from '@/lib/server-db';
import { hasSupabaseConfig } from '@/lib/supabase/config';
import { createSupabaseServiceClient } from '@/lib/supabase/server';
import { confirmSupabaseProblem } from '@/lib/supabase/service';

export async function POST(req: NextRequest) {
  try {
    const authCtx = await resolveServerAuthContext(req);
    if (!authCtx.user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Authentication session required.' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { ticketId, isSatisfied, feedback } = body as {
      ticketId?: string;
      isSatisfied?: boolean;
      feedback?: string;
    };

    if (!ticketId) {
      return NextResponse.json(
        { success: false, error: 'Ticket ID is required.' },
        { status: 400 }
      );
    }

    const supabaseClient = authCtx.supabase || createSupabaseServiceClient();
    if (hasSupabaseConfig() && supabaseClient && (authCtx.isSupabaseSession || createSupabaseServiceClient())) {
      const updated = await confirmSupabaseProblem(
        supabaseClient,
        authCtx.user,
        ticketId,
        Boolean(isSatisfied),
        typeof feedback === 'string' ? feedback : ''
      );

      return NextResponse.json({
        success: true,
        ticket: updated,
        status: updated.status,
        resolutionStatus: updated.resolutionStatus,
        reporterConfirmation: updated.reporterConfirmation,
        message: isSatisfied
          ? 'Resolution verified. Ticket is now CONFIRMED.'
          : 'Ticket reopened for administrative follow-up.',
      });
    }

    const ticket = serverDb.getProblemById(ticketId);
    if (!ticket) {
      return NextResponse.json(
        { success: false, error: 'Problem ticket not found.' },
        { status: 404 }
      );
    }

    const isOriginalReporter =
      ticket.reporterId === authCtx.user.id ||
      ticket.reporterEmail.toLowerCase().trim() ===
        authCtx.user.email.toLowerCase().trim();

    if (!isOriginalReporter) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Security violation: Only the original ticket reporter can confirm or reopen resolution.',
        },
        { status: 403 }
      );
    }

    const result = serverDb.submitReporterConfirmation(
      ticket.id,
      Boolean(isSatisfied),
      typeof feedback === 'string' ? feedback.trim() : '',
      {
        id: authCtx.user.id,
        email: authCtx.user.email,
        fullName: authCtx.user.fullName,
        role: authCtx.user.role,
      }
    );

    if (!result.success || !result.ticket) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || 'Failed to submit reporter confirmation.',
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      ticket: result.ticket,
      status: result.ticket.status,
      reporterConfirmation: result.ticket.reporterConfirmation,
      message: isSatisfied
        ? 'Resolution verified. Ticket is now CONFIRMED.'
        : 'Ticket reopened for administrative review.',
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Server error processing reporter confirmation.';
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
