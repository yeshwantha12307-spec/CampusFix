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
  INITIAL_LOCATIONS,
  INITIAL_PROBLEM_TYPES,
  INITIAL_RESPONSIBLE_TEAMS,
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
      locations: INITIAL_LOCATIONS,
      categories: INITIAL_CATEGORIES,
      problemTypes: INITIAL_PROBLEM_TYPES,
      responsibleTeams: INITIAL_RESPONSIBLE_TEAMS,
      assets: serverDb.getAssets(),
    });
  } catch {
    return NextResponse.json({
      success: true,
      locations: INITIAL_LOCATIONS,
      categories: INITIAL_CATEGORIES,
      problemTypes: INITIAL_PROBLEM_TYPES,
      responsibleTeams: INITIAL_RESPONSIBLE_TEAMS,
      assets: serverDb.getAssets(),
    });
  }
}
