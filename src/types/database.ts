/**
 * Exact TypeScript definitions matching the 20 verified tables (180 columns)
 * in the CampusFix AI Supabase PostgreSQL database.
 */

export interface DbCollege {
  id: string;
  name: string;
  short_code: string;
  tagline: string | null;
  logo_url: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface DbDepartment {
  id: string;
  college_id: string;
  name: string;
  short_code: string;
  description: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface DbBuilding {
  id: string;
  college_id: string;
  name: string;
  code: string;
  description: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface DbFloor {
  id: string;
  building_id: string;
  name: string;
  floor_number: number;
  created_at: string | null;
  updated_at: string | null;
}

export interface DbLocation {
  id: string;
  floor_id: string;
  department_id: string | null;
  name: string;
  location_type: string;
  room_number: string | null;
  is_active: boolean | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface DbAsset {
  id: string;
  location_id: string;
  name: string;
  asset_code: string | null;
  asset_type: string;
  status: string | null;
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface DbProblemCategory {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  description: string | null;
  is_active: boolean | null;
}

export interface DbProblemType {
  id: string;
  category_id: string;
  name: string;
  default_severity: string | null;
  estimated_resolution_hours: number | null;
  is_active: boolean | null;
}

export interface DbLocationCategoryMapping {
  id: string;
  location_type: string;
  category_id: string;
  created_at: string | null;
}

export interface DbResponsibleTeam {
  id: string;
  college_id: string;
  name: string;
  code: string;
  contact_email: string | null;
  description: string | null;
  is_active: boolean | null;
}

export interface DbRoutingRule {
  id: string;
  college_id: string;
  name: string;
  location_type: string | null;
  category_id: string | null;
  severity: string | null;
  responsible_team_id: string;
  priority: number | null;
  is_active: boolean | null;
  created_at: string | null;
}

export interface DbUser {
  id: string;
  college_id: string;
  department_id: string | null;
  email: string;
  full_name: string;
  role: string;
  is_email_verified: boolean | null;
  verification_token?: string | null;
  responsible_team_id: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface DbProblem {
  id: string;
  ticket_id: string;
  reporter_id: string;
  reporter_email: string;
  reporter_name: string;
  reporter_role: string;
  location_id: string;
  asset_id: string | null;
  category_id: string;
  problem_type_id: string | null;
  title: string;
  description: string;
  photo_url: string | null;
  severity: string;
  ai_suggested_severity: string | null;
  ai_confidence: number | null;
  ai_analysis_notes: string | null;
  responsible_team_id: string;
  assigned_staff_id: string | null;
  assigned_staff_name: string | null;
  status: string;
  resolution_status: string;
  reporter_confirmation: string;
  resolution_notes: string | null;
  resolution_proof_url: string | null;
  resolved_at: string | null;
  resolved_by_staff_name: string | null;
  confirmation_feedback: string | null;
  confirmed_at: string | null;
  reopened_count: number | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface DbProblemAssignment {
  id: string;
  problem_id: string;
  assigned_by_user_id: string;
  assigned_to_user_id: string;
  team_id: string | null;
  note: string | null;
  created_at: string | null;
}

export interface DbProblemStatusHistory {
  id: string;
  problem_id: string;
  previous_status: string | null;
  new_status: string;
  changed_by_user_id: string;
  changed_by_name: string | null;
  changed_by_role: string | null;
  note: string | null;
  created_at: string | null;
}

export interface DbProblemComment {
  id: string;
  problem_id: string;
  user_id: string;
  author_name: string;
  author_role: string;
  comment: string;
  is_internal_only: boolean | null;
  created_at: string | null;
}

export interface DbAttachment {
  id: string;
  problem_id: string;
  uploaded_by_user_id: string;
  attachment_type: string;
  file_name: string;
  file_path: string;
  mime_type: string;
  file_size_bytes: number;
  created_at: string | null;
}

export interface DbReporterConfirmation {
  id: string;
  problem_id: string;
  reporter_id: string;
  is_satisfied: boolean;
  feedback: string | null;
  previous_status: string;
  resulting_status: string;
  confirmed_at: string | null;
}

export interface DbAuditLog {
  id: string;
  user_id: string | null;
  user_email: string;
  action: string;
  resource_type: string;
  resource_id: string | null;
  details: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string | null;
}

export interface DbNotification {
  id: string;
  user_id: string;
  problem_id: string | null;
  ticket_id: string | null;
  title: string;
  message: string;
  is_read: boolean | null;
  notification_type: string;
  created_at: string | null;
}
