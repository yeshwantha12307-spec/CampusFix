// ==============================================================================
// CAMPUSFIX AI — SUPABASE SERVER SERVICE LAYER (20-TABLE PRODUCTION SCHEMA)
// Handles:
// - Automatic @mamcet.com profile sync/upsert before ticket mutations
// - Legacy 8-role -> 2-Portal role normalization ('STUDENT' | 'FACULTY' | 'ADMIN')
// - Reference resolution (UUIDs + constant slug/name fallbacks)
// - Atomic workflow RPC calls with clean table fallbacks
// - Private Storage signed URL resolution for before/after evidence photos
// ==============================================================================

import type { SupabaseClient, User as SupabaseAuthUser } from '@supabase/supabase-js';
import {
  AnalyticsMetrics,
  AuditLogItem,
  Building,
  CampusAsset,
  CommentItem,
  Floor,
  LocationItem,
  LocationType,
  ProblemCategory,
  ProblemTicket,
  ProblemType,
  ResponsibleTeam,
  RoutingRule,
  SeverityLevel,
  StatusHistoryItem,
  TicketStatus,
  User,
  UserRole,
} from '@/types';
import {
  inferRoleFromMamcetEmail,
  isConfiguredAdminEmail,
  isVerifiedClosedStatus,
  normalizeRole,
  normalizeTicketStatus,
  validateMamcetDomain,
} from '@/lib/auth';
import {
  INITIAL_CATEGORIES,
  INITIAL_FLOORS,
  INITIAL_LOCATIONS,
  INITIAL_PROBLEM_TYPES,
  INITIAL_RESPONSIBLE_TEAMS,
  INITIAL_ROUTING_RULES,
} from '@/lib/constants';
import { createSupabaseServiceClient } from './server';
import { serverDb } from '@/lib/server-db';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STORAGE_PREFIX = 'storage://';
export const STORAGE_BUCKET = 'ticket-attachments';

function isUuid(val?: string | null): val is string {
  return Boolean(val && UUID_REGEX.test(val.trim()));
}

function toStorageUri(bucket: string, path: string): string {
  return `${STORAGE_PREFIX}${bucket}/${path.replace(/^\/+/, '')}`;
}

export function parseStorageUri(
  val?: string | null
): { bucket: string; path: string } | null {
  if (!val || !val.startsWith(STORAGE_PREFIX)) return null;
  const rest = val.slice(STORAGE_PREFIX.length);
  const slashIdx = rest.indexOf('/');
  if (slashIdx <= 0) return null;
  return {
    bucket: rest.slice(0, slashIdx),
    path: rest.slice(slashIdx + 1),
  };
}

export function extractStorageObjectPath(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const parsed = parseStorageUri(trimmed);
  if (parsed) {
    return parsed.path.replace(/^\/+/, '');
  }

  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/')
  ) {
    return null;
  }

  return trimmed.replace(/^\/+/, '');
}

function inferMimeTypeFromPath(filePath: string): 'image/jpeg' | 'image/png' | 'image/webp' {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

function sanitizeLeafName(rawName: string): string {
  const leaf = rawName.split(/[/\\]/).pop() || 'evidence.jpg';
  const cleaned = leaf
    .replace(/\.\./g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._]+|[._]+$/g, '');
  return cleaned || 'evidence.jpg';
}

export async function resolveProblemCollegeId(
  supabase: SupabaseClient | null,
  problemId?: string | null,
  userId?: string | null
): Promise<string> {
  const client = createSupabaseServiceClient() || supabase;
  if (!client) return 'col-mamcet';

  try {
    if (isUuid(problemId)) {
      const { data: probRow } = await client
        .from('problems')
        .select('location_id, reporter_id')
        .eq('id', problemId)
        .maybeSingle();

      if (probRow?.location_id) {
        const { data: locRow } = await client
          .from('locations')
          .select('floor_id')
          .eq('id', String(probRow.location_id))
          .maybeSingle();

        if (locRow?.floor_id) {
          const { data: floorRow } = await client
            .from('floors')
            .select('building_id')
            .eq('id', String(locRow.floor_id))
            .maybeSingle();

          if (floorRow?.building_id) {
            const { data: bldgRow } = await client
              .from('buildings')
              .select('college_id')
              .eq('id', String(floorRow.building_id))
              .maybeSingle();

            if (bldgRow?.college_id && isUuid(String(bldgRow.college_id))) {
              return String(bldgRow.college_id);
            }
          }
        }
      }
    }

    const [userCollegeRes, collegesRes] = await Promise.all([
      isUuid(userId)
        ? client.from('users').select('college_id').eq('id', userId).maybeSingle()
        : Promise.resolve({ data: null }),
      client.from('colleges').select('id, short_code').limit(5),
    ]);

    if (
      userCollegeRes.data?.college_id &&
      isUuid(String(userCollegeRes.data.college_id))
    ) {
      return String(userCollegeRes.data.college_id);
    }

    const list = (collegesRes.data || []) as Array<{ id: string; short_code?: string }>;
    const mamcet =
      list.find((c) => (c.short_code || '').toUpperCase() === 'MAMCET') || list[0];
    if (mamcet?.id && isUuid(mamcet.id)) {
      return mamcet.id;
    }
  } catch (err) {
    console.warn(
      '[resolveProblemCollegeId] fallback used:',
      err instanceof Error ? err.message : err
    );
  }

  return 'col-mamcet';
}

async function ensureCanonicalComplaintEvidencePath(
  userClient: SupabaseClient,
  problemId: string,
  evidenceType: 'before' | 'after',
  rawUrl: string,
  userId?: string
): Promise<{ objectPath: string | null; persistedValue: string }> {
  const objectPath = extractStorageObjectPath(rawUrl);
  if (!objectPath) {
    return { objectPath: null, persistedValue: rawUrl };
  }

  const collegeId = await resolveProblemCollegeId(userClient, problemId, userId);
  const expectedPrefix = `${collegeId}/${problemId}/${evidenceType}/`;
  const parts = objectPath.split('/').filter(Boolean);

  if (
    objectPath.startsWith(expectedPrefix) &&
    parts.length === 4 &&
    !objectPath.includes('..')
  ) {
    return { objectPath, persistedValue: objectPath };
  }

  const leafName = sanitizeLeafName(parts[parts.length - 1] || 'evidence.jpg');
  const prefixedLeaf = /^\d+-/.test(leafName)
    ? leafName
    : `${Date.now()}-${leafName}`;
  const targetPath = `${expectedPrefix}${prefixedLeaf}`;

  const storageClients = [createSupabaseServiceClient(), userClient].filter(
    (c): c is NonNullable<typeof c> => Boolean(c)
  );

  for (const client of storageClients) {
    const { error: copyErr } = await client.storage
      .from(STORAGE_BUCKET)
      .copy(objectPath, targetPath);

    if (!copyErr) {
      return { objectPath: targetPath, persistedValue: targetPath };
    }
  }

  // If copy failed (e.g. RLS prevented copy across paths), return existing objectPath cleanly
  return { objectPath, persistedValue: rawUrl };
}

export async function resolveEvidenceUrl(
  supabase: SupabaseClient,
  rawUrl?: string | null
): Promise<string | undefined> {
  if (!rawUrl) return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }

  const parsed = parseStorageUri(trimmed);
  const bucket = parsed ? parsed.bucket : STORAGE_BUCKET;
  const path = parsed ? parsed.path : trimmed.replace(/^\/+/, '');
  if (!path) return undefined;

  const client = createSupabaseServiceClient() || supabase;
  const { data, error } = await client.storage
    .from(bucket)
    .createSignedUrl(path, 3600);

  if (error || !data?.signedUrl) {
    return undefined;
  }
  return data.signedUrl;
}

function isRpcMissingError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = (error.code || '').toUpperCase();
  const msg = (error.message || '').toLowerCase();
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

/**
 * Ensures an authenticated @mamcet.com user has a valid profile in `public.users`
 * (auto-provisioning/syncing via service role, auth user metadata, and server store
 * without ever failing when `public.users` blocks direct INSERT under Supabase RLS).
 */
export async function ensureSupabaseUserProfile(
  supabase: SupabaseClient,
  authUser: SupabaseAuthUser,
  preferredRole?: UserRole,
  options?: { syncAuthMetadata?: boolean }
): Promise<User> {
  const cleanEmail = (authUser.email || '').trim().toLowerCase();
  const domainCheck = validateMamcetDomain(cleanEmail);
  if (!domainCheck.isValid) {
    throw new Error(domainCheck.error || 'Only @mamcet.com accounts are allowed.');
  }

  const serviceClient = createSupabaseServiceClient();
  const dbClient = serviceClient || supabase;

  const meta = (authUser.user_metadata || {}) as Record<string, unknown>;
  const rawMetaName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    cleanEmail.split('@')[0] ||
    'MAMCET User';
  const avatarUrl =
    (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
    (typeof meta.picture === 'string' && meta.picture) ||
    undefined;

  let existingRow: Record<string, unknown> | null = null;
  let resolvedRole: UserRole = preferredRole
    ? normalizeRole(preferredRole)
    : inferRoleFromMamcetEmail(cleanEmail);
  const isAdminEmail = isConfiguredAdminEmail(cleanEmail);

  try {
    // 1. Lookup existing profile by auth.uid() and email concurrently
    const [byIdRes, byEmailRes] = await Promise.all([
      dbClient
        .from('users')
        .select(
          'id, college_id, department_id, email, full_name, role, is_email_verified, responsible_team_id, created_at'
        )
        .eq('id', authUser.id)
        .maybeSingle(),
      dbClient
        .from('users')
        .select(
          'id, college_id, department_id, email, full_name, role, is_email_verified, responsible_team_id, created_at'
        )
        .ilike('email', cleanEmail)
        .maybeSingle(),
    ]);

    if (byIdRes.error) {
      console.warn(
        '[ensureSupabaseUserProfile] users lookup by id skipped:',
        byIdRes.error.message
      );
    }
    if (byEmailRes.error) {
      console.warn(
        '[ensureSupabaseUserProfile] users lookup by email skipped:',
        byEmailRes.error.message
      );
    }

    if (byIdRes.data) {
      existingRow = byIdRes.data as Record<string, unknown>;
    } else if (byEmailRes.data) {
      existingRow = byEmailRes.data as Record<string, unknown>;
    }

    // 2. Resolve authoritative role: ONLY ADMIN_EMAILS ('yeshwanth.it24@mamcet.com') can be ADMIN
    const rawDbRole =
      existingRow && typeof existingRow.role === 'string' ? existingRow.role : null;

    if (isAdminEmail) {
      resolvedRole = 'ADMIN';
    } else if (existingRow) {
      const createdAtMs =
        typeof existingRow.created_at === 'string'
          ? Date.parse(existingRow.created_at)
          : NaN;
      const createdRecently =
        Number.isFinite(createdAtMs) && Date.now() - createdAtMs < 5 * 60 * 1000;

      if (preferredRole) {
        const safePreferred = normalizeRole(preferredRole);
        resolvedRole =
          safePreferred === 'ADMIN'
            ? inferRoleFromMamcetEmail(cleanEmail)
            : safePreferred;
      } else if (rawDbRole?.toUpperCase() === 'STUDENT' && createdRecently) {
        resolvedRole = inferRoleFromMamcetEmail(cleanEmail);
      } else {
        // Strictly reject ADMIN for any email outside ADMIN_EMAILS
        resolvedRole = inferRoleFromMamcetEmail(cleanEmail, rawDbRole);
      }
    } else if (typeof meta.campusfix_role === 'string' && !preferredRole) {
      const metaRole = normalizeRole(meta.campusfix_role);
      resolvedRole =
        metaRole === 'ADMIN' ? inferRoleFromMamcetEmail(cleanEmail) : metaRole;
    } else if (preferredRole) {
      const safePreferred = normalizeRole(preferredRole);
      resolvedRole =
        safePreferred === 'ADMIN'
          ? inferRoleFromMamcetEmail(cleanEmail)
          : safePreferred;
    }

    // Keep public.users synced with resolvedRole ('IT_ADMIN' for ADMIN, else 'STUDENT' | 'FACULTY')
    if (existingRow && serviceClient) {
      const dbRoleToWrite = resolvedRole === 'ADMIN' ? 'IT_ADMIN' : resolvedRole;
      if (rawDbRole?.toUpperCase() !== dbRoleToWrite) {
        await serviceClient
          .from('users')
          .update({ role: dbRoleToWrite, is_email_verified: true })
          .eq('id', existingRow.id as string);
      }
    }

    // 3. Provision missing user row in public.users when permitted (service role / permissive policy)
    if (!existingRow && serviceClient) {
      const [{ data: colleges }, { data: depts }] = await Promise.all([
        serviceClient.from('colleges').select('id, short_code').limit(5),
        serviceClient.from('departments').select('id, short_code').limit(5),
      ]);

      const collegeList = (colleges || []) as Array<{ id: string; short_code?: string }>;
      const mamcetCollege =
        collegeList.find((c) => (c.short_code || '').toUpperCase() === 'MAMCET') ||
        collegeList[0];

      const deptList = (depts || []) as Array<{ id: string; short_code?: string }>;
      const itDept =
        deptList.find((d) => (d.short_code || '').toUpperCase() === 'IT') ||
        deptList[0];

      const dbRoleValue = resolvedRole === 'ADMIN' ? 'IT_ADMIN' : resolvedRole;

      if (mamcetCollege?.id) {
        const insertPayload: Record<string, unknown> = {
          id: authUser.id,
          college_id: mamcetCollege.id,
          department_id: itDept?.id || null,
          email: cleanEmail,
          full_name: rawMetaName,
          role: dbRoleValue,
          is_email_verified: true,
        };

        const { data: inserted, error: insertError } = await serviceClient
          .from('users')
          .upsert(insertPayload, { onConflict: 'id' })
          .select(
            'id, college_id, department_id, email, full_name, role, is_email_verified, responsible_team_id, created_at'
          )
          .maybeSingle();

        if (!insertError && inserted) {
          existingRow = inserted as Record<string, unknown>;
        } else {
          if (insertError) {
            console.warn(
              '[ensureSupabaseUserProfile] serviceClient upsert non-fatal error:',
              insertError.message
            );
          }
          const { data: retryRow } = await serviceClient
            .from('users')
            .select(
              'id, college_id, department_id, email, full_name, role, is_email_verified, responsible_team_id, created_at'
            )
            .ilike('email', cleanEmail)
            .maybeSingle();
          if (retryRow) {
            existingRow = retryRow as Record<string, unknown>;
          }
        }
      }
    }
  } catch (dbErr) {
    console.warn(
      '[ensureSupabaseUserProfile] Non-fatal public.users RLS/DB fallback:',
      dbErr instanceof Error ? dbErr.message : dbErr
    );
  }

  if (isAdminEmail) {
    resolvedRole = 'ADMIN';
  }

  const resolvedDeptId =
    (typeof existingRow?.department_id === 'string' && existingRow.department_id) ||
    (typeof meta.department_id === 'string' && meta.department_id) ||
    'dept-it';

  const resolvedFullName =
    (typeof existingRow?.full_name === 'string' && existingRow.full_name.trim()) ||
    rawMetaName;

  // 4. Sync normalized profile onto Supabase Auth user metadata when needed (RLS-independent)
  const shouldSyncAuthMeta =
    options?.syncAuthMetadata === true &&
    (meta.campusfix_role !== resolvedRole ||
      meta.full_name !== resolvedFullName ||
      meta.domain !== 'mamcet.com' ||
      meta.department_id !== resolvedDeptId);

  if (shouldSyncAuthMeta) {
    try {
      const { error: metaUpdateError } = await supabase.auth.updateUser({
        data: {
          full_name: resolvedFullName,
          campusfix_role: resolvedRole,
          department_id: resolvedDeptId,
          department_name: 'Department of Information Technology',
          domain: 'mamcet.com',
          profile_synced: true,
        },
      });
      if (metaUpdateError) {
        console.warn(
          '[ensureSupabaseUserProfile] auth metadata sync warning:',
          metaUpdateError.message
        );
      }
    } catch (metaErr) {
      console.warn(
        '[ensureSupabaseUserProfile] auth metadata sync skipped:',
        metaErr instanceof Error ? metaErr.message : metaErr
      );
    }
  }

  const syncedUser: User = {
    id: (existingRow?.id as string) || authUser.id,
    email: cleanEmail,
    fullName: resolvedFullName,
    role: resolvedRole,
    departmentId: resolvedDeptId,
    departmentName: 'Department of Information Technology',
    responsibleTeamId:
      typeof existingRow?.responsible_team_id === 'string'
        ? existingRow.responsible_team_id
        : undefined,
    isEmailVerified: true,
    avatarUrl,
    createdAt:
      (typeof existingRow?.created_at === 'string' && existingRow.created_at) ||
      authUser.created_at ||
      new Date().toISOString(),
  };

  // Keep in-memory server store synced as well
  serverDb.upsertUser(syncedUser);

  return syncedUser;
}

export function unpackTeamDescription(
  rawDescription?: unknown,
  rawLeadName?: unknown
): { leadName: string; description: string } {
  const explicitLead = typeof rawLeadName === 'string' ? rawLeadName.trim() : '';
  const text = typeof rawDescription === 'string' ? rawDescription.trim() : '';
  const leadMatch = text.match(/^\[In-Charge:\s*([^\]]+)\]\s*(.*)$/i);
  if (leadMatch) {
    return {
      leadName: explicitLead || leadMatch[1].trim(),
      description: leadMatch[2].trim(),
    };
  }
  return {
    leadName: explicitLead,
    description: text,
  };
}

export function packTeamDescription(description?: string, leadName?: string): string {
  const cleanLead = (leadName || '').trim().replace(/[\[\]]/g, '');
  const cleanDesc = (description || '')
    .trim()
    .replace(/^\[In-Charge:\s*[^\]]+\]\s*/i, '');
  if (!cleanLead) return cleanDesc;
  return cleanDesc ? `[In-Charge: ${cleanLead}] ${cleanDesc}` : `[In-Charge: ${cleanLead}]`;
}

export interface ReferenceBundle {
  floors: Floor[];
  buildings: Building[];
  locations: LocationItem[];
  categories: ProblemCategory[];
  problemTypes: ProblemType[];
  responsibleTeams: ResponsibleTeam[];
  routingRules: RoutingRule[];
  assets: CampusAsset[];
}

export async function fetchSupabaseReferenceData(
  supabase: SupabaseClient,
  options?: { includeInactive?: boolean }
): Promise<ReferenceBundle> {
  const includeInactive = options?.includeInactive === true;
  const client = createSupabaseServiceClient() || supabase;

  const [
    floorsRes,
    buildingsRes,
    locationsRes,
    categoriesRes,
    typesRes,
    mappingsRes,
    teamsRes,
    assetsRes,
    rulesRes,
  ] = await Promise.all([
    client.from('floors').select('id, building_id, name, floor_number').order('floor_number'),
    client.from('buildings').select('id, college_id, name, code, description'),
    client.from('locations').select('*').order('name'),
    client.from('problem_categories').select('*').eq('is_active', true).order('name'),
    client.from('problem_types').select('*').eq('is_active', true).order('name'),
    client.from('location_category_mappings').select('location_type, category_id'),
    client.from('responsible_teams').select('*').order('name'),
    client.from('assets').select('*').order('name'),
    client.from('routing_rules').select('*').order('priority', { ascending: false }),
  ]);

  const dbLocations = (locationsRes.data || []) as Array<Record<string, unknown>>;
  const dbFloors = (floorsRes.data || []) as Array<Record<string, unknown>>;
  const dbBuildings = (buildingsRes.data || []) as Array<Record<string, unknown>>;
  const dbCategories = (categoriesRes.data || []) as Array<Record<string, unknown>>;
  const dbTypes = (typesRes.data || []) as Array<Record<string, unknown>>;
  const dbMappings = (mappingsRes.data || []) as Array<Record<string, unknown>>;
  const dbTeams = (teamsRes.data || []) as Array<Record<string, unknown>>;
  const dbAssets = (assetsRes.data || []) as Array<Record<string, unknown>>;
  const dbRules = (rulesRes.data || []) as Array<Record<string, unknown>>;

  const floors: Floor[] =
    dbFloors.length > 0
      ? dbFloors.map((f) => ({
          id: String(f.id),
          buildingId: String(f.building_id || 'bldg-it'),
          name: String(f.name || `Floor ${Number(f.floor_number ?? 0)}`),
          floorNumber: Number(f.floor_number ?? 0),
        }))
      : INITIAL_FLOORS;

  const buildings: Building[] =
    dbBuildings.length > 0
      ? dbBuildings.map((b) => ({
          id: String(b.id),
          collegeId: String(b.college_id || 'col-mamcet'),
          name: String(b.name || 'IT Block'),
          code: String(b.code || 'IT-BLK'),
          description: b.description ? String(b.description) : undefined,
        }))
      : [
          {
            id: 'bldg-it',
            collegeId: 'col-mamcet',
            name: 'IT Block',
            code: 'IT-BLK',
          },
        ];

  const floorMap = new Map(floors.map((f) => [f.id, f]));
  const buildingMap = new Map(buildings.map((b) => [b.id, b]));

  const mappedLocations: LocationItem[] =
    dbLocations.length > 0
      ? dbLocations.map((l) => {
          const floor = floorMap.get(String(l.floor_id || ''));
          const building = floor ? buildingMap.get(floor.buildingId) : undefined;
          return {
            id: String(l.id),
            floorId: String(l.floor_id || 'floor-g'),
            floorName: floor?.name || 'Ground Floor',
            floorNumber: floor?.floorNumber ?? 0,
            buildingName: building?.name || 'IT Block',
            departmentId: l.department_id ? String(l.department_id) : undefined,
            name: String(l.name),
            locationType: (String(l.location_type || 'CLASSROOM').toUpperCase() as LocationType),
            roomNumber: l.room_number ? String(l.room_number) : undefined,
            isActive: l.is_active !== false,
          };
        })
      : INITIAL_LOCATIONS;

  const locations = includeInactive
    ? mappedLocations
    : mappedLocations.filter((loc) => loc.isActive !== false);

  // Build category -> locationTypes mapping
  const locTypesByCatId = new Map<string, Set<LocationType>>();
  for (const m of dbMappings) {
    const cid = String(m.category_id || '');
    const ltype = String(m.location_type || '').toUpperCase() as LocationType;
    if (!cid || !ltype) continue;
    const set = locTypesByCatId.get(cid) || new Set<LocationType>();
    set.add(ltype);
    locTypesByCatId.set(cid, set);
  }

  const categories: ProblemCategory[] =
    dbCategories.length > 0
      ? dbCategories.map((c) => {
          const slug = String(c.slug || '');
          const name = String(c.name || '');
          const mapped = locTypesByCatId.get(String(c.id));
          const fallbackConst = INITIAL_CATEGORIES.find(
            (ic) =>
              ic.slug.toLowerCase() === slug.toLowerCase() ||
              ic.name.toLowerCase() === name.toLowerCase()
          );
          return {
            id: String(c.id),
            name,
            slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            icon: String(c.icon || fallbackConst?.icon || 'Wrench'),
            description: String(c.description || fallbackConst?.description || ''),
            locationTypes:
              mapped && mapped.size > 0
                ? Array.from(mapped)
                : fallbackConst?.locationTypes || [
                    'LAB',
                    'CLASSROOM',
                    'RESTROOM',
                    'HANDWASH',
                    'STAIRCASE_COMMON',
                    'OFFICE',
                  ],
          };
        })
      : INITIAL_CATEGORIES;

  const problemTypes: ProblemType[] =
    dbTypes.length > 0
      ? dbTypes.map((pt) => ({
          id: String(pt.id),
          categoryId: String(pt.category_id),
          name: String(pt.name),
          defaultSeverity: (String(pt.default_severity || 'MEDIUM').toUpperCase() as SeverityLevel),
          estimatedResolutionHours: Number(pt.estimated_resolution_hours ?? 24),
        }))
      : INITIAL_PROBLEM_TYPES;

  const mappedTeams: ResponsibleTeam[] =
    dbTeams.length > 0
      ? dbTeams.map((t) => {
          const unpacked = unpackTeamDescription(t.description, t.lead_name);
          return {
            id: String(t.id),
            name: String(t.name),
            code: String(t.code || 'IT_TECH'),
            contactEmail: String(t.contact_email || 'it.support@mamcet.com'),
            leadName: unpacked.leadName || undefined,
            description: unpacked.description,
            isActive: t.is_active !== false,
          };
        })
      : INITIAL_RESPONSIBLE_TEAMS.map((t) => ({ ...t, isActive: true }));

  const responsibleTeams = includeInactive
    ? mappedTeams
    : mappedTeams.filter((t) => t.isActive !== false);

  const allLocMap = new Map(mappedLocations.map((l) => [l.id, l]));
  const mappedAssets: CampusAsset[] = dbAssets.map((a) => {
    const loc = allLocMap.get(String(a.location_id || ''));
    return {
      id: String(a.id),
      locationId: String(a.location_id || ''),
      locationName: loc?.name,
      floorName: loc?.floorName,
      buildingName: loc?.buildingName,
      name: String(a.name),
      assetCode: a.asset_code ? String(a.asset_code) : undefined,
      assetType: (String(a.asset_type || 'COMPUTER').toUpperCase() as CampusAsset['assetType']),
      status: (String(a.status || 'OPERATIONAL').toUpperCase() as CampusAsset['status']),
      notes: a.notes ? String(a.notes) : undefined,
      createdAt: String(a.created_at || new Date().toISOString()),
    };
  });

  const assets = includeInactive
    ? mappedAssets
    : mappedAssets.filter((a) => a.status !== 'RETIRED');

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const teamMap = new Map(mappedTeams.map((t) => [t.id, t]));

  const mappedRules: RoutingRule[] =
    dbRules.length > 0
      ? dbRules.map((r) => {
          const cat = r.category_id ? catMap.get(String(r.category_id)) : undefined;
          const team = teamMap.get(String(r.responsible_team_id || ''));
          return {
            id: String(r.id),
            name: String(r.name || 'Routing Rule'),
            locationType: r.location_type
              ? (String(r.location_type).toUpperCase() as LocationType)
              : undefined,
            categoryId: r.category_id ? String(r.category_id) : undefined,
            categoryName: cat?.name,
            categorySlug: cat?.slug,
            severity: r.severity
              ? (String(r.severity).toUpperCase() as SeverityLevel)
              : undefined,
            responsibleTeamId: String(r.responsible_team_id || ''),
            teamName: team?.name,
            teamCode: team?.code,
            priority: Number(r.priority ?? 10),
            isActive: r.is_active !== false,
          };
        })
      : INITIAL_ROUTING_RULES.map((r) => {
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

  const routingRules = includeInactive
    ? mappedRules
    : mappedRules.filter((r) => r.isActive);

  return {
    floors,
    buildings,
    locations,
    categories,
    problemTypes,
    responsibleTeams,
    routingRules,
    assets,
  };
}

async function mapProblemRowsToTickets(
  supabase: SupabaseClient,
  rows: Array<Record<string, unknown>>
): Promise<ProblemTicket[]> {
  if (rows.length === 0) return [];
  const problemIds = rows.map((r) => String(r.id));

  // Fetch institutional references and ticket attachments in a single concurrent round-trip
  const [refs, attachmentsRes] = await Promise.all([
    fetchSupabaseReferenceData(supabase, { includeInactive: true }),
    supabase
      .from('attachments')
      .select('problem_id, attachment_type, file_path')
      .in('problem_id', problemIds),
  ]);

  const locMap = new Map(refs.locations.map((l) => [l.id, l]));
  const catMap = new Map(refs.categories.map((c) => [c.id, c]));
  const typeMap = new Map(refs.problemTypes.map((t) => [t.id, t]));
  const teamMap = new Map(refs.responsibleTeams.map((t) => [t.id, t]));
  const assetMap = new Map(refs.assets.map((a) => [a.id, a]));

  const complaintAttachmentByProblem = new Map<string, string>();
  const proofAttachmentByProblem = new Map<string, string>();
  for (const att of (attachmentsRes.data || []) as Array<Record<string, unknown>>) {
    const pid = String(att.problem_id || '');
    const fpath = String(att.file_path || '');
    const atype = String(att.attachment_type || '').toUpperCase();
    if (!pid || !fpath) continue;
    if ((atype === 'AFTER' || atype === 'RESOLUTION_PROOF') && !proofAttachmentByProblem.has(pid)) {
      proofAttachmentByProblem.set(pid, toStorageUri(STORAGE_BUCKET, fpath));
    } else if (
      (atype === 'BEFORE' || atype === 'INITIAL' || atype === 'COMPLAINT_PHOTO') &&
      !complaintAttachmentByProblem.has(pid)
    ) {
      complaintAttachmentByProblem.set(pid, toStorageUri(STORAGE_BUCKET, fpath));
    }
  }

  return await Promise.all(
    rows.map(async (r) => {
      const id = String(r.id);
      const loc = locMap.get(String(r.location_id || ''));
      const cat = catMap.get(String(r.category_id || ''));
      const ptype = r.problem_type_id ? typeMap.get(String(r.problem_type_id)) : undefined;
      const team = teamMap.get(String(r.responsible_team_id || ''));
      const asset = r.asset_id ? assetMap.get(String(r.asset_id)) : undefined;

      const rawPhoto =
        (typeof r.photo_url === 'string' && r.photo_url) ||
        complaintAttachmentByProblem.get(id) ||
        undefined;
      const rawProof =
        (typeof r.resolution_proof_url === 'string' && r.resolution_proof_url) ||
        proofAttachmentByProblem.get(id) ||
        undefined;

      const [photoUrl, resolutionProofUrl] = await Promise.all([
        resolveEvidenceUrl(supabase, rawPhoto),
        resolveEvidenceUrl(supabase, rawProof),
      ]);

      return {
        id,
        ticketId: String(r.ticket_id),
        reporterId: String(r.reporter_id),
        reporterName: String(r.reporter_name || 'MAMCET User'),
        reporterEmail: String(r.reporter_email || ''),
        reporterRole: normalizeRole(typeof r.reporter_role === 'string' ? r.reporter_role : undefined),
        locationId: String(r.location_id || ''),
        locationName: loc?.name || 'IT Block Zone',
        locationType: loc?.locationType || 'CLASSROOM',
        floorName: loc?.floorName || 'Ground Floor',
        buildingName: loc?.buildingName || 'IT Block',
        assetId: r.asset_id ? String(r.asset_id) : undefined,
        assetName: asset?.name,
        assetCode: asset?.assetCode,
        assetType: asset?.assetType,
        categoryId: String(r.category_id || ''),
        categoryName: cat?.name || 'Infrastructure Issue',
        problemTypeId: r.problem_type_id ? String(r.problem_type_id) : undefined,
        problemTypeName: ptype?.name,
        title: String(r.title || 'Facility Problem Report'),
        description: String(r.description || ''),
        photoUrl,
        severity: (String(r.severity || 'MEDIUM').toUpperCase() as SeverityLevel),
        aiSuggestedSeverity: r.ai_suggested_severity
          ? (String(r.ai_suggested_severity).toUpperCase() as SeverityLevel)
          : undefined,
        aiConfidence: typeof r.ai_confidence === 'number' ? r.ai_confidence : undefined,
        aiAnalysisNotes: typeof r.ai_analysis_notes === 'string' ? r.ai_analysis_notes : undefined,
        responsibleTeamId: String(r.responsible_team_id || ''),
        responsibleTeamName: team?.name || 'IT Technical Support',
        assignedStaffId: r.assigned_staff_id ? String(r.assigned_staff_id) : undefined,
        assignedStaffName:
          typeof r.assigned_staff_name === 'string' ? r.assigned_staff_name : undefined,
        status: isVerifiedClosedStatus(
          typeof r.status === 'string' ? r.status : undefined,
          typeof r.resolution_status === 'string' ? r.resolution_status : undefined,
          typeof r.reporter_confirmation === 'string' ? r.reporter_confirmation : undefined
        )
          ? 'CONFIRMED'
          : normalizeTicketStatus(
              String(r.status || 'SUBMITTED'),
              typeof r.resolution_status === 'string' ? r.resolution_status : undefined
            ),
        resolutionStatus: (String(r.resolution_status || 'UNRESOLVED').toUpperCase() as ProblemTicket['resolutionStatus']),
        reporterConfirmation: (String(r.reporter_confirmation || 'NOT_APPLICABLE').toUpperCase() as ProblemTicket['reporterConfirmation']),
        resolutionNotes:
          typeof r.resolution_notes === 'string' ? r.resolution_notes : undefined,
        resolutionProofUrl,
        resolvedAt: typeof r.resolved_at === 'string' ? r.resolved_at : undefined,
        resolvedByStaffName:
          typeof r.resolved_by_staff_name === 'string' ? r.resolved_by_staff_name : undefined,
        confirmationFeedback:
          typeof r.confirmation_feedback === 'string' ? r.confirmation_feedback : undefined,
        confirmedAt: typeof r.confirmed_at === 'string' ? r.confirmed_at : undefined,
        reopenedCount: Number(r.reopened_count ?? 0),
        createdAt: String(r.created_at || new Date().toISOString()),
        updatedAt: String(r.updated_at || r.created_at || new Date().toISOString()),
      };
    })
  );
}

export async function listSupabaseProblems(
  supabase: SupabaseClient,
  user: User
): Promise<ProblemTicket[]> {
  const serviceClient = createSupabaseServiceClient();
  const client = serviceClient || supabase;
  const isAdminUser =
    normalizeRole(user.role) === 'ADMIN' || isConfiguredAdminEmail(user.email);

  let query = client
    .from('problems')
    .select('*')
    .order('created_at', { ascending: false });

  if (!isAdminUser) {
    query = query.or(
      `reporter_id.eq.${user.id},reporter_email.ilike.${user.email.toLowerCase().trim()}`
    );
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch complaints from Supabase: ${error.message}`);
  }

  return await mapProblemRowsToTickets(
    client,
    (data || []) as Array<Record<string, unknown>>
  );
}

export interface CreateSupabaseProblemInput {
  locationId: string;
  locationName?: string;
  floorName?: string;
  categoryId: string;
  categoryName?: string;
  problemTypeId?: string;
  problemTypeName?: string;
  assetId?: string;
  assetName?: string;
  title: string;
  description: string;
  photoUrl?: string;
  severity: SeverityLevel;
  aiSuggestedSeverity?: SeverityLevel;
  aiConfidence?: number;
  aiAnalysisNotes?: string;
  responsibleTeamId?: string;
  responsibleTeamName?: string;
}

export async function createSupabaseProblem(
  supabase: SupabaseClient,
  authUser: SupabaseAuthUser,
  input: CreateSupabaseProblemInput
): Promise<ProblemTicket> {
  // Sync user profile and hydrate reference metadata in parallel
  const serviceClient = createSupabaseServiceClient();
  const dbClient = serviceClient || supabase;
  const [profile, refs] = await Promise.all([
    ensureSupabaseUserProfile(supabase, authUser),
    fetchSupabaseReferenceData(dbClient),
  ]);

  // Resolve real Supabase UUIDs cleanly
  let resolvedLocationId = isUuid(input.locationId) ? input.locationId : '';
  if (!resolvedLocationId) {
    const matchLoc =
      refs.locations.find(
        (l) =>
          l.name.toLowerCase() === (input.locationName || '').toLowerCase() &&
          (!input.floorName || l.floorName.toLowerCase() === input.floorName.toLowerCase())
      ) ||
      refs.locations.find(
        (l) => l.name.toLowerCase() === (input.locationName || '').toLowerCase()
      ) ||
      refs.locations[0];
    if (matchLoc && isUuid(matchLoc.id)) {
      resolvedLocationId = matchLoc.id;
    }
  }

  let resolvedCategoryId = isUuid(input.categoryId) ? input.categoryId : '';
  if (!resolvedCategoryId) {
    const matchCat =
      refs.categories.find(
        (c) =>
          c.name.toLowerCase() === (input.categoryName || '').toLowerCase() ||
          input.categoryId.toLowerCase().includes(c.slug.toLowerCase())
      ) || refs.categories[0];
    if (matchCat && isUuid(matchCat.id)) {
      resolvedCategoryId = matchCat.id;
    }
  }

  let resolvedTypeId: string | null = isUuid(input.problemTypeId)
    ? input.problemTypeId
    : null;
  if (!resolvedTypeId && input.problemTypeName) {
    const matchType = refs.problemTypes.find(
      (pt) => pt.name.toLowerCase() === input.problemTypeName?.toLowerCase()
    );
    if (matchType && isUuid(matchType.id)) {
      resolvedTypeId = matchType.id;
    }
  }

  let resolvedAssetId: string | null = isUuid(input.assetId) ? input.assetId : null;
  if (!resolvedAssetId && input.assetName) {
    const matchAsset = refs.assets.find(
      (a) => a.name.toLowerCase() === input.assetName?.toLowerCase()
    );
    if (matchAsset && isUuid(matchAsset.id)) {
      resolvedAssetId = matchAsset.id;
    }
  }

  let resolvedTeamId = isUuid(input.responsibleTeamId || '')
    ? (input.responsibleTeamId as string)
    : '';
  if (!resolvedTeamId) {
    const matchTeam =
      refs.responsibleTeams.find(
        (t) => t.name.toLowerCase() === (input.responsibleTeamName || '').toLowerCase()
      ) || refs.responsibleTeams[0];
    if (matchTeam && isUuid(matchTeam.id)) {
      resolvedTeamId = matchTeam.id;
    }
  }

  if (!resolvedLocationId || !resolvedCategoryId || !resolvedTeamId) {
    throw new Error(
      'Campus reference metadata (locations/categories/teams) is not yet seeded in Supabase.'
    );
  }

  // 1. Try canonical SECURITY DEFINER RPC first
  const { data: rpcProblem, error: rpcError } = await supabase.rpc(
    'submit_campus_problem',
    {
      p_location_id: resolvedLocationId,
      p_category_id: resolvedCategoryId,
      p_title: input.title.trim(),
      p_description: input.description.trim(),
      p_problem_type_id: resolvedTypeId,
      p_asset_id: resolvedAssetId,
      p_severity: input.severity,
      p_ai_suggested_severity: input.aiSuggestedSeverity || input.severity,
      p_ai_confidence:
        typeof input.aiConfidence === 'number'
          ? Math.round(input.aiConfidence <= 1 ? input.aiConfidence * 100 : input.aiConfidence)
          : 85,
      p_ai_analysis_notes:
        input.aiAnalysisNotes || 'Submitted via MAMCET CampusFix AI Reporter Portal.',
      p_responsible_team_id: resolvedTeamId,
    }
  );

  let createdRow: Record<string, unknown> | null = null;

  if (!rpcError && rpcProblem) {
    createdRow = rpcProblem as Record<string, unknown>;

    // Store photo cleanly using {collegeId}/{problemId}/before/{timestamp}-{file}
    if (input.photoUrl && createdRow.id) {
      const problemUuid = String(createdRow.id);
      const { objectPath, persistedValue } =
        await ensureCanonicalComplaintEvidencePath(
          supabase,
          problemUuid,
          'before',
          input.photoUrl,
          profile.id
        );

      if (objectPath) {
        const { error: attErr } = await supabase.rpc('register_problem_attachment', {
          p_problem_id: problemUuid,
          p_attachment_type: 'BEFORE',
          p_file_name: objectPath.split('/').pop() || 'complaint-photo.jpg',
          p_file_path: objectPath,
          p_mime_type: inferMimeTypeFromPath(objectPath),
          p_file_size_bytes: 102400,
        });
        if (attErr) {
          console.warn(
            '[createSupabaseProblem] register_problem_attachment warning:',
            attErr.message
          );
        }
      }

      const updater = serviceClient || supabase;
      await updater
        .from('problems')
        .update({ photo_url: objectPath || persistedValue })
        .eq('id', problemUuid);
      createdRow.photo_url = objectPath || persistedValue;
    }
  } else if (isRpcMissingError(rpcError)) {
    // 2. Clean direct insert fallback when RPC isn't present
    const year = new Date().getFullYear();
    const randomCode = Math.floor(100000 + Math.random() * 900000);
    const ticketId = `CF-MAM-${year}-${randomCode}`;

    const { data: insertedRow, error: insertError } = await dbClient
      .from('problems')
      .insert({
        ticket_id: ticketId,
        reporter_id: profile.id,
        reporter_email: profile.email,
        reporter_name: profile.fullName,
        reporter_role: profile.role,
        location_id: resolvedLocationId,
        asset_id: resolvedAssetId,
        category_id: resolvedCategoryId,
        problem_type_id: resolvedTypeId,
        title: input.title.trim(),
        description: input.description.trim(),
        photo_url: input.photoUrl || null,
        severity: input.severity,
        ai_suggested_severity: input.aiSuggestedSeverity || input.severity,
        ai_confidence: input.aiConfidence ?? 0.85,
        ai_analysis_notes:
          input.aiAnalysisNotes || 'Submitted via MAMCET CampusFix AI Reporter Portal.',
        responsible_team_id: resolvedTeamId,
        status: 'SUBMITTED',
        resolution_status: 'UNRESOLVED',
        reporter_confirmation: 'NOT_APPLICABLE',
        reopened_count: 0,
      })
      .select('*')
      .single();

    if (insertError || !insertedRow) {
      throw new Error(
        insertError?.message || 'Failed to persist complaint in Supabase database.'
      );
    }

    createdRow = insertedRow as Record<string, unknown>;

    await dbClient.from('problem_status_history').insert({
      problem_id: String(createdRow.id),
      previous_status: null,
      new_status: 'SUBMITTED',
      changed_by_user_id: profile.id,
      changed_by_name: profile.fullName,
      changed_by_role: profile.role,
      note: 'Complaint submitted through MAMCET CampusFix AI Portal.',
    });
  } else if (rpcError) {
    throw new Error(rpcError.message || 'Complaint submission failed.');
  }

  if (!createdRow) {
    throw new Error('Complaint creation returned empty result.');
  }

  const mapped = await mapProblemRowsToTickets(dbClient, [createdRow]);
  return mapped[0];
}

export async function getSupabaseProblemDetail(
  supabase: SupabaseClient,
  idOrTicketId: string,
  user: User
): Promise<{
  ticket: ProblemTicket;
  history: StatusHistoryItem[];
  comments: CommentItem[];
} | null> {
  const client = createSupabaseServiceClient() || supabase;
  const clean = idOrTicketId.trim();

  const query = isUuid(clean)
    ? client.from('problems').select('*').eq('id', clean).maybeSingle()
    : client.from('problems').select('*').ilike('ticket_id', clean).maybeSingle();

  const { data: rawTicket, error } = await query;
  if (error || !rawTicket) return null;

  const tickets = await mapProblemRowsToTickets(client, [
    rawTicket as Record<string, unknown>,
  ]);
  const ticket = tickets[0];
  if (!ticket) return null;

  const isAdmin = normalizeRole(user.role) === 'ADMIN';
  const isReporter =
    ticket.reporterId === user.id ||
    ticket.reporterEmail.toLowerCase() === user.email.toLowerCase();

  if (!isAdmin && !isReporter) {
    throw new Error('FORBIDDEN');
  }

  const [historyRes, commentsRes] = await Promise.all([
    client
      .from('problem_status_history')
      .select('*')
      .eq('problem_id', ticket.id)
      .order('created_at', { ascending: true }),
    client
      .from('problem_comments')
      .select('*')
      .eq('problem_id', ticket.id)
      .order('created_at', { ascending: true }),
  ]);

  const history: StatusHistoryItem[] = (
    (historyRes.data || []) as Array<Record<string, unknown>>
  ).map((h) => ({
    id: String(h.id),
    problemId: String(h.problem_id),
    ticketId: ticket.ticketId,
    previousStatus: h.previous_status
      ? normalizeTicketStatus(String(h.previous_status))
      : null,
    newStatus: normalizeTicketStatus(String(h.new_status)),
    changedByUserId: String(h.changed_by_user_id),
    changedByName: String(h.changed_by_name || 'MAMCET User'),
    changedByRole: normalizeRole(
      typeof h.changed_by_role === 'string' ? h.changed_by_role : undefined
    ),
    note: typeof h.note === 'string' ? h.note : undefined,
    createdAt: String(h.created_at || new Date().toISOString()),
  }));

  const comments: CommentItem[] = (
    (commentsRes.data || []) as Array<Record<string, unknown>>
  )
    .filter((c) => isAdmin || !Boolean(c.is_internal_only))
    .map((c) => ({
      id: String(c.id),
      problemId: String(c.problem_id),
      userId: String(c.user_id),
      userName: String(c.author_name || 'MAMCET User'),
      userRole: normalizeRole(
        typeof c.author_role === 'string' ? c.author_role : undefined
      ),
      comment: String(c.comment || ''),
      isInternalOnly: Boolean(c.is_internal_only),
      createdAt: String(c.created_at || new Date().toISOString()),
    }));

  return { ticket, history, comments };
}

export async function transitionSupabaseProblem(
  supabase: SupabaseClient,
  actor: User,
  idOrTicketId: string,
  params: {
    action: 'START_WORK' | 'MARK_RESOLVED' | 'UPDATE';
    status?: string;
    resolutionNotes?: string;
    resolutionProofUrl?: string;
    severity?: SeverityLevel;
  }
): Promise<ProblemTicket> {
  const serviceClient = createSupabaseServiceClient();
  const client = serviceClient || supabase;
  const detail = await getSupabaseProblemDetail(client, idOrTicketId, actor);
  if (!detail) {
    throw new Error('Ticket not found.');
  }

  const ticket = detail.ticket;

  // Read authoritative raw status directly from DB to step cleanly
  const { data: liveRow } = await client
    .from('problems')
    .select('id, status, resolution_proof_url, resolution_notes')
    .eq('id', ticket.id)
    .maybeSingle();

  const rawPrev = String(liveRow?.status || ticket.status).toUpperCase();
  const isAlreadyAwaitingConfirm =
    rawPrev === 'RESOLVED_BY_STAFF' || rawPrev === 'AWAITING_CONFIRMATION';
  const isAlreadyClosed = rawPrev === 'CONFIRMED' || rawPrev === 'CLOSED';

  if (isAlreadyClosed) {
    throw new Error('Verified/closed complaints cannot be modified.');
  }

  // Helper to invoke staff_transition_problem strictly with allowed targets: IN_PROGRESS | RESOLVED_BY_STAFF
  const invokeStaffStep = async (
    targetStatus: 'IN_PROGRESS' | 'RESOLVED_BY_STAFF',
    note: string,
    resNotes: string | null = null,
    resProofPath: string | null = null
  ): Promise<{
    row: Record<string, unknown> | null;
    error: { code?: string; message?: string } | null;
  }> => {
    const res = await supabase.rpc('staff_transition_problem', {
      p_problem_id: ticket.id,
      p_new_status: targetStatus,
      p_note: note,
      p_resolution_notes: resNotes,
      p_resolution_proof_url: resProofPath,
    });
    return {
      row: !res.error && res.data ? (res.data as Record<string, unknown>) : null,
      error: res.error,
    };
  };

  if (params.action === 'MARK_RESOLVED') {
    const notes = (params.resolutionNotes || '').trim();
    const proofUrl = (params.resolutionProofUrl || '').trim();
    if (notes.length < 5) {
      throw new Error('Resolution notes (at least 5 characters) are required.');
    }
    if (!proofUrl) {
      throw new Error('After-work evidence photo is required before marking resolved.');
    }

    const { objectPath: canonicalProofPath, persistedValue } =
      await ensureCanonicalComplaintEvidencePath(
        supabase,
        ticket.id,
        'after',
        proofUrl,
        actor.id
      );

    // Idempotent guard: already RESOLVED_BY_STAFF or AWAITING_CONFIRMATION -> return cleanly
    if (isAlreadyAwaitingConfirm) {
      if (canonicalProofPath) {
        await supabase.rpc('register_problem_attachment', {
          p_problem_id: ticket.id,
          p_attachment_type: 'AFTER',
          p_file_name: canonicalProofPath.split('/').pop() || 'resolution-proof.jpg',
          p_file_path: canonicalProofPath,
          p_mime_type: inferMimeTypeFromPath(canonicalProofPath),
          p_file_size_bytes: 102400,
        });

        if (serviceClient && !liveRow?.resolution_proof_url) {
          await serviceClient
            .from('problems')
            .update({
              resolution_notes: notes || liveRow?.resolution_notes,
              resolution_proof_url: canonicalProofPath,
            })
            .eq('id', ticket.id);
        }
      }

      const refreshed = await getSupabaseProblemDetail(client, ticket.id, actor);
      return refreshed ? refreshed.ticket : ticket;
    }

    let updatedRow: Record<string, unknown> | null = null;
    let rpcError: { code?: string; message?: string } | null = null;

    if (canonicalProofPath) {
      // Step directly to IN_PROGRESS first when ticket is SUBMITTED/REPORTED/ASSIGNED/REOPENED
      if (rawPrev !== 'IN_PROGRESS') {
        const stepProgress = await invokeStaffStep(
          'IN_PROGRESS',
          `Work in progress by Admin (${actor.fullName}).`
        );
        if (stepProgress.error) {
          rpcError = stepProgress.error;
        } else {
          updatedRow = stepProgress.row;
        }
      }

      // Transition directly from IN_PROGRESS to RESOLVED_BY_STAFF with resolution notes & proof
      if (!rpcError) {
        const stepResolved = await invokeStaffStep(
          'RESOLVED_BY_STAFF',
          `Admin ${actor.fullName} uploaded resolution proof and marked resolved.`,
          notes,
          canonicalProofPath
        );
        if (stepResolved.error) {
          rpcError = stepResolved.error;
        } else {
          updatedRow = stepResolved.row;
        }
      }
    }

    if (rpcError || !canonicalProofPath) {
      if (rpcError && !isRpcMissingError(rpcError) && !serviceClient) {
        throw new Error(rpcError.message);
      }
      const now = new Date().toISOString();
      const { data: directUpdated, error: updErr } = await client
        .from('problems')
        .update({
          status: 'RESOLVED_BY_STAFF',
          resolution_status: 'RESOLVED_PENDING_CONFIRMATION',
          reporter_confirmation: 'PENDING',
          resolution_notes: notes,
          resolution_proof_url: canonicalProofPath || persistedValue,
          resolved_at: now,
          resolved_by_staff_name: actor.fullName,
          assigned_staff_id: ticket.assignedStaffId || actor.id,
          assigned_staff_name: ticket.assignedStaffName || actor.fullName,
        })
        .eq('id', ticket.id)
        .select('*')
        .single();

      if (updErr || !directUpdated) {
        throw new Error(updErr?.message || 'Failed to update ticket resolution.');
      }

      updatedRow = directUpdated as Record<string, unknown>;
      await client.from('problem_status_history').insert({
        problem_id: ticket.id,
        previous_status: rawPrev,
        new_status: 'RESOLVED_BY_STAFF',
        changed_by_user_id: actor.id,
        changed_by_name: actor.fullName,
        changed_by_role: actor.role,
        note: `Resolution submitted: "${notes}". Awaiting reporter confirmation.`,
      });
    }

    if (updatedRow && canonicalProofPath) {
      const { error: attErr } = await supabase.rpc('register_problem_attachment', {
        p_problem_id: ticket.id,
        p_attachment_type: 'AFTER',
        p_file_name: canonicalProofPath.split('/').pop() || 'resolution-proof.jpg',
        p_file_path: canonicalProofPath,
        p_mime_type: inferMimeTypeFromPath(canonicalProofPath),
        p_file_size_bytes: 102400,
      });
      if (attErr) {
        console.warn(
          '[transitionSupabaseProblem] register_problem_attachment warning:',
          attErr.message
        );
      }
    }

    const mapped = await mapProblemRowsToTickets(client, updatedRow ? [updatedRow] : []);
    return mapped[0];
  }

  // START_WORK -> IN_PROGRESS directly
  if (rawPrev === 'IN_PROGRESS' || isAlreadyAwaitingConfirm) {
    const refreshed = await getSupabaseProblemDetail(client, ticket.id, actor);
    return refreshed ? refreshed.ticket : ticket;
  }

  const stepProg = await invokeStaffStep(
    'IN_PROGRESS',
    `Marked IN_PROGRESS by Admin (${actor.fullName}).`
  );
  let updatedRow = stepProg.row;
  const rpcError = stepProg.error;

  if (rpcError) {
    if (!isRpcMissingError(rpcError) && !serviceClient) {
      throw new Error(rpcError.message);
    }
    const { data: directUpdated, error: updErr } = await client
      .from('problems')
      .update({
        status: 'IN_PROGRESS',
        resolution_status: 'IN_PROGRESS',
        assigned_staff_id: ticket.assignedStaffId || actor.id,
        assigned_staff_name: ticket.assignedStaffName || actor.fullName,
        ...(params.severity ? { severity: params.severity } : {}),
      })
      .eq('id', ticket.id)
      .select('*')
      .single();

    if (updErr || !directUpdated) {
      throw new Error(updErr?.message || 'Failed to update ticket status.');
    }
    updatedRow = directUpdated as Record<string, unknown>;
    await client.from('problem_status_history').insert({
      problem_id: ticket.id,
      previous_status: rawPrev,
      new_status: 'IN_PROGRESS',
      changed_by_user_id: actor.id,
      changed_by_name: actor.fullName,
      changed_by_role: actor.role,
      note: `Work started by ${actor.fullName}.`,
    });
  }

  const mapped = await mapProblemRowsToTickets(client, updatedRow ? [updatedRow] : []);
  return mapped[0];
}

export async function attachSupabaseComplaintPhoto(
  supabase: SupabaseClient,
  actor: User,
  idOrTicketId: string,
  photoUrl: string
): Promise<ProblemTicket> {
  const serviceClient = createSupabaseServiceClient();
  const client = serviceClient || supabase;
  const detail = await getSupabaseProblemDetail(client, idOrTicketId, actor);
  if (!detail) {
    throw new Error('Ticket not found.');
  }

  const ticket = detail.ticket;
  const isOwner =
    ticket.reporterId === actor.id ||
    ticket.reporterEmail.toLowerCase() === actor.email.toLowerCase();
  const isAdmin = normalizeRole(actor.role) === 'ADMIN';

  if (!isOwner && !isAdmin) {
    throw new Error('FORBIDDEN');
  }

  const { objectPath, persistedValue } =
    await ensureCanonicalComplaintEvidencePath(
      supabase,
      ticket.id,
      'before',
      photoUrl,
      actor.id
    );

  if (objectPath) {
    const { error: attErr } = await supabase.rpc('register_problem_attachment', {
      p_problem_id: ticket.id,
      p_attachment_type: 'BEFORE',
      p_file_name: objectPath.split('/').pop() || 'complaint-photo.jpg',
      p_file_path: objectPath,
      p_mime_type: inferMimeTypeFromPath(objectPath),
      p_file_size_bytes: 102400,
    });
    if (attErr) {
      console.warn(
        '[attachSupabaseComplaintPhoto] register_problem_attachment warning:',
        attErr.message
      );
    }
  }

  const valueToSave = objectPath || persistedValue;
  const { data: updatedRow, error: updErr } = await client
    .from('problems')
    .update({ photo_url: valueToSave })
    .eq('id', ticket.id)
    .select('*')
    .maybeSingle();

  if (updErr) {
    console.warn('[attachSupabaseComplaintPhoto] problems.photo_url update warning:', updErr.message);
  }

  if (updatedRow) {
    const mapped = await mapProblemRowsToTickets(client, [
      updatedRow as Record<string, unknown>,
    ]);
    return mapped[0];
  }

  const refreshed = await getSupabaseProblemDetail(client, ticket.id, actor);
  return refreshed ? refreshed.ticket : ticket;
}

export async function confirmSupabaseProblem(
  supabase: SupabaseClient,
  reporter: User,
  idOrTicketId: string,
  isSatisfied: boolean,
  feedback: string
): Promise<ProblemTicket> {
  const client = createSupabaseServiceClient() || supabase;
  const detail = await getSupabaseProblemDetail(client, idOrTicketId, reporter);
  if (!detail) {
    throw new Error('Ticket not found.');
  }

  const ticket = detail.ticket;
  const isOwner =
    ticket.reporterId === reporter.id ||
    ticket.reporterEmail.toLowerCase() === reporter.email.toLowerCase();

  if (!isOwner) {
    throw new Error('Only the original ticket reporter can confirm or reopen resolution.');
  }

  const cleanFeedback = feedback.trim();
  if (!isSatisfied && cleanFeedback.length < 3) {
    throw new Error('Please provide feedback (minimum 3 characters) when reopening a ticket.');
  }

  // Idempotent return if already confirmed & reporter confirms again
  if (
    isSatisfied &&
    isVerifiedClosedStatus(
      ticket.status,
      ticket.resolutionStatus,
      ticket.reporterConfirmation
    )
  ) {
    return ticket;
  }

  const { data: rpcUpdated, error: rpcError } = await supabase.rpc(
    'reporter_confirm_problem',
    {
      p_problem_id: ticket.id,
      p_is_satisfied: isSatisfied,
      p_feedback: cleanFeedback || (isSatisfied ? 'Verified satisfied by reporter.' : null),
    }
  );

  let updatedRow: Record<string, unknown> | null =
    !rpcError && rpcUpdated ? (rpcUpdated as Record<string, unknown>) : null;

  if (rpcError) {
    const now = new Date().toISOString();
    const candidateStatuses: TicketStatus[] = isSatisfied
      ? ['CONFIRMED', 'CLOSED']
      : ['REOPENED'];

    let lastUpdError: string | null = null;
    for (const candidateStatus of candidateStatuses) {
      const { data: directUpdated, error: updErr } = await client
        .from('problems')
        .update({
          status: candidateStatus,
          resolution_status: isSatisfied ? 'CONFIRMED_RESOLVED' : 'UNRESOLVED',
          reporter_confirmation: isSatisfied ? 'CONFIRMED' : 'REOPENED',
          confirmation_feedback:
            cleanFeedback || (isSatisfied ? 'Verified satisfied by reporter.' : ''),
          confirmed_at: isSatisfied ? now : null,
          reopened_count: isSatisfied ? ticket.reopenedCount : ticket.reopenedCount + 1,
          ...(isSatisfied
            ? {}
            : {
                resolution_notes: null,
                resolution_proof_url: null,
                resolved_at: null,
              }),
        })
        .eq('id', ticket.id)
        .select('*')
        .maybeSingle();

      if (!updErr && directUpdated) {
        updatedRow = directUpdated as Record<string, unknown>;
        await client.from('problem_status_history').insert({
          problem_id: ticket.id,
          previous_status: ticket.status,
          new_status: candidateStatus,
          changed_by_user_id: reporter.id,
          changed_by_name: reporter.fullName,
          changed_by_role: reporter.role,
          note: isSatisfied
            ? `Reporter confirmed resolution: "${cleanFeedback || 'Satisfied'}"`
            : `Reporter reopened ticket: "${cleanFeedback}"`,
        });
        lastUpdError = null;
        break;
      }
      lastUpdError = updErr?.message || null;
    }

    if (!updatedRow) {
      throw new Error(
        lastUpdError || rpcError.message || 'Failed to submit reporter verification.'
      );
    }
  }

  if (updatedRow) {
    const mapped = await mapProblemRowsToTickets(client, [updatedRow]);
    if (mapped[0]) return mapped[0];
  }

  const refreshed = await getSupabaseProblemDetail(client, ticket.id, reporter);
  return refreshed ? refreshed.ticket : ticket;
}

export async function addSupabaseComment(
  supabase: SupabaseClient,
  actor: User,
  idOrTicketId: string,
  comment: string,
  isInternalOnly: boolean
): Promise<CommentItem> {
  const serviceClient = createSupabaseServiceClient();
  const client = serviceClient || supabase;
  const detail = await getSupabaseProblemDetail(client, idOrTicketId, actor);
  if (!detail) {
    throw new Error('Ticket not found.');
  }

  const safeInternal = Boolean(isInternalOnly) && normalizeRole(actor.role) === 'ADMIN';
  const { data: rpcComment, error: rpcError } = await supabase.rpc('add_campus_comment', {
    p_problem_id: detail.ticket.id,
    p_comment: comment.trim(),
    p_is_internal_only: safeInternal,
  });

  if (!rpcError && rpcComment) {
    const c = rpcComment as Record<string, unknown>;
    return {
      id: String(c.id),
      problemId: String(c.problem_id),
      userId: String(c.user_id),
      userName: String(c.author_name || actor.fullName),
      userRole: normalizeRole(typeof c.author_role === 'string' ? c.author_role : actor.role),
      comment: String(c.comment || comment.trim()),
      isInternalOnly: Boolean(c.is_internal_only),
      createdAt: String(c.created_at || new Date().toISOString()),
    };
  }

  const { data: inserted, error } = await client
    .from('problem_comments')
    .insert({
      problem_id: detail.ticket.id,
      user_id: actor.id,
      author_name: actor.fullName,
      author_role: actor.role,
      comment: comment.trim(),
      is_internal_only: safeInternal,
    })
    .select('*')
    .single();

  if (error || !inserted) {
    throw new Error(error?.message || 'Failed to add comment.');
  }

  return {
    id: String(inserted.id),
    problemId: String(inserted.problem_id),
    userId: String(inserted.user_id),
    userName: String(inserted.author_name || actor.fullName),
    userRole: actor.role,
    comment: String(inserted.comment),
    isInternalOnly: Boolean(inserted.is_internal_only),
    createdAt: String(inserted.created_at || new Date().toISOString()),
  };
}

export async function getSupabaseAuditLogs(
  supabase: SupabaseClient
): Promise<AuditLogItem[]> {
  const client = createSupabaseServiceClient() || supabase;
  const { data, error } = await client
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) return [];
  return ((data || []) as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    userEmail: String(row.user_email || ''),
    action: String(row.action || ''),
    resourceType: String(row.resource_type || ''),
    resourceId: String(row.resource_id || ''),
    details:
      row.details && typeof row.details === 'object'
        ? (row.details as Record<string, unknown>)
        : undefined,
    ipAddress: typeof row.ip_address === 'string' ? row.ip_address : undefined,
    createdAt: String(row.created_at || new Date().toISOString()),
  }));
}

export function computeAnalyticsFromProblems(
  problems: ProblemTicket[]
): AnalyticsMetrics {
  const totalReports = problems.length;
  const normalized = problems.map((p) => ({
    ...p,
    normStatus: normalizeTicketStatus(p.status),
  }));

  const pendingReview = normalized.filter((p) => p.normStatus === 'SUBMITTED').length;
  const inProgress = normalized.filter(
    (p) => p.normStatus === 'IN_PROGRESS' || p.normStatus === 'REOPENED'
  ).length;
  const awaitingConfirmation = normalized.filter(
    (p) => p.normStatus === 'AWAITING_CONFIRMATION'
  ).length;
  const successfullyClosed = normalized.filter(
    (p) => p.normStatus === 'CONFIRMED'
  ).length;
  const activeReports = totalReports - successfullyClosed;
  const criticalIssues = normalized.filter((p) => p.severity === 'CRITICAL').length;
  const reopenedCount = normalized.reduce((acc, p) => acc + (p.reopenedCount || 0), 0);

  const byLocationMap = new Map<string, number>();
  const byCategoryMap = new Map<string, number>();
  const severities: SeverityLevel[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
  const statuses: TicketStatus[] = [
    'SUBMITTED',
    'IN_PROGRESS',
    'AWAITING_CONFIRMATION',
    'CONFIRMED',
    'REOPENED',
  ];

  for (const p of normalized) {
    byLocationMap.set(p.locationName, (byLocationMap.get(p.locationName) || 0) + 1);
    byCategoryMap.set(p.categoryName, (byCategoryMap.get(p.categoryName) || 0) + 1);
  }

  return {
    totalReports,
    activeReports,
    pendingReview,
    inProgress,
    awaitingConfirmation,
    successfullyClosed,
    criticalIssues,
    overdueCount: 0,
    reopenedCount,
    reporterConfirmationRate:
      successfullyClosed + awaitingConfirmation > 0
        ? Math.round((successfullyClosed / (successfullyClosed + awaitingConfirmation)) * 100)
        : 100,
    avgResolutionHours: 0,
    byLocation: Array.from(byLocationMap.entries()).map(([name, count]) => ({ name, count })),
    byCategory: Array.from(byCategoryMap.entries()).map(([name, count]) => ({ name, count })),
    bySeverity: severities.map((severity) => ({
      severity,
      count: normalized.filter((p) => p.severity === severity).length,
    })),
    byStatus: statuses.map((status) => ({
      status,
      count: normalized.filter((p) => p.normStatus === status).length,
    })),
  };
}
