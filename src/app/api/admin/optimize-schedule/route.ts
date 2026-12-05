// ==============================================================================
// CAMPUSFIX AI — ADMIN GENETIC ALGORITHM DISPATCH SCHEDULER API
// POST /api/admin/optimize-schedule
// Restricted strictly to verified ADMIN users; optimizes all active pending tickets
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { resolveServerAuthContext } from '@/lib/auth-server';
import { isAdminRole } from '@/lib/auth';
import { serverDb } from '@/lib/server-db';
import type { ProblemTicket } from '@/types';
import {
  DEFAULT_MAMCET_TECHNICIANS,
  GaOptimizerOptions,
  isActivePendingStatus,
  optimizeDispatchScheduleGA,
  TechnicianSlot,
  toSchedulableTicket,
} from '@/lib/scheduler/geneticScheduler';
import { createSupabaseServiceClient } from '@/lib/supabase/server';
import { listSupabaseProblems } from '@/lib/supabase/service';

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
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

    if (!isAdminRole(authCtx.user.role)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden. Only IT Administrators may run batch dispatch optimization.',
        },
        { status: 403 }
      );
    }

    let options: GaOptimizerOptions = {};
    try {
      const body = (await req.json()) as Partial<GaOptimizerOptions>;
      if (body && typeof body === 'object') {
        options = {
          populationSize:
            typeof body.populationSize === 'number' ? body.populationSize : 40,
          generations: typeof body.generations === 'number' ? body.generations : 60,
          mutationRate:
            typeof body.mutationRate === 'number' ? body.mutationRate : undefined,
          crossoverRate:
            typeof body.crossoverRate === 'number' ? body.crossoverRate : undefined,
          seed: typeof body.seed === 'number' ? body.seed : undefined,
        };
      }
    } catch {
      // Optional JSON body — defaults apply cleanly
    }

    let rawProblems: ProblemTicket[] = [];
    let technicians: TechnicianSlot[] = [...DEFAULT_MAMCET_TECHNICIANS];

    if (authCtx.isSupabaseSession && authCtx.supabase) {
      rawProblems = await listSupabaseProblems(authCtx.supabase, authCtx.user);

      // Optionally enrich technician slots from DB staff profiles when present
      try {
        const dbClient = createSupabaseServiceClient() || authCtx.supabase;
        const [staffRes, teamsRes] = await Promise.all([
          dbClient
            .from('users')
            .select('id, full_name, role, responsible_team_id')
            .in('role', ['RESPONSIBLE_STAFF', 'TECHNICIAN']),
          dbClient.from('responsible_teams').select('id, name, description'),
        ]);

        const staffRows = (staffRes.data || []) as Array<Record<string, unknown>>;
        const teamRows = (teamsRes.data || []) as Array<Record<string, unknown>>;
        const teamNameMap = new Map(
          teamRows.map((t) => [String(t.id), String(t.name || 'Technical Support')])
        );

        if (staffRows.length >= 2) {
          technicians = staffRows.map((row) => {
            const teamName = row.responsible_team_id
              ? teamNameMap.get(String(row.responsible_team_id)) || 'Technical Support'
              : 'IT Technical Support';
            const matchedDefault = DEFAULT_MAMCET_TECHNICIANS.find((d) =>
              d.teamName.toLowerCase().includes(teamName.toLowerCase()) ||
              teamName.toLowerCase().includes(d.teamName.toLowerCase())
            );
            return {
              id: String(row.id),
              name: String(row.full_name || 'Campus Technician'),
              teamName,
              specialtyCategories:
                matchedDefault?.specialtyCategories || ['Computer & Peripherals'],
              currentLoad: 0,
            };
          });
        }
      } catch {
        // Use institutional technician roster cleanly
      }
    } else {
      rawProblems = serverDb.getProblems();
    }

    const activePendingTickets = rawProblems
      .filter((t) => isActivePendingStatus(t.status))
      .map(toSchedulableTicket);

    const schedule = optimizeDispatchScheduleGA(
      activePendingTickets,
      technicians,
      options
    );
    const durationMs = Number((performance.now() - startedAt).toFixed(2));

    return NextResponse.json({
      success: true,
      schedule,
      durationMs,
      activeTicketCount: activePendingTickets.length,
      technicianCount: technicians.length,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Failed to optimize technician dispatch schedule.';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
