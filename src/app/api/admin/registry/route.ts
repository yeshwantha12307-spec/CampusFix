// ==============================================================================
// CAMPUSFIX AI — ADMIN CAMPUS REGISTRY & IN-CHARGE ROUTING API
// Strictly restricted to ADMIN users (GET, POST, PATCH, soft DELETE)
// Reuses: floors, locations, assets, responsible_teams, problem_categories, routing_rules
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { resolveServerAuthContext } from '@/lib/auth-server';
import { isAdminRole, isConfiguredAdminEmail } from '@/lib/auth';
import { hasSupabaseConfig } from '@/lib/supabase/config';
import { createSupabaseServiceClient } from '@/lib/supabase/server';
import {
  fetchSupabaseReferenceData,
  packTeamDescription,
  unpackTeamDescription,
} from '@/lib/supabase/service';
import { serverDb } from '@/lib/server-db';
import {
  INITIAL_FLOORS,
  INITIAL_LOCATIONS,
  INITIAL_RESPONSIBLE_TEAMS,
} from '@/lib/constants';
import {
  CampusAsset,
  LocationItem,
  LocationType,
  ResponsibleTeam,
  RoutingRule,
  SeverityLevel,
  User,
} from '@/types';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_LOCATION_TYPES = new Set<LocationType>([
  'LAB',
  'CLASSROOM',
  'RESTROOM',
  'HANDWASH',
  'STAIRCASE_COMMON',
  'OFFICE',
  'SERVER_ROOM',
]);

const VALID_ASSET_STATUSES = new Set<CampusAsset['status']>([
  'OPERATIONAL',
  'NEEDS_MAINTENANCE',
  'OUT_OF_SERVICE',
  'RETIRED',
]);

type ResourceType = 'location' | 'asset' | 'team' | 'routing_rule';

function isUuid(val?: string | null): val is string {
  return Boolean(val && UUID_REGEX.test(val.trim()));
}

function normalizeResourceType(raw: unknown): ResourceType | null {
  const clean = String(raw || '').trim().toLowerCase();
  if (clean === 'location' || clean === 'locations' || clean === 'room') {
    return 'location';
  }
  if (clean === 'asset' || clean === 'assets') {
    return 'asset';
  }
  if (
    clean === 'team' ||
    clean === 'teams' ||
    clean === 'responsible_team' ||
    clean === 'responsible_teams'
  ) {
    return 'team';
  }
  if (
    clean === 'routing_rule' ||
    clean === 'routing_rules' ||
    clean === 'rule' ||
    clean === 'rules'
  ) {
    return 'routing_rule';
  }
  return null;
}

function normalizeLocationType(
  raw: unknown,
  fallback: LocationType = 'CLASSROOM'
): LocationType {
  const upper = String(raw || '').trim().toUpperCase() as LocationType;
  return VALID_LOCATION_TYPES.has(upper) ? upper : fallback;
}

function normalizeAssetStatus(
  raw: unknown,
  fallback: CampusAsset['status'] = 'OPERATIONAL'
): CampusAsset['status'] {
  const upper = String(raw || '').trim().toUpperCase() as CampusAsset['status'];
  return VALID_ASSET_STATUSES.has(upper) ? upper : fallback;
}

function buildAssetsByLocation(assets: CampusAsset[]): Record<string, CampusAsset[]> {
  const grouped: Record<string, CampusAsset[]> = {};
  for (const asset of assets) {
    const key = asset.locationId || 'unassigned';
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(asset);
  }
  return grouped;
}

function buildTeamCode(name: string, explicitCode?: unknown): string {
  const raw = typeof explicitCode === 'string' && explicitCode.trim()
    ? explicitCode.trim()
    : name;
  const normalized = raw
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  return normalized || `TEAM_${Date.now().toString(36).toUpperCase()}`;
}

async function authorizeAdmin(req: NextRequest): Promise<
  | {
      ok: true;
      user: User;
      db: SupabaseClient | null;
      useSupabase: boolean;
    }
  | {
      ok: false;
      response: NextResponse;
    }
> {
  const authCtx = await resolveServerAuthContext(req);
  if (!authCtx.user) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Unauthorized. Sign in with your Administrator account.' },
        { status: 401 }
      ),
    };
  }

  if (
    !isAdminRole(authCtx.user.role) &&
    !isConfiguredAdminEmail(authCtx.user.email)
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error:
            'Access denied: Strictly restricted to authorized CampusFix Administrators.',
        },
        { status: 403 }
      ),
    };
  }

  const serviceClient = hasSupabaseConfig() ? createSupabaseServiceClient() : null;
  const db = hasSupabaseConfig()
    ? serviceClient || authCtx.supabase
    : null;

  return {
    ok: true,
    user: authCtx.user,
    db,
    useSupabase: Boolean(hasSupabaseConfig() && db),
  };
}

function getMutationDb(fallbackDb: SupabaseClient): SupabaseClient {
  return createSupabaseServiceClient() || fallbackDb;
}

function formatMutationError(
  error: { message?: string; code?: string } | null | undefined,
  fallbackMessage: string
): string {
  const msg = (error?.message || '').trim();
  if (
    error?.code === '42501' ||
    msg.toLowerCase().includes('row-level security')
  ) {
    return 'Permission policy blocked database write. Ensure SUPABASE_SERVICE_ROLE_KEY is configured on the server or that this Admin user holds role IT_ADMIN.';
  }
  if (error?.code === '23505') {
    return 'A record with this unique code or identifier already exists.';
  }
  return msg || fallbackMessage;
}

async function resolveCollegeId(db: SupabaseClient): Promise<string | null> {
  const { data } = await db
    .from('colleges')
    .select('id')
    .limit(1)
    .maybeSingle();
  return data?.id ? String(data.id) : null;
}

async function resolveFloorId(
  db: SupabaseClient,
  rawFloorId: string
): Promise<string | null> {
  if (isUuid(rawFloorId)) return rawFloorId;

  const targetNum =
    rawFloorId === 'floor-1' || rawFloorId === '1'
      ? 1
      : rawFloorId === 'floor-g' || rawFloorId === '0'
        ? 0
        : null;

  const { data: floors } = await db
    .from('floors')
    .select('id, floor_number')
    .order('floor_number');
  if (!floors || floors.length === 0) return null;

  if (targetNum !== null) {
    const matched = floors.find((f) => Number(f.floor_number) === targetNum);
    if (matched?.id) return String(matched.id);
  }

  return String(floors[0].id);
}

async function resolveLocationId(
  db: SupabaseClient,
  rawLocationId: string
): Promise<string | null> {
  const clean = String(rawLocationId || '').trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  if (isUuid(clean)) return clean;
  const { data: locs } = await db
    .from('locations')
    .select('id, name, room_number')
    .order('name');
  if (!locs || locs.length === 0) return null;

  const matched = locs.find(
    (l) =>
      String(l.name || '').toLowerCase() === lower ||
      String(l.room_number || '').toLowerCase() === lower
  );
  return matched?.id ? String(matched.id) : null;
}

async function recordAuditLog(
  db: SupabaseClient | null,
  user: User,
  action: string,
  resourceType: string,
  resourceId: string,
  details: Record<string, unknown>
): Promise<void> {
  if (!db) {
    try {
      serverDb.addAuditLog({
        userId: user.id,
        userEmail: user.email,
        action,
        resourceType,
        resourceId,
        details,
      });
    } catch {
      // Non-fatal fallback audit log error
    }
    return;
  }

  try {
    const auditClient = createSupabaseServiceClient() || db;
    const { error } = await auditClient.from('audit_logs').insert({
      user_id: isUuid(user.id) ? user.id : null,
      user_email: user.email,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      details,
    });
    if (error) {
      console.warn('[api/admin/registry] Non-fatal audit log warning:', error.message);
    }
  } catch (err) {
    console.warn(
      '[api/admin/registry] Non-fatal audit log error:',
      err instanceof Error ? err.message : err
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeAdmin(req);
    if (!auth.ok) return auth.response;

    if (auth.useSupabase && auth.db) {
      const bundle = await fetchSupabaseReferenceData(auth.db, {
        includeInactive: true,
      });

      return NextResponse.json({
        success: true,
        floors: bundle.floors,
        buildings: bundle.buildings,
        locations: bundle.locations,
        assets: bundle.assets,
        assetsByLocation: buildAssetsByLocation(bundle.assets),
        responsibleTeams: bundle.responsibleTeams,
        categories: bundle.categories,
        routingRules: bundle.routingRules,
      });
    }

    const floors = serverDb.getFloors();
    const locations = serverDb.getLocations(true);
    const assets = serverDb.getAssets(undefined, true);
    const responsibleTeams = serverDb.getResponsibleTeams(true);
    const categories = serverDb.getCategories();
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const teamMap = new Map(responsibleTeams.map((t) => [t.id, t]));
    const routingRules = serverDb.getRoutingRules(true).map((r) => {
      const cat = r.categoryId ? catMap.get(r.categoryId) : undefined;
      const team = teamMap.get(r.responsibleTeamId);
      return {
        ...r,
        categoryName: cat?.name,
        categorySlug: cat?.slug,
        teamName: team?.name,
        teamCode: team?.code,
      };
    });

    return NextResponse.json({
      success: true,
      floors,
      locations,
      assets,
      assetsByLocation: buildAssetsByLocation(assets),
      responsibleTeams,
      categories,
      routingRules,
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? `Failed to fetch campus registry: ${err.message}`
            : 'Failed to fetch campus registry.',
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authorizeAdmin(req);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as Record<string, unknown>;
    const resourceType = normalizeResourceType(
      body.resourceType ?? body.resource_type ?? body.type
    );

    if (!resourceType) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Valid resourceType is required (location, asset, team, routing_rule).',
        },
        { status: 400 }
      );
    }

    if (auth.useSupabase && auth.db) {
      const db = getMutationDb(auth.db);

      if (resourceType === 'location') {
        const name = String(body.name || '').trim();
        const rawFloorId = String(body.floor_id ?? body.floorId ?? '').trim();
        if (!name || !rawFloorId) {
          return NextResponse.json(
            { success: false, error: 'Room name and floor are required.' },
            { status: 400 }
          );
        }

        const resolvedFloorId = await resolveFloorId(db, rawFloorId);
        if (!resolvedFloorId) {
          return NextResponse.json(
            { success: false, error: 'Target floor record was not found in database.' },
            { status: 400 }
          );
        }

        const roomCodeRaw = String(
          body.room_code ?? body.roomCode ?? body.room_number ?? body.roomNumber ?? ''
        ).trim();
        const locationType = normalizeLocationType(
          body.location_type ?? body.locationType
        );
        const isActive = body.is_active !== false && body.isActive !== false;
        const departmentIdRaw = String(
          body.department_id ?? body.departmentId ?? ''
        ).trim();

        const { data: inserted, error } = await db
          .from('locations')
          .insert({
            name,
            floor_id: resolvedFloorId,
            department_id: isUuid(departmentIdRaw) ? departmentIdRaw : null,
            location_type: locationType,
            room_number: roomCodeRaw || null,
            is_active: isActive,
          })
          .select('*')
          .single();

        if (error || !inserted) {
          return NextResponse.json(
            {
              success: false,
              error: formatMutationError(error, 'Could not create room location.'),
            },
            { status: 400 }
          );
        }

        const bundle = await fetchSupabaseReferenceData(db, { includeInactive: true });
        const item = bundle.locations.find((l) => l.id === String(inserted.id));

        await recordAuditLog(db, auth.user, 'LOCATION_CREATED', 'LOCATION', String(inserted.id), {
          name,
          locationType,
          roomNumber: roomCodeRaw || null,
        });

        return NextResponse.json({
          success: true,
          resourceType,
          item,
          message: `Room "${name}" added to Campus Registry.`,
        });
      }

      if (resourceType === 'asset') {
        const name = String(body.name || '').trim();
        const rawLocationId = String(body.location_id ?? body.locationId ?? '').trim();
        const locationId = await resolveLocationId(db, rawLocationId);
        if (!name || !locationId) {
          return NextResponse.json(
            {
              success: false,
              error: 'Asset name and valid room location are required.',
            },
            { status: 400 }
          );
        }

        const assetCode = String(body.asset_code ?? body.assetCode ?? '').trim();
        const assetType = String(
          body.asset_type ?? body.assetType ?? 'COMPUTER'
        )
          .trim()
          .toUpperCase();
        const status = normalizeAssetStatus(body.status, 'OPERATIONAL');
        const notes = String(body.notes || '').trim();

        const { data: inserted, error } = await db
          .from('assets')
          .insert({
            name,
            location_id: locationId,
            asset_code: assetCode || null,
            asset_type: assetType,
            status,
            notes: notes || null,
          })
          .select('*')
          .single();

        if (error || !inserted) {
          return NextResponse.json(
            {
              success: false,
              error: formatMutationError(error, 'Could not create room asset.'),
            },
            { status: 400 }
          );
        }

        const bundle = await fetchSupabaseReferenceData(db, { includeInactive: true });
        const item = bundle.assets.find((a) => a.id === String(inserted.id));

        await recordAuditLog(db, auth.user, 'ASSET_CREATED', 'ASSET', String(inserted.id), {
          name,
          locationId,
          assetType,
          status,
        });

        return NextResponse.json({
          success: true,
          resourceType,
          item,
          message: `Asset "${name}" registered successfully.`,
        });
      }

      if (resourceType === 'team') {
        const name = String(body.name || '').trim();
        if (!name) {
          return NextResponse.json(
            { success: false, error: 'Maintenance team name is required.' },
            { status: 400 }
          );
        }

        const collegeId = await resolveCollegeId(db);
        if (!collegeId) {
          return NextResponse.json(
            { success: false, error: 'Institution record (colleges) is not configured.' },
            { status: 400 }
          );
        }

        const explicitCode = body.code;
        let code = buildTeamCode(name, explicitCode);
        const contactEmail = String(
          body.contact_email ?? body.contactEmail ?? ''
        ).trim();
        const leadName = String(body.lead_name ?? body.leadName ?? '').trim();
        const description = String(body.description || '').trim();
        const isActive = body.is_active !== false && body.isActive !== false;

        // Avoid unique collision on auto-generated code if similar team already exists
        if (!explicitCode) {
          const { data: existingWithCode } = await db
            .from('responsible_teams')
            .select('id')
            .eq('college_id', collegeId)
            .eq('code', code)
            .maybeSingle();
          if (existingWithCode) {
            code = `${code.slice(0, 28)}_${Date.now().toString(36).slice(-4).toUpperCase()}`;
          }
        }

        const { data: inserted, error } = await db
          .from('responsible_teams')
          .insert({
            college_id: collegeId,
            name,
            code,
            contact_email: contactEmail || null,
            description: packTeamDescription(description, leadName) || null,
            is_active: isActive,
          })
          .select('*')
          .single();

        if (error || !inserted) {
          return NextResponse.json(
            {
              success: false,
              error: formatMutationError(error, 'Could not create maintenance team.'),
            },
            { status: 400 }
          );
        }

        const unpacked = unpackTeamDescription(inserted.description, inserted.lead_name);
        const item: ResponsibleTeam = {
          id: String(inserted.id),
          name: String(inserted.name),
          code: String(inserted.code),
          contactEmail: String(inserted.contact_email || ''),
          leadName: unpacked.leadName || undefined,
          description: unpacked.description,
          isActive: inserted.is_active !== false,
        };

        await recordAuditLog(
          db,
          auth.user,
          'TEAM_CREATED',
          'RESPONSIBLE_TEAM',
          String(inserted.id),
          { name, code, leadName: leadName || null }
        );

        return NextResponse.json({
          success: true,
          resourceType,
          item,
          message: `Maintenance team "${name}" created.`,
        });
      }

      // routing_rule
      const teamId = String(
        body.responsible_team_id ??
          body.responsibleTeamId ??
          body.team_id ??
          body.teamId ??
          ''
      ).trim();
      if (!isUuid(teamId)) {
        return NextResponse.json(
          { success: false, error: 'Valid Maintenance Team In-Charge is required.' },
          { status: 400 }
        );
      }

      const collegeId = await resolveCollegeId(db);
      if (!collegeId) {
        return NextResponse.json(
          { success: false, error: 'Institution record (colleges) is not configured.' },
          { status: 400 }
        );
      }

      const categoryIdRaw = String(body.category_id ?? body.categoryId ?? '').trim();
      const categoryId = isUuid(categoryIdRaw) ? categoryIdRaw : null;
      const locTypeRaw = String(body.location_type ?? body.locationType ?? '')
        .trim()
        .toUpperCase();
      const locationType =
        locTypeRaw && locTypeRaw !== 'ALL'
          ? normalizeLocationType(locTypeRaw)
          : null;
      const severityRaw = String(body.severity || '').trim().toUpperCase();
      const severity =
        severityRaw && severityRaw !== 'ALL' ? (severityRaw as SeverityLevel) : null;
      const priority = Number.isFinite(Number(body.priority))
        ? Number(body.priority)
        : 95;
      const isActive = body.is_active !== false && body.isActive !== false;

      const bundleBefore = await fetchSupabaseReferenceData(db, { includeInactive: true });
      const catObj = categoryId
        ? bundleBefore.categories.find((c) => c.id === categoryId)
        : undefined;
      const teamObj = bundleBefore.responsibleTeams.find((t) => t.id === teamId);
      const ruleName =
        String(body.name || '').trim() ||
        `${catObj?.name || 'All Categories'} (${locationType || 'All Rooms'}) -> ${
          teamObj?.name || 'Assigned Team'
        }`;

      const { data: inserted, error } = await db
        .from('routing_rules')
        .insert({
          college_id: collegeId,
          name: ruleName,
          category_id: categoryId,
          location_type: locationType,
          severity,
          responsible_team_id: teamId,
          priority,
          is_active: isActive,
        })
        .select('*')
        .single();

      if (error || !inserted) {
        return NextResponse.json(
          {
            success: false,
            error: formatMutationError(error, 'Could not create routing rule.'),
          },
          { status: 400 }
        );
      }

      const item: RoutingRule = {
        id: String(inserted.id),
        name: String(inserted.name),
        categoryId: categoryId || undefined,
        categoryName: catObj?.name,
        categorySlug: catObj?.slug,
        locationType: locationType || undefined,
        severity: severity || undefined,
        responsibleTeamId: teamId,
        teamName: teamObj?.name,
        teamCode: teamObj?.code,
        priority,
        isActive,
      };

      await recordAuditLog(
        db,
        auth.user,
        'ROUTING_RULE_CREATED',
        'ROUTING_RULE',
        String(inserted.id),
        { name: ruleName, categoryId, locationType, teamId, priority }
      );

      return NextResponse.json({
        success: true,
        resourceType,
        item,
        message: `In-Charge mapping "${ruleName}" saved.`,
      });
    }

    // Fallback in-memory ServerDB mode (when Supabase env is not configured)
    if (resourceType === 'location') {
      const name = String(body.name || '').trim();
      const rawFloorId = String(body.floor_id ?? body.floorId ?? 'floor-g').trim();
      if (!name) {
        return NextResponse.json(
          { success: false, error: 'Room name is required.' },
          { status: 400 }
        );
      }
      const floor =
        INITIAL_FLOORS.find((f) => f.id === rawFloorId) || INITIAL_FLOORS[0];
      const item = serverDb.createLocation(
        {
          floorId: floor.id,
          floorName: floor.name,
          floorNumber: floor.floorNumber,
          buildingName: 'IT Block',
          name,
          locationType: normalizeLocationType(body.location_type ?? body.locationType),
          roomNumber:
            String(
              body.room_code ?? body.roomCode ?? body.room_number ?? body.roomNumber ?? ''
            ).trim() || undefined,
          isActive: body.is_active !== false && body.isActive !== false,
        },
        auth.user
      );
      return NextResponse.json({
        success: true,
        resourceType,
        item,
        message: `Room "${name}" added.`,
      });
    }

    if (resourceType === 'asset') {
      const name = String(body.name || '').trim();
      const locationId = String(body.location_id ?? body.locationId ?? '').trim();
      if (!name || !locationId) {
        return NextResponse.json(
          { success: false, error: 'Asset name and room are required.' },
          { status: 400 }
        );
      }
      const loc =
        serverDb.getLocations(true).find((l) => l.id === locationId) ||
        INITIAL_LOCATIONS[0];
      const item = serverDb.createAsset(
        {
          name,
          locationId,
          locationName: loc?.name,
          floorName: loc?.floorName,
          buildingName: loc?.buildingName,
          assetCode:
            String(body.asset_code ?? body.assetCode ?? '').trim() || undefined,
          assetType: String(
            body.asset_type ?? body.assetType ?? 'COMPUTER'
          ).toUpperCase() as CampusAsset['assetType'],
          status: normalizeAssetStatus(body.status, 'OPERATIONAL'),
          notes: String(body.notes || '').trim() || undefined,
        },
        auth.user
      );
      return NextResponse.json({
        success: true,
        resourceType,
        item,
        message: `Asset "${name}" added.`,
      });
    }

    if (resourceType === 'team') {
      const name = String(body.name || '').trim();
      if (!name) {
        return NextResponse.json(
          { success: false, error: 'Team name is required.' },
          { status: 400 }
        );
      }
      const item = serverDb.createTeam(
        {
          name,
          code: buildTeamCode(name, body.code),
          contactEmail: String(body.contact_email ?? body.contactEmail ?? '').trim(),
          leadName:
            String(body.lead_name ?? body.leadName ?? '').trim() || undefined,
          description: String(body.description || '').trim(),
          isActive: body.is_active !== false && body.isActive !== false,
        },
        auth.user
      );
      return NextResponse.json({
        success: true,
        resourceType,
        item,
        message: `Team "${name}" added.`,
      });
    }

    const teamId = String(
      body.responsible_team_id ??
        body.responsibleTeamId ??
        body.team_id ??
        body.teamId ??
        INITIAL_RESPONSIBLE_TEAMS[0].id
    ).trim();
    const categoryId =
      String(body.category_id ?? body.categoryId ?? '').trim() || undefined;
    const locTypeRaw = String(body.location_type ?? body.locationType ?? '')
      .trim()
      .toUpperCase();
    const locationType =
      locTypeRaw && locTypeRaw !== 'ALL'
        ? normalizeLocationType(locTypeRaw)
        : undefined;
    const team = serverDb.getResponsibleTeams(true).find((t) => t.id === teamId);
    const cat = categoryId
      ? serverDb.getCategories().find((c) => c.id === categoryId)
      : undefined;
    const item = serverDb.createRoutingRule(
      {
        name:
          String(body.name || '').trim() ||
          `${cat?.name || 'All Categories'} (${locationType || 'All Rooms'}) -> ${
            team?.name || 'Assigned Team'
          }`,
        categoryId,
        categoryName: cat?.name,
        categorySlug: cat?.slug,
        locationType,
        responsibleTeamId: teamId,
        teamName: team?.name,
        teamCode: team?.code,
        priority: Number.isFinite(Number(body.priority))
          ? Number(body.priority)
          : 95,
        isActive: body.is_active !== false && body.isActive !== false,
      },
      auth.user
    );
    return NextResponse.json({
      success: true,
      resourceType,
      item,
      message: 'In-Charge mapping rule created.',
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? `Failed to create registry entry: ${err.message}`
            : 'Failed to create registry entry.',
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await authorizeAdmin(req);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as Record<string, unknown>;
    const resourceType = normalizeResourceType(
      body.resourceType ?? body.resource_type ?? body.type
    );
    const id = String(body.id || '').trim();

    if (!resourceType || !id) {
      return NextResponse.json(
        { success: false, error: 'resourceType and id are required for updates.' },
        { status: 400 }
      );
    }

    if (auth.useSupabase && auth.db) {
      if (!isUuid(id)) {
        return NextResponse.json(
          {
            success: false,
            error:
              'Static fallback items must first be seeded or created in Supabase before updating.',
          },
          { status: 400 }
        );
      }
      const db = getMutationDb(auth.db);
      const now = new Date().toISOString();

      if (resourceType === 'location') {
        const updates: Record<string, unknown> = { updated_at: now };
        if (typeof body.name === 'string' && body.name.trim()) {
          updates.name = body.name.trim();
        }
        const rawFloorId = body.floor_id ?? body.floorId;
        if (typeof rawFloorId === 'string' && rawFloorId.trim()) {
          const resolvedFloorId = await resolveFloorId(db, rawFloorId.trim());
          if (resolvedFloorId) updates.floor_id = resolvedFloorId;
        }
        const rawLocType = body.location_type ?? body.locationType;
        if (typeof rawLocType === 'string' && rawLocType.trim()) {
          updates.location_type = normalizeLocationType(rawLocType);
        }
        const rawRoomCode =
          body.room_code ?? body.roomCode ?? body.room_number ?? body.roomNumber;
        if (rawRoomCode !== undefined) {
          updates.room_number = String(rawRoomCode || '').trim() || null;
        }
        const rawActive = body.is_active ?? body.isActive;
        if (typeof rawActive === 'boolean') {
          updates.is_active = rawActive;
        }

        const { data: updated, error } = await db
          .from('locations')
          .update(updates)
          .eq('id', id)
          .select('*')
          .single();

        if (error || !updated) {
          return NextResponse.json(
            {
              success: false,
              error: formatMutationError(error, 'Could not update location record.'),
            },
            { status: 400 }
          );
        }

        const bundle = await fetchSupabaseReferenceData(db, { includeInactive: true });
        const item = bundle.locations.find((l) => l.id === String(updated.id));

        await recordAuditLog(db, auth.user, 'LOCATION_UPDATED', 'LOCATION', id, updates);

        return NextResponse.json({
          success: true,
          resourceType,
          item,
          message: `Updated room "${item?.name || id}".`,
        });
      }

      if (resourceType === 'asset') {
        const updates: Record<string, unknown> = { updated_at: now };
        if (typeof body.name === 'string' && body.name.trim()) {
          updates.name = body.name.trim();
        }
        const rawLocId = body.location_id ?? body.locationId;
        if (typeof rawLocId === 'string' && isUuid(rawLocId)) {
          updates.location_id = rawLocId;
        }
        const rawCode = body.asset_code ?? body.assetCode;
        if (rawCode !== undefined) {
          updates.asset_code = String(rawCode || '').trim() || null;
        }
        const rawType = body.asset_type ?? body.assetType;
        if (typeof rawType === 'string' && rawType.trim()) {
          updates.asset_type = rawType.trim().toUpperCase();
        }
        if (body.status !== undefined) {
          updates.status = normalizeAssetStatus(body.status);
        }
        if (body.notes !== undefined) {
          updates.notes = String(body.notes || '').trim() || null;
        }

        const { data: updated, error } = await db
          .from('assets')
          .update(updates)
          .eq('id', id)
          .select('*')
          .single();

        if (error || !updated) {
          return NextResponse.json(
            {
              success: false,
              error: formatMutationError(error, 'Could not update asset record.'),
            },
            { status: 400 }
          );
        }

        const bundle = await fetchSupabaseReferenceData(db, { includeInactive: true });
        const item = bundle.assets.find((a) => a.id === String(updated.id));

        await recordAuditLog(db, auth.user, 'ASSET_UPDATED', 'ASSET', id, updates);

        return NextResponse.json({
          success: true,
          resourceType,
          item,
          message: `Updated asset "${item?.name || id}".`,
        });
      }

      if (resourceType === 'team') {
        const { data: currentTeam } = await db
          .from('responsible_teams')
          .select('*')
          .eq('id', id)
          .maybeSingle();

        if (!currentTeam) {
          return NextResponse.json(
            { success: false, error: 'Maintenance team not found.' },
            { status: 404 }
          );
        }

        const currentUnpacked = unpackTeamDescription(
          currentTeam.description,
          currentTeam.lead_name
        );
        const updates: Record<string, unknown> = {};
        if (typeof body.name === 'string' && body.name.trim()) {
          updates.name = body.name.trim();
        }
        if (typeof body.code === 'string' && body.code.trim()) {
          updates.code = buildTeamCode(body.code.trim(), body.code);
        }
        const rawEmail = body.contact_email ?? body.contactEmail;
        if (rawEmail !== undefined) {
          updates.contact_email = String(rawEmail || '').trim() || null;
        }
        const hasLeadChange =
          body.lead_name !== undefined || body.leadName !== undefined;
        const hasDescChange = body.description !== undefined;
        if (hasLeadChange || hasDescChange) {
          const nextLead = hasLeadChange
            ? String(body.lead_name ?? body.leadName ?? '').trim()
            : currentUnpacked.leadName;
          const nextDesc = hasDescChange
            ? String(body.description || '').trim()
            : currentUnpacked.description;
          updates.description = packTeamDescription(nextDesc, nextLead) || null;
        }
        const rawActive = body.is_active ?? body.isActive;
        if (typeof rawActive === 'boolean') {
          updates.is_active = rawActive;
        }

        const { data: updated, error } = await db
          .from('responsible_teams')
          .update(updates)
          .eq('id', id)
          .select('*')
          .single();

        if (error || !updated) {
          return NextResponse.json(
            {
              success: false,
              error: formatMutationError(error, 'Could not update maintenance team.'),
            },
            { status: 400 }
          );
        }

        const unpacked = unpackTeamDescription(updated.description, updated.lead_name);
        const item: ResponsibleTeam = {
          id: String(updated.id),
          name: String(updated.name),
          code: String(updated.code),
          contactEmail: String(updated.contact_email || ''),
          leadName: unpacked.leadName || undefined,
          description: unpacked.description,
          isActive: updated.is_active !== false,
        };

        await recordAuditLog(db, auth.user, 'TEAM_UPDATED', 'RESPONSIBLE_TEAM', id, updates);

        return NextResponse.json({
          success: true,
          resourceType,
          item,
          message: `Updated maintenance team "${item.name}".`,
        });
      }

      // routing_rule update
      const updates: Record<string, unknown> = {};
      if (typeof body.name === 'string' && body.name.trim()) {
        updates.name = body.name.trim();
      }
      const rawCatId = body.category_id ?? body.categoryId;
      if (rawCatId !== undefined) {
        const cleanCat = String(rawCatId || '').trim();
        updates.category_id = isUuid(cleanCat) ? cleanCat : null;
      }
      const rawLocType = body.location_type ?? body.locationType;
      if (rawLocType !== undefined) {
        const cleanType = String(rawLocType || '').trim().toUpperCase();
        updates.location_type =
          cleanType && cleanType !== 'ALL' ? normalizeLocationType(cleanType) : null;
      }
      const rawTeamId =
        body.responsible_team_id ??
        body.responsibleTeamId ??
        body.team_id ??
        body.teamId;
      if (typeof rawTeamId === 'string' && isUuid(rawTeamId)) {
        updates.responsible_team_id = rawTeamId.trim();
      }
      if (body.priority !== undefined && Number.isFinite(Number(body.priority))) {
        updates.priority = Number(body.priority);
      }
      const rawActive = body.is_active ?? body.isActive;
      if (typeof rawActive === 'boolean') {
        updates.is_active = rawActive;
      }

      const { data: updated, error } = await db
        .from('routing_rules')
        .update(updates)
        .eq('id', id)
        .select('*')
        .single();

      if (error || !updated) {
        return NextResponse.json(
          {
            success: false,
            error: formatMutationError(error, 'Could not update routing rule.'),
          },
          { status: 400 }
        );
      }

      const bundle = await fetchSupabaseReferenceData(db, { includeInactive: true });
      const item = bundle.routingRules.find((r) => r.id === String(updated.id));

      await recordAuditLog(db, auth.user, 'ROUTING_RULE_UPDATED', 'ROUTING_RULE', id, updates);

      return NextResponse.json({
        success: true,
        resourceType,
        item,
        message: 'Routing assignment updated.',
      });
    }

    // Fallback in-memory ServerDB mode
    if (resourceType === 'location') {
      const updates: Partial<LocationItem> = {};
      if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();
      const rawLocType = body.location_type ?? body.locationType;
      if (typeof rawLocType === 'string' && rawLocType.trim()) {
        updates.locationType = normalizeLocationType(rawLocType);
      }
      const rawCode =
        body.room_code ?? body.roomCode ?? body.room_number ?? body.roomNumber;
      if (rawCode !== undefined) updates.roomNumber = String(rawCode || '').trim() || undefined;
      const rawActive = body.is_active ?? body.isActive;
      if (typeof rawActive === 'boolean') updates.isActive = rawActive;
      const rawFloorId = body.floor_id ?? body.floorId;
      if (typeof rawFloorId === 'string' && rawFloorId.trim()) {
        const floor = INITIAL_FLOORS.find((f) => f.id === rawFloorId);
        if (floor) {
          updates.floorId = floor.id;
          updates.floorName = floor.name;
          updates.floorNumber = floor.floorNumber;
        }
      }
      const item = serverDb.updateLocation(id, updates, auth.user);
      if (!item) {
        return NextResponse.json({ success: false, error: 'Location not found.' }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        resourceType,
        item,
        message: `Updated room "${item.name}".`,
      });
    }

    if (resourceType === 'asset') {
      const updates: Partial<CampusAsset> = {};
      if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();
      const rawCode = body.asset_code ?? body.assetCode;
      if (rawCode !== undefined) updates.assetCode = String(rawCode || '').trim() || undefined;
      const rawType = body.asset_type ?? body.assetType;
      if (typeof rawType === 'string' && rawType.trim()) {
        updates.assetType = rawType.trim().toUpperCase() as CampusAsset['assetType'];
      }
      if (body.status !== undefined) updates.status = normalizeAssetStatus(body.status);
      if (body.notes !== undefined) updates.notes = String(body.notes || '').trim() || undefined;
      const item = serverDb.updateAsset(id, updates, auth.user);
      if (!item) {
        return NextResponse.json({ success: false, error: 'Asset not found.' }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        resourceType,
        item,
        message: `Updated asset "${item.name}".`,
      });
    }

    if (resourceType === 'team') {
      const updates: Partial<ResponsibleTeam> = {};
      if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();
      if (typeof body.code === 'string' && body.code.trim()) {
        updates.code = buildTeamCode(body.code, body.code);
      }
      const rawEmail = body.contact_email ?? body.contactEmail;
      if (rawEmail !== undefined) updates.contactEmail = String(rawEmail || '').trim();
      const rawLead = body.lead_name ?? body.leadName;
      if (rawLead !== undefined) updates.leadName = String(rawLead || '').trim() || undefined;
      if (body.description !== undefined) updates.description = String(body.description || '').trim();
      const rawActive = body.is_active ?? body.isActive;
      if (typeof rawActive === 'boolean') updates.isActive = rawActive;

      const item = serverDb.updateTeam(id, updates, auth.user);
      if (!item) {
        return NextResponse.json({ success: false, error: 'Team not found.' }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        resourceType,
        item,
        message: `Updated team "${item.name}".`,
      });
    }

    const ruleUpdates: Partial<RoutingRule> = {};
    if (typeof body.name === 'string' && body.name.trim()) ruleUpdates.name = body.name.trim();
    const rawTeamId =
      body.responsible_team_id ??
      body.responsibleTeamId ??
      body.team_id ??
      body.teamId;
    if (typeof rawTeamId === 'string' && rawTeamId.trim()) {
      ruleUpdates.responsibleTeamId = rawTeamId.trim();
      const team = serverDb.getResponsibleTeams(true).find((t) => t.id === rawTeamId.trim());
      if (team) {
        ruleUpdates.teamName = team.name;
        ruleUpdates.teamCode = team.code;
      }
    }
    const rawCatId = body.category_id ?? body.categoryId;
    if (rawCatId !== undefined) {
      ruleUpdates.categoryId = String(rawCatId || '').trim() || undefined;
    }
    const rawLocType = body.location_type ?? body.locationType;
    if (rawLocType !== undefined) {
      const cleanType = String(rawLocType || '').trim().toUpperCase();
      ruleUpdates.locationType =
        cleanType && cleanType !== 'ALL' ? normalizeLocationType(cleanType) : undefined;
    }
    if (body.priority !== undefined && Number.isFinite(Number(body.priority))) {
      ruleUpdates.priority = Number(body.priority);
    }
    const rawActive = body.is_active ?? body.isActive;
    if (typeof rawActive === 'boolean') ruleUpdates.isActive = rawActive;

    const item = serverDb.updateRoutingRule(id, ruleUpdates, auth.user);
    if (!item) {
      return NextResponse.json({ success: false, error: 'Routing rule not found.' }, { status: 404 });
    }
    return NextResponse.json({
      success: true,
      resourceType,
      item,
      message: 'Routing assignment updated.',
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? `Failed to update registry entry: ${err.message}`
            : 'Failed to update registry entry.',
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await authorizeAdmin(req);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }

    const resourceType = normalizeResourceType(
      searchParams.get('resourceType') ??
        body.resourceType ??
        body.resource_type ??
        body.type
    );
    const id = String(searchParams.get('id') || body.id || '').trim();

    if (!resourceType || !id) {
      return NextResponse.json(
        {
          success: false,
          error: 'resourceType and id are required for safe soft-deactivation.',
        },
        { status: 400 }
      );
    }

    if (auth.useSupabase && auth.db) {
      if (!isUuid(id)) {
        return NextResponse.json(
          {
            success: false,
            error:
              'Static fallback items must first be seeded or created in Supabase before deactivating.',
          },
          { status: 400 }
        );
      }
      const db = getMutationDb(auth.db);
      const now = new Date().toISOString();

      if (resourceType === 'location') {
        const { error } = await db
          .from('locations')
          .update({ is_active: false, updated_at: now })
          .eq('id', id);
        if (error) {
          return NextResponse.json(
            {
              success: false,
              error: formatMutationError(error, 'Failed to deactivate room.'),
            },
            { status: 400 }
          );
        }
        await recordAuditLog(db, auth.user, 'LOCATION_DEACTIVATED', 'LOCATION', id, {
          softDeleted: true,
        });
        return NextResponse.json({
          success: true,
          resourceType,
          id,
          message: 'Room deactivated safely (existing complaint history preserved).',
        });
      }

      if (resourceType === 'asset') {
        const { error } = await db
          .from('assets')
          .update({ status: 'RETIRED', updated_at: now })
          .eq('id', id);
        if (error) {
          return NextResponse.json(
            {
              success: false,
              error: formatMutationError(error, 'Failed to retire asset.'),
            },
            { status: 400 }
          );
        }
        await recordAuditLog(db, auth.user, 'ASSET_RETIRED', 'ASSET', id, {
          status: 'RETIRED',
        });
        return NextResponse.json({
          success: true,
          resourceType,
          id,
          message: 'Asset marked RETIRED safely (removed from new reports).',
        });
      }

      if (resourceType === 'team') {
        const { error } = await db
          .from('responsible_teams')
          .update({ is_active: false })
          .eq('id', id);
        if (error) {
          return NextResponse.json(
            {
              success: false,
              error: formatMutationError(error, 'Failed to deactivate team.'),
            },
            { status: 400 }
          );
        }
        await recordAuditLog(db, auth.user, 'TEAM_DEACTIVATED', 'RESPONSIBLE_TEAM', id, {
          isActive: false,
        });
        return NextResponse.json({
          success: true,
          resourceType,
          id,
          message: 'Maintenance team deactivated safely.',
        });
      }

      const { error } = await db
        .from('routing_rules')
        .update({ is_active: false })
        .eq('id', id);
      if (error) {
        return NextResponse.json(
          {
            success: false,
            error: formatMutationError(error, 'Failed to deactivate routing rule.'),
          },
          { status: 400 }
        );
      }
      await recordAuditLog(db, auth.user, 'ROUTING_RULE_DEACTIVATED', 'ROUTING_RULE', id, {
        isActive: false,
      });
      return NextResponse.json({
        success: true,
        resourceType,
        id,
        message: 'Routing assignment deactivated safely.',
      });
    }

    // Fallback in-memory ServerDB soft-deactivation
    if (resourceType === 'location') {
      const updated = serverDb.updateLocation(id, { isActive: false }, auth.user);
      if (!updated) {
        return NextResponse.json({ success: false, error: 'Location not found.' }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        resourceType,
        id,
        message: 'Room deactivated safely.',
      });
    }

    if (resourceType === 'asset') {
      const updated = serverDb.updateAsset(id, { status: 'RETIRED' }, auth.user);
      if (!updated) {
        return NextResponse.json({ success: false, error: 'Asset not found.' }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        resourceType,
        id,
        message: 'Asset marked RETIRED safely.',
      });
    }

    if (resourceType === 'team') {
      const updated = serverDb.updateTeam(id, { isActive: false }, auth.user);
      if (!updated) {
        return NextResponse.json({ success: false, error: 'Team not found.' }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        resourceType,
        id,
        message: 'Maintenance team deactivated safely.',
      });
    }

    const updated = serverDb.updateRoutingRule(id, { isActive: false }, auth.user);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Routing rule not found.' }, { status: 404 });
    }
    return NextResponse.json({
      success: true,
      resourceType,
      id,
      message: 'Routing assignment deactivated safely.',
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? `Failed to deactivate registry item: ${err.message}`
            : 'Failed to deactivate registry item.',
      },
      { status: 500 }
    );
  }
}
