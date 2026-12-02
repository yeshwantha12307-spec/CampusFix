import { getSupabaseClient } from '../../lib/supabase';
import {
  DbAsset,
  DbBuilding,
  DbCollege,
  DbDepartment,
  DbFloor,
  DbLocation,
  DbLocationCategoryMapping,
  DbProblemCategory,
  DbProblemType,
  DbResponsibleTeam,
  DbRoutingRule,
} from '../../types/database';

export interface SupabaseReferenceBundle {
  colleges: DbCollege[];
  departments: DbDepartment[];
  buildings: DbBuilding[];
  floors: DbFloor[];
  locations: DbLocation[];
  assets: DbAsset[];
  categories: DbProblemCategory[];
  problemTypes: DbProblemType[];
  locationCategoryMappings: DbLocationCategoryMapping[];
  responsibleTeams: DbResponsibleTeam[];
  routingRules: DbRoutingRule[];
}

export async function fetchReferenceData(): Promise<SupabaseReferenceBundle> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const [
    collegesRes,
    departmentsRes,
    buildingsRes,
    floorsRes,
    locationsRes,
    assetsRes,
    categoriesRes,
    typesRes,
    mappingsRes,
    teamsRes,
    rulesRes,
  ] = await Promise.all([
    client.from('colleges').select('*').order('name'),
    client.from('departments').select('*').order('name'),
    client.from('buildings').select('*').order('name'),
    client.from('floors').select('*').order('floor_number'),
    client.from('locations').select('*').eq('is_active', true).order('name'),
    client.from('assets').select('*').order('name'),
    client.from('problem_categories').select('*').eq('is_active', true).order('name'),
    client.from('problem_types').select('*').eq('is_active', true).order('name'),
    client.from('location_category_mappings').select('*'),
    client.from('responsible_teams').select('*').eq('is_active', true).order('name'),
    client.from('routing_rules').select('*').order('priority', { ascending: true }),
  ]);

  const firstError =
    collegesRes.error ||
    departmentsRes.error ||
    buildingsRes.error ||
    floorsRes.error ||
    locationsRes.error ||
    assetsRes.error ||
    categoriesRes.error ||
    typesRes.error ||
    mappingsRes.error ||
    teamsRes.error ||
    rulesRes.error;

  if (firstError) {
    throw new Error(`Failed to load campus reference data: ${firstError.message}`);
  }

  return {
    colleges: (collegesRes.data || []) as DbCollege[],
    departments: (departmentsRes.data || []) as DbDepartment[],
    buildings: (buildingsRes.data || []) as DbBuilding[],
    floors: (floorsRes.data || []) as DbFloor[],
    locations: (locationsRes.data || []) as DbLocation[],
    assets: (assetsRes.data || []) as DbAsset[],
    categories: (categoriesRes.data || []) as DbProblemCategory[],
    problemTypes: (typesRes.data || []) as DbProblemType[],
    locationCategoryMappings: (mappingsRes.data || []) as DbLocationCategoryMapping[],
    responsibleTeams: (teamsRes.data || []) as DbResponsibleTeam[],
    routingRules: (rulesRes.data || []) as DbRoutingRule[],
  };
}
