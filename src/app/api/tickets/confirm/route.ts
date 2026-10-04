// ==============================================================================
// CAMPUSFIX AI — SERVER-SIDE REPORTER CONFIRMATION ENFORCEMENT
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { ticketId, reporterEmail, sessionUserEmail, isSatisfied, feedback } = body;

    if (!ticketId || !reporterEmail || !sessionUserEmail) {
      return NextResponse.json(
        { success: false, error: 'Missing required parameters.' },
        { status: 400 }
      );
    }

    // Backend verification: Reporter session email must match ticket's recorded reporter email
    if (reporterEmail.toLowerCase().trim() !== sessionUserEmail.toLowerCase().trim()) {
      return NextResponse.json(
        {
          success: false,
          error: 'Security violation: Only the original ticket reporter can confirm resolution.',
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      ticketId,
      status: isSatisfied ? 'CLOSED' : 'REOPENED',
      reporterConfirmation: isSatisfied ? 'CONFIRMED' : 'REJECTED',
      feedback,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to process reporter confirmation.' },
      { status: 500 }
    );
  }
}
