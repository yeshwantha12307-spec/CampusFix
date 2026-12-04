// ==============================================================================
// CAMPUSFIX AI — ASSET MANAGEMENT & AUDIT API
// Enforces ADMIN-only mutation policies
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { resolveServerAuthContext } from '@/lib/auth-server';
import { isAdminRole } from '@/lib/auth';
import { serverDb } from '@/lib/server-db';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { hasSupabaseConfig } from '@/lib/supabase/config';
import { fetchSupabaseReferenceData } from '@/lib/supabase/service';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const locationId = searchParams.get('locationId') || undefined;

    if (hasSupabaseConfig()) {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        const refs = await fetchSupabaseReferenceData(supabase);
        const filtered = locationId
          ? refs.assets.filter((a) => a.locationId === locationId)
          : refs.assets;
        return NextResponse.json({
          success: true,
          assets: filtered,
          count: filtered.length,
        });
      }
    }

    const assets = serverDb.getAssets(locationId);

    return NextResponse.json({
      success: true,
      assets,
      count: assets.length,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve campus assets.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const authCtx = await resolveServerAuthContext(req);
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
          error:
            'Access denied: Only administrators can register or modify assets.',
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { name, assetCode, locationId, assetType, status, notes } = body;

    if (!name || !locationId) {
      return NextResponse.json(
        { success: false, error: 'Asset name and location are required.' },
        { status: 400 }
      );
    }

    if (authCtx.isSupabaseSession && authCtx.supabase) {
      const { data: inserted, error } = await authCtx.supabase
        .from('assets')
        .insert({
          name: name.trim(),
          asset_code: assetCode ? assetCode.trim() : null,
          location_id: locationId,
          asset_type: assetType || 'COMPUTER',
          status: status || 'OPERATIONAL',
          notes: notes ? notes.trim() : null,
        })
        .select('*')
        .single();

      if (!error && inserted) {
        return NextResponse.json({
          success: true,
          asset: inserted,
          message: 'Asset provisioned successfully.',
        });
      }
    }

    const newAsset = serverDb.createAsset(
      {
        name: name.trim(),
        assetCode: assetCode ? assetCode.trim() : undefined,
        locationId,
        assetType: assetType || 'COMPUTER',
        status: status || 'OPERATIONAL',
        notes: notes ? notes.trim() : undefined,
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
      asset: newAsset,
      message: 'Asset provisioned successfully.',
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to create asset.' },
      { status: 500 }
    );
  }
}
