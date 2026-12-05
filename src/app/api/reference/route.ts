// ==============================================================================
// CAMPUSFIX AI — REFERENCE DATA API (LOCATIONS, CATEGORIES, TYPES, TEAMS, ASSETS)
// Pulls live UUID-backed campus metadata from Supabase when configured
// ==============================================================================

import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { hasSupabaseConfig } from '@/lib/supabase/config';
import { fetchSupabaseReferenceData } from '@/lib/supabase/service';
import {
  INITIAL_CATEGORIES,
  INITIAL_FLOORS,
  INITIAL_LOCATIONS,
  INITIAL_PROBLEM_TYPES,
  INITIAL_RESPONSIBLE_TEAMS,
  INITIAL_ROUTING_RULES,
} from '@/lib/constants';
import { serverDb } from '@/lib/server-db';

export async function GET() {
  try {
    if (hasSupabaseConfig()) {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        const bundle = await fetchSupabaseReferenceData(supabase);
        return NextResponse.json({
          success: true,
          ...bundle,
        });
      }
    }

    return NextResponse.json({
      success: true,
      floors: INITIAL_FLOORS,
      locations: INITIAL_LOCATIONS,
      categories: INITIAL_CATEGORIES,
      problemTypes: INITIAL_PROBLEM_TYPES,
      responsibleTeams: INITIAL_RESPONSIBLE_TEAMS,
      routingRules: INITIAL_ROUTING_RULES,
      assets: serverDb.getAssets(),
    });
  } catch {
    return NextResponse.json({
      success: true,
      floors: INITIAL_FLOORS,
      locations: INITIAL_LOCATIONS,
      categories: INITIAL_CATEGORIES,
      problemTypes: INITIAL_PROBLEM_TYPES,
      responsibleTeams: INITIAL_RESPONSIBLE_TEAMS,
      routingRules: INITIAL_ROUTING_RULES,
      assets: serverDb.getAssets(),
    });
  }
}
