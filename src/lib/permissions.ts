import { Status, UserRole } from '../types';

/**
 * Canonical role names aligned with the CampusFix database and RBAC specification.
 */
export type CanonicalRole =
  | 'STUDENT'
  | 'RESPONSIBLE_STAFF'
  | 'TECHNICIAN'
  | 'COORDINATOR'
  | 'HOD'
  | 'IT_ADMIN'
  | 'SUPER_ADMIN';

export type AppPermission =
  | 'report_problem'
  | 'view_own_complaints'
  | 'view_assigned_complaints'
  | 'view_department_complaints'
  | 'view_all_college_complaints'
  | 'upload_evidence'
  | 'add_comment'
  | 'accept_work'
  | 'start_work'
  | 'add_progress_update'
  | 'mark_work_completed'
  | 'verify_resolution'
  | 'reopen_complaint'
  | 'assign_staff'
  | 'reassign_department'
  | 'override_priority'
  | 'manage_users'
  | 'manage_departments'
  | 'manage_locations'
  | 'manage_categories'
  | 'manage_routing'
  | 'manage_sla'
  | 'declare_incident'
  | 'view_reports'
  | 'view_audit_logs'
  | 'manage_tenants';

const ROLE_ALIAS_MAP: Record<string, CanonicalRole> = {
  student: 'STUDENT',
  faculty: 'STUDENT', // Faculty reports & verifies issues under reporter permissions unless elevated
  staff: 'RESPONSIBLE_STAFF',
  responsible_staff: 'RESPONSIBLE_STAFF',
  technician: 'TECHNICIAN',
  coordinator: 'COORDINATOR',
  hod: 'HOD',
  admin: 'IT_ADMIN',
  it_admin: 'IT_ADMIN',
  superadmin: 'SUPER_ADMIN',
  super_admin: 'SUPER_ADMIN',
};

/**
 * Normalizes any database or UI role string into a CanonicalRole.
 * Defaults unknown/empty roles to least-privilege STUDENT.
 */
export function normalizeCanonicalRole(role?: string | null): CanonicalRole {
  if (!role) return 'STUDENT';
  const normalized = role.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return ROLE_ALIAS_MAP[normalized] ?? 'STUDENT';
}

/**
 * Maps a CanonicalRole back to the UI UserRole used by layout components.
 */
export function toUiRole(role: CanonicalRole): UserRole {
  switch (role) {
    case 'SUPER_ADMIN':
      return 'superadmin';
    case 'IT_ADMIN':
      return 'admin';
    case 'COORDINATOR':
    case 'HOD':
      return 'coordinator';
    case 'RESPONSIBLE_STAFF':
    case 'TECHNICIAN':
      return 'staff';
    case 'STUDENT':
    default:
      return 'student';
  }
}

export const ROLE_PERMISSIONS: Record<CanonicalRole, ReadonlySet<AppPermission>> = {
  STUDENT: new Set<AppPermission>([
    'report_problem',
    'view_own_complaints',
    'upload_evidence',
    'add_comment',
    'verify_resolution',
    'reopen_complaint',
  ]),
  RESPONSIBLE_STAFF: new Set<AppPermission>([
    'report_problem',
    'view_own_complaints',
    'view_assigned_complaints',
    'upload_evidence',
    'add_comment',
    'accept_work',
    'start_work',
    'add_progress_update',
    'mark_work_completed',
  ]),
  TECHNICIAN: new Set<AppPermission>([
    'report_problem',
    'view_own_complaints',
    'view_assigned_complaints',
    'upload_evidence',
    'add_comment',
    'accept_work',
    'start_work',
    'add_progress_update',
    'mark_work_completed',
  ]),
  COORDINATOR: new Set<AppPermission>([
    'report_problem',
    'view_own_complaints',
    'view_assigned_complaints',
    'view_department_complaints',
    'upload_evidence',
    'add_comment',
    'accept_work',
    'start_work',
    'add_progress_update',
    'mark_work_completed',
    'assign_staff',
    'reassign_department',
    'override_priority',
    'view_reports',
    'view_audit_logs',
  ]),
  HOD: new Set<AppPermission>([
    'report_problem',
    'view_own_complaints',
    'view_assigned_complaints',
    'view_department_complaints',
    'upload_evidence',
    'add_comment',
    'accept_work',
    'start_work',
    'add_progress_update',
    'mark_work_completed',
    'assign_staff',
    'reassign_department',
    'override_priority',
    'view_reports',
    'view_audit_logs',
  ]),
  IT_ADMIN: new Set<AppPermission>([
    'report_problem',
    'view_own_complaints',
    'view_assigned_complaints',
    'view_department_complaints',
    'view_all_college_complaints',
    'upload_evidence',
    'add_comment',
    'assign_staff',
    'reassign_department',
    'override_priority',
    'manage_users',
    'manage_departments',
    'manage_locations',
    'manage_categories',
    'manage_routing',
    'manage_sla',
    'declare_incident',
    'view_reports',
    'view_audit_logs',
  ]),
  SUPER_ADMIN: new Set<AppPermission>([
    'report_problem',
    'view_own_complaints',
    'view_assigned_complaints',
    'view_department_complaints',
    'view_all_college_complaints',
    'upload_evidence',
    'add_comment',
    'assign_staff',
    'reassign_department',
    'override_priority',
    'manage_users',
    'manage_departments',
    'manage_locations',
    'manage_categories',
    'manage_routing',
    'manage_sla',
    'declare_incident',
    'view_reports',
    'view_audit_logs',
    'manage_tenants',
  ]),
};

export function hasPermission(
  role: CanonicalRole | UserRole | string | null | undefined,
  permission: AppPermission
): boolean {
  const canonical = normalizeCanonicalRole(role);
  return ROLE_PERMISSIONS[canonical].has(permission);
}

const VIEW_ALLOWED_ROLES: Record<string, ReadonlySet<CanonicalRole>> = {
  landing: new Set(['STUDENT', 'RESPONSIBLE_STAFF', 'TECHNICIAN', 'COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN']),
  login: new Set(['STUDENT', 'RESPONSIBLE_STAFF', 'TECHNICIAN', 'COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN']),
  dashboard: new Set(['STUDENT', 'RESPONSIBLE_STAFF', 'TECHNICIAN', 'COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN']),
  'my-complaints': new Set(['STUDENT', 'RESPONSIBLE_STAFF', 'TECHNICIAN', 'COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN']),
  report: new Set(['STUDENT', 'RESPONSIBLE_STAFF', 'TECHNICIAN', 'COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN']),
  'complaint-detail': new Set(['STUDENT', 'RESPONSIBLE_STAFF', 'TECHNICIAN', 'COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN']),
  notifications: new Set(['STUDENT', 'RESPONSIBLE_STAFF', 'TECHNICIAN', 'COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN']),
  profile: new Set(['STUDENT', 'RESPONSIBLE_STAFF', 'TECHNICIAN', 'COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN']),
  'ewaste-prediction': new Set(['STUDENT', 'RESPONSIBLE_STAFF', 'TECHNICIAN', 'COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN']),
  'staff-dashboard': new Set(['RESPONSIBLE_STAFF', 'TECHNICIAN', 'COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN']),
  'admin-dashboard': new Set(['COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN']),
  'admin-routing': new Set(['COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN']),
  'admin-complaints': new Set(['COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN']),
  'admin-locations': new Set(['COORDINATOR', 'HOD', 'IT_ADMIN', 'SUPER_ADMIN']),
  'superadmin-dashboard': new Set(['SUPER_ADMIN']),
};

export function canAccessView(
  role: CanonicalRole | UserRole | string | null | undefined,
  view: string
): boolean {
  const allowed = VIEW_ALLOWED_ROLES[view];
  if (!allowed) return false;
  return allowed.has(normalizeCanonicalRole(role));
}

export function getDefaultDashboardForRole(
  role: CanonicalRole | UserRole | string | null | undefined
): string {
  const canonical = normalizeCanonicalRole(role);
  switch (canonical) {
    case 'SUPER_ADMIN':
      return 'superadmin-dashboard';
    case 'IT_ADMIN':
      return 'admin-dashboard';
    case 'COORDINATOR':
    case 'HOD':
    case 'RESPONSIBLE_STAFF':
    case 'TECHNICIAN':
      return 'staff-dashboard';
    case 'STUDENT':
    default:
      return 'dashboard';
  }
}

/**
 * Validated lifecycle transitions enforced client-side alongside database policies.
 */
const ALLOWED_STATUS_TRANSITIONS: Record<Status, ReadonlySet<Status>> = {
  Open: new Set(['Assigned', 'Accepted', 'In Progress', 'Escalated', 'Rejected']),
  Submitted: new Set(['AI Analyzed', 'Assigned', 'Accepted', 'In Progress', 'Escalated', 'Rejected']),
  'AI Analyzed': new Set(['Assigned', 'Accepted', 'In Progress', 'Escalated', 'Rejected']),
  Assigned: new Set(['Accepted', 'In Progress', 'Escalated', 'Rejected']),
  Accepted: new Set(['In Progress', 'Work Completed', 'Escalated']),
  'In Progress': new Set(['Work Completed', 'Escalated']),
  'Work Completed': new Set(['Student Verification', 'Resolved', 'Reopened']),
  'Student Verification': new Set(['Resolved', 'Reopened']),
  Reopened: new Set(['Assigned', 'Accepted', 'In Progress', 'Escalated']),
  Escalated: new Set(['Assigned', 'Accepted', 'In Progress', 'Work Completed', 'Resolved', 'Rejected']),
  Resolved: new Set(['Reopened']),
  Rejected: new Set([]),
};

export function canTransitionStatus(
  currentStatus: Status,
  nextStatus: Status,
  actorRole: CanonicalRole | UserRole | string
): { allowed: boolean; reason?: string } {
  if (currentStatus === nextStatus) {
    return { allowed: true };
  }

  const allowedTargets = ALLOWED_STATUS_TRANSITIONS[currentStatus];
  if (!allowedTargets || !allowedTargets.has(nextStatus)) {
    return {
      allowed: false,
      reason: `Invalid workflow transition from "${currentStatus}" to "${nextStatus}".`,
    };
  }

  const canonical = normalizeCanonicalRole(actorRole);

  if (canonical === 'STUDENT') {
    const studentAllowed =
      (currentStatus === 'Work Completed' || currentStatus === 'Student Verification') &&
      (nextStatus === 'Resolved' || nextStatus === 'Reopened');
    if (!studentAllowed) {
      return {
        allowed: false,
        reason: 'Students can only confirm resolution or reopen a completed complaint.',
      };
    }
  }

  if (canonical === 'RESPONSIBLE_STAFF' || canonical === 'TECHNICIAN') {
    const staffAllowed = new Set<Status>(['Accepted', 'In Progress', 'Work Completed']);
    if (!staffAllowed.has(nextStatus)) {
      return {
        allowed: false,
        reason: 'Staff can only transition assigned complaints through Accepted, In Progress, and Work Completed.',
      };
    }
  }

  return { allowed: true };
}
