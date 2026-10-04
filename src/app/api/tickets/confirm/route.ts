// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE REPORTER CONFIRMATION ENFORCEMENT
// Non-Negotiable Business Rule: ONLY the original reporter can confirm resolution.
// Admins, technicians, and other users CANNOT confirm or close tickets.
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/session';
import { serverDb } from '@/lib/server-db';

export async function POST(req: NextRequest) {
  try {
    // 1. Mandatory Authenticated Session Check
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Authentication session required.' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { ticketId, isSatisfied, feedback } = body;

    if (!ticketId) {
      return NextResponse.json(
        { success: false, error: 'Ticket ID is required.' },
        { status: 400 }
      );
    }

    // 2. Fetch Ticket from Authoritative Server Database
    const ticket = serverDb.getProblemById(ticketId);
    if (!ticket) {
      return NextResponse.json(
        { success: false, error: 'Problem ticket not found.' },
        { status: 404 }
      );
    }

    // 3. NON-NEGOTIABLE BACKEND VERIFICATION (Requirement 9):
    // Authenticated session user MUST match the original ticket reporter.
    const isOriginalReporter =
      ticket.reporterId === session.userId ||
      ticket.reporterEmail.toLowerCase().trim() === session.email.toLowerCase().trim();

    if (!isOriginalReporter) {
      return NextResponse.json(
        {
          success: false,
          error: 'Security violation: Only the original ticket reporter can confirm resolution. Administrators and staff cannot confirm or close on behalf of the reporter.',
        },
        { status: 403 }
      );
    }

    // 4. Submit Reporter Verification (Closure or Reopen)
    const result = serverDb.submitReporterConfirmation(
      ticket.id,
      Boolean(isSatisfied),
      typeof feedback === 'string' ? feedback.trim() : '',
      {
        id: session.userId,
        email: session.email,
        fullName: session.fullName,
        role: session.role,
      }
    );

    if (!result.success || !result.ticket) {
      return NextResponse.json(
        { success: false, error: result.error || 'Failed to submit reporter confirmation.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      ticket: result.ticket,
      status: result.ticket.status,
      reporterConfirmation: result.ticket.reporterConfirmation,
      message: isSatisfied
        ? 'Resolution confirmed. Ticket officially closed.'
        : 'Ticket reopened for administrative review.',
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Server error processing reporter confirmation.' },
      { status: 500 }
    );
  }
}
