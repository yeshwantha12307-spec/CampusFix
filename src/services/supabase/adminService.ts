import { getSupabaseClient } from '../../lib/supabase';
import { DbLocation, DbRoutingRule, DbUser } from '../../types/database';

const SAFE_USER_COLUMNS =
  'id, college_id, department_id, email, full_name, role, is_email_verified, responsible_team_id, created_at, updated_at';

export async function fetchCollegeUsers(): Promise<DbUser[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { data, error } = await client
    .from('users')
    .select(SAFE_USER_COLUMNS)
    .order('full_name', { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch users: ${error.message}`);
  }

  return (data || []) as DbUser[];
}

export async function updateCollegeUserAccount(params: {
  targetUserId: string;
  role: string;
  departmentId?: string | null;
  responsibleTeamId?: string | null;
  clearDepartment?: boolean;
  clearResponsibleTeam?: boolean;
}): Promise<DbUser> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { data, error } = await client.rpc('admin_update_user_account', {
    p_target_user_id: params.targetUserId,
    p_role: params.role,
    p_department_id: params.departmentId ?? null,
    p_responsible_team_id: params.responsibleTeamId ?? null,
    p_clear_department: params.clearDepartment ?? params.departmentId === null,
    p_clear_responsible_team: params.clearResponsibleTeam ?? params.responsibleTeamId === null,
  });

  if (error) {
    throw new Error(`User account update failed: ${error.message}`);
  }

  return data as DbUser;
}

export async function createLocationRecord(params: {
  floorId: string;
  departmentId?: string | null;
  name: string;
  locationType: string;
  roomNumber?: string | null;
}): Promise<DbLocation> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { data, error } = await client
    .from('locations')
    .insert({
      floor_id: params.floorId,
      department_id: params.departmentId ?? null,
      name: params.name.trim(),
      location_type: params.locationType,
      room_number: params.roomNumber?.trim() || null,
      is_active: true,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to create location: ${error.message}`);
  }

  return data as DbLocation;
}

export async function deactivateLocationRecord(locationId: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { error } = await client
    .from('locations')
    .update({ is_active: false })
    .eq('id', locationId);

  if (error) {
    throw new Error(`Failed to deactivate location: ${error.message}`);
  }
}

export async function createRoutingRuleRecord(params: {
  collegeId: string;
  name: string;
  locationType?: string | null;
  categoryId?: string | null;
  severity?: string | null;
  responsibleTeamId: string;
  priority?: number;
}): Promise<DbRoutingRule> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { data, error } = await client
    .from('routing_rules')
    .insert({
      college_id: params.collegeId,
      name: params.name.trim(),
      location_type: params.locationType ?? null,
      category_id: params.categoryId ?? null,
      severity: params.severity ?? null,
      responsible_team_id: params.responsibleTeamId,
      priority: params.priority ?? 10,
      is_active: true,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to create routing rule: ${error.message}`);
  }

  return data as DbRoutingRule;
}

export async function updateRoutingRuleRecord(params: {
  ruleId: string;
  name: string;
  locationType?: string | null;
  categoryId?: string | null;
  severity?: string | null;
  responsibleTeamId: string;
  priority?: number;
  isActive: boolean;
}): Promise<DbRoutingRule> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { data, error } = await client
    .from('routing_rules')
    .update({
      name: params.name.trim(),
      location_type: params.locationType ?? null,
      category_id: params.categoryId ?? null,
      severity: params.severity ?? null,
      responsible_team_id: params.responsibleTeamId,
      priority: params.priority ?? 10,
      is_active: params.isActive,
    })
    .eq('id', params.ruleId)
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to update routing rule: ${error.message}`);
  }

  return data as DbRoutingRule;
}

export async function toggleRoutingRuleRecord(ruleId: string, nextActive: boolean): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { error } = await client
    .from('routing_rules')
    .update({ is_active: nextActive })
    .eq('id', ruleId);

  if (error) {
    throw new Error(`Failed to toggle routing rule: ${error.message}`);
  }
}

export async function deleteRoutingRuleRecord(ruleId: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client is not configured.');

  const { error } = await client.from('routing_rules').delete().eq('id', ruleId);

  if (error) {
    throw new Error(`Failed to delete routing rule: ${error.message}`);
  }
}
