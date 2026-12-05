// ==============================================================================
// CAMPUSFIX AI — 2-PORTAL AUTHENTICATION & ROLE-BASED ACCESS CONTROL
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// Portals: Reporter Portal (/dashboard, /report) & Admin Portal (/admin)
// ==============================================================================

import { User, UserRole, ProblemTicket, TicketStatus } from '@/types';
import { INSTITUTION } from './constants';

export const MANDATORY_DOMAIN = INSTITUTION.domain; // 'mamcet.com'

/**
 * Strictly hardcoded single authorized Administrator account.
 * Every other @mamcet.com user is provisioned solely as a Reporter (STUDENT or FACULTY).
 */
export const ADMIN_EMAILS = ['yeshwanth.it24@mamcet.com'] as const;

const ADMIN_ROLE_ALIASES = new Set([
  'ADMIN',
  'IT_ADMIN',
  'SUPER_ADMIN',
  'SUPERADMIN',
  'HOD',
  'COORDINATOR',
  'RESPONSIBLE_STAFF',
  'TECHNICIAN',
  'STAFF',
]);

/**
 * Normalizes any DB or legacy role string into the clean 2-portal model:
 * - Legacy staff/tech/coordinator/hod/admin variants -> 'ADMIN'
 * - 'FACULTY' -> 'FACULTY'
 * - 'STUDENT' (or default) -> 'STUDENT'
 */
export function normalizeRole(rawRole?: string | null): UserRole {
  if (!rawRole || typeof rawRole !== 'string') return 'STUDENT';
  const normalized = rawRole.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (ADMIN_ROLE_ALIASES.has(normalized)) {
    return 'ADMIN';
  }
  if (normalized === 'FACULTY') {
    return 'FACULTY';
  }
  return 'STUDENT';
}

/**
 * Returns true when a complaint has been verified and closed by the reporter
 * across current/legacy status & resolutionStatus conventions.
 */
export function isVerifiedClosedStatus(
  status?: TicketStatus | string | null,
  resolutionStatus?: string | null,
  reporterConfirmation?: string | null
): boolean {
  const s = (status || '').trim().toUpperCase();
  const res = (resolutionStatus || '').trim().toUpperCase();
  const conf = (reporterConfirmation || '').trim().toUpperCase();
  return (
    s === 'CONFIRMED' ||
    s === 'CLOSED' ||
    s === 'VERIFIED_CLOSED' ||
    res === 'VERIFIED_CLOSED' ||
    res === 'CONFIRMED_RESOLVED' ||
    conf === 'CONFIRMED'
  );
}

/**
 * Normalizes status values across legacy ('REPORTED','CLOSED','VERIFIED_CLOSED')
 * and current ('SUBMITTED','CONFIRMED') enums.
 */
export function normalizeTicketStatus(
  status?: string | null,
  resolutionStatus?: string | null
): 'SUBMITTED' | 'IN_PROGRESS' | 'AWAITING_CONFIRMATION' | 'CONFIRMED' | 'REOPENED' {
  if (isVerifiedClosedStatus(status, resolutionStatus)) return 'CONFIRMED';
  const s = (status || '').trim().toUpperCase();
  if (s === 'AWAITING_CONFIRMATION' || s === 'RESOLVED_BY_STAFF') return 'AWAITING_CONFIRMATION';
  if (s === 'IN_PROGRESS' || s === 'ASSIGNED' || s === 'ACCEPTED') return 'IN_PROGRESS';
  if (s === 'REOPENED') return 'REOPENED';
  return 'SUBMITTED';
}

/**
 * Returns the single hardcoded administrator email allowlist.
 */
export function getConfiguredAdminEmails(): string[] {
  return [...ADMIN_EMAILS];
}

export function isConfiguredAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  return (ADMIN_EMAILS as readonly string[]).includes(clean);
}

/**
 * Infers institutional role strictly from verified @mamcet.com email:
 * 1. ONLY ADMIN_EMAILS ('yeshwanth.it24@mamcet.com') -> 'ADMIN'
 * 2. All other @mamcet.com accounts NEVER resolve to 'ADMIN' — strictly 'STUDENT' or 'FACULTY':
 *    - If explicit non-admin DB role is 'FACULTY' or 'STUDENT', respect it (unless upgrading trigger default)
 *    - Otherwise local-part containing digits (e.g., it24, 24) -> 'STUDENT', else 'FACULTY'
 */
export function inferRoleFromMamcetEmail(email: string, existingDbRole?: string | null): UserRole {
  const clean = (email || '').trim().toLowerCase();

  if (isConfiguredAdminEmail(clean)) {
    return 'ADMIN';
  }

  if (existingDbRole) {
    const normalizedDb = normalizeRole(existingDbRole);
    if (normalizedDb === 'FACULTY') return 'FACULTY';
    if (normalizedDb === 'STUDENT') return 'STUDENT';
    // Non-admin emails holding legacy/admin DB roles fall through to Reporter inference
  }

  const localPart = clean.split('@')[0] || '';
  if (/\d/.test(localPart)) {
    return 'STUDENT';
  }

  return 'FACULTY';
}

/**
 * Validates whether an email strictly belongs to the official @mamcet.com domain.
 */
export function validateMamcetDomain(email: string): { isValid: boolean; error?: string } {
  if (!email || typeof email !== 'string') {
    return { isValid: false, error: 'Email address is required.' };
  }

  const normalized = email.trim().toLowerCase();
  const domainPattern = new RegExp(`^[a-zA-Z0-9._%+-]+@${MANDATORY_DOMAIN.replace('.', '\\.')}$`);

  if (!domainPattern.test(normalized)) {
    return {
      isValid: false,
      error: `Please use your official MAMCET email address ending with @${MANDATORY_DOMAIN}.`,
    };
  }

  return { isValid: true };
}

/**
 * Role-based permission checks (Strict 2-Portal Model)
 */
export function isAdminRole(role?: string | null): boolean {
  return normalizeRole(role) === 'ADMIN';
}

export function isReporterRole(role?: string | null): boolean {
  const normalized = normalizeRole(role);
  return normalized === 'STUDENT' || normalized === 'FACULTY';
}

/**
 * Both STUDENT and FACULTY (and ADMIN) are permitted to submit complaints.
 */
export function canSubmitProblem(role?: string | null): boolean {
  const normalized = normalizeRole(role);
  return normalized === 'STUDENT' || normalized === 'FACULTY' || normalized === 'ADMIN';
}

export function canManageAllProblems(role?: string | null): boolean {
  return normalizeRole(role) === 'ADMIN';
}

export function canAssignStaff(role?: string | null): boolean {
  return normalizeRole(role) === 'ADMIN';
}

export function canWorkOnProblem(role: string | null | undefined, _ticket?: ProblemTicket, _user?: User): boolean {
  return normalizeRole(role) === 'ADMIN';
}

/**
 * NON-NEGOTIABLE BUSINESS RULE:
 * ONLY the original reporter can confirm the resolution of a ticket.
 */
export function canConfirmResolution(
  ticket: ProblemTicket,
  currentUserId: string,
  currentUserEmail?: string
): boolean {
  if (!ticket) return false;
  const matchesId = Boolean(currentUserId && ticket.reporterId === currentUserId);
  const matchesEmail = Boolean(
    currentUserEmail &&
      ticket.reporterEmail.toLowerCase().trim() === currentUserEmail.toLowerCase().trim()
  );
  return matchesId || matchesEmail;
}

export function canViewAuditLogs(role?: string | null): boolean {
  return normalizeRole(role) === 'ADMIN';
}

export function canManageLocations(role?: string | null): boolean {
  return normalizeRole(role) === 'ADMIN';
}

export function canManageRoutingRules(role?: string | null): boolean {
  return normalizeRole(role) === 'ADMIN';
}

export function isAwaitingReporterConfirmation(
  status?: TicketStatus | string | null
): boolean {
  const s = (status || '').trim().toUpperCase();
  return (
    s === 'RESOLVED_BY_STAFF' ||
    s === 'AWAITING_CONFIRMATION' ||
    normalizeTicketStatus(status) === 'AWAITING_CONFIRMATION'
  );
}

export function isTicketClosedOrConfirmed(
  status?: TicketStatus | string | null,
  resolutionStatus?: string | null
): boolean {
  return isVerifiedClosedStatus(status, resolutionStatus);
}

/**
 * Storage cache key for client header/UX state (authoritative state comes from server/Supabase session)
 */
const AUTH_STORAGE_KEY = 'campusfix_active_user';

export function getStoredUser(): User | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as User;
    return {
      ...parsed,
      role: normalizeRole(parsed.role),
    };
  } catch {
    return null;
  }
}

export function setStoredUser(user: User | null): void {
  if (typeof window === 'undefined') return;
  if (!user) {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } else {
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        ...user,
        role: normalizeRole(user.role),
      })
    );
  }
}

/**
 * 2-Portal Role Routing:
 * - ADMIN -> /admin
 * - STUDENT / FACULTY -> /dashboard
 */
export function getRoleDashboardPath(role?: string | null): string {
  return normalizeRole(role) === 'ADMIN' ? '/admin' : '/dashboard';
}

/**
 * Checks if user is active, verified, and strictly on @mamcet.com domain
 */
export function isUserVerified(user: User | null): boolean {
  if (!user) return false;
  return user.isEmailVerified === true && validateMamcetDomain(user.email).isValid;
}
