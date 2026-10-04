// ==============================================================================
// CAMPUSFIX AI — ASSET MANAGEMENT & AUDIT API
// Enforces admin-only mutation policies (Section 5 & 11)
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/session';
import { serverDb } from '@/lib/server-db';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const locationId = searchParams.get('locationId') || undefined;

    const assets = serverDb.getAssets(locationId);

    return NextResponse.json({
      success: true,
      assets,
      count: assets.length,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve campus assets.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Authentication session required.' },
        { status: 401 }
      );
    }

    if (session.role !== 'IT_ADMIN' && session.role !== 'SUPER_ADMIN') {
      return NextResponse.json(
        { success: false, error: 'Access denied: Only IT administrators can register or modify assets.' },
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
        id: session.userId,
        email: session.email,
        fullName: session.fullName,
        role: session.role,
      }
    );

    return NextResponse.json({
      success: true,
      asset: newAsset,
      message: 'Asset provisioned successfully.',
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to create asset.' },
      { status: 500 }
    );
  }
}
